import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type MutableRefObject,
  type PointerEvent,
} from "react";
import {
  advance,
  createRun,
  still,
  height,
  width,
  limit,
  vendTime,
  outbound,
  type Point,
  type Run,
} from "./engine";
import { draw } from "./art";
import { scoreStore } from "./score";
import "./mission.css";

function info(s: Run) {
  const chasing = s.guards.some((g) => g.mode === "chase");
  const spotted = s.guards.some((g) => g.alert > 0);
  return {
    phase: s.phase,
    seconds: Math.ceil(limit - s.elapsed),
    can: s.can,
    next: s.can
      ? "민트색 출발 지점으로 돌아가세요"
      : s.filling > 0
        ? "음료 뽑는 중 · " + (vendTime - s.filling).toFixed(1) + "초"
        : "자판기 앞에서 3초간 기다리세요",
    danger: chasing ? "추격 중" : spotted ? "발각 주의" : "순찰 중",
  };
}
const time = (ms: number | null) =>
  ms === null ? "—" : (ms / 1000).toFixed(2) + "초";
const arrows: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};
const labels = {
  ready: "조끼 탈출",
  running: "",
  paused: "일시정지",
  won: "미션 성공!",
  caught: "조끼에게 잡혔어요",
  timeout: "시간 초과",
};
const hint = {
  ready: "파란 조끼의 시야를 피해 음료를 뽑고 출발 지점으로 돌아오세요.",
  running: "",
  paused: "준비되면 이어서 이동하세요.",
  won: "음료를 들고 무사히 돌아왔어요.",
  caught: "상자나 선반 뒤로 숨으면 추격을 피할 수 있어요.",
  timeout: "60초 안에 음료를 들고 돌아오세요.",
};

