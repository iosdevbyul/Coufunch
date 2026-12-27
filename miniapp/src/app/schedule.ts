import type { Entry, Pattern } from "../data/schema";
import { DataError } from "../data/schema";
import { clock, minutes } from "./presentation";

const day = 1440;
type Rest = [from: string, to: string, days?: { from?: number; to?: number }];
export type Schedule = {
  from: string;
  to: string;
  next: boolean;
  rests: Rest[];
  secondMidnight?: boolean;
};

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
    next: end >= day,
    secondMidnight: end === 2 * day,
    rests: (t?.breaks ?? []).map(([a, b]): Rest => {
      const rest: Rest = [clock(start + a), clock(start + b)];
      // A wall clock can occur twice in shifts longer than one day.
      if (end - start > day)
        rest[2] = {
          from: Math.floor((start + a) / day),
          to: Math.floor((start + b) / day),
        };
      return rest;
    }),
  };
}

function time(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? minutes(value) : NaN;
}
export function shiftDuration(data: Schedule) {
  const extra = !data.next
    ? 0
    : data.secondMidnight && data.to === "00:00"
      ? 2 * day
      : day;
  return time(data.to) + extra - time(data.from);
}

export function breakDay(data: Schedule, rest: Rest, side: "from" | "to") {
  const duration = shiftDuration(data);
  if (duration > day && rest[2]?.[side] !== undefined) return rest[2][side];
  const n = time(rest[side === "from" ? 0 : 1]);
  const start = time(data.from);
  if (!data.next) return 0;
  if (n < start || (n === start && side === "to" && duration >= day)) return 1;
  return 0;
}

export function readTimes(data: Schedule) {
  const start = time(data.from);
  const duration = shiftDuration(data);
  if (!Number.isInteger(duration) || duration <= 0)
    throw new DataError(
      "출퇴근 시간을 확인해 주세요. 자정을 넘으면 다음 날 퇴근을 선택하세요.",
    );
  const breaks = data.rests.map((rest, i): [number, number] => {
    // Older schedule callers pass both endpoints as decimal minute offsets.
    const offsets = /^\d+$/.test(rest[0]) && /^\d+$/.test(rest[1]);
    const from = offsets
      ? Number(rest[0])
      : time(rest[0]) + breakDay(data, rest, "from") * day - start;
    const to = offsets
      ? Number(rest[1])
      : time(rest[1]) + breakDay(data, rest, "to") * day - start;
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to > duration ||
      from >= to
    )
      throw new DataError(
        `휴게 ${i + 1}의 시작과 종료를 근무 시간 안에 순서대로 입력해 주세요.`,
      );
    return [from, to];
  });
  const sorted = [...breaks].sort((a, b) => a[0] - b[0]);
  if (sorted.some(([from], i) => i > 0 && from < sorted[i - 1][1]))
    throw new DataError("휴게 시간이 겹쳐요. 시작과 종료를 확인해 주세요.");
  return { start, duration, breaks };
}
