import { calculateShift, minimumRate } from "../domain/shift";
import { summarize, insuranceDays, awards } from "../domain/month";
import { insurance, healthScreen, flatNet } from "../domain/insurance";
import {
  DataError,
  checkMonth,
  type Book,
  type Site,
  type Pattern,
  type Entry,
  type Profile,
  type Receipt,
} from "./schema";
import type { Change } from "./repository";

export type Settings = Omit<Site, "id" | "rules" | "patterns">;
type PayrollChoice =
  { mode: "manualDaily"; amount: number } | { mode: "minimumHourly" };
export type Timing = Pick<
  Entry,
  | "process"
  | "start"
  | "duration"
  | "scheduled"
  | "breaks"
  | "status"
  | "holiday"
  | "incentive"
> & { payroll?: PayrollChoice };
// randomUUID is unavailable on HTTP development hosts.
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function find<T extends { id: string }>(rows: T[], id: string) {
  const row = rows.find((x) => x.id === id);
  if (!row) throw new DataError("항목을 찾을 수 없어요.");
  return row;
}
export function saveSite(input: Settings, id?: string): Change {
  return (b) => {
    if (id) Object.assign(find(b.sites, id), input, { wage: input.wage });
    else b.sites.push({ ...input, id: newId(), rules: [] });
  };
}
export function deleteSite(id: string): Change {
  return (b) => {
    find(b.sites, id);
    if (b.records.some((r) => r.workplace === id))
      throw new DataError("근무 기록이 있는 근무처는 삭제할 수 없어요.");
    b.sites = b.sites.filter((s) => s.id !== id);
    b.profiles = b.profiles.filter((p) => p.workplace !== id);
  };
}
export function savePattern(
  site: string,
  input: Omit<Pattern, "id">,
  id?: string,
): Change {
  return (b) => {
    const target = find(b.sites, site);
    const patterns = (target.patterns ??= []);
    if (id) Object.assign(find(patterns, id), input);
    else patterns.push({ ...input, id: newId() });
  };
}
export function deletePattern(site: string, id: string): Change {
  return (b) => {
    const target = find(b.sites, site);
    target.patterns = target.patterns?.filter((t) => t.id !== id);
  };
}
type Rule = Site["rules"][number];
export function saveRule(
  site: string,
  rule: Omit<Rule, "id">,
  id?: string,
): Change {
  return (b) => {
    const rules = find(b.sites, site).rules;
    if (id) Object.assign(find(rules, id), rule);
    else rules.push({ ...rule, id: newId() });
  };
}
export function deleteRule(site: string, id: string): Change {
  return (b) => {
    const s = find(b.sites, site);
    s.rules = s.rules.filter((r) => r.id !== id);
  };
}
export function saveEntry(workplace: string, t: Timing, id?: string): Change {
  return (b) => {
    const s = find(b.sites, workplace);
    const { start, duration, breaks, scheduled, status, holiday, incentive } =
      t;
    const timing = {
      ...("process" in t ? { process: t.process?.trim() || undefined } : {}),
      start,
      duration,
      breaks,
      scheduled,
      status,
      holiday,
      incentive,
    };
    if (id) {
      const row = find(b.records, id);
      if (row.workplace !== workplace)
        throw new DataError("기존 근무처를 확인해 주세요.");
      Object.assign(row, timing, wageSnapshot(s, start, t.payroll, row));
      return;
    }
    b.records.push({
      ...timing,
      id: newId(),
      workplace,
      ...wageSnapshot(s, start, t.payroll),
    });
  };
}
type Wage = Pick<
  Entry,
  "mode" | "rate" | "fixed" | "nightEnabled" | "overtimeEnabled"
>;

