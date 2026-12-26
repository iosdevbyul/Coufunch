# Phase 8 execution

Start with the [release gates](release-checklist.md). No step below grants permission to upload, submit, enable advertising or release. Use separate owner decisions and record them with the corresponding artifact.

## 1. Confirm existing records

1. Use only the existing workspace and `coufunch` draft. Do not create another app or workspace. Compare saved fields with the [listing](store-listing.md). The owner reports that public creator 조끼 is saved. Keep the confirmed subtitle, category and support email. Test mailbox receipt and replies separately with consent.
2. The new icon was created separately and has not been uploaded. Obtain its original PNG or exact path. Verify it with `sips -g format -g pixelWidth -g pixelHeight -g hasAlpha "$ICON"` on macOS. Require 600×600, square corners and an opaque background. If alpha exists, inspect opacity. Confirm small-size contrast in both themes, rights and no faces, employer artwork or Toss-provided resources. Do not substitute the native iOS icon. SDK 3.x has no brand URL field to populate. Once authorized, use the existing draft's 앱 로고 field and preview the three optional [screenshots](store-listing.md). Register only tested feature destinations.
3. Both artifacts are for testing. Before review, resolve the [legal and support gates](release-checklist.md). After explicit approval, add final plain text to the privacy and terms fields of `approved` in `src/app/ServiceInfo.tsx`. Preserve the contact and separate the public creator from the legal identity. Implement any required publication and consent mechanisms. Leave unsigned drafts outside the runtime.
4. The current script requires test-candidate status, pending legal approval and disabled live advertising. Revisit the manifest and verification checks under review when actual approvals exist. Never promote a pending candidate by renaming it.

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

The script reads both containers with the locked SDK tooling, compares every web asset against its corresponding build, checks SDK, version, app name, title, permissions, file types, payload sizes and selected runtime markers. Match the generated `release.local/candidates.json` to both filenames, byte counts, Git commit, SDK, version, deployment IDs, ad modes and SHA-256 values. Keep these files together locally. The manifest is written only after both checks pass. Reject previous manifests after any failed run. Review source and build inputs separately for secrets and external calls. Marker checks alone cannot certify runtime traffic. Match hashes again before each upload. Rebuilds may generate new deployment IDs. Never commit binaries, console credentials or private QR links.

## 3. Private QR testing

1. Request approval for each exact filename and hash. Follow [console testing](https://developers-apps-in-toss.toss.im/guide/operation/console-workspace#test-in-toss-app) and the [device matrix](device-test-checklist.md). Use only authorized adult workspace members, current Toss versions, disposable accounts and synthetic data.
2. In the console's app release area, upload the authorized bundle. Select 토스앱 테스트 on that version. Scan its QR and verify the deployment ID. Use the generated [private scheme](https://developers-apps-in-toss.toss.im/guide/operation/toss) before launch. Keep QA private, separate and clearly labeled. Complete the final standard pass on the exact intended submission.
3. Record results per platform and artifact. Confirm test completion in the console. Never infer physical coverage from [SDK 3.x browser DevTools](https://developers-apps-in-toss.toss.im/development/test/sandbox). Stop for identity leaks, loss, unexpected requests, unresolved critical failures or an artifact mismatch. Fix and repeat affected tests on a new build.

## 4. Future approved release only

1. Recheck the [non-game requirements](https://developers-apps-in-toss.toss.im/checklist/app-nongame), materials, approvals and native evidence. After closing all blockers, match the new approved **coufunch.ait** by SHA-256 and deployment ID. Exclude private QA even if it is the newest upload. Supply reviewer steps to create an alias, add a shift, inspect the estimate, reopen and delete the test book.
2. Only after explicit review authorization, select 검토 요청하기. Track console and email feedback. The [registration guide](https://developers-apps-in-toss.toss.im/guide/operation/console-workspace) estimates 3–7 business days. Address feedback in a reviewed change, rebuild, retest and obtain authorization for the replacement.
3. After approval, wait for separate launch authorization. Confirm the approved standard deployment in version history before 출시하기. Check launch, persistence, native navigation and incoming support reports. On serious failure pause rollout and contact the operator and platform. For a first launch there may be no previous version. For later releases follow [version management](https://developers-apps-in-toss.toss.im/guide/operation/deploy) with an authorized, schema-compatible prior 3.x build. Never roll back to SDK 2.x or erase records to recover.
