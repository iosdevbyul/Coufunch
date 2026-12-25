import { useEffect, useRef, useState } from "react";
import type { BannerConfig } from "./config";
import { connectBanner, type State } from "./lifecycle";
import { tossBanners } from "./sdk";
import "./banner.css";

export function Banner({ config }: { config: BannerConfig }) {
  const target = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("idle");
  const { placement, group, environment } = config;
  useEffect(() => {
    const host = target.current!;
    function log(event: string) {
      if (import.meta.env.DEV || import.meta.env.MODE === "ad-test")
        console.debug("[banner]", placement, event);
    }
    setState("idle");
    const dispose = connectBanner(
      host,
      { placement, group, environment },
      tossBanners,
      (next) => {
        log(next);
        setState(next);
      },
      log,
    );
    return () => {
      dispose();
      log("disposed");
    };
  }, [group, placement, environment]);
  return (
    <div className="ad-slot" data-state={state}>
      {state === "displayed" && <span>광고</span>}
      <div key="host" className="ad-host" ref={target} />
    </div>
  );
}
