import type { Entry, Pattern } from "../data/schema";
import { DataError } from "../data/schema";
import { clock, minutes } from "./presentation";

const day = 1440;
type Rest = [from: string, to: string, days?: { from?: number; to?: number }];
export type Schedule = {
  from: string;
  to: string;
  rests: Rest[];
  early?: string;
  earlyDay?: number;
  // Only persisted shifts of 24 hours or longer need a day beyond the clocks.
  extendedEndDay?: 1 | 2;
};

export function schedule(t?: Entry | Pattern, restoreEarly = true): Schedule {
  const start = t
    ? typeof t.start === "string"
      ? minutes(t.start.slice(11))
      : t.start
    : 0;
  const scheduled = t && "scheduled" in t ? t.scheduled : undefined;
  const end = start + (scheduled ?? t?.duration ?? 0);
  const actual = start + (t?.duration ?? 0);
  return {
    from: t ? clock(start) : "",
    to: t ? clock(end) : "",
    early: restoreEarly && scheduled ? clock(actual) : "",
    earlyDay:
      restoreEarly && scheduled && scheduled > day
        ? Math.floor(actual / day)
        : undefined,
    extendedEndDay: end - start >= day ? (end === 2 * day ? 2 : 1) : undefined,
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
export function checkoutDay(data: Schedule) {
  return data.extendedEndDay ?? (time(data.to) < time(data.from) ? 1 : 0);
}
export function shiftDuration(data: Schedule) {
  return time(data.to) + checkoutDay(data) * day - time(data.from);
}

export function departureDay(data: Schedule) {
  if (shiftDuration(data) > day && data.earlyDay !== undefined)
    return data.earlyDay;
  return checkoutDay(data) && time(data.early ?? "") < time(data.from) ? 1 : 0;
}

export function breakDay(data: Schedule, rest: Rest, side: "from" | "to") {
  const duration = shiftDuration(data);
  if (duration > day && rest[2]?.[side] !== undefined) return rest[2][side];
  const n = time(rest[side === "from" ? 0 : 1]);
  const start = time(data.from);
  if (!checkoutDay(data)) return 0;
  if (n < start || (n === start && side === "to" && duration >= day)) return 1;
  return 0;
}

export function readTimes(data: Schedule) {
  const start = time(data.from);
  const planned = shiftDuration(data);
  if (!Number.isInteger(planned))
    throw new DataError("출근과 퇴근 시각을 입력해 주세요.");
  if (planned <= 0)
    throw new DataError("출근과 퇴근 시각을 다르게 입력해 주세요.");
  const duration = data.early
    ? time(data.early) + departureDay(data) * day - start
    : planned;
  if (
    data.early &&
    (!Number.isInteger(duration) || duration <= 0 || duration >= planned)
  )
    throw new DataError(
      "조퇴 시각은 출근 후부터 예정 퇴근 전까지 입력해 주세요.",
    );
  const breaks = data.rests.map((rest, i): [number, number] => {
    const from = time(rest[0]) + breakDay(data, rest, "from") * day - start;
    const to = time(rest[1]) + breakDay(data, rest, "to") * day - start;
    if (data.early && to > duration && to <= planned)
      throw new DataError(
        `휴게 ${i + 1}은 조퇴 전에 실제로 쉰 시간만 입력해 주세요.`,
      );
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
  return {
    start,
    duration,
    breaks,
    ...(data.early ? { scheduled: planned } : {}),
  };
}
