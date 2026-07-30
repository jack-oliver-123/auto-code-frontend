import json
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Route, expect as playwright_expect, sync_playwright

from qa_support import app_url, browser_launch_options


BASE_URL = app_url()
ARTIFACT_DIR = Path("tests/artifacts/chat-history")


def response(data):
    return json.dumps({"code": 0, "data": data, "message": "ok"}, ensure_ascii=False)


def history_record(record_id, message_type, message, created_at):
    return {
        "id": str(record_id),
        "message": message,
        "messageType": message_type,
        "appId": "12",
        "userId": "7",
        "createTime": created_at,
    }


LATEST_HISTORY = [
    history_record(
        record_id,
        "user" if record_id % 2 else "ai",
        (
            f"第 {record_id} 条需求：调整任务看板的筛选与状态展示。"
            if record_id % 2
            else f"第 {record_id} 条回复：页面结构与交互已经同步完成。"
        ),
        f"2026-07-25T08:00:{record_id:02d}Z",
    )
    for record_id in range(11, 21)
]
LATEST_HISTORY[-1]["message"] = """### 页面更新完成

筛选逻辑已经接入，下面是本次生成的关键代码。

```html
<main class="task-board">
  <button type="button">新增任务</button>
</main>
```

```css
.task-board {
  display: grid;
  gap: 16px;
}
```

```javascript
const tasks = ['设计', '开发', '验收']
const completed = tasks.filter((task) => task === '验收')
```
"""
OLDER_HISTORY = [
    history_record(
        record_id,
        "user" if record_id % 2 else "ai",
        f"更早的第 {record_id} 条对话内容。",
        f"2026-07-25T07:59:{record_id:02d}Z",
    )
    for record_id in range(1, 11)
]
ADMIN_HISTORY = list(reversed(LATEST_HISTORY[-4:]))


def handle_route(route: Route):
    request = route.request
    path = urlparse(request.url).path

    if path == "/api/user/get/login":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "id": "7",
                    "userAccount": "qa-admin",
                    "userName": "质量管理员",
                    "userRole": "admin",
                    "needChangePassword": False,
                }
            ),
        )
        return

    if path == "/api/chatHistory/admin/list/page/vo":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "records": ADMIN_HISTORY,
                    "total": len(ADMIN_HISTORY),
                    "current": 1,
                    "size": 20,
                }
            ),
        )
        return

    if path == "/api/app/get/vo":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "id": "12",
                    "userId": "7",
                    "appName": "任务节奏看板",
                    "initPrompt": "创建一个任务节奏看板",
                    "codeGenType": "html",
                    "generationStatus": "SUCCEEDED",
                    "priority": 0,
                }
            ),
        )
        return

    if path == "/api/chatHistory/list/page/vo":
        payload = request.post_data_json or {}
        is_older_page = payload.get("beforeId") is not None
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "records": OLDER_HISTORY if is_older_page else LATEST_HISTORY,
                    "hasMore": not is_older_page,
                    "nextCursor": None if is_older_page else "11",
                }
            ),
        )
        return

    if path == "/api/app/preview":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "previewUrl": f"{BASE_URL}/mock-preview",
                    "expiresAt": int(time.time() * 1000) + 600_000,
                }
            ),
        )
        return

    if path == "/mock-preview":
        route.fulfill(
            status=200,
            content_type="text/html; charset=utf-8",
            body="""
                <!doctype html>
                <html lang="zh-CN">
                  <head><meta charset="utf-8"></head>
                  <body style="margin:0;font-family:Arial,sans-serif;background:#f7fafc;color:#10233f">
                    <main style="padding:32px">
                      <h1 style="font-size:24px">任务节奏看板</h1>
                      <p>今日任务 8 · 已完成 5 · 进行中 3</p>
                    </main>
                  </body>
                </html>
            """,
        )
        return

    route.continue_()


