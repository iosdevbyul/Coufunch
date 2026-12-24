import { useRef, useState, type ReactNode } from "react";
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
function minutes(clock: string) {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

export type Save = (
  change: Change,
  month?: string,
  selectLast?: boolean,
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
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <button
        type="button"
        className="danger"
        onClick={() => setConfirming(true)}
      >
        {label}
      </button>
    );
  return (
    <div className="confirmation">
      <p>{question}</p>
      <button type="button" onClick={() => setConfirming(false)}>
        취소
      </button>
      <button
        type="button"
        className="danger"
        onClick={() => {
          setConfirming(false);
          onDelete();
        }}
      >
        삭제 확인
      </button>
    </div>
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
      <h2>{title}</h2>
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
  const [mode, setMode] = useState<Site["mode"]>(site?.mode ?? "customHourly");
  return (
    <Form
      title={site ? "근무처 설정" : "근무처 등록"}
      submit={(f) =>
        save(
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
          ),
          undefined,
          !site,
        )
      }
      question="근무처와 관련 수당 규칙, 보험 설정을 삭제할까요?"
      remove={site ? () => save(deleteSite(site.id)) : undefined}
    >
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
      {site && (
        <p>
          급여 기준과 가산 설정은 새 근무부터 적용돼요. 주 시작일과 출근 수당
          규칙은 과거 수당에도 적용돼요.
        </p>
      )}
    </Form>
  );
}

function clock(minutes: number) {
  return (
    String(Math.floor(minutes / 60) % 24).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}
export function EntryForm({
  site,
  entry,
  recent,
  day,
  save,
}: Fields & { site: Site; entry?: Entry; recent?: Entry; day: string }) {
  const template = entry ?? recent;
  const end = template
    ? Number(template.start.slice(11, 13)) * 60 +
      Number(template.start.slice(14)) +
      template.duration
    : undefined;
  const restCounter = useRef(0);
  const [rests, setRests] = useState(
    (template?.breaks ?? []).map(([from, to], i) => ({
      id: String(i),
      from,
      to,
    })),
  );
  return (
    <Form
      title={entry ? "근무 수정" : "근무 추가"}
      submit={(f) => {
        const start = value(f, "day") + "T" + value(f, "start");
        const duration =
          minutes(value(f, "end")) -
          minutes(value(f, "start")) +
          (f.has("next") ? 1440 : 0);
        const early = optional(f, "early");
        save(
          saveEntry(
            site.id,
            {
              start,
              duration,
              scheduled: early ? duration + early : undefined,
              status: value(f, "status") as Entry["status"],
              holiday: f.has("holiday"),
              incentive: optional(f, "bonus"),
              breaks: rests.map((r) => [
                Number(f.get("from" + r.id)),
                Number(f.get("to" + r.id)),
              ]),
            },
            entry?.id,
          ),
          start.slice(0, 7),
        );
      }}
    >
      {entry ? (
        <p>저장 당시 급여 기준을 유지해요.</p>
      ) : (
        recent && <p>최근 근무의 출퇴근과 휴게 시간을 불러왔어요.</p>
      )}
      <label>
        근무일
        <input
          type="date"
          required
          name="day"
          max="9999-12-31"
          defaultValue={entry?.start.slice(0, 10) ?? day}
        />
      </label>
      <label>
        근무 상태
        <select name="status" defaultValue={entry?.status ?? "completed"}>
          <option value="completed">완료</option>
          <option value="confirmed">확정</option>
          <option value="applied">지원</option>
        </select>
      </label>
      <div className="pair">
        <label>
          출근
          <input
            name="start"
            type="time"
            required
            step={300}
            defaultValue={template?.start.slice(11)}
          />
        </label>
        <label>
          퇴근
          <input
            name="end"
            type="time"
            required
            step={300}
            defaultValue={end === undefined ? "" : clock(end)}
          />
        </label>
      </div>
      <Check
        name="next"
        label="다음 날 퇴근"
        checked={end !== undefined && end >= 1440}
      />
      {rests.map((r) => (
        <div key={r.id} className="rest">
          <p>출근 후 경과 시간으로 입력해 주세요.</p>
          <div className="pair">
            <NumberField
              label="휴게 시작 (분)"
              name={"from" + r.id}
              initial={r.from}
              required
            />
            <NumberField
              label="휴게 종료 (분)"
              name={"to" + r.id}
              initial={r.to}
              required
            />
          </div>
          <button
            type="button"
            onClick={() => setRests(rests.filter((t) => t !== r))}
          >
            휴게 삭제
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRests([
            ...rests,
            { id: `new-${restCounter.current++}`, from: 0, to: 0 },
          ])
        }
      >
        휴게 추가
      </button>
      <NumberField
        label="조퇴로 줄어든 시간 (분)"
        name="early"
        initial={
          entry?.scheduled ? entry.scheduled - entry.duration : undefined
        }
      />
      <NumberField
        label="추가 인센티브 (원)"
        name="bonus"
        initial={entry?.incentive}
      />
      <Check
        name="holiday"
        label="출근일이 가산 대상 휴일이에요"
        checked={entry?.holiday}
      />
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
      title="출근 수당 설정"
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
