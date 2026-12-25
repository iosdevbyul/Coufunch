import type { Entry, Pattern } from "../data/schema";
import { DataError } from "../data/schema";
import { clock, minutes } from "./presentation";

export function schedule(t?: Entry | Pattern): Schedule {
  const start = t
    ? typeof t.start === "string"
      ? minutes(t.start.slice(11))
      : t.start
    : 0;
  const end = start + (t?.duration ?? 0);
  return {
    from: t ? clock(start) : "",
    to: t ? clock(end) : "",
    next: end >= 1440,
    secondMidnight: end === 2880,
    rests: (t?.breaks ?? []).map(([a, b]) => [String(a), String(b)]),
  };
}
export type Schedule = {
  from: string;
  to: string;
  next: boolean;
  rests: string[][];
  secondMidnight?: boolean;
};
export function readTimes(data: Schedule) {
  const start = minutes(data.from);
  const duration =
    minutes(data.to) +
    (data.next
      ? data.secondMidnight && data.to === "00:00"
        ? 2880
        : 1440
      : 0) -
    start;
  if (!Number.isInteger(duration) || duration <= 0)
    throw new DataError(
      "출퇴근 시간을 확인해 주세요. 자정을 넘으면 다음 날 퇴근을 선택하세요.",
    );
  const breaks = data.rests.map(([a, b]): [number, number] => {
    if (
      !a ||
      !b ||
      !Number.isInteger(+a) ||
      !Number.isInteger(+b) ||
      +a < 0 ||
      +a >= +b ||
      +b > duration
    )
      throw new DataError("휴게 시작과 종료를 근무 시간 안에 입력해 주세요.");
    return [+a, +b];
  });
  return { start, duration, breaks };
}
