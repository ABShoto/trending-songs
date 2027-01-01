@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo ========================================================
echo   Trending Songs Web - Sync ^& Publish
echo ========================================================
echo.

echo [1/2] Exporting latest chart snapshot...
node scripts\sync_trending.mjs
if errorlevel 1 (
    echo.
    echo [ERROR] Sync failed! Make sure charts are cached locally first.
    pause
    exit /b 1
)

echo.
echo [2/2] Pushing update to GitHub Pages...
if not exist ".git" (
    echo [INFO] Not a Git repo yet. Snapshot saved at public\data\trending.json
    pause
    exit /b 0
)

for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "REMOTE_URL=%%R"
if "%REMOTE_URL%"=="" (
    echo [INFO] No 'origin' remote configured. Snapshot saved at public\data\trending.json
    pause
    exit /b 0
)

git add public/data/trending.json
git diff --cached --quiet
if not errorlevel 1 (
    echo [OK] Chart data is already up to date — nothing new to push.
    pause
    exit /b 0
)

for /f "tokens=1-3 delims=/ " %%a in ('date /t') do set "TODAY=%%c-%%a-%%b"
for /f "tokens=1-2 delims=: " %%a in ('time /t') do set "NOW=%%a%%b"

git commit -m "chore: sync trending charts (%TODAY% %NOW%)"
if errorlevel 1 (
    echo [ERROR] Git commit failed.
    pause
    exit /b 1
)

git push
if errorlevel 1 (
    echo [ERROR] Git push failed. Check your network or GitHub auth.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo   Pushed! GitHub Pages will update in ~30 seconds.
echo ========================================================
pause