def assert_no_page_overflow(page, label):
    metrics = page.evaluate(
        """() => ({
          viewport: document.documentElement.clientWidth,
          content: document.documentElement.scrollWidth,
        })"""
    )
    assert metrics["content"] <= metrics["viewport"] + 1, (
        f"{label} has horizontal overflow: {metrics}"
    )


def run():
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**browser_launch_options())
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            device_scale_factor=1,
            permissions=["clipboard-read", "clipboard-write"],
        )
        page = context.new_page()
        console_errors = []
        page_errors = []
        page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error"
            else None,
        )
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        page.route("**/*", handle_route)

        page.goto(f"{BASE_URL}/admin/chatManage", wait_until="networkidle")
        assert page.get_by_role("heading", name="对话管理").is_visible()
        assert page.locator(".chat-admin__table tbody tr.ant-table-row").count() == len(
            ADMIN_HISTORY
        )
        assert page.locator(".chat-admin__mobile").is_hidden()
        assert_no_page_overflow(page, "desktop chat management")
        page.screenshot(path=ARTIFACT_DIR / "admin-desktop.png", full_page=True)

        page.get_by_role("button", name="全文").first.click()
        assert page.get_by_role("dialog").is_visible()
        assert "页面更新完成" in page.get_by_role("dialog").inner_text()
        page.get_by_role("button", name="Close", exact=True).click()

        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE_URL}/admin/chatManage", wait_until="networkidle")
        assert page.locator(".chat-admin__table").is_hidden()
        assert page.locator(".chat-admin__mobile").is_visible()
        assert_no_page_overflow(page, "mobile chat management")
        page.screenshot(path=ARTIFACT_DIR / "admin-mobile.png", full_page=True)

        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(
            f"{BASE_URL}/app/12?view=owner&source=qa",
            wait_until="networkidle",
        )
        page.wait_for_timeout(600)
        assert "view=" not in page.url
        assert "source=qa" in page.url
        assert page.locator(".conversation-message").count() == 10
        assert page.locator(".conversation-message--user").count() == 5
        assert page.locator(".conversation-message--assistant").count() == 5
        assert page.locator(".markdown-code-block--html .hljs-tag").count() > 0
        assert page.locator(".markdown-code-block--css .hljs-selector-class").count() > 0
        assert page.locator(".markdown-code-block--javascript .hljs-keyword").count() > 0
        assert page.locator("iframe").is_visible()
        assert_no_page_overflow(page, "desktop application workspace")
        copy_html_button = page.get_by_role("button", name="复制 HTML 代码")
        copy_html_button.click()
        playwright_expect(copy_html_button).to_have_text("已复制")
        page.screenshot(path=ARTIFACT_DIR / "workspace-desktop.png", full_page=True)
        page.locator(".markdown-message").last.screenshot(
            path=ARTIFACT_DIR / "markdown-code-desktop.png"
        )

        page.get_by_role("button", name="加载更早消息").click()
        page.wait_for_function(
            "document.querySelectorAll('.conversation-message').length === 20"
        )
        assert "更早的第 1 条对话内容" in page.locator(".conversation-message").first.inner_text()
        assert page.locator(".conversation-history-control").count() == 0

        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE_URL}/app/12", wait_until="networkidle")
        page.wait_for_timeout(600)
        assert page.locator(".preview-pane").is_visible()
        assert page.locator("iframe").is_visible()
        assert_no_page_overflow(page, "mobile application preview")
        page.screenshot(path=ARTIFACT_DIR / "workspace-mobile-preview.png", full_page=True)

        page.get_by_role("button", name="对话", exact=True).click()
        page.wait_for_timeout(500)
        assert page.locator(".conversation-pane").is_visible()
        assert page.locator(".conversation-message").count() == 10
        assert_no_page_overflow(page, "mobile application conversation")
        page.screenshot(path=ARTIFACT_DIR / "workspace-mobile-chat.png", full_page=True)

        context.close()
        browser.close()

    assert not console_errors, f"Browser console errors: {console_errors}"
    assert not page_errors, f"Unhandled page errors: {page_errors}"
    print("chat-history browser QA passed")


if __name__ == "__main__":
    run()
