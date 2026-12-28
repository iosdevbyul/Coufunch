import {
  vendTime,
  halfAngle,
  height,
  rayLength,
  vision,
  width,
  type Run,
  type Point,
  type Obstacle,
} from "./engine";

type C = CanvasRenderingContext2D;
const ink = "#10182c",
  steel = "#55718b",
  shade = "#202c49",
  light = "#9cb6c5",
  gold = "#ffca48",
  mint = "#64ffda",
  coral = "#ff6753";
function rect(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function plate(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  rim: string,
) {
  rect(c, x, y, w, h, ink);
  rect(c, x + 1, y + 1, w - 2, h - 2, col);
  rect(c, x + 1, y + 1, w - 2, 1, rim);
}
function stripe(c: C, x: number, y: number, w: number) {
  rect(c, x, y, w, 4, ink);
  for (let i = 0; i < w - 6; i += 8)
    for (let j = 0; j < 4; j++) rect(c, x + i + 3 - j, y + j, 4, 1, "#da9241");
}
function glow(c: C, x: number, y: number, r: number, color: string) {
  const fill = c.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, color);
  fill.addColorStop(1, "transparent");
  c.fillStyle = fill;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function floor(c: C) {
  rect(c, 0, 0, width, height, ink);
  for (let y = 25; y < 295; y += 16)
    for (let x = 8; x < 232; x += 16) {
      const n = (x * 77 + y * 17 + x * y) % 19;
      rect(c, x, y, 16, 16, "#2a3953");
      rect(
        c,
        x,
        y,
        15,
        15,
        ["#374963", "#384b67", "#394b67", "#3a4e69"][n % 4],
      );
      rect(c, x, y, 15, 1, "#40526c");
      if (n % 3 === 0) {
        rect(c, x + 3, y + 4, 3, 1, "#435572");
        rect(c, x + 7, y + 6, 1, 1, "#263a58");
      }
    }
  for (const x of [0, 231]) {
    for (let y = 20; y < 294; y += 24) {
      plate(c, x, y, 9, 24, "#273654", "#435371");
      rect(c, x + 2, y + 4, 4, 10, "#19273d");
      rect(c, x + 3, y + 5, 1, 9, steel);
      if (y % 72 === 20) {
        rect(c, x + 2, y + 8, 4, 12, "#4cbccd");
        rect(c, x + 3, y + 8, 2, 12, "#d2fffa");
        glow(c, x + 4, y + 12, 22, "#3ccce266");
      }
    }
  }
  for (const y of [121, 144, 231, 247])
    for (let x = 15; x < 230; x += 13) rect(c, x, y, 7, 1, "#a49867");
  for (const x of [22, 218])
    for (let y = 43; y < 248; y += 11) rect(c, x, y, 1, 5, "#607390");
  for (const x of [31, 192])
    for (const y of [130, 237]) {
      for (let a = 0; a < 2; a++)
        for (let j = 0; j < 7; j++)
          rect(
            c,
            x + a * 6 + (y === 130 ? -1 : 1) * Math.abs(3 - j),
            y + j,
            2,
            1,
            "#68788a",
          );
    }
  rect(c, 0, 0, width, 30, ink);
  rect(c, 9, 29, 222, 6, "#16223888");
  for (let x = 2; x < 240; x += 24)
    plate(c, x, 2, 22, 25, "#283955", "#566882");
  for (const x of [13, 158]) {
    plate(c, x, 7, 69, 21, "#526581", light);
    for (let y = 10; y < 26; y += 4) rect(c, x + 2, y, 65, 2, "#34445f");
    stripe(c, x + 2, 23, 65);
    for (const i of [x - 4, x + 68]) plate(c, i, 5, 5, 23, "#3c536d", steel);
    rect(c, x + 22, 4, 25, 3, "#cdfffb");
    glow(c, x + 35, 5, 26, "#6ceaff55");
  }
  for (const x of [90, 139]) {
    plate(c, x, 7, 11, 18, shade, steel);
    for (let j = 0; j < 4; j++) rect(c, x + 2, 10 + j * 3, 7, 1, steel);
  }
  rect(c, 0, 295, 240, 9, ink);
  for (let x = 4; x < 240; x += 22) plate(c, x, 296, 21, 6, "#293856", steel);
  stripe(c, 94, 296, 52);
}
function box(c: C, x: number, y: number, w: number, h: number) {
  plate(c, x, y, w, h, "#be6b3e", "#ffe49d");
  rect(c, x + 1, y + 2, w - 2, Math.floor(h * 0.38), "#efab5b");
  rect(c, x + Math.floor(w / 2) - 2, y + 1, 3, Math.ceil(h * 0.6), "#ffe298");
  rect(c, x + 1, y + h - 3, w - 2, 2, "#914632");
  if (w >= 12) {
    rect(c, x + 3, y + h - 7, 5, 4, "#ffe3bc");
    rect(c, x + 4, y + h - 6, 3, 1, "#84563b");
    rect(c, x + w - 4, y + Math.floor(h * 0.5), 2, 4, "#d7854a");
  }
}
function obstacle(c: C, { x, y, w, h, kind }: Obstacle, t: number) {
  rect(c, x + 2, y + 3, w + 1, h, "#101b3288");
  if (kind === "rack") {
    plate(c, x, y - 7, w, h + 7, shade, steel);
    for (let row = 0; row < 2; row++) {
      const sy = y - 6 + row * 16;
      let bx = x + 4;
      for (let j = 0; j < 3; j++) {
        const bw = j === 2 ? x + w - 4 - bx : 11 + ((x + j * 7 + row * 11) % 5);
        if ((row + j + x) % 4 === 0) {
          plate(c, bx, sy + 3, bw, 10, "#397c89", "#71d7c8");
          rect(c, bx + 3, sy + 6, bw - 6, 2, shade);
        } else box(c, bx, sy + 1, bw, 12);
        bx += bw + 1;
      }
      plate(c, x, sy + 12, w, 5, "#435d7a", "#8cabc0");
      rect(c, x + 6, sy + 13, 7, 2, "#fff2b4");
    }
    for (const post of [x, x + w - 4]) {
      plate(c, post, y - 8, 4, h + 9, "#c65c31", "#ffb349");
      for (let k = 0; k < 4; k++)
        rect(c, post + 1, y - 4 + k * 8, 1, 2, "#ffbf55");
    }
  } else if (kind === "case") {
    box(c, x, y - 3, w, h + 3);
    box(c, x + 6, y - 8, 14, 13);
  } else if (kind === "desk") {
    plate(c, x, y, w, h, shade, steel);
    for (let i = 0; i < 3; i++)
      plate(c, x + 2 + i * 15, y + h - 8, 14, 7, "#3e5869", steel);
    plate(c, x - 1, y - 2, w + 2, h - 5, "#688ca0", "#c2dece");
    box(c, x + 4, y - 6, 16, 14);
    plate(c, x + 27, y - 7, 16, 12, "#1c4154", light);
    rect(c, x + 29, y - 4, 10, 2, mint);
    rect(c, x + 29, y, 6, 1, mint);
    plate(c, x + 26, y + 7, 16, 5, light, "#e6fbff");
    rect(c, x + 21, y + 5, 3, 4, gold);
  } else if (kind === "belt") {
    plate(c, x, y, w, h, "#243549", steel);
    for (let j = 0; j < h - 4; j += 5) {
      rect(c, x + 4, y + 2 + j, w - 8, 3, "#52637e");
      rect(c, x + 4, y + 2 + j, w - 8, 1, "#7a8ca4");
    }
    for (const a of [x + 1, x + w - 4]) {
      rect(c, a, y + 2, 3, h - 4, "#69859c");
      for (let j = 0; j < 4; j++) rect(c, a + 1, y + 4 + j * 14, 1, 2, shade);
    }
    c.save();
    c.beginPath();
    c.rect(x + 4, y + 2, w - 8, h - 4);
    c.clip();
    for (let j = -1; j < 3; j++)
      box(
        c,
        x + 6,
        y + j * 31 + (Math.floor(t * 9 + (x > 100 ? 13 : 0)) % 31),
        14,
        14,
      );
    c.restore();
    for (const a of [y, y + h - 4]) stripe(c, x + 1, a, w - 2);
  } else {
    glow(c, x + 13, y + 6, 35, "#5bfff099");
    plate(c, x, y - 18, w, h + 18, "#138686", mint);
    rect(c, x + 2, y - 16, w - 4, 4, "#aeffeb");
    plate(c, x + 2, y - 11, 16, 18, "#255371", mint);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 3; i++) {
        const bx = x + 4 + i * 4,
          by = y - 9 + j * 7;
        rect(c, bx, by, 3, 5, [coral, gold, mint][(i + j) % 3]);
        rect(c, bx, by, 3, 1, "white");
        rect(c, bx, by + 5, 4, 1, "#91dbee");
      }
    plate(c, x + 19, y - 9, 5, 14, shade, steel);
    rect(c, x + 20, y - 5, 3, 2, t % 1 < 0.5 ? gold : mint);
    rect(c, x + 5, y + 9, 15, 6, ink);
    rect(c, x + 6, y + 9, 13, 2, "#055960");
  }
}
const body = [
  ".....kkkkkk.....",
  "...kkhhhhhhkk...",
  "..khhlllhhhhdk..",
  "..khllhhhhhhdkk.",
  ".khhhhhhhhhhhdk.",
  ".kddddddddddddk.",
  "..kbbssssssbbk..",
  "..kbssssssssbk..",
  "..kbssssssssbk..",
  "...kssoooossk...",
  "..kkbbbbbbbbkk..",
  ".kwhhtbbtthhwk..",
  ".kwhhtbbtthhwk..",
  ".kssllllllldsk..",
  "..kkhdddddhkk...",
  "...kbbbbbbbbk...",
  "...kbbbkkbbbk...",
];
function actor(c: C, p: Point, npc: boolean, step: number, face: number) {
  const x = Math.round(p.x) - 8,
    y = Math.round(p.y) - 18;
  const colors: Record<string, string> = {
    k: ink,
    b: "#283453",
    w: "#f4ffff",
    h: npc ? "#388cff" : "#ffa32a",
    d: npc ? "#1951b8" : "#e96724",
    l: npc ? "#8fdaff" : "#fff168",
    s: "#ffbc89",
    o: "#da7456",
    t: npc ? "#2469ed" : "#ec5d37",
  };
  rect(c, x, y + 16, 16, 4, "#0a102b88");
  for (let j = 0; j < body.length; j++) {
    const row = body[j];
    for (let i = 0; i < row.length; i++) {
      let code = row[i];
      if (j >= 6 && j <= 9 && face === 2 && code !== "." && i > 3 && i < 12)
        code = "b";
      if (code === ".") continue;
      const offset = face === -1 ? 15 - i : i;
      rect(c, x + offset, y + j - (step ? 1 : 0), 1, 1, colors[code]);
    }
  }
  if (face !== 2) {
    rect(c, x + 5 + face, y + 7 - (step ? 1 : 0), 2, 2, ink);
    rect(c, x + 10 + face, y + 7 - (step ? 1 : 0), 2, 2, ink);
  }
  for (const i of [-1, 1])
    rect(c, x + (i < 0 ? 3 : 9), y + 17 - (step === i ? 2 : 0), 5, 2, ink);
  if (npc) {
    rect(c, x + 1, y + 4 - (step ? 1 : 0), 14, 2, "#204594");
    rect(c, x + 7, y + 2 - (step ? 1 : 0), 3, 2, "#f2feff");
  } else rect(c, x + 7, y + 1 - (step ? 1 : 0), 2, 4, "#ffdf45");
}
function marker(c: C, p: Point, color: string, t: number) {
  const y = p.y + Math.round(Math.sin(t * 5) * 2);
  for (let k = 0; k < 5; k++) {
    rect(c, p.x - 7 + k, y + k, 15 - k * 2, 3, ink);
    rect(c, p.x - 6 + k, y + k, 13 - k * 2, 2, color);
  }
}
// The tiled floor and loading bays never move.
let background: HTMLCanvasElement | undefined;
export function draw(c: C, run: Run) {
  const { elapsed: t, map, player } = run;
  if (!background) {
    background = document.createElement("canvas");
    background.width = width;
    background.height = height;
    floor(background.getContext("2d")!);
  }
  c.drawImage(background, 0, 0);
  const { x, y } = map.spawn;
  rect(c, x - 17, y - 14, 34, 28, "#143f50");
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      rect(c, x + 17 * i - (i > 0 ? 8 : 0), y + j * 14, 9, 2, mint);
      rect(c, x + i * 17, y + j * 14 - (j > 0 ? 6 : 0), 2, 8, mint);
    }
  glow(c, x, y, 28, "#34ffce44");
  for (const g of run.guards) {
    const angle = Math.atan2(g.face.y, g.face.x);
    const color = g.mode === "chase" || g.alert > 0 ? "#ff5149" : "#ffce51";
    const gradient = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, vision(g));
    gradient.addColorStop(0, color + "91");
    gradient.addColorStop(1, color + "23");
    c.save();
    c.beginPath();
    c.rect(10, 28, 220, 266);
    c.clip();
    c.beginPath();
    c.moveTo(g.x, g.y);
    for (let k = -32; k <= 32; k++) {
      const a = angle + (halfAngle * k) / 32,
        dir = { x: Math.cos(a), y: Math.sin(a) };
      const length = rayLength(map, g, dir, vision(g));
      c.lineTo(
        Math.round(g.x + dir.x * length),
        Math.round(g.y + dir.y * length),
      );
    }
    c.closePath();
    c.fillStyle = gradient;
    c.fill();
    c.strokeStyle = color + "aa";
    c.lineWidth = 0.65;
    c.stroke();
    c.restore();
  }
  // Sort sprites by their feet so a rack hides a runner behind it.
  const objects = map.obstacles.map((b) => ({
    bottom: b.y + b.h,
    paint: () => obstacle(c, b, t),
  }));
  const step = (time: number) => (Math.sin(time) > 0 ? 1 : -1);
  for (const g of run.guards)
    objects.push({
      bottom: g.y,
      paint: () => {
        actor(c, g, true, step(t * 11), Math.round(g.face.x));
        if (g.alert > 0 || g.mode === "chase") {
          const x = g.x - 1,
            y = g.y - 31;
          rect(c, x - 2, y - 1, 7, 11, ink);
          rect(c, x, y, 3, 5, coral);
          rect(c, x, y + 7, 3, 2, coral);
        }
      },
    });
  objects.push({
    bottom: player.y,
    paint: () => {
      actor(c, player, false, run.walking ? step(t * 19) : 0, run.facing);
      if (run.can) {
        plate(c, player.x + 6, player.y - 15, 6, 10, mint, "white");
        rect(c, player.x + 7, player.y - 11, 4, 2, "#028f91");
      }
    },
  });
  objects.sort((a, b) => a.bottom - b.bottom).forEach((o) => o.paint());
  if (run.can) marker(c, { x, y: y - 26 }, mint, t);
  else if (run.filling > 0) {
    plate(c, map.machine.x - 20, map.machine.y + 24, 40, 6, shade, steel);
    rect(
      c,
      map.machine.x - 18,
      map.machine.y + 26,
      Math.round((36 * run.filling) / vendTime),
      2,
      mint,
    );
  } else marker(c, { x: map.machine.x, y: map.machine.y + 5 }, gold, t);
  if (!run.elapsed) marker(c, { x: player.x, y: player.y - 29 }, mint, t);
}
