import { it, expect, vi } from "vitest";
import { repository } from "../src/data/repository";
import {
  changeStatus,
  deleteEntry,
  saveEntry,
  saveSite,
  deleteSite,
  saveRule,
  deleteRule,
  preferences,
  payment,
  setProfile,
  monthly,
  type Settings,
  type Timing,
} from "../src/data/records";
import { MemoryStore } from "./memory";

const settings: Settings = {
  name: "센터",
  mode: "customHourly",
  wage: 12000,
  nightEnabled: true,
  overtimeEnabled: true,
  weekStart: 1,
};
const timing: Timing = {
  start: "2026-12-31T22:00",
  duration: 600,
  breaks: [[120, 180]],
  status: "completed",
  holiday: true,
};
async function setup() {
  const store = new MemoryStore();
  const repo = repository(store);
  const book = await repo.save(await repo.load(), saveSite(settings));
  return { store, repo, book, id: book.sites[0].id };
}
it("restores snapshots and attributes the entire holiday shift to the start month", async () => {
  const { repo, book, store, id } = await setup();
  let b = await repo.save(book, saveEntry(id, timing));
  const key = b.records[0].id;
  b = await repo.save(
    b,
    saveSite({ ...settings, wage: 15000, nightEnabled: false }, id),
  );
  b = await repo.save(b, saveEntry(id, { ...timing, incentive: 1000 }, key));
  b = await repo.save(
    b,
    saveEntry(id, { ...timing, start: "2027-01-01T22:00" }),
  );
  const loaded = await repository(store).load();
  expect(loaded).toEqual(b);
  expect(loaded.records[0]).toMatchObject({
    id: key,
    rate: 12000,
    nightEnabled: true,
  });
  expect(loaded.records[1]).toMatchObject({ rate: 15000, nightEnabled: false });
  const report = monthly(loaded, id, "2026-12");
  expect(report.entries).toHaveLength(1);
  expect(report.entries[0].pay).toMatchObject({
    base: 108000,
    nightPay: 42000,
    extra: 0,
    holidayPay: 60000,
  });
  expect(report.summary.total).toBe(211000);
  expect(monthly(loaded, id, "2027-01").entries).toHaveLength(1);
});
it("rejects duplicate starts, orphan references and invalid breaks without overwriting", async () => {
  const { repo, book, store, id } = await setup();
  const b = await repo.save(book, saveEntry(id, timing));
  const before = store.raw;
  await expect(repo.save(b, saveEntry(id, timing))).rejects.toThrow("같은");
  await expect(repo.save(b, deleteSite(id))).rejects.toThrow("삭제");
  await expect(
    repo.save(
      b,
      saveEntry(id, { ...timing, breaks: [[10, 800]] }, b.records[0].id),
    ),
  ).rejects.toThrow();
  await expect(
    repo.save(b, (d) => {
      d.sites = [];
    }),
  ).rejects.toThrow();
  expect(store.raw).toBe(before);
});
it("keeps receipts unique, compares matching bases, and removes attached data", async () => {
  const { repo, book, id } = await setup();
  let b = await repo.save(book, saveEntry(id, timing));
  const key = b.records[0].id;
  b = await repo.save(b, payment(key, { amount: 200000, basis: "gross" }));
  expect(monthly(b, id, "2026-12").entries[0].difference).toBe(-10000);
  b = await repo.save(b, payment(key, { amount: 190000, basis: "net" }));
  expect(monthly(b, id, "2026-12").entries[0].difference).toBe(-18110); // 210000 less 0.9% employment only
  await expect(
    repo.save(b, saveEntry(id, { ...timing, status: "applied" }, key)),
  ).rejects.toThrow("입금");
  b = await repo.save(b, payment(key));
  expect(b.records[0].receipt).toBeUndefined();
  b = await repo.save(b, deleteEntry(key));
  b = await repo.save(b, deleteSite(id));
  expect((await repo.load()).sites).toHaveLength(0);
});
it("applies weekly awards across months and keeps profiles scoped", async () => {
  const { repo, book, id } = await setup();
  let b = book;
  const rule = {
    name: "주휴",
    period: "weekly" as const,
    required: 5,
    amount: 80000,
    enabled: true,
    stack: true,
  };
  b = await repo.save(b, saveRule(id, rule));
  for (let day = 27; day <= 31; day++)
    b = await repo.save(
      b,
      saveEntry(id, { ...timing, start: "2026-12-" + day + "T09:00" }),
    );
  const key = b.sites[0].rules[0].id;
  b = await repo.save(b, saveRule(id, { ...rule, amount: 90000 }, key));
  b = await repo.save(
    b,
    setProfile(id, "2027-01", {
      health: "notEnrolled",
      pension: "notEnrolled",
    }),
  );
  const january = monthly(b, id, "2027-01");
  expect(january.summary.bonus).toBe(90000);
  expect(january.coverage.net).toBe(89190);
  const december = monthly(b, id, "2026-12");
  expect(december.summary.bonus).toBe(0);
  expect(december.entries[0].record.start).toBe(
    timing.start.replace("22:", "09:"),
  );
  expect(december.coverage.net).toBe(
    december.summary.total - december.coverage.employment,
  );
  b = await repo.save(b, deleteRule(id, key));
  b = await repo.save(b, setProfile(id, "2027-01"));
  expect(monthly(b, id, "2027-01").coverage.net).toBeNull();
  expect(monthly(b, id, "2027-01").summary.total).toBe(0);
});
it("retains fixed pay and minimum wage snapshots and excludes projections", async () => {
  const { repo, book, id } = await setup();
  let b = await repo.save(
    book,
    saveSite({ ...settings, mode: "fixedDaily", wage: 90000 }, id),
  );
  b = await repo.save(
    b,
    saveEntry(id, { ...timing, duration: 270, scheduled: 540, breaks: [] }),
  );
  b = await repo.save(
    b,
    saveSite({ ...settings, mode: "minimumHourly", wage: undefined }, id),
  );
  b = await repo.save(
    b,
    saveEntry(id, {
      ...timing,
      start: "2026-12-01T09:00",
      status: "confirmed",
      holiday: false,
      breaks: [],
      duration: 60,
    }),
  );
  expect(monthly(b, id, "2026-12").summary).toMatchObject({
    total: 45000,
    forecast: { confirmed: 10320 },
  });
  await expect(
    repo.save(b, saveEntry(id, { ...timing, start: "2030-01-01T09:00" })),
  ).rejects.toThrow("최저시급");
});
it.each([
  "{",
  "null",
  "{}",
  '{"version":2}',
  '{"version":1,"sites":[]}',
  '{"version":1,"revision":0,"records":[{}],"sites":[],"profiles":[]}',
])("blocks corrupt or incompatible data %s", async (raw) => {
  const store = new MemoryStore(raw);
  await expect(repository(store).load()).rejects.toThrow();
  expect(store.raw).toBe(raw);
});
it("preserves committed state across read, write and verification failures", async () => {
  const { repo, book, id, store } = await setup();
  vi.spyOn(store, "read").mockRejectedValueOnce(new Error("unavailable"));
  await expect(repo.load()).rejects.toThrow("unavailable");
  vi.spyOn(store, "write")
    .mockRejectedValueOnce(new Error("full"))
    .mockResolvedValueOnce();
  await expect(repo.save(book, saveEntry(id, timing))).rejects.toThrow("full");
  await expect(repo.save(book, saveEntry(id, timing))).rejects.toThrow(
    "저장 결과",
  );
  expect(await repo.load()).toEqual(book);
  await expect(
    repo.save(book, saveSite({ ...settings, wage: NaN }, id)),
  ).rejects.toThrow();
});
it("serializes writers and rejects stale edits without losing preferences", async () => {
  const { repo, book, store, id } = await setup();
  const other = repository(store);
  const old = await other.load();
  const first = repo.save(
    book,
    preferences({
      paydayRemindersEnabled: false,
      paydayReminderShowAmount: true,
      confirmedShiftRemindersEnabled: true,
    }),
  );
  await expect(other.save(old, deleteSite(id))).rejects.toThrow("변경");
  expect((await other.load()).preferences?.paydayReminderShowAmount).toBe(true);
  expect(
    (await repo.save(await first, preferences())).preferences,
  ).toBeUndefined();
});

