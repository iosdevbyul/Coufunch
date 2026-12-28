export type Point = { x: number; y: number };
export type Obstacle = Point & {
  w: number;
  h: number;
  kind: "rack" | "case" | "belt" | "desk" | "machine";
};
export interface Warehouse {
  id: string;
  name: string;
  spawn: Point;
  machine: Point;
  obstacles: Obstacle[];
  patrols: {
    left: number;
    right: number;
    y: number;
    start: number;
    direction: 1 | -1;
  }[];
}
export const width = 240,
  height = 304,
  limit = 60,
  vendTime = 3;
export const outbound: Warehouse = {
  id: "outbound",
  name: "출고",
  spawn: { x: 120, y: 271 },
  machine: { x: 120, y: 41 },
  obstacles: [
    { kind: "machine", x: 107, y: 24, w: 26, h: 17 },
    { kind: "rack", x: 31, y: 63, w: 55, h: 29 },
    { kind: "rack", x: 154, y: 63, w: 55, h: 29 },
    { kind: "case", x: 109, y: 95, w: 22, h: 19 },
    { kind: "belt", x: 41, y: 153, w: 26, h: 57 },
    { kind: "belt", x: 173, y: 153, w: 26, h: 57 },
    { kind: "desk", x: 95, y: 155, w: 50, h: 23 },
    { kind: "case", x: 79, y: 205, w: 22, h: 19 },
    { kind: "case", x: 139, y: 205, w: 22, h: 19 },
    { kind: "rack", x: 24, y: 251, w: 51, h: 27 },
    { kind: "rack", x: 165, y: 251, w: 51, h: 27 },
  ],
  patrols: [
    { left: 32, right: 208, y: 133, start: 54, direction: 1 },
    { left: 32, right: 208, y: 240, start: 158, direction: 1 },
  ],
};
export type Phase =
  "ready" | "running" | "paused" | "won" | "caught" | "timeout";
