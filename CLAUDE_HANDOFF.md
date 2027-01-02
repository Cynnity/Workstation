# My Workstation — Handoff Summary

A local-first, matte-dark Notion-style personal workstation running from a single shared frontend as both:
1. **Tauri v2 desktop app (Windows)** — keeps data in IndexedDB and syncs both ways with a user-chosen local Dropbox folder via Rust FS commands.
2. **Installable PWA (GitHub Pages)** — offline-first via Dexie.js (IndexedDB) + optional two-way Dropbox sync (OAuth 2.0 PKCE).

---

## Stack & Key Config
- **Frontend:** React 19, TypeScript 6 (`strict`, no `baseUrl`), Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **UI & Motion:** `shadcn/ui` (`radix-nova` preset, offline-bundled Geist Variable font), `motion/react`, `lucide-react`
- **Rich Text & Maps:** TipTap v3 (`StarterKit`, `TaskList`, `TaskItem`, `@tiptap/markdown`), Leaflet with an OpenFreeMap vector layer (MapLibre), falling back to OpenStreetMap image tiles (`.ws-dark-tiles`) without WebGL 2
- **Storage & PWA:** Dexie.js (`my-workstation-db`), `vite-plugin-pwa` (Workbox SW, `autoUpdate`), dual build modes (`/` vs `/<repository name>/`, `/Workstation/` by default)
- **Desktop:** Tauri v2 (Rust), `src-tauri/src/lib.rs` with commands to list, read, write and delete workstation files (path-traversal guarded; writes and deletes are refused if the file changed since it was read)
- **CI/Deploy:** `.github/workflows/deploy-pages.yml` runs the tests, builds `--mode pages` and deploys to GitHub Pages on every push to `main`

> **Windows PowerShell note:** `npm.ps1` is blocked by execution policy on this machine — use `npm.cmd` and `npx.cmd`.

### Commands
```powershell
npm.cmd run dev          # Vite dev server (http://localhost:1420)
npx.cmd tsc --noEmit     # Type-check
npm.cmd test             # Vitest unit tests (Rust tests: cargo test --lib in src-tauri)
npm.cmd run build        # Standard build for Tauri / root preview
npm.cmd run build:pages  # GitHub Pages build (/Workstation/ base)
npm.cmd run tauri dev    # Launch Tauri desktop window (ensure port 1420 is free)
npm.cmd run tauri build  # Build standalone .exe / .msi installer
```

---

