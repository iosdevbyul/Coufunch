# Integration QA report

**Scope.** Baseline `2fa237c` (PR #132), Node 24.24.0, Apps in Toss Web Framework and DevTools 3.13.0. Local tests used disposable, synthetic data. Native device testing remains [pending](device-test-checklist.md). No live advertisements, uploads or submissions.

## Findings and fixes

| Observed issue                                                                                                    | Change and regression evidence                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Each income chart rebuilt awards over the full history for each month.                                            | Limit inputs to the selected month plus six preceding civil days. A January 1 week-end test retains all six prior days while excluding December earnings and monthly bonuses.                               |
| Foreground checks discarded the latest document and a temporary read failure removed the editor.                  | Compare the serialized document, even at equal revisions. Refresh clean views, cancel outdated confirmations, lock stale drafts and keep failed reads masked for retry. Superseded reads cannot unmask pay. |
| A rejected anonymous-key request could leave the previous account visible during a save.                          | Treat a rejected bridge lookup as an identity failure. Tests cover rejected reads, changed ownership and isolated resets. Chrome also confirmed resetting A preserved B.                                    |
| A write could commit before the caller received a failure.                                                        | Verified the existing reread and stale-write guards. Reopening recovered exactly one shift. Duplicate submissions and corrupt or unsupported documents did not overwrite committed data.                    |
| Ten short tab visits started ten loads for one rendered banner.                                                   | Require a 200 ms stable mount. Ten alternating visits 60 ms apart started one load, leaving one slot. Four rapid delete-dialog cancellations ended with one new load. SDK refresh remains unchanged.        |
| The floating menu covered part of the calendar action at 430px. Repeated shift actions and breaks lacked context. | All dashboards scroll above navigation. Added shift groups, indexed break controls, alert focus and initial setup discard protection. Checked scroll restoration after editor cancellation.                 |

## Functional evidence

- Installed locked dependencies. Prettier, ESLint, strict TypeScript, 79 Vitest tests in six files (68 previously), production Vite, both official AIT builds and Git diff checks passed. No iOS source, shared fixtures, dependencies or CI definitions changed. No native suite was run.
- Reviewed Swift WorkCalculators, WorkFinanceSummary, PayForecastCalculator and DailyWorkerInsuranceEstimator against the existing TypeScript domain. All 23 shared cases passed in TypeScript. Break unions precede premiums, holiday overlap removes duplicate overtime, amounts retain fractions until whole-won aggregation, insurance components round independently and forecast statuses stay separate. No payroll policy changed.
- Chrome with [official DevTools](https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x#test-environment) exercised setup, templates, duplicate validation, two December 31 shifts (KRW 325,000), overnight holiday pay, early departure, incentives and a January 1 shift (KRW 186,000 including a weekly award). Confirmed and applied projections stayed separate. With pension and health marked unenrolled, the January estimate after employment insurance was KRW 184,326. A KRW 157,000 gross receipt exceeded the shift estimate by KRW 1,000.
- Changed wages, switched workplaces, closed Chrome completely and reopened the same temporary profile. Verified original amounts, offline receipt and shift deletion, calendar updates, account masking and reset isolation. Tested both default and official test-ad configurations. Forced no fill collapsed the slot. Automated adapters cover initialization and render failures, missing configuration, old versions, timeout, visibility, cleanup and the limited SDK argument set.
- Checked 320, 375, 390 and 430 CSS px with long names and a synthetic KRW 94,999,999,990 amount. Tested role and label lookup, Tab, focus, reduced viewport height, DevTools back events, real TDS confirmations, navigation bounds and no horizontal overflow. Keyboard resizing simulated a smaller viewport. No physical keyboard, screen reader or native inset behavior is certified.

[320px dashboard](screenshots/qa/home320.png) · [Two shifts](screenshots/qa/calendar.png) · [January income](screenshots/qa/income.png) · [Identity protection](screenshots/qa/identity.png)

## Local performance

Headless Chrome, Vite development server, 390 × 844, Seoul time. One synthetic workplace, 5,000 consecutive daily records ending December 31, 2026, one weekly rule and one monthly rule. The serialized book contained 1,054,278 characters. Both runs returned KRW 3,460,000 for December. Measurements vary with host load.

| Metric                          |      Baseline |         Final |
| ------------------------------- | ------------: | ------------: |
| Empty reload to setup DOM       |        170 ms |        157 ms |
| Large reload to dashboard DOM   |        563 ms |        294 ms |
| Home tab                        |        9.6 ms |        7.6 ms |
| Calendar tab                    |       11.7 ms |        8.4 ms |
| Income tab                      |      715.6 ms |       12.9 ms |
| Dashboard to mock banner render |        140 ms |        355 ms |
| Standard JavaScript             |   1,306.32 kB |   1,307.82 kB |
| Standard JavaScript gzip        |     420.11 kB |     420.44 kB |
| Standard AIT                    | 440,849 bytes | 441,156 bytes |

Reload medians use three warm reloads. Tab medians use seven cycles from click to active DOM plus forced layout. Banner delay includes the intentional mount wait. These numbers do not predict native startup or ad delivery. After forced collection at cycles two and seven the final build showed 556 to 561 DOM nodes, 193 to 194 listeners and 12.47 to 12.75 MB used JS heap. There was no clear runaway growth in this short sample. Longer device profiling remains open.

The private QA AIT was 441,174 bytes. Vite still warns about the main chunk. Rollup reported 1,297,395 rendered characters for TDS Mobile versus 100,726 for app modules before final minification. TDS is needed at startup. No bundle warning threshold, library or splitting policy changed.

## Release blockers

Complete iOS and Android private QR checks, including real storage after termination, account changes, native back, safe areas, VoiceOver, TalkBack and test banner delivery. Verify console branding, ad eligibility and privacy requirements. There is no guaranteed cross-WebView atomic write, external backup, automatic holiday calendar, income tax estimate or reminder delivery. Work and payment estimates remain informational. See the [payroll policy](../../docs/payroll/calculation-policy.md), [storage limits](../../docs/miniapp-storage.md) and [advertising checklist](advertising.md).
