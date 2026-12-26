import type { Schedule } from "./schedule";
import { clock, minutes } from "./presentation";
export function TimeFields({
  data,
  set,
}: {
  data: Schedule;
  set: (s: Schedule) => void;
}) {
  return (
    <>
      <div className="pair">
        {(["from", "to"] as const).map((key) => (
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
          <p>출근 후 몇 분부터 몇 분까지 쉬었나요?</p>
          <div className="pair">
            {rest.map((n, k) => (
              <label key={k}>
                {k === 0 ? "휴게 시작 (분)" : "휴게 종료 (분)"}
                <input
                  aria-label={
                    (k ? "휴게 종료 (분)" : "휴게 시작 (분)") +
                    " · " +
                    (i + 1) +
                    "번째"
                  }
                  name={(k ? "to" : "from") + i}
                  type="number"
                  min="0"
                  max="2880"
                  inputMode="numeric"
                  required
                  value={n}
                  onChange={(e) =>
                    set({
                      ...data,
                      rests: data.rests.map((r, j) =>
                        j === i
                          ? r.map((v, index) =>
                              index === k ? e.target.value : v,
                            )
                          : r,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </div>
          {data.from && rest.every(Boolean) && (
            <p>
              {rest
                .map((n) => clock(minutes(data.from) + Number(n)))
                .join(" – ")}{" "}
              · {Number(rest[1]) - Number(rest[0])}분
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
    </>
  );
}
