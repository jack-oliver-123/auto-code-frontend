import base64
import json
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, Route, sync_playwright

from qa_support import app_url, browser_launch_options


BASE_URL = app_url()
SCREENSHOT_DIR = Path("tests/browser/artifacts")
AVATAR_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAARUlEQVR4nO3PQQ0AIBDAsAP/nuGNAvZoFSzZOjNnyNi1dwfgUQCPAngUwKM AHgXwKIBHATwK4FEAjwJ4FMCjAB4F8CiARwE8CuBRAI8CeBTgowBeBfAojm8BfuYC3oAAAAAASUVORK5CYII=".replace(
        " ", ""
    )
)


def response(data):
    return json.dumps({"code": 0, "data": data, "message": "ok"}, ensure_ascii=False)


def app_record(app_id: str, name: str, creator_name=None, avatar=None):
    record = {
        "id": app_id,
        "appName": name,
        "cover": None,
        "codeGenType": "vue_project",
        "deployKey": None,
        "deployUrl": None,
        "priority": 0,
        "userId": "7",
        "createTime": "2026-07-24T09:00:00+08:00",
        "updateTime": "2026-07-26T08:00:00+08:00",
    }
    if creator_name:
        record["userName"] = creator_name
    if avatar:
        record["userAvatar"] = avatar
    return record


def mock_backend(route: Route):
    path = urlparse(route.request.url).path

    if path.startswith("/mock-assets/"):
        route.fulfill(status=200, content_type="image/png", body=AVATAR_PNG)
        return

    if path == "/api/user/get/login":
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response(
                {
                    "id": "7",
                    "userAccount": "qa-builder",
                    "userName": "QA 创建者",
                    "userAvatar": f"{BASE_URL}/mock-assets/owner.png",
                    "userRole": "user",
                    "needChangePassword": False,
                }
            ),
        )
        return

    if path == "/api/app/my/list/page/vo":
        records = [
            app_record(
                "101",
                "这是一个用于验证超长应用标题在卡片中能够稳定省略且不会挤压创建者信息的应用",
            ),
            app_record("102", "巡检助手"),
        ]
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({"records": records, "total": 2, "current": 1, "size": 8}),
        )
        return

    if path == "/api/app/good/list/page/vo":
        records = [
            {
                **app_record(
                    "201",
                    "精选排班工具",
                    "陈默",
                    f"{BASE_URL}/mock-assets/featured.png",
                ),
                "priority": 99,
            }
        ]
        route.fulfill(
            status=200,
            content_type="application/json",
            body=response({"records": records, "total": 1, "current": 1, "size": 8}),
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


def verify_card_geometry(page: Page, collection_index: int, expected_creator: str):
    card = page.locator(".app-collection").nth(collection_index).locator(".app-card").first
    card.scroll_into_view_if_needed()
    card.wait_for(state="visible")

    avatar = card.locator(".app-card__avatar")
    identity = card.locator(".app-card__identity")
    title = card.locator(".app-card__title-row button")
    nickname = card.locator(".app-card__identity > span")
    status = card.locator(".app-card__status")

    assert nickname.inner_text() == expected_creator
    boxes = page.evaluate(
        """([avatar, identity, title, nickname, status]) => {
          const rect = (node) => {
            const value = node.getBoundingClientRect()
            return { x: value.x, y: value.y, right: value.right, bottom: value.bottom }
          }
          return [rect(avatar), rect(identity), rect(title), rect(nickname), rect(status)]
        }""",
        [
            avatar.element_handle(),
            identity.element_handle(),
            title.element_handle(),
            nickname.element_handle(),
            status.element_handle(),
        ],
    )
    avatar_box, identity_box, title_box, nickname_box, status_box = boxes
    assert avatar_box["right"] <= identity_box["x"]
    assert title_box["bottom"] <= nickname_box["y"] + 1
    assert identity_box["bottom"] <= status_box["y"]

    image = avatar.locator("img")
    assert image.count() == 1
    assert image.evaluate("node => node.complete && node.naturalWidth > 0")


def verify_viewport(browser: Browser, width: int, height: int, screenshot_name: str):
    errors: list[str] = []
    page = browser.new_page(viewport={"width": width, "height": height})
    attach_diagnostics(page, errors)
    page.route("**/*", mock_backend)
    page.goto(BASE_URL, wait_until="networkidle")

    page.locator(".app-collection").first.wait_for(state="visible")
    verify_card_geometry(page, 0, "QA 创建者")
    verify_card_geometry(page, 1, "陈默")

    first_title = page.locator(".app-collection").first.locator(
        ".app-card__title-row button"
    ).first
    title_style = first_title.evaluate(
        """node => ({
          clientWidth: node.clientWidth,
          scrollWidth: node.scrollWidth,
          textOverflow: getComputedStyle(node).textOverflow,
          whiteSpace: getComputedStyle(node).whiteSpace
        })"""
    )
    assert title_style["scrollWidth"] > title_style["clientWidth"]
    assert title_style["textOverflow"] == "ellipsis"
    assert title_style["whiteSpace"] == "nowrap"
    assert page.locator("body").inner_text().find("APP /") == -1
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    first_collection = page.locator(".app-collection").first
    first_collection.scroll_into_view_if_needed()
    first_collection.screenshot(path=str(SCREENSHOT_DIR / screenshot_name))
    assert not errors, errors
    page.close()


def main():
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**browser_launch_options())
        verify_viewport(browser, 1440, 1000, "app-card-desktop.png")
        verify_viewport(browser, 390, 844, "app-card-mobile.png")
        browser.close()
    print("App card browser QA passed: desktop and mobile")


if __name__ == "__main__":
    main()
