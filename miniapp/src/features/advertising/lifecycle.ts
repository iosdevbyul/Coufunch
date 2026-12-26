import type { BannerConfig } from "./config";
import type { BannerSdk } from "./sdk";
export type State =
  | "unsupported"
  | "idle"
  | "loading"
  | "ready"
  | "displayed"
  | "failed"
  | "unavailable"
  | "disposed";

// Suppress rapid revisits after no fill or errors. Never schedule another request.
const retryAfter = new Map<string, number>();

// One session per mounted slot. Refresh and impression accounting belong to the SDK.
export function connectBanner(
  target: HTMLElement,
  config: BannerConfig,
  sdk: BannerSdk,
  update: (state: State) => void,
  observe: (event: string) => void = () => {},
) {
  let state: State = "idle";
  let handle: ReturnType<BannerSdk["attach"]> | undefined;
  let timeout: number | undefined;
  let closed = false;
  function report(next: State) {
    if (closed || state === next) return;
    state = next;
    update(next);
  }
  function destroy() {
    try {
      handle?.destroy();
    } catch {
      /* A broken host must not interrupt navigation. */
    }
    handle = undefined;
    target.replaceChildren();
  }
  function stop(reason: "failed" | "unavailable" | "unsupported" | "disposed") {
    if (closed) return;
    if (reason === "failed" || reason === "unavailable")
      retryAfter.set(config.group, Date.now() + 60000);
    if (reason !== "disposed") report(reason);
    closed = true;
    document.removeEventListener("visibilitychange", start);
    window.clearTimeout(timeout);
    destroy();
  }
  function attach() {
    if (closed || document.hidden || state !== "ready") return;
    document.removeEventListener("visibilitychange", start);
    timeout = window.setTimeout(() => stop("failed"), 15000);
    try {
      handle = sdk.attach(config.group, target, {
        onAdRendered: () => {
          window.clearTimeout(timeout);
          report("displayed");
        },
        onAdImpression: () => {
          if (!closed) observe("onAdImpression");
        },
        onAdViewable: () => {
          if (!closed) observe("onAdViewable");
        },
        onAdFailedToRender: ({ error }) => {
          if (closed) return;
          stop("failed");
          if (error.code === 1005) retryAfter.set(config.group, Infinity);
        },
        onNoFill: () => stop("unavailable"),
      });
      // Some bridges report a failure synchronously before returning the handle.
      if (closed) destroy();
    } catch {
      stop("failed");
    }
  }
  async function start() {
    if (closed || document.hidden) return;
    if (state === "ready") return attach();
    if (state !== "idle") return;
    try {
      if (!sdk.supported(config.environment)) return stop("unsupported");
      report("loading");
      await sdk.initialize();
      if (closed) return;
      report("ready");
      attach();
    } catch {
      stop("failed");
    }
  }
  if ((retryAfter.get(config.group) ?? 0) > Date.now()) {
    report("unavailable");
    return () => stop("disposed");
  }
  // Do not attach a new slot for a transient tab or a rapidly reopened dialog.
  const task = window.setTimeout(() => {
    document.addEventListener("visibilitychange", start);
    void start();
  }, 200);
  return () => {
    window.clearTimeout(task);
    stop("disposed");
  };
}
