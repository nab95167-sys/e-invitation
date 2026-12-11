import calendarApi from "../../public/assets/calendar-time.js";

export interface ScheduleDisplayStrings {
  weekday: string;
  weekdayShort: string;
  day: string;
  month: string;
  monthFull?: string;
  year: string;
  date: string;
  shortDate: string;
  slashDate: string;
  time: string;
  cardWhen: string;
}

export interface ResolvedEventSchedule {
  timeZone: "Asia/Phnom_Penh";
  status: "complete" | "missing_end" | "ambiguous" | "missing_range" | "missing_date";
  hasReliableRange: boolean;
  hasStartTime: boolean;
  hasEndTime: boolean;
  isAmbiguous: boolean;
  rawTimeInput: string;
  dateParts: {
    year: number;
    month: number;
    day: number;
    weekday: number;
    hour: number | null;
    minute: number | null;
    hasExplicitTimeInDate: boolean;
    epochMs: number;
  } | null;
  startHour: number | null;
  startMinute: number | null;
  endHour: number | null;
  endMinute: number | null;
  endDayOffset: number;
  startCompact: string | null;
  endCompact: string | null;
  startUtcCompact: string | null;
  endUtcCompact: string | null;
  startTimestampMs: number | null;
  display: {
    km: ScheduleDisplayStrings;
    en: ScheduleDisplayStrings;
  };
}

export interface CalendarEventInput {
  slug?: string | null;
  title?: string | null;
  groomName?: string | null;
  brideName?: string | null;
  eventDate?: Date | string | null;
  receptionTime?: string | null;
  ceremonyTime?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  googleMapsUrl?: string | null;
}

export const toKhmerDigits = calendarApi.toKhmerDigits as (val: string | number) => string;
export const toAsciiDigits = calendarApi.toAsciiDigits as (val: string) => string;
export const resolveEventSchedule = calendarApi.resolveEventSchedule as (
  ev: CalendarEventInput
) => ResolvedEventSchedule;
export const buildGoogleCalendarUrl = calendarApi.buildGoogleCalendarUrl as (
  ev: CalendarEventInput,
  schedule?: ResolvedEventSchedule
) => string | null;
export const buildIcsContent = calendarApi.buildIcsContent as (
  ev: CalendarEventInput,
  schedule?: ResolvedEventSchedule,
  nowDate?: Date
) => string | null;
