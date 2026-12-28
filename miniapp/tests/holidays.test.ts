import { expect, it } from "vitest";
import { holidayName } from "../src/domain/holidays";
import { minimumRate } from "../src/domain/shift";

// Compare every day with the published KASI tables and KCS updates, including
// holidays on weekends. A weekend alone is not a premium trigger.
it.each([
  [
    2026,
    "0101 0216 0217 0218 0301 0302 0501 0505 0524 0525 0603 0606 0717 0815 0817 0924 0925 0926 1003 1005 1009 1225",
  ],
  [
    2027,
    "0101 0206 0207 0208 0209 0301 0501 0503 0505 0513 0606 0717 0719 0815 0816 0914 0915 0916 1003 1004 1009 1011 1225 1227",
  ],
] as const)("matches all named holidays for %i", (year, expected) => {
  const found = [];
  for (
    let d = Date.UTC(year, 0, 1);
    d < Date.UTC(year + 1, 0, 1);
    d += 86400000
  ) {
    const date = new Date(d).toISOString().slice(0, 10);
    const holiday = holidayName(date);
    expect(holiday).not.toBeUndefined();
    if (holiday) found.push(date.slice(5).replace("-", ""));
  }
  expect(found).toEqual(expected.split(" "));
});
it("has a calendar for every configured minimum wage year and distinguishes missing data", () => {
  for (let year = 2020; year <= 2040; year++) {
    const date = year + "-01-01";
    if (minimumRate(date + "T08:00") !== null)
      expect(holidayName(date)).toBe("신정");
  }
  expect(holidayName("2026-06-03")).toBe("지방선거일");
  expect(holidayName("2026-12-27")).toBeNull();
  expect(holidayName("2028-01-01")).toBeUndefined();
});
