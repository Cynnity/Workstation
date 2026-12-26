# My Workstation — Handoff Summary

A local-first, matte-dark Notion-style personal workstation running from a single shared frontend as both:
1. **Tauri v2 desktop app (Windows)** — reads/writes directly to a user-configured local Dropbox folder via Rust FS commands.
2. **Installable PWA (GitHub Pages)** — offline-first via Dexie.js (IndexedDB) + optional Dropbox OAuth 2.0 PKCE sync.

---

## Stack & Key Config
- **Frontend:** React 19, TypeScript 6 (`strict`, no `baseUrl`), Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **UI & Motion:** `shadcn/ui` (`radix-nova` preset, offline-bundled Geist Variable font), `motion/react`, `lucide-react`
- **Rich Text & Maps:** TipTap v2 (`StarterKit`, `TaskList`, `TaskItem`), Leaflet + free OpenStreetMap tiles (matte-dark CSS filter `.ws-dark-tiles`)
- **Storage & PWA:** Dexie.js v2 (`my-workstation-db`), `vite-plugin-pwa` (Workbox SW, `autoUpdate`), dual build modes (`/` vs `/my-workstation/`)
- **Desktop:** Tauri v2 (Rust), `src-tauri/src/lib.rs` with `read_workstation_file` & `write_workstation_file` (path-traversal guarded)
- **CI/Deploy:** `.github/workflows/deploy-pages.yml` builds `--mode pages` and deploys to GitHub Pages

> **Windows PowerShell note:** `npm.ps1` is blocked by execution policy on this machine — use `npm.cmd` and `npx.cmd`.

### Commands
```powershell
npm.cmd run dev          # Vite dev server (http://localhost:1420)
npx.cmd tsc --noEmit     # Type-check
npm.cmd run build        # Standard build for Tauri / root preview
npm.cmd run build:pages  # GitHub Pages build (/my-workstation/ base)
npm.cmd run tauri dev    # Launch Tauri desktop window (ensure port 1420 is free)
npm.cmd run tauri build  # Build standalone .exe / .msi installer
```

---

