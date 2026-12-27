import { useContext } from "react";
import { Confirm } from "./dialog";
import { ServiceInfo } from "./ServiceInfo";
import { Button } from "@toss/tds-mobile";
import type { Book, Site, Entry } from "../data/schema";
import { changeStatus, deleteEntry, payment } from "../data/records";
import { Icon, Wallet } from "./Artwork";
import { DeleteButton, type Save } from "./Editors";
import {
  daysIn,
  dayTotal,
  history,
  hours,
  moveMonth,
  overview,
  status,
  times,
  today,
  won,
  type Report,
} from "./presentation";

export type Tab = "home" | "calendar" | "income" | "settings";
export type Panel =
  | "entry"
  | "site"
  | "addSite"
  | "pattern"
  | "rule"
  | "profile"
  | "preferences"
  | "receipt";
export type Open = (screen: Panel, id?: string) => void;
export type View = {
  book: Book;
  site: Site;
  report: Report;
  day: string;
  setDay: (day: string) => void;
  open: Open;
  save: Save;
  tab: (t: Tab) => void;
};

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="line">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
function Money({ amount }: { amount: number }) {
  return (
    <strong className={"amount" + (amount >= 100000000 ? " compact" : "")}>
      {won(amount)}
    </strong>
  );
}
export function Month({ day, setDay }: Pick<View, "day" | "setDay">) {
  return (
    <div className="month">
      <button aria-label="이전 달" onClick={() => setDay(moveMonth(day, -1))}>
        <Icon name="prev" />
      </button>
      <b aria-live="polite">
        {day.slice(0, 4)}년 {Number(day.slice(5, 7))}월
      </b>
      <button aria-label="다음 달" onClick={() => setDay(moveMonth(day, 1))}>
        <Icon name="next" />
      </button>
      <button className="today" onClick={() => setDay(today())}>
        오늘
      </button>
    </div>
  );
}
function Stats({ report }: { report: Report }) {
  return (
    <div className="stats">
      <div>
        <span>근무일</span>
        <b>{report.summary.days}일</b>
      </div>
      <div>
        <span>유급 근무</span>
        <b>{hours(overview(report).paid)}</b>
      </div>
    </div>
  );
}
function Payments({ report }: { report: Report }) {
  const { received, receivedGross } = overview(report);
  return (
    <>
      <Line
        label="기록한 실수령액"
        value={received === null ? "미입력" : won(received)}
      />
      {receivedGross !== null && (
        <Line label="기록한 세전 지급액" value={won(receivedGross)} />
      )}
    </>
  );
}
const statuses = ["applied", "confirmed", "completed"] as const;
function StatusOptions({ record, save }: { record: Entry; save: Save }) {
  const ask = useContext(Confirm);
  function choose(next: Entry["status"]) {
    if (record.status === next) return;
    const change = changeStatus(record.id, next);
    if (!record.receipt) return save(change);
    ask({
      question: `기록한 지급액 ${won(record.receipt.amount)}을 삭제하고 ${status[next]} 상태로 바꿀까요? 삭제한 지급액은 복구할 수 없어요.`,
      label: "지급액 삭제 후 변경",
      action: () =>
        save((book) => {
          payment(record.id)(book);
          change(book);
        }),
    });
  }
  return (
    <div
      className="status-options"
      role="group"
      aria-label={
        record.start.slice(0, 10) + " " + times(record) + " 근무 상태"
      }
    >
      {statuses.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={record.status === key}
          onClick={() => choose(key)}
        >
          {status[key]}
        </button>
      ))}
    </div>
  );
}
function Rows({
  rows,
  view,
  inlineStatus = false,
}: {
  rows: Report["entries"];
  view: View;
  inlineStatus?: boolean;
}) {
  const { site, open, save } = view;
  return rows.map(({ record: r, pay, gross, difference, net, deadline }) => (
    <article
      key={r.id}
      aria-label={r.start.slice(0, 10) + " " + times(r) + " " + site.name}
    >
      <div className="row">
        <div className="stamp">
          <b>{Number(r.start.slice(8, 10))}</b>
          <small>일</small>
        </div>
        <div className="grow">
          <h3>{times(r)}</h3>
          {r.process && <p className="process">공정 · {r.process}</p>}
          <p>
            {site.name} · {hours(pay.worked)}
          </p>
        </div>
        {!inlineStatus && (
          <span className={"badge " + r.status}>{status[r.status]}</span>
        )}
      </div>
      {inlineStatus && <StatusOptions record={r} save={save} />}
      <div className="row">
        <b>세전 예상 {won(gross)}</b>
      </div>
      <details>
        <summary>급여 상세</summary>
        <p>
          {pay.standard
            ? "2026년 공정별 일급표"
            : r.mode === "fixedDaily"
              ? "일급 " + won(r.fixed!)
              : "시급 " + won(r.rate!)}
          {r.scheduled ? " · 조퇴 " + hours(r.scheduled - r.duration) : ""}
        </p>
        <p>
          기본 {won(pay.base)} · 야간 {won(pay.nightPay)} · 연장{" "}
          {won(pay.extra)} · 휴일 {won(pay.holidayPay)} · 추가{" "}
          {won(r.incentive ?? 0)}
        </p>
        {pay.standard && pay.night > 0 && (
          <p>기본급과 야간수당은 표의 합계와 유급 시간으로 나눈 추정치예요.</p>
        )}
        {r.requestedOvertime !== undefined && (
          <p>요청 연장 {hours(r.requestedOvertime)}</p>
        )}
        {r.dailyTable2026 && !pay.standard && (
          <p>표준 조건과 달라 저장한 급여 기준을 적용했어요.</p>
        )}
        <p>
          일급 지급 예상 ·{" "}
          {deadline
            ? deadline.slice(0, 10) + " 22시까지"
            : "다음 은행 영업일 22시까지"}
        </p>
        {r.status === "completed" && (
          <p>
            보험료 공제 후 예상 · {net === null ? "보험 정보 필요" : won(net)}{" "}
            (출근 수당 별도)
          </p>
        )}
      </details>
      {r.receipt && (
        <p>
          실제 {r.receipt.basis === "net" ? "실수령액" : "세전 지급액"}{" "}
          {won(r.receipt.amount)} · {comparison(difference, r.receipt.included)}
        </p>
      )}
      <div
        className="actions"
        role="group"
        aria-label={r.start.slice(0, 10) + " " + times(r) + " 근무 관리"}
      >
        <button onClick={() => open("entry", r.id)}>수정</button>
        {r.status === "completed" && (
          <button onClick={() => open("receipt", r.id)}>
            지급액 {r.receipt ? "수정" : "입력"}
          </button>
        )}
        <DeleteButton
          label="삭제"
          question="근무와 연결된 휴게·인센티브·입금 기록을 함께 삭제할까요?"
          onDelete={() => save(deleteEntry(r.id))}
        />
      </div>
    </article>
  ));
}
function comparison(difference: number | null, included?: boolean) {
  return difference !== null
    ? "예상 대비 " + won(difference)
    : included
      ? "수당 포함으로 비교 보류"
      : "보험 정보 필요";
}
function Add({ open }: { open: Open }) {
  return (
    <Button display="block" onClick={() => open("entry")}>
      <span className="inline">
        <Icon name="plus" size={18} />
        근무 추가
      </span>
    </Button>
  );
}

