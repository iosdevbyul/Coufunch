import { beforeEach, expect, test, vi } from "vitest";
import {
  advance,
  blocked,
  createRun,
  distance,
  limit,
  outbound,
  sees,
  still,
} from "../src/features/vest-escape/engine";
import { scoreStore } from "../src/features/vest-escape/score";

const storage = vi.hoisted(() => ({
  user: "first",
  raw: new Map<string, string>(),
  write: vi.fn(async (key: string, value: string) => {
    storage.raw.set(key, value);
  }),
}));
vi.mock("@apps-in-toss/web-framework", () => ({
  User: { getAnonymousKey: async () => ({ type: "HASH", hash: storage.user }) },
  Storage: {
    getItem: async (key: string) => storage.raw.get(key) ?? null,
    setItem: storage.write,
  },
}));
beforeEach(() => {
  storage.user = "first";
  storage.raw.clear();
  storage.write.mockClear();
});
function play(patrols = outbound.patrols) {
  const run = createRun({ ...outbound, patrols });
  run.phase = "running";
  return run;
}
const up = { x: 0, y: -1 },
  right = { x: 1, y: 0 },
  down = { x: 0, y: 1 },
  left = { x: -1, y: 0 };

test("diagonal input is normalized and movement cannot tunnel through a rack or boundary", () => {
  const run = play([]);
  advance(run, { x: 1, y: -1 }, 0.2);
  expect(distance(run.player, outbound.spawn)).toBeCloseTo(11.6);
  advance(run, right, 3);
  expect(run.player.x).toBeGreaterThan(159);
  expect(run.player.x).toBeLessThanOrEqual(160);
  expect(blocked(outbound, run.player)).toBe(false);
  advance(run, down, 3);
  advance(run, right, 3);
  expect(run.player.x).toBeGreaterThan(224);
  expect(run.player.y).toBeGreaterThan(288);
  expect(blocked(outbound, run.player)).toBe(false);
  for (const obj of outbound.obstacles)
    expect(blocked(outbound, { x: obj.x + 1, y: obj.y + 1 })).toBe(true);
});
test("patrol turns at the endpoint and only sees the forward cone in range", () => {
  const run = play();
  const guard = run.guards[0];
  expect(sees(outbound, guard, { x: 99, y: 133 })).toBe(true);
  expect(sees(outbound, guard, { x: 35, y: 133 })).toBe(false);
  expect(sees(outbound, guard, { x: 140, y: 133 })).toBe(false);
  expect(sees(outbound, guard, { x: 66, y: 145 })).toBe(false);
  guard.x = 207;
  advance(run, still, 0.2);
  expect(guard.face.x).toBe(-1);
  expect(guard.x).toBeLessThan(207);
});
test("a stack of boxes occludes sight even with a clear target in range", () => {
  const run = play();
  const guard = run.guards[0];
  Object.assign(guard, { x: 94, y: 106 });
  const target = { x: 142, y: 106 };
  expect(sees(outbound, guard, target)).toBe(false);
  expect(sees({ ...outbound, obstacles: [] }, guard, target)).toBe(true);
});
test("detection starts a pursuit, loss of sight returns the guard to patrol", () => {
  const run = play([outbound.patrols[0]]);
  run.player = { x: 105, y: 133 };
  const g = run.guards[0];
  advance(run, still, 0.1);
  expect(g.mode).toBe("patrol");
  advance(run, still, 0.3);
  expect(g.mode).toBe("chase");
  run.player = { x: 120, y: 190 };
  advance(run, still, 1);
  expect(g.mode).toBe("return");
  advance(run, still, 2);
  expect(g.mode).toBe("patrol");
  expect(g.y).toBe(133);
});
test("contact ends the run and freezes all simulation", () => {
  const run = play();
  run.player = { x: 102, y: 133 };
  advance(run, still, 2);
  expect(run.phase).toBe("caught");
  const elapsed = run.elapsed;
  advance(run, right, 10);
  expect(run.elapsed).toBe(elapsed);
  expect(run.player.x).toBe(102);
});
test("the vending zone needs three consecutive seconds and pausing freezes progress", () => {
  const run = play([]);
  run.player = { x: 120, y: 53 };
  advance(run, still, 2.8);
  expect(run.can).toBe(false);
  advance(run, down, 0.2);
  expect(run.filling).toBe(0);
  advance(run, up, 0.2);
  advance(run, still, 1);
  run.phase = "paused";
  const previous = JSON.stringify(run);
  advance(run, right, 60);
  expect(JSON.stringify(run)).toBe(previous);
  run.phase = "running";
  advance(run, still, 1.75);
  expect(run.can).toBe(false);
  advance(run, still, 0.25);
  expect(run.can).toBe(true);
  expect(run.phase).toBe("running");
});
test("waiting at the start without a drink cannot win and expires after 60 seconds", () => {
  const run = play([]);
  advance(run, still, limit - 0.1);
  expect(run.phase).toBe("running");
  advance(run, still, 0.1);
  expect(run.phase).toBe("timeout");
  expect(run.elapsed).toBe(limit);
});
test("the actual outbound map can be completed with both guards active", () => {
  const run = play();
  // Move through the west aisle. No teleport, obstacle override or guard changes.
  const walk = (dir: typeof up, pixels: number) =>
    advance(run, dir, pixels / 58);
  walk(up, 82);
  walk(left, 39);
  walk(up, 60);
  walk(right, 15);
  walk(up, 78);
  walk(right, 24);
  advance(run, still, 3);
  expect(run.can).toBe(true);
  walk(left, 24);
  walk(down, 78);
  walk(left, 15);
  expect(run.guards.some((g) => g.mode === "chase")).toBe(true);
  walk(down, 60);
  walk(right, 39);
  walk(down, 82);
  expect(run.phase).toBe("won");
  expect(run.elapsed).toBeCloseTo(13, 1);
  expect(createRun()).toMatchObject({
    elapsed: 0,
    can: false,
    phase: "ready",
    player: outbound.spawn,
  });
});
test("best times survive reopening and never replace a faster record or payroll", async () => {
  storage.raw.set("coufunch.payroll.first", "unrelated");
  const scores = scoreStore(outbound.id);
  expect(await scores.read()).toBeNull();
  expect(await scores.finish(13480)).toBe(13480);
  expect(await scores.finish(15210)).toBe(13480);
  expect(storage.write).toHaveBeenCalledTimes(1);
  expect(await scores.finish(13000)).toBe(13000);
  expect(await scoreStore(outbound.id).read()).toBe(13000);
  expect(await scoreStore("other").read()).toBeNull();
  expect(storage.raw.get("coufunch.payroll.first")).toBe("unrelated");
  storage.user = "second";
  expect(await scoreStore(outbound.id).read()).toBeNull();
  await expect(scores.finish(12000)).rejects.toThrow();
});
test("corrupt scores and failed reads or writes are never reported as a saved best", async () => {
  const scores = scoreStore(outbound.id);
  storage.raw.set("coufunch.vest-escape.v1.outbound.first", "broken");
  await expect(scores.finish(14000)).rejects.toThrow();
  expect(storage.write).not.toHaveBeenCalled();
  storage.raw.clear();
  storage.write.mockRejectedValueOnce(new Error("full"));
  await expect(scores.finish(14000)).rejects.toThrow("full");
  expect(await scores.read()).toBeNull();
});
