import { productionAds } from "../../../release.json";
export type Placement = "home" | "income";
export type BannerConfig = {
  placement: Placement;
  group: string;
  environment: "test" | "production";
};

export function bannerFor(placement: string): BannerConfig | null {
  // Keep both test and live inventory out of ordinary release builds.
  if (import.meta.env.MODE === "production") return null;
  const live = import.meta.env.MODE === "ad-live";
  if (live && !productionAds) return null;
  return selectBanner(placement, {
    DEV: import.meta.env.DEV,
    MODE: import.meta.env.MODE,
    VITE_ADS_ENABLED: import.meta.env.VITE_ADS_ENABLED,
    VITE_ADS_MODE: import.meta.env.VITE_ADS_MODE,
    VITE_ADS_HOME_GROUP: live ? import.meta.env.VITE_ADS_HOME_GROUP : undefined,
    VITE_ADS_INCOME_GROUP: live
      ? import.meta.env.VITE_ADS_INCOME_GROUP
      : undefined,
    VITE_ADS_LIVE_APPROVED: live
      ? import.meta.env.VITE_ADS_LIVE_APPROVED
      : undefined,
  });
}

export function selectBanner(
  placement: string,
  env: Pick<ImportMetaEnv, "DEV" | "MODE"> & {
    VITE_ADS_ENABLED?: string;
    VITE_ADS_MODE?: string;
    VITE_ADS_HOME_GROUP?: string;
    VITE_ADS_INCOME_GROUP?: string;
    VITE_ADS_LIVE_APPROVED?: string;
  },
): BannerConfig | null {
  if (
    env.VITE_ADS_ENABLED !== "true" ||
    (placement !== "home" && placement !== "income")
  )
    return null;
  if (env.VITE_ADS_MODE === "test" && (env.DEV || env.MODE === "ad-test"))
    return { placement, environment: "test", group: "ait-ad-test-banner-id" };
  if (
    env.DEV ||
    env.MODE !== "ad-live" ||
    env.VITE_ADS_LIVE_APPROVED !== "true" ||
    env.VITE_ADS_MODE !== "production"
  )
    return null;
  const group = (
    placement === "home" ? env.VITE_ADS_HOME_GROUP : env.VITE_ADS_INCOME_GROUP
  )?.trim();
  if (!group || /\s|^ait-ad-test-/i.test(group)) return null;
  return { placement, environment: "production", group };
}
