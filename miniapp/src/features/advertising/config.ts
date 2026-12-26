export type Placement = "home" | "income";
export type BannerConfig = {
  placement: Placement;
  group: string;
  environment: "test" | "production";
};

export function bannerFor(
  placement: string,
  env = import.meta.env,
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
    env.MODE !== "production" ||
    env.VITE_ADS_MODE !== "production"
  )
    return null;
  const group = (
    placement === "home" ? env.VITE_ADS_HOME_GROUP : env.VITE_ADS_INCOME_GROUP
  )?.trim();
  if (!group || /\s|^ait-ad-test-/i.test(group)) return null;
  return { placement, environment: "production", group };
}