## Aesthetic & Theme Architecture
- Deep matte charcoal canvas (`#141414` / Obsidian preset `#0b0b0d`), sidebar (`#191919`), elevated cards (`#202020`), crisp `1px` hairline borders (`rgba(255,255,255,0.08)`).
- Dynamic brand accent tokens are **`--ws-accent`** and **`--ws-accent-soft`** (intentionally kept separate from shadcn's neutral `--accent` hover surface token).
- **Themes** (`src/hooks/useTheme.ts`, `src/index.css`): Light, Charcoal, Obsidian, Black & purple (`violet`, with a purple accent while the accent is Auto) and Match device. The resolved theme is on `<html data-surface>`; `public/theme.js` sets it before the first paint. `App.tsx` sets `--ws-accent-base`, and the CSS derives `--ws-accent` from it so it stays readable on either kind of surface.
- Per-tab atmospheric gradient cover banners (`CoverBanner.tsx`) fading cleanly into `var(--bg-canvas)` with overlapping icon badge and dynamic texture overlay (`grid`, `dots`, `lines`).
- Global **`⌘K` / `Ctrl+K`** Command Palette (`CommandPalette.tsx`). Note: `src/components/ui/command.tsx` was patched so `CommandDialog` wraps `{children}` inside `<Command>`. It also takes **quick adds in plain English** (`src/lib/quickAdd.ts`): “gym tomorrow 6pm”, “$14 ramen”, “¥1200 ramen”, “note: an idea”.

---

## Built Modules (All Live)

1. **Homescreen + Focus Modes** (`App.tsx`, `BentoGrid.tsx`, `WidgetCard.tsx`, `FocusModeSwitcher.tsx`)
   - Customizable dense Bento Grid (`1x1`, `2x1`, `2x2`) with `motion/react` `layout` animations (add/remove/reorder/resize/reset) persisted per Focus Mode in `data/layouts.json` (`src/lib/workspaceFiles.ts`). Raise `LAYOUT_SEED_VERSION` and extend `upgradeModes` to add a new widget to layouts people already have.
   - **Focus Modes** (`Default`, `School`, `Chill`) filter sidebar tabs, shift `--ws-accent`, and swap layouts.
   - Live widgets: **Safe to Spend** (from Budget), **Focus Timer** (`25m/15m/5m` + floating cross-tab mini-pill), **Weather** (Open-Meteo), **Anime** (followed shows first, `src/components/anime/`), **Habits**, **Countdowns**, **Card collection**, **Streak & Activity** (10-week heatmap + daily check-in), **Daily Reflection** (inline save to `pages/daily-<date>.md`), **Today's Agenda** (from Planner), **Training Split** (overall Lifter Rank from Workouts).
   - **Anime** (`src/lib/anilist.ts`, `useAnimeShows.ts`, `data/anime.json`): follow shows and count watched episodes. Air dates are cached on the device. A message appears when an episode airs while the app is open, or at the next launch within a day.
   - **Spotify** (`src/components/music/`, `src/lib/spotify.ts`, `data/music.json`): pinned links play in Spotify's embedded player (`MusicDock.tsx`) without an account connection. `NowPlayingPill.tsx` shows the current song wherever the Home card is not on screen. Now playing and controls need Premium and the user's own Client ID (PKCE, no secret). Tokens stay on each device (`SPOTIFY_AUTH_KEY`).
   - **Habits and countdowns** (`src/lib/life.ts`, `data/habits.json`, `data/countdowns.json`). The trip's start is added to the countdowns automatically.
   - **Focus sounds** (`src/lib/focusSound.ts`) are generated with Web Audio, so they need no files or network.
   - **Search** in `⌘K` (`src/lib/searchAll.ts`) covers tasks, notes' titles, expenses, trip stops, cards and more.

   - **Today** (`src/components/today/`, `src/lib/today.ts`): tasks, what's left to spend, suggested workout, trip countdown and the weekly recap.

   - **My Hub** (`src/components/hub/`, `src/lib/hub.ts`, `data/hub.json`): links by section with a search box, class schedule, wish list (can become a savings goal) and a final grade calculator. Link tiles are letters, so no site or icon service is contacted. No passwords are stored here on purpose; Bitwarden is a suggested link.
   - **My page** (`me/index.html`, `src/me/`, `src/lib/me.ts`): the public page people get. It has no React and no access to the workspace; its content travels in the link after `#`, so nothing is uploaded and the site can't see it. `toPage` is the only thing that decides what gets out. The order in `encodePage`, the keys of `SOCIALS` and the order of `LOOKS` are a format: old links must keep working. Optionally `public/me/me.json` with `{ "page": "<text after #>" }` gives the bare `/me/` address a page.
   - **Short links** (`ShortLink.tsx`, `publishUrl` in `src/lib/me.ts`, `shortLinks` in `vite.config.ts`): each `public/me/p/<name>.json` with `{ "page": "<code>" }` gets its own address `/<name>/` in the build. The app has no write access: it opens GitHub's new-file page filled in, and compares what's online with the current page. The user's main way to add or change one is there, but a code they send can also be committed directly.
   - **Coming up** (`src/lib/upcoming.ts`, `UpcomingWidget.tsx`): first on Home; shifts, tasks, countdowns and the next payday. `pickUpcoming` always keeps the next shift in view.
   - The order of `SHAPES` and `BACKDROPS` and the picture codes made by `artCode` belong to the same format. `MePreview.tsx` shows the real page in a frame while editing.
   - A crash in one section is caught by `SectionBoundary.tsx`; the rest of the app keeps working.
   - **Guest Wi-Fi**: stored in `data/hub.json` and shown as a QR code only inside the app. Never add it to `toPage`.
   - **Updates** (`src/lib/appUpdate.ts`): the service worker takes over by itself, then a toast offers Reload. The version number comes from `src/config/changelog.ts`; the date next to it under Sync is that of the last commit, so the daily price build isn't announced as a new version. The first launch of a new version offers What's new once (`useWhatsNew.ts`).
   - **Canvas** (`src/lib/canvasImport.ts`): the user picks the `.ics` file of their Canvas calendar feed, because Canvas doesn't let other sites fetch it. Tasks get an id from the event's UID, so importing again updates dates and never duplicates.

2. **Budget (Rocket Money–style)** (`src/components/budget/`, `src/hooks/useBudgetState.ts`, `src/lib/budget.ts`)
   - Persisted to `data/budget.json`.
   - Month switcher, inline-editable Predicted Income, auto-deducted Recurring Bills (shadcn `Switch`), hero **Safe to Spend + Daily Pace**, animated stacked allocation bar, editable Category Budgets with click-to-filter Expenses, inline Quick Expense Log, plus global **`Quick Log Expense ($)`** modal from `⌘K`.
   - **Spending by month** chart (`SpendingTrendCard.tsx`) and **bank CSV import** (`CsvImportDialog.tsx`, `src/lib/csvImport.ts`): guesses columns, date order, sign and categories, and unticks likely duplicates.
   - **Savings goals** (`SavingsGoalsCard.tsx`) are separate from the monthly budget.

3. **Travel Currency Converter** (`src/components/CurrencyConverter.tsx`, `src/lib/currency.ts`)
   - Accessible from the top-right `⇄` icon on every tab, the Budget `FX Converter` pill, and `⌘K`.
   - 15 travel currencies, quick denomination chips, instant swap, copy, offline fallback rates, auto-refreshing **live rates** via `https://open.er-api.com/v6/latest/USD` (chosen over Frankfurter due to CORS), and 1-click **`Log $X.XX to Budget`**.

4. **Planner & Journal (Shared Engine + TipTap Drawer)** (`src/components/workspace/`, `src/hooks/useModuleRecords.ts`)
   - Reusable **Calendar Grid**, **Gallery Grid**, **Structured Table (`Week | Month | List`)**, tag filters, search, and slide-over **TipTap Note Drawer** (`createPortal` to `document.body` so `fixed` isn't trapped by `motion.div` transforms).
   - Auto-saves structured data to `data/planner.json` / `data/journal.json` and note bodies to `pages/<id>.md` as Markdown. Notes saved as HTML by older versions are converted when read (`src/lib/legacyNotes.ts`).
   - Planner tasks can have a time, a **repeat rule** (`src/lib/recurrence.ts`) and a **reminder** (`src/lib/reminders.ts`, `useReminders.ts`). Finishing a repeating task adds the next one with an id derived from the series and date, so two devices can't add it twice. Reminders only fire while the app is open; there is no push server.

5. **Workouts (Liftoff-style Tracker)** (`src/components/workouts/`, `src/hooks/useWorkoutTracker.ts`, `src/lib/exercises.ts`, `src/lib/ranks.ts`)
   - Persisted to `data/workouts-pro.json`.
   - **49 commercial gym exercises** + custom exercise creator, **6 pre-made templates** (*Push, Pull, Legs, Upper, Lower & Core, Arms & Shoulders*), plus **Save Active Workout as Template**.
   - Live session logger (weight/reps/sets, `PR` flame detection, `90s` rest timer, **editable/pausable/endable workout timer**), **Floating Workout + Rest Mini-Pill** across tabs, and **Barbell Plate Calculator** (`lb`/`kg` visual Olympic bar sleeve).
   - Dual **anterior/posterior anatomical SVG Muscle Map** (`MuscleMap.tsx`) covering 17 muscle groups in highlight or rank-heatmap mode.
   - **Strength chart** per exercise in the Library, last session's numbers under each set, and **editing past workouts** (`src/lib/workoutStats.ts`), which recalculates totals, PRs and personal bests.
   - **7-tier Liftoff-style Rank ladder** (`Bronze` → `Champion`, divisions `I/II/III`) calculated from Epley estimated 1RM normalized to editable bodyweight (`lb`/`kg`).

6. **Trips (Wanderlog-style)** (`src/components/trip/`, `src/hooks/useTrips.tsx`, `src/hooks/useTrip.ts`, `src/lib/trips.ts`, `src/lib/tripPlace.ts`, `src/lib/tripParser.ts`, `src/lib/tripIcs.ts`). The tab id is still `japan`.
   - **Files**: the Japan trip stays in `data/japan-trip.json`, unchanged. Every other trip is `data/trip-<id>.json` with the same shape plus optional `country`, `currency` and `timeZone` (missing means Japan). `data/trips.json` is only the list (name, dates, color, `deletedAt`); `missingEntries` rebuilds it from the trip files. `costJpy`, `amountJpy` and `jpyPerUsd` keep their names and mean the trip's own currency.
   - **One `TripSlot` per trip** in `useTrips.tsx`, each with its own `useTrip(fileName)`, so a trip can never save into another trip's file. `activeTripId` picks the trip that is on now, else the next one; Today, search, quick add and the countdown use it.
   - **`useTripPlace()`** (`tripPlaceContext.tsx`) gives the trip screens the currency, rounding and clock. Don't write yen or Tokyo into a trip component. Phrases, Japanese cards and the offline map show only for Japan.
   - To-dos of another trip have ids starting with `taskPrefix(tripId)`; shopping items carry an optional `tripId` (missing means Japan).
   - Live matte-dark **Leaflet + OpenFreeMap** map with day-colored numbered pins, dashed route polylines, dark popups with Google Maps links, `fitBounds`, and smooth `flyTo` on stop click.
   - Collapsible Day accordions, Day filter pills, reorder/edit/move/delete/visited toggle, inline add day/stop with automatic **OpenStreetMap Nominatim** GPS lookup (`countrycodes=jp`), **Dual `Local ↔ Tokyo JST` Clock**, and **`.ics` Calendar Export**.
   - **Itinerary importer** (`TripImportDialog.tsx`) with one-click **`Copy Gemini Prompt`**, file upload or paste, pipe-delimited + natural bullet parser, 55+ built-in Japan landmark coords fallback, live preview with warnings (missing dates, guessed map positions), Replace/Append, and Undo. The format is in `GEMINI_PROMPT_TEMPLATE`: stop lines may end with a Japanese name and address, and `BOOKING |`, `PACK |`, `TASK |` (planner, tag Travel), `EXPENSE |` (money already paid, `src/lib/tripExpenses.ts`: `$` amounts stay in dollars, importing again updates them, entries logged by hand win), `BUDGET |` (USD per category, shown in `CategoryBudgets.tsx`; `src/lib/tripBudget.ts` counts sightseeing and activities as Fun) and `NOTE |` (trip notes) lines are also read. Dated days without stops are kept as open days. `src/lib/tripExport.ts` writes the same format; importing an export without edits must change nothing (`tripExport.test.ts`), so a new field in the format goes into both. Trip dates follow the device's clock; stops outside Japan don't frame the map, and export to calendars as all-day. Never commit a real itinerary: the repo is public.
   - **Bookings** strip with flights, hotels and confirmation codes (`TripBookings.tsx`), included in the `.ics` export.
   - **Save map offline** (`src/lib/offlineMap.ts`, `mapTiles.ts`): downloads the area around each stop into the Cache API. Keep within the [OpenFreeMap terms](https://openfreemap.org/tos/): started by the user, at most 3,000 tiles and 50 MB, 4 requests at a time. OpenStreetMap's own tiles may not be downloaded in bulk.
   - **Shopping list** (`ShoppingList.tsx`, `useShopping.ts`, `src/lib/shopping.ts`, `data/shopping.json`): an item counts as bought when the trip has an expense with the id `jpx-shop-<item id>`. Nothing else records it, so two devices can't log it twice and deleting the expense puts the item back. Photos are files of their own (`data/shopping-photo-<id>.json`, through `src/lib/pictures.ts`, which tickets use too).
   - **Day** view (`TravelDay.tsx`, `src/lib/travel.ts`): next stop, directions, hotel, yen logging and phrases. During the trip (Tokyo dates) the app opens here. **Japanese cards** (`JapaneseCard.tsx`) are large black-on-white text; `nameJa` / `addressJa` on stops and bookings are looked up in OpenStreetMap when the user asks, one per second, and saved for offline use.
7. **Cards** (`src/components/cards/`, `src/hooks/useCardCollection.ts`, `src/lib/cards.ts`, `src/lib/cardSources.ts`)
   - Collection, wishlist and one total per day in `data/cards.json` (synced). Prices are in the `cards.prices` setting on each device and never synced; they refresh when older than 12 hours.
   - **Quick add** (`QuickAddDialog.tsx`, `useStagedCards.ts`, `cardImport.ts`): typed numbers and files from other apps go into a list (`cards.staged` setting) that is checked before it is added. `lookupCards` in `cardSources.ts` finds them by set and number.
   - Today's total is only recorded after an edit or price refresh made on this device. Recording it in response to synced data would make two devices correct each other forever.
   - Sources: TCGdex (Pokémon) and Scryfall (Magic) from the browser. Riftbound comes from TCGCSV, which asks apps not to call it from visitors' browsers, so `scripts/riftbound-prices.mjs` builds `public/prices/riftbound.json` (git-ignored) in the Pages workflow, once a day. Run the script once to have Riftbound cards in local development.
   - **Packing** list (`PackingList.tsx`) with a starter list.
   - Dedicated **Trip Budget (`¥` + `$`)** synced with the cached FX rate.

8. **Games** (`src/components/games/`, `src/hooks/useGames.ts`, `src/lib/deadlock.ts`, `src/lib/games.ts`)
   - Library and the connected Deadlock account in `data/games.json` (synced). Matches, hero names and prices are cached per device in settings and never synced.
   - Match data: `api.deadlock-api.com` (open, no key, some matches missing). Statlocker's own API needs a private key, which a public web app can't hold, so it is only linked to. Riot games need a key and a server, so they are added by name.
   - Search and prices: CheapShark. Covers: Steam's CDN; only those are cached for offline use, other shops don't allow it.
   - The rank shows on the public page only when `showDeadlock` is ticked. That page then asks the API itself, so visitors see current numbers.

9. **Your year** (`src/lib/yearRecap.ts`, `src/components/today/YearRecap.tsx`): opened from the weekly review on Today; pages without data are left out. In January it shows the year before.

10. **Sync, APIs & Data Hub** (`src/components/SyncSettingsDialog.tsx`, `src/lib/dropbox.ts`, `src/lib/storage.ts`, `src/lib/liveApis.ts`)
   - Clickable bottom-left sidebar badge showing the sync state, or `⌘K`.
   - **Two-way sync** (`src/lib/sync/`): IndexedDB is always the working copy. `engine.ts` compares each file with the last version both sides agreed on (`syncBases` table) and `merge.ts` merges JSON by record id. If a note was changed in the same place on both sides, both versions are kept. Runs shortly after a save, on focus, when back online and every 2 minutes.
   - The Dropbox app needs the scopes `files.metadata.read`, `files.content.read` and `files.content.write`. Everything under `data/` and `pages/` is synced, including layouts and the activity log (counts per device, added together). Theme, active Focus Mode, weather city, card prices and sign-ins stay on each device.
   - **Shifts** (Budget > Shifts, `src/lib/shifts.ts`, `src/lib/pay.ts`, `useShifts.ts`, `ShiftsView.tsx`, `data/shifts.json`): regular shifts are rules, and `dayOf` works out one day from the rules, exceptions, added shifts, time off and extra time. Changing one day only adds an exception with the id `<rule id>@<date>`; a lasting change ends the old rule and starts a new one. Holidays (`HOLIDAYS`, `holidays` in the file, Christmas and New Year when missing) take regular shifts off; there an exception with hours means working it after all. Holding a day selects several for `dropDays`, `moveDays` and `putBackDays`; a moved shift is an added one. Overnight shifts belong to the day they start, hours are real elapsed time, and overtime isn't counted extra. Estimates go by payday. The budget remembers income taken over from here in `incomeFromShifts`, so a typed number is never replaced without asking. Rates and shifts are personal: never put real ones in the repo.
   - **Flashcards** (`src/components/flashcards/`, `useFlashcards.ts`): sets and folders are in `data/flashcards.json`; what you know of them is in `data/flashcard-progress.json`, one record per card, so studying on two devices merges. Import, export and comparing typed answers are in `src/lib/flashcards.ts` (an imported card's id comes from its set and term, so importing again updates it and keeps its progress). Learn, Test and Match are worked out in `flashcardStudy.ts`. Review and exam plans are in `flashcardReview.ts`: a card's `schedule` is `[due, interval, ease, lapses]`, one value so a sync never mixes two reviews. During an exam plan, cards that haven't come up yet are spread over the days before the last one, and known cards come back halfway to the exam at the latest. A plan linked to a task follows that task's date. Opening `"review"` or the id of a set, card or folder goes through `openFlashcards` in `App.tsx`. Class cards are personal: never put them in the repo.
   - **Day planner** (the Day view of the Planner, `src/components/planner/`, `src/lib/dayPlan.ts`): all times are minutes since midnight. A task has three optional fields for it: `minutes`, `classId` and `plannedAt` ("YYYY-MM-DDTHH:MM", one value so a sync never mixes two plans). `planPatch` is the only way to give a task a time: it moves your own task with a time, and sets `plannedAt` for anything whose date matters (Canvas and other due dates, repeating tasks, trip tasks, tasks with only a date). `slotOf` says when a task is done, `unplanPatch` and `waitPatch` take it off again, and `changeBack` makes the patch for Undo. Classes and shifts are read by `blocksOn` each time and never copied. Dragging is in `useDrag.ts`: a finger has to rest on a task first so scrolling still works, and everything a drag does can also be done by tapping (`PlanDialog.tsx`). Only the day's hours are saved apart, in `data/day-planner.json` (`useDayHours`). `openTask(DAY_VIEW)` opens it from anywhere.
   - **Ask Claude** (`src/lib/askClaude.ts`, `src/components/AskClaudeDialog.tsx`; opened from Today and search): makes plain text from the parts you tick, to copy and paste. Nothing is sent, the link to claude.ai never carries any text, and it only reads data. Every part picks the fields it shares one by one, so a new field stays private until it's added there on purpose. Never add Wi-Fi, pay, confirmation codes, seats, tickets, links or booking notes. All text then goes through `hideSecrets`, which also takes saved codes, passwords and web addresses out of tasks and notes. Trip costs are only shared with Budget. Ticks are remembered on the device (`ui.askClaude`), but parts marked `careful` in `PARTS` (Budget and Journal) start unticked every time. The Shelf isn't one of the parts yet; a new part gets its own entry in `PARTS` and its own function.
   - **Shelf** (`src/components/shelf/`, `useShelf.ts`, `src/lib/shelf.ts`, `data/shelf.json`): series, one record per book you own (a second copy is a second record) and merch. A volume's id comes from its series, language and number, a series picked from AniList from its AniList id, and merch from the shopping list from that item, so the same thing added on two devices is one. Gaps and what is left are worked out by `progressOf` and never saved. Prices are `[amount, currency]`, one value for the sync; yen and dollars are never added together. Photos are `data/shelf-photo-<id>.json`. `src/lib/bookLookup.ts` finds books by barcode number: openBD for Japanese ones, Open Library for the rest (tested with 80 real books: 40 of 40 and 34 of 40; Google Books refuses calls without a key). `splitTitle` takes the volume out of the title, and a title you put with a series by hand is remembered in its `aliases`. Scanning uses `zxing-wasm` (`src/lib/barcodeReader.ts`), loaded only when the camera opens and kept for offline use by the service worker. Typing it in must always work. Putting a bought item on the shelf never touches its expense.
   - **Notebooks** (`src/components/notebooks/`, `useNotebooks.ts`, `src/lib/notebooks.ts`, `src/lib/sketch.ts`): `data/notebooks.json` lists the pages; a notebook has the id of its Hub class and stays when the class is removed. A note is `pages/<id>.md` in the shared `useNoteEditor`/`NoteEditor` (also in `NoteDrawer`). A sketch is `data/sketch-<id>.json` with one record per mark, in page units of 3000 wide. A pen line's points are text, so a sync never mixes two lines. Undo works on steps of single marks, so it leaves what another device drew alone. Deleted pages get `deletedAt` and keep their files.
   - **PDFs in notebooks** (`PdfReader.tsx`, `PdfSheet.tsx`, `HighlightDialogs.tsx`, `src/lib/pdfNotes.ts`, `pdfEngine.ts`, `pdfFiles.ts`): a page of kind `pdf` has the fingerprint (SHA-256), name and page count of its PDF. The PDF itself is only on the devices where it was picked, in a **database of its own** (`my-workstation-pdfs`), so the main database keeps its version; it's in no sync and no backup. Highlights and notes are `data/pdf-notes-<id>.json`, with places in ten-thousandths of the page. A flashcard made from a highlight has the id `card-<highlight id>`. PDF.js (legacy build, for older iPhones) is only imported by `pdfEngine.ts`, so never import that statically from something that loads with the app. Its files aren't in the offline list: they're stored with the first PDF (`runtimeCaching` in `vite.config.ts`). Words for errors come from `problemWords`. Full-screen pages share `FullPage.tsx`.
   - **Patterns** (`PatternsDialog.tsx`, `MoodRow.tsx`, `src/lib/patterns.ts`, `useMoods.ts`): opened from Today and from search. Nothing is stored except `data/moods.json`, one mood from 1 to 5 per day with the date as its id. `weeklyNumbers` makes whole weeks (Monday to Sunday) without this week and weeks on a trip, and leaves a value out when that week wasn't kept. `findPatterns` compares the order of the weeks (Spearman), needs `MIN_WEEKS` weeks and a link that's clearer the fewer weeks there are. Keep it strict: a test checks that random numbers hardly ever give a pattern. The words are always "tend to go with", never that one causes the other.
   - **Life RPG** (`src/components/rpg/`, `useRpg.ts`, `src/lib/rpg.ts`, `data/rpg.json`): XP is worked out from the other sections every time (`summarizeRpg`) and never stored, so it can't be counted twice. The file holds only choices, claimed quests, earned badges and the highest levels reached (`announce` raises those and says what's new). Quests are picked by a hash of the date, so every device has the same ones, and their ids hold the date. `off` takes the tab, the widget and the news away; App.tsx does that in one place by filtering the focus mode, `allTabs` and `allWidgets`.
   - **Practice** (`usePractice.ts`, `src/lib/practice.ts`, `data/practice.json`): one record per finished focus timer and per time studying flashcards, with the minutes or cards. Days before it existed were filled in once from the cards' own progress (`filled`).
   - **Automatic backups** (`src/lib/backups.ts`, `src/lib/sync/autoBackup.ts`, `src/lib/backupActions.ts`, `BackupSettings.tsx`): after a finished sync, the first device each week saves `backups/workstation-<year>-W<week>.json` next to `data/` and `pages/`. `isWorkstationPath` keeps that folder out of the sync, and the desktop app lists it with its own Rust command. Each one is read back before old ones are removed; the last 8 weekly ones stay, plus the last 4 saved by hand or before a restore. Nothing is removed when a section shrank by more than half (`shrunkSections`; add new sections to `SECTIONS` there). A restore syncs first, keeps the current data, replaces the files and syncs again, so the restored data is the newest change on every device.
   - Weather city selector (Open-Meteo Geocoding), portable **Export / Restore full `.json` backup**, **Dropbox OAuth 2.0 PKCE** flow, and **Tauri Local Dropbox Folder** path config.

8. **Mobile PWA Polish**
   - `MobileBottomBar.tsx` thumb-friendly bottom nav (`< 768px`), `inputMode="decimal" / "numeric"` on numeric fields, and `React.lazy()` code-splitting plus separate `react` / `motion` / `ui` vendor chunks (`index.js` is about `308 KB` / `96 KB` gzip).

---

## Known Polish Opportunities (Great Areas for Review)
1. **Custom Focus Mode Creator** (UI to create/edit/delete Focus Modes, pick tabs & custom accent).

---

## Where to Change Things

Each of these is defined once and used everywhere. Change it there, not in the screens.

| To change | Edit |
|---|---|
| A tab's name, icon, colors or order | `src/config/tabs.ts` (its page is in `App.tsx`) |
| Which tabs the phone's bottom bar shows | `BOTTOM_BAR_ORDER` in `src/config/tabs.ts` |
| Theme colors | the `--bg-*`, `--text-*` and accent variables at the top of `src/index.css`; shadcn's names point to them |
| The main (accent) button | `variant="accent"` in `src/components/ui/button.tsx` |
| How pop-ups look | `DialogContent` in `src/components/ui/dialog.tsx`; on phones also `[data-sheet]` in `src/index.css` |
| The X on pop-ups | Comes with `DialogContent` and `PopoverContent`. On phones both are sheets at the bottom with the X (`.sheet-close`) below them, in reach of a thumb, so nothing around them may have a `transform` |
| Ticking bills as paid | `paid` on a bill, a map of months, with `togglePaid`, `billsPaid` and `isLate` in `src/lib/budget.ts`. It never changes what’s safe to spend, because active bills already come off it |
| Text fields and their labels | `FIELD` and `LABEL` in `src/components/formStyles.ts` |
| The pill switcher in a section | `src/components/SectionTabs.tsx` |
| How a section appears | `src/components/SectionPage.tsx` |
| The header of every section, slim on phones | `src/components/CoverBanner.tsx` |
| How big buttons are for a finger | the `pointer-coarse:` sizes in `src/components/ui/button.tsx`; the area around small ones in `src/index.css` |
| Floating pills (timer, workout, music) | `src/components/FloatingPill.tsx` |
| The expense form | `src/components/budget/ExpenseForm.tsx` |
| Picking days of the week | `src/components/WeekdayPicker.tsx` |
| Shrinking and saving photos | `src/lib/pictures.ts`, `src/components/trip/PicturePicker.tsx` and, for one photo in a form, `src/components/PhotoField.tsx` |
| Reading a text file someone picks | `src/lib/textFile.ts` |
| Keyboard shortcuts of one screen | `src/hooks/useKeys.ts` |
| How dates and times read | `src/lib/when.ts` |
| Space for the iPhone home indicator | `--home-line` in `src/index.css`; never `env(safe-area-inset-bottom)` directly |
| Version and What's new | `src/config/changelog.ts` and `package.json` |

`src/config/consistency.test.ts` fails if accent buttons or pop-ups are styled by hand again, if text is smaller than 11px, or if technical words reach the screen.

### Releasing an update
Add an entry at the top of `RELEASES` in `src/config/changelog.ts`, in plain words for the person using the app, and set the same version in `package.json` (`npm.cmd version 1.1.0 --no-git-tag-version`). A test checks that they match. Fixes raise the last number, features the middle one. The repository is public, so leave personal details out.

---

## Conventions Worth Knowing
- **App icon:** the source is `public/favicon.svg`. Regenerate the desktop icons with `npx tauri icon public/favicon.svg`; the PWA and maskable PNGs are in `public/`.
- **Empty lists** use `EmptyState` (`src/components/EmptyState.tsx`).
- **Deleting one item** happens at once with an Undo message: `useUndo()` (`src/components/ToastProvider.tsx`) with `removeById()`. **Bigger deletions** ask first through `useConfirm()`.
- **Running clocks** redraw only the small component that shows the time (`useTicking`, `WorkoutClock`, `useFocusClock`). Never keep a ticking value in a hook that `App.tsx` calls: every section would redraw each second.
- **Saved state** goes through `usePersistedState`, which also merges changes from a sync or another window. New fields in saved files must be optional, because older files lack them.
- **Editable numbers** in the workout logger use `NumberInput`, which allows an empty field while typing.
- **Row actions** use the `reveal-on-hover` utility, so they stay visible on touch screens.
- **Colors:** use tokens instead of hex values, so every theme applies: `text-ink`, `text-ink-soft`, `text-ink-muted`, `text-on-accent`, `text-danger/good/warn`, `bg-canvas`, `bg-sidebar`, `bg-card`, `bg-raised` and `border-line/[0.08]`. Wrap category, rank or status colors used as text in `inkOf()`. Aim for 4.5:1 contrast.
- **Backups** leave out device-only settings such as Dropbox tokens and the local folder path.
- **Predicted Income** carries forward from the latest earlier month until a month has its own value.
- **Desktop folder:** connecting one keeps files already in it and copies in only what is missing.
- **CSP:** `src-tauri/tauri.conf.json` lists the allowed hosts. Add new API or image hosts there, or they fail only in the desktop app.
