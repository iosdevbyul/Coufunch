import {
  insuranceDays,
  simulateDay,
  nextPayday,
  projectedGross,
} from "../src/domain/month";
import { compareMonthlyReceipt } from "../src/domain/insurance";
import { expect, it } from "vitest";
import cases from "../../test-fixtures/payroll/calculation-cases.json";
import { calculateShift, minimumRate, type Shift } from "../src/domain/shift";
import {
  insurance,
  flatNet,
  healthScreen,
  reconcile,
  earlyComparison,
  type Enrollment,
} from "../src/domain/insurance";
import {
  summarize,
  awards,
  type Session,
  type Workplace,
} from "../src/domain/month";
const site: Workplace = {
  id: "a",
  rules: [{ id: "weekly", period: "weekly", required: 5, amount: 80000 }],
};
function shift(day: string, i: number): Session {
  return {
    id: String(i),
    workplace: "a",
    status: "completed",
    start: day + "T09:00",
    duration: 60,
    rate: 10000,
  };
}
it.each(cases)("$name", (row) => {
  if (row.days) {
    const { total, days, bonus, average } = summarize(
      row.month,
      row.days.map(shift),
      [site],
    );
    expect({ total, days, bonus, average }).toEqual(row.expected);
  } else if (row.gross !== undefined) {
    const enrollment = row.enrollment as Enrollment;
    const profile = insurance(row.gross, {
      health: enrollment,
      pension: enrollment,
      pensionBase: row.pensionBase,
      healthBase: row.healthBase,
    });
    expect({
      flatNet: flatNet(row.gross),
      employment: profile.employment,
      profileNet: profile.net ?? undefined,
    }).toEqual(row.expected);
  } else {
    const calculate = () => calculateShift(row as Shift);
    if (row.error) expect(calculate).toThrow(row.error);
    else expect(calculate()).toEqual(row.expected);
  }
});
it("aggregates fractions before truncation and separates forecast and manual pay", () => {
  const s = { ...shift("2026-10-11", 0), duration: 5 };
  const rows: Session[] = [
    s,
    { ...s, id: "1" },
    { ...s, id: "2" },
    { ...s, id: "3", status: "confirmed" },
    { ...s, id: "4", duration: 0 },
  ];
  expect(
    summarize(
      "2026-10",
      rows,
      [site],
      [
        { day: "2026-10-11", amount: 50 },
        { day: "2026-10-11", sessionId: "3", amount: 100 },
      ],
    ),
  ).toMatchObject({
    total: 2550,
    days: 1,
    skipped: 1,
    forecast: { completed: 2500, secured: 3333 },
  });
});
it("handles weekly competition, special payday and early departure", () => {
  const rows = [11, 12, 13, 14, 15, 16].map((d, i) => shift("2026-10-" + d, i));
  const rule = { ...site.rules[0], stack: false };
  const w = {
    ...site,
    rules: [rule, { ...rule, id: "special", required: 6, amount: 90000 }],
  };
  expect(awards(w, rows).map((a) => a.due)).toEqual(["2026-10-20T10:00"]);
  expect(
    awards(
      w,
      rows.map((s) => ({ ...s, scheduled: 120 })),
    ),
  ).toEqual([]);
  expect(awards({ ...w, weekStart: 2 }, rows)[0].due).toBeNull();
});
it("preserves snapshots and rejects invalid dates", () => {
  expect(minimumRate("2027-01-01T00:00")).toBe(10700);
  expect(minimumRate("2025-01-01T00:00")).toBeNull();
  expect(() => minimumRate("2026-02-30T00:00")).toThrow();
  expect(
    calculateShift({
      start: "2026-10-11T22:00",
      duration: 540,
      rate: 10000,
      nightEnabled: false,
      overtimeEnabled: false,
    }).total,
  ).toBe(90000);
});
it("keeps unknown coverage distinct and replaces only included payments", () => {
  expect(healthScreen(7, true)).toBe("notEnrolled");
  expect(healthScreen(8, true)).toBe("enrolled");
  expect(healthScreen(8, undefined, false)).toBe("unknown");
  expect(earlyComparison(500, 8)).toBeNull();
  expect(
    reconcile(1000, [
      { gross: 500, actual: 400, included: true, bonusNet: 50 },
    ]),
  ).toBe(899);
});
it("separates attendance, hypothetical awards and payment dates", () => {
  const rows = [11, 12, 13, 14].map((d, i) => shift("2026-10-" + d, i));
  rows.push({ ...shift("2026-10-15", 4), scheduled: 120 });
  expect(insuranceDays("2026-10", "a", rows)).toHaveLength(5);
  expect(simulateDay(site, rows, "2026-10-15").additional).toBe(80000);
  expect(simulateDay(site, rows, "2026-10-11").additional).toBe(0);
  expect(awards(site, [...rows, shift("2026-10-16", 5)])[0].qualifyingDay).toBe(
    "2026-10-16",
  );
  expect(
    nextPayday("2026-10-16T09:00", new Set(["2026-10-19"]), new Set([2026])),
  ).toBe("2026-10-20T14:00");
  expect(nextPayday("2026-12-31T22:00", new Set(), new Set([2026]))).toBeNull();
  expect(projectedGross(100, 3, 50)).toBe(250);
});
it("requires an isolated confirmed monthly net receipt", () => {
  const receipt = {
    month: "2026-10",
    workplace: "a",
    basis: "net" as const,
    amount: 450,
  };
  expect(
    compareMonthlyReceipt("2026-10", "a", [receipt], 500, null, true, true),
  ).toBeNull();
  expect(
    compareMonthlyReceipt("2026-10", "a", [receipt], 500, 440, true, false),
  ).toMatchObject({ flatError: 1, profileError: -10 });
});
