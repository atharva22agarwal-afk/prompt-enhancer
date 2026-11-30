import os
import sys
import time
import json
import logging
import threading
import ctypes
import tkinter as tk
import pyperclip
import pyautogui
import requests
import keyboard

# ─── Configuration & Logging ──────────────────────────────────────────
API_URL = os.environ.get("ENHANCER_API_URL", "http://127.0.0.1:8000/api/enhance")

_log_dir = os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "PromptEnhancer")
os.makedirs(_log_dir, exist_ok=True)
_config_file = os.path.join(_log_dir, "config.json")

logging.basicConfig(
    filename=os.path.join(_log_dir, "widget.log"),
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger("enhancer")
log.info("Prompt Enhancer widget initializing...")

# Write accurate process ID to .pid file
_pid_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".pid")
try:
    with open(_pid_file, "w") as f:
        f.write(str(os.getpid()))
except Exception as exc:
    log.warning(f"Could not write .pid file: {exc}")

BTN_SIZE   = 52   # diameter of the main circle
SHADOW_OFF = 4    # shadow offset
CANVAS_PAD = 12   # extra space around circle for pulse ring + shadow
CANVAS_SIZE = BTN_SIZE + (CANVAS_PAD * 2)

# Colors
BLUE   = "#4f86f7"   # Architect
YELLOW = "#f59e0b"   # Razor
PURPLE = "#8b5cf6"   # Maverick
RED    = "#ef4444"   # Error
SHADOW = "#1e293b"
WHITE  = "#ffffff"
BG     = "#010101"   # treated as transparent by Windows

POSTURE_COLORS = {
    "architect": BLUE,
    "razor": YELLOW,
    "maverick": PURPLE,
}


