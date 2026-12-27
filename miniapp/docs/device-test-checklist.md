# Private device verification

**Phase 9 is pending on iOS and Android.** The owner tested Phase 8 in Toss on iOS via private QR and reported overlapping time fields and a clipped calendar header. That earlier run does not verify this candidate. Run the checklist separately for each OS and each artifact. Use authorized test accounts and synthetic records only. Do not use a device with production records for reset tests.

## Prepare builds

Follow the [candidate procedure](release-procedure.md) on Node.js 24. Save the two hashes and deployment IDs. Test one version at a time.

| File                 | Intended behavior                                              | iOS     | Android |
| -------------------- | -------------------------------------------------------------- | ------- | ------- |
| coufunch.ait         | Standard, advertising off                                      | Pending | Pending |
| coufunch-ad-test.ait | Private QA only, official list test ID `ait-ad-test-banner-id` | Pending | Pending |

## Open in Toss

1. Obtain explicit upload authorization. The [SDK 3.x testing environment](https://developers-apps-in-toss.toss.im/development/test/sandbox) provides browser DevTools. Native verification requires [private QR testing](https://developers-apps-in-toss.toss.im/guide/operation/toss).
2. Confirm the tester is a signed-in adult workspace member (19+) and the console app ID is `coufunch`. Use current iOS and Android Toss apps. [Banner support](https://developers-apps-in-toss.toss.im/documentation/common/monetization/iaa/web-banner) starts at Toss 5.241.0. The anonymous storage key requires 5.232.0.
3. Match `shasum -a 256 coufunch.ait coufunch-ad-test.ait` with `release.local/candidates.json`. Open the existing Coufunch workspace app → 앱 출시 → 앱 번들. Upload only the authorized file. Identify the version by deployment ID. Choose 토스앱 테스트 beside it. Keep the generated private QR on a separate trusted display. Do not use a public scheme.
4. On iOS scan with Camera, open the Toss prompt and check the native title. On Android scan with the system camera or QR reader and open in Toss. If access fails, verify the tester's signed-in account, workspace membership, age, version and QR selection. Never share a QR publicly. Reopen the same version for durability checks. Test the standard build first, then repeat with the private QA deployment only if separately authorized.
5. Record the commit, file, deployment ID, OS, device, Toss version and result for each check. Redact identifiers and financial data. Keep both uploads private. Do not submit for review, release a QA build, configure live ad IDs or interact with live creatives.

## Phase 9 regression checks

Browser evidence uses synthetic records in local SDK mocks. WebKit and Chrome were exercised at [320](screenshots/phase9/webkit-day-320.png), [375](screenshots/phase9/webkit-day-375.png), [390](screenshots/editor.png) and [430](screenshots/phase9/webkit-day-430.png) CSS pixels, including reduced height and simulated insets. The linked time-entry captures are WebKit. Native keyboard, navigation and storage behavior still require private QR tests.

Use a separate test workplace at KRW 12,000 per hour with premiums on and no attendance rules. Reset only disposable test data.

- [ ] Open Calendar on each device and check the [header](screenshots/calendar.png), month controls and weekday row below native navigation on launch, tab switch, return from editing, rotation and foreground resume. Check for excessive padding as well as clipping. Verify that the last record clears the bottom tabs and home indicator.
- [ ] In setup, template editing and shift entry, open both time pickers and the date picker. Check Korean time display, large text, safe areas and keyboard dismissal. Confirm no overlapping values, sideways scrolling or inaccessible controls when editing the last break.
- [ ] Enter 08:00–17:00, with a 12:00–13:00 break. Expect one hour of rest, eight hours worked and KRW 96,000. Add a second overlapping break or a break ending at 17:01. Expect an error and unchanged storage. Adjacent breaks are allowed.
- [ ] On a different date try [22:00–07:00](screenshots/phase9/webkit-night.png) with next-day checkout and breaks 23:45–00:15 and 03:00–03:30. Expect one hour of rest, eight paid hours, seven night hours and KRW 138,000. Reopen the template and the saved record to check the clocks and next-day labels.
- [ ] Open a record saved without a process. Select 출고, 입고, 허브 and a custom label in turn. Save and reopen, compare Home and Calendar, then clear the label. Confirm the rate and pay never change. Verify a process-only update after changing the default wage keeps the historical rate.
- [ ] On the first date add 19:00–21:00 as applied. Use [the three inline buttons](screenshots/phase9/calendar-status.png) on that record only. Move to confirmed and completed, then reverse. Expect the daily completed amount to go from KRW 96,000 to 96,000 to 120,000 and back. Verify the distinct markers, one worked date, dashboard and income forecasts. Repeat taps and reopen the same QR. Check no duplicate shifts or awards.
- [ ] Record a payment for a completed shift. Attempt a reverse transition and cancel. The original status and payment must remain. On a disposable record only, confirm the explicitly labeled payment deletion and status change. Verify both survive restart. On a failed write, reload before retrying.
- [ ] With VoiceOver or TalkBack, distinguish same-day status groups by date and time and verify the selected state. Confirm inline edits do not open the full editor or move the selected date.

## Checks per pass

Use a fresh disposable book or reset only your own authorized test data between passes. The two files share an appName. Do not assume uploads isolate their storage. Write down expected values before testing.

- [ ] Check 쿠뻔치, Coufunch 0.1.0, 만든이 조끼, 근무 기록과 예상 급여 관리, and the selectable support/privacy address coufunch.support@gmail.com from setup and Settings. Verify no unapproved policy text or dead links. The QA notice belongs only in QA. Inspect the native logo after its authorized upload.

- [ ] Launch with an empty test account. Check the native title, logo, close action, safe areas, text scaling, rotation and single back control. Verify the keyboard never traps focus. Run VoiceOver or TalkBack through a date, two shifts, separate breaks, an invalid form and confirmation dialogs.
- [ ] Create a workplace with a Sunday week start, KRW 12,000 hourly rate, premiums enabled and a two-day weekly award of KRW 30,000. Save a 22:00 to next-day 08:00 template with a 00:00–01:00 break the following day (stored offsets 120 and 180).
- [ ] Record December 31, 2026 as holiday work with that template. Expect KRW 210,000. Reject a duplicate start. Add 09:00 to 19:00 on the same date with a one-hour break, 30 minutes of early departure, no holiday and KRW 1,000 extra. Expect one workday, two sessions and KRW 325,000.
- [ ] Add January 1, 2027 using the overnight template without holiday pay. Expect KRW 156,000 plus KRW 30,000 weekly pay for a January total of KRW 186,000. Set pension and health to not enrolled and verify the supported deduction estimate leaves KRW 184,326 before unsupported income tax. Add confirmed and applied shifts and verify the completed total stays unchanged. Enter a gross receipt of KRW 157,000 and check the KRW 1,000 difference.
- [ ] Change the default wage. Verify saved amounts, switch workplaces, force-close, reopen the same QR and verify restoration. Cancel a delete and an edit. Confirm deletion, then check dependent totals after reopening.
- [ ] Background an unsaved form and resume. Check restoration on unchanged storage and safe recovery after interruption, offline operation and a failed read. On an authorized second account verify isolation. Reset only one disposable test book and recheck the other.
- [ ] In standard mode verify no banners. In test mode verify a single labeled banner below Home and Income content, with no overlap while scrolling. Check rapid tab changes, foreground return, keyboard, back, no fill and loss of connectivity. Editors, calendar, settings, confirmations and errors must remain ad-free.
- [ ] Record exceptions or unavailable conditions as pending. Stop on data loss, account crossover, unexpected production traffic or blocked core functionality. Recheck the [non-game checklist](https://developers-apps-in-toss.toss.im/checklist/app-nongame) and [privacy and console requirements](advertising.md) before any release decision.

## Phase 9 device evidence

All four passes above remain pending. For each pass record the date, tester role, OS and version, device, Toss version, file, hash, commit, deployment ID, check, observed behavior, result and redacted issue reference. Never attach actual identifiers, private QR codes or pay data. Mark an unavailable condition pending.

- [ ] On iOS check the notch, home indicator, keyboard dismissal and swipe-back. On Android check gesture and button navigation, input resizing and hardware back. Check the official top menu, report/share controls, close, Android system back and iOS swipe back. Dismiss a dialog before leaving its editor. At root verify exit and no duplicate back control. Verify any submitted routes. Check scroll, touch and screen changes for delays of two seconds or more, repeated bridge calls, unexpected memory or traffic spikes.
- [ ] Open every notice with VoiceOver on iOS and TalkBack on Android. Confirm readable amounts, expanded state, focus after errors, full support text and no keyboard or safe-area obstruction at large text sizes.
- [ ] Lock and resume with a visible amount, with an editor and with a pending confirmation. Check the app switcher and first foreground frames. Withhold or delay identity using supported test facilities if available. Confirm no previous user's content until a successful read, including on failure. Switch between two authorized accounts and repeat after a cold launch.
- [ ] Using authorized diagnostics, count banner initialization, attachment and requests without logging payloads. Expect none on standard. On QA check no new requests while hidden, checking identity, blocked or stale, including rapid switches during initialization. Confirm teardown and at most one visible slot after recovery. Verify the official test creative and label without clicking. Record native host behavior separately from React tests.
- [ ] Disconnect after launch, save, force-close and attempt a cold open offline. Distinguish host launch failure from storage failure. Restore connectivity and compare records. If supported, simulate read/write failure on disposable data. Check recovery without silent reset or duplicate entries, including a write with unconfirmed outcome. Verify Settings reset after restart under each test account independently.

### Daily pay and insurance

- [ ] Use the 2026 table on two differently named hourly workplaces. Save 출고 08:00–17:00 with 12:00–13:00 unpaid on April 17. Check KRW 83,120 gross, KRW 82,372 after employment insurance, and the April 20 deadline at 22:00. Change to 허브 and check KRW 85,040 gross. Reopen after disabling the workplace option. The saved rate table remains active.
- [ ] Change to May 1, check the editable holiday flag and KRW 127,560 for 허브. Verify that a short shift with 30 requested overtime minutes applies the premium once. Try a different process and confirm that the saved hourly rate is used.
- [ ] Set separate five-day and six-day rules with known amounts. Complete Sunday through Friday. Confirm fifth-day pay with the ordinary wage and special pay the next Tuesday. Undo and restore a completion. Check that each award appears only once.
- [ ] Complete eight separate days starting April 1, with two shifts on day eight. Check the shared KRW 60,000 withholding limit, missing-base warning, and carry after entering both bases. Undo one full day and confirm that inferred deductions and carry are recalculated. Verify that recording a receipt with unknown deductions leaves its amount visible.
