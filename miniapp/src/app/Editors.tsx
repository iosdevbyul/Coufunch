import { useContext, useState, type ReactNode } from "react";
import { Button } from "@toss/tds-mobile";
import type { Change } from "../data/repository";
import type { Site, Entry, Profile, Book } from "../data/schema";
import {
  saveSite,
  deleteSite,
  saveEntry,
  saveRule,
  deleteRule,
  payment,
  setProfile,
  preferences,
} from "../data/records";
import { Confirm } from "./dialog";
import { TimeFields } from "./TimeFields";
import { schedule, readTimes } from "./schedule";
import { savePattern, deletePattern, wageSnapshot } from "../data/records";
import { DataError, type Pattern } from "../data/schema";
import { publicHoliday } from "../domain/paydays";
import { calculateShift } from "../domain/shift";
import { won, hours } from "./presentation";
import { Wallet } from "./Artwork";

export type Save = (
  change: Change,
  date?: string,
  selectLast?: boolean,
  workplace?: string,
) => void;
type Fields = { save: Save };
export function DeleteButton({
  label,
  question,
  onDelete,
}: {
  label: string;
  question: string;
  onDelete: () => void;
}) {
  const ask = useContext(Confirm);
  return (
    <button
      type="button"
      className="danger"
      onClick={() => ask({ question, label: "삭제 확인", action: onDelete })}
    >
      {label}
    </button>
  );
}

