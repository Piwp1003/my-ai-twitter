$ErrorActionPreference = 'Stop'
$helper = Join-Path (Split-Path -Parent $PSScriptRoot) 'tools/git_sync_before_push.ps1'
$dir = Join-Path ([IO.Path]::GetTempPath()) ('guyu-git-sync-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir > $null
function GitRun([string]$repo, [string[]]$arguments) {
    & git -C $repo @arguments
    if ($LASTEXITCODE -ne 0) { throw "git failed: $arguments" }
}
$remote = Join-Path $dir 'remote.git'; $left = Join-Path $dir 'left'; $right = Join-Path $dir 'right'
& git init --bare -q --initial-branch=main $remote
& git init -q --initial-branch=main $left
foreach ($pair in @(@('user.name','Sync Test'),@('user.email','sync-test@example.invalid'))) { GitRun $left @('config',$pair[0],$pair[1]) }
Set-Content -LiteralPath (Join-Path $left 'shared.txt') -Value 'base'
GitRun $left @('add','shared.txt'); GitRun $left @('commit','-qm','base')
GitRun $left @('remote','add','origin',$remote); GitRun $left @('push','-q','-u','origin','main')
& git clone -q $remote $right
foreach ($pair in @(@('user.name','Sync Test'),@('user.email','sync-test@example.invalid'))) { GitRun $right @('config',$pair[0],$pair[1]) }
Set-Content -LiteralPath (Join-Path $left 'local.txt') -Value 'local work'
GitRun $left @('add','.'); GitRun $left @('commit','-qm','local work')
$before = & git -C $left rev-parse HEAD
Set-Content -LiteralPath (Join-Path $right 'remote.txt') -Value 'remote work'
GitRun $right @('add','.'); GitRun $right @('commit','-qm','remote work'); GitRun $right @('push','-q')
& powershell -NoProfile -ExecutionPolicy Bypass -File $helper -RepositoryPath $left
if ($LASTEXITCODE -ne 0) { throw 'Clean divergent merge failed' }
GitRun $left @('merge-base','--is-ancestor',$before,'HEAD')
GitRun $left @('merge-base','--is-ancestor','origin/main','HEAD')
if (!(Test-Path (Join-Path $left 'remote.txt'))) { throw 'Remote file was lost' }
GitRun $left @('push','-q'); GitRun $right @('pull','--ff-only','-q')
Set-Content -LiteralPath (Join-Path $left 'shared.txt') -Value 'local edit'
GitRun $left @('add','.'); GitRun $left @('commit','-qm','local conflict')
Set-Content -LiteralPath (Join-Path $right 'shared.txt') -Value 'remote edit'
GitRun $right @('add','.'); GitRun $right @('commit','-qm','remote conflict'); GitRun $right @('push','-q')
& powershell -NoProfile -ExecutionPolicy Bypass -File $helper -RepositoryPath $left
if ($LASTEXITCODE -eq 0) { throw 'A conflict must stop the uploader' }
$unmerged = & git -C $left diff --name-only --diff-filter=U
if ($unmerged -ne 'shared.txt') { throw 'Expected conflict was not retained' }
$backups = & git -C $left branch --list 'backup/before-upload-*'
if (!$backups) { throw 'Backup branch missing' }
Write-Host 'PASS: divergent commits preserved, clean merge pushes, conflict stops with backup.'
