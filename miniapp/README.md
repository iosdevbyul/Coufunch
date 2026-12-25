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

1. 근무처 별칭과 급여 기준을 저장합니다. 최저시급은 지원 연도만 사용할 수 있습니다.
2. 근무 추가에서 출퇴근 시각을 입력합니다. 자정을 넘기면 다음 날 퇴근을 선택합니다. 휴게 시간은 출근 후 경과한 분으로 입력합니다. 예를 들어 09시 출근 후 12시부터 13시까지 쉬었다면 180과 240을 넣습니다.
3. 근무 상태, 조퇴로 줄어든 분, 인센티브와 휴일 여부를 확인하고 저장합니다. 최근 근무의 출퇴근과 휴게 시간만 다음 입력에 재사용합니다.
4. 조회 월과 근무처를 선택해 기록을 수정하거나 삭제합니다. 완료 건에는 실제 지급액을 입력할 수 있습니다. 근무처별로 출근 수당을 추가하고, 보험 설정은 월별로 저장합니다. 알림 선호는 저장만 하며 발송하지 않습니다.

[저장 구조와 오류 처리](../docs/miniapp-storage.md)를 확인하세요. 브라우저에서는 가상 데이터만 사용하세요.

## 기기 확인

1. [공식 샌드박스 안내](https://developers-apps-in-toss.toss.im/development/test/sandbox)에 따라 테스트 앱을 설치합니다. 워크스페이스의 개인 계정으로 로그인하고 coufunch를 선택한 뒤 등록된 스마트폰에서 토스 인증을 완료합니다.
2. 브라우저 모의 SDK를 피하려면 개발 서버를 종료하고 miniapp에서 `npm run build` 후 `npm exec vite preview -- --host 127.0.0.1 --port 5173 --strictPort`를 실행합니다. iOS 시뮬레이터는 Mac의 로컬 서버를 사용하고 Android는 USB 연결 후 `adb reverse tcp:5173 tcp:5173`을 실행합니다.
3. 샌드박스에서 `intoss://coufunch`를 열고 테스트 근무처와 기록을 저장합니다. 앱을 완전히 종료한 뒤 다시 열어 같은 기록과 금액이 복원되는지 확인합니다. 시급 변경 후 과거 기록 유지, 기록 수정, 삭제 후 재실행도 확인합니다.
4. 샌드박스의 식별키는 모의 값입니다. 실제 사용자 간 분리와 네이티브 저장소의 유지 여부는 추후 승인된 콘솔 테스트 QR과 토스 앱에서 별도로 검증합니다. 운영 데이터가 있는 기기에서 삭제 테스트를 하지 마세요.

SDK 3.x는 apps-in-toss.config.ts를 사용합니다. 콘솔의 한글 이름 쿠뻔치와 브랜드 아이콘을 확인하고 기본 내비게이션, 뒤로가기, 좁은 화면 줄바꿈과 화면 읽기를 검증하세요. 아이콘 URL은 제공되지 않았습니다. 기기 확인과 [비게임 출시 점검](https://developers-apps-in-toss.toss.im/checklist/app-nongame.md)은 남아 있습니다.

## 구조

src/main.tsx에서 TDS 공급자를 연결하고 src/app/App.tsx에서 첫 화면을 렌더링합니다. 테스트는 tests에 둡니다. src/domain에서 [급여 정책](../docs/payroll/calculation-policy.md)을 구현하며 iOS와 같은 JSON으로 검증합니다.
