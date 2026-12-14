@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\@colyseus\core\package.json (
  call npm.cmd ci
  if errorlevel 1 goto trouble
)
if not exist dist\index.html (
  call npm.cmd run build
  if errorlevel 1 goto trouble
)
echo Bellwake - keep this window open during your session.
echo Open http://127.0.0.1:2567 in your desktop browser.
call npm.cmd start
if not errorlevel 1 exit /b 0
:trouble
echo If a server is already listening, open http://127.0.0.1:2567 in your browser.
pause
