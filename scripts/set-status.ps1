param(
  [ValidateSet('idle', 'thinking', 'running', 'checking', 'done', 'error')]
  [string]$State = 'idle',

  [string]$Label = '',
  [string]$Detail = '',

  [ValidateRange(0, 100)]
  [int]$Progress = 0
)

$labels = @{
  idle = 'Idle'
  thinking = 'Thinking'
  running = 'Running'
  checking = 'Checking'
  done = 'Done'
  error = 'Needs attention'
}

if ([string]::IsNullOrWhiteSpace($Label)) {
  $Label = ''
}

$payload = [ordered]@{
  state = $State
  label = $Label
  detail = $Detail
  progress = $Progress
  updatedAt = (Get-Date).ToUniversalTime().ToString('o')
}

$target = Join-Path (Split-Path -Parent $PSScriptRoot) 'codex-status.json'
$payload | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $target -Encoding UTF8
Write-Host "Updated $target -> $State ($Progress%)"
