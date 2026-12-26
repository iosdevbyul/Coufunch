import { afterEach, expect, it, vi } from "vitest";
import {
  selectBanner,
  bannerFor,
  type BannerConfig,
} from "../src/features/advertising/config";
import { connectBanner } from "../src/features/advertising/lifecycle";
import { tossBanners, type BannerSdk } from "../src/features/advertising/sdk";
import type { BannerSlotCallbacks } from "@apps-in-toss/web-framework";

const bridge = vi.hoisted(() => ({
  runtime: "toss",
  version: true,
  init: vi.fn(),
  attach: vi.fn(),
}));
vi.mock("@apps-in-toss/web-framework", () => ({
  Environment: {
    get environment() {
      return bridge.runtime;
    },
    isMinVersionSupported: () => bridge.version,
  },
  Ads: {
    initializeBanner: Object.assign(bridge.init, { isSupported: () => true }),
    attachBanner: Object.assign(bridge.attach, { isSupported: () => true }),
  },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  bridge.version = true;
  bridge.runtime = "toss";
});

it("requires opt-in and separates production, QA and development builds", () => {
  const prod = {
    ...import.meta.env,
    DEV: false,
    MODE: "production",
    VITE_ADS_ENABLED: "true",
    VITE_ADS_LIVE_APPROVED: "true",
    VITE_ADS_MODE: "production",
    VITE_ADS_HOME_GROUP: "",
    VITE_ADS_INCOME_GROUP: "",
  };
  expect(selectBanner("home", prod)).toBeNull();
  const configured = { ...prod, VITE_ADS_HOME_GROUP: "fixture" };
  expect(selectBanner("home", configured)).toBeNull();
  const env = { ...configured, MODE: "ad-live" };
  expect(
    selectBanner("home", { ...env, VITE_ADS_LIVE_APPROVED: "false" }),
  ).toBeNull();
  expect(selectBanner("income", env)).toBeNull();
  expect(selectBanner("home", env)?.group).toBe("fixture");
  expect(selectBanner("home", { ...env, DEV: true })).toBeNull();
  expect(
    selectBanner("home", { ...env, VITE_ADS_ENABLED: "false" }),
  ).toBeNull();
  expect(
    selectBanner("home", {
      ...env,
      VITE_ADS_HOME_GROUP: "ait-ad-test-banner-id",
    }),
  ).toBeNull();
  const qa = { ...prod, VITE_ADS_MODE: "test" };
  expect(selectBanner("home", qa)).toBeNull();
  expect(selectBanner("income", { ...qa, MODE: "ad-test" })?.group).toBe(
    "ait-ad-test-banner-id",
  );
  expect(selectBanner("settings", { ...qa, DEV: true })).toBeNull();
  expect(selectBanner("calendar", env)).toBeNull();
});

it("checks the host version and excludes sandbox production requests", () => {
  expect(tossBanners.supported("production")).toBe(true);
  bridge.version = false;
  expect(tossBanners.supported("test")).toBe(false);
  bridge.runtime = "sandbox";
  expect(tossBanners.supported("production")).toBe(false);
});
it("shares host initialization and disposes an abandoned slot before attaching", async () => {
  vi.useFakeTimers();
  const old = session(tossBanners);
  await vi.advanceTimersByTimeAsync(200);
  old.dispose();
  const next = session(tossBanners);
  await vi.advanceTimersByTimeAsync(200);
  expect(bridge.init).toHaveBeenCalledTimes(1);
  bridge.init.mock.calls[0][0].callbacks.onInitialized();
  await vi.advanceTimersByTimeAsync(0);
  expect(bridge.attach).toHaveBeenCalledTimes(1);
  expect(bridge.attach).toHaveBeenCalledWith(
    next.config.group,
    next.host,
    expect.objectContaining({ variant: "card" }),
  );
  next.dispose();
});

let count = 0;
function session(adapter?: BannerSdk, group = "fixture-" + ++count) {
  const host = document.createElement("div");
  const destroy = vi.fn();
  const update = vi.fn();
  const config: BannerConfig = {
    placement: "home",
    environment: "test",
    group,
  };
  let events: BannerSlotCallbacks = {};
  const sdk = {
    supported: vi.fn(() => true),
    initialize: vi.fn(async () => {}),
    attach: vi.fn((_: string, target: HTMLElement, c: BannerSlotCallbacks) => {
      events = c;
      target.append(document.createElement("iframe"));
      return { destroy };
    }),
  };
  const dispose = connectBanner(host, config, adapter ?? sdk, update);
  return {
    config,
    host,
    sdk,
    destroy,
    update,
    dispose,
    get events() {
      return events;
    },
  };
}
const payload = { slotId: "slot", adGroupId: "fixture", adMetadata: {} };
function visibility(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  document.dispatchEvent(new Event("visibilitychange"));
}

it("defers hidden loads, leaves refresh to Toss, and ignores late events", async () => {
  vi.useFakeTimers();
  visibility(true);
  const s = session();
  await vi.advanceTimersByTimeAsync(200);
  expect(s.sdk.initialize).not.toHaveBeenCalled();
  visibility(false);
  visibility(false);
  await vi.advanceTimersByTimeAsync(0);
  const render = () =>
    s.events.onAdRendered?.({
      ...payload,
      adMetadata: { creativeId: "", requestId: "" },
    });
  render();
  visibility(true);
  visibility(false);
  await vi.advanceTimersByTimeAsync(30000);
  expect(s.sdk.attach).toHaveBeenCalledOnce();
  expect(s.update.mock.calls.flat()).toEqual(["loading", "ready", "displayed"]);
  s.dispose();
  s.dispose();
  render();
  s.events.onNoFill?.(payload);
  expect(s.destroy).toHaveBeenCalledOnce();
  expect(s.host.childNodes).toHaveLength(0);
  expect(s.update).toHaveBeenCalledTimes(3);
});
it.each([
  "unsupported",
  "missing",
  "offline",
  "throw",
  "render",
  "no-fill",
  "timeout",
  "restricted",
])("isolates %s without automatic retries", async (kind) => {
  vi.useFakeTimers();
  const s = session();
  if (kind === "unsupported") s.sdk.supported.mockReturnValue(false);
  if (kind === "missing")
    s.sdk.supported.mockImplementation(() => {
      throw Error();
    });
  if (kind === "offline") s.sdk.initialize.mockRejectedValue(Error());
  if (kind === "throw")
    s.sdk.attach.mockImplementation(() => {
      throw Error();
    });
  if (kind === "restricted")
    s.sdk.attach.mockImplementation((_, target, c) => {
      c.onAdFailedToRender?.({
        ...payload,
        error: { code: 1005, message: "" },
      });
      target.append("partial");
      return { destroy: s.destroy };
    });
  await vi.advanceTimersByTimeAsync(201);
  if (kind === "no-fill") s.events.onNoFill?.(payload);
  if (kind === "render")
    s.events.onAdFailedToRender?.({
      ...payload,
      error: { code: 0, message: "" },
    });
  await vi.advanceTimersByTimeAsync(16000);
  expect(s.update).toHaveBeenLastCalledWith(
    kind === "unsupported"
      ? "unsupported"
      : kind === "no-fill"
        ? "unavailable"
        : "failed",
  );
  expect(s.host.childNodes).toHaveLength(0);
  s.dispose();
  if (kind === "no-fill" || kind === "restricted") {
    if (kind === "restricted") await vi.advanceTimersByTimeAsync(90000);
    const revisit = session(undefined, s.config.group);
    await vi.advanceTimersByTimeAsync(100000);
    expect(revisit.sdk.initialize).not.toHaveBeenCalled();
    revisit.dispose();
  }
  expect(s.sdk.attach.mock.calls.length).toBeLessThanOrEqual(1);
});

it("does not attach if the app goes into the background during initialization", async () => {
  vi.useFakeTimers();
  const s = session();
  let complete!: () => void;
  s.sdk.initialize.mockReturnValue(
    new Promise<void>((resolve) => {
      complete = resolve;
    }),
  );
  await vi.advanceTimersByTimeAsync(200);
  visibility(true);
  complete();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.sdk.attach).not.toHaveBeenCalled();
  visibility(false);
  expect(s.sdk.attach).toHaveBeenCalledOnce();
  s.dispose();
});

