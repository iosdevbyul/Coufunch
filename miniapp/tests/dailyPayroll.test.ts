import { describe, expect, it } from "vitest";
import { calculateShift } from "../src/domain/shift";
import { publicHoliday, dailyDeadline } from "../src/domain/paydays";
import {
  changeStatus,
  monthly,
  saveSite,
  saveEntry,
  saveRule,
  setProfile,
  payment,
} from "../src/data/records";
import { empty, validate } from "../src/data/schema";
import { repository } from "../src/data/repository";
import { MemoryStore } from "./memory";

const site = {
  name: "근무처",
  mode: "customHourly" as const,
  wage: 12500,
  nightEnabled: true,
  overtimeEnabled: true,
  weekStart: 2,
};
const day = {
  start: "2026-04-01T08:00",
  duration: 540,
  breaks: [[240, 300] as [number, number]],
  holiday: false,
  status: "completed" as const,
};
function fixture(n = 1) {
  const b = empty();
  saveSite(site)(b);
  const id = b.sites[0].id;
  for (let i = n; i > 0; i--)
    saveEntry(id, {
      ...day,
      start: "2026-04-" + String(i).padStart(2, "0") + "T08:00",
    })(b);
  return { b, id, report: () => monthly(validate(b), id, "2026-04") };
}
describe("2026 daily table", () => {
  const cases: [string, number, [number, number][], number, number][] = [
    ["08:00", 540, [[240, 300]], 83120, 85040],
    ["17:30", 540, [[150, 210]], 106498, 108548],
    ["21:00", 540, [[240, 300]], 119485, 121785],
    ["08:00", 210, [], 36365, 37205],
    ["21:00", 330, [[180, 210]], 72730, 74130],
  ];
  for (const [time, duration, breaks, ob, hub] of cases) {
    for (const [process, total] of [
      ["출고", ob],
      ["허브", hub],
    ] as const)
      it(process + " " + time + " / " + duration, () => {
        const { b, id, report } = fixture(0);
        for (const date of ["01", "02"])
          saveEntry(id, {
            ...day,
            process,
            duration,
            breaks,
            dailyTable2026: true,
            start: "2026-04-" + date + "T" + time,
          })(b);
        expect(report().entries[0].pay).toMatchObject({
          total,
          standard: true,
        });
        expect(report().summary.total).toBe(total * 2);
      });
  }
  it("preserves opt-in independently per shift after site edits and reload", async () => {
    const repo = repository(new MemoryStore());
    await repo.save(await repo.load(), (b) => {
      saveSite(site)(b);
      const id = b.sites[0].id;
      saveEntry(id, { ...day, process: "허브" })(b);
      saveSite({ ...site, dailyTable2026: true }, id)(b);
      saveEntry(id, { ...day, start: "2026-04-02T08:00", process: "허브" })(b);
      saveSite({ ...site, wage: 15000, dailyTable2026: false }, id)(b);
    });
    const b = await repo.load();
    expect(
      monthly(b, b.sites[0].id, "2026-04").entries.map((e) => e.gross),
    ).toEqual([85040, 100000]);
  });
  it("keeps the hourly fallback for unlisted processes, different breaks, early leave and other years", () => {
    const s = { ...day, rate: 12000, process: "출고", dailyTable2026: true };
    for (const patch of [
      { process: "입고" },
      { scheduled: 600 },
      { breaks: [] },
      { start: "2027-04-01T08:00" },
      { start: "2026-04-01T17:30", breaks: [[300, 360] as [number, number]] },
    ]) {
      expect(calculateShift({ ...s, ...patch }).total).toBe(
        calculateShift({ ...s, ...patch, dailyTable2026: false }).total,
      );
    }
    expect(
      calculateShift({ ...s, start: "2026-12-25T21:00", holiday: true }),
    ).toMatchObject({
      base: 83120,
      holidayPay: 41560,
      nightPay: 36365,
      total: 161045,
    });
  });
});
it("uses requested overtime once including short shifts and respects zero", () => {
  const s = { ...day, rate: 10000, breaks: [] };
  expect(
    calculateShift({ ...s, duration: 240, requestedOvertime: 30 }).total,
  ).toBe(42500);
  expect(calculateShift({ ...s, requestedOvertime: 60 }).total).toBe(95000);
  expect(calculateShift({ ...s, requestedOvertime: 0 }).total).toBe(90000);
  expect(() => calculateShift({ ...s, requestedOvertime: 541 })).toThrow();
});
it("skips public holidays and weekends and stops at missing years", () => {
  expect(publicHoliday("2026-07-17")).toBe(true);
  expect(dailyDeadline("2026-07-16T21:00")).toBe("2026-07-20T22:00");
  expect(dailyDeadline("2026-09-23T21:00")).toBe("2026-09-28T22:00");
  expect(dailyDeadline("2026-12-31T08:00")).toBeNull();
});
it("pays weekly rest on the fifth date and special pay on next Tuesday even across months", () => {
  const { b, id } = fixture(0);
  for (const kind of ["weeklyRest", "special"] as const)
    saveRule(id, {
      kind,
      period: "weekly",
      name: kind,
      amount: 50000,
      required: kind === "weeklyRest" ? 5 : 6,
      enabled: true,
      stack: true,
    })(b);
  for (const date of [
    "03-29",
    "03-30",
    "03-31",
    "04-01",
    "04-02",
    "04-03",
    "04-04",
  ])
    saveEntry(id, { ...day, start: "2026-" + date + "T08:00" })(b);
  const r = monthly(validate(b), id, "2026-04");
  expect(r.summary.bonus).toBe(100000);
  expect(r.allowances.map((a) => [a.earned, a.due?.slice(0, 10)])).toEqual([
    ["2026-04-02", "2026-04-03"],
    ["2026-04-03", "2026-04-07"],
  ]);
  expect(monthly(b, id, "2026-03").summary.bonus).toBe(0);
});
it("compares day one net with employment only", () => {
  const { b, id, report } = fixture(1);
  saveEntry(
    id,
    { ...day, process: "출고", dailyTable2026: true },
    b.records[0].id,
  )(b);
  payment(b.records[0].id, { basis: "net", amount: 82372 })(b);
  expect(report().entries[0]).toMatchObject({
    gross: 83120,
    net: 82372,
    difference: 0,
  });
  expect(report().coverage.net).toBe(82372);
});
const profile = {
  pension: "unknown" as const,
  health: "unknown" as const,
  pensionBase: 1000000,
  healthBase: 1000000,
};
it("caps all same-day deductions, carries forward and recomputes after status changes", () => {
  const { b, id, report } = fixture(8);
  setProfile(id, "2026-04", profile)(b);
  saveEntry(id, {
    ...day,
    start: "2026-04-08T18:00",
    duration: 60,
    breaks: [],
  })(b);
  const r = report();
  expect(r.screening).toBe("enrolled");
  expect(r.coverage).toMatchObject({
    pension: 47500,
    health: 35950,
    care: 4724,
    employment: 7313,
    deductions: 66300,
    remaining: 29187,
    net: 746200,
  });
  expect(r.entries.slice(0, 2).map((e) => e.net)).toEqual([12500, 40000]);
  saveEntry(id, { ...day, start: "2026-05-01T08:00" })(b);
  expect(monthly(b, id, "2026-05").coverage).toMatchObject({
    broughtForward: 29187,
    net: 69913,
    remaining: 0,
  });
  changeStatus(b.records[1].id, "confirmed")(b);
  expect(report().summary.days).toBe(7);
  expect(monthly(b, id, "2026-05").coverage.net).toBe(99100);
  changeStatus(b.records[1].id, "completed")(b);
  expect(report().coverage).toEqual(r.coverage);
});
it("uses real prior attendance, respects explicit negatives and does not guess missing bases", () => {
  const { b, id, report } = fixture(9);
  changeStatus(b.records[8].id, "applied")(b);
  expect(report().screening).toBe("unknown");
  saveEntry(id, { ...day, start: "2026-03-05T12:00" })(b);
  expect(report().screening).toBe("enrolled");
  payment(b.records[0].id, { basis: "net", amount: 99900 })(b);
  expect(report().entries[0].difference).toBeNull();
  expect(report().coverage.net).toBeNull();
  expect(report().entries[1].net).toBe(99100);
  setProfile(id, "2026-04", { ...profile, previous: false, first: false })(b);
  expect(report().coverage.net).toBe(792800);
  expect(report().entries[0].difference).toBe(800);
});
