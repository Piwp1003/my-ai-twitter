param([switch]$Staged)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
foreach ($state in @('MERGE_HEAD','rebase-merge','rebase-apply','CHERRY_PICK_HEAD')) {
    $path = & git rev-parse --git-path $state
    if ($LASTEXITCODE -ne 0) { exit 1 }
    if (Test-Path -LiteralPath $path) {
        Write-Host '[X] An unfinished Git operation exists. Do not rerun upload until it is resolved.'
        & git status --short
        exit 1
    }
}
$argsForGrep = @('grep','-n','-I','-E')
if ($Staged) { $argsForGrep += '--cached' }
$argsForGrep += @('^(<{7} |>{7} )','--','.')
& git @argsForGrep
$result = $LASTEXITCODE
if ($result -eq 0) {
    Write-Host '[X] Unresolved conflict markers found. Nothing was committed or pushed.'
    exit 1
}
if ($result -ne 1) { Write-Host '[X] Could not check conflict markers.'; exit 1 }
exit 0