function Can() {
  return (
    <svg
      aria-hidden="true"
      width="36"
      height="42"
      viewBox="0 0 24 28"
      shapeRendering="crispEdges"
    >
      <path fill="#0c1427" d="M4 0H20V4H22V25H20V28H4V25H2V4H4Z" />
      <path fill="#19ad98" d="M5 4H19V6H20V23H18V26H6V23H4V6H5Z" />
      <path fill="#61f5d2" d="M5 5H16V24H5Z" />
      <path fill="#effcff" d="M5 1H19V3H5ZM6 24H18V26H6ZM6 6H8V13H6Z" />
      <path fill="#173455" d="M12 7H18L14 13H18L9 22L11 16H7Z" />
      <path fill="#ffd454" d="M13 8H16L12 14H16L11 19L12 15H9Z" />
    </svg>
  );
}
export default function Mission({
  exit,
  back,
}: {
  exit: () => void;
  back: MutableRefObject<(() => void) | undefined>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const [initial] = useState(() => createRun());
  const run = useRef(initial);
  const [hud, setHud] = useState(() => info(run.current));
  const [scores] = useState(() => scoreStore(outbound.id));
  const [best, setBest] = useState<number | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const pointer = useRef<number>();
  const stick = useRef(still);
  const keys = useRef(new Set<string>());
  const reset = useCallback(() => {
    keys.current.clear();
    stick.current = still;
    pointer.current = undefined;
    if (knob.current) knob.current.style.transform = "";
  }, []);
  const pause = useCallback(() => {
    const s = run.current;
    if (s.phase !== "running") return;
    reset();
    s.phase = "paused";
    setHud(info(s));
  }, [reset]);
  useEffect(() => {
    back.current = () => (run.current.phase === "running" ? pause() : exit());
    return () => {
      back.current = undefined;
    };
  }, [exit, back, pause]);
  useEffect(() => {
    let active = true;
    scores.read().then(
      (value) => {
        if (active) setBest((old) => old ?? value);
      },
      () => {
        if (active) setUnavailable(true);
      },
    );
    return () => {
      active = false;
    };
  }, [scores]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !Object.prototype.hasOwnProperty.call(arrows, e.key) ||
        run.current.phase !== "running"
      )
        return;
      e.preventDefault();
      if (e.type === "keydown") keys.current.add(e.key);
      else keys.current.delete(e.key);
    };
    const hide = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [pause]);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const s = run.current;
    draw(ctx, s);
    if (s.phase !== "running") return;
    let prev = performance.now(),
      frame = 0,
      last = prev - 100;
    function loop(now: number) {
      if (s.phase !== "running") return;
      const input = { ...stick.current };
      keys.current.forEach((k) => {
        input.x += arrows[k].x;
        input.y += arrows[k].y;
      });
      advance(s, input, Math.max(0, now - prev) / 1000);
      prev = now;
      draw(ctx, s);
      const display = info(s);
      if (now - last >= 50 || display.phase !== "running") {
        setHud((previous) =>
          previous.phase === display.phase &&
          previous.seconds === display.seconds &&
          previous.next === display.next &&
          previous.danger === display.danger
            ? previous
            : display,
        );
        last = now;
      }
      if (display.phase === "running") frame = requestAnimationFrame(loop);
      else {
        reset();
        if (display.phase === "won") {
          const ms = Math.round(s.elapsed * 1000);
          scores.finish(ms).then(
            (value) => {
              setBest(value);
              setUnavailable(false);
            },
            () => setUnavailable(true),
          );
        }
      }
    }
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [hud.phase, reset, scores]);
  function start() {
    reset();
    if (hud.phase !== "paused") run.current = createRun();
    run.current.phase = "running";
    setHud(info(run.current));
  }
  function steer(e: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.x - box.width / 2,
      y = e.clientY - box.y - box.height / 2;
    const r = box.width * 0.3,
      len = Math.hypot(x, y),
      scale = Math.max(len, r);
    stick.current = len < r * 0.13 ? still : { x: x / scale, y: y / scale };
    knob.current!.style.transform =
      "translate(" + stick.current.x * r + "px," + stick.current.y * r + "px)";
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (pointer.current === e.pointerId) reset();
  }
  const phase = hud.phase,
    active = phase === "running";
  return (
    <div className="vest" role="region" aria-label="조끼 탈출 자판기 미션">
      <div className="vest-shell">
        <header>
          <b>
            <i />
            {outbound.name} 구역
          </b>
          <strong data-urgent={hud.seconds <= 10}>
            {String(Math.floor(hud.seconds / 60)).padStart(2, "0")}:
            {String(hud.seconds % 60).padStart(2, "0")}
          </strong>
          {active && (
            <button aria-label="일시정지" onClick={pause}>
              <span className="vest-pause" />
            </button>
          )}
        </header>
        <div className="vest-task">
          <Can />
          <span>{hud.next}</span>
          <b>{hud.can ? "2" : "1"} / 2</b>
        </div>
        <div className="vest-map">
          <canvas
            ref={canvas}
            width={width}
            height={height}
            aria-label="출고 창고. 아래쪽 노란 안전모가 나예요. 위쪽 중앙에 자판기가 있어요."
          />
        </div>
        <div className="vest-controls">
          <div>
            <i className="vest-worker" />
            <b>나</b>
            <span>{hud.can ? "음료 획득" : "음료 찾기"}</span>
          </div>
          <div
            className="vest-stick"
            role="group"
            aria-label="이동 조이스틱"
            onPointerDown={(e) => {
              if (!active || pointer.current !== undefined) return;
              pointer.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              steer(e);
            }}
            onPointerMove={steer}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          >
            <i />
            <i />
            <i />
            <i />
            <span ref={knob} />
          </div>
          <div data-alert={hud.danger !== "순찰 중"}>
            <i className="vest-guard" />
            <b>파란 조끼</b>
            <span>{hud.danger}</span>
          </div>
        </div>
        {!active && (
          <div className="vest-shade">
            <section role="dialog" aria-modal="true" aria-label={labels[phase]}>
              <div className="vest-badge">
                <Can />
              </div>
              <b>{outbound.name} 구역 / 자판기 미션</b>
              <h1>{labels[phase]}</h1>
              <p>{hint[phase]}</p>
              {phase === "ready" && (
                <small>제한 시간 60초 · 조이스틱으로 이동</small>
              )}
              {phase === "won" && (
                <strong>
                  이번 기록 {time(Math.round(run.current.elapsed * 1000))}
                </strong>
              )}
              <div className="vest-score" aria-live="polite">
                {unavailable
                  ? "최고 기록 저장소 연결 실패"
                  : "최고 기록 " + time(best)}
              </div>
              <button autoFocus onClick={start}>
                {phase === "paused"
                  ? "이어하기"
                  : phase === "ready"
                    ? "게임 시작"
                    : "다시 도전하기"}
              </button>
              <button onClick={exit}>설정으로 돌아가기</button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
