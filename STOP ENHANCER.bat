@echo off
title Stopping Prompt Enhancer
echo Shutting down Prompt Enhancer...

:: Load environment configuration from .env.local if present
set "API_PORT=8000"
set "WEB_PORT=3005"

if exist "%~dp0.env.local" (
    for /f "usebackq tokens=1,* delims==" %%i in ("%~dp0.env.local") do (
        if "%%i"=="API_PORT" set "API_PORT=%%j"
        if "%%i"=="WEB_PORT" set "WEB_PORT=%%j"
    )
)

:: Step 1: Specifically terminate any Python process running widget.py or server.py
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { ($_.CommandLine -like '*widget.py*' -or $_.CommandLine -like '*server:app*' -or $_.CommandLine -like '*server.py*') -and $_.Name -like 'python*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1

:: Clean up .pid file if present
if exist "%~dp0.pid" del /f /q "%~dp0.pid" >nul 2>&1

:: Step 2: Kill FastAPI process on port %API_PORT%
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%API_PORT%" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

:: Step 3: Kill Next.js server on port %WEB_PORT% (protect other Node apps like FreeLLMAPI)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%WEB_PORT%" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo [OK] Prompt Enhancer has been completely turned off!
ping 127.0.0.1 -n 3 >nul