// Only an explicit change of calculation method can replace a saved wage.
// Clear the other amount when switching between hourly and daily pricing.
export function wageSnapshot(
  s: Site,
  start: string,
  choice?: PayrollChoice,
  saved?: Wage,
): Wage {
  const source = saved ?? s;
  const { nightEnabled, overtimeEnabled } = source;
  if (choice?.mode === "manualDaily")
    return {
      mode: choice.mode,
      fixed: choice.amount,
      rate: undefined,
      nightEnabled: source.mode === "fixedDaily" || nightEnabled,
      overtimeEnabled: source.mode === "fixedDaily" || overtimeEnabled,
    };
  if (saved && (!choice || choice.mode === saved.mode)) {
    const { mode, rate, fixed } = saved;
    return { mode, rate, fixed, nightEnabled, overtimeEnabled };
  }
  const mode = choice?.mode ?? s.mode;
  const rate = mode === "minimumHourly" ? minimumRate(start) : s.wage;
  if (rate === null) throw new DataError("해당 연도의 최저시급 정보가 없어요.");
  const fromFixed = mode === "minimumHourly" && source.mode === "fixedDaily";
  return {
    mode,
    rate: mode === "fixedDaily" ? undefined : rate,
    fixed: mode === "fixedDaily" ? s.wage : undefined,
    nightEnabled: fromFixed || nightEnabled,
    overtimeEnabled: fromFixed || overtimeEnabled,
  };
}
export function changeStatus(id: string, status: Entry["status"]): Change {
  return (book) => {
    const entry = find(book.records, id);
    if (entry.receipt && status !== "completed")
      throw new DataError("입금 기록을 먼저 삭제해 주세요.");
    entry.status = status;
  };
}

export function deleteEntry(id: string): Change {
  return (b) => {
    find(b.records, id);
    b.records = b.records.filter((r) => r.id !== id);
  };
}
export function payment(id: string, value?: Receipt): Change {
  return (b) => {
    find(b.records, id).receipt = value;
  };
}
export function setProfile(
  workplace: string,
  month: string,
  value?: Omit<Profile, "workplace" | "month">,
): Change {
  return (b) => {
    b.profiles = b.profiles.filter(
      (p) => p.workplace !== workplace || p.month !== month,
    );
    if (value) b.profiles.push({ ...value, workplace, month });
  };
}
export function preferences(value?: Book["preferences"]): Change {
  return (b) => {
    b.preferences = value;
  };
}

export function monthly(b: Book, workplace: string, month: string) {
  checkMonth(month);
  const site = find(b.sites, workplace);
  // A week ending in this month can begin at most six civil days earlier.
  // Shift pay, insurance days and manual incentives still use the start month.
  const lower = new Date(Date.parse(month + "-01T00:00Z") - 6 * 86400000)
    .toISOString()
    .slice(0, 10);
  const upper = month + "-31T23:59";
  const sessions = b.records.filter(
    (r) => r.workplace === workplace && r.start >= lower && r.start <= upper,
  );
  const manual = sessions.map((r) => ({
    sessionId: r.id,
    day: r.start.slice(0, 10),
    amount: r.incentive ?? 0,
  }));
  const summary = summarize(month, sessions, [site], manual);
  const profile = b.profiles.find(
    (p) => p.month === month && p.workplace === workplace,
  );
  const coverage = insurance(
    summary.total,
    profile ?? { pension: "unknown", health: "unknown" },
  );
  const screening = healthScreen(
    insuranceDays(month, workplace, sessions).length,
    profile?.previous,
    profile?.first,
  );
  const entries = sessions
    .filter((r) => r.start.startsWith(month + "-"))
    .sort((a, b) => b.start.localeCompare(a.start))
    .map((record) => {
      const pay = calculateShift(record);
      const gross = pay.total + (record.incentive ?? 0);
      const actual = record.receipt;
      const difference = actual
        ? actual.amount - (actual.basis === "net" ? flatNet(gross) : gross)
        : null;
      return { record, pay, gross, difference };
    });
  return {
    summary,
    profile,
    coverage,
    screening,
    entries,
    allowances: awards(site, sessions).filter((a) =>
      a.earned.startsWith(month + "-"),
    ),
  };
}
