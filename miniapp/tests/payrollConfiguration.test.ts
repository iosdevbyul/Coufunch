import { expect, it } from "vitest";
import { calculateShift } from "../src/domain/shift";
import { repository } from "../src/data/repository";
import {
  changeStatus,
  monthly,
  saveEntry,
  saveSite,
  type Settings,
  type Timing,
} from "../src/data/records";
import { empty, validate } from "../src/data/schema";
import { dayTotal, overview } from "../src/app/presentation";
import { MemoryStore } from "./memory";

const site: Settings = {
  name: "물류센터",
  mode: "minimumHourly",
  nightEnabled: true,
  overtimeEnabled: true,
  weekStart: 1,
};
const shift: Timing = {
  start: "2026-04-15T08:00",
  duration: 540,
  breaks: [[240, 300]],
  holiday: false,
  status: "completed",
};
const manual = { mode: "manualDaily", amount: 120000 } as const;
function report(t: Timing) {
  const b = empty();
  saveSite(site)(b);
  const id = b.sites[0].id;
  saveEntry(id, t)(b);
  return monthly(validate(b), id, t.start.slice(0, 7));
}
it("prices the work date after removing unpaid time and excludes night breaks", () => {
  const day = report(shift);
  expect(day.entries[0].record).toMatchObject({
    mode: "minimumHourly",
    rate: 10320,
  });
  expect(day.entries[0].pay).toMatchObject({
    worked: 480,
    night: 0,
    total: 82560,
  });
  const night = report({
    ...shift,
    start: "2026-04-15T19:00",
    breaks: [[240, 300]],
  });
  expect(night.entries[0].pay).toMatchObject({
    worked: 480,
    night: 300,
    nightPay: 25800,
    total: 108360,
  });
  expect(
    report({ ...shift, start: "2027-04-15T08:00" }).entries[0].record.rate,
  ).toBe(10700);
});
it.each(["출고", "입고", "허브", "재고조사"])(
  "accepts an exact daily payment for %s without looking up an hourly rate",
  (process) => {
    const r = report({
      ...shift,
      process,
      start: "2030-05-01T08:00",
      payroll: manual,
    });
    expect(r.entries[0].record).toMatchObject({
      mode: "manualDaily",
      fixed: 120000,
      process,
    });
    expect(r.entries[0].record.rate).toBeUndefined();
    expect(r.summary.total).toBe(120000);
  },
);
it("pays the exact daily amount through holiday, night, overtime, breaks and early departure", () => {
  const r = report({
    ...shift,
    payroll: manual,
    start: "2026-05-05T21:00",
    holiday: true,
    duration: 660,
    scheduled: 720,
    incentive: 20000,
  });
  expect(r.entries[0].pay).toMatchObject({
    worked: 600,
    night: 420,
    overtime: 120,
    base: 120000,
    nightPay: 0,
    extra: 0,
    holidayPay: 0,
    total: 120000,
  });
  expect(r.entries[0].gross).toBe(140000);
  expect(r.summary).toMatchObject({
    base: 120000,
    manualPay: 20000,
    total: 140000,
  });
  expect(overview(r).paid).toBe(600);
  expect(dayTotal(r.entries)).toBe(140000);
});
it("retains legacy fixed daily proration and saved custom rates without migration", async () => {
  const raw = JSON.stringify({
    version: 1,
    revision: 3,
    sites: [{ ...site, id: "s", rules: [] }],
    profiles: [],
    records: [
      {
        ...shift,
        id: "one",
        workplace: "s",
        duration: 270,
        scheduled: 540,
        breaks: [],
        mode: "fixedDaily",
        fixed: 120000,
        nightEnabled: false,
        overtimeEnabled: false,
      },
      {
        ...shift,
        id: "two",
        workplace: "s",
        start: "2026-04-16T08:00",
        mode: "customHourly",
        rate: 11500,
        nightEnabled: true,
        overtimeEnabled: true,
      },
    ],
  });
  const store = new MemoryStore(raw);
  const repo = repository(store);
  let b = await repo.load();
  expect(store.raw).toBe(raw);
  expect(monthly(b, "s", "2026-04").summary.total).toBe(152000);
  for (const row of b.records)
    b = await repo.save(b, saveEntry("s", { ...row, process: "허브" }, row.id));
  expect(
    monthly(await repo.load(), "s", "2026-04").entries.map((e) => e.gross),
  ).toEqual([92000, 60000]);
  expect(calculateShift({ ...b.records[0], mode: "manualDaily" }).total).toBe(
    120000,
  );
});
it("preserves snapshots until explicit conversion and clears incompatible amounts on mode changes", async () => {
  const repo = repository(new MemoryStore());
  let b = await repo.save(await repo.load(), saveSite(site));
  const id = b.sites[0].id;
  b = await repo.save(b, saveEntry(id, shift));
  const key = b.records[0].id;
  b = await repo.save(
    b,
    saveSite(
      { ...site, mode: "customHourly", wage: 15000, nightEnabled: false },
      id,
    ),
  );
  b = await repo.save(
    b,
    saveEntry(
      id,
      {
        ...shift,
        start: "2027-01-03T08:00",
        payroll: { mode: "minimumHourly" },
      },
      key,
    ),
  );
  expect(b.records[0]).toMatchObject({ rate: 10320, nightEnabled: true });
  for (const amount of [120000, 125000]) {
    b = await repo.save(
      b,
      saveEntry(
        id,
        {
          ...shift,
          process: "입고",
          payroll: { ...manual, amount },
          incentive: 20000,
        },
        key,
      ),
    );
    const restored = await repo.load();
    expect(restored.records[0]).toMatchObject({
      mode: "manualDaily",
      fixed: amount,
      incentive: 20000,
      process: "입고",
    });
    expect(restored.records[0]).not.toHaveProperty("rate");
    expect(monthly(restored, id, "2026-04").summary.total).toBe(amount + 20000);
  }
  b = await repo.save(
    b,
    saveEntry(id, { ...shift, payroll: { mode: "minimumHourly" } }, key),
  );
  expect(b.records[0]).toMatchObject({
    mode: "minimumHourly",
    rate: 10320,
    nightEnabled: true,
  });
  expect(b.records[0]).not.toHaveProperty("fixed");
});
it("moves a manual payment and its single incentive independently of a second shift on the same date", async () => {
  const repo = repository(new MemoryStore());
  let b = await repo.save(await repo.load(), saveSite(site));
  const id = b.sites[0].id;
  b = await repo.save(b, saveEntry(id, shift));
  b = await repo.save(
    b,
    saveEntry(id, {
      ...shift,
      start: "2026-04-15T18:00",
      payroll: manual,
      incentive: 20000,
    }),
  );
  for (const status of [
    "confirmed",
    "completed",
    "applied",
    "completed",
    "completed",
  ] as const) {
    b = await repo.save(b, changeStatus(b.records[1].id, status));
    const r = monthly(await repo.load(), id, "2026-04");
    const expected = status === "completed" ? 222560 : 82560;
    expect(r.summary.total).toBe(expected);
    expect(dayTotal(r.entries)).toBe(expected);
    expect(r.summary.days).toBe(1);
  }
});
it.each([0, -1, 1.5, 1e12, NaN, Infinity])(
  "rejects invalid manual currency %s without writing",
  async (amount) => {
    const store = new MemoryStore();
    const repo = repository(store);
    const b = await repo.save(await repo.load(), saveSite(site));
    const raw = store.raw;
    await expect(
      repo.save(
        b,
        saveEntry(b.sites[0].id, { ...shift, payroll: { ...manual, amount } }),
      ),
    ).rejects.toThrow();
    expect(store.raw).toBe(raw);
  },
);
