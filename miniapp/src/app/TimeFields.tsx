import { breakDay, readTimes, shiftDuration, type Schedule } from "./schedule";
import { hours } from "./presentation";
import { DataError } from "../data/schema";

const sides = ["from", "to"] as const;
const days = ["출근일", "다음 날", "다다음 날"];

export function TimeFields({
  data,
  set,
}: {
  data: Schedule;
  set: (s: Schedule) => void;
}) {
  let summary;
  const complete = data.from && data.to && data.rests.every(([a, b]) => a && b);
  if (complete) {
    try {
      const { breaks, duration } = readTimes(data);
      const total = breaks.reduce((sum, [a, b]) => sum + b - a, 0);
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
            {key === "from" ? "출근" : "퇴근"}
            <input
              name={key === "from" ? "start" : "end"}
              type="time"
              required
              step={60}
              value={data[key]}
              onChange={(e) =>
                set({
                  ...data,
                  [key]: e.target.value,
                  secondMidnight: key === "to" ? false : data.secondMidnight,
                })
              }
            />
          </label>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={data.next}
          onChange={(e) =>
            set({ ...data, next: e.target.checked, secondMidnight: false })
          }
        />
        다음 날 퇴근
      </label>
      {data.next && data.to === "00:00" && (
        <label className="check">
          <input
            type="checkbox"
            checked={!!data.secondMidnight}
            onChange={(e) => set({ ...data, secondMidnight: e.target.checked })}
          />
          다다음 날 0시에 퇴근
        </label>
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
                        .slice(0, data.secondMidnight && k ? 3 : 2)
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
