import { version } from "../../package.json";

// Only owner-approved public text belongs here. Review drafts stay outside src.
type Notices = { privacy?: string; terms?: string; support?: string };
const approved: Notices = {};

export function ServiceInfo({ notices = approved }: { notices?: Notices }) {
  return (
    <section className="card service">
      <h2>서비스 정보</h2>
      <p>쿠뻔치 · Coufunch {version}</p>
      <details>
        <summary>개인정보 처리 안내</summary>
        <p>
          토스에서 받은 익명 식별값으로 사용자별 저장 공간을 구분해요. 근무처,
          근무·급여 기록, 보험 설정과 알림 선호를 이 기기의 토스 앱에 저장해요.
          근무처 이름에는 별칭을 써 주세요.
        </p>
        <p>
          설정의 전체 데이터 삭제로 이 기기의 내 기록과 설정을 지울 수 있어요.
          토스 앱을 삭제해도 사라져요. 기기 간 동기화나 복구는 지원하지 않아요.
        </p>
      </details>
      <details>
        <summary>서비스 이용 안내</summary>
        <p>
          물류센터와 일용직 근로자를 위한 무료 독립 서비스예요. 근무처와
          연결하지 않아요. 입력한 내용을 바탕으로 계산한 예상 급여와 보험료는
          실제 금액과 다를 수 있어요. 소득세는 계산하지 않아요. 정확한 금액은
          급여명세서를 확인해 주세요.
        </p>
      </details>
      <details>
        <summary>고객 지원</summary>
        {notices.support && <p className="notice">{notices.support}</p>}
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
