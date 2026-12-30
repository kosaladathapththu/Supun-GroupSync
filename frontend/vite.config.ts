import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "/ui/",
  plugins: [tailwind()],
  build: { outDir: "../backend/public/ui", emptyOutDir: true },
  server: {
    proxy: { "/api": process.env.GROUPSYNC_API || "http://127.0.0.1:8000" },
  },
});
