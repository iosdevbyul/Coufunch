import { it, expect } from "vitest";
import {
  today,
  daysIn,
  dayTotal,
  moveMonth,
  history,
  overview,
} from "../src/app/presentation";
import { schedule, readTimes } from "../src/app/schedule";
import {
  monthly,
  savePattern,
  deletePattern,
  saveEntry,
} from "../src/data/records";
import { repository } from "../src/data/repository";
import { MemoryStore } from "./memory";
it("uses the Seoul civil day and clamps dates at month and year boundaries", () => {
  expect(today(Date.parse("2026-12-31T14:59:59Z"))).toBe("2026-12-31");
  expect(today(Date.parse("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  expect(moveMonth("2026-12-31", 1)).toBe("2027-01-31");
  expect(moveMonth("2027-01-01", -1)).toBe("2026-12-01");
  expect(moveMonth("2024-01-31", 1)).toBe("2024-02-29");
  expect(daysIn("2026-02").days).toHaveLength(28);
  expect(daysIn("2026-02").offset).toBe(0);
});
it("restores Phase 3 records, persists optional templates and preserves original pay", async () => {
  const store = new MemoryStore(
    JSON.stringify({
      version: 1,
      revision: 3,
      sites: [
        {
          id: "one",
          name: "근무처",
          weekStart: 1,
          mode: "customHourly",
          wage: 12000,
          nightEnabled: true,
          overtimeEnabled: true,
          rules: [],
        },
      ],
      records: [
        {
          id: "old",
          workplace: "one",
          start: "2026-12-31T09:00",
          duration: 60,
          breaks: [],
          status: "completed",
          mode: "customHourly",
          rate: 10000,
          nightEnabled: true,
          overtimeEnabled: true,
          holiday: false,
          receipt: { basis: "gross", amount: 10000 },
        },
      ],
      profiles: [],
    }),
  );
  const repo = repository(store);
  const before = await repo.load();
  const pattern = {
    name: "야간",
    ...readTimes({
      from: "22:00",
      to: "06:00",
      rests: [["00:00", "01:00"]],
    }),
  };
  let b = await repo.save(before, savePattern("one", pattern));
  const t = (await repo.load()).sites[0].patterns![0];
  expect(readTimes(schedule(t))).toEqual({
    start: 1320,
    duration: 480,
    breaks: [[120, 180]],
  });
  b = await repo.save(
    b,
    saveEntry("one", {
      start: "2026-12-31T22:00",
      duration: t.duration,
      breaks: t.breaks,
      status: "completed",
      holiday: false,
    }),
  );
  b = await repo.save(
    b,
    savePattern("one", { ...pattern, duration: 540 }, t.id),
  );
  b = await repo.save(b, deletePattern("one", t.id));
  expect(b.records[0]).toEqual(before.records[0]);
  const report = monthly(b, "one", "2026-12");
  expect(report.entries).toHaveLength(2);
  expect(report.summary.days).toBe(1);
  const short = report.entries.map((e) => ({
    ...e,
    record: {
      ...e.record,
      start: "2026-12-31T10:00",
      rate: 10000,
      duration: 1,
      breaks: [],
    },
  }));
  expect(dayTotal(short)).toBe(333);

  expect(overview(report)).toEqual({
    paid: 480,
    receivedGross: 10000,
    received: null,
  });
  expect(
    history(b, "one", "2027-01")
      .slice(-2)
      .map((m) => m.total),
  ).toEqual([136000, 0]);
  await expect(
    repo.save(b, savePattern("one", { ...pattern, breaks: [[40, 600]] })),
  ).rejects.toThrow();
});
it("validates times and rest periods before saving", () => {
  const t = { from: "21:00", to: "06:00", rests: [] };
  expect(readTimes(t).duration).toBe(540);
  expect(() => readTimes({ ...t, to: t.from })).toThrow();
  expect(() => readTimes({ ...t, rests: [["150", "80"]] })).toThrow();
});
it("retains the last valid midnight when editing existing records", () => {
  const t = { id: "id", name: "야간", start: 1320, duration: 1560, breaks: [] };
  expect(readTimes(schedule(t)).duration).toBe(t.duration);
});
