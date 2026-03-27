"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getNowInTimeZone = getNowInTimeZone;
exports.getStartOfDayInTimeZone = getStartOfDayInTimeZone;
exports.getDefaultTimeZone = getDefaultTimeZone;
const DEFAULT_TIMEZONE = process.env.APP_TIMEZONE ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "UTC";
function getZonedDateParts(date, timeZone) {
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
    const value = (type) => { var _a, _b; return (_b = (_a = parts.find((p) => p.type === type)) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : "00"; };
    return {
        year: value("year"),
        month: value("month"),
        day: value("day"),
        hour: value("hour"),
        minute: value("minute"),
        second: value("second"),
    };
}
function getNowInTimeZone(timeZone = DEFAULT_TIMEZONE) {
    const now = new Date();
    const p = getZonedDateParts(now, timeZone);
    // Create a Date that represents the same wall-clock time in the target timezone.
    return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.000`);
}
function getStartOfDayInTimeZone(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
    const p = getZonedDateParts(date, timeZone);
    return new Date(`${p.year}-${p.month}-${p.day}T00:00:00.000`);
}
function getDefaultTimeZone() {
    return DEFAULT_TIMEZONE;
}
