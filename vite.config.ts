import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";
// @ts-expect-error type error without @types/node package
import { execSync } from "node:child_process";
// @ts-expect-error type error without @types/node package
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

/** From the last commit, not the build: prices are rebuilt daily without a new version. */
function versionDate(): string {
  try {
    return String(execSync("git log -1 --format=%cI")).trim();
  } catch {
    return "";
  }
}
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isGitHubPages =
    mode === "pages" || process.env.GITHUB_PAGES === "true";
  // GitHub Pages serves a project from a folder named after its repository
  const repository = process.env.GITHUB_REPOSITORY?.split("/")[1];
  const base = isGitHubPages ? `/${repository ?? "Workstation"}/` : "/";

  return {
    base,
    define: { __VERSION_DATE__: JSON.stringify(versionDate()) },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        // main.tsx does it, so visitors of the public page don't download the app
        injectRegister: null,
        includeAssets: ["favicon.svg", "apple-touch-icon.png"],
        manifest: {
          name: "Workstation",
          short_name: "Workstation",
          description:
            "Local-first personal workstation for desktop (Tauri) and iPhone/iPad (PWA).",
          theme_color: "#141414",
          background_color: "#141414",
          display: "standalone",
          orientation: "any",
          scope: base,
          start_url: base,
          icons: [
            {
              src: "pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: "pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
            },
            {
              src: "pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,mjs,css,html,svg,png,ico,woff2}"],
          // Only for those who open a PDF, see below
          globIgnores: ["**/node_modules/**", "assets/PdfReader-*", "assets/pdfEngine-*", "assets/pdf.worker*"],
          navigateFallback: `${base}index.html`,
          // Pictures seen once stay available offline
          runtimeCaching: [
            {
              // The PDF viewer and the fonts some PDFs need: fetched with the first PDF, then also there offline
              urlPattern: /\/assets\/((PdfReader|pdfEngine|pdf\.worker)[^/]*|[^/]+\.(bcmap|pfb|ttf)|(jbig2|openjpeg|qcms_bg)[^/]*\.wasm)$/,
              handler: "CacheFirst",
              options: { cacheName: "pdf-viewer", expiration: { maxEntries: 60 } },
            },
            {
              // The barcode scanner: fetched when it's first opened, then also there offline
              urlPattern: /\/assets\/zxing_reader-[^/]+\.wasm$/,
              handler: "CacheFirst",
              options: { cacheName: "scanner", expiration: { maxEntries: 2 } },
            },
            {
              urlPattern:
                /^https:\/\/(assets\.tcgdex\.net|cards\.scryfall\.io|tcgplayer-cdn\.tcgplayer\.com)\//,
              handler: "CacheFirst",
              options: {
                cacheName: "card-images",
                expiration: { maxEntries: 1500, purgeOnQuotaError: true },
              },
            },
            {
              urlPattern:
                /^https:\/\/(s4\.anilist\.co|i\.scdn\.co|mosaic\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com|shared\.fastly\.steamstatic\.com|assets-bucket\.deadlock-api\.com|api\.deadlock-api\.com\/v1\/assets\/ranks\/\d)\//,
              handler: "CacheFirst",
              options: {
                cacheName: "covers",
                expiration: { maxEntries: 600, purgeOnQuotaError: true },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        // Adding the public page to a Home Screen shouldn't install the app
        name: "public-page-without-manifest",
        enforce: "post",
        transformIndexHtml: {
          order: "post",
          handler: (html, { path }) =>
            path.includes("/me/") ? html.replace(/<link rel="manifest"[^>]*>/, "") : html,
        },
      },
    ],

    build: {
      rolldownOptions: {
        input: {
          main: fileURLToPath(new URL("./index.html", import.meta.url)),
          me: fileURLToPath(new URL("./me/index.html", import.meta.url)),
        },
        output: {
          // Libraries change far less often than app code, so cache them apart
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 2 },
              { name: "motion", test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/, priority: 1 },
              { name: "ui", test: /node_modules[\\/](@radix-ui|radix-ui|@floating-ui|cmdk)[\\/]/, priority: 1 },
            ],
          },
        },
      },
    },

    // Vite options tailored for Tauri development
    clearScreen: false,
    server: {
      port: 1420,
      strictPort: true,
      host: host || false,
      hmr: host
        ? {
            protocol: "ws",
            host,
            port: 1421,
          }
        : undefined,
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
  };
});
