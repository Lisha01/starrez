import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      // Enable the service worker in dev too, so offline is demoable on `npm run dev`.
      devOptions: { enabled: true, type: "module" },
      includeAssets: ["icon.svg"],
      manifest: {
        name: "StarRez Mobile Inspections",
        short_name: "Inspections",
        description: "Field-inspection task queue for Resident Advisors.",
        theme_color: "#0f2a4a",
        background_color: "#0f2a4a",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        navigateFallback: "/index.html",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
