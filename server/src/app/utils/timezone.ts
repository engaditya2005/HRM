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

  // When hour12 is false, midnight might come as "24", map it to "00"
  let hour = value("hour");
  if (hour === "24") hour = "00";

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: hour,
    minute: value("minute"),
    second: value("second"),
  };
}

export function getNowInTimeZone(timeZone = DEFAULT_TIMEZONE) {
  const parts = getZonedDateParts(new Date(), timeZone);
  const value = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}.000`;
  return new Date(value);
}

export function getStartOfDayInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  const parts = getZonedDateParts(date, timeZone);
  const value = `${parts.year}-${parts.month}-${parts.day}T00:00:00.000`;
  return new Date(value);
}

export function getDefaultTimeZone() {
  return DEFAULT_TIMEZONE;
}

export function formatDateTimeInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  const parts = getZonedDateParts(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}