## Aesthetic & Theme Architecture
- Deep matte charcoal canvas (`#141414` / Obsidian preset `#0b0b0d`), sidebar (`#191919`), elevated cards (`#202020`), crisp `1px` hairline borders (`rgba(255,255,255,0.08)`).
- Dynamic brand accent tokens are **`--ws-accent`** and **`--ws-accent-soft`** (intentionally kept separate from shadcn's neutral `--accent` hover surface token).
- Per-tab atmospheric gradient cover banners (`CoverBanner.tsx`) fading cleanly into `var(--bg-canvas)` with overlapping icon badge and dynamic texture overlay (`grid`, `dots`, `lines`).
- Global **`⌘K` / `Ctrl+K`** Command Palette (`CommandPalette.tsx`). Note: `src/components/ui/command.tsx` was patched so `CommandDialog` wraps `{children}` inside `<Command>`.

---

## Built Modules (All Live)

1. **Homescreen + Focus Modes** (`App.tsx`, `BentoGrid.tsx`, `WidgetCard.tsx`, `FocusModeSwitcher.tsx`)
   - Customizable dense Bento Grid (`1x1`, `2x1`, `2x2`) with `motion/react` `layout` animations (add/remove/reorder/resize/reset) persisted per Focus Mode in Dexie.
   - **Focus Modes** (`Default`, `School`, `Chill`) filter sidebar tabs, shift `--ws-accent`, and swap layouts.
   - Live widgets: **Safe to Spend** (from Budget), **Focus Timer** (`25m/15m/5m` + floating cross-tab mini-pill), **Weather** (Open-Meteo), **Upcoming Anime** (AniList GraphQL with cover art & ticking countdowns), **Streak & Activity** (10-week Dexie heatmap + daily check-in), **Daily Reflection** (inline save to `pages/daily-<date>.md`), **Today's Agenda** (from Planner), **Training Split** (overall Lifter Rank from Workouts).
   - **Spotify** card is currently a styled placeholder (awaiting user's Spotify Developer Client ID for OAuth PKCE).

2. **Budget (Rocket Money–style)** (`src/components/budget/`, `src/hooks/useBudgetState.ts`, `src/lib/budget.ts`)
   - Persisted to `data/budget.json`.
   - Month switcher, inline-editable Predicted Income, auto-deducted Recurring Bills (shadcn `Switch`), hero **Safe to Spend + Daily Pace**, animated stacked allocation bar, editable Category Budgets with click-to-filter Expenses, inline Quick Expense Log, plus global **`Quick Log Expense ($)`** modal from `⌘K`.

3. **Travel Currency Converter** (`src/components/CurrencyConverter.tsx`, `src/lib/currency.ts`)
   - Accessible from the top-right `⇄` icon on every tab, the Budget `FX Converter` pill, and `⌘K`.
   - 15 travel currencies, quick denomination chips, instant swap, copy, offline fallback rates, auto-refreshing **live rates** via `https://open.er-api.com/v6/latest/USD` (chosen over Frankfurter due to CORS), and 1-click **`Log $X.XX to Budget`**.

4. **Planner & Journal (Shared Engine + TipTap Drawer)** (`src/components/workspace/`, `src/hooks/useModuleRecords.ts`)
   - Reusable **Calendar Grid**, **Gallery Grid**, **Structured Table (`Week | Month | List`)**, tag filters, search, and slide-over **TipTap Note Drawer** (`createPortal` to `document.body` so `fixed` isn't trapped by `motion.div` transforms).
   - Auto-saves structured data to `data/planner.json` / `data/journal.json` and note bodies to `pages/<id>.md`.

5. **Workouts (Liftoff-style Tracker)** (`src/components/workouts/`, `src/hooks/useWorkoutTracker.ts`, `src/lib/exercises.ts`, `src/lib/ranks.ts`)
   - Persisted to `data/workouts-pro.json`.
   - **49 commercial gym exercises** + custom exercise creator, **6 pre-made templates** (*Push, Pull, Legs, Upper, Lower & Core, Arms & Shoulders*), plus **Save Active Workout as Template**.
   - Live session logger (weight/reps/sets, `PR` flame detection, `90s` rest timer, **editable/pausable/endable workout timer**), **Floating Workout + Rest Mini-Pill** across tabs, and **Barbell Plate Calculator** (`lb`/`kg` visual Olympic bar sleeve).
   - Dual **anterior/posterior anatomical SVG Muscle Map** (`MuscleMap.tsx`) covering 17 muscle groups in highlight or rank-heatmap mode.
   - **7-tier Liftoff-style Rank ladder** (`Bronze` → `Champion`, divisions `I/II/III`) calculated from Epley estimated 1RM normalized to editable bodyweight (`lb`/`kg`).

6. **Japan Trip (Wanderlog-style)** (`src/components/trip/`, `src/hooks/useJapanTrip.ts`, `src/lib/tripParser.ts`, `src/lib/tripIcs.ts`)
   - Persisted to `data/japan-trip.json`.
   - Live matte-dark **Leaflet + OpenStreetMap** map (switched from CARTO because CARTO returned `"API KEY REQUIRED"` tiles) with day-colored numbered pins, dashed route polylines, dark popups with Google Maps links, `fitBounds`, and smooth `flyTo` on stop click.
   - Collapsible Day accordions, Day filter pills, reorder/delete/visited toggle, inline add day/stop with automatic **OpenStreetMap Nominatim** GPS lookup (`countrycodes=jp`), **Dual `Local ↔ Tokyo JST` Clock**, and **`.ics` Calendar Export**.
   - **Gemini `.txt` Importer** (`TripImportDialog.tsx`) with one-click **`Copy Gemini Prompt`**, file upload or paste, pipe-delimited + natural bullet parser, 55+ built-in Japan landmark coords fallback, live preview, and Replace/Append toggle.
   - Dedicated **Trip Budget (`¥` + `$`)** synced with the cached FX rate.

7. **Sync, APIs & Data Hub** (`src/components/SyncSettingsDialog.tsx`, `src/lib/dropbox.ts`, `src/lib/storage.ts`, `src/lib/liveApis.ts`)
   - Clickable bottom-left sidebar badge (`IndexedDB` / `Tauri FS`) or `⌘K`.
   - Weather city selector (Open-Meteo Geocoding), portable **Export / Restore full `.json` backup**, **Dropbox OAuth 2.0 PKCE** flow, and **Tauri Local Dropbox Folder** path config.

8. **Mobile PWA Polish**
   - `MobileBottomBar.tsx` thumb-friendly bottom nav (`< 768px`), `inputMode="decimal" / "numeric"` on numeric fields, and `React.lazy()` code-splitting plus separate `react` / `motion` / `ui` vendor chunks (`index.js` is about `308 KB` / `96 KB` gzip).

---

## Known Polish Opportunities (Great Areas for Review)
1. **Live Spotify OAuth 2.0 PKCE** + global auto-hiding *"Now Playing"* mini-pill (currently a styled placeholder widget).
2. **Custom Focus Mode Creator** (UI to create/edit/delete Focus Modes, pick tabs & custom accent).
3. **Budget & Workouts Extras:** Spend breakdown chart / CSV import; per-exercise 1RM sparkline charts; editing past completed workouts.
4. **Japan Trip Extras:** Flights / hotels / confirmation-code pinned card strip above Day 1; offline map tile caching strategy; edit existing stop details (not just add/delete/reorder).
5. **Markdown vs HTML in `pages/<id>.md`:** TipTap currently reads/writes HTML via `getHTML()`; converting cleanly to/from real Markdown (e.g. `tiptap-markdown` or Turndown/Marked) would make Dropbox `.md` files cleaner in external editors like Obsidian.
6. **Desktop/PWA Sync Two-Way Merge:** `syncAllToDropbox()` currently uploads local files (`overwrite`); adding timestamp/conflict-aware pull-and-merge would make true two-way multi-device sync airtight.
7. **Installer icons:** `productName` is now `Workstation`; custom app icons are still to do.

---

## Conventions Worth Knowing
- **Destructive actions** go through `useConfirm()` (`src/components/ConfirmDialog.tsx`).
- **Editable numbers** in the workout logger use `NumberInput`, which allows an empty field while typing.
- **Row actions** use the `reveal-on-hover` utility, so they stay visible on touch screens.
- **Colors:** use `text-ink-muted`, `bg-canvas`, `bg-sidebar` and `bg-card` instead of hex values, so the Obsidian preset applies.
- **Backups** leave out device-only settings such as Dropbox tokens and the local folder path.
- **Predicted Income** carries forward from the latest earlier month until a month has its own value.
- **Desktop folder:** connecting one keeps files already in it and copies in only what is missing.
- **CSP:** `src-tauri/tauri.conf.json` lists the allowed hosts. Add new API or image hosts there, or they fail only in the desktop app.
