(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.EventCalendarSchedule = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PHNOM_PENH_OFFSET_MS = 7 * 60 * 60 * 1000;
  const KM_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
  const KM_MONTHS = [
    'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
    'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ',
  ];
  const KM_DAYS = ['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
  const EN_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const EN_MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const EN_DAYS = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
  ];
  const EN_DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function toKhmerDigits(val) {
    return String(val).replace(/[0-9]/g, (d) => KM_DIGITS[Number(d)] || d);
  }

  function toAsciiDigits(val) {
    return String(val || '').replace(/[០-៩]/g, (ch) => {
      const idx = KM_DIGITS.indexOf(ch);
      return idx >= 0 ? String(idx) : ch;
    });
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function pad4(n) {
    return String(n).padStart(4, '0');
  }

  function addDaysToYmd(y, m, d, deltaDays) {
    const dt = new Date(Date.UTC(y, m, d + deltaDays, 0, 0, 0));
    return {
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth(),
      day: dt.getUTCDate(),
      weekday: dt.getUTCDay(),
    };
  }

  function parseEventDatePhnomPenh(eventDate) {
    if (!eventDate) return null;
    if (typeof eventDate === 'string') {
      const dateOnly = eventDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (dateOnly) {
        const year = Number(dateOnly[1]);
        const month = Number(dateOnly[2]) - 1;
        const day = Number(dateOnly[3]);
        const dt = new Date(Date.UTC(year, month, day, 0, 0, 0));
        if (!Number.isNaN(dt.getTime()) && dt.getUTCMonth() === month && dt.getUTCDate() === day) {
          return {
            year,
            month,
            day,
            weekday: dt.getUTCDay(),
            hour: null,
            minute: null,
            hasExplicitTimeInDate: false,
            epochMs: Date.UTC(year, month, day, 0, 0, 0) - PHNOM_PENH_OFFSET_MS,
          };
        }
        return null;
      }
    }

    const parsed = eventDate instanceof Date ? eventDate : new Date(eventDate);
    if (Number.isNaN(parsed.getTime())) return null;

    const shifted = new Date(parsed.getTime() + PHNOM_PENH_OFFSET_MS);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth(),
      day: shifted.getUTCDate(),
      weekday: shifted.getUTCDay(),
      hour: shifted.getUTCHours(),
      minute: shifted.getUTCMinutes(),
      hasExplicitTimeInDate: true,
      epochMs: parsed.getTime(),
    };
  }

  function parseTimeToken(rawToken) {
    const ascii = toAsciiDigits(String(rawToken || ''))
      .replace(/^(?:វេលាម៉ោង|ម៉ោង)\s*/u, '')
      .trim();
    if (!ascii) return null;

    // Reject open-ended / unclear qualifiers
    if (/(?:onwards|tbd|tba|approx|រហូតដល់|តទៅ|ម៉ោង\s*\?)/iu.test(ascii)) {
      return null;
    }

    const match = ascii.match(
      /^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|ព្រឹក|ថ្ងៃត្រង់|រសៀល|ល្ងាច|យប់)?$/iu
    );
    if (!match) return null;

    const rawHour = Number(match[1]);
    const hasMinutes = match[2] !== undefined;
    const minute = hasMinutes ? Number(match[2]) : 0;
    const periodRaw = (match[3] || '').toLowerCase().replace(/\s+/g, '').replace(/\./g, '');

    if (!Number.isInteger(rawHour) || rawHour < 0 || rawHour > 23) return null;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

    let period = null;
    if (periodRaw === 'am' || periodRaw === 'ព្រឹក') {
      period = 'AM';
    } else if (periodRaw === 'pm' || periodRaw === 'រសៀល' || periodRaw === 'ល្ងាច' || periodRaw === 'យប់') {
      period = periodRaw === 'យប់' && rawHour === 12 ? 'MIDNIGHT' : 'PM';
    } else if (periodRaw === 'ថ្ងៃត្រង់') {
      period = 'NOON';
    }

    const is24hExplicit = !period && (rawHour >= 13 || (rawHour === 0 && hasMinutes));
    if (period && rawHour > 12) {
      // Contradictory 24h hour with AM/PM marker unless clearly 12-hour
      if (period === 'AM') return null;
    }

    return {
      rawHour,
      minute,
      hasMinutes,
      period,
      is24hExplicit,
    };
  }

  function resolveTokenMinutes(token, fallbackPeriod) {
    if (!token) return null;
    if (token.is24hExplicit) {
      return { hour24: token.rawHour, minute: token.minute, periodUsed: '24H', dayOffset: 0 };
    }
    const p = token.period || fallbackPeriod;
    if (!p) return null;

    if (p === 'MIDNIGHT') {
      return { hour24: 0, minute: token.minute, periodUsed: 'AM', dayOffset: 1 };
    }
    if (p === 'NOON') {
      if (token.rawHour !== 12) return null;
      return { hour24: 12, minute: token.minute, periodUsed: 'PM', dayOffset: 0 };
    }
    if (p === 'AM') {
      if (token.rawHour < 1 || token.rawHour > 12) return null;
      const hour24 = token.rawHour === 12 ? 0 : token.rawHour;
      return { hour24, minute: token.minute, periodUsed: 'AM', dayOffset: 0 };
    }
    if (p === 'PM') {
      if (token.rawHour > 12) {
        return { hour24: token.rawHour, minute: token.minute, periodUsed: 'PM', dayOffset: 0 };
      }
      if (token.rawHour < 1) return null;
      const hour24 = token.rawHour === 12 ? 12 : token.rawHour + 12;
      return { hour24, minute: token.minute, periodUsed: 'PM', dayOffset: 0 };
    }
    return null;
  }

  function parseTimeRangeString(timeStr) {
    const raw = String(timeStr || '').trim();
    if (!raw) {
      return { status: 'missing_range', hasStartTime: false, hasEndTime: false, isAmbiguous: false };
    }

    // Reject obvious open-ended qualifiers across the whole string
    if (/(?:onwards|tbd|tba|approx|រហូតដល់|តទៅ)/iu.test(raw)) {
      return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
    }

    // Split on -, en-dash, em-dash, tilde, "to", or Khmer "ដល់"
    const normalized = toAsciiDigits(raw)
      .replace(/[\u2013\u2014\u2212~～]/g, ' - ')
      .replace(/\bto\b/gi, ' - ')
      .replace(/ដល់/gu, ' - ');

    const parts = normalized
      .split(/\s+-\s+|(?<=[0-9a-zA-Zព្រឹកថ្ងៃត្រង់រសៀលល្ងាចយប់])\s*-\s*(?=[0-9]|ម៉ោង|វេលាម៉ោង)/u)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length > 2) {
      return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
    }

    if (parts.length === 1) {
      const startTok = parseTimeToken(parts[0]);
      if (!startTok) {
        return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
      }
      const startResolved = resolveTokenMinutes(startTok, null);
      if (!startResolved) {
        return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
      }
      return {
        status: 'missing_end',
        hasStartTime: true,
        hasEndTime: false,
        isAmbiguous: false,
        startHour: startResolved.hour24,
        startMinute: startResolved.minute,
      };
    }

    const startTok = parseTimeToken(parts[0]);
    const endTok = parseTimeToken(parts[1]);
    if (!startTok || !endTok) {
      return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
    }

    // End must be unambiguous on its own (explicit meridiem or 24-hour clock)
    const endResolved = resolveTokenMinutes(endTok, null);
    if (!endResolved) {
      return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
    }

    // If start has its own period or 24h clock, use it; otherwise inherit from end (e.g. "4–9 p.m." or "11–2 p.m.")
    let startResolved = resolveTokenMinutes(startTok, null);
    if (!startResolved) {
      const samePeriodStart = resolveTokenMinutes(startTok, endResolved.periodUsed);
      const oppPeriod = endResolved.periodUsed === 'PM' ? 'AM' : endResolved.periodUsed === 'AM' ? 'PM' : null;
      const oppPeriodStart = oppPeriod ? resolveTokenMinutes(startTok, oppPeriod) : null;

      const sameMins = samePeriodStart ? samePeriodStart.hour24 * 60 + samePeriodStart.minute : -1;
      const endMinsBase = endResolved.hour24 * 60 + endResolved.minute + endResolved.dayOffset * 1440;

      if (samePeriodStart && sameMins < endMinsBase) {
        startResolved = samePeriodStart;
      } else if (
        oppPeriodStart &&
        oppPeriodStart.hour24 * 60 + oppPeriodStart.minute < endMinsBase &&
        endResolved.periodUsed === 'PM' &&
        endResolved.hour24 >= 12
      ) {
        // Handles "11–2 p.m." -> 11:00 AM to 2:00 PM
        startResolved = oppPeriodStart;
      } else {
        return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
      }
    }

    const startMins = startResolved.hour24 * 60 + startResolved.minute;
    let endDayOffset = endResolved.dayOffset;
    const endTotalMins = endResolved.hour24 * 60 + endResolved.minute + endDayOffset * 1440;

    if (endTotalMins <= startMins) {
      // Allow overnight rollover only if start is evening (>= 12:00) and end is explicitly early AM
      if (startMins >= 12 * 60 && endResolved.periodUsed === 'AM' && endDayOffset === 0) {
        endDayOffset = 1;
      } else {
        return { status: 'ambiguous', hasStartTime: false, hasEndTime: false, isAmbiguous: true };
      }
    }

    return {
      status: 'complete',
      hasStartTime: true,
      hasEndTime: true,
      isAmbiguous: false,
      startHour: startResolved.hour24,
      startMinute: startResolved.minute,
      endHour: endResolved.hour24,
      endMinute: endResolved.minute,
      endDayOffset,
    };
  }

  function formatYmdHmCompact(year, month0, day, hour, minute) {
    return `${pad4(year)}${pad2(month0 + 1)}${pad2(day)}T${pad2(hour)}${pad2(minute)}00`;
  }

  function formatUtcCompact(year, month0, day, hour, minute) {
    const localAsUtcMs = Date.UTC(year, month0, day, hour, minute, 0);
    const actualUtc = new Date(localAsUtcMs - PHNOM_PENH_OFFSET_MS);
    return `${pad4(actualUtc.getUTCFullYear())}${pad2(actualUtc.getUTCMonth() + 1)}${pad2(actualUtc.getUTCDate())}T${pad2(actualUtc.getUTCHours())}${pad2(actualUtc.getUTCMinutes())}00Z`;
  }

  function formatClock(hour24, minute, lang) {
    const minStr = pad2(minute);
    const h12 = ((hour24 + 11) % 12) + 1;
    if (lang === 'km') {
      const periodKm =
        hour24 < 12 ? 'ព្រឹក' : hour24 === 12 ? 'ថ្ងៃត្រង់' : hour24 < 16 ? 'រសៀល' : hour24 < 19 ? 'ល្ងាច' : 'យប់';
      return `ម៉ោង ${toKhmerDigits(h12)}:${toKhmerDigits(minStr)} ${periodKm}`;
    }
    const periodEn = hour24 < 12 ? 'AM' : 'PM';
    return `${h12}:${minStr} ${periodEn}`;
  }

  function resolveEventSchedule(ev) {
    const event = ev || {};
    const parsedDate = parseEventDatePhnomPenh(event.eventDate);
    const rawTimeInput =
      typeof event.receptionTime === 'string' && event.receptionTime.trim()
        ? event.receptionTime.trim()
        : typeof event.ceremonyTime === 'string' && event.ceremonyTime.trim()
          ? event.ceremonyTime.trim()
          : '';

    const parsedRange = parseTimeRangeString(rawTimeInput);

    let startHour = null;
    let startMinute = null;
    let endHour = null;
    let endMinute = null;
    let endDayOffset = 0;
    let status = parsedRange.status;

    if (!parsedDate) {
      status = 'missing_date';
    } else if (parsedRange.status === 'complete') {
      startHour = parsedRange.startHour;
      startMinute = parsedRange.startMinute;
      endHour = parsedRange.endHour;
      endMinute = parsedRange.endMinute;
      endDayOffset = parsedRange.endDayOffset || 0;
    } else if (parsedRange.status === 'missing_end') {
      startHour = parsedRange.startHour;
      startMinute = parsedRange.startMinute;
    } else if (parsedRange.status === 'missing_range' && parsedDate.hasExplicitTimeInDate) {
      startHour = parsedDate.hour;
      startMinute = parsedDate.minute;
      status = 'missing_end';
    }

    const hasReliableRange = Boolean(
      parsedDate &&
        status === 'complete' &&
        startHour !== null &&
        startMinute !== null &&
        endHour !== null &&
        endMinute !== null
    );

    let startCompact = null;
    let endCompact = null;
    let startUtcCompact = null;
    let endUtcCompact = null;
    let startTimestampMs = null;

    if (parsedDate) {
      const countdownHour = startHour !== null ? startHour : (parsedDate.hour !== null ? parsedDate.hour : 0);
      const countdownMinute = startMinute !== null ? startMinute : (parsedDate.minute !== null ? parsedDate.minute : 0);
      startTimestampMs =
        Date.UTC(parsedDate.year, parsedDate.month, parsedDate.day, countdownHour, countdownMinute, 0) -
        PHNOM_PENH_OFFSET_MS;

      if (startHour !== null && startMinute !== null) {
        startCompact = formatYmdHmCompact(parsedDate.year, parsedDate.month, parsedDate.day, startHour, startMinute);
        startUtcCompact = formatUtcCompact(parsedDate.year, parsedDate.month, parsedDate.day, startHour, startMinute);
      }
      if (hasReliableRange) {
        const endDate = addDaysToYmd(parsedDate.year, parsedDate.month, parsedDate.day, endDayOffset);
        endCompact = formatYmdHmCompact(endDate.year, endDate.month, endDate.day, endHour, endMinute);
        endUtcCompact = formatUtcCompact(endDate.year, endDate.month, endDate.day, endHour, endMinute);
      }
    }

    const day2Km = parsedDate ? pad2(parsedDate.day) : '';
    const kmDisplay = parsedDate
      ? {
          weekday: `ថ្ងៃ${KM_DAYS[parsedDate.weekday]}`,
          weekdayShort: KM_DAYS[parsedDate.weekday],
          day: toKhmerDigits(day2Km),
          month: KM_MONTHS[parsedDate.month],
          year: toKhmerDigits(parsedDate.year),
          date: `ទី${toKhmerDigits(day2Km)} ខែ${KM_MONTHS[parsedDate.month]} ឆ្នាំ${toKhmerDigits(parsedDate.year)}`,
          shortDate: `${toKhmerDigits(day2Km)}/${toKhmerDigits(pad2(parsedDate.month + 1))}/${toKhmerDigits(parsedDate.year)}`,
          slashDate: `${day2Km}/${pad2(parsedDate.month + 1)}/${parsedDate.year}`,
          time: rawTimeInput || (startHour !== null ? formatClock(startHour, startMinute, 'km') : ''),
          cardWhen: '',
        }
      : {
          weekday: '', weekdayShort: '', day: '', month: '', year: '', date: '',
          shortDate: '', slashDate: '', time: rawTimeInput, cardWhen: '',
        };

    const enDisplay = parsedDate
      ? {
          weekday: EN_DAYS[parsedDate.weekday],
          weekdayShort: EN_DAYS_SHORT[parsedDate.weekday],
          day: day2Km,
          month: EN_MONTHS_SHORT[parsedDate.month],
          monthFull: EN_MONTHS[parsedDate.month],
          year: String(parsedDate.year),
          date: `${parsedDate.day} ${EN_MONTHS[parsedDate.month]} ${parsedDate.year}`,
          shortDate: `${day2Km}/${pad2(parsedDate.month + 1)}/${parsedDate.year}`,
          slashDate: `${day2Km}/${pad2(parsedDate.month + 1)}/${parsedDate.year}`,
          time: rawTimeInput || (startHour !== null ? formatClock(startHour, startMinute, 'en') : ''),
          cardWhen: '',
        }
      : {
          weekday: '', weekdayShort: '', day: '', month: '', monthFull: '', year: '', date: '',
          shortDate: '', slashDate: '', time: rawTimeInput, cardWhen: '',
        };

    if (parsedDate) {
      kmDisplay.cardWhen = `នៅ${kmDisplay.weekday} ${kmDisplay.date}${kmDisplay.time ? ` ${kmDisplay.time}` : ''}`;
      enDisplay.cardWhen = `On ${enDisplay.weekday}, ${enDisplay.date}${enDisplay.time ? `, ${enDisplay.time}` : ''}`;
    }

    return {
      timeZone: 'Asia/Phnom_Penh',
      status,
      hasReliableRange,
      hasStartTime: startHour !== null && startMinute !== null,
      hasEndTime: endHour !== null && endMinute !== null,
      isAmbiguous: status === 'ambiguous',
      rawTimeInput,
      dateParts: parsedDate,
      startHour,
      startMinute,
      endHour,
      endMinute,
      endDayOffset,
      startCompact,
      endCompact,
      startUtcCompact,
      endUtcCompact,
      startTimestampMs,
      display: {
        km: kmDisplay,
        en: enDisplay,
      },
    };
  }

  function escapeIcsText(val) {
    return String(val || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function buildEventSummary(ev) {
    const groom = (ev && ev.groomName) || '';
    const bride = (ev && ev.brideName) || '';
    if (groom && bride) {
      return `សិរីសួស្តីអាពាហ៍ពិពាហ៍ ${groom} & ${bride}`;
    }
    return (ev && ev.title) || 'Wedding Invitation';
  }

  function buildEventLocation(ev) {
    if (!ev) return '';
    const parts = [ev.venueName, ev.venueAddress].filter((p) => typeof p === 'string' && p.trim());
    return parts.join(', ');
  }

  function buildEventDescription(ev) {
    if (!ev) return '';
    const lines = [];
    if (ev.groomName || ev.brideName) {
      lines.push(`ពិធីសិរីសួស្តីអាពាហ៍ពិពាហ៍ ${ev.groomName || ''} & ${ev.brideName || ''}`.trim());
    }
    if (ev.venueName) lines.push(ev.venueName);
    if (ev.googleMapsUrl) lines.push(ev.googleMapsUrl);
    return lines.join('\n');
  }

  function buildGoogleCalendarUrl(ev, scheduleInput) {
    const schedule = scheduleInput || resolveEventSchedule(ev);
    if (!schedule.hasReliableRange || !schedule.startCompact || !schedule.endCompact) {
      return null;
    }
    const title = buildEventSummary(ev);
    const location = buildEventLocation(ev);
    const details = buildEventDescription(ev);
    return (
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${encodeURIComponent(title)}` +
      `&dates=${schedule.startCompact}/${schedule.endCompact}` +
      `&ctz=${encodeURIComponent('Asia/Phnom_Penh')}` +
      `&details=${encodeURIComponent(details)}` +
      `&location=${encodeURIComponent(location)}`
    );
  }

  function buildIcsContent(ev, scheduleInput, nowDate) {
    const schedule = scheduleInput || resolveEventSchedule(ev);
    if (!schedule.hasReliableRange || !schedule.startCompact || !schedule.endCompact) {
      return null;
    }
    const now = nowDate instanceof Date ? nowDate : new Date();
    const dtstamp = `${pad4(now.getUTCFullYear())}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;
    const slug = (ev && ev.slug) || 'wedding';
    const uid = `${schedule.startCompact}-${String(slug).replace(/[^a-zA-Z0-9_-]/g, '')}@e-invitation`;

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//E-Invitation//Wedding Calendar//EN',
      'CALSCALE:GREGORIAN',
      'X-WR-TIMEZONE:Asia/Phnom_Penh',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Phnom_Penh',
      'X-LIC-LOCATION:Asia/Phnom_Penh',
      'BEGIN:STANDARD',
      'TZOFFSETFROM:+0700',
      'TZOFFSETTO:+0700',
      'TZNAME:+07',
      'DTSTART:19700101T000000',
      'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Asia/Phnom_Penh:${schedule.startCompact}`,
      `DTEND;TZID=Asia/Phnom_Penh:${schedule.endCompact}`,
      `SUMMARY:${escapeIcsText(buildEventSummary(ev))}`,
      `DESCRIPTION:${escapeIcsText(buildEventDescription(ev))}`,
      `LOCATION:${escapeIcsText(buildEventLocation(ev))}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    return lines.join('\r\n');
  }

  return {
    PHNOM_PENH_OFFSET_MS,
    toKhmerDigits,
    toAsciiDigits,
    parseEventDatePhnomPenh,
    parseTimeRangeString,
    resolveEventSchedule,
    buildGoogleCalendarUrl,
    buildIcsContent,
  };
});
