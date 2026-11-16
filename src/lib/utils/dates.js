// Calendar-date helpers.
//
// GitPet reasons about *calendar dates* ("2024-02-29"), never raw timestamps.
// Dates are represented as ISO strings (YYYY-MM-DD) and converted to an
// integer "day number" (days since 1970-01-01 in the proleptic Gregorian
// calendar) for arithmetic. Day numbers are computed with Date.UTC, so leap
// years, month lengths and year boundaries are handled by the platform and
// daylight-saving transitions can never shift a date.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isValidDateString(value) {
  if (typeof value !== "string") return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function toDayNumber(dateString) {
  const match = DATE_RE.exec(dateString);
  if (!match) throw new RangeError(`Invalid calendar date: ${dateString}`);
  const [, y, m, d] = match.map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

export function fromDayNumber(dayNumber) {
  return new Date(dayNumber * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(dateString, days) {
  return fromDayNumber(toDayNumber(dateString) + days);
}

export function diffInDays(laterDate, earlierDate) {
  return toDayNumber(laterDate) - toDayNumber(earlierDate);
}

/** 0 = Sunday … 6 = Saturday (matches GitHub's calendar weekday field). */
export function weekdayOf(dateString) {
  // 1970-01-01 was a Thursday (4).
  return (((toDayNumber(dateString) + 4) % 7) + 7) % 7;
}

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || timeZone.length === 0) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const formatterCache = new Map();

function partsFormatter(timeZone) {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** Returns { date: "YYYY-MM-DD", hour: 0-23 } for an instant in a time zone. */
export function zonedDateParts(now, timeZone = "UTC") {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = Object.fromEntries(
    partsFormatter(zone)
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour) % 24,
  };
}

/** The calendar date "today" for a user in their selected time zone. */
export function todayInTimeZone(timeZone = "UTC", now = new Date()) {
  return zonedDateParts(now, timeZone).date;
}

/** Inclusive list of dates from start to end. */
export function dateRange(startDate, endDate) {
  const start = toDayNumber(startDate);
  const end = toDayNumber(endDate);
  const out = [];
  for (let day = start; day <= end; day += 1) out.push(fromDayNumber(day));
  return out;
}

export function startOfWeek(dateString) {
  return addDays(dateString, -weekdayOf(dateString));
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function monthShortName(monthIndex) {
  return MONTHS[monthIndex] ?? "";
}

/** "2024-03-05" → "Mar 5, 2024" without involving time zones. */
export function formatDateLabel(dateString, { withYear = true } = {}) {
  if (!isValidDateString(dateString)) return "";
  const [y, m, d] = dateString.split("-").map(Number);
  return withYear ? `${MONTHS[m - 1]} ${d}, ${y}` : `${MONTHS[m - 1]} ${d}`;
}
