import {
  Amount,
  civilMinute,
  integer,
  PayError,
  price,
  type Shift,
} from "./shift";
export interface Session extends Shift {
  id: string;
  workplace: string;
  status: "applied" | "confirmed" | "completed";
}
export interface Rule {
  kind?: "weeklyRest" | "special";
  id: string;
  period: "daily" | "weekly" | "monthly";
  required: number;
  amount: number;
  stack?: boolean;
  enabled?: boolean;
}
export interface Workplace {
  id: string;
  weekStart?: number;
  rules: Rule[];
  nightEnabled?: boolean;
  overtimeEnabled?: boolean;
}
interface Manual {
  day: string;
  amount: number;
  sessionId?: string;
}
function date(day: number) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}
function weekday(day: number) {
  return new Date(day * 86400000).getUTCDay() + 1;
}
function dayIndex(day: string) {
  return civilMinute(day + "T00:00") / 1440;
}

function attendance(site: Workplace, sessions: Session[]) {
  return new Set(
    sessions
      .filter(
        (s) =>
          s.workplace === site.id &&
          s.status === "completed" &&
          !(
            s.scheduled !== undefined &&
            s.duration !== undefined &&
            s.scheduled > s.duration
          ),
      )
      .map((s) => Math.floor(civilMinute(s.start) / 1440)),
  );
}

export function awards(site: Workplace, sessions: Session[]) {
  const dates = attendance(site, sessions);
  const weekStart = site.weekStart ?? 1;
  if (integer(weekStart) < 1 || weekStart > 7)
    throw new RangeError("invalidWeekStart");
  type Award = {
    rule: Rule;
    start: string;
    earned: string;
    due: string | null;
    qualifyingDay: string;
  };
  const stack: Award[] = [],
    exclusive = new Map<string, Award>();
  for (const rule of site.rules) {
    if (
      rule.enabled === false ||
      integer(rule.required) <= 0 ||
      integer(rule.amount) < 0
    )
      continue;
    const first = rule.kind ? 1 : weekStart;
    const groups = new Map<number, number[]>();
    for (const d of dates) {
      const key =
        rule.period === "weekly"
          ? d - ((weekday(d) - first + 7) % 7)
          : rule.period === "monthly"
            ? dayIndex(date(d).slice(0, 7) + "-01")
            : d;
      const group = groups.get(key) ?? [];
      group.push(d);
      groups.set(key, group);
    }
    for (const [day, group] of groups) {
      if (group.length < rule.required) continue;
      const weekly = rule.period === "weekly";
      const qualifyingDay = date(
        group.sort((a, b) => a - b)[rule.required - 1],
      );
      const award = {
        rule,
        start: date(day),
        qualifyingDay,
        earned: rule.kind ? qualifyingDay : date(day + (weekly ? 6 : 0)),
        due:
          weekly && rule.required === 6
            ? date(day + 7 + ((3 - first + 7) % 7)) + "T10:00"
            : null,
      };
      const key = rule.period + award.start;
      if (rule.stack !== false) stack.push(award);
      else if ((exclusive.get(key)?.rule.amount ?? -1) < rule.amount)
        exclusive.set(key, award);
    }
  }
  return [...stack, ...exclusive.values()].sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : 0,
  );
}

