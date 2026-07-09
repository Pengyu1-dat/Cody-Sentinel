param(
  [ValidateSet('idle', 'thinking', 'running', 'checking', 'done', 'error')]
  [string]$State = 'idle',

  [string]$Label = '',
  [string]$Detail = '',

  [ValidateRange(0, 100)]
  [int]$Progress = 0
)

$payload = @{
  state = $State
  label = $Label
  detail = $Detail
  progress = $Progress
  updatedAt = (Get-Date).ToUniversalTime().ToString('o')
} | ConvertTo-Json -Depth 4

$utf8Payload = [System.Text.Encoding]::UTF8.GetBytes($payload)

try {
  Invoke-RestMethod `
    -Method Post `
    -Uri 'http://127.0.0.1:38761/status' `
    -Body $utf8Payload `
    -ContentType 'application/json; charset=utf-8' | Out-Null
  Write-Host "Pushed status to desktop pet: $State ($Progress%)"
} catch {
  $target = Join-Path (Split-Path -Parent $PSScriptRoot) 'codex-status.json'
  $payload | Set-Content -LiteralPath $target -Encoding UTF8
  Write-Host "Desktop pet bridge unavailable; wrote $target instead."
}
