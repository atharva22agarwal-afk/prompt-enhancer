# Prompt Enhancer

A low-latency desktop & web prompt enhancer powered by Google Gemini AI with automatic fallback through the FreeLLMAPI router.

---

## Architecture

- **Web Frontend & API Engine** (`prompt_local/`): Next.js app serving the UI and hardened `/api/enhance` route on **port 3005**.
- **Desktop Floating Widget** (`widget.py`): A lightweight, transparent, always-on-top Tkinter button supporting click-to-enhance and system-wide hotkey interception.
- **Dual-Engine Fallback**:
  - Primary: High-speed Gemini models (`gemini-flash-lite-latest`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite-preview`, `gemini-3.5-flash`).
  - Secondary: Automatic fallback via FreeLLMAPI Smart Router on port 3001 if Gemini is unavailable or rate-limited.

---

## Prerequisites

1. **Node.js**: v20 or newer
2. **Python**: 3.11 or newer
3. **Python packages**:
   ```bash
   pip install -r ../requirements.txt
   ```
   *(Installs `pyperclip`, `pyautogui`, `requests`, `keyboard`)*

---

## Setup & Configuration

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Populate the required keys in `.env.local`:
   ```ini
   GEMINI_API_KEY=your_gemini_api_key_here
   FREELLMAPI_KEY=your_freellmapi_key_here
   FREELLMAPI_URL=http://127.0.0.1:3001/v1/chat/completions
   ENHANCER_TEMPERATURE=0.4
   ENHANCER_API_URL=http://localhost:3005/api/enhance
   ```

---

## Running the App

### One-Click Startup (Recommended)
Double-click `START ENHANCER.bat` in the root folder:
- Verifies and starts FreeLLMAPI router (port 3001) if present.
- Launches the Next.js server on **http://localhost:3005**.
- Launches the background floating widget (`widget.py`) and tracks its PID.

### One-Click Shutdown
Double-click `STOP ENHANCER.bat` in the root folder:
- Gracefully terminates only the floating widget process via `.pid` (protecting unrelated Python applications).
- Terminates the Next.js server on port 3005.

### Hotkey Usage
- **Highlight text in any application** and press **`Ctrl + Shift + E`**.
- The widget will automatically copy your highlighted text, enhance it via the local API, and paste it back into your active window, restoring your prior clipboard contents safely.
- Or click the floating pill to enhance whatever is currently copied to your clipboard.

---

## Logs & Diagnostics

- **Widget logs**: `%LOCALAPPDATA%\PromptEnhancer\widget.log`
- **Server diagnostics**: Check the minimized Next.js terminal or inspect `/api/enhance` responses for the `provider` and `degraded` fields.
