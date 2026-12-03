import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths so the build also works inside the Tauri wrapper (M4).
  base: "./",
  server: { port: 5173, strictPort: true },
  build: { target: "es2022" },
});