export function Home(v: View) {
  const { report: r, open } = v;
  return (
    <>
      <section className="card hero">
        <div className="heroTop">
          <div className="grow">
            <h2>완료한 근무의 세전 예상액</h2>
            <Money amount={r.summary.total} />
          </div>
          <Wallet />
        </div>
        <Stats report={r} />
        <Add open={open} />
      </section>
      <section className="card">
        <div className="row">
          <h2>받을 금액과 입금 기록</h2>
          <button className="text" onClick={() => v.tab("income")}>
            분석 보기
          </button>
        </div>
        {r.coverage.net === null ? (
          <button className="menu" onClick={() => open("profile")}>
            보험료 추정에 필요한 정보 입력
            <Icon name="next" size={18} />
          </button>
        ) : (
          <>
            <Line
              label="이번 달 예상 공제액"
              value={won(r.coverage.deductions!)}
            />
            <Line label="보험료 공제 후 예상" value={won(r.coverage.net)} />
          </>
        )}
        {r.incomplete && (
          <p>보험 정보가 부족한 이전 달의 이월액은 제외했어요.</p>
        )}
        <Payments report={r} />
        <p className="note">예상액에는 소득세가 반영되지 않아요.</p>
      </section>
      <div className="sectionHead">
        <h2>최근 근무</h2>
        <button className="text" onClick={() => v.tab("calendar")}>
          달력 보기
        </button>
      </div>
      {r.entries.length ? (
        <Rows view={v} rows={r.entries.slice(0, 3)} />
      ) : (
        <p className="empty">이달에 저장한 근무가 없어요.</p>
      )}
    </>
  );
}

