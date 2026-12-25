import {
  Ads,
  Environment,
  type BannerSlotCallbacks,
  type AttachBannerResult,
} from "@apps-in-toss/web-framework";
import type { BannerConfig } from "./config";

export interface BannerSdk {
  supported(mode: BannerConfig["environment"]): boolean;
  initialize(): Promise<void>;
  attach(
    group: string,
    target: HTMLElement,
    callbacks: BannerSlotCallbacks,
  ): AttachBannerResult;
}

let initialization: Promise<void> | undefined;
export const tossBanners: BannerSdk = {
  supported(mode) {
    const runtime = Environment.environment;
    const mock =
      import.meta.env.DEV && mode === "test" && runtime === "sandbox";
    const native =
      runtime === "toss" &&
      Environment.isMinVersionSupported({ ios: "5.241.0", android: "5.241.0" });
    return (
      (native || mock) &&
      Ads.initializeBanner.isSupported() &&
      Ads.attachBanner.isSupported()
    );
  },
  initialize() {
    // Share one attempt across tabs. A failed SDK stays off until the next app launch.
    return (initialization ??= new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(reject, 10000);
      function finish(done: () => void) {
        window.clearTimeout(timer);
        done();
      }
      try {
        Ads.initializeBanner({
          callbacks: {
            onInitialized: () => finish(resolve),
            onInitializationFailed: () => finish(reject),
          },
        });
      } catch {
        finish(reject);
      }
    }));
  },
  attach(group, target, callbacks) {
    return Ads.attachBanner(group, target, {
      variant: "card",
      theme: "light",
      callbacks,
    });
  },
};
