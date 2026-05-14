# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Electron desktop Pomodoro timer with a dark-themed UI. Focus 25 min → short break 5 min, every 4th break is a long break (15 min). Always-on-top floating window (~380×520).

## Commands

```bash
npm start          # Launch the Electron app
```

## Architecture

**Process model:** Main process (`main.js`) owns the BrowserWindow and IPC handlers for stats persistence. Renderer (`renderer/`) runs with `contextIsolation: true` — only the APIs exposed via `preload.js` are available to the UI.

**Data flow:**
- Settings → `localStorage` (read/write directly in renderer)
- Stats → `data/stats.json` via IPC (`pomodoroAPI.getStats()` / `pomodoroAPI.saveStats()`), with a `localStorage` fallback when running outside Electron

**Key constants in [app.js](renderer/app.js):**
- `CIRCUMFERENCE = 2 * π * 105` (matches the SVG circle `r="105"` in [index.html](renderer/index.html)) — drives the circular progress ring via `stroke-dashoffset`
- Default settings: `{ focus: 25, shortBreak: 5, longBreak: 15, interval: 4 }` (minutes)

**State machine in [app.js](renderer/app.js):**
- `status`: `idle` | `running` | `paused`
- `mode`: `focus` | `shortBreak` | `longBreak`
- Timer ticks every second via `setInterval`. When `remaining` hits 0, `switchMode()` fires: focus sessions increment `completedSessions`, record a pomodoro to stats, and flip to the appropriate break mode. Break modes always flip back to focus.
