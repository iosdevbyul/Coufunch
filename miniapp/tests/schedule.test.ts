import { expect, it } from "vitest";
import { readTimes, schedule, type Schedule } from "../src/app/schedule";
import { calculateShift } from "../src/domain/shift";

const day: Schedule = {
  from: "08:00",
  to: "17:00",
  next: false,
  rests: [["12:00", "13:00"]],
};
const night: Schedule = {
  from: "22:00",
  to: "07:00",
  next: true,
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
    readTimes({ ...night, to: "22:00", rests: [["21:30", "22:00"]] }).breaks,
  ).toEqual([[1410, 1440]]);
});
