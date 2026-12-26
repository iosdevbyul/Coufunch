import { beforeEach, expect, it, vi } from "vitest";
import { IdentityError, empty } from "../src/data/schema";
import { tossRepository } from "../src/data/toss";
import { saveSite, preferences } from "../src/data/records";
const mock = vi.hoisted(() => ({
  user: "a",
  unavailable: false,
  values: new Map<string, string>(),
}));
vi.mock("@apps-in-toss/web-framework", () => ({
  User: {
    getAnonymousKey: async () => {
      if (mock.unavailable) throw Error("bridge rejected");
      return { type: "HASH", hash: mock.user };
    },
  },
  Storage: {
    getItem: async (key: string) => mock.values.get(key) ?? null,
    setItem: async (key: string, value: string) => mock.values.set(key, value),
  },
}));
beforeEach(() => {
  mock.user = "a";
  mock.values.clear();
  mock.unavailable = false;
});
it("scopes SDK storage by anonymous key and fails closed when it changes", async () => {
  const repo = tossRepository();
  const data = await repo.save(
    await repo.load(),
    preferences({
      paydayRemindersEnabled: true,
      paydayReminderShowAmount: false,
      confirmedShiftRemindersEnabled: false,
    }),
  );
  expect(await tossRepository().load()).toEqual(data);
  mock.user = "b";
  await expect(repo.save(data, preferences())).rejects.toThrow("사용자");
  expect((await tossRepository().load()).preferences).toBeUndefined();
  mock.user = "";
  await expect(tossRepository().load()).rejects.toThrow("사용자");
});
it("fails closed on an identity bridge rejection and preserves the saved document", async () => {
  const repo = tossRepository();
  const b = await repo.load();
  mock.unavailable = true;
  await expect(repo.save(b, preferences())).rejects.toBeInstanceOf(
    IdentityError,
  );
  expect(mock.values.size).toBe(0);
});
it("keeps a reset local to the current account", async () => {
  const seed = async () => {
    const r = tossRepository();
    return r.save(
      await r.load(),
      saveSite({
        name: mock.user,
        mode: "customHourly",
        wage: 12000,
        weekStart: 1,
        nightEnabled: true,
        overtimeEnabled: true,
      }),
    );
  };
  const a = await seed();
  mock.user = "b";
  await seed();
  const r = tossRepository();
  await r.save(await r.load(), (b) =>
    Object.assign(b, empty(), { revision: b.revision }),
  );
  expect((await tossRepository().load()).sites).toEqual([]);
  mock.user = "a";
  expect(await tossRepository().load()).toEqual(a);
});
