# 쿠뻔치 · Apps in Toss

일용직 근로자를 위한 근무 기록 및 급여 관리 서비스의 비게임 WebView 진입 화면입니다. 현재는 이름과 소개만 제공합니다. 급여 계산 모듈은 화면과 분리되어 있습니다. 로그인, 저장, 광고는 구현하지 않았습니다.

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

## 기기 확인

[공식 샌드박스 안내](https://developers-apps-in-toss.toss.im/development/test/sandbox.md)에 따라 테스트 앱을 설치하고 워크스페이스 계정으로 로그인합니다. 개발 서버를 실행하고 시뮬레이터에서 서버에 접근 가능한지 확인한 뒤 `intoss://coufunch`를 스키마 열기로 실행합니다. 실기기는 같은 네트워크에서 `npm run dev -- --host`로 Mac의 주소를 사용합니다. 샌드박스에서 지원하지 않는 기능은 추후 콘솔 테스트 QR로 확인합니다.

SDK 3.x는 apps-in-toss.config.ts를 사용합니다. 콘솔의 한글 이름 쿠뻔치와 브랜드 아이콘을 확인하고 기본 내비게이션, 뒤로가기, 좁은 화면 줄바꿈과 화면 읽기를 검증하세요. 아이콘 URL은 제공되지 않았습니다. 기기 확인과 [비게임 출시 점검](https://developers-apps-in-toss.toss.im/checklist/app-nongame.md)은 남아 있습니다.

## 구조

src/main.tsx에서 TDS 공급자를 연결하고 src/app/App.tsx에서 첫 화면을 렌더링합니다. 테스트는 tests에 둡니다. src/domain에서 [급여 정책](../docs/payroll/calculation-policy.md)을 구현하며 iOS와 같은 JSON으로 검증합니다.
