@echo off
title Prompt Enhancer
echo Starting Prompt Enhancer...

:: Load environment configuration from .env.local if present
set "API_PORT=8000"
set "WEB_PORT=3005"

if exist "%~dp0.env.local" (
    for /f "usebackq tokens=1,* delims==" %%i in ("%~dp0.env.local") do (
        if "%%i"=="API_PORT" set "API_PORT=%%j"
        if "%%i"=="WEB_PORT" set "WEB_PORT=%%j"
    )
)

:: Step 0: Ensure FreeLLMAPI backup router is running on port 3001
netstat -ano | findstr ":3001" | findstr "LISTENING" >nul 2>&1
if %errorlevel% neq 0 (
    echo Starting FreeLLMAPI backup router...
    set "FREELLM_PATH=%FREELLMAPI_PATH%"
    if not defined FREELLM_PATH set "FREELLM_PATH=C:\Users\athar\Desktop\ai api keys collection\freellmapi"
    if exist "%FREELLM_PATH%" (
        start /min "FreeLLMAPI Router" cmd /c "cd /d "%FREELLM_PATH%" && node server/dist/index.js"
        ping 127.0.0.1 -n 3 >nul
    ) else (
        echo [Warning] FreeLLMAPI directory not found at "%FREELLM_PATH%". Skipping router launch.
    )
)

:: Step 1: Start Python FastAPI Intelligence Engine on port %API_PORT%
netstat -ano | findstr ":%API_PORT%" | findstr "LISTENING" >nul 2>&1
if %errorlevel% neq 0 (
    echo Starting FastAPI Intelligence Engine on port %API_PORT%...
    start /min "FastAPI Intelligence Engine" cmd /c "cd /d "%~dp0" && py -m uvicorn server:app --host 127.0.0.1 --port %API_PORT%"
    ping 127.0.0.1 -n 3 >nul
) else (
    echo FastAPI Intelligence Engine is already running on port %API_PORT%.
)

:: Step 2: Start Next.js server in a separate minimized window on port %WEB_PORT%
netstat -ano | findstr ":%WEB_PORT%" | findstr "LISTENING" >nul 2>&1
if %errorlevel% neq 0 (
    echo Starting Next.js server on port %WEB_PORT%...
    start /min "Next.js Server" cmd /c "cd /d "%~dp0prompt_local" && npm run dev -- -p %WEB_PORT%"
    ping 127.0.0.1 -n 4 >nul
) else (
    echo Next.js server is already running on port %WEB_PORT%.
)

:: Step 3: Start the floating desktop widget
echo Launching floating desktop widget...
start "" pyw "%~dp0widget.py"

echo.
echo [OK] Prompt Enhancer is running!
echo    - FastAPI Engine: http://127.0.0.1:%API_PORT%
echo    - Web Interface:  http://localhost:%WEB_PORT%
echo    - Desktop Hotkey: Ctrl+Shift+E
echo.
echo You can close this window. Everything is running in the background.
ping 127.0.0.1 -n 3 >nul
