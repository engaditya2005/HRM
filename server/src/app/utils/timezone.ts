const DEFAULT_TIMEZONE =
  process.env.APP_TIMEZONE ||
  "Asia/Kolkata";

function getZonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const value = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

export function getNowInTimeZone(timeZone = DEFAULT_TIMEZONE) {
  const now = new Date();
  const p = getZonedDateParts(now, timeZone);
  // Create a Date that represents the same wall-clock time in the target timezone.
  return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.000`);
}

export function getStartOfDayInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  const p = getZonedDateParts(date, timeZone);
  return new Date(`${p.year}-${p.month}-${p.day}T00:00:00.000`);
}

export function getDefaultTimeZone() {
  return DEFAULT_TIMEZONE;
}

export function formatDateTimeInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  const p = getZonedDateParts(date, timeZone);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
