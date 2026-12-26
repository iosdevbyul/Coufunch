# Phase 8 execution

Start with the [release gates](release-checklist.md). No step below grants permission to upload, submit, enable advertising or release. Use separate owner decisions and record them with the corresponding artifact.

## 1. Identify the app and finish the materials

1. With workspace authorization, sign in to the Apps in Toss console. Open the correct workspace and inspect any existing app before creating one. Confirm the owner, operator type, applicable agreements and authorized testers. Select non-game. Verify `coufunch` before saving the immutable identifier. Confirm 쿠뻔치 and Coufunch and record any naming feedback.
2. In 앱 출시 → 등록하기, use the [listing](store-listing.md) for the subtitle, journey, category and age. Obtain the monitored support email, verify it with a test inquiry and supply it in the console. Apply the current logo template, check rights and contrast, and upload the approved logo only with authorization. Preview optional screenshots. Verify console-specific fields. The current single-page tabs have no direct routes. If a shortcut is required, implement and test a working destination before proceeding. Supply both language labels within 10 Korean and 15 English characters.
3. Resolve every review note in the Korean drafts. Confirm processing with Toss, including accounting for anonymous keys, storage controls and support requests. Have the owner approve dated notices, complaint handling and any consent or publication needs. In a reviewed change, import the approved plain text into `src/app/ServiceInfo.tsx` and populate `approved.privacy`, `approved.terms` and `approved.support`. The component renders selectable text without HTML. Keep drafts separate. If required, obtain and verify owner-controlled public URLs and implement required consent before release. Check full text, privacy access before setup, screen-reader order and Settings on both devices.
4. Freeze the final source after review and required path-aware CI. Keep advertising off. Never use a stale Phase 7 checksum for changed content.

## 2. Build and verify locally

Use a clean MiniApp tree on Node 24 with no private environment files. Run from `miniapp/` in a trusted checkout. Archive previous local candidates first if needed. The official builder reuses its output filename.

```sh
set -e
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
git diff --check origin/main...HEAD -- .
node scripts/candidates.mjs
shasum -a 256 coufunch.ait coufunch-ad-test.ait
```

The script runs the private Vite `ad-test` build with ads enabled in test mode, calls the installed `ait build`, moves that file to `coufunch-ad-test.ait`, then runs `npm run bundle` in standard production with ads disabled. Both builds clear live groups and deny live authorization. The final `dist` is standard. No deploy command runs. Discard incomplete runs.

The script reads both containers with the locked SDK tooling, compares every web asset against its corresponding build, checks SDK, version, app name, title, permissions, file types, payload sizes and selected runtime markers. Save the printed JSON with the release record. Review source and build inputs separately for secrets and external calls. Marker checks alone cannot certify runtime traffic. Match hashes again before each upload. Rebuilds may generate new deployment IDs. Never commit binaries, console credentials or private QR links.

## 3. Private QR testing

1. Request approval for each exact filename and hash. Follow [console testing](https://developers-apps-in-toss.toss.im/guide/operation/console-workspace#test-in-toss-app) and the [device matrix](device-test-checklist.md). Use only authorized adult workspace members, current Toss versions, disposable accounts and synthetic data.
2. In the console's app release area, upload the authorized bundle. Select 토스앱 테스트 on that version. Scan its QR and verify the deployment ID. Use the generated [private scheme](https://developers-apps-in-toss.toss.im/guide/operation/toss) before launch. Keep QA private, separate and clearly labeled. Complete the final standard pass on the exact intended submission.
3. Record results per platform and artifact. Confirm test completion in the console. Never infer physical coverage from [SDK 3.x browser DevTools](https://developers-apps-in-toss.toss.im/development/test/sandbox). Stop for identity leaks, loss, unexpected requests, unresolved critical failures or an artifact mismatch. Fix and repeat affected tests on a new build.

## 4. Submit, respond and release separately

1. Recheck the [non-game requirements](https://developers-apps-in-toss.toss.im/checklist/app-nongame), materials, approvals and native evidence. Match **coufunch.ait** by SHA-256 and deployment ID. Exclude private QA even if it is the newest upload. Supply reviewer steps to create an alias, add a shift, inspect the estimate, reopen and delete the test book.
2. Only after explicit review authorization, select 검토 요청하기. Track console and email feedback. The [registration guide](https://developers-apps-in-toss.toss.im/guide/operation/console-workspace) estimates 3–7 business days. Address feedback in a reviewed change, rebuild, retest and obtain authorization for the replacement.
3. After approval, wait for separate launch authorization. Confirm the approved standard deployment in version history before 출시하기. Check launch, persistence, native navigation and incoming support reports. On serious failure pause rollout and contact the operator and platform. For a first launch there may be no previous version. For later releases follow [version management](https://developers-apps-in-toss.toss.im/guide/operation/deploy) with an authorized, schema-compatible prior 3.x build. Never roll back to SDK 2.x or erase records to recover.
