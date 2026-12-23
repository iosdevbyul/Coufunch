# Feature parity at Phase 2

Paths below are relative to Coufunch/Calculations unless specified. Tests are in CoufunchTests. Miniapp functions live in miniapp/src/domain. The first screen remains informational.

| iOS feature and source | Existing test suites | Miniapp status |
| --- | --- | --- |
| Models/WorkModels.swift, Models/WorkplacePaySettings.swift under Coufunch, timeline and per-session snapshots | TimelineSelectionTests, SessionEntryPersistenceTests, WorkplaceManagementTests | Session and workplace inputs. Editor, timeline and onboarding pending |
| WorkCalculators.swift, MinimumWageSchedule.swift | WorkCalculatorTests, EarlyDepartureTests, MinimumWageScheduleTests | shift.ts supports fixed, custom and minimum pay. Shifts use start/end times without named employer schedules |
| HolidayWorkMinutes.swift, KoreanPublicHolidayStore.swift | HolidayShiftAttributionTests, HolidayPremiumTests, OvertimePayTests | Night, holiday and overtime arithmetic. Caller provides holiday dates. Cache and network pending |
| WorkFinanceSummary.swift, WorkdayIncentiveSimulator.swift | WorkFinanceSummaryTests, WeeklyBonusStartDayTests, WorkdayIncentiveSimulatorTests | month.ts aggregates manual and automatic awards and simulates a date. Opportunity list pending |
| PayForecastCalculator.swift, PayrollAuditCalculator.swift, PayrollAuditCSV.swift | PayForecastTests, PayrollAuditCSVTests | Status totals, scenario and unpriced counts. Audit report and CSV pending |
| SpecialAllowancePayday.swift, WeeklyAllowanceTimeline.swift, Notifications/PaydayReminderScheduler.swift under Coufunch | SpecialAllowancePaydayTests, WeeklyAllowanceTimelineTests, PaydayReminderDateTests | Qualifying dates, Tuesday and business-day calculations. Timeline and notification delivery pending |
| DailyWorkerInsuranceEstimator.swift, MonthlyHealthEligibilityScreening.swift, EstimatedTakeHomeCalculator.swift | DailyWorkerInsuranceEstimatorTests, MonthlyHealthEligibilityScreeningTests, EstimatedTakeHomeCalculatorTests | insurance.ts and month.ts provide flat and detailed estimates, day ordering and eligibility screening. Neither platform calculates income tax |
| ActualPayReconciliation.swift, MonthlyReceiptEstimateValidation.swift | ActualPayReconciliationTests, MonthlyReceiptEstimateValidationTests | Net replacement and monthly comparison. Receipt entry and persistence pending |
| SwiftData models, MonthlyInsuranceProfileStore.swift and EmploymentContextStore.swift (UserDefaults by workplace/month) | WorkPersistenceTests, MonthlyInsuranceProfileStoreTests, BackupRoundTripStabilityTests | No storage, import, backup or migration. Existing identifiers and records unchanged |

Shared fixture coverage is limited to shift pricing, errors, insurance estimates and weekly/monthly aggregation. Additional TypeScript tests exercise projections, receipts and payment dates. Neither device rendering nor employer policy is established by those tests.

The independent service uses neutral logistics and daily-work wording. Existing production sources contained no direct employer name requiring a nickname. Preserve stored values and use 그빵 only when a nickname is necessary. Branding and platform review remain separate release tasks.
