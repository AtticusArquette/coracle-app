import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { publicPages } from "./site/plugin.ts";

// `npm run dev` serves the app on :5173 with hot reload and forwards /api to the API
// container (published on :8000 by compose.override.yaml), the same split Caddy does
// in Docker.
export default defineConfig({
  // Two things in one site: the public pages (page.html, site/) and the app at /app (app.html, src/).
  appType: "mpa",
  plugins: [react(), publicPages()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:8000", "/mcp": "http://localhost:8000" },
  },
  // The Bash interpreter is one 1.3 MB file, fetched only when a terminal opens.
  build: { chunkSizeWarningLimit: 1500, rolldownOptions: { input: ["page.html", "app.html"] } },
  preview: { proxy: { "/api": "http://localhost:8000", "/mcp": "http://localhost:8000" } },
});
