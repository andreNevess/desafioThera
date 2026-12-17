param([switch]$E2E)
$ErrorActionPreference = 'Stop'
function Invoke-Checked([string]$Command, [string[]]$Arguments) {
  # PowerShell 5.1 treats native stderr as ErrorRecord when output is redirected.
  # Native tools signal failure through their exit code; warnings alone must not abort verification.
  $previousPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    & $Command @Arguments
    $nativeExit = $LASTEXITCODE
  } finally { $ErrorActionPreference = $previousPreference }
  if ($nativeExit -ne 0) { throw "$Command terminou com codigo $nativeExit." }
}
$repoRoot = Split-Path -Parent $PSScriptRoot
$localSdk = Join-Path $repoRoot '.tools\dotnet\dotnet.exe'
$sdk = if (Test-Path -LiteralPath $localSdk) { $localSdk } else { 'dotnet' }
$localNode = Get-ChildItem -Path (Join-Path $repoRoot '.tools\node-v24*-win-x64') -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
if ($localNode) { $env:PATH = $localNode.FullName + ';' + $env:PATH }
Push-Location $repoRoot
try {
  Invoke-Checked $sdk @('restore','CrDigital.slnx','--locked-mode')
  Invoke-Checked $sdk @('test','CrDigital.slnx','-c','Release','--no-restore')
  Invoke-Checked 'npm.cmd' @('--prefix','web','ci')
  foreach ($script in @('format:check','lint','test','build')) {
    Invoke-Checked 'npm.cmd' @('--prefix','web','run',$script)
  }
  if ($E2E) {
    Invoke-Checked 'npm.cmd' @('--prefix','tests/e2e','ci')
    Push-Location tests/e2e
    try {
      Invoke-Checked 'npx.cmd' @('playwright','install','chromium')
      Invoke-Checked 'npm.cmd' @('test')
    } finally { Pop-Location }
  }
} finally { Pop-Location }