class FloatingButton:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.overrideredirect(True)
        self.root.wm_attributes("-topmost", True)
        self.root.wm_attributes("-transparentcolor", BG)  # makes BG see-through
        self.root.configure(bg=BG)

        sw = root.winfo_screenwidth()
        sh = root.winfo_screenheight()
        self.root.geometry(f"{CANVAS_SIZE}x{CANVAS_SIZE}+{sw - 120}+{sh - 180}")

        # Load persisted posture
        self.posture = "architect"
        try:
            if os.path.exists(_config_file):
                with open(_config_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if data.get("posture") in POSTURE_COLORS:
                        self.posture = data["posture"]
        except Exception as exc:
            log.warning(f"Failed to load config: {exc}")

        # Prevent the window from stealing keyboard focus on click
        try:
            hwnd = int(self.root.frame(), 16)
            style = ctypes.windll.user32.GetWindowLongW(hwnd, -20)
            ctypes.windll.user32.SetWindowLongW(hwnd, -20, style | 0x08000000)
        except Exception as exc:
            log.warning(f"Could not set WS_EX_NOACTIVATE; widget may steal focus: {exc}")

        self.canvas = tk.Canvas(
            root, width=CANVAS_SIZE, height=CANVAS_SIZE,
            bg=BG, highlightthickness=0
        )
        self.canvas.pack()

        self._dragged   = False
        self._busy      = False
        self._pulse_r   = 0
        self._pulse_dir = 1   # 1 = growing, -1 = shrinking
        self._pulse_job = None
        self._current_state = "idle"

        self._draw("idle")
        self._animate_pulse()

        self.canvas.bind("<ButtonPress-1>",   self._on_press)
        self.canvas.bind("<B1-Motion>",       self._on_drag)
        self.canvas.bind("<ButtonRelease-1>", self._on_release)
        self.canvas.bind("<Button-3>",        self._show_context_menu)

        try:
            keyboard.add_hotkey(
                "ctrl+shift+e",
                lambda: threading.Thread(target=self._hotkey_process, daemon=True).start()
            )
            log.info("Registered global hotkey: Ctrl+Shift+E")
        except Exception as exc:
            log.error(f"Hotkey registration failed: {exc}")

    # ─── Posture Switching & Persistence ────────────────────────────

    def _set_posture(self, posture: str) -> None:
        if posture in POSTURE_COLORS:
            self.posture = posture
            log.info(f"Switched active posture to: {posture}")
            try:
                with open(_config_file, "w", encoding="utf-8") as f:
                    json.dump({"posture": self.posture}, f)
            except Exception as exc:
                log.warning(f"Could not save config: {exc}")
            self._set_state(self._current_state)

    # ─── Thread-Safe State Dispatcher ───────────────────────────────

    def _set_state(self, state: str) -> None:
        """Always route drawing calls through the Tk main thread."""
        self._current_state = state
        self.root.after(0, lambda: self._draw(state))

    def _flash_error(self) -> None:
        """Flash red for 1.5 seconds, then return to idle."""
        self._set_state("error")
        self.root.after(1500, lambda: self._set_state("idle"))

    # ─── Context Menu & Quit ────────────────────────────────────────

    def _show_context_menu(self, event: tk.Event) -> None:
        menu = tk.Menu(self.root, tearoff=0)
        menu.add_command(
            label=f"{'✓ ' if self.posture == 'architect' else '   '}Posture: Architect (Blue)",
            command=lambda: self._set_posture("architect")
        )
        menu.add_command(
            label=f"{'✓ ' if self.posture == 'razor' else '   '}Posture: Razor (Amber)",
            command=lambda: self._set_posture("razor")
        )
        menu.add_command(
            label=f"{'✓ ' if self.posture == 'maverick' else '   '}Posture: Maverick (Purple)",
            command=lambda: self._set_posture("maverick")
        )
        menu.add_separator()
        menu.add_command(label="Stop / Exit Enhancer", command=self._quit)
        menu.tk_popup(event.x_root, event.y_root)

    def _quit(self) -> None:
        log.info("Widget shutting down cleanly...")
        if self._pulse_job is not None:
            try:
                self.root.after_cancel(self._pulse_job)
            except Exception:
                pass
        try:
            if os.path.exists(_pid_file):
                os.remove(_pid_file)
        except Exception:
            pass
        self.root.quit()
        self.root.destroy()

    # ─── Drawing ────────────────────────────────────────────────────

    def _draw(self, state: str) -> None:
        self.canvas.delete("all")
        cx = cy = CANVAS_SIZE // 2
        r  = BTN_SIZE // 2

        # Drop shadow  (slightly offset, darker circle)
        self.canvas.create_oval(
            cx - r + SHADOW_OFF, cy - r + SHADOW_OFF,
            cx + r + SHADOW_OFF, cy + r + SHADOW_OFF,
            fill=SHADOW, outline=""
        )

        # Main circle color reflects posture when idle
        active_color = POSTURE_COLORS.get(self.posture, BLUE)
        color = {
            "idle":   active_color,
            "busy":   YELLOW,
            "hotkey": PURPLE,
            "error":  RED,
        }.get(state, active_color)

        self.canvas.create_oval(
            cx - r, cy - r, cx + r, cy + r,
            fill=color, outline=""
        )

        # Icon
        icon = {
            "idle":   "✦",
            "busy":   "◌",
            "hotkey": "⚡",
            "error":  "!",
        }.get(state, "✦")

        self.canvas.create_text(
            cx, cy, text=icon,
            font=("Segoe UI", 20, "bold"),
            fill=WHITE
        )

    # ─── Pulse animation ────────────────────────────────────────────

    def _animate_pulse(self) -> None:
        if not self._busy and self._current_state != "error":
            self.canvas.delete("pulse")
            if self._pulse_r > 0:
                cx = cy = CANVAS_SIZE // 2
                r  = BTN_SIZE // 2
                pr = self._pulse_r
                ring_color = POSTURE_COLORS.get(self.posture, BLUE)
                try:
                    self.canvas.create_oval(
                        cx - r - pr, cy - r - pr,
                        cx + r + pr, cy + r + pr,
                        outline=ring_color, width=1, tags="pulse"
                    )
                except Exception:
                    pass

            self._pulse_r += self._pulse_dir * 0.6
            if self._pulse_r >= 9:
                self._pulse_dir = -1
            elif self._pulse_r <= 0:
                self._pulse_dir = 1
        else:
            self.canvas.delete("pulse")

        self._pulse_job = self.root.after(45, self._animate_pulse)

    # ─── Drag support ───────────────────────────────────────────────

    def _on_press(self, event: tk.Event) -> None:
        self._drag_start_x = event.x
        self._drag_start_y = event.y
        self._dragged = False

    def _on_drag(self, event: tk.Event) -> None:
        self._dragged = True
        dx = event.x - self._drag_start_x
        dy = event.y - self._drag_start_y
        self.root.geometry(f"+{self.root.winfo_x() + dx}+{self.root.winfo_y() + dy}")

    def _on_release(self, event: tk.Event) -> None:
        if not self._dragged and not self._busy:
            threading.Thread(target=self._click_process, daemon=True).start()

    # ─── Click — enhance whatever is already on clipboard ───────────

    def _click_process(self) -> None:
        self._busy = True
        self._set_state("busy")

        try:
            text = pyperclip.paste().strip()
        except Exception as exc:
            log.error(f"Clipboard read failed on click: {exc}")
            text = ""

        if not text:
            self._busy = False
            self._set_state("idle")
            return

        self._enhance_and_paste(text)

    # ─── Hotkey — auto-copy highlighted text, then enhance ──────────

    def _hotkey_process(self) -> None:
        if self._busy:
            return
        self._busy = True
        self._set_state("hotkey")

        # Release modifier keys so they don't bleed into Ctrl+C
        pyautogui.keyUp("shift")
        pyautogui.keyUp("ctrl")
        time.sleep(0.12)

        try:
            pyperclip.copy("")            # clear so we can detect success
            pyautogui.hotkey("ctrl", "c")
            time.sleep(0.25)
            text = pyperclip.paste().strip()
        except Exception as exc:
            log.error(f"Hotkey copy sequence failed: {exc}")
            text = ""

        if not text:
            log.warning("Hotkey: nothing was selected / copy blocked.")
            self._busy = False
            self._set_state("idle")
            return

        self._enhance_and_paste(text)

    # ─── Shared API call & Safe Clipboard Restoration ───────────────

    def _enhance_and_paste(self, text: str) -> None:
        original = ""
        try:
            original = pyperclip.paste()
        except Exception as exc:
            log.warning(f"Could not backup clipboard: {exc}")

        success = False
        try:
            resp = requests.post(
                API_URL,
                json={
                    "prompt": text,
                    "posture": self.posture,
                    "mode": "fast",
                },
                timeout=60
            )
            if resp.status_code == 200:
                data = resp.json()
                result = data.get("result", data.get("enhanced_prompt", "")).strip()
                if result:
                    pyperclip.copy(result)
                    time.sleep(0.1)
                    pyautogui.hotkey("ctrl", "v")
                    time.sleep(0.2)
                    success = True
                    log.info(f"Successfully enhanced and pasted prompt using posture {self.posture}.")
                else:
                    log.error("API returned 200 with empty result.")
                    self._flash_error()
            else:
                error_msg = resp.json().get("detail", resp.json().get("error", "Unknown error")) if resp.headers.get("content-type") == "application/json" else resp.text
                log.error(f"API error ({resp.status_code}): {error_msg}")
                self._flash_error()
        except requests.exceptions.Timeout:
            log.error("Enhancement timed out after 60s")
            self._flash_error()
        except Exception as exc:
            log.error(f"Enhancement error: {exc}")
            self._flash_error()
        finally:
            # Restore original clipboard only on failure so user retains enhanced result
            if not success and original:
                try:
                    time.sleep(0.1)
                    pyperclip.copy(original)
                except Exception as exc:
                    log.warning(f"Could not restore clipboard: {exc}")
            self._busy = False
            if success:
                self._set_state("idle")


if __name__ == "__main__":
    root = tk.Tk()
    FloatingButton(root)
    root.attributes("-topmost", True)
    root.mainloop()