it("cancels transient mounts before requesting a slot and disposes the final handle", async () => {
  vi.useFakeTimers();
  for (let i = 0; i < 10; i++) {
    const s = session();
    await vi.advanceTimersByTimeAsync(60);
    s.dispose();
    expect(s.sdk.initialize).not.toHaveBeenCalled();
  }
  const last = session();
  await vi.advanceTimersByTimeAsync(250);
  expect(last.sdk.attach).toHaveBeenCalledOnce();
  last.dispose();
  visibility(true);
  visibility(false);
  expect(last.destroy).toHaveBeenCalledOnce();
  expect(last.sdk.attach).toHaveBeenCalledOnce();
});
it("limits the official SDK arguments to the test group, target and presentation callbacks", () => {
  const node = document.createElement("div");
  const callbacks = { onNoFill: vi.fn() };
  const id = "ait-ad-test-banner-id";
  tossBanners.attach(id, node, callbacks);
  expect(bridge.attach).toHaveBeenLastCalledWith(id, node, {
    theme: "light",
    variant: "card",
    callbacks,
  });
});

it("keeps both live placements off even with a fully populated live environment", () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("MODE", "ad-live");
  vi.stubEnv("VITE_ADS_ENABLED", "true");
  vi.stubEnv("VITE_ADS_MODE", "production");
  vi.stubEnv("VITE_ADS_LIVE_APPROVED", "true");
  vi.stubEnv("VITE_ADS_HOME_GROUP", "synthetic-home");
  vi.stubEnv("VITE_ADS_INCOME_GROUP", "synthetic-income");
  expect(bannerFor("home")).toBeNull();
  expect(bannerFor("income")).toBeNull();
});
