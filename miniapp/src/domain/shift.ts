import { standardPay } from "./dailyRates";
export interface Shift {
  process?: string;
  dailyTable2026?: boolean;
  requestedOvertime?: number;
  start: string; // YYYY-MM-DDTHH:mm in Korea
  duration?: number;
  scheduled?: number;
  breaks?: readonly (readonly [number, number])[];
  mode?: "minimumHourly" | "customHourly" | "fixedDaily";
  rate?: number;
  fixed?: number;
  nightEnabled?: boolean;
  overtimeEnabled?: boolean;
  holiday?: boolean;
  holidayMinutes?: number;
}

export class PayError extends Error {}
export function integer(n: number) {
  if (!Number.isSafeInteger(n)) throw new RangeError("unsafeInteger");
  return n;
}
export function civilMinute(local: string) {
  const ms = Date.parse(local + "Z");
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local) ||
    !Number.isFinite(ms) ||
    new Date(ms).toISOString().slice(0, 16) !== local
  )
    throw new PayError("invalidTimeRange");
  return ms / 60000;
}
export function minimumRate(start: string) {
  civilMinute(start);
  return (
    ({ 2026: 10320, 2027: 10700 } as Record<string, number>)[
      start.slice(0, 4)
    ] ?? null
  );
}

// Keep exact fractional won until the display or aggregation boundary.
export class Amount {
  constructor(
    readonly numerator = 0n,
    readonly denominator = 1n,
  ) {}
  plus(b: Amount) {
    let gcd = this.denominator,
      r = b.denominator;
    while (r) [gcd, r] = [r, gcd % r];
    const scale = b.denominator / gcd;
    return new Amount(
      this.numerator * scale + b.numerator * (this.denominator / gcd),
      this.denominator * scale,
    );
  }
  won() {
    return integer(Number(this.numerator / this.denominator));
  }
}
export function price(s: Shift) {
  const start = civilMinute(s.start);
  const end = s.duration;
  if (end === undefined) throw new PayError("missingEndTime");
  if (integer(end) <= 0) throw new PayError("invalidTimeRange");
  const merged: [number, number][] = [];
  for (const [a, b] of [...(s.breaks ?? [])].sort((x, y) => x[0] - y[0])) {
    if (integer(a) < 0 || integer(b) > end || b <= a)
      throw new PayError("invalidBreak");
    const prev = merged[merged.length - 1];
    if (prev && a <= prev[1]) prev[1] = Math.max(prev[1], b);
    else merged.push([a, b]);
  }
  const rest = merged.reduce((n, [a, b]) => n + b - a, 0);
  const worked = end - rest;
  // Cumulative night minutes since the civil epoch, split at 06:00 and 22:00.
  function cumulative(offset: number) {
    const t = integer(start + offset);
    const days = Math.floor(t / 1440),
      minute = t - days * 1440;
    return days * 480 + Math.min(360, minute) + Math.max(0, minute - 1320);
  }
  const night =
    s.nightEnabled === false
      ? 0
      : cumulative(end) -
        cumulative(0) -
        merged.reduce((n, [a, b]) => n + cumulative(b) - cumulative(a), 0);
  const requested = s.requestedOvertime;
  if (
    requested !== undefined &&
    (integer(requested) < 0 ||
      requested > worked ||
      (requested > 0 && s.scheduled !== undefined))
  )
    throw new PayError("invalidOvertime");
  const overtime =
    s.overtimeEnabled === false ? 0 : (requested ?? Math.max(0, worked - 480));
  const holiday = integer(s.holidayMinutes ?? (s.holiday ? worked : 0));
  if (holiday < 0 || holiday > worked) throw new PayError("invalidTimeRange");
  const flat = s.mode === "fixedDaily";
  const wage = flat ? s.fixed : s.rate;
  if (wage === undefined)
    throw new PayError(flat ? "missingFixedPay" : "missingHourlyRate");
  if (integer(wage) < 0) throw new PayError("invalidRate");
  const rate = BigInt(wage);
  const standard =
    s.dailyTable2026 && !flat && !s.scheduled && !overtime
      ? standardPay(s.start, s.process, end, worked, night)
      : undefined;
  if (standard) {
    const base = new Amount(BigInt(standard.base));
    const nightPay = new Amount(BigInt(standard.gross - standard.base));
    const holidayPay = new Amount(
      BigInt(standard.base) * BigInt(holiday),
      BigInt(2 * worked),
    );
    return {
      worked,
      night,
      overtime,
      base,
      nightPay,
      extra: new Amount(),
      holidayPay,
      total: base.plus(nightPay).plus(holidayPay),
      standard: true,
    };
  }
  const beyond = Math.max(0, holiday - 480);
  const premium = (minutes: number) =>
    new Amount(flat ? 0n : rate * BigInt(minutes), 120n);
  const base = flat
    ? s.scheduled !== undefined && integer(s.scheduled) > end
      ? new Amount(rate * BigInt(worked), BigInt(s.scheduled - rest))
      : new Amount(rate)
    : new Amount(rate * BigInt(worked), 60n);
  const nightPay = premium(night),
    extra = premium(Math.max(0, overtime - beyond)),
    holidayPay = premium(holiday + beyond);
  const total = base.plus(nightPay).plus(extra).plus(holidayPay);
  return { worked, night, overtime, base, nightPay, extra, holidayPay, total };
}
export function calculateShift(s: Shift) {
  const p = price(s);
  return {
    ...p,
    base: p.base.won(),
    nightPay: p.nightPay.won(),
    extra: p.extra.won(),
    holidayPay: p.holidayPay.won(),
    total: p.total.won(),
  };
}
