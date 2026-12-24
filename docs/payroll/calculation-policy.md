# Coufunch payroll contract

This document captures the iOS implementation at b640ec1. All rates below describe application snapshots. They have no independent legal or employer validation.

## Shift inputs and outputs

Use Gregorian Korean civil time (Asia/Seoul). Pass the start as YYYY-MM-DDTHH:mm and elapsed duration, scheduled duration and break pairs as integer minute offsets from start. Convert instants to Korean time before calling. TypeScript uses UTC arithmetic on those wall-clock fields to avoid host time-zone effects. Use half-open intervals. Sub-minute inputs and historical offset changes are outside this contract. The iOS editor snaps to five minutes, while its calculator rounds elapsed time to minutes.

1. Require an end after the start. Validate each unpaid interval against the actual shift, sort and merge overlapping or touching intervals. Subtract their union to obtain worked minutes.
2. Count paid overlap with 22:00–06:00 and daily paid minutes beyond 480 separately. A disabled premium zeros its minutes. Session flags override workplace defaults, which otherwise default to enabled. A holiday on the Korean start date covers the entire paid shift. Explicit holiday minutes must be between zero and paid minutes.
3. Use the stored nonnegative hourly rate for both minimum and custom modes. The optional schedule lookup uses the start year (2026 = 10320, 2027 = 10700, otherwise unknown) and never overwrites a snapshot. Base is rate × worked / 60. Night adds rate × night / 120. Holiday adds rate × (holiday + max(holiday − 480, 0)) / 120. Remove those beyond-eight holiday minutes from the daily overtime premium before multiplying remaining overtime by rate / 120. Keep the original overtime count.
4. Fixed daily pay has no premiums. When scheduled end exceeds actual end, multiply the fixed amount by worked / (scheduled minutes − actual unpaid minutes). Otherwise pay the whole amount.
5. Return worked, night and overtime minutes plus base, nightPay, extra, holidayPay and total in integer KRW. Truncate toward zero at display boundaries as in WorkFinanceView. Swift uses Decimal internally. TypeScript retains rational amounts until each component or total is returned. Never sum truncated display amounts. Repeating decimal precision may differ at extreme boundaries. Monetary inputs and results must be safe integers.

Missing end, missing applicable wage, negative wage, invalid range and invalid breaks use the PayCalculationError names. Monthly aggregation counts unpriced sessions separately. Unsafe numbers are programmer errors.

## Month, attendance and awards

Use YYYY-MM, unique session and workplace IDs, and all sessions spanning the relevant weeks. Group shift pay by start month. Forecast completed, confirmed and applied separately. Secured sums the first two and possible sums all three. Forecast excludes incentives. Earned totals use completed shifts only. Count distinct start dates even for skipped completed records and early departures. Truncate the gross total before dividing by days and truncate again, returning zero for no days.

Each enabled rule supplies a positive attendance threshold, nonnegative amount and period. Count completed non-early dates once per workplace. Award once per daily, weekly or monthly period. Dates need not be consecutive. Week start follows Calendar indexing (Sunday 1 through Saturday 7). Add stackable awards and the largest exclusive award per workplace and period. Weekly awards belong to the final day of the week. Other awards belong to the period start. Manual awards follow earned date and require a completed in-month session if linked.

The five-day weekly holiday allowance is a configured award. Its reminder uses the fifth qualifying date. Six-day special pay is expected at 10:00 on the Tuesday following the week. Ordinary payday lookup scans up to 15 days after shift start for a non-holiday weekday at 14:00, stopping on missing holiday-year data.

## Insurance estimates and reconciliation

The iOS 2026 profile rounds nonnegative contributions to the nearest won, halves up. Flat deduction uses 0.09717383 of clamped gross. Detailed pension and health use separate reported bases times 0.0475 and 0.03595. Care uses 0.1314 of rounded health. Employment uses 0.009 of its supplied base or gross. Non-enrollment contributes zero. Unknown enrollment or missing required bases leave total deductions and net unknown. Profile net can be negative when external bases exceed gross. Display-only comparison for days 1–7 contrasts employment alone with the flat estimate.

Count completed dates including early departures per workplace and month for insurance. Below eight returns not enrolled. At eight or more, confirmed previous-month employment or a first-day start returns enrolled. Two explicit negatives return not enrolled, otherwise unknown. This screen does not update enrollment.

Replace each paid shift's flat net with its actual net, subtracting bonus net only for explicit inclusion. Compare an unreconciled estimate only with a single confirmed full-month net receipt for that workplace with no linked shift or allowance and confirmed inclusion when incentives exist. Signed error is estimate minus actual.

## Limitations and validation

No income or local income tax engine, statutory eligibility determination, automatic rate updates or independent wage verification exists here. The configured five-day threshold, holiday start attribution and fixed daily treatment require separate review before use as payroll advice. The two insurance methods intentionally differ. No employer default wage is inferred.

[Shared cases](../../test-fixtures/payroll/calculation-cases.json) supply shift rows, insurance rows (same enrollment for both components), and monthly rows. Monthly rows use one completed 09:00 one-hour shift per listed date at 10000, Sunday weeks and an 80000 five-day rule from WeeklyBonusStartDayTests. These are test values. Missing profileNet means unavailable. Run npm test in miniapp and regenerate the Xcode project with xcodegen generate before running PayrollParityTests. Agreement verifies implementation behavior only.

### Swift whole-won conversion

A Foundation probe and an iOS simulator regression reproduced zero from direct NSDecimalNumber.intValue conversion of long repeating decimals. In the five-minute fixture, 10000 × 5 / 60 and 10000 × 5 / 120 both converted to zero. Their Decimal sum was just below 1250. The failure occurred when extracting an integer from a high-precision Decimal. The original WorkSession snapshots, breaks and receipt amounts are stored independently of this conversion.

Phase 3 uses wholeWon in WorkFinanceSummary.swift at the affected finance and session displays, daily averages, and payday reminder. It implements the existing fixture convention of normalizing division residue to 18 fractional places before truncating toward zero. The individual amounts become 833 and 416, while the combined amount becomes 1250. The average over two days is 625. PayrollParityTests exercises the production conversion, including negative values and a genuine fractional amount. The fix does not rewrite saved records, alter contribution rounding or change independent currency formatters.
