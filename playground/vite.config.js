import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // malpy.py and the examples live outside this folder
  server: { fs: { allow: [".."] } },
  worker: { format: "es" },
});
