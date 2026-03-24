import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy only real API endpoints, not frontend files like /api.ts
      "^/api(?:/|$)": {
        target:      "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
});