it("allows different starts on one day, merges overlaps and scopes queries by site", async () => {
  const { repo, id, book } = await setup();
  let b = await repo.save(book, saveSite({ ...settings, name: "다른 근무처" }));
  const other = b.sites[1].id;
  b = await repo.save(
    b,
    saveEntry(id, {
      ...timing,
      breaks: [
        [10, 30],
        [20, 40],
      ],
    }),
  );
  b = await repo.save(
    b,
    saveEntry(id, { ...timing, start: "2026-12-31T07:00", status: "applied" }),
  );
  b = await repo.save(b, saveEntry(other, timing));
  const first = monthly(b, id, "2026-12");
  expect(first.entries).toHaveLength(2);
  expect(first.entries[0].pay.worked).toBe(570);
  expect(first.summary.days).toBe(1);
  expect(first.summary.forecast.applied).toBeGreaterThan(0);
  expect(monthly(b, other, "2026-12").entries).toHaveLength(1);
});

it("restores a committed write even when the caller never receives confirmation", async () => {
  const { repo, store, id, book } = await setup();
  vi.spyOn(store, "write").mockImplementationOnce(async (raw) => {
    store.raw = raw;
    throw new Error("interrupted after commit");
  });
  await expect(repo.save(book, saveEntry(id, timing))).rejects.toThrow(
    "interrupted",
  );
  const persisted = store.raw;
  await expect(repo.save(book, saveEntry(id, timing))).rejects.toThrow("변경");
  expect(store.raw).toBe(persisted);
  const restored = await repository(store).load();
  expect(restored.records).toHaveLength(1);
  expect(restored.revision).toBe(book.revision + 1);
});
it("rejects a duplicate submit using the same revision and detects same-revision replacement", async () => {
  const { repo, store, id, book } = await setup();
  const changes = await Promise.allSettled([
    repo.save(book, saveEntry(id, timing)),
    repo.save(book, saveEntry(id, timing)),
  ]);
  expect(changes.map((c) => c.status)).toEqual(["fulfilled", "rejected"]);
  const original = await repo.load();
  expect(await repo.load(original)).toBe(original);
  const changed = { ...original, records: [] };
  store.raw = JSON.stringify(changed);
  expect(await repo.load(original)).toEqual(changed);
  await expect(
    repo.save(original, deleteEntry(original.records[0].id)),
  ).rejects.toThrow("변경");
});
it("retains all six prior days for a January 1 week end without leaking monthly pay", async () => {
  const { repo, id, book } = await setup();
  const saved = await repo.save(book, (b) => {
    saveSite({ ...settings, weekStart: 7 }, id)(b);
    for (const period of ["monthly", "weekly"] as const)
      saveRule(id, {
        period,
        required: 6,
        name: period,
        stack: true,
        enabled: true,
        amount: 60000,
      })(b);
    for (let d = 1; d <= 31; d++) {
      saveEntry(id, {
        ...timing,
        start: "2026-12-" + String(d).padStart(2, "0") + "T22:00",
        incentive: 1000,
      })(b);
    }
    saveEntry(id, { ...timing, start: "2027-01-01T06:00", scheduled: 660 })(b);
    saveEntry(id, {
      ...timing,
      start: "2027-01-01T22:00",
      status: "confirmed",
      incentive: 1000,
    })(b);
  });
  const report = monthly(saved, id, "2027-01");
  expect(report.summary).toMatchObject({
    days: 1,
    bonus: 60000,
    manualPay: 0,
    forecast: { confirmed: 210000 },
  });
  expect(report.allowances.map((a) => a.start)).toEqual(["2026-12-26"]);
  expect(report.entries).toHaveLength(2);
  expect(report.summary.total).toBe(report.entries[1].gross + 60000);
});

