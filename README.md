# Claude Code Pet

A small Electron desktop pet inspired by the Claude Code pixel character. It floats above the desktop, uses the provided sprite assets, and watches `codex-status.json` for Codex task state.

## Run

```powershell
npm install
npm start
```

## Controls

- Drag the pet or the status panel to move the window. Dragging now uses Electron's native draggable region.
- Click `run` to simulate `thinking / running / checking / done / idle`.
- Hover near the bottom to show controls.
- Use the tray menu to mark status or quit.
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
.\scripts\push-status.ps1 -State thinking -Label "思考中" -Detail "正在规划" -Progress 15
.\scripts\push-status.ps1 -State running -Label "执行中" -Detail "正在修改文件" -Progress 55
.\scripts\push-status.ps1 -State checking -Label "验证中" -Detail "正在检查" -Progress 85
.\scripts\push-status.ps1 -State done -Label "完成" -Detail "任务完成" -Progress 100
```

The app also watches recent project file changes as a fallback and will temporarily show running/checking when files are edited.

## Assets

Processed transparent sprites live in `assets/pet-idle.png`, `assets/pet-sleep.png`, `assets/pet-wave.png`, and `assets/pet-laptop.png`. The original source images are kept next to them with `-source` in the filename.

This is a fan-made desktop pet and is not an official Anthropic or Claude Code product.
