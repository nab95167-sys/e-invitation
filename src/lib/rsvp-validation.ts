export const PUBLIC_RSVP_MAX_GUESTS = 4;

export type RsvpStatusValue = "ATTENDING" | "DECLINED";

export type AttendeesValidationResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

/**
 * Validates RSVP headcount strictly as a whole integer within [1, maxAllowed] when attending,
 * or 0 when declined, returning a clear validation error instead of clamping.
 */
export function validateAttendeesCount(
  rsvpStatus: RsvpStatusValue,
  rawCount: unknown,
  maxAllowed: number
): AttendeesValidationResult {
  const safeMax = Number.isInteger(maxAllowed) && maxAllowed >= 1 ? maxAllowed : 1;

  if (rsvpStatus === "DECLINED") {
    return { ok: true, count: 0 };
  }

  if (
    rawCount === null ||
    rawCount === undefined ||
    typeof rawCount === "boolean" ||
    Array.isArray(rawCount) ||
    typeof rawCount === "object"
  ) {
    return {
      ok: false,
      error: `Please select a whole number of guests between 1 and ${safeMax}.`,
    };
  }

  const str = typeof rawCount === "string" ? rawCount.trim() : String(rawCount);
  if (!str) {
    return {
      ok: false,
      error: `Please select a whole number of guests between 1 and ${safeMax}.`,
    };
  }

  const num = Number(str);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return {
      ok: false,
      error: `Number of guests must be a whole number between 1 and ${safeMax}.`,
    };
  }

  if (num < 1 || num > safeMax) {
    return {
      ok: false,
      error:
        safeMax === 1
          ? "This invitation is valid for 1 guest only."
          : `Please choose between 1 and ${safeMax} guests.`,
    };
  }

  return { ok: true, count: num };
}
