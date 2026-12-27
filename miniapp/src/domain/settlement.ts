import {
  employmentContribution,
  insurance,
  type Enrollment,
  type Profile,
} from "./insurance";
import { integer } from "./shift";

interface Income {
  day: string;
  id?: string; // Separate awards have no shift identifier.
  gross: number;
}

export function settle(
  lines: Income[],
  days: string[],
  screening: Enrollment,
  profile: Profile | undefined,
  broughtForward: number,
) {
  const resolve = (state?: Enrollment) =>
    state && state !== "unknown" ? state : screening;
  const gross = lines.reduce((n, line) => integer(n + line.gross), 0);
  const assessed = insurance(gross, {
    ...profile,
    pension: resolve(profile?.pension),
    health: resolve(profile?.health),
  });
  const eighth = days[7];
  const payments = new Map<string, number | null>();
  let outstanding = broughtForward;
  let charged = 0;
  let employment = 0;
  let currentDay = "";
  let available = 0;
  let dailyGross = 0;
  let dailyEmployment = 0;
  let unknown = false;
  // Input is chronological. Share the limit and round employment once per
  // working date even when a worker logs several shifts on the same date.
  for (const line of lines) {
    if (line.day !== currentDay) {
      currentDay = line.day;
      dailyGross = dailyEmployment = 0;
      available = 60000;
      if (currentDay === eighth) {
        if (assessed.deductions === null) unknown = true;
        else outstanding += assessed.deductions - assessed.employment;
      }
    }
    dailyGross += line.gross;
    const contribution = employmentContribution(dailyGross);
    const delta = contribution - dailyEmployment;
    dailyEmployment = contribution;
    employment += delta;
    outstanding += delta;
    const withheld = Math.min(outstanding, line.gross, available);
    outstanding -= withheld;
    available -= withheld;
    charged += withheld;
    if (line.id) payments.set(line.id, unknown ? null : line.gross - withheld);
  }
  // An explicitly enrolled worker may have a separate monthly assessment
  // before the daily collection window opens. Do not invent a withholding.
  const missing = unknown || (!lines.length && !profile);
  return {
    payments,
    knownBalance: outstanding,
    coverage: {
      ...assessed,
      employment,
      deductions: missing ? null : charged,
      net: missing ? null : gross - charged,
      broughtForward,
      remaining: unknown ? null : outstanding,
    },
  };
}
