import { defineConfig } from "vite";
import ssl from "@vitejs/plugin-basic-ssl";
export default defineConfig(({ mode }) => ({
  base: "./",
  cacheDir: "node_modules/.vite-" + mode,
  optimizeDeps: { exclude: ["three"] },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/video/**",
        "**/*.mp4",
      ],
    },
  },
  plugins: mode === "vr" ? [ssl()] : [],
}));
