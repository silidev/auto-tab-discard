param(
    [string]$TargetDir = (Join-Path $env:LOCALAPPDATA 'edge-extensions\auto-tab-discard'),
    [switch]$SkipTests
)

$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
$sourceDir = Join-Path $repoRoot 'v3'

if (-not $SkipTests) {
    Push-Location $repoRoot
    try {
        node --test tests/blank-visibility.test.cjs tests/discard-active.test.mjs tests/startup-blank-cleanup.test.mjs tests/popup-layout.test.mjs tests/fixed-titles.test.mjs
        if ($LASTEXITCODE -ne 0) {
            exit $LASTEXITCODE
        }
    }
    finally {
        Pop-Location
    }
}

if (-not (Test-Path -LiteralPath $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}

& robocopy $sourceDir $TargetDir /MIR /XD .git /NFL /NDL /NJH /NJS /NP
$rc = $LASTEXITCODE
if ($rc -ge 8) {
    Write-Error "robocopy failed with exit code $rc"
    exit $rc
}

Write-Output "Deployed auto-tab-discard (v3) to: $TargetDir"
Write-Output 'Reload URL: edge://extensions/?id=eedpgemgagiedcpmbeadjeinloikephb'
exit 0
