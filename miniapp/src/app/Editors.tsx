import { useContext, useState, type ReactNode } from "react";
import { Button } from "@toss/tds-mobile";
import type { Change } from "../data/repository";
import type { Site, Entry, Profile, Book } from "../data/schema";
import {
  type Timing,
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
import { PayBreakdown } from "./PayBreakdown";
import { DataError, maxAmount, type Pattern } from "../data/schema";
import { holidayName } from "../domain/holidays";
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
export function WorkplaceForm({
  site,
  save,
  fromEntry = false,
}: Fields & { site?: Site; fromEntry?: boolean }) {
  const [useShift, setUseShift] = useState(false);
  const [bonus, setBonus] = useState(false);
  const [times, setTimes] = useState(schedule());
  const [mode, setMode] = useState<Site["mode"]>(site?.mode ?? "minimumHourly");
  return (
    <Form
      title={
        fromEntry
          ? site
            ? "근무처 수정"
            : "근무처 추가"
          : site
            ? "근무처 설정"
            : ""
      }
      submit={(f) =>
        save(
          (b) => {
            saveSite(
              {
                name: value(f, "name"),
                mode,
                wage: optional(f, "wage"),
                weekStart: Number(f.get("weekStart")),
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
      remove={site && !fromEntry ? () => save(deleteSite(site.id)) : undefined}
    >
      {fromEntry && (
        <p>
          {site
            ? "근무처 이름은 기존 기록에도 반영돼요. 저장한 근무의 급여는 그대로 유지돼요."
            : "저장하면 작성 중인 근무에 새 근무처가 선택돼요."}
        </p>
      )}
      {!site && !fromEntry && (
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
          <option value="minimumHourly">근무 연도별 최저시급</option>
          <option value="customHourly">직접 입력한 시급</option>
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
            label="야간수당"
            name="night"
            checked={site?.nightEnabled ?? true}
          />
          <Check
            label="연장수당"
            name="overtime"
            checked={site?.overtimeEnabled ?? true}
          />
        </>
      )}
      {!site && !fromEntry && (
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
            출근수당 설정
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
          급여 기준과 가산 설정은 새 근무부터 적용돼요. 주 시작일과 출근수당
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

function currency(input: string, required = false) {
  if (
    !/^\d{1,12}$/.test(input) ||
    Number(input) > maxAmount ||
    (required && Number(input) === 0)
  )
    throw new DataError(
      required
        ? "일급은 1원 이상 12자리 이내 정수로 입력해 주세요."
        : "인센티브는 0원 이상 12자리 이내 정수로 입력해 주세요.",
    );
  return Number(input);
}
const processes = ["출고", "입고", "허브"];

export function EntryForm({
  book,
  site,
  entry,
  day,
  save,
  openSite,
}: Fields & {
  book: Book;
  site: Site;
  entry?: Entry;
  day: string;
  openSite: (site: Site | undefined, done: (saved: Site) => void) => void;
}) {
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
  const original = entry ?? workplace;
  const [mode, setMode] = useState<Entry["mode"]>(entry?.mode ?? site.mode);
  const [daily, setDaily] = useState(
    entry?.mode === "manualDaily" ? String(entry.fixed) : "",
  );
  const manual = mode === "manualDaily";
  const records = book.records.filter((r) => r.workplace === id);
  const recent = records[records.length - 1];
  const initial = entry ?? recent ?? site.patterns?.[0];
  const [choice, setChoice] = useState(
    entry ? "original" : recent ? "recent" : (initial?.id ?? "manual"),
  );
  const [data, set] = useState(schedule(initial, !!entry));
  function selectSite(next: Site) {
    if (entry) return;
    if (mode === workplace.mode) setMode(next.mode);
    if (next.id === id) return;
    choose(next.id);
    // Retain typed times and amounts. A template belongs to its original site.
    if (
      choice === "manual" &&
      (data.from || data.to || data.early || data.rests.length)
    ) {
      setChoice("manual");
      return;
    }
    const rows = book.records.filter((r) => r.workplace === next.id);
    const last = rows[rows.length - 1];
    const pattern = next.patterns?.[0];
    setChoice(last ? "recent" : (pattern?.id ?? "manual"));
    set(schedule(last ?? pattern, false));
  }
  const [date, setDate] = useState(entry?.start.slice(0, 10) ?? day);
  const [status, setStatus] = useState<Entry["status"]>(
    entry?.status ?? "completed",
  );
  const occasion = holidayName(date);
  const hourly = mode === "minimumHourly" || mode === "customHourly";
  // Keep the original snapshot when editing a saved shift on the same date.
  const keepHoliday =
    entry && date === entry.start.slice(0, 10) && mode === entry.mode;
  const holiday = keepHoliday ? entry.holiday : !!occasion;
  let holidayNote = occasion ? occasion + " · 휴일수당 자동 적용" : "";
  if (occasion === undefined)
    holidayNote = "이 연도는 공휴일 정보가 없어 휴일수당을 계산하지 않아요.";
  if (keepHoliday && holiday !== !!occasion)
    holidayNote = holiday
      ? "저장한 휴일수당을 유지해요."
      : occasion + " · 저장 당시 휴일수당 미적용";

  const [bonus, setBonus] = useState(entry?.incentive?.toString() ?? "");
  function amounts(): Pick<Timing, "payroll" | "incentive"> {
    return {
      payroll: manual
        ? { mode: "manualDaily", amount: currency(daily, true) }
        : mode === "minimumHourly"
          ? { mode }
          : undefined,
      incentive: bonus === "" ? undefined : currency(bonus),
    };
  }
  function read(input = amounts()) {
    const { duration, breaks, scheduled } = readTimes(data);
    const start = date + "T" + data.from;
    const timing: Timing = {
      ...input,
      start,
      duration,
      breaks,
      status,
      scheduled,
      holiday,
    };
    if (!date) throw new DataError("입력값을 확인해 주세요.");
    const wage = wageSnapshot(workplace, start, timing.payroll, entry);
    const pay = calculateShift({ ...wage, ...timing });
    return { timing, pay, wage };
  }
  let preview;
  let input;
  let hint = "근무 시간을 입력하면 예상 급여가 표시돼요.";
  try {
    input = amounts();
    preview = read(input);
  } catch (error) {
    if (error instanceof DataError) hint = error.message;
  }
  return (
    <Form
      title={entry ? "근무 수정" : "근무 추가"}
      submit={(f) =>
        save(
          (b) => {
            const { timing } = read();
            const name = process === "custom" ? custom.trim() : process;
            if (process === "custom" && !name)
              throw new DataError("공정 이름을 입력해 주세요.");
            saveEntry(
              id,
              { ...timing, process: name || undefined },
              entry?.id,
            )(b);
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
      <div className="workplace-field">
        <div className="workplace-actions">
          <label htmlFor="entry-site">근무처</label>
          <button
            type="button"
            className="text"
            onClick={() => openSite(workplace, selectSite)}
          >
            근무처 수정
          </button>
          {!entry && (
            <button
              type="button"
              className="text"
              aria-label="근무처 추가"
              onClick={() => openSite(undefined, selectSite)}
            >
              ＋ 근무처 추가
            </button>
          )}
        </div>
        <select
          id="entry-site"
          name="workplace"
          disabled={!!entry}
          value={id}
          onChange={(e) => {
            const next = book.sites.find((s) => s.id === e.target.value);
            if (next) selectSite(next);
            else {
              e.stopPropagation();
              openSite(undefined, selectSite);
            }
          }}
        >
          {book.sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {!entry && <option value="">＋ 근무처 추가</option>}
        </select>
      </div>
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
      <label>
        급여 계산 방식
        <select
          name="payrollMode"
          value={mode}
          onChange={(e) => setMode(e.target.value as Entry["mode"])}
        >
          <option value="minimumHourly">최저시급 기준 자동 계산</option>
          <option value="manualDaily">일급 직접 입력</option>
          {original.mode === "customHourly" && (
            <option value="customHourly">
              {entry ? "저장한" : "근무처"} 시급{" "}
              {won((entry?.rate ?? workplace.wage)!)}
            </option>
          )}
          {original.mode === "fixedDaily" && (
            <option value="fixedDaily">
              {entry ? "저장한" : "근무처"} 고정 일급{" "}
              {won((entry?.fixed ?? workplace.wage)!)}
            </option>
          )}
        </select>
      </label>
      {manual && (
        <>
          <label>
            일급 (원)
            <input
              name="daily"
              type="text"
              inputMode="numeric"
              pattern="[0-9]+"
              required
              placeholder="세전 일급 입력"
              value={daily}
              onChange={(e) => setDaily(e.target.value)}
            />
          </label>
          <p className="hint">
            수당을 포함한 일급을 입력해 주세요. 휴게·조퇴로 줄어들지 않아요.
            인센티브만 별도로 더해요.
          </p>
        </>
      )}
      {mode === "fixedDaily" && (
        <p className="hint">고정 일급은 조퇴 시간에 따라 줄어들어요.</p>
      )}
      {entry && mode === entry.mode && !manual && (
        <p>저장 당시 급여 기준을 유지해요.</p>
      )}
      <label>
        근무일
        <input
          type="date"
          name="day"
          min="0001-01-01"
          max="9999-12-31"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {date && hourly && holidayNote && (
        <p className="holiday-note" aria-live="polite">
          {holidayNote}
        </p>
      )}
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
                v === "original",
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
        allowEarly
        data={data}
        set={(next) => {
          set(next);
          setChoice("manual");
        }}
      />
      <label>
        인센티브 (원)
        <input
          name="incentive"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="0"
          value={bonus}
          onChange={(e) => setBonus(e.target.value)}
        />
      </label>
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
          <p>
            유급 {hours(preview.pay.worked)}
            {preview.wage.rate !== undefined &&
              " · 시급 " + won(preview.wage.rate)}{" "}
            · 출근수당 별도
          </p>
        ) : (
          <p>{hint}</p>
        )}
        {input?.payroll?.mode === "manualDaily" ? (
          <PayBreakdown
            pay={input.payroll.amount}
            incentive={input.incentive ?? 0}
            showTotal
          />
        ) : (
          preview && (
            <PayBreakdown
              pay={mode === "fixedDaily" ? preview.pay.base : preview.pay}
              incentive={preview.timing.incentive ?? 0}
              showTotal
            />
          )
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
  return (
    <Form
      title="출근수당 설정"
      submit={(f) =>
        save(
          saveRule(
            site.id,
            {
              name: value(f, "name"),
              period: value(f, "period") as "daily" | "weekly" | "monthly",
              amount: Number(f.get("amount")),
              required: Number(f.get("required")),
              stack: f.has("stack"),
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
      <NumberField
        name="amount"
        label="수당 (원)"
        required
        initial={rule?.amount}
      />
      <Check name="stack" label="중복 지급" checked={rule?.stack ?? true} />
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
        출근수당 포함 여부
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
          {k === "previous" ? "전월 고용 여부" : "이번 달 1일에 고용 시작"}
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
