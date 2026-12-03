import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  // Relative asset paths so the build also works inside the Tauri wrapper (M4).
  base: "./",
  server: { port: 5173, strictPort: true },
  build: { target: "es2022" },
  worker: { format: "es" },
  // Pre-bundle the QR reader up front; otherwise the dev server reloads the page the first time
  // the camera starts.
  optimizeDeps: { include: ["zxing-wasm/reader"] },
});
