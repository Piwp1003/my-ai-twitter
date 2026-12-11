param([string]$Remote = 'origin', [string]$Branch = 'main',
      [string]$RepositoryPath = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $RepositoryPath

function Fail([string]$Message, [int]$Code = 1) {
    Write-Host "[X] $Message" -ForegroundColor Red
    exit $Code
}

$current = & git branch --show-current
if ($LASTEXITCODE -ne 0 -or $current -ne $Branch) {
    Fail "Current branch is '$current'. Switch to '$Branch' before uploading."
}
foreach ($state in @('MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD')) {
    $statePath = & git rev-parse --git-path $state
    if ($LASTEXITCODE -ne 0) { Fail 'Cannot inspect Git state.' }
    if (Test-Path -LiteralPath $statePath) {
        Fail 'A merge, rebase or cherry-pick is unfinished. Finish or abort it before uploading.'
    }
}
$dirty = & git status --porcelain
if ($LASTEXITCODE -ne 0) { Fail 'Cannot inspect the working tree.' }
if ($dirty) { Fail 'There are uncommitted changes. Commit them before syncing.' }

Write-Host "Fetching $Remote/$Branch ..."
& (Join-Path $PSScriptRoot 'git_network_command.ps1') -Operation fetch -Remote $Remote -RepositoryPath (Get-Location).Path
if ($LASTEXITCODE -ne 0) { Fail 'Fetch failed. Check Clash system proxy and GitHub login, then retry. Nothing was merged or pushed.' 2 }
& git rev-parse --verify "$Remote/$Branch" *> $null
if ($LASTEXITCODE -ne 0) { Fail "Remote branch $Remote/$Branch does not exist." }

& git merge-base --is-ancestor "$Remote/$Branch" HEAD
if ($LASTEXITCODE -eq 0) {
    Write-Host 'Remote changes are already included. Ready to push.'
    exit 0
}
if ($LASTEXITCODE -ne 1) { Fail 'Cannot compare local and remote commits.' }

$backup = 'backup/before-upload-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
& git branch $backup HEAD
if ($LASTEXITCODE -ne 0) { Fail 'Could not create the local backup branch. Sync stopped.' }
Write-Host "Local commits backed up as $backup"
& git merge --no-edit "$Remote/$Branch"
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Merge stopped. No push was attempted.' -ForegroundColor Yellow
    & git diff --name-only --diff-filter=U
    Write-Host 'Resolve the conflicts and commit, or run: git merge --abort'
    Write-Host "Your original commits remain on $backup"
    exit 1
}
Write-Host 'Remote changes merged successfully. Ready to push.'
exit 0
