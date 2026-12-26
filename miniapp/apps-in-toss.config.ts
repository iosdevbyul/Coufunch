import { defineConfig } from "@apps-in-toss/web-framework/config";

import { appName } from "./release.json";

export default defineConfig({
  appName,
  navigationBar: { withTitle: true },
  permissions: [],
  webBundleDir: "dist",
});
