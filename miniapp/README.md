# 쿠뻔치 · Apps in Toss

쿠뻔치는 물류센터·일용직 근로자를 위한 독립 서비스입니다. 근무처를 등록하고 근무 시간을 입력하면 근무처와 월별로 세전 급여, 수당, 보험료 추정액 및 실제 지급액 차이를 확인할 수 있습니다. 급여는 추정치이며 소득세는 계산하지 않습니다.

## Mac 개발 환경

공식 create-ait-app의 TDS 템플릿을 사용합니다. 번들 도구에 맞춰 Node.js 24와 npm을 사용합니다. nvm이 있으면 이 디렉터리에서 `nvm install`로 준비합니다.

- Web Framework 및 DevTools 3.13.0, TDS Mobile과 Mobile AIT 2.5.1
- React 18.3.1, TypeScript 5.7.3 strict, Vite 6.4.6
- ESLint 9.39.5, Prettier 3.10.3, Vitest 3.2.7, jsdom 26.1.0

저장소 루트에서 실행합니다.

```sh
cd miniapp
npm ci
npm run dev
```

터미널에 표시된 주소에서 DevTools의 모바일 화면으로 확인합니다. 브라우저 SDK는 모의 환경입니다. 필수 환경 변수는 없습니다. 로컬 설정은 .env.local에 두고 클라이언트에 공개되는 VITE_ 변수에 비밀값을 넣지 마세요.

## 검증과 번들

개발 서버를 종료한 뒤 miniapp에서 실행합니다.

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run bundle
```

build는 dist에 정적 파일을 생성합니다. bundle은 다시 빌드하고 ait build로 coufunch.ait를 만듭니다. CI는 번들 생성까지만 검증합니다.

## 사용 방법

1. 처음에는 근무처 별칭과 급여 기준을 입력합니다. 자주 쓰는 근무 시간과 출근 수당도 함께 등록할 수 있습니다. 저장한 근무처가 있으면 바로 홈이 열립니다.
2. 홈에서 완료한 근무의 예상 급여와 입금 내역을 확인합니다. 근무 추가에서 최근 시간이나 저장한 근무 유형을 선택합니다. 자정을 넘기면 다음 날 퇴근을 선택합니다. 휴게 구간은 출근 후 경과한 분으로 입력합니다. 예를 들어 09시 출근 후 12시부터 13시까지 쉬었다면 180과 240을 넣습니다.
3. 근무 달력에서 출근일을 선택해 근무별 급여를 확인하거나 기록을 수정·삭제합니다. 근무일은 한국 시간 기준입니다. 완료된 근무에 실제 지급액을 기록할 수 있습니다.
4. 수입 분석에서 선택한 달과 앞선 다섯 달의 세전 예상액을 비교합니다. 주간 수당은 주 마지막 날이 속한 달에 귀속됩니다. 근무별 지급액 비교에는 출근 수당이 포함되지 않습니다.
5. 설정에서 근무처, 근무 유형, 수당 규칙, 월별 보험 정보를 관리합니다. 저장 당시 급여 기준과 시간은 유지됩니다. 주 시작일과 수당 규칙은 이전 달에도 적용됩니다. 알림 선호는 저장만 하며 알림을 발송하지 않습니다.

[처음 설정](docs/screenshots/onboarding.png) · [홈](docs/screenshots/home.png) · [근무 달력](docs/screenshots/calendar.png) · [기록 편집](docs/screenshots/editor.png) · [수입 분석](docs/screenshots/income.png) · [설정](docs/screenshots/settings.png)

## 저장 및 검증 범위

[저장 구조와 오류 처리](../docs/miniapp-storage.md)의 버전 1 문서에 근무처별 선택 필드 `patterns`를 추가했습니다. 이전 문서는 변환 없이 읽습니다. 근무 유형이 추가된 문서는 이 필드를 모르는 이전 빌드에서 열 수 없습니다. 전체 삭제는 확인 후 현재 사용자의 장부만 빈 상태로 교체합니다.

공식 [File API](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/file)에서 파일 저장과 PDF 열기를 확인했지만, JSON 파일을 다시 선택해 읽을 수 있는 공식 복원 경로는 확인하지 못했습니다. 백업과 복원은 제공하지 않습니다.

브라우저에서는 가상 데이터만 사용하세요. `npm run dev -- --mode screenshots`는 모의 SDK를 유지하면서 도구 패널을 숨깁니다. 화면 예시는 브라우저에서 직접 입력한 테스트 기록입니다. jsdom에서는 TDS 확인창을 대체하므로 실제 확인·취소 동작은 Chrome에서도 점검합니다.

## 기기 확인

1. [공식 샌드박스 안내](https://developers-apps-in-toss.toss.im/development/test/sandbox)에 따라 테스트 앱을 설치합니다. 워크스페이스의 개인 계정으로 로그인하고 coufunch를 선택한 뒤 등록된 스마트폰에서 토스 인증을 완료합니다.
2. 브라우저 모의 SDK를 피하려면 개발 서버를 종료하고 miniapp에서 `npm run build` 후 `npm exec vite preview -- --host 127.0.0.1 --port 5173 --strictPort`를 실행합니다. iOS 시뮬레이터는 Mac의 로컬 서버를 사용하고 Android는 USB 연결 후 `adb reverse tcp:5173 tcp:5173`을 실행합니다.
3. 샌드박스에서 `intoss://coufunch`를 열고 테스트 근무처와 기록을 저장합니다. 앱을 완전히 종료한 뒤 다시 열어 같은 기록과 금액이 복원되는지 확인합니다. 시급 변경 후 과거 기록 유지, 기록 수정, 삭제 후 재실행도 확인합니다.
4. 샌드박스의 식별키는 모의 값입니다. 실제 사용자 간 분리와 네이티브 저장소의 유지 여부는 추후 승인된 콘솔 테스트 QR과 토스 앱에서 별도로 검증합니다. 운영 데이터가 있는 기기에서 삭제 테스트를 하지 마세요.

SDK 3.x는 apps-in-toss.config.ts를 사용합니다. 콘솔의 한글 이름 쿠뻔치와 브랜드 아이콘을 확인하고 기본 내비게이션, 뒤로가기, 좁은 화면 줄바꿈과 화면 읽기를 검증하세요. 아이콘 URL은 제공되지 않았습니다. 기기 확인과 [비게임 출시 점검](https://developers-apps-in-toss.toss.im/checklist/app-nongame.md)은 남아 있습니다.

## 구조

src/main.tsx에서 TDS 공급자를 연결하고 src/app/App.tsx에서 첫 화면을 렌더링합니다. 테스트는 tests에 둡니다. src/domain에서 [급여 정책](../docs/payroll/calculation-policy.md)을 구현하며 iOS와 같은 JSON으로 검증합니다.

[앱인토스 UX 가이드](https://developers-apps-in-toss.toss.im/design/consumer-ux-guide)에 맞춰 하단 메뉴 네 개를 제공합니다. 기본 상단 바를 사용하며 뒤로가기는 확인창, 편집 화면, 홈 순서로 돌아갑니다. 홈에서는 미니앱을 닫습니다. 실기기에서 화면 회전, 키보드, 안전 영역, 뒤로가기, 계정 전환을 확인해야 합니다.

Vite 번들 분석에서 가장 큰 모듈은 TDS Mobile이었습니다. 확인창을 제외한 비교 빌드에서도 이 모듈의 크기는 거의 같았습니다. 공통 화면에 TDS를 사용하므로 확인창 지연 로딩이나 경고 기준 변경은 적용하지 않았습니다.
