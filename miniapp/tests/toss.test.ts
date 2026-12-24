import { expect, it, vi } from "vitest";
import { tossRepository } from "../src/data/toss";
import { preferences } from "../src/data/records";
const mock = vi.hoisted(() => ({
  user: "a",
  values: new Map<string, string>(),
}));
vi.mock("@apps-in-toss/web-framework", () => ({
  User: { getAnonymousKey: async () => ({ type: "HASH", hash: mock.user }) },
  Storage: {
    getItem: async (key: string) => mock.values.get(key) ?? null,
    setItem: async (key: string, value: string) => mock.values.set(key, value),
  },
}));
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
