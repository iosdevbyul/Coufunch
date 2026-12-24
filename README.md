# Coufunch

Coufunch is a SwiftUI iPhone app for managing work sessions, pay and incentives across workplaces.

## Current status

Core features implemented: workplace onboarding, work-session timeline and persistence, gross/pay premium and incentive estimates, public holidays with offline cache, payroll audit/reconciliation, insurance eligibility estimates, Korean localization, payday notifications and app icon assets. Automated CI and unit tests are present. **Physical iPhone acceptance and actual employer-pay validation remain outstanding.**

## Requirements and setup

- Xcode with Swift 6.3 support (TrisCalendarKit currently declares swift-tools-version 6.3)
- iOS 17 or later
- XcodeGen: `brew install xcodegen`

```sh
git clone https://github.com/iosdevbyul/Coufunch.git
cd Coufunch
xcodegen generate
open Coufunch.xcodeproj
```

Select the Coufunch scheme and run on an iPhone simulator. Before accepting the app for real use, complete [final iPhone acceptance](docs/final-iphone-acceptance.md) on a physical device.

## Confirmed product design

- Home: Work Overview calendar from TrisCalendarKit, week starts on Sunday, hamburger sidebar, refresh.
- Workplaces are named manually by the user; multiple work sessions can begin on the same date.
- Each session belongs to its start date, including overnight sessions.
- Hourly pay may use minimum wage or a custom rate; alternatively a flat daily wage may be entered.
- Night premiums use working minutes between 22:00 and 06:00, excluding break periods where applicable.
- Time ranges are selected by dragging on a horizontally scrollable timeline with 5-minute snapping.
- Workplace-specific weekly/monthly incentive rules, editable presets, manual awards, and no-incentive setup.
- Payslips show estimates before insurance and tax deductions.
- Original inputs for historical work records are preserved when workplace defaults change.

## Development workflow

Use English for commit messages, pull request titles and descriptions, GitHub issues and technical comments. Write development reports to the user and end-user UI in Korean. Preserve stored identifiers and historical records when updating copy.

See the [payroll specification](docs/payroll/calculation-policy.md) and [platform comparison](docs/payroll/feature-parity.md). For shared changes run both test suites. The iOS CI workflow dispatches platform jobs by changed paths and includes the reusable Miniapp CI workflow when applicable.

Feature branch → code → build/test → commit → push → PR → CI → merge. Do not commit directly to main.

## Phase 1 files

`project.yml` defines the XcodeGen-generated project, targets and versioned TrisCalendarKit dependency. `.github/workflows/ci.yml` generates and builds for iOS Simulator on pull requests. The initial app view is a calendar/sidebar shell; the refresh control currently returns to the current month.

## Apps in Toss

[쿠뻔치 미니앱 개발 및 테스트](miniapp/README.md)
