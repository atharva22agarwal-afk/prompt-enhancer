import unittest
from unittest.mock import patch, MagicMock


class TestWidgetLogic(unittest.TestCase):
    @patch("keyboard.add_hotkey")
    @patch("tkinter.Canvas")
    @patch("ctypes.windll.user32.GetWindowLongW")
    @patch("ctypes.windll.user32.SetWindowLongW")
    def setUp(self, mock_set_style, mock_get_style, mock_canvas, mock_hotkey):
        from widget import FloatingButton
        self.mock_root = MagicMock()
        self.mock_root.winfo_screenwidth.return_value = 1920
        self.mock_root.winfo_screenheight.return_value = 1080
        self.mock_root.frame.return_value = "0x1234"
        
        self.btn = FloatingButton(self.mock_root)

    def test_hotkey_process_returns_early_when_busy(self):
        self.btn._busy = True
        with patch("pyautogui.keyUp") as mock_key_up:
            self.btn._hotkey_process()
            mock_key_up.assert_not_called()

    @patch("pyperclip.paste")
    @patch("pyperclip.copy")
    @patch("pyautogui.hotkey")
    @patch("requests.post")
    def test_enhance_and_paste_retains_enhanced_result_on_success(
        self, mock_post, mock_hotkey, mock_copy, mock_paste
    ):
        mock_paste.return_value = "prior user clipboard"
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"result": "enhanced prompt"}
        mock_post.return_value = mock_resp

        self.btn._enhance_and_paste("raw test prompt")

        # Verify enhanced prompt was copied to clipboard and NOT reverted to prior content
        self.assertEqual(mock_copy.call_args[0][0], "enhanced prompt")
        self.assertFalse(self.btn._busy)

    @patch("pyperclip.paste")
    @patch("pyperclip.copy")
    @patch("requests.post")
    def test_enhance_and_paste_restores_clipboard_on_failure(
        self, mock_post, mock_copy, mock_paste
    ):
        mock_paste.return_value = "important user note"
        mock_post.side_effect = Exception("Network down")

        self.btn._enhance_and_paste("raw test prompt")

        # Verify clipboard was restored even when an exception was raised
        self.assertIn("important user note", [call[0][0] for call in mock_copy.call_args_list])
        self.assertFalse(self.btn._busy)


if __name__ == "__main__":
    unittest.main()