type Guard = Point & {
  face: Point;
  alert: number;
  mode: "patrol" | "chase" | "return";
  last: Point;
  trail: Point[];
  direction: number;
};
export interface Run {
  map: Warehouse;
  phase: Phase;
  player: Point;
  guards: Guard[];
  elapsed: number;
  filling: number;
  can: boolean;
  walking: boolean;
  facing: number;
}
export const still = { x: 0, y: 0 };
const copy = ({ x, y }: Point) => ({ x, y });
export function createRun(map = outbound): Run {
  return {
    map,
    phase: "ready",
    player: copy(map.spawn),
    elapsed: 0,
    filling: 0,
    can: false,
    walking: false,
    facing: 0,
    guards: map.patrols.map(({ start: x, y, direction }) => ({
      x,
      y,
      direction,
      face: { x: direction, y: 0 },
      alert: 0,
      mode: "patrol",
      last: { x, y },
      trail: [],
    })),
  };
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
export function blocked(map: Warehouse, p: Point) {
  const r = 5;
  return (
    p.x < 10 + r ||
    p.x > width - 10 - r ||
    p.y < 28 + r ||
    p.y > height - 10 - r ||
    map.obstacles.some(
      (b) =>
        Math.hypot(
          p.x - clamp(p.x, b.x, b.x + b.w),
          p.y - clamp(p.y, b.y, b.y + b.h),
        ) < r,
    )
  );
}
// Segment vs. rectangle slabs, used by both the light mask and perception.
export function rayLength(
  map: Warehouse,
  from: Point,
  dir: Point,
  range: number,
) {
  let nearest = range;
  for (const b of map.obstacles) {
    const dx = dir.x || 1e-10,
      dy = dir.y || 1e-10;
    const l = (b.x - from.x) / dx,
      r = (b.x + b.w - from.x) / dx,
      t = (b.y - from.y) / dy,
      d = (b.y + b.h - from.y) / dy;
    const enter = Math.max(0, Math.min(l, r), Math.min(t, d));
    if (enter <= Math.min(Math.max(l, r), Math.max(t, d)))
      nearest = Math.min(enter, nearest);
  }
  return nearest;
}
export const halfAngle = Math.PI / 5;
export function vision(g: Guard) {
  return g.mode === "chase" ? 88 : 74;
}
export function sees(map: Warehouse, g: Guard, p: Point) {
  const len = distance(p, g);
  if (!len) return true;
  const dir = { x: (p.x - g.x) / len, y: (p.y - g.y) / len };
  return (
    len <= vision(g) &&
    dir.x * g.face.x + dir.y * g.face.y >= Math.cos(halfAngle) &&
    rayLength(map, g, dir, len) >= len
  );
}
function move(map: Warehouse, p: Point, dir: Point, amount: number) {
  const scale = amount / Math.max(1, Math.hypot(dir.x, dir.y));
  const x = p.x + dir.x * scale,
    y = p.y + dir.y * scale;
  if (!blocked(map, { x, y: p.y })) p.x = x;
  if (!blocked(map, { x: p.x, y })) p.y = y;
}
function approach(run: Run, g: Guard, dest: Point, speed: number) {
  const len = distance(g, dest);
  if (len < 0.01) return true;
  g.face = { x: (dest.x - g.x) / len, y: (dest.y - g.y) / len };
  move(run.map, g, g.face, Math.min(speed, len));
  return distance(g, dest) < 0.01;
}
function updateGuard(run: Run, g: Guard, i: number, dt: number) {
  const seesPlayer = sees(run.map, g, run.player);
  g.alert = clamp(g.alert + (seesPlayer ? dt * 4 : -dt * 2.5), 0, 1);
  if (g.alert >= 1 && g.mode !== "chase") {
    g.mode = "chase";
    g.trail.push(copy(g));
  }
  if (g.mode === "chase") {
    if (seesPlayer) g.last = copy(run.player);
    // Retrace the chase around cover instead of walking through racks.
    if (distance(g, g.trail[g.trail.length - 1]) > 3) g.trail.push(copy(g));
    const before = copy(g);
    const reached = approach(run, g, g.last, 44 * dt);
    if (!seesPlayer && (reached || distance(before, g) < 0.001))
      g.mode = "return";
  } else if (g.mode === "return") {
    if (approach(run, g, g.trail[g.trail.length - 1], 32 * dt)) g.trail.pop();
    if (!g.trail.length) g.mode = "patrol";
  } else {
    const path = run.map.patrols[i];
    if (
      approach(
        run,
        g,
        { x: g.direction > 0 ? path.right : path.left, y: path.y },
        (25 + 3 * i) * dt,
      )
    )
      g.direction *= -1;
  }
  if (distance(g, run.player) < 10) run.phase = "caught";
}
function tick(run: Run, input: Point, dt: number) {
  run.elapsed = Math.min(limit, run.elapsed + dt);
  if (run.elapsed >= limit - 1e-8) {
    run.elapsed = limit;
    run.phase = "timeout";
    return;
  }
  const before = copy(run.player);
  move(run.map, run.player, input, 58 * dt);
  run.walking = distance(before, run.player) > 0.001;
  if (run.walking)
    run.facing =
      Math.abs(input.x) > Math.abs(input.y)
        ? Math.sign(input.x)
        : input.y < 0
          ? 2
          : 0;
  run.guards.forEach((g, i) => updateGuard(run, g, i, dt));
  if (run.phase !== "running") return;
  if (!run.can) {
    if (distance(run.player, run.map.machine) <= 18) {
      run.filling = Math.min(vendTime, run.filling + dt);
      if (run.filling >= vendTime - 1e-8) {
        run.can = true;
        run.filling = vendTime;
      }
    } else run.filling = 0;
  } else if (distance(run.player, run.map.spawn) <= 17) run.phase = "won";
}
export function advance(run: Run, input: Point, seconds: number) {
  // Substeps bound displacement even on a slow device.
  while (seconds > 1e-9 && run.phase === "running") {
    const dt = Math.min(seconds, 1 / 60);
    tick(run, input, dt);
    seconds -= dt;
  }
}
