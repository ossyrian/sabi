import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

import { copyPlugin } from "./build/copy-plugin.ts";
import { generateCopy } from "./build/generate-copy.ts";

const SERVER_URL = "http://localhost:8787";
const LARGEST_CACHED_FILE_BYTES = 4_000_000;
const UNUSED_SQLITE_BUILDS = [
  "**/mc-wa-sqlite-*",
  "**/wa-sqlite-!(async)*",
  "**/*{Opfs,OPFS,AccessHandle}*",
];

const copy = generateCopy();

const SERVER_ENGINES = /\/db\/engines\/(postgres|local)\/index\.ts$/;

export default defineConfig({
  build: { rolldownOptions: { external: SERVER_ENGINES } },
  optimizeDeps: { exclude: ["@powersync/web"] },
  worker: { format: "es" },
  server: { proxy: { "/api": SERVER_URL, "/powersync": SERVER_URL } },
  plugins: [
    copyPlugin(copy),
    svelte(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: copy.get("app_name"),
        short_name: copy.get("app_name"),
        description: copy.get("app_description"),
        display: "standalone",
        background_color: "#171412",
        theme_color: "#171412",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,wasm}"],
        globIgnores: UNUSED_SQLITE_BUILDS,
        maximumFileSizeToCacheInBytes: LARGEST_CACHED_FILE_BYTES,
      },
    }),
  ],
});
