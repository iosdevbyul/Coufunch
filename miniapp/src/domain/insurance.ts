import { integer } from "./shift";
export type Enrollment = "enrolled" | "notEnrolled" | "unknown";
export interface Profile {
  pension: Enrollment;
  health: Enrollment;
  pensionBase?: number;
  healthBase?: number;
  employmentBase?: number;
}
function rounded(base: number, numerator: number, denominator: number) {
  const product = BigInt(Math.max(0, integer(base))) * BigInt(numerator);
  return integer(
    Number((product + BigInt(denominator / 2)) / BigInt(denominator)),
  );
}
export function employmentContribution(gross: number) {
  return rounded(gross, 9, 1000);
}
export function flatNet(gross: number) {
  return Math.max(0, gross - rounded(gross, 9717383, 100000000));
}
export function earlyComparison(gross: number, day: number) {
  return Number.isInteger(day) && day >= 1 && day <= 7
    ? {
        employmentOnly: Math.max(0, gross - employmentContribution(gross)),
        allInsurance: flatNet(gross),
      }
    : null;
}
export function healthScreen(
  days: number,
  previous?: boolean,
  first?: boolean,
): Enrollment {
  if (days < 8) return "notEnrolled";
  if (previous || first) return "enrolled";
  return previous === false && first === false ? "notEnrolled" : "unknown";
}
export function insurance(gross: number, p: Profile) {
  const component = (
    state: Enrollment,
    base: number | undefined,
    rate: number,
  ) =>
    state === "notEnrolled"
      ? 0
      : state === "enrolled" && base !== undefined
        ? rounded(base, rate, 100000)
        : null;
  const pension = component(p.pension, p.pensionBase, 4750);
  const health = component(p.health, p.healthBase, 3595);
  const care = health === null ? null : rounded(health, 1314, 10000);
  const employment = employmentContribution(p.employmentBase ?? gross);
  const deductions =
    pension === null || health === null || care === null
      ? null
      : integer(pension + health + care + employment);
  return {
    pension,
    health,
    care,
    employment,
    deductions,
    net: deductions === null ? null : Math.max(0, integer(gross)) - deductions,
  };
}
export function reconcile(
  monthlyNet: number,
  shifts: {
    gross: number;
    actual?: number;
    bonusNet?: number;
    included?: boolean;
  }[],
) {
  return shifts.reduce(
    (sum, s) =>
      s.actual === undefined
        ? sum
        : integer(
            sum -
              flatNet(s.gross) -
              (s.included ? (s.bonusNet ?? 0) : 0) +
              s.actual,
          ),
    monthlyNet,
  );
}

interface Receipt {
  month: string;
  workplace: string;
  sessionId?: string;
  allowanceId?: string;
  basis: "net" | "gross";
  included?: boolean;
  amount: number;
}

export function compareMonthlyReceipt(
  month: string,
  workplace: string,
  receipts: Receipt[],
  gross: number,
  profileNet: number | null,
  confirmed: boolean,
  hasIncentives: boolean,
) {
  const scoped = receipts.filter((r) => r.month === month);
  const receipt = scoped[0];
  if (
    !confirmed ||
    scoped.length !== 1 ||
    receipt.workplace !== workplace ||
    receipt.sessionId !== undefined ||
    receipt.allowanceId !== undefined ||
    receipt.basis !== "net" ||
    receipt.amount < 0 ||
    (hasIncentives && !receipt.included)
  )
    return null;
  const actual = integer(receipt.amount);
  const flatError = integer(flatNet(gross) - actual);
  const profileError =
    profileNet === null ? null : integer(profileNet - actual);
  return {
    actual,
    flatError,
    profileError,
    flatAbsoluteError: Math.abs(flatError),
    profileAbsoluteError: profileError === null ? null : Math.abs(profileError),
  };
}
