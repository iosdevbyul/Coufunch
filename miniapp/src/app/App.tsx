import { Button, Top } from "@toss/tds-mobile";
import { useEffect, useState } from "react";
import type { Repository } from "../data/repository";
import { DataError, type Book } from "../data/schema";
import { monthly, deleteEntry } from "../data/records";
import { PayError } from "../domain/shift";
import {
  WorkplaceForm,
  DeleteButton,
  EntryForm,
  ProfileForm,
  ReceiptForm,
  RuleForm,
  PreferencesForm,
  type Save,
} from "./Editors";

function won(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}
function today() {
  return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
}
function message(error: unknown) {
  if (error instanceof DataError) return error.message;
  if (error instanceof PayError)
    return error.message === "invalidBreak"
      ? "휴게 시작과 종료를 근무 시간 안에 입력해 주세요."
      : "근무일과 출퇴근 시간을 확인해 주세요.";
  return "저장소에 접근하지 못했어요. 다시 불러와 저장 여부를 확인해 주세요.";
}
type Panel =
  | "home"
  | "addSite"
  | "site"
  | "entry"
  | "rule"
  | "profile"
  | "receipt"
  | "preferences";
const status = { completed: "완료", confirmed: "확정", applied: "지원" };
export default function App({ repo }: { repo: Repository }) {
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [masked, setMasked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [panel, setPanel] = useState<Panel>("home");
  const [edit, setEdit] = useState<string>();
  useEffect(() => {
    let active = true;
    setBook(undefined);
    setError("");
    repo.load().then(
      (b) => {
        if (!active) return;
        setBook(b);
        const latest = b.records[b.records.length - 1];
        if (latest) {
          setSelected(latest.workplace);
          setMonth(latest.start.slice(0, 7));
        }
      },
      (e) => {
        if (active) setError(message(e));
      },
    );
    return () => {
      active = false;
    };
  }, [repo, reload]);
  // Keep drafts mounted, but recheck the storage owner before showing pay on resume.
  useEffect(() => {
    let generation = 0;
    function refresh() {
      const check = ++generation;
      setMasked(true);
      if (document.hidden) return;
      repo.load().then(
        () => {
          if (check === generation) setMasked(false);
        },
        (e) => {
          if (check !== generation) return;
          setBook(undefined);
          setError(message(e));
          setMasked(false);
        },
      );
    }
    document.addEventListener("visibilitychange", refresh);
    return () => {
      generation++;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [repo]);
  const site = book?.sites.find((s) => s.id === selected) ?? book?.sites[0];
  const entry = book?.records.find((r) => r.id === edit);
  function open(next: Panel, id?: string) {
    setPanel(next);
    setEdit(id);
    setError("");
    document.documentElement.scrollTop = 0;
  }
  const save: Save = async (change, target, selectLast) => {
    if (!book || busy) return;
    setBusy(true);
    try {
      const result = await repo.save(book, change);
      setBook(result);
      if (selectLast) setSelected(result.sites[result.sites.length - 1].id);
      if (target) setMonth(target);
      open("home");
    } catch (e) {
      setError(message(e));
      document.documentElement.scrollTop = 0;
    } finally {
      setBusy(false);
    }
  };
  const report = book && site ? monthly(book, site.id, month) : undefined;
  return (
    <main>
      <Top
        title={<Top.TitleParagraph size={22}>쿠뻔치</Top.TitleParagraph>}
        subtitleBottom={
          <Top.SubtitleParagraph size={17}>
            물류센터·일용직 근로자를 위한 근무 기록 및 급여 관리
          </Top.SubtitleParagraph>
        }
      />
      <div className="content">
        {error && (
          <div role="alert">
            {error}
            <button
              disabled={busy}
              onClick={() => {
                open("home");
                setReload((n) => n + 1);
              }}
            >
              다시 불러오기
            </button>
          </div>
        )}
        {!book && !error && <p role="status">기록을 불러오고 있어요.</p>}
        {book && (
          <fieldset hidden={masked} disabled={busy || masked}>
            {panel !== "home" && (
              <button className="link" onClick={() => open("home")}>
                ‹ 취소하고 돌아가기
              </button>
            )}
            {(!site || panel === "site" || panel === "addSite") && (
              <WorkplaceForm
                site={panel === "site" ? site : undefined}
                save={save}
              />
            )}
            {panel === "preferences" && (
              <PreferencesForm book={book} save={save} />
            )}
            {site && report && (
              <>
                {panel === "entry" && (
                  <EntryForm
                    site={site}
                    entry={entry}
                    recent={book.records[book.records.length - 1]}
                    day={
                      month === today().slice(0, 7) ? today() : month + "-01"
                    }
                    save={save}
                  />
                )}
                {panel === "receipt" && entry && (
                  <ReceiptForm entry={entry} save={save} />
                )}
                {panel === "rule" && (
                  <RuleForm
                    site={site}
                    rule={site.rules.find((r) => r.id === edit)}
                    save={save}
                  />
                )}
                {panel === "profile" && (
                  <ProfileForm
                    site={site}
                    profile={report.profile}
                    month={month}
                    save={save}
                  />
                )}
                {panel === "home" && (
                  <>
                    <div className="pair">
                      <label>
                        근무처
                        <select
                          value={site.id}
                          onChange={(e) => setSelected(e.target.value)}
                        >
                          {book.sites.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        조회 월
                        <input
                          type="month"
                          value={month}
                          onChange={(e) => {
                            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))
                              setMonth(e.target.value);
                          }}
                        />
                      </label>
                    </div>
                    <section className="summary">
                      <h2>완료한 근무 {report.summary.days}일 · 세전 예상</h2>
                      <strong>{won(report.summary.total)}</strong>
                      <p>
                        출근 수당 {won(report.summary.bonus)} · 추가 인센티브{" "}
                        {won(report.summary.manualPay)} 포함
                      </p>
                      {report.allowances.map((a) => (
                        <p key={a.start + a.rule.id}>
                          {
                            site.rules.find((rule) => rule.id === a.rule.id)
                              ?.name
                          }{" "}
                          · {a.earned} 귀속 · {won(a.rule.amount)}
                          {a.due && " · " + a.due.slice(0, 10) + " 지급 예상"}
                        </p>
                      ))}
                      <p>
                        확정 근무 {won(report.summary.forecast.confirmed)} ·
                        지원 근무 {won(report.summary.forecast.applied)} 별도
                      </p>
                      {report.coverage.net === null ? (
                        <p>
                          보험 가입 여부와 기준액을 설정하면 공제 후 예상액을 볼
                          수 있어요.
                        </p>
                      ) : (
                        <p>
                          예상 보험료 {won(report.coverage.deductions!)} · 공제
                          후 {won(report.coverage.net)}
                        </p>
                      )}
                      {report.profile && (
                        <p>
                          건강보험 가입 요건 참고 ·{" "}
                          {
                            {
                              enrolled: "충족 예상",
                              notEnrolled: "미충족 예상",
                              unknown: "판단 보류",
                            }[report.screening]
                          }
                        </p>
                      )}
                      <p>2026년 보험료 추정 기준 · 소득세 미반영</p>
                      <button onClick={() => open("profile")}>
                        월별 보험 설정
                      </button>
                    </section>
                    <Button display="block" onClick={() => open("entry")}>
                      근무 추가
                    </Button>
                    <h2>근무 기록</h2>
                    {!report.entries.length && (
                      <p>이 달에 저장한 근무가 없어요.</p>
                    )}
                    {report.entries.map(
                      ({ record: r, pay, gross, difference }) => (
                        <article key={r.id}>
                          <h3>
                            {r.start.replace("T", " ")} · {status[r.status]}
                          </h3>
                          <strong>세전 예상 {won(gross)}</strong>
                          <p>
                            유급 {pay.worked}분 ·{" "}
                            {r.mode === "fixedDaily"
                              ? "일급 " + won(r.fixed!)
                              : "시급 " + won(r.rate!)}
                          </p>
                          <p>
                            기본 {won(pay.base)} · 야간 {won(pay.nightPay)} ·
                            연장 {won(pay.extra)} · 휴일 {won(pay.holidayPay)} ·
                            추가 {won(r.incentive ?? 0)}
                          </p>
                          {r.receipt && difference !== null && (
                            <p>
                              실제{" "}
                              {r.receipt.basis === "net"
                                ? "실수령액"
                                : "세전 급여"}{" "}
                              {won(r.receipt.amount)} ·{" "}
                              {r.receipt.basis === "net"
                                ? "간편 보험 공제 추정액"
                                : "세전 예상액"}{" "}
                              대비 {won(difference)} (출근 수당 제외 기준
                              {r.receipt.included
                                ? ", 실제 입금에 수당 포함"
                                : ""}
                              )
                            </p>
                          )}
                          <div className="actions">
                            <button onClick={() => open("entry", r.id)}>
                              수정
                            </button>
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
                      ),
                    )}
                    <h2>출근 수당</h2>
                    {site.rules.map((r) => (
                      <button key={r.id} onClick={() => open("rule", r.id)}>
                        {r.name} · {won(r.amount)} {r.enabled ? "" : "(중지)"}{" "}
                        수정
                      </button>
                    ))}
                    <button onClick={() => open("rule")}>수당 추가</button>
                    <h2>설정</h2>
                    <div className="actions">
                      <button onClick={() => open("site")}>근무처 설정</button>
                      <button onClick={() => open("addSite")}>
                        근무처 추가
                      </button>
                      <button onClick={() => open("preferences")}>
                        알림 선호
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
            {busy && <p role="status">저장 중이에요.</p>}
          </fieldset>
        )}
        <footer>
          쿠뻔치는 근무처와 제휴하지 않은 독립 서비스예요. 기록은 이 기기에만
          저장되며 토스 앱을 삭제하면 사라져요.
        </footer>
      </div>
    </main>
  );
}
