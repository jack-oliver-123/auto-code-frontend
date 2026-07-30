import json
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, Route, sync_playwright

from qa_support import app_url, browser_launch_options


BASE_URL = app_url()
SCREENSHOT_DIR = Path("tests/browser/artifacts")


def response(data):
    return json.dumps({"code": 0, "data": data, "message": "ok"}, ensure_ascii=False)


APP = {
    "id": "101",
    "appName": "库存协作台",
    "cover": None,
    "codeGenType": "vue_project",
    "deployKey": "inventory-board",
    "deployUrl": "https://apps.example.com/inventory-board",
    "priority": 99,
    "userId": "7",
    "createTime": "2026-07-24T09:00:00+08:00",
    "updateTime": "2026-07-26T08:00:00+08:00",
}

CHAT = {
    "id": "301",
    "appId": "101",
    "userId": "7",
    "messageType": "ai",
    "message": "页面已经生成，可以继续调整筛选条件。",
    "createTime": "2026-07-26T08:30:00+08:00",
}

USER = {
    "id": "7",
    "userAccount": "qa-admin",
    "userName": "QA 管理员",
    "userRole": "admin",
    "userProfile": "负责应用和对话审核",
    "createTime": "2026-07-20T08:00:00+08:00",
}


def mock_backend(route: Route):
    path = urlparse(route.request.url).path

    if path == "/api/user/get/login":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({**USER, "needChangePassword": False}),
        )
        return

    if path == "/api/app/admin/list/page/vo":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({"records": [APP], "total": 1, "current": 1, "size": 20}),
        )
        return

    if path == "/api/chatHistory/admin/list/page/vo":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({"records": [CHAT], "total": 1, "current": 1, "size": 20}),
        )
        return

    if path == "/api/user/list/page/vo":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({"records": [USER], "total": 1, "current": 1, "size": 10}),
        )
        return

    if path.startswith("/api/"):
        route.fulfill(
            status=500,
            content_type="application/json",
            body=json.dumps({"code": 50000, "data": None, "message": f"Unhandled {path}"}),
        )
        return

    route.continue_()


def attach_diagnostics(page: Page, errors: list[str]):
    page.on(
        "console",
        lambda entry: errors.append(f"console:{entry.type}:{entry.text}")
        if entry.type == "error"
        else None,
    )
    page.on("pageerror", lambda error: errors.append(f"pageerror:{error}"))
    page.on(
        "requestfailed",
        lambda request: errors.append(
            f"requestfailed:{request.method}:{request.url}:{request.failure}"
        ),
    )


def open_page(page: Page, path: str, ready_selector: str):
    page.goto(f"{BASE_URL}{path}", wait_until="networkidle")
    page.locator(ready_selector).wait_for(state="visible")


def assert_no_horizontal_overflow(page: Page):
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def verify_desktop(browser: Browser):
    errors: list[str] = []
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    attach_diagnostics(page, errors)
    page.route("**/*", mock_backend)

    open_page(page, "/admin/appManage", ".app-admin")
    assert page.locator(".app-admin__table").is_visible()
    assert not page.locator(".app-admin__mobile").is_visible()
    assert page.locator(".app-admin__filter-grid .ant-select").is_visible()
    assert page.get_by_text("Vue 3 工程", exact=True).count() >= 1
    page.locator(".app-admin__actions").get_by_text("详情", exact=True).click()
    page.locator(".app-detail-modal").wait_for(state="visible")
    assert "库存协作台" in page.locator(".app-detail-modal").inner_text()
    assert "Vue 3 工程" in page.locator(".app-detail-modal").inner_text()
    page.locator(".app-detail-modal footer button").first.click()

    open_page(page, "/admin/chatManage", ".chat-admin")
    assert page.locator(".chat-admin__table").is_visible()
    page.locator(".chat-admin__actions").get_by_text("全文", exact=True).click()
    page.locator(".chat-history-detail").wait_for(state="visible")
    assert "页面已经生成" in page.locator(".chat-history-detail").inner_text()
    page.keyboard.press("Escape")

    open_page(page, "/admin/userManage", ".user-manage")
    assert page.locator(".user-directory__table").is_visible()
    assert page.get_by_text("QA 管理员", exact=True).count() >= 1
    assert_no_horizontal_overflow(page)

    page.screenshot(path=str(SCREENSHOT_DIR / "component-refactor-desktop.png"), full_page=True)
    assert not errors, errors
    page.close()


def verify_mobile(browser: Browser):
    errors: list[str] = []
    page = browser.new_page(viewport={"width": 390, "height": 844})
    attach_diagnostics(page, errors)
    page.route("**/*", mock_backend)

    open_page(page, "/admin/appManage", ".admin-app-card")
    assert not page.locator(".app-admin__table").is_visible()
    assert "Vue 3 工程" in page.locator(".admin-app-card").inner_text()
    page.locator(".admin-app-card__actions button").first.click()
    page.locator(".app-detail-modal").wait_for(state="visible")
    assert_no_horizontal_overflow(page)
    page.locator(".app-detail-modal footer button").first.click()

    open_page(page, "/admin/chatManage", ".chat-history-card")
    assert not page.locator(".chat-admin__table").is_visible()
    page.locator(".chat-history-card__actions button").first.click()
    page.locator(".chat-history-detail").wait_for(state="visible")
    assert "页面已经生成" in page.locator(".chat-history-detail").inner_text()
    page.keyboard.press("Escape")

    open_page(page, "/admin/userManage", ".user-directory-card")
    assert not page.locator(".user-directory__table").is_visible()
    assert "QA 管理员" in page.locator(".user-directory-card").inner_text()
    assert_no_horizontal_overflow(page)

    page.screenshot(path=str(SCREENSHOT_DIR / "component-refactor-mobile.png"), full_page=True)
    assert not errors, errors
    page.close()


def main():
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**browser_launch_options())
        verify_desktop(browser)
        verify_mobile(browser)
        browser.close()

    print("Component refactor browser QA passed: desktop and mobile")


if __name__ == "__main__":
    main()
