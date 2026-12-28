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

### Vest Escape (development only)

Run `VITE_VEST_ESCAPE=true npm run dev -- --mode screenshots` from `miniapp/`. Complete the normal workplace setup if prompted. Open 설정 → 조끼 탈출 · 자판기 미션. Both Vite development mode and the explicit flag are required. Restart without the flag to hide the game. Production builds exclude the game even when the flag is set.

Drag the joystick or use the arrow keys. Reach the vending machine at the top, stay in range for three consecutive seconds, then return to the mint pad within 60 seconds. Shelves and other obstacles block sight. Avoid contact even outside a guard’s cone. Back pauses play. Use 이어하기 to resume after switching apps.

The outbound map defines the spawn, machine, collision geometry and patrols in `src/features/vest-escape/engine.ts`. New maps need a distinct ID. Only the fastest successful time in milliseconds is persisted in Toss Storage under a separate per-map, per-user key. Payroll reset applies only to the payroll book. No ad or payment calls are part of the game.

[Start](docs/screenshots/vest-escape/ready.png) · [Warehouse](docs/screenshots/vest-escape/play-390.png) · [Joystick](docs/screenshots/vest-escape/touch.png) · [Vending](docs/screenshots/vest-escape/vending.png) · [Chase](docs/screenshots/vest-escape/chase.png) · [Success](docs/screenshots/vest-escape/finish.png) · [Caught](docs/screenshots/vest-escape/caught.png)

These are local mobile browser captures with the development bridge. Device verification is pending.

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

1. Enter a workplace alias. New workplaces default to the minimum wage for the work date with night and overtime enabled. Custom hourly rates and fixed daily pay remain selectable. A saved workplace bypasses setup. Templates and attendance rules are optional.
2. Use Home to add a record from recent times or a template. An earlier checkout automatically falls on the following date. Pick start and end clocks for each break, including breaks across midnight. For an early departure, keep the scheduled checkout and enter the actual departure clock in 조퇴 시각. The next new record reuses planned hours without copying the departure. An 08:00–17:00 shift with a 12:00–13:00 break stores offsets 240 and 300 and shows eight hours worked. Saved shifts longer than 24 hours retain their day offsets until a clock is changed. Process is optional per shift and has no pay effect. Select 일급 직접 입력 to enter a whole-won gross amount. Manual pay uses the record-only manualDaily mode and the existing fixed field. Only the separate incentive is added to that shift amount. Legacy fixedDaily records still prorate for early departures. Older app versions cannot read the new mode.
3. In Calendar change each shift directly between applied, confirmed and completed. Only completed shifts count toward earned pay. Moving a paid shift back requires explicit confirmation to remove the linked receipt. Cancel to keep both. The clock-in day owns the shift. Weekly allowances belong to the month containing the last day of the week.
4. Compare six months in Income. Per-shift comparisons exclude automatic awards. Change templates, pay, rules and monthly insurance in Settings. Rate changes preserve saved snapshots. Week starts and award rules also affect historical summaries. Reminder settings only save preferences.

[Setup](docs/screenshots/onboarding.png) · [Home](docs/screenshots/home.png) · [Calendar](docs/screenshots/calendar.png) · [Editor](docs/screenshots/editor.png) · [Income](docs/screenshots/income.png) · [Settings](docs/screenshots/settings.png)

## Boundaries

- `src/main.tsx` mounts TDS. `src/app` provides the four tabs, native navigation handling and forms. Check the console name and brand icon before review.
- `src/domain` implements the [payroll policy](../docs/payroll/calculation-policy.md). Vitest reads the same JSON fixtures as Swift. Browser testing covers real TDS dialog interactions that jsdom substitutes.
- `src/data` implements the [version 1 storage contract](../docs/miniapp-storage.md). Older documents load without migration. Optional fields are additive. Strict older readers may reject documents containing newer fields such as workplace `patterns` or record `process`. Avoid downgrading a book with these fields. Stored overlapping breaks retain the payroll domain’s union behavior. Correct overlaps before resaving through the time editor. Account changes block access. Full reset covers only the active book.
- There is no cloud sync or supported file restore workflow. The [File API](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/file) provides file saving and PDF viewing. A verified JSON import path is still needed.

## Holiday calendar maintenance

The MiniApp bundles Korean civil dates for the configured minimum-wage years in src/domain/holidays.ts. Calendar labels and new hourly entries share this lookup. Use the clock-in date even when checkout is tomorrow. Apply existing holiday premiums to paid minutes only. Do not reprice stored records on load, status change or unrelated edits. A change of date or rate method resolves the date again. Manual and fixed daily rates receive no additional premiums. Unknown years are flagged in the form. No holiday service receives shift information.

For each new wage year, add the [KASI calendar](https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027) dates and review official amendments before release. Check lunar holidays, substitute dates, election days and one-off designations separately. The [2026 annual table](https://astro.kasi.re.kr/kor/life/post/calendarData?year=2026) is supplemented by the [Korea Customs Service calendar](https://www.customs.go.kr/engportal/cm/cntnts/cntntsView.do?cntntsId=7401&mi=13284) including May 1 and July 17. Update tests/holidays.test.ts and run npm test. Calendar updates require a new bundle. Ordinary weekends do not automatically earn holiday pay.
