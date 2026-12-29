import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL("../public", import.meta.url)),
    emptyOutDir: true,
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/auth/v1/analytics": "http://127.0.0.1:4567",
      "/api/admin/kashano": "http://127.0.0.1:4567",
      "/api/catalog": "http://127.0.0.1:4567",
      "/dashboard": "http://127.0.0.1:4567",
      "/events": "http://127.0.0.1:4567",
      "/listings": "http://127.0.0.1:4567",
      "/listing-facets": "http://127.0.0.1:4567",
      "/listing-assignments": "http://127.0.0.1:4567",
      "/analytics-push": "http://127.0.0.1:4567",
      "/divar/v1": "http://127.0.0.1:4567",
      "/buyer-matches": "http://127.0.0.1:4567",
      "/scores": "http://127.0.0.1:4567",
      "/score-details": "http://127.0.0.1:4567",
      "/score-analytics-data": "http://127.0.0.1:4567",
      "/score-workshop-data": "http://127.0.0.1:4567",
      "/scoring-scenarios": "http://127.0.0.1:4567",
      "/scoring-report": "http://127.0.0.1:4567",
      "/map-config": "http://127.0.0.1:4567",
      "/locations": "http://127.0.0.1:4567",
      "/data-quality-data": "http://127.0.0.1:4567",
    },
  },
});