export function Calendar(v: View) {
  const { day, setDay, report } = v;
  const { days, offset } = daysIn(day.slice(0, 7));
  const byDate = new Map<string, Report["entries"]>();
  for (const e of report.entries) {
    const key = e.record.start.slice(0, 10);
    const list = byDate.get(key) ?? [];
    list.push(e);
    byDate.set(key, list);
  }
  const rows = byDate.get(day) ?? [];
  const total = dayTotal(rows);
  const now = today();
  return (
    <>
      <section className="card calendar" aria-label="근무 달력">
        <div className="grid">
          {[..."일월화수목금토"].map((d) => (
            <span key={d}>{d}</span>
          ))}
          {days.map((date, index) => {
            const items = byDate.get(date) ?? [];
            const counts = { completed: 0, confirmed: 0, applied: 0 };
            for (const item of items) counts[item.record.status]++;
            const marks = (
              ["completed", "confirmed", "applied"] as const
            ).filter((key) => counts[key] > 0);
            const label = [
              date + " 근무 " + items.length + "건",
              ...marks.map((key) => status[key] + " " + counts[key] + "건"),
            ].join(" · ");
            return (
              <button
                key={date}
                aria-label={label}
                data-sunday={(offset + index) % 7 === 0 || undefined}
                aria-pressed={day === date}
                aria-current={now === date ? "date" : undefined}
                style={
                  index === 0 ? { gridColumnStart: offset + 1 } : undefined
                }
                onClick={() => setDay(date)}
              >
                {index + 1}
                <span className="dots">
                  {marks.map((key) => (
                    <i key={key} className={key} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="legend">
          <i />
          완료
          <i className="confirmed" />
          확정
          <i className="applied" />
          지원
        </div>
      </section>
      <section className="card">
        <div className="row">
          <h2>
            {Number(day.slice(5, 7))}월 {Number(day.slice(8))}일
          </h2>
          <b>{rows.length}건</b>
        </div>
        <Line label="완료 근무 세전 예상" value={won(total)} />
        <p className="note">출근일 기준 · 출근 수당 별도</p>
        <Add open={v.open} />
      </section>
      {rows.length ? (
        <Rows view={v} rows={rows} inlineStatus />
      ) : (
        <p className="empty">이 날은 근무 기록이 없어요.</p>
      )}
    </>
  );
}

export function Income(v: View) {
  const { site, book, report: r, day } = v;
  const { summary: s, coverage: c } = r;
  const months = history(book, site.id, day.slice(0, 7));
  const max = Math.max(1, ...months.map((m) => m.total));
  const paid = r.entries.filter((e) => e.record.receipt);
  return (
    <>
      <section className="card">
        <h2>월별 세전 예상액</h2>
        <Money amount={s.total} />
        <div
          className="bars"
          role="group"
          aria-label="최근 6개월 세전 예상액 비교"
        >
          {months.map(({ month, total }) => (
            <button
              key={month}
              aria-pressed={month === day.slice(0, 7)}
              aria-label={month + " 세전 예상 " + won(total)}
              onClick={() => v.setDay(month + "-01")}
            >
              <span className="column">
                {total > 0 && (
                  <i style={{ height: (total / max) * 100 + "%" }} />
                )}
              </span>
              {+month.slice(5)}월
            </button>
          ))}
        </div>
        <p className="note">막대를 눌러 해당 월을 확인하세요.</p>
        <Stats report={r} />
        <Line label="하루 평균" value={won(s.average)} />
      </section>
      <section className="card">
        <h2>급여 구성</h2>
        <Line label="기본급" value={won(s.base)} />
        <Line label="야간 가산" value={won(s.nightPay)} />
        <Line label="연장 가산" value={won(s.extra)} />
        <Line label="휴일 가산" value={won(s.holidayPay)} />
        <Line label="추가 인센티브" value={won(s.manualPay)} />
        <Line label="출근 수당" value={won(s.bonus)} />
        {r.allowances.map((a) => (
          <div className="detail" key={a.start + a.rule.id}>
            <b>
              {site.rules.find((rule) => rule.id === a.rule.id)?.name} ·{" "}
              {won(a.rule.amount)}
            </b>
            <p>
              {a.earned} 귀속{" "}
              {a.due ? " · " + a.due.slice(0, 10) + " 지급 예상" : ""}
            </p>
          </div>
        ))}
        <p className="note">
          주휴·특근 전용 규칙은 일~토 중 조퇴를 뺀 완료일 수가 각각 5일, 6일이
          될 때 반영해요. 직접 설정한 주간 수당은 주 마지막 날에 반영해요.
        </p>
        <p className="note">
          연차수당은 자동 계산하지 않아요. 첫 근무일 기준 1년 미만이고 매주
          소정근로일을 채워 월 만근한 경우 다음 달 정산 내역에서 1일분 수당을
          확인해 주세요.
        </p>
        <Line label="확정 근무 (별도)" value={won(s.forecast.confirmed)} />
        <Line label="지원 근무 (별도)" value={won(s.forecast.applied)} />
      </section>
      <section className="card">
        <div className="row">
          <h2>예상 보험료</h2>
          <button className="text" onClick={() => v.open("profile")}>
            보험 설정
          </button>
        </div>
        {Object.entries({
          국민연금: c.pension,
          건강보험: c.health,
          장기요양: c.care,
          고용보험: c.employment,
          "이전 미공제액": c.broughtForward || undefined,
          "이번 달 예상 공제액": c.deductions,
          "이월 예상액": c.remaining,
          "공제 후 예상액": c.net,
        }).map(
          ([label, n]) =>
            n !== undefined && (
              <Line
                key={label}
                label={label}
                value={n === null ? "정보 필요" : won(n)}
              />
            ),
        )}
        {r.incomplete && (
          <p>보험 정보가 부족한 이전 달의 이월액은 제외했어요.</p>
        )}
        {s.days > 0 && (
          <p>
            완료 {s.days}일 · 월 8일 이상 + 전월 또는 이달 1일 근무 ·{" "}
            {
              {
                enrolled: "충족 예상",
                notEnrolled: "미충족 예상",
                unknown: "판단 보류",
              }[r.screening]
            }
          </p>
        )}
        <p className="note">
          고용보험은 첫날부터, 연금·건강·장기요양은 8일째부터 공제를 추정해요.
          하루 총 6만 원 한도로 남은 금액은 다음 소득에서 빼요. 가입 여부와
          기준액을 확인해 주세요.
        </p>
        <p className="note">
          2026년 보험료 추정 기준이에요. 소득세가 빠져 있어 실제 지급액과 다를
          수 있어요.
        </p>
      </section>
      <section className="card">
        <h2>실제 지급액 비교</h2>
        <Payments report={r} />
        {paid.map(({ record: e, difference }) => (
          <div className="detail" key={e.id}>
            <b>
              {e.start.slice(5, 10)} ·{" "}
              {e.receipt?.basis === "net" ? "실수령" : "세전"}{" "}
              {won(e.receipt!.amount)}
            </b>
            <p>{comparison(difference, e.receipt?.included)}</p>
          </div>
        ))}
        <p className="note">
          실수령액은 근무별 보험료 공제 후 예상액과 비교해요. 세전 지급액은 세전
          예상액과 비교해요. 출근 수당을 포함한 입금은 비교를 보류해요.
        </p>
      </section>
    </>
  );
}

export function Settings({
  view: v,
  reset,
}: {
  view: View;
  reset: () => void;
}) {
  const { site: s, open, book } = v;
  function menu(label: string, action: () => void, sub?: string, key = label) {
    return (
      <button key={key} className="menu" onClick={action}>
        <span>
          {label}
          {sub && <small>{sub}</small>}
        </span>
        <Icon name="next" size={18} />
      </button>
    );
  }
  return (
    <>
      <section className="card">
        <h2>근무처와 급여</h2>
        {menu(
          "근무처 설정",
          () => open("site"),
          s.mode === "minimumHourly"
            ? "근무 연도별 최저시급"
            : (s.mode === "fixedDaily" ? "일급 " : "시급 ") + won(s.wage!),
        )}
        {menu("근무처 추가", () => open("addSite"))}
      </section>
      <section className="card">
        <h2>근무 유형</h2>
        {s.patterns?.map((t) =>
          menu(
            t.name,
            () => open("pattern", t.id),
            times(t) + " · 휴게 " + t.breaks.length + "회",
            t.id,
          ),
        )}
        {menu("근무 유형 추가", () => open("pattern"))}
      </section>
      <section className="card">
        <h2>출근 수당과 주휴수당</h2>
        {s.rules.map((r) =>
          menu(
            r.name,
            () => open("rule", r.id),
            { weekly: "매주", monthly: "매월", daily: "매일" }[r.period] +
              " " +
              r.required +
              "일 · " +
              won(r.amount) +
              (r.enabled ? "" : " · 중지"),
            r.id,
          ),
        )}
        {menu("수당 추가", () => open("rule"))}
        <p className="note">
          주휴수당(주 5일)과 특근수당(주 6일)은 수당 추가에서 각각 지급액을
          설정해야 반영돼요.
        </p>
      </section>
      <section className="card">
        <h2>개인 설정</h2>
        {menu("월별 보험 설정", () => open("profile"), v.day.slice(0, 7))}
        {menu(
          "알림 선호",
          () => open("preferences"),
          "선호만 저장하며 알림을 발송하지 않아요.",
        )}
      </section>
      <section className="card">
        <h2>데이터 관리</h2>
        <p>
          근무처 {book.sites.length}곳 · 근무 {book.records.length}건
        </p>
        <p>
          이 기기에만 저장해요. 토스 앱을 삭제하면 기록이 사라져요. 다른 기기로
          옮기거나 복원하는 기능은 아직 없어요.
        </p>
        <DeleteButton
          label="전체 데이터 삭제"
          question="모든 근무처와 기록, 지급액, 설정을 삭제할까요? 삭제한 데이터는 복구할 수 없어요."
          onDelete={reset}
        />
      </section>
      <ServiceInfo />
    </>
  );
}