function Form({
  title,
  children,
  submit,
  remove,
  question,
}: {
  title: string;
  children: ReactNode;
  submit: (f: FormData) => void;
  remove?: () => void;
  question?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      {title && <h1>{title}</h1>}
      {children}
      <Button type="submit" display="block">
        저장하기
      </Button>
      {remove && (
        <DeleteButton
          label="삭제하기"
          question={question ?? "이 설정을 삭제할까요?"}
          onDelete={remove}
        />
      )}
    </form>
  );
}
function value(f: FormData, name: string) {
  return String(f.get(name) ?? "").trim();
}
function optional(f: FormData, name: string) {
  return value(f, name) === "" ? undefined : Number(value(f, name));
}
function NumberField({
  label,
  name,
  initial,
  required = false,
  min = 0,
}: {
  label: string;
  name: string;
  initial?: number;
  required?: boolean;
  min?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        name={name}
        min={min}
        required={required}
        defaultValue={initial}
        inputMode="numeric"
      />
    </label>
  );
}
function Check({
  name,
  label,
  checked,
}: {
  name: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  );
}
export function WorkplaceForm({ site, save }: Fields & { site?: Site }) {
  const [useShift, setUseShift] = useState(false);
  const [bonus, setBonus] = useState(false);
  const [times, setTimes] = useState(schedule());
  const [mode, setMode] = useState<Site["mode"]>(site?.mode ?? "customHourly");
  return (
    <Form
      title={site ? "근무처 설정" : ""}
      submit={(f) =>
        save(
          (b) => {
            saveSite(
              {
                name: value(f, "name"),
                mode,
                wage: optional(f, "wage"),
                weekStart: Number(f.get("weekStart")),
                dailyTable2026: f.has("dailyTable2026"),
                nightEnabled: f.has("night"),
                overtimeEnabled: f.has("overtime"),
              },
              site?.id,
            )(b);
            const id = b.sites[b.sites.length - 1].id;
            if (useShift)
              savePattern(id, {
                name: value(f, "pattern"),
                ...readTimes(times),
              })(b);
            if (bonus)
              saveRule(id, {
                name: value(f, "rule"),
                required: Number(f.get("required")),
                period: value(f, "period") as "monthly" | "weekly",
                amount: Number(f.get("amount")),
                stack: true,
                enabled: true,
              })(b);
          },
          undefined,
          !site,
        )
      }
      question="근무처와 관련 수당 규칙, 보험 설정을 삭제할까요?"
      remove={site ? () => save(deleteSite(site.id)) : undefined}
    >
      {!site && (
        <header className="intro">
          <Wallet />
          <span className="eyebrow">쿠뻔치</span>
          <h1>
            어디에서
            <br />
            일하고 있나요?
          </h1>
          <p>
            근무처와 급여 기준을 알려 주세요.
            <br />
            출퇴근 시간으로 예상 급여를 계산해 드려요.
          </p>
        </header>
      )}
      <label>
        근무처 이름
        <input
          required
          maxLength={60}
          name="name"
          defaultValue={site?.name}
          placeholder="근무처 별칭"
        />
      </label>
      <label>
        급여 기준
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as Site["mode"])}
        >
          <option value="customHourly">직접 입력한 시급</option>
          <option value="minimumHourly">근무 연도별 최저시급</option>
          <option value="fixedDaily">고정 일급</option>
        </select>
      </label>
      {mode !== "minimumHourly" && (
        <NumberField
          key={mode}
          name="wage"
          label={mode === "fixedDaily" ? "일급 (원)" : "시급 (원)"}
          initial={site?.mode === mode ? site.wage : undefined}
          required
          min={mode === "fixedDaily" ? 0 : 1}
        />
      )}
      <label>
        한 주의 시작
        <select name="weekStart" defaultValue={site?.weekStart ?? 1}>
          {[..."일월화수목금토"].map((d, i) => (
            <option key={d} value={i + 1}>
              {d}요일
            </option>
          ))}
        </select>
      </label>
      {mode !== "fixedDaily" && (
        <>
          <Check
            name="dailyTable2026"
            label="2026년 출고·허브 일급표 우선 적용"
            checked={site?.dailyTable2026}
          />
          <p className="note">
            표준 시간과 공정이 맞을 때만 적용해요. 다른 근무는 입력한 시급으로
            계산해요.
          </p>
          <Check
            label="야간 가산"
            name="night"
            checked={site?.nightEnabled ?? true}
          />
          <Check
            label="연장 가산"
            name="overtime"
            checked={site?.overtimeEnabled ?? true}
          />
        </>
      )}
      {!site && (
        <>
          <label className="check option">
            <input
              type="checkbox"
              checked={useShift}
              onChange={(e) => setUseShift(e.target.checked)}
            />
            자주 쓰는 근무 시간 설정
          </label>
          {useShift && (
            <section>
              <label>
                근무 유형 이름
                <input name="pattern" maxLength={40} required />
              </label>
              <TimeFields data={times} set={setTimes} />
            </section>
          )}
          <label className="check option">
            <input
              type="checkbox"
              checked={bonus}
              onChange={(e) => setBonus(e.target.checked)}
            />
            출근 수당 설정
          </label>
          {bonus && (
            <section>
              <label>
                수당 이름
                <input required name="rule" />
              </label>
              <label>
                기간
                <select name="period">
                  <option value="weekly">매주</option>
                  <option value="monthly">매월</option>
                </select>
              </label>
              <NumberField
                name="required"
                required
                min={1}
                label="필요 출근일 수"
              />
              <NumberField name="amount" required label="수당 (원)" />
            </section>
          )}
          <p className="hint">
            나중에 설정에서 바꿀 수 있어요. 쿠뻔치는 근무처와 제휴하지 않은 독립
            서비스예요.
          </p>
        </>
      )}
      {site && (
        <p>
          급여 기준과 가산 설정은 새 근무부터 적용돼요. 주 시작일과 출근 수당
          규칙은 과거 수당에도 적용돼요.
        </p>
      )}
    </Form>
  );
}

export function PatternForm({
  site,
  item,
  save,
}: Fields & { site: Site; item?: Pattern }) {
  const [data, set] = useState(schedule(item));
  return (
    <Form
      title={item ? "근무 유형 수정" : "근무 유형 추가"}
      submit={(f) =>
        save((b) =>
          savePattern(
            site.id,
            { name: value(f, "pattern"), ...readTimes(data) },
            item?.id,
          )(b),
        )
      }
      remove={item ? () => save(deletePattern(site.id, item.id)) : undefined}
      question="근무 유형을 삭제할까요? 저장된 근무 기록은 유지돼요."
    >
      <label>
        근무 유형 이름
        <input
          name="pattern"
          required
          maxLength={40}
          defaultValue={item?.name}
        />
      </label>
      <TimeFields data={data} set={set} />
      <p>기록을 추가할 때 출퇴근과 휴게 시간만 불러와요.</p>
    </Form>
  );
}

