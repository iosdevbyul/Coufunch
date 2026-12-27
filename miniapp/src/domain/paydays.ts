import { nextPayday } from "./month";

// Same Korean civil dates as KoreanPublicHolidayStore. No network dependency.
const holidays = new Set(
  [
    "01-01",
    "02-16",
    "02-17",
    "02-18",
    "03-01",
    "03-02",
    "05-01",
    "05-05",
    "05-24",
    "05-25",
    "06-03",
    "06-06",
    "07-17",
    "08-15",
    "08-17",
    "09-24",
    "09-25",
    "09-26",
    "10-03",
    "10-05",
    "10-09",
    "12-25",
  ].map((day) => "2026-" + day),
);
const years = new Set([2026]);
export function publicHoliday(day: string) {
  return holidays.has(day);
}
export function dailyDeadline(start: string) {
  const payday = nextPayday(start, holidays, years);
  return payday ? payday.slice(0, 10) + "T22:00" : null;
}