export function summarize(
  month: string,
  sessions: Session[],
  sites: Workplace[],
  manual: Manual[] = [],
  holidays: ReadonlySet<string> = new Set(),
) {
  dayIndex(month + "-01");
  const inMonth = (day: string) => day.slice(0, 7) === month;
  const totals = {
    completed: new Amount(),
    confirmed: new Amount(),
    applied: new Amount(),
  };
  const components = {
    base: new Amount(),
    nightPay: new Amount(),
    extra: new Amount(),
    holidayPay: new Amount(),
  };
  const completed = new Set<string>(),
    dates = new Set<string>();
  let skipped = 0,
    unpriced = 0;
  for (const s of sessions) {
    if (!inMonth(s.start)) continue;
    const day = s.start.slice(0, 10);
    if (s.status === "completed") {
      completed.add(s.id);
      dates.add(day);
    }
    const site = sites.find((w) => w.id === s.workplace);
    try {
      const p = price({
        ...s,
        nightEnabled: s.nightEnabled ?? site?.nightEnabled,
        overtimeEnabled: s.overtimeEnabled ?? site?.overtimeEnabled,
        holiday: s.holiday ?? holidays.has(day),
      });
      totals[s.status] = totals[s.status].plus(p.total);
      if (s.status === "completed")
        for (const key of ["base", "nightPay", "extra", "holidayPay"] as const)
          components[key] = components[key].plus(p[key]);
    } catch (error) {
      if (!(error instanceof PayError)) throw error;
      unpriced++;
      if (s.status === "completed") skipped++;
    }
  }
  const bonus = sites
    .flatMap((site) => awards(site, sessions))
    .filter((a) => inMonth(a.earned))
    .reduce((sum, a) => integer(sum + a.rule.amount), 0);
  const manualPay = manual
    .filter(
      (m) =>
        inMonth(m.day) &&
        (m.sessionId === undefined || completed.has(m.sessionId)),
    )
    .reduce((sum, m) => integer(sum + integer(m.amount)), 0);
  const total = totals.completed
    .plus(new Amount(BigInt(bonus) + BigInt(manualPay)))
    .won();
  const secured = totals.completed.plus(totals.confirmed);
  return {
    days: dates.size,
    average: dates.size ? Math.trunc(total / dates.size) : 0,
    total,
    bonus,
    manualPay,
    skipped,
    unpriced,
    base: components.base.won(),
    nightPay: components.nightPay.won(),
    extra: components.extra.won(),
    holidayPay: components.holidayPay.won(),
    forecast: {
      completed: totals.completed.won(),
      confirmed: totals.confirmed.won(),
      applied: totals.applied.won(),
      secured: secured.won(),
      possible: secured.plus(totals.applied).won(),
    },
  };
}

export function insuranceDays(
  month: string,
  workplace: string,
  sessions: Session[],
) {
  dayIndex(month + "-01");
  return [
    ...new Set(
      sessions
        .filter(
          (s) =>
            s.workplace === workplace &&
            s.status === "completed" &&
            s.start.slice(0, 7) === month,
        )
        .map((s) => s.start.slice(0, 10)),
    ),
  ].sort();
}

export function simulateDay(site: Workplace, sessions: Session[], day: string) {
  const alreadyCompleted = attendance(site, sessions).has(dayIndex(day));
  const before = awards(site, sessions);
  const after = alreadyCompleted
    ? before
    : awards(site, [
        ...sessions,
        {
          id: "candidate",
          status: "completed",
          workplace: site.id,
          start: day + "T00:00",
        },
      ]);
  const sum = (list: typeof before) =>
    list.reduce((n, a) => integer(n + a.rule.amount), 0);
  return {
    alreadyCompleted,
    baseline: sum(before),
    simulated: sum(after),
    additional: sum(after) - sum(before),
    triggered: after
      .filter(
        (a) =>
          !before.some((b) => b.rule.id === a.rule.id && b.start === a.start),
      )
      .map((a) => a.rule.id)
      .sort(),
  };
}

export function projectedGross(
  recorded: number,
  count: number,
  grossPerShift: number,
) {
  return integer(
    integer(recorded) +
      Math.max(0, integer(count)) * Math.max(0, integer(grossPerShift)),
  );
}

export function nextPayday(
  start: string,
  holidays: ReadonlySet<string>,
  loadedYears: ReadonlySet<number>,
) {
  const day = Math.floor(civilMinute(start) / 1440);
  for (let d = day + 1; d <= day + 15; d++) {
    const key = date(d);
    if (!loadedYears.has(Number(key.slice(0, 4)))) return null;
    if (weekday(d) !== 1 && weekday(d) !== 7 && !holidays.has(key))
      return key + "T14:00";
  }
  return null;
}
