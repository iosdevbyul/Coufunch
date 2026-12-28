import { expect, it } from "vitest";
import { readTimes, schedule, type Schedule } from "../src/app/schedule";
import { calculateShift } from "../src/domain/shift";

const day: Schedule = {
  from: "08:00",
  to: "17:00",
  rests: [["12:00", "13:00"]],
};
const night: Schedule = {
  from: "22:00",
  to: "07:00",
  rests: [
    ["23:45", "00:15"],
    ["03:00", "03:30"],
  ],
};

it("converts clock times to offsets again after moving clock-in", () => {
  expect(readTimes(day)).toEqual({
    start: 480,
    duration: 540,
    breaks: [[240, 300]],
  });
  expect(readTimes({ ...day, from: "09:00" }).breaks).toEqual([[180, 240]]);
});
it("preserves multiple breaks across midnight and uses the same premium rules", () => {
  const shift = readTimes(night);
  expect(shift.breaks).toEqual([
    [105, 135],
    [300, 330],
  ]);
  expect(schedule({ id: "one", name: "야간", ...shift }).rests).toEqual(
    night.rests,
  );
  expect(
    calculateShift({ ...shift, start: "2026-12-31T22:00", rate: 12000 }),
  ).toMatchObject({ worked: 480, total: 138000 });
});
it("accepts adjacent breaks in either order without sorting the stored list", () => {
  expect(
    readTimes({
      ...day,
      rests: [
        ["13:00", "13:30"],
        ["12:30", "13:00"],
      ],
    }).breaks,
  ).toEqual([
    [300, 330],
    [270, 300],
  ]);
});
it("rejects overlapping, reversed, missing, malformed and out-of-shift endpoints", () => {
  for (const rests of [
    [
      ["12:15", "12:30"],
      ["12:00", "13:00"],
    ],
    [
      ["12:00", "13:00"],
      ["12:00", "13:00"],
    ],
    [["13:00", "12:00"]],
    [["12:00", "12:00"]],
    [["", "12:00"]],
    [["12:70", "13:15"]],
    [["07:45", "08:15"]],
    [["16:30", "17:01"]],
  ] satisfies Schedule["rests"][])
    expect(() => readTimes({ ...day, rests })).toThrow();
  expect(() =>
    readTimes({
      ...night,
      rests: [
        ["23:45", "00:30"],
        ["00:05", "01:00"],
      ],
    }),
  ).toThrow(/겹쳐/);
  expect(() => readTimes({ ...night, rests: [["07:00", "07:10"]] })).toThrow();
});
it("preserves next-day and second-midnight offsets in long saved templates", () => {
  const original = {
    id: "t",
    name: "장시간",
    start: 1320,
    duration: 1560,
    breaks: [
      [30, 60],
      [1470, 1500],
      [1540, 1560],
    ] as [number, number][],
  };
  expect(readTimes(schedule(original)).breaks).toEqual(original.breaks);
  expect(
    readTimes({
      ...night,
      extendedEndDay: 1,
      to: "22:00",
      rests: [["21:30", "22:00"]],
    }).breaks,
  ).toEqual([[1410, 1440]]);
});
it("infers overnight checkout from clocks alone and resets immediately for daytime", () => {
  const shift: Schedule = {
    from: "21:00",
    to: "03:00",
    rests: [["00:00", "00:30"]],
  };
  expect(readTimes(shift)).toEqual({
    start: 1260,
    duration: 360,
    breaks: [[180, 210]],
  });
  expect(readTimes({ ...shift, to: "02:30" }).duration).toBe(330);
  expect(
    readTimes({ ...shift, to: "00:00", rests: [["23:30", "00:00"]] }),
  ).toMatchObject({ duration: 180, breaks: [[150, 180]] });
  expect(readTimes({ ...shift, from: "01:00", rests: [] }).duration).toBe(120);
  expect(() => readTimes({ ...shift, rests: [["02:45", "03:15"]] })).toThrow();
  expect(() => readTimes({ ...shift, rests: [["0", "30"]] })).toThrow();
});
it("converts early departure clocks relative to the scheduled overnight interval", () => {
  const planned: Schedule = { from: "21:00", to: "03:00", rests: [] };
  expect(readTimes({ ...planned, early: "23:45" })).toMatchObject({
    duration: 165,
    scheduled: 360,
  });
  expect(readTimes({ ...planned, early: "00:00" })).toMatchObject({
    duration: 180,
    scheduled: 360,
  });
  expect(
    readTimes({ ...planned, early: "01:30", rests: [["00:00", "00:30"]] }),
  ).toMatchObject({ duration: 270, scheduled: 360, breaks: [[180, 210]] });
  expect(readTimes({ ...day, early: "15:30" })).toMatchObject({
    duration: 450,
    scheduled: 540,
  });
  for (const early of ["03:00", "04:00", "20:59", "21:00", "13:65"])
    expect(() => readTimes({ ...planned, early })).toThrow(/조퇴/);
  expect(() =>
    readTimes({ ...planned, early: "01:00", rests: [["00:45", "01:15"]] }),
  ).toThrow(/조퇴/);
});
