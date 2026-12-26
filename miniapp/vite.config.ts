import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import aitDevtools from "@apps-in-toss/devtools/unplugin";

export default defineConfig(({ command, mode }) => ({
  plugins: [
    command === "serve" && aitDevtools.vite({ panel: mode !== "screenshots" }),
    react(),
  ],
}));
