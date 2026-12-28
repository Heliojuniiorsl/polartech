@echo off
setlocal
cd /d "%~dp0"
set "NODE_EXE=node"
where node >nul 2>&1
if errorlevel 1 set "NODE_EXE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%NODE_EXE%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js LTS em https://nodejs.org/ e abra este arquivo novamente.
  pause
  exit /b 1
)
"%NODE_EXE%" scripts\servidor.mjs --abrir
if errorlevel 1 pause
