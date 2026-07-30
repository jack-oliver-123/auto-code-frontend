import json
from urllib.parse import urlparse

from playwright.sync_api import Route, expect, sync_playwright

from qa_support import app_url, browser_launch_options


BASE_URL = app_url()
PREVIEW_URL = "http://127.0.0.1:9332/preview-storage-test"
FUTURE_EXPIRY = 1_900_000_000_000


def api_response(data, code=0, message="ok"):
    return json.dumps({"code": code, "data": data, "message": message})


def preview_html():
    return """
<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Preview storage test</title></head>
  <body>
    <div id="message-form">
      <label for="message-input">Message</label>
      <input id="message-input" />
      <button type="button">Publish</button>
    </div>
    <p id="storage-status">initializing</p>
    <ul id="messages"></ul>
    <script>
      let storageBlocked = false;
      try {
        localStorage.getItem('qa-preview-messages');
      } catch {
        storageBlocked = true;
      }
      const messages = [];
      const messageList = document.querySelector('#messages');
      const renderMessages = () => {
        messageList.replaceChildren(...messages.map((text) => {
          const item = document.createElement('li');
          item.textContent = text;
          return item;
        }));
      };
      renderMessages();
      document.querySelector('#message-form button').addEventListener('click', () => {
        const input = document.querySelector('#message-input');
        messages.push(input.value);
        input.value = '';
        renderMessages();
      });
      document.querySelector('#storage-status').textContent = storageBlocked ? 'blocked' : 'available';
    </script>
  </body>
</html>
"""


def handle_route(route: Route, unhandled_api: list[str]):
    parsed = urlparse(route.request.url)

    if route.request.url.startswith(PREVIEW_URL):
        route.fulfill(
            status=200,
            content_type="text/html; charset=utf-8",
            body=preview_html(),
            headers={
                "Content-Security-Policy": (
                    "sandbox allow-scripts; "
                    "default-src 'none'; connect-src 'none'; "
                    "script-src 'self' 'unsafe-inline'; form-action 'none'"
                )
            },
        )
        return

    if parsed.path == "/api/user/get/login":
        route.fulfill(
            status=200,
            content_type="application/json; charset=utf-8",
            body=api_response(
                {
                    "id": "7",
                    "userAccount": "preview-qa",
                    "userName": "Preview QA",
                    "userRole": "user",
                    "needChangePassword": False,
                }
            ),
        )
        return

    if parsed.path == "/api/app/get/vo":
        route.fulfill(
            status=200,
            content_type="application/json; charset=utf-8",
            body=api_response(
                {
                    "id": "12",
                    "userId": "7",
                    "appName": "Storage preview",
                    "initPrompt": "Create a message board",
                    "codeGenType": "html",
                }
            ),
        )
        return

    if parsed.path == "/api/chatHistory/list/page/vo":
        route.fulfill(
            status=200,
            content_type="application/json; charset=utf-8",
            body=api_response({"records": [], "hasMore": False, "nextCursor": None}),
        )
        return

    if parsed.path == "/api/app/preview":
        route.fulfill(
            status=200,
            content_type="application/json; charset=utf-8",
            body=api_response({"previewUrl": PREVIEW_URL, "expiresAt": FUTURE_EXPIRY}),
        )
        return

    if parsed.path.startswith("/api/"):
        unhandled_api.append(parsed.path)
        route.fulfill(
            status=500,
            content_type="application/json; charset=utf-8",
            body=api_response(None, 50000, "Unhandled QA route"),
        )
        return

    route.continue_()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**browser_launch_options())
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()
        console_errors: list[str] = []
        page_errors: list[str] = []
        unhandled_api: list[str] = []

        page.on(
            "console",
            lambda entry: console_errors.append(entry.text) if entry.type == "error" else None,
        )
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        context.route("**/*", lambda route: handle_route(route, unhandled_api))

        page.goto(f"{BASE_URL}/app/12", wait_until="networkidle")
        iframe = page.locator("iframe")
        expect(iframe).to_be_visible()
        assert iframe.get_attribute("sandbox") == "allow-scripts"

        frame = page.frame_locator("iframe")
        expect(frame.locator("#storage-status")).to_have_text("blocked")
        frame.locator("#message-input").fill("preview interaction works")
        frame.get_by_role("button", name="Publish").click()
        assert not page_errors, f"Unhandled page errors after submit: {page_errors}"
        assert not console_errors, f"Console errors after submit: {console_errors}"
        expect(frame.locator("#messages li")).to_have_text("preview interaction works")

        page.reload(wait_until="networkidle")
        expect(page.frame_locator("iframe").locator("#storage-status")).to_have_text("blocked")
        expect(page.frame_locator("iframe").locator("#messages li")).to_have_count(0)

        context.close()
        browser.close()

    assert not unhandled_api, f"Unhandled API routes: {unhandled_api}"
    assert not console_errors, f"Browser console errors: {console_errors}"
    assert not page_errors, f"Unhandled page errors: {page_errors}"
    print("preview storage isolation browser QA passed")


if __name__ == "__main__":
    main()
