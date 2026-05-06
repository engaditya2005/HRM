import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

const DEFAULT_TIMEZONE =
  process.env.APP_TIMEZONE ||
  Intl.DateTimeFormat().resolvedOptions().timeZone ||
  "UTC";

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
  const value = dayjs().tz(timeZone).format("YYYY-MM-DDTHH:mm:ss.000");
  return new Date(value);
}

export function getStartOfDayInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  const value = dayjs(date).tz(timeZone).startOf("day").format("YYYY-MM-DDTHH:mm:ss.000");
  return new Date(value);
}

export function getDefaultTimeZone() {
  return DEFAULT_TIMEZONE;
}

export function formatDateTimeInTimeZone(
  date: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE
) {
  return dayjs(date).tz(timeZone).format("YYYY-MM-DD HH:mm:ss");
}
