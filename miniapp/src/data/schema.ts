import * as v from "valibot";
import { civilMinute, calculateShift } from "../domain/shift";

const id = v.pipe(v.string(), v.nonEmpty());
const label = v.pipe(
  v.string(),
  v.check((s) => s.trim().length > 0),
);
const natural = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const flag = v.boolean();
const amount = v.pipe(natural, v.maxValue(999999999999));
const mode = v.picklist(["minimumHourly", "customHourly", "fixedDaily"]);
const rule = v.strictObject({
  id,
  name: label,
  kind: v.optional(v.picklist(["weeklyRest", "special"])),
  period: v.picklist(["daily", "weekly", "monthly"]),
  required: v.pipe(natural, v.minValue(1)),
  amount,
  stack: flag,
  enabled: flag,
});
const pattern = v.strictObject({
  id,
  name: label,
  start: v.pipe(natural, v.maxValue(1439)),
  duration: v.pipe(natural, v.minValue(1)),
  breaks: v.array(v.strictTuple([natural, natural])),
});
export type Pattern = v.InferOutput<typeof pattern>;
const site = v.strictObject({
  id,
  name: label,
  mode,
  wage: v.optional(amount),
  dailyTable2026: v.optional(flag),
  nightEnabled: flag,
  overtimeEnabled: flag,
  weekStart: v.pipe(natural, v.minValue(1), v.maxValue(7)),
  rules: v.array(rule),
  patterns: v.optional(v.array(pattern)),
});
const receipt = v.strictObject({
  amount,
  basis: v.picklist(["net", "gross"]),
  included: v.optional(flag),
  depositedOn: v.optional(v.string()),
  grossAmount: v.optional(amount),
});
const record = v.strictObject({
  id,
  workplace: id,
  dailyTable2026: v.optional(flag),
  requestedOvertime: v.optional(natural),
  process: v.optional(v.pipe(label, v.maxLength(40))),
  start: v.string(),
  duration: natural,
  scheduled: v.optional(natural),
  breaks: v.array(v.strictTuple([natural, natural])),
  status: v.picklist(["completed", "confirmed", "applied"]),
  mode,
  rate: v.optional(amount),
  fixed: v.optional(amount),
  nightEnabled: flag,
  overtimeEnabled: flag,
  holiday: flag,
  incentive: v.optional(amount),
  receipt: v.optional(receipt),
});
const enrollment = v.picklist(["unknown", "enrolled", "notEnrolled"]);
const profile = v.strictObject({
  workplace: id,
  month: v.string(),
  pension: enrollment,
  health: enrollment,
  pensionBase: v.optional(amount),
  healthBase: v.optional(amount),
  previous: v.optional(flag),
  first: v.optional(flag),
});
const prefs = v.strictObject({
  paydayRemindersEnabled: flag,
  paydayReminderShowAmount: flag,
  confirmedShiftRemindersEnabled: flag,
});
const schema = v.strictObject({
  version: v.literal(1),
  revision: natural,
  sites: v.array(site),
  records: v.array(record),
  profiles: v.array(profile),
  preferences: v.optional(prefs),
});
export type Book = v.InferOutput<typeof schema>;
export type Site = v.InferOutput<typeof site>;
export type Entry = v.InferOutput<typeof record>;
export type Profile = v.InferOutput<typeof profile>;
export type Receipt = v.InferOutput<typeof receipt>;
export class DataError extends Error {}
export class IdentityError extends DataError {}
export function empty(): Book {
  return { version: 1, revision: 0, sites: [], records: [], profiles: [] };
}
export function checkMonth(month: string) {
  civilMinute(month + "-01T00:00");
}

export function validate(input: unknown): Book {
  const result = v.safeParse(schema, input);
  if (!result.success) throw new DataError("입력값과 금액을 확인해 주세요.");
  const book = result.output;
  const keys = new Set<string>();
  function unique(key: string) {
    if (keys.has(key)) throw new DataError("같은 항목이 이미 있어요.");
    keys.add(key);
  }
  const sites = new Set(book.sites.map((s) => s.id));
  for (const s of book.sites) {
    unique(s.id);
    if (
      s.mode === "minimumHourly"
        ? s.wage !== undefined
        : s.wage === undefined || (s.mode === "customHourly" && s.wage === 0)
    )
      throw new DataError("급여 설정을 확인해 주세요.");
    for (const rule of s.rules) {
      unique(rule.id);
      if (rule.kind) {
        if (
          rule.period !== "weekly" ||
          rule.required !== (rule.kind === "weeklyRest" ? 5 : 6) ||
          !rule.stack
        )
          throw new DataError("주휴·특근수당 기준을 확인해 주세요.");
        if (rule.enabled) unique("allowance:" + s.id + ":" + rule.kind);
      }
    }
    for (const t of s.patterns ?? []) {
      unique(t.id);
      if (
        t.start + t.duration > 2880 ||
        t.breaks.some(([a, b]) => a >= b || b > t.duration)
      )
        throw new DataError("근무와 휴게 시간을 확인해 주세요.");
    }
  }
  // Guard the domain against unsafe aggregate arithmetic, including malicious JSON.
  const totals = new Map<string, number>();
  const awardLimits = new Map(
    book.sites.map((s) => [
      s.id,
      s.rules.reduce(
        (total, r) =>
          total +
          r.amount *
            (r.period === "daily" ? 31 : r.period === "weekly" ? 5 : 1),
        0,
      ),
    ]),
  );
  for (const limit of awardLimits.values())
    if (!Number.isSafeInteger(limit))
      throw new DataError("수당 합계가 계산 범위를 넘어요.");
  const times = new Set<string>();
  for (const r of book.records) {
    unique(r.id);
    if (!sites.has(r.workplace))
      throw new DataError("근무처를 찾을 수 없어요.");
    const key = r.workplace + ":" + r.start;
    if (times.has(key))
      throw new DataError("같은 근무처에 출근 시간이 같은 기록이 있어요.");
    times.add(key);
    const minute = civilMinute(r.start);
    const start = ((minute % 1440) + 1440) % 1440;
    if (
      start + r.duration > 2880 ||
      (r.scheduled !== undefined &&
        (r.scheduled <= r.duration || start + r.scheduled > 2880))
    )
      throw new DataError("퇴근 시간과 조퇴 전 예정 시간을 확인해 주세요.");
    if (
      r.mode === "fixedDaily"
        ? r.rate !== undefined || r.fixed === undefined
        : r.fixed !== undefined || !r.rate
    )
      throw new DataError("저장된 급여 기준을 확인해 주세요.");
    if (r.receipt && r.status !== "completed")
      throw new DataError("입금 기록을 먼저 삭제해 주세요.");
    if (r.receipt?.depositedOn !== undefined)
      civilMinute(r.receipt.depositedOn + "T00:00");
    const group = r.workplace + ":" + r.start.slice(0, 7);
    const gross = calculateShift(r).total;
    const next =
      (totals.get(group) ?? awardLimits.get(r.workplace) ?? 0) +
      gross +
      (r.incentive ?? 0) +
      1;
    if (!Number.isSafeInteger(next))
      throw new DataError("월 합계가 계산 범위를 넘어요.");
    totals.set(group, next);
  }
  for (const p of book.profiles) {
    checkMonth(p.month);
    if (!sites.has(p.workplace))
      throw new DataError("보험 설정의 근무처를 찾을 수 없어요.");
    unique("profile:" + p.workplace + ":" + p.month);
  }
  return book;
}
