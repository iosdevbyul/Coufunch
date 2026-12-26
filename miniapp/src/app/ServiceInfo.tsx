import { version } from "../../package.json";

import release from "../../release.json";

// Only owner-approved public text belongs here. Review drafts stay outside src.
type Notices = { privacy?: string; terms?: string; support?: string };
const approved: Notices = { support: release.supportEmail };

export function ServiceInfo({ notices = approved }: { notices?: Notices }) {
  return (
    <section className="card service">
      <h2>서비스 정보</h2>
      <p>
        {release.koreanName} · {release.englishName} {version}
      </p>
      <p>
        {release.subtitle} · 만든이 {release.publicCreator}
      </p>
      <details>
        <summary>개인정보 처리 안내</summary>
        <p>
          토스에서 받은 익명 식별값으로 사용자별 저장 공간을 구분해요. 근무처,
          근무·급여 기록, 보험 설정과 알림 선호를 이 기기의 토스 앱에 저장해요.
          근무처 이름에는 별칭을 써 주세요.
        </p>
        <p>
          설정의 전체 데이터 삭제로 이 기기의 내 기록과 설정을 지울 수 있어요.
          삭제 후에도 식별값이 포함된 저장 키와 빈 장부의 버전 정보는 남아요.
          토스 앱을 삭제하면 기기에 저장한 기록이 사라져요. 기기 간 동기화나
          복구는 지원하지 않아요.
        </p>
        {import.meta.env.MODE === "ad-test" && (
          <p>
            비공개 테스트 버전에서는 토스의 시험용 배너를 요청해요. 광고 도구가
            기기나 네트워크 정보를 처리할 수 있어요.
          </p>
        )}
      </details>
      <details>
        <summary>서비스 이용 안내</summary>
        <p>
          물류센터와 일용직 근로자를 위한 무료 독립 서비스예요. 근무처와
          제휴하거나 근무처 계정에 연결하지 않아요. 입력한 내용을 바탕으로
          계산한 예상 급여와 보험료는 실제 금액과 다를 수 있어요. 소득세는
          계산하지 않아요. 정확한 금액은 급여명세서를 확인해 주세요.
        </p>
      </details>
      <details>
        <summary>고객 지원</summary>
        {notices.support && (
          <>
            <p>서비스·개인정보 문의</p>
            <p className="notice">{notices.support}</p>
            <p>
              문의할 때 비밀번호, 사용자 식별값, 급여 내역은 보내지 마세요.
              기록은 자동으로 전송되지 않아요.
            </p>
          </>
        )}
        <p>
          기록이 보이지 않으면 사용한 기기와 토스 계정, 선택한 근무처와 날짜를
          확인해 주세요.
        </p>
        <p>
          저장 오류가 나면 중복 입력하기 전에 다시 불러와 저장 여부를 확인해
          주세요. 사용자 확인에 실패하면 미니앱을 닫고 다시 열어 주세요. 토스
          앱을 삭제하면 기록이 사라져요.
        </p>
      </details>
      {notices.privacy && (
        <details>
          <summary>개인정보 처리방침</summary>
          <p className="notice">{notices.privacy}</p>
        </details>
      )}
      {notices.terms && (
        <details>
          <summary>서비스 이용약관</summary>
          <p className="notice">{notices.terms}</p>
        </details>
      )}
    </section>
  );
}