it("round-trips optional process labels on legacy entries without repricing or changing break offsets", async () => {
  const { repo, book, store, id } = await setup();
  let b = await repo.save(book, saveEntry(id, timing));
  const original = b.records[0];
  expect(original).not.toHaveProperty("process");
  b = await repo.save(b, saveSite({ ...settings, wage: 25000 }, id));
  for (const process of ["입고", "허브", "상품 검수", undefined]) {
    b = await repo.save(b, saveEntry(id, { ...timing, process }, original.id));
    const saved = await repository(store).load();
    expect(saved.records[0].process).toBe(process);
    expect(saved.records[0]).toMatchObject(original);
    expect(monthly(saved, id, "2026-12").summary.total).toBe(210000);
  }
  expect(JSON.parse(store.raw!).records[0]).not.toHaveProperty("process");
});
it("moves a single shift between forecasts and earned totals without duplicating pay or attendance", async () => {
  const { repo, book, store, id } = await setup();
  let b = await repo.save(
    book,
    saveRule(id, {
      period: "daily",
      required: 1,
      amount: 3000,
      stack: true,
      enabled: true,
      name: "출근",
    }),
  );
  b = await repo.save(
    b,
    saveEntry(id, {
      ...timing,
      process: "입고",
      incentive: 1000,
      status: "applied",
    }),
  );
  const key = b.records[0].id;
  for (const next of [
    "confirmed",
    "completed",
    "completed",
    "confirmed",
    "applied",
    "completed",
  ] as const) {
    b = await repo.save(b, changeStatus(key, next));
    const saved = await repository(store).load();
    expect(saved.records).toHaveLength(1);
    expect(saved.records[0]).toMatchObject({
      id: key,
      process: "입고",
      status: next,
      rate: 12000,
    });
    const { summary } = monthly(saved, id, "2026-12");
    expect(summary.total).toBe(next === "completed" ? 214000 : 0);
    expect(summary.days).toBe(next === "completed" ? 1 : 0);
    expect(summary.forecast[next]).toBe(210000);
    expect(summary.forecast.possible).toBe(210000);
  }
});
