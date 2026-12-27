# Coufunch (쿠뻔치) for Apps in Toss

Coufunch is an independent, free work log and income estimator. It uses Korean civil dates and stores records locally. Gross pay, insurance estimates and recorded receipts are separate. Income tax is unsupported.

[Integration report](docs/qa-report.md) · [Private device checklist](docs/device-test-checklist.md) · [Banner configuration](docs/advertising.md)

## Release preparation

**Phase 9 test candidates only.** The owner reports that the existing console draft and public creator are saved. No console upload, agreement, review or publication has been authorized. Start with the [release checklist](docs/release-checklist.md) and [release procedure](docs/release-procedure.md). Review the [Korean listing and images](docs/store-listing.md), [privacy draft](docs/privacy-policy.md) and [terms draft](docs/terms-of-service.md). Initial setup and Settings include local guidance. The support and privacy address is visible even on a blocked read. Legal operator identification, notice approvals, the new logo file and native results remain open.

[Release metadata](release.json) supplies the SDK appName, public service information and manifest fields. Version comes from [package.json](package.json). 쿠뻔치 / Coufunch 0.1.0 uses `coufunch`, public creator 조끼, subtitle 근무 기록과 예상 급여 관리, category 도구 > 계산기 > 금액·요금 계산 and coufunch.support@gmail.com. The developer is an individual without business registration. The public creator does not establish legal identity.

Run `node scripts/candidates.mjs` after checks on a clean committed MiniApp tree to generate and inspect both official bundles. The generated `release.local/candidates.json` records both test candidates. Keep it with the exact binaries. The standard `coufunch.ait` has ads disabled. Neither file has release approval. Keep `coufunch-ad-test.ait` private. No upload is part of packaging.

## Local development

Use Node.js 24 and npm. From the repository root run

```sh
cd miniapp
npm ci
npm run dev
```

The app uses Web Framework and DevTools 3.13.0, TDS Mobile and Mobile AIT 2.5.1, React 18, strict TypeScript and Vite. Open the URL printed by Vite. [SDK 3.x](https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x#test-environment) uses browser mocks for development. Use synthetic records. No environment settings are required. Keep secrets out of all public Vite variables. For captures without the tool panel run `npm run dev -- --mode screenshots`.

## Verify and package

Stop the development server and run these commands in `miniapp`.

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
VITE_ADS_ENABLED=false VITE_ADS_MODE=disabled npm run bundle
```

The bundle script runs the production Vite build into `dist` and the official builder into `coufunch.ait`. Advertising is disabled by default. See the [device checklist](docs/device-test-checklist.md) for a separate private test-ad build. Keep generated artifacts local. The repository uses path-aware CI.

## Walkthrough

1. Configure a workplace alias and pay basis. A saved workplace bypasses setup. Templates and attendance rules are optional.
2. Use Home to add a record from recent times or a template. For an overnight shift select next-day checkout. Pick break start and end times. An 08:00–17:00 shift with a 12:00–13:00 break stores offsets 240 and 300 and shows eight hours worked. For shifts longer than 24 hours use the day selectors. Process is optional per shift and has no pay effect.
3. In Calendar change each shift directly between applied, confirmed and completed. Only completed shifts count toward earned pay. Moving a paid shift back requires explicit confirmation to remove the linked receipt. Cancel to keep both. The clock-in day owns the shift. Weekly allowances belong to the month containing the last day of the week.
4. Compare six months in Income. Per-shift comparisons exclude automatic awards. Change templates, pay, rules and monthly insurance in Settings. Rate changes preserve saved snapshots. Week starts and award rules also affect historical summaries. Reminder settings only save preferences.

[Setup](docs/screenshots/onboarding.png) · [Home](docs/screenshots/home.png) · [Calendar](docs/screenshots/calendar.png) · [Editor](docs/screenshots/editor.png) · [Income](docs/screenshots/income.png) · [Settings](docs/screenshots/settings.png)

## Boundaries

- `src/main.tsx` mounts TDS. `src/app` provides the four tabs, native navigation handling and forms. Check the console name and brand icon before review.
- `src/domain` implements the [payroll policy](../docs/payroll/calculation-policy.md). Vitest reads the same JSON fixtures as Swift. Browser testing covers real TDS dialog interactions that jsdom substitutes.
- `src/data` implements the [version 1 storage contract](../docs/miniapp-storage.md). Older documents load without migration. Optional fields are additive. Strict older readers may reject documents containing newer fields such as workplace `patterns` or record `process`. Avoid downgrading a book with these fields. Stored overlapping breaks retain the payroll domain’s union behavior. Correct overlaps before resaving through the time editor. Account changes block access. Full reset covers only the active book.
- There is no cloud sync or supported file restore workflow. The [File API](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/file) provides file saving and PDF viewing. A verified JSON import path is still needed.

## Daily pay estimates

All hourly workplaces can opt into the 2026 daily amounts supplied for this project. The workplace switch sets a default for new entries. Each record retains its own selection, wage and premium flags. The table is versioned by year and should remain immutable. Missing fields in older records retain hourly or fixed-daily behavior. Existing saved holidays remain unchanged.

- The table requires an exact match for process, start, elapsed time, paid minutes and paid night minutes. Only 출고 and 허브 have amounts. An afternoon shift assumes the hour of rest precedes 22:00. Full and short night shifts assume 60 and 30 minutes of night rest. The published whole-won gross takes precedence. The base component is estimated from paid minutes weighted at 1.5 for night work. Holiday premiums use the base. Unmatched entries use the saved hourly policy. Requested overtime replaces the default eight-hour threshold, including explicit zero.
- The offline 2026 calendar matches the iOS fallback and the [Korea Customs Service calendar](https://www.customs.go.kr/engportal/cm/cntnts/cntntsView.do?cntntsId=7401&mi=13284). New entries suggest holidays by Korean start date. The estimated deadline is 22:00 on the next non-holiday weekday. Unknown years have no specific date.
- Dedicated Sunday–Saturday awards accrue on the fifth and sixth distinct qualifying dates, respectively. Payment dates may differ from accrual dates. Generic rules keep their original period boundaries. Enter the applicable amounts and convert any equivalent rules to avoid duplication. Annual leave needs an employment anniversary and contractual attendance data that the app does not collect.
- The supplied daily worker guide is an estimation convention. No statutory enrollment decision is made. Completed dates include early departures for insurance. Positive previous-month or first-day records can support the eight-day screen. Missing records are inconclusive. Explicit answers and enrollment take precedence. Pension and health require reported bases when enrolled. Employment rounds once per work date. The model counts all contributions toward one KRW 60,000 limit per workplace and work date, carries known unpaid amounts to later income across months, and attributes awards on their earned dates. This allocation and actual employer rounding need payslip verification. Receipts including unitemized awards remain visible without a numeric comparison.
