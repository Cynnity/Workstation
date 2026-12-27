# Workstation

A local-first personal workspace: planner, budget, workouts, journal, a Japan trip planner, a trading card collection (Pokémon, Riftbound, Magic) and a game tracker (Deadlock rank and matches, library, sale prices), plus a personal hub (links, classes, Canvas due dates, wish list, guest Wi-Fi QR codes) with a public page you can share, habits, countdowns, anime air dates and Spotify on the home screen. It runs as a Windows desktop app (Tauri) and as an installable web app, and can sync both ways through Dropbox.

## Run it

Use `npm.cmd` in Windows PowerShell.

```powershell
npm.cmd install
npm.cmd run dev          # web version at http://localhost:1420
npm.cmd run tauri dev    # desktop window (needs Rust)
npm.cmd test             # unit tests
npm.cmd run tauri build  # Windows installer
```

## Your data

Everything is stored on the device. The repository contains only sample data. Sync, backup and restore are under "Your data" in the sidebar.

The architecture, conventions and open ideas are in [CLAUDE_HANDOFF.md](CLAUDE_HANDOFF.md).
 .
