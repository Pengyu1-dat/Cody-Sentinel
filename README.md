# Cody-Sentinel

A Claude Code inspired desktop pet that monitors Codex status, built with Electron.

It floats above the desktop, uses pixel-style sprite assets, watches task status, and can fall asleep when idle.

## Features

- Small transparent always-on-top desktop pet window.
- Pixel pet sprites for idle, working, waving, laptop, and sleeping states.
- Status panel for idle, thinking, running, checking, done, and error.
- Local status file support through `codex-status.json`.
- Local HTTP bridge at `http://127.0.0.1:38761/status`.
- Workspace file-change fallback monitor.
- Tray menu and desktop shortcut friendly startup.

## Run

```powershell
npm install
npm start
```

## Controls

- Drag the pet or status panel to move it.
- Hover near the bottom to show compact controls.
- `?` says a line.
- `>` cycles demo states.
- `^` toggles always-on-top.
- `x` quits.
- If no one touches it for 90 seconds while idle/done, it switches to the sleeping sprite.

## Status Sync

The pet watches `codex-status.json` in the project root:

```json
{
  "state": "running",
  "label": "Running",
  "detail": "Codex is editing files",
  "progress": 54,
  "updatedAt": "2026-07-09T12:00:00.000Z"
}
```

You can update it with:

```powershell
.\scripts\set-status.ps1 -State running -Detail "Codex is editing files" -Progress 50
.\scripts\set-status.ps1 -State checking -Detail "Running checks" -Progress 82
.\scripts\set-status.ps1 -State done -Detail "Task complete" -Progress 100
```

When the app is running, `push-status.ps1` sends the status through the local bridge first:

```powershell
.\scripts\push-status.ps1 -State thinking -Label "Thinking" -Detail "Planning" -Progress 15
.\scripts\push-status.ps1 -State running -Label "Running" -Detail "Editing files" -Progress 55
.\scripts\push-status.ps1 -State checking -Label "Checking" -Detail "Running checks" -Progress 85
.\scripts\push-status.ps1 -State done -Label "Done" -Detail "Task complete" -Progress 100
```

The app also watches recent project file changes as a fallback and will temporarily show running/checking when files are edited.

## Assets

Processed transparent sprites live in:

- `assets/pet-idle.png`
- `assets/pet-sleep.png`
- `assets/pet-wave.png`
- `assets/pet-laptop.png`

The original source images are kept next to them with `-source` in the filename.

## Disclaimer

This is a fan-made desktop pet and is not an official Anthropic, Claude Code, or OpenAI product.
