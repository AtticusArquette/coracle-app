import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `npm run dev` serves the app on :5173 with hot reload and forwards /api to the API
// container (published on :8000 by compose.override.yaml), the same split Caddy does
// in Docker.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:8000", "/mcp": "http://localhost:8000" },
  },
  // The Bash interpreter is one 1.3 MB file, fetched only when a terminal opens.
  build: { chunkSizeWarningLimit: 1500 },
  preview: { proxy: { "/api": "http://localhost:8000", "/mcp": "http://localhost:8000" } },
});
