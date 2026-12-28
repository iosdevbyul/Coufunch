import type { calculateShift } from "../domain/shift";
import { won } from "./presentation";

export function PayBreakdown({
  pay,
  incentive,
  showTotal = false,
}: {
  pay: ReturnType<typeof calculateShift> | number;
  incentive: number;
  showTotal?: boolean;
}) {
  const daily = typeof pay === "number";
  return (
    <dl className="pay-breakdown">
      <div>
        <dt>{daily ? "일급" : "기본급"}</dt>
        <dd>{won(daily ? pay : pay.base)}</dd>
      </div>
      {!daily && (
        <>
          <div>
            <dt>야간수당</dt>
            <dd>{won(pay.nightPay)}</dd>
          </div>
          <div>
            <dt>연장수당</dt>
            <dd>{won(pay.extra)}</dd>
          </div>
          <div>
            <dt>휴일수당</dt>
            <dd>{won(pay.holidayPay)}</dd>
          </div>
        </>
      )}
      <div>
        <dt>인센티브</dt>
        <dd>{won(incentive)}</dd>
      </div>
      {showTotal && (
        <div className="gross">
          <dt>세전 예상 급여</dt>
          <dd>{won((daily ? pay : pay.total) + incentive)}</dd>
        </div>
      )}
    </dl>
  );
}
