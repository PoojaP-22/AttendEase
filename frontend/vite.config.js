import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "injectManifest",
      srcDir: "src/sw",
      filename: "service-worker.js",
      manifest: false,
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png", "manifest.json"],
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,png,svg,json,woff2}"],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
