# Prompt Enhancer & Intelligence Engine

> A low-latency AI prompt engineering, optimization, and deep surgery platform powered by Google Gemini, Instructor, FastAPI, and Next.js, featuring a floating background desktop widget for system-wide hotkey interception.

---

## ⚡ Overview

**Prompt Enhancer** is a dual-interface AI system designed to transform raw, ambiguous developer and user prompts into structured, highly optimized prompts. It operates via:
1. **Desktop Floating Widget (`widget.py`)**: An always-on-top, semi-transparent HUD providing global hotkey interception (`Ctrl + Shift + E`), instant clipboard enhancement, and automated active-window replacement.
2. **Next.js Web Interface (`prompt_local/`)**: A responsive dashboard for interactive prompt surgery, custom constraint selection, and live streaming tokens.
3. **FastAPI Intelligence Engine (`server.py` + `engine/`)**: A high-throughput backend providing dual execution modes:
   - **Fast Streaming Mode**: Low-latency token generation across configurable postures (`architect`, `razor`, `maverick`).
   - **Deep Surgery Mode**: Validated Pydantic schema generation via `Instructor` for structured intent diagnosis, filler word pruning, technical clause injection, and dynamic constraint chips.
4. **Resilient Dual-Provider Routing**: Primary execution on Google Gemini models with automated fallback to the FreeLLMAPI smart router.
5. **Continuous Evaluation Suite (`evals/`)**: Automated quality and regression benchmarks powered by `DeepEval` and `pytest`.

---

## 🚀 Key Features

- **System-Wide Desktop Hotkey (`Ctrl + Shift + E`)**: Highlight text anywhere on Windows, trigger the hotkey, and watch the widget copy, optimize, and paste the enhanced prompt back into your editor or browser while preserving clipboard history.
- **Deep Prompt Surgery**: Employs Instructor and Pydantic models to extract:
  - Intent Diagnosis (domain, reasoning demand, clarity score 0.0–1.0)
  - Pruned conversational filler and apologies
  - Injected domain-specific technical constraints and role prompts
  - Dynamic Clarifying Chips (+ Target Node.js LTS, + Strict Typing, etc.)
- **Three Persona Postures**:
  - `architect`: Comprehensive structural frameworks, edge case considerations, and production rigor.
  - `razor`: Ultra-concise, imperative instructions stripped of all superfluous prose.
  - `maverick`: Creative exploration, contrarian perspectives, and novel approaches.
- **Evaluation & Benchmarking**: Comprehensive test suite using DeepEval metrics to prevent prompt degradation across model versions.

---

## 🛠️ Tech Stack

- **Backend / Core Engine**: Python 3.11+, FastAPI, Uvicorn, Pydantic v2, Instructor
- **AI / LLM Integration**: Google GenAI SDK (`gemini-flash-lite`, `gemini-3.5-flash`), FreeLLMAPI Smart Router
- **Desktop HUD**: Python, Tkinter, PyAutoGUI, Pyperclip, Keyboard
- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Testing & Evals**: DeepEval, Pytest

---

## 💻 Setup & Installation

### 1. Prerequisites
- **Python**: 3.11+
- **Node.js**: v20+

### 2. Environment Configuration
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your API credentials:
```ini
API_PORT=8000
WEB_PORT=3005
DEFAULT_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Install Dependencies
```bash
# Python dependencies
pip install -r requirements.txt

# Web dependencies
cd prompt_local
npm install
cd ..
```

### 4. Running the Application
- **One-Click Startup**: Run `START ENHANCER.bat` (boots the FastAPI server, Next.js frontend, and floating desktop widget).
- **One-Click Shutdown**: Run `STOP ENHANCER.bat` (gracefully stops all services).

---

## 📄 License
MIT License. Created by [Atharva Agarwal](https://github.com/atharva22agarwal-afk).
