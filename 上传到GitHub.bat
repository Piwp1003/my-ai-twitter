@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ==========================================
echo   Upload Guyu to GitHub
echo   repo: github.com/Piwp1003/my-ai-twitter
echo   branch: main
echo ==========================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo [X] git not found on this PC.
  echo     Install Git for Windows first, then run this again:
  echo     https://git-scm.com/download/win
  echo.
  pause
  exit /b 1
)

rem ---- version number from index.html (var GY_VERSION = 227;) ----
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git_upload_preflight.ps1"
if errorlevel 1 goto SYNCFAIL

set VER=?
for /f "tokens=4 delims= ;" %%V in ('findstr /c:"var GY_VERSION = " index.html') do set VER=%%V
echo   version in index.html: !VER!
echo.

echo [1/6] Checking Git lock ...
if exist ".git\index.lock" (
  echo [X] .git\index.lock exists. Another Git operation may be running.
  echo     Close Git tools and check that operation before retrying.
  pause
  exit /b 1
) else (
  echo       none found
)
echo.

echo [2/6] Checking hosting files ...
rem .nojekyll: tells GitHub Pages NOT to run Jekyll. Without it, any {{random:}} / {{//...}} in a .md file
rem breaks the Pages build, and the website silently stays on the old version forever.
if not exist ".nojekyll" (
  type nul > .nojekyll
  echo       created .nojekyll
) else (
  echo       .nojekyll ok
)
echo.

echo [3/6] Removing files that .gitignore says should not be uploaded ...
set N=0
for /f "usebackq delims=" %%F in (`git -c core.quotepath^=false ls-files -ci --exclude-standard`) do (
  git rm --cached -q "%%F" >nul 2>nul
  set /a N+=1
)
echo       untracked !N! file^(s^) ^(they stay on your PC^)
echo.

rem ---- ask (in Chinese) whether to also build a new Android APK; it bumps android-build\www-manifest.json ----
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\apk_ask.ps1"
echo.

echo [4/6] Staging files ...
git add -A
if errorlevel 1 goto ADDFAIL
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git_upload_preflight.ps1" -Staged
if errorlevel 1 goto SYNCFAIL
echo       staged
echo.

echo       Checking for oversized files ^(limit 50 MB^) ...
set BIG=0
for /f "usebackq delims=" %%F in (`git -c core.quotepath^=false diff --cached --name-only`) do (
  if exist "%%F" (
    if %%~zF GTR 52428800 (
      echo       TOO BIG: %%F
      set BIG=1
    )
  )
)
if "!BIG!"=="1" (
  echo.
  echo [X] Some staged files are too large for GitHub.
  echo     Add them to .gitignore, then run:  git reset
  echo     then run this bat again.
  echo.
  pause
  exit /b 1
)
echo       ok, nothing oversized
echo.

echo [5/6] Commit ...
for /f "tokens=1-3 delims=/-. " %%a in ("%date%") do set TODAY=%%a-%%b-%%c
git commit -q -m "Guyu v!VER! (!TODAY! %time:~0,5%)"
if errorlevel 1 (
  echo       nothing new to commit - continuing
) else (
  echo       committed: Guyu v!VER!
)
echo.

echo [6/6] Push to origin/main ...
echo       Syncing remote commits first ...
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git_sync_before_push.ps1"
if "!errorlevel!"=="2" goto NETWORKFAIL
if errorlevel 1 goto SYNCFAIL
echo       ^(a GitHub login window may pop up - that is normal^)
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git_network_command.ps1" -Operation push -TimeoutSeconds 300
if errorlevel 1 goto PUSHFAIL

echo.
echo ==========================================
echo   DONE. Uploaded version !VER!.
echo   Code:    https://github.com/Piwp1003/my-ai-twitter
echo   Website: https://guyu.pw/
echo.
echo   The website ^(Cloudflare Pages^) needs 1-3 minutes to rebuild.
echo   Build status: https://github.com/Piwp1003/my-ai-twitter/actions
echo     green = ok, red = failed ^(click it to see why^)
echo   Then open the website and refresh once; in the App tap
echo   Settings - bottom - "check update".
echo   Settings page bottom shows the version - it should say !VER!.
echo ==========================================
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\apk_ask.ps1" -Done
echo.
pause
exit /b 0


:SYNCFAIL
echo.
echo [X] Sync stopped. Read the message above. Nothing was pushed.
echo     This can be a Git state or conflict issue. Follow the specific message above.
echo.
pause
exit /b 1

:PUSHFAIL
echo.
echo [X] Push failed. Read the git message above, then:
echo.
echo   * "Failed to connect" / "timed out" / "Connection was reset"
echo     Cannot reach GitHub. Turn on your VPN, make sure github.com
echo     opens in the browser, then rerun this bat. Nothing is lost.
echo.
echo   * "rejected" / "non-fast-forward"
echo     The remote has commits you do not have locally.
echo     Rerun this bat to fetch and merge the latest remote commits.
echo     If a conflict appears, resolve it first. Do not force-push.
echo.
echo   * asks for username / password
echo     GitHub no longer accepts account passwords.
echo     Username = your GitHub name, Password = a Personal Access
echo     Token created here (tick the "repo" scope):
echo         https://github.com/settings/tokens
echo.
echo   * "could not read Username" / "terminal prompts disabled"
echo     Install Git Credential Manager (comes with Git for Windows)
echo     or run:  git config --global credential.helper manager
echo.
pause
exit /b 1

:NETWORKFAIL
echo.
echo [X] Cannot reach GitHub. This is a network issue, not a merge conflict.
echo     Keep Clash running and turn on its System Proxy, then rerun this bat.
echo     Local commits are safe. Nothing was merged or pushed.
echo.
pause
exit /b 1


:ADDFAIL
echo.
echo [X] "git add" failed. Read the message above.
echo     If it mentions "index.lock", close any open Git GUI /
echo     VS Code / SourceTree and run this bat again.
echo.
pause
exit /b 1
