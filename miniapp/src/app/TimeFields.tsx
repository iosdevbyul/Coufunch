import {
  checkoutDay,
  departureDay,
  breakDay,
  readTimes,
  shiftDuration,
  type Schedule,
} from "./schedule";
import { hours } from "./presentation";
import { DataError } from "../data/schema";

const sides = ["from", "to"] as const;
const days = ["출근일", "다음 날", "다다음 날"];

function breakRange(data: Schedule, rest: Schedule["rests"][number]) {
  const from = breakDay(data, rest, "from");
  const to = breakDay(data, rest, "to");
  return (
    (from ? days[from] + " " : "") +
    rest[0] +
    " – " +
    (from !== to ? days[to] + " " : "") +
    rest[1]
  );
}

export function TimeFields({
  data,
  set,
  allowEarly = false,
}: {
  allowEarly?: boolean;
  data: Schedule;
  set: (s: Schedule) => void;
}) {
  let summary;
  let breaksInMinutes: number[] = [];
  const endDay = checkoutDay(data);
  const leftDay = departureDay(data);
  const complete = data.from && data.to && data.rests.every(([a, b]) => a && b);
  if (complete) {
    try {
      const { breaks, duration } = readTimes(data);
      breaksInMinutes = breaks.map(([a, b]) => b - a);
      const total = breaksInMinutes.reduce((sum, n) => sum + n, 0);
      summary = (
        <p className="time-total">
          총 휴게 {hours(total)} · 실근무 {hours(duration - total)}
        </p>
      );
    } catch (error) {
      if (!(error instanceof DataError)) throw error;
      summary = <p className="time-error">{error.message}</p>;
    }
  }
  const longShift = shiftDuration(data) > 1440;
  function update(index: number, rest: Schedule["rests"][number]) {
    set({
      ...data,
      rests: data.rests.map((item, i) => (i === index ? rest : item)),
    });
  }
  return (
    <div className="times" lang="ko-KR">
      <div className="pair">
        {sides.map((key) => (
          <label key={key}>
            {key === "from" ? "출근" : data.early ? "예정 퇴근" : "퇴근"}
            {key === "to" && endDay > 0 && (
              <span className="next-day">{days[endDay]}</span>
            )}
            <input
              aria-label={
                key === "from" ? "출근" : data.early ? "예정 퇴근" : "퇴근"
              }
              name={key === "from" ? "start" : "end"}
              type="time"
              required
              step={60}
              value={data[key]}
              onChange={(e) =>
                set({
                  ...data,
                  [key]: e.target.value,
                  extendedEndDay: undefined,
                  earlyDay: undefined,
                })
              }
            />
          </label>
        ))}
      </div>
      {endDay > 0 && !data.early && (
        <p className="shift-range" aria-live="polite">
          {data.from} – {days[endDay]} {data.to}
        </p>
      )}
      {allowEarly && (
        <>
          <label>
            조퇴 시각 <span className="optional">(선택)</span>
            {leftDay === 1 && !longShift && (
              <span className="next-day">다음 날</span>
            )}
            <input
              aria-label="조퇴 시각"
              name="early"
              type="time"
              step={60}
              value={data.early ?? ""}
              onChange={(e) =>
                set({ ...data, early: e.target.value, earlyDay: undefined })
              }
            />
          </label>
          {data.early && (
            <>
              {longShift && (
                <select
                  aria-label="조퇴 날짜"
                  value={leftDay}
                  onChange={(e) =>
                    set({ ...data, earlyDay: Number(e.target.value) })
                  }
                >
                  {days.slice(0, 2).map((d, i) => (
                    <option value={i} key={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
              <div className="row">
                <p className="shift-range">
                  {data.from} – {leftDay ? "다음 날 " : ""}
                  {data.early} 조퇴
                </p>
                <button
                  className="text"
                  type="button"
                  data-edits-time
                  onClick={() =>
                    set({ ...data, early: "", earlyDay: undefined })
                  }
                >
                  조퇴 취소
                </button>
              </div>
            </>
          )}
        </>
      )}
      {data.rests.map((rest, i) => (
        <div className="rest" key={i}>
          <div className="row">
            <b>휴게 {i + 1}</b>
            <button
              type="button"
              data-edits-time
              aria-label={"휴게 " + (i + 1) + " 삭제"}
              className="text"
              onClick={() =>
                set({ ...data, rests: data.rests.filter((_, j) => j !== i) })
              }
            >
              휴게 삭제
            </button>
          </div>
          <div className="pair">
            {sides.map((side, k) => {
              const label = k ? "휴게 종료" : "휴게 시작";
              const name = label + " · " + (i + 1) + "번째";
              const day = breakDay(data, rest, side);
              return (
                <div key={side}>
                  <label>
                    {label}
                    {!longShift && day === 1 && (
                      <span className="next-day">다음 날</span>
                    )}
                    <input
                      aria-label={
                        name + (day === 1 && !longShift ? " 다음 날" : "")
                      }
                      name={side + i}
                      type="time"
                      step={60}
                      required
                      value={rest[k === 0 ? 0 : 1]}
                      onChange={(e) => {
                        const next: typeof rest = [...rest];
                        next[k === 0 ? 0 : 1] = e.target.value;
                        update(i, next);
                      }}
                    />
                  </label>
                  {longShift && (
                    <select
                      aria-label={name + " 날짜"}
                      value={day}
                      onChange={(e) =>
                        update(i, [
                          rest[0],
                          rest[1],
                          { ...rest[2], [side]: Number(e.target.value) },
                        ])
                      }
                    >
                      {days
                        .slice(0, endDay === 2 && k ? 3 : 2)
                        .map((d, offset) => (
                          <option value={offset} key={d}>
                            {d}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          {breaksInMinutes[i] !== undefined && (
            <p className="shift-range">
              {breakRange(data, rest)} · {hours(breaksInMinutes[i])}
            </p>
          )}
        </div>
      ))}
      <button
        className="soft"
        type="button"
        data-edits-time
        onClick={() => set({ ...data, rests: [...data.rests, ["", ""]] })}
      >
        ＋ 휴게 추가
      </button>
      <div aria-live="polite">{summary}</div>
    </div>
  );
}
