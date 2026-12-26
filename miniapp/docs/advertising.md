# Coufunch banner operations

All work and pay features remain free. Phase 8 locks live advertising off in `release.json`, even with all environment flags enabled. Changing this requires a separately authorized and reviewed source change. No live group IDs, tracking library, ad server or additional npm dependency are included.

## Configuration

These public values are embedded by Vite at build time. Never put credentials in them. Rebuild after changing settings.

| Variable                 | Behavior                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_ADS_ENABLED`       | Only the exact string `true` enables the feature.                                                                                                             |
| `VITE_ADS_MODE`          | `test` for Vite development or a dedicated `ad-test` build. `production` only for a separately approved `ad-live` build. Other combinations disable requests. |
| `VITE_ADS_LIVE_APPROVED` | Only `true` allows live selection in `ad-live`. This is a configuration safeguard. Confirm owner approval and actual console eligibility independently.       |
| `VITE_ADS_HOME_GROUP`    | Console list banner group for the end of Home.                                                                                                                |
| `VITE_ADS_INCOME_GROUP`  | Separate console list banner group for the end of Income Analysis.                                                                                            |

Missing, blank, whitespace-containing or official test-prefixed live IDs disable their respective placements. A group ID does not establish eligibility. Keep ads disabled until console and disclosure checks are complete.

### Browser QA

From `miniapp` run the following command.

```sh
VITE_ADS_ENABLED=true VITE_ADS_MODE=test npm run dev
```

Use fictitious entries. Scroll to the bottom of Home and Income. DevTools substitutes a mock SDK in development. Its sandbox environment is accepted only for development tests. Use the Ads panel to force no fill after the first banner loads and then change tabs. Reload to reset the session. The same failure switch before initialization can trigger initialization failure instead. Use `-- --mode screenshots` to suppress the tool panel during capture.

[Home](screenshots/ads/home.png) · [Income](screenshots/ads/income.png) · [No fill](screenshots/ads/unavailable.png) · [Disabled editor](screenshots/ads/disabled.png)

### Private device QA

The [WebView guide](https://developers-apps-in-toss.toss.im/documentation/common/monetization/iaa/web-banner) specifies `ait-ad-test-banner-id` for the list format used here. The feed format uses `ait-ad-test-native-image-id` and is unused. [SDK 3.x has no sandbox app](https://developers-apps-in-toss.toss.im/development/test/sandbox). Sandbox ad serving is unsupported.

```sh
VITE_ADS_ENABLED=true VITE_ADS_MODE=test npm run build -- --mode ad-test
npm exec -- ait build
cp coufunch.ait coufunch-ad-test.ait
```

1. Keep this artifact private. Never submit it for release. With workspace authorization, upload the test bundle to the Coufunch console under 출시하기 and choose 토스앱 테스트. Use the [test QR](https://developers-apps-in-toss.toss.im/guide/operation/toss) as a logged-in workspace member aged 19 or older.
2. Use Android and iOS with Toss 5.241.0 or newer. Confirm the official test banner and its original Ad label, safe areas, scroll clearance, small widths, tab changes, background return and back navigation. Never request or click live ads for testing.
3. Disconnect networking after launch, enter and edit work, record a payment, reload saved work, and confirm deletion. Check that the ad slot collapses on error. Also verify a standard build with advertising disabled.
4. Run `npm run bundle` with test settings removed to regenerate the standard artifact. Never publish the test bundle.

## SDK behavior

[Ads](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads) in Web Framework 3.13.0 replaces the deprecated TossAds names in older examples. Check the Toss runtime, minimum version and both support flags. Defer [initialization](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/ads.initializebanner) until an eligible view mounts. Share one promise per app session. An initialization error or 10-second timeout keeps ads off for the session.

[Attach](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/ads.attachbanner) a single card to an empty, full-width element. Allow the SDK to size the text banner (nominally 88px) and suppress it below 240px. The scroll region ends above navigation. Preserve creative controls and labeling. Follow the [non-game checklist](https://developers-apps-in-toss.toss.im/checklist/app-nongame) and [placement rules](https://developers-apps-in-toss.toss.im/guide/monetization/in-app-ad#policy). No ads in editors, setup, calendar, settings, confirmation or error recovery.

Unmount on masking. Only mount a fresh slot on an eligible view after successful identity and storage checks. The SDK controls refresh while mounted. Destroy the handle on exit, failure, no fill or a 15-second render timeout. After failure, suppress requests for the group for one minute. Revisit is required and there is no retry timer. Restricted inventory (error 1005, supported since WebView 3.0.5) stays off for the session.

Development and QA diagnostics log only the placement and lifecycle name. Loading starts before initialization, ready means initialization completed, and displayed maps to onAdRendered. Impression and viewability use the separate official callbacks. There is no banner dismissal callback. Destruction is local cleanup. No simulated clicks, billing events or external diagnostics.

[Interstitial and rewarded ads](https://developers-apps-in-toss.toss.im/documentation/common/monetization/iaa/interstitial-rewarded-ad) use separate full-screen methods. Their integrated mediation starts at Toss 5.247.0 with legacy support from 5.227.0. Neither format nor a direct AdMob integration is used.

## Production checklist

1. Check [In-app ads → Performance](https://developers-apps-in-toss.toss.im/guide/monetization/in-app-ad) for the 500 cumulative organic visitor threshold, restrictions and current eligibility. Do not manufacture traffic. Confirm terms, category, settlement and any review requirements in the actual workspace. No console approval has been verified.
2. The [registration guide](https://developers-apps-in-toss.toss.im/guide/operation/register-business#in-app-ad-business-registration-grace-period) allows individuals to start under a limited deferral despite the general ad guide describing registration first. At KRW 5,000 cumulative estimated workspace revenue, approval of business and settlement details must be completed within five business days to avoid listing suspension. Verify the console permits deferral. This does not waive tax obligations.
3. Register the applicable business and matching bank details in workspace information and request review. Follow [settlement requirements](https://developers-apps-in-toss.toss.im/guide/settlement) for monthly approval, applicable invoices, deductions and payment thresholds. Finish approval by month-end for that month's payout eligibility under deferral.
4. In Coufunch → 인앱 광고, create two banner groups using the list format, one per placement. Check mediation category and copy each ID from its detail page. Allow up to two hours for network registration where applicable. Set the two production group variables in the release environment, then use the separate ad-live Vite mode with production ad settings and explicit approval only after authorization. The current release lock must remain in place. Standard production mode always rejects ads. A local build does not register groups or submit the app.
5. Use the console for impressions, eCPM, estimated revenue, frequency and format breakdowns, OS and period filters and monthly settlement. Check actual settlements separately from estimates.

## Privacy review

The adapter receives the group ID, target element, presentation options and callbacks. It never receives the payroll book, workplace, wages, receipts, insurance, settings, anonymous storage key or user IDs. No custom tracking or fingerprinting is implemented. The platform and its ad networks may process their own data.

Before enabling live ads, identify actual networks and processing with Toss. Publish an accurate notice covering ad purposes, data collected, sharing and recipients, retention, any cross-border transfers, applicable identifiers, choices and contact details. Check [publisher privacy disclosures](https://support.google.com/publisherpolicies/answer/10437794?hl=en) where applicable. Confirm jurisdiction, age, personalization, platform permissions and any prior consent or withdrawal requirements. No universal banner consent exemption or separate SDK consent flow was verified. Keep ads off if prior consent is required and unresolved. No legal approval is implied.