const processes = ["출고", "입고", "허브"];

export function EntryForm({
  book,
  site,
  entry,
  day,
  save,
}: Fields & { book: Book; site: Site; entry?: Entry; day: string }) {
  const [id, choose] = useState(site.id);
  const [process, setProcess] = useState(
    entry?.process && !processes.includes(entry.process)
      ? "custom"
      : (entry?.process ?? ""),
  );
  const [custom, setCustom] = useState(
    process === "custom" ? (entry?.process ?? "") : "",
  );
  const workplace = book.sites.find((s) => s.id === id)!;
  const records = book.records.filter((r) => r.workplace === id);
  const recent = records[records.length - 1];
  const initial = entry ?? recent ?? site.patterns?.[0];
  const [choice, setChoice] = useState(
    entry ? "original" : recent ? "recent" : (initial?.id ?? "manual"),
  );
  const [data, set] = useState(schedule(initial));
  const [date, setDate] = useState(entry?.start.slice(0, 10) ?? day);
  const [status, setStatus] = useState<Entry["status"]>(
    entry?.status ?? "completed",
  );
  const [early, setEarly] = useState(
    entry?.scheduled ? String(entry.scheduled - entry.duration) : "",
  );
  const [holiday, setHoliday] = useState(entry?.holiday ?? publicHoliday(day));
  const [table, setTable] = useState(
    entry ? !!entry.dailyTable2026 : !!site.dailyTable2026,
  );
  const [requested, setRequested] = useState(
    entry?.requestedOvertime?.toString() ?? "",
  );
  const hourly = (entry ?? workplace).mode !== "fixedDaily";
  const supportsOvertime = hourly && (entry ?? workplace).overtimeEnabled;
  const [bonus, setBonus] = useState(entry?.incentive?.toString() ?? "");
  function read() {
    const { duration, breaks } = readTimes(data);
    const start = date + "T" + data.from;
    const timing = {
      process: (process === "custom" ? custom.trim() : process) || undefined,
      dailyTable2026: hourly && table && date.startsWith("2026-"),
      requestedOvertime:
        supportsOvertime && requested !== "" ? Number(requested) : undefined,
      start,
      duration,
      breaks,
      status,
      scheduled: +early ? duration + Number(early) : undefined,
      holiday,
      incentive: bonus ? Number(bonus) : undefined,
    };
    if (
      timing.requestedOvertime !== undefined &&
      (+requested > duration - breaks.reduce((n, [a, b]) => n + b - a, 0) ||
        (+requested > 0 && +early > 0))
    )
      throw new DataError(
        "연장 시간은 유급 근무 이내로 입력하고 조퇴와 중복하지 마세요.",
      );
    if (!date || +bonus < 0 || +early < 0)
      throw new DataError("입력값을 확인해 주세요.");
    const pay = calculateShift({
      ...(entry ?? wageSnapshot(workplace, start)),
      ...timing,
    });
    return { timing, pay };
  }
  let preview;
  try {
    preview = read().pay;
  } catch {
    /* Incomplete fields are validated on submit. */
  }
  return (
    <Form
      title={entry ? "근무 수정" : "근무 추가"}
      submit={(f) =>
        save(
          (b) => {
            const { timing } = read();
            if (process === "custom" && !timing.process)
              throw new DataError("공정 이름을 입력해 주세요.");
            saveEntry(id, timing, entry?.id)(b);
            const receipt = optional(f, "paid");
            if (receipt !== undefined)
              payment(entry?.id ?? b.records[b.records.length - 1].id, {
                basis: "net",
                amount: receipt,
              })(b);
          },
          date,
          false,
          id,
        )
      }
    >
      <label>
        근무처
        <select
          disabled={!!entry}
          value={id}
          onChange={(e) => {
            const next = e.target.value;
            choose(next);
            setTable(!!book.sites.find((s) => s.id === next)?.dailyTable2026);
            setRequested("");
            setProcess("");
            setCustom("");
            const rows = book.records.filter((r) => r.workplace === next);
            const last = rows[rows.length - 1];
            const pattern = book.sites.find((s) => s.id === next)
              ?.patterns?.[0];
            setChoice(last ? "recent" : (pattern?.id ?? "manual"));
            set(schedule(last ?? pattern));
          }}
        >
          {book.sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        공정
        <select
          name="process"
          value={process}
          onChange={(e) => setProcess(e.target.value)}
        >
          <option value="">선택 안 함</option>
          {processes.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value="custom">직접 입력</option>
        </select>
      </label>
      {process === "custom" && (
        <label>
          공정 이름
          <input
            name="customProcess"
            required
            maxLength={40}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </label>
      )}
      {entry && <p>저장 당시 급여 기준을 유지해요.</p>}
      <label>
        근무일
        <input
          type="date"
          name="day"
          min="0001-01-01"
          max="9999-12-31"
          required
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setHoliday(publicHoliday(e.target.value));
          }}
        />
      </label>
      <label>
        근무 상태
        <select
          name="status"
          disabled={!!entry?.receipt}
          value={status}
          onChange={(e) => setStatus(e.target.value as Entry["status"])}
        >
          <option value="completed">완료</option>
          <option value="confirmed">확정</option>
          <option value="applied">지원</option>
        </select>
      </label>
      <label>
        근무 유형
        <select
          value={choice}
          onChange={(e) => {
            const v = e.target.value;
            setChoice(v);
            set(
              schedule(
                v === "original"
                  ? entry
                  : v === "recent"
                    ? recent
                    : workplace.patterns?.find((p) => p.id === v),
              ),
            );
          }}
        >
          {entry && <option value="original">저장한 시간</option>}
          {recent && <option value="recent">최근 근무</option>}
          {workplace.patterns?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
          <option value="manual">직접 입력</option>
        </select>
      </label>
      <TimeFields
        data={data}
        set={(next) => {
          set(next);
          setChoice("manual");
        }}
      />
      {hourly && date.startsWith("2026-") && (
        <>
          <label className="check">
            <input
              type="checkbox"
              name="dailyTable2026"
              checked={table}
              onChange={(e) => setTable(e.target.checked)}
            />
            2026년 출고·허브 일급표 적용
          </label>
          {table && (
            <p className="note">
              주간 08:00~17:00, 오후 17:30~02:30은 22시 전 휴게 1시간, 심야
              21:00~06:00은 야간 휴게 1시간을 기준으로 해요. 주간 숏타임
              08:00~11:30은 휴게 없이, 심야 숏타임 21:00~02:30은 야간 휴게
              30분으로 계산해요.
            </p>
          )}
        </>
      )}
      {supportsOvertime && (
        <details open={entry?.requestedOvertime !== undefined}>
          <summary>회사 요청 연장근무</summary>
          <label>
            요청받은 연장 시간 (분)
            <input
              type="number"
              min="0"
              inputMode="numeric"
              name="requestedOvertime"
              value={requested}
              onChange={(e) => setRequested(e.target.value)}
            />
          </label>
          <p className="note">
            퇴근 시간에 포함된 연장 분을 입력하면 숏타임도 50% 가산해요. 0분이면
            가산하지 않고, 비워 두면 유급 8시간 초과분으로 추정해요.
          </p>
        </details>
      )}
      {hourly && (
        <>
          <label className="check">
            <input
              type="checkbox"
              name="holiday"
              checked={holiday}
              onChange={(e) => setHoliday(e.target.checked)}
            />
            출근일이 가산 대상 휴일이에요
          </label>
          {publicHoliday(date) && (
            <p className="note">
              2026년 공휴일이에요. 가산 대상인지 확인해 주세요.
            </p>
          )}
        </>
      )}
      <details open={!!(entry?.scheduled || entry?.incentive)}>
        <summary>조퇴 · 추가 인센티브</summary>
        <label>
          조퇴로 줄어든 시간 (분)
          <input
            type="number"
            inputMode="numeric"
            min="0"
            value={early}
            onChange={(e) => setEarly(e.target.value)}
          />
        </label>
        <label>
          추가 인센티브 (원)
          <input
            type="number"
            inputMode="numeric"
            min="0"
            value={bonus}
            onChange={(e) => setBonus(e.target.value)}
          />
        </label>
      </details>
      {status === "completed" &&
        (entry?.receipt ? (
          <p>실제 지급액은 근무 기록의 지급액 수정에서 변경해 주세요.</p>
        ) : (
          <details>
            <summary>실제 지급액 입력</summary>
            <NumberField label="실수령액 (원)" name="paid" />
          </details>
        ))}
      <section className="preview" aria-live="polite">
        {preview ? (
          <>
            <b>세전 예상 {won(preview.total + Number(bonus))}</b>
            {table && hourly && date.startsWith("2026-") && (
              <p>
                {preview.standard
                  ? "공정별 일급표 적용"
                  : "일급표 조건과 달라 저장한 시급을 적용해요."}
              </p>
            )}
            <p>유급 {hours(preview.worked)} · 출근 수당 별도</p>
            <p>
              기본 {won(preview.base)} · 야간 {won(preview.nightPay)} · 연장{" "}
              {won(preview.extra)} · 휴일 {won(preview.holidayPay)} · 추가{" "}
              {won(Number(bonus))}
            </p>
          </>
        ) : (
          <p>유효한 근무 시간을 입력하면 예상 급여가 표시돼요.</p>
        )}
      </section>
    </Form>
  );
}

export function RuleForm({
  site,
  rule,
  save,
}: Fields & { site: Site; rule?: Site["rules"][number] }) {
  const [kind, setKind] = useState(rule?.kind ?? "");
  const rest = kind === "weeklyRest";
  return (
    <Form
      title="출근 수당 설정"
      submit={(f) =>
        save(
          saveRule(
            site.id,
            {
              kind: kind ? (rest ? "weeklyRest" : "special") : undefined,
              name: kind ? (rest ? "주휴수당" : "특근수당") : value(f, "name"),
              period: kind
                ? "weekly"
                : (value(f, "period") as "daily" | "weekly" | "monthly"),
              amount: Number(f.get("amount")),
              required: kind ? (rest ? 5 : 6) : Number(f.get("required")),
              stack: !!kind || f.has("stack"),
              enabled: f.has("enabled"),
            },
            rule?.id,
          ),
        )
      }
      question="이 수당을 삭제하고 이전 달에도 적용할까요?"
      remove={rule ? () => save(deleteRule(site.id, rule.id)) : undefined}
    >
      <p>이 규칙은 해당 근무처의 이전 기록에도 적용돼요.</p>
      <label>
        수당 종류
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">직접 설정</option>
          <option value="weeklyRest">주휴수당 · 주 5일</option>
          <option value="special">특근수당 · 주 6일</option>
        </select>
      </label>
      {kind ? (
        <p>
          일~토 기준{" "}
          {rest ? "5일째 일급과 함께" : "6일 이상 근무 시 다음 주 화요일에"}{" "}
          지급 예상이에요. 기존에 같은 수당을 등록했다면 중복되지 않게 수정해
          주세요.
        </p>
      ) : (
        <>
          <label>
            수당 이름
            <input required name="name" defaultValue={rule?.name} />
          </label>
          <label>
            기간
            <select name="period" defaultValue={rule?.period ?? "weekly"}>
              <option value="daily">매일</option>
              <option value="weekly">매주</option>
              <option value="monthly">매월</option>
            </select>
          </label>
          <NumberField
            name="required"
            label="필요 출근일 수"
            min={1}
            required
            initial={rule?.required}
          />
        </>
      )}
      <NumberField
        name="amount"
        label="수당 (원)"
        required
        initial={rule?.amount}
      />
      {!kind && (
        <Check name="stack" label="중복 지급" checked={rule?.stack ?? true} />
      )}
      <Check name="enabled" label="수당 적용" checked={rule?.enabled ?? true} />
    </Form>
  );
}
export function ReceiptForm({ entry, save }: Fields & { entry: Entry }) {
  const r = entry.receipt;
  return (
    <Form
      title="실제 지급액"
      submit={(f) =>
        save(
          payment(entry.id, {
            basis: value(f, "basis") as "net" | "gross",
            amount: Number(f.get("amount")),
            depositedOn: value(f, "date") || undefined,
            included:
              value(f, "included") === ""
                ? undefined
                : value(f, "included") === "yes",
            grossAmount: optional(f, "gross"),
          }),
        )
      }
      question="이 지급 내역을 삭제할까요?"
      remove={r ? () => save(payment(entry.id)) : undefined}
    >
      <label>
        비교 기준
        <select name="basis" defaultValue={r?.basis ?? "net"}>
          <option value="net">실수령액</option>
          <option value="gross">세전 급여</option>
        </select>
      </label>
      <NumberField
        name="amount"
        label="실제 금액 (원)"
        required
        initial={r?.amount}
      />
      <NumberField
        name="gross"
        label="참고용 공제 전 급여 (원)"
        initial={r?.grossAmount}
      />
      <label>
        입금일
        <input type="date" name="date" defaultValue={r?.depositedOn} />
      </label>
      <label>
        출근 수당 포함 여부
        <select
          name="included"
          defaultValue={
            r?.included === undefined ? "" : r.included ? "yes" : "no"
          }
        >
          <option value="">모름</option>
          <option value="yes">포함</option>
          <option value="no">미포함</option>
        </select>
      </label>
    </Form>
  );
}

export function ProfileForm({
  site,
  month,
  profile,
  save,
}: Fields & { site: Site; month: string; profile?: Profile }) {
  return (
    <Form
      title={month + " 보험 설정"}
      submit={(f) => {
        const answer = (k: string) =>
          value(f, k) === "" ? undefined : value(f, k) === "yes";
        save(
          setProfile(site.id, month, {
            pension: value(f, "pension") as Profile["pension"],
            health: value(f, "health") as Profile["health"],
            pensionBase: optional(f, "pensionBase"),
            healthBase: optional(f, "healthBase"),
            previous: answer("previous"),
            first: answer("first"),
          }),
        );
      }}
      question="이번 달 보험 설정을 삭제할까요?"
      remove={profile ? () => save(setProfile(site.id, month)) : undefined}
    >
      <p>
        완료한 날짜로 판단해요. 월 8일 이상이고 전월 또는 이달 1일 근무가
        확인되면 가입으로 추정해요. 가입 여부를 직접 선택하면 그 값을 우선해요.
        가입 시 기준액도 입력해 주세요.
      </p>
      {(["pension", "health"] as const).map((k) => (
        <div key={k}>
          <label>
            {k === "pension" ? "국민연금" : "건강보험"}
            <select name={k} defaultValue={profile?.[k] ?? "unknown"}>
              <option value="unknown">모름</option>
              <option value="enrolled">가입</option>
              <option value="notEnrolled">미가입</option>
            </select>
          </label>
          <NumberField
            label={k === "pension" ? "기준소득월액 (원)" : "보수월액 (원)"}
            name={k + "Base"}
            initial={
              k === "pension" ? profile?.pensionBase : profile?.healthBase
            }
          />
        </div>
      ))}
      {(["previous", "first"] as const).map((k) => (
        <label key={k}>
          {k === "previous" ? "전월 근무 여부" : "이번 달 1일 근무 여부"}
          <select
            name={k}
            defaultValue={
              profile?.[k] === undefined ? "" : profile[k] ? "yes" : "no"
            }
          >
            <option value="">모름</option>
            <option value="yes">예</option>
            <option value="no">아니요</option>
          </select>
        </label>
      ))}
    </Form>
  );
}
export function PreferencesForm({ book, save }: Fields & { book: Book }) {
  const p = book.preferences;
  return (
    <Form
      title="알림 선호 설정"
      submit={(f) =>
        save(
          preferences({
            paydayRemindersEnabled: f.has("pay"),
            paydayReminderShowAmount: f.has("amount"),
            confirmedShiftRemindersEnabled: f.has("shift"),
          }),
        )
      }
      remove={p ? () => save(preferences()) : undefined}
    >
      <p>선호 설정만 저장해요. 아직 알림을 보내지 않아요.</p>
      <Check
        name="pay"
        label="급여일 알림"
        checked={p?.paydayRemindersEnabled}
      />
      <Check
        name="amount"
        label="금액 표시"
        checked={p?.paydayReminderShowAmount}
      />
      <Check
        name="shift"
        label="확정 근무 알림"
        checked={p?.confirmedShiftRemindersEnabled ?? true}
      />
    </Form>
  );
}
