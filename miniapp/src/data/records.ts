import { calculateShift, minimumRate, Amount, price } from "../domain/shift";
import { summarize, insuranceDays, awards } from "../domain/month";
import { settle } from "../domain/settlement";
import { dailyDeadline } from "../domain/paydays";
import { healthScreen } from "../domain/insurance";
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
export type Timing = Pick<
  Entry,
  | "dailyTable2026"
  | "requestedOvertime"
  | "process"
  | "start"
  | "duration"
  | "scheduled"
  | "breaks"
  | "status"
  | "holiday"
  | "incentive"
>;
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
      ...("dailyTable2026" in t ? { dailyTable2026: t.dailyTable2026 } : {}),
      ...("requestedOvertime" in t
        ? { requestedOvertime: t.requestedOvertime }
        : {}),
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
      Object.assign(row, timing);
      return;
    }
    b.records.push({
      ...wageSnapshot(s, start),
      ...timing,
      id: newId(),
      workplace,
    });
  };
}
export function wageSnapshot(s: Site, start: string) {
  const rate = s.mode === "minimumHourly" ? minimumRate(start) : s.wage;
  if (rate === null) throw new DataError("해당 연도의 최저시급 정보가 없어요.");
  return {
    mode: s.mode,
    dailyTable2026: s.dailyTable2026,
    ...(s.mode === "fixedDaily" ? { fixed: s.wage } : { rate }),
    nightEnabled: s.nightEnabled,
    overtimeEnabled: s.overtimeEnabled,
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

function grossSummary(month: string, site: Site, sessions: Entry[]) {
  const manual = sessions.map((r) => ({
    sessionId: r.id,
    day: r.start.slice(0, 10),
    amount: r.incentive ?? 0,
  }));
  return summarize(month, sessions, [site], manual);
}

// A gross-only chart does not need to replay earlier insurance balances.
export function monthlyGross(book: Book, workplace: string, month: string) {
  checkMonth(month);
  const lower = new Date(Date.parse(month + "-01T00:00Z") - 6 * 86400000)
    .toISOString()
    .slice(0, 10);
  const sessions = book.records.filter(
    (r) =>
      r.workplace === workplace &&
      r.start >= lower &&
      r.start.slice(0, 7) <= month,
  );
  return grossSummary(month, find(book.sites, workplace), sessions);
}

function statement(
  b: Book,
  site: Site,
  month: string,
  byMonth: Map<string, Entry[]>,
  broughtForward: number,
) {
  const workplace = site.id;
  const first = Date.parse(month + "-01T00:00Z");
  const lower = new Date(first - 6 * 86400000).toISOString().slice(0, 10);
  const previous = new Date(first - 86400000).toISOString().slice(0, 7);
  const past = byMonth.get(previous) ?? [];
  const sessions = [
    ...past.filter((r) => r.start >= lower),
    ...(byMonth.get(month) ?? []),
  ];
  const summary = grossSummary(month, site, sessions);
  const profile = b.profiles.find(
    (p) => p.month === month && p.workplace === workplace,
  );
  const days = insuranceDays(month, workplace, sessions);
  const screening = healthScreen(
    days.length,
    profile?.previous ??
      (past.some((r) => r.status === "completed") || undefined),
    profile?.first ?? (days[0] === month + "-01" || undefined),
  );
  const allowances = awards(site, sessions)
    .filter((a) => a.earned.startsWith(month + "-"))
    .map((a) => ({
      ...a,
      due:
        a.rule.kind === "weeklyRest"
          ? dailyDeadline(a.qualifyingDay + "T00:00")
          : a.due,
    }));
  const rows = sessions
    .filter((r) => r.start.startsWith(month + "-"))
    .map((record) => {
      const pay = calculateShift(record);
      return { record, pay, gross: pay.total + (record.incentive ?? 0) };
    });
  // Keep legacy fractional won until the monthly boundary. Attribute the
  // whole-won remainder to the shift where it becomes payable.
  let running = new Amount();
  const lines: { day: string; id?: string; gross: number }[] = [];
  for (const row of rows) {
    if (row.record.status !== "completed") continue;
    const before = running.won();
    running = running.plus(price(row.record).total);
    lines.push({
      day: row.record.start.slice(0, 10),
      id: row.record.id,
      gross: running.won() - before + (row.record.incentive ?? 0),
    });
  }
  for (const award of allowances)
    lines.push({ day: award.earned, gross: award.rule.amount });
  lines.sort((a, b) => a.day.localeCompare(b.day));
  const { coverage, payments, knownBalance } = settle(
    lines,
    days,
    screening,
    profile,
    broughtForward,
  );
  const entries = rows.reverse().map((row) => {
    const { record, gross } = row;
    const actual = record.receipt;
    const net = payments.get(record.id) ?? null;
    const expected = actual?.basis === "net" ? net : gross;
    const difference =
      actual && !actual.included && expected !== null
        ? actual.amount - expected
        : null;
    return { ...row, net, difference, deadline: dailyDeadline(record.start) };
  });
  return {
    summary,
    profile,
    coverage,
    screening,
    entries,
    allowances,
    knownBalance,
  };
}

export function monthly(b: Book, workplace: string, month: string) {
  checkMonth(month);
  const site = find(b.sites, workplace);
  const records = b.records
    .filter((r) => r.workplace === workplace && r.start.slice(0, 7) <= month)
    .sort((a, b) => a.start.localeCompare(b.start));
  const byMonth = new Map<string, Entry[]>();
  for (const record of records) {
    const key = record.start.slice(0, 7);
    const group = byMonth.get(key) ?? [];
    group.push(record);
    byMonth.set(key, group);
  }
  // Replay derived balances in order. A week-end award can also land in an
  // otherwise empty month, so include the month after each recorded month.
  const months = new Set<string>();
  for (const key of byMonth.keys()) {
    if (key === month) continue;
    months.add(key);
    const next = new Date(Date.parse(key + "-01T00:00Z") + 31 * 86400000)
      .toISOString()
      .slice(0, 7);
    if (next < month) months.add(next);
  }
  let balance = 0;
  let incomplete = false;
  for (const key of [...months].sort()) {
    const prior = statement(b, site, key, byMonth, balance);
    if (prior.coverage.remaining === null && prior.summary.days >= 8)
      incomplete = true;
    balance = prior.knownBalance;
  }
  return { ...statement(b, site, month, byMonth, balance), incomplete };
}
