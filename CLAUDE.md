# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 语言

始终使用中文回复。

## Project overview

A desktop Pomodoro timer (番茄钟) built with Electron. Small window (380×520), always-on-top, dark theme. UI is in Chinese.

## Commands

```
npm start          # Launch the Electron app
```

No tests, linters, or build tools are configured.

## Architecture

The app follows standard Electron three-file separation:

- **[main.js](pomodoro/main.js)** — Main process. Creates the `BrowserWindow` (contextIsolation on, nodeIntegration off), handles `get-stats` / `save-stats` IPC via `ipcMain.handle()`, persists stats to `data/stats.json`.
- **[preload.js](pomodoro/preload.js)** — Bridges main ↔ renderer. Exposes `pomodoroAPI.getStats()` and `pomodoroAPI.saveStats()` on `window` via `contextBridge`.
- **[renderer/app.js](pomodoro/renderer/app.js)** — All frontend logic in a single file (~290 lines). State machine with three modes (`focus`, `shortBreak`, `longBreak`) and three statuses (`idle`, `running`, `paused`). Handles the timer countdown, SVG progress ring, Web Audio beep, Notification API, settings modal, and stats display.

## Key behaviors

- **Stats persistence**: primary path is IPC → main process → `data/stats.json`. Falls back to `localStorage` when `window.pomodoroAPI` is absent (e.g. opened in a browser during dev).
- **Settings** (`focus`, `shortBreak`, `longBreak`, `interval` minutes): stored in `localStorage` only, not persisted to disk by the main process.
- **Timer ring**: SVG circle with `stroke-dasharray` 659.73 (2π × 105 radius). Progress is animated by changing `stroke-dashoffset`.
- **After a focus session completes** → auto-increments session count, records a pomodoro stat, then transitions to short or long break depending on `completedSessions % interval`.
- **App quits when all windows are closed** (not just hidden — no tray behavior).
