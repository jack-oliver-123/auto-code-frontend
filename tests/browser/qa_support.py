import os
from pathlib import Path


def app_url(default: str = "http://127.0.0.1:5173") -> str:
    return os.environ.get("APP_URL", default).rstrip("/")


def browser_launch_options() -> dict:
    options = {"headless": True}
    configured = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")

    if configured:
        options["executable_path"] = configured
        return options

    candidates = [
        Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
        Path("C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"),
    ]
    playwright_root = Path.home() / "AppData/Local/ms-playwright"
    candidates.extend(
        sorted(
            playwright_root.glob(
                "chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe"
            ),
            reverse=True,
        )
    )

    executable = next((path for path in candidates if path.exists()), None)
    if executable:
        options["executable_path"] = str(executable)

    return options
