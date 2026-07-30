import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import BrowserContext, Page, Route, sync_playwright

from qa_support import app_url, browser_launch_options


ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "tests" / "artifacts"
BASE_URL = app_url()
FUTURE_EXPIRY = 1_900_000_000_000


def spaced_label(value: str):
    return re.compile(r"\s*".join(re.escape(character) for character in value))


def app_record(index: int, name: str | None = None, priority: int = 0) -> dict:
    app_id = str(index)
    return {
        "id": app_id,
        "appName": name or f"业务应用 {index}",
        "cover": None,
        "codeGenType": "html" if index % 2 else "vue_project",
        "deployKey": f"qa-app-{index}" if index % 3 == 0 else None,
        "deployUrl": f"https://apps.example.com/qa-{index}" if index % 3 == 0 else None,
        "deployedTime": "2026-07-24T10:00:00+08:00" if index % 3 == 0 else None,
        "priority": priority,
        "userId": "7",
        "createTime": "2026-07-20T09:00:00+08:00",
        "updateTime": f"2026-07-{20 + (index % 5):02d}T10:00:00+08:00",
    }


class MockBackend:
    def __init__(self, role: str):
        self.role = role
        self.owner_apps = [app_record(index) for index in range(1, 10)]
        self.admin_apps = [
            app_record(201, "普通应用", 0),
            app_record(202, "待删除应用", 10),
            app_record(203, "现有精选应用", 99),
        ]
        self.created_prompt = ""
        self.generation_error_message: str | None = None
        self.request_log: list[tuple[str, dict]] = []
        self.unhandled_api: list[str] = []

    @staticmethod
    def respond_json(route: Route, data, code: int = 0, status: int = 200, message: str = "ok"):
        route.fulfill(
            status=status,
            content_type="application/json; charset=utf-8",
            body=json.dumps(
                {"code": code, "data": data, "message": message},
                ensure_ascii=False,
            ),
        )

    @staticmethod
    def request_json(route: Route) -> dict:
        try:
            return route.request.post_data_json or {}
        except Exception:
            return {}

    @staticmethod
    def paged(records: list[dict], body: dict) -> dict:
        name = str(body.get("appName") or "").strip()
        deploy_key = str(body.get("deployKey") or "").strip()
        filtered = [
            record
            for record in records
            if (not name or name in record["appName"])
            and (not deploy_key or deploy_key in (record.get("deployKey") or ""))
        ]
        page = max(1, int(body.get("pageNum") or 1))
        size = max(1, int(body.get("pageSize") or 10))
        start = (page - 1) * size
        return {
            "records": filtered[start : start + size],
            "total": len(filtered),
            "current": page,
            "size": size,
        }

    def owner_detail(self, app_id: str) -> dict | None:
        record = next((item for item in self.owner_apps if item["id"] == app_id), None)
        if not record:
            return None
        return {
            **record,
            "initPrompt": self.created_prompt
            if app_id == "101"
            else "创建一个清晰、可操作的业务应用",
        }

    def handle(self, route: Route):
        parsed = urlparse(route.request.url)
        path = parsed.path
        query = parse_qs(parsed.query)

        if path.startswith("/mock-preview/"):
            route.fulfill(
                status=200,
                content_type="text/html; charset=utf-8",
                body="""
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; color: #17324d; background: #f7fbff; font-family: Arial, sans-serif; }
      header { padding: 28px 34px; color: white; background: #126bee; }
      main { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; padding: 30px; }
      article { min-height: 140px; padding: 22px; background: white; border: 1px solid #dbe6f2; border-radius: 8px; }
      b { display: block; margin-top: 18px; color: #08a88a; font-size: 28px; }
    </style>
  </head>
  <body>
    <header><h1 id="preview-title">门店巡检面板</h1><p>今日任务与异常处理</p></header>
    <main><article>待巡检<b>12</b></article><article>已完成<b>28</b></article><article>异常项<b>3</b></article></main>
  </body>
</html>
""",
            )
            return

        if path == "/mock-cover/admin.svg":
            route.fulfill(
                status=200,
                content_type="image/svg+xml",
                body=(
                    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">'
                    '<rect width="64" height="64" fill="#126bee"/></svg>'
                ),
            )
            return

        if not path.startswith("/api/"):
            route.continue_()
            return

        body = self.request_json(route)
        self.request_log.append((path, body))

        if path == "/api/user/get/login":
            self.respond_json(
                route,
                {
                    "id": "1" if self.role == "admin" else "7",
                    "userAccount": f"qa-{self.role}",
                    "userName": "QA 管理员" if self.role == "admin" else "QA 创建者",
                    "userRole": self.role,
                    "needChangePassword": False,
                },
            )
        elif path == "/api/app/my/list/page/vo":
            self.respond_json(route, self.paged(self.owner_apps, body))
        elif path == "/api/app/good/list/page/vo":
            featured = [app_record(301, "精选排班", 99), app_record(302, "精选巡检", 99)]
            self.respond_json(route, self.paged(featured, body))
        elif path == "/api/app/add":
            self.created_prompt = str(body.get("initPrompt") or "")
            created = {
                **app_record(101, "生成中的应用"),
                "codeGenType": None,
                "deployKey": None,
                "deployUrl": None,
            }
            self.owner_apps.insert(0, created)
            self.respond_json(route, "101")
        elif path == "/api/app/get/vo":
            app_id = str((query.get("id") or [""])[0])
            detail = self.owner_detail(app_id)
            if detail:
                self.respond_json(route, detail)
            else:
                self.respond_json(route, None, code=40400, status=404, message="应用不存在")
        elif path == "/api/chatHistory/list/page/vo":
            self.respond_json(
                route,
                {
                    "records": [],
                    "hasMore": False,
                    "nextCursor": None,
                },
            )
        elif path == "/api/app/chat/gen/code":
            app_id = str(body.get("appId") or "")
            if self.generation_error_message:
                route.fulfill(
                    status=200,
                    content_type="text/event-stream; charset=utf-8",
                    body=(
                        'data: {"d":"已保留的部分内容"}\n\n'
                        "event: error\n"
                        + "data: "
                        + json.dumps(
                            {
                                "code": 50001,
                                "message": self.generation_error_message,
                                "status": "FAILED",
                            },
                            ensure_ascii=False,
                        )
                        + "\n\n"
                    ),
                    headers={"Cache-Control": "no-cache"},
                )
                return

            target = next((item for item in self.owner_apps if item["id"] == app_id), None)
            if target:
                target["appName"] = "QA 巡检应用"
                target["codeGenType"] = "html"
            chunks = [
                'data: {"d":"页面结构"}\n\n',
                'data: {"d":"已生成"}\n\n',
                "event: done\n",
                f'data: {{"previewUrl":"{BASE_URL}/mock-preview/101","expiresAt":1900000000000}}\n\n',
            ]
            route.fulfill(
                status=200,
                content_type="text/event-stream; charset=utf-8",
                body="".join(chunks),
                headers={"Cache-Control": "no-cache"},
            )
        elif path == "/api/app/preview":
            app_id = str(body.get("appId") or "")
            self.respond_json(
                route,
                {
                    "previewUrl": f"{BASE_URL}/mock-preview/{app_id}?refresh=1",
                    "expiresAt": FUTURE_EXPIRY,
                },
            )
        elif path == "/api/app/deploy":
            app_id = str((query.get("appId") or [""])[0])
            target = next((item for item in self.owner_apps if item["id"] == app_id), None)
            if target:
                target["deployKey"] = "qa-inspection"
                target["deployUrl"] = "https://apps.example.com/qa-inspection"
            self.respond_json(
                route,
                {
                    "deployKey": "qa-inspection",
                    "deployUrl": "https://apps.example.com/qa-inspection",
                    "deployedTime": "2026-07-25T16:00:00+08:00",
                },
            )
        elif path == "/api/app/update":
            app_id = str(body.get("id") or "")
            target = next((item for item in self.owner_apps if item["id"] == app_id), None)
            if target:
                target["appName"] = str(body.get("appName") or target["appName"])
            self.respond_json(route, True)
        elif path == "/api/app/delete":
            app_id = str(body.get("id") or "")
            self.owner_apps = [item for item in self.owner_apps if item["id"] != app_id]
            self.respond_json(route, True)
        elif path == "/api/app/admin/list/page/vo":
            self.respond_json(route, self.paged(self.admin_apps, body))
        elif path == "/api/app/admin/get/vo":
            app_id = str((query.get("id") or [""])[0])
            target = next((item for item in self.admin_apps if item["id"] == app_id), None)
            if target:
                self.respond_json(
                    route,
                    {**target, "initPrompt": "创建一个管理员验收应用"},
                )
            else:
                self.respond_json(route, None, code=40400, status=404, message="应用不存在")
        elif path == "/api/app/admin/update":
            app_id = str(body.get("id") or "")
            target = next((item for item in self.admin_apps if item["id"] == app_id), None)
            if target:
                for field in ("appName", "cover", "priority"):
                    if field in body:
                        target[field] = body[field]
            self.respond_json(route, True)
        elif path == "/api/app/admin/delete":
            app_id = str(body.get("id") or "")
            self.admin_apps = [item for item in self.admin_apps if item["id"] != app_id]
            self.respond_json(route, True)
        else:
            self.unhandled_api.append(path)
            self.respond_json(route, None, code=50000, status=500, message="Unhandled QA route")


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


def assert_no_horizontal_overflow(page: Page):
    dimensions = page.evaluate(
        """() => ({
          viewport: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth
        })"""
    )
    assert dimensions["documentWidth"] <= dimensions["viewport"] + 1, dimensions
    assert dimensions["bodyWidth"] <= dimensions["viewport"] + 1, dimensions


def assert_focus_visible(page: Page):
    page.keyboard.press("Tab")
    focus = page.evaluate(
        """() => {
          const active = document.activeElement;
          const style = getComputedStyle(active);
          return {
            tag: active?.tagName,
            className: active?.className,
            html: active?.outerHTML?.slice(0, 240),
            width: style.outlineWidth,
            style: style.outlineStyle,
          };
        }"""
    )
    assert focus["tag"] not in (None, "BODY")
    assert focus["width"] != "0px" and focus["style"] != "none", focus


def new_context(browser, backend: MockBackend, viewport: dict) -> tuple[BrowserContext, Page, list[str]]:
    context = browser.new_context(viewport=viewport, locale="zh-CN")
    context.route("**/*", backend.handle)
    page = context.new_page()
    errors: list[str] = []
    attach_diagnostics(page, errors)
    return context, page, errors


def owner_desktop_flow(browser):
    backend = MockBackend("user")
    context, page, errors = new_context(browser, backend, {"width": 1440, "height": 1000})

    page.goto(BASE_URL)
    page.wait_for_load_state("networkidle")
    page.screenshot(path=ARTIFACTS / "recon-home-desktop.png", full_page=True)
    assert page.get_by_role(
        "heading", name=spaced_label("把脑海里的工作方式写成一个应用")
    ).is_visible()
    assert page.get_by_role("heading", name="我的应用").is_visible()
    assert page.get_by_role("heading", name="精选应用").is_visible()
    assert_no_horizontal_overflow(page)
    assert_focus_visible(page)

    page.get_by_label("描述你想创建的应用").fill("创建一个门店巡检应用，支持异常跟踪")
    page.get_by_role("button", name="发送需求并开始创建").click()
    page.wait_for_url("**/app/101")
    page.get_by_text("页面结构已生成", exact=True).wait_for()

    iframe = page.locator("iframe")
    iframe.wait_for()
    assert iframe.get_attribute("sandbox") == "allow-scripts"
    frame = page.frame_locator("iframe")
    assert frame.locator("#preview-title").text_content() == "门店巡检面板"
    box = iframe.bounding_box()
    assert box and box["width"] > 500 and box["height"] > 300, box
    page.screenshot(path=ARTIFACTS / "workspace-desktop.png", full_page=True)
    preview_bytes = iframe.screenshot(path=ARTIFACTS / "preview-frame.png")
    assert len(preview_bytes) > 5000
    assert_no_horizontal_overflow(page)
    workspace_size = page.evaluate(
        """() => ({
          viewportHeight: innerHeight,
          documentHeight: document.documentElement.scrollHeight,
          transcriptScrollable: document.querySelector('.conversation-transcript').scrollHeight >=
            document.querySelector('.conversation-transcript').clientHeight
        })"""
    )
    assert workspace_size["documentHeight"] <= workspace_size["viewportHeight"] + 1, workspace_size

    page.locator(".workspace-toolbar__deploy").click()
    page.get_by_text("应用已经可以访问", exact=True).wait_for()
    page.get_by_text("https://apps.example.com/qa-inspection", exact=True).wait_for()
    assert page.get_by_role("link", name="打开应用").get_attribute("href") == (
        "https://apps.example.com/qa-inspection"
    )

    page.get_by_role("link", name="设置").click()
    page.wait_for_url("**/app/101/edit")
    page.locator(".owner-app-edit__form-panel input").fill("QA 巡检应用 2.0")
    page.get_by_role("button", name="保存更改").click()
    page.wait_for_url("**/app/101")
    page.locator("iframe").wait_for()
    page.wait_for_load_state("networkidle")

    page.goto(BASE_URL)
    page.wait_for_load_state("networkidle")
    collection = page.locator(".app-collection").first
    collection.get_by_label("我的应用名称筛选").fill("QA 巡检")
    collection.get_by_role("button", name=spaced_label("查询")).click()
    page.get_by_text("QA 巡检应用 2.0", exact=True).wait_for()
    collection.get_by_role("button", name=spaced_label("重置")).click()
    page.locator(".ant-pagination-item-2").first.click()
    page.wait_for_timeout(100)
    assert any(
        path == "/api/app/my/list/page/vo" and body.get("pageNum") == 2
        for path, body in backend.request_log
    )

    collection.get_by_label("我的应用名称筛选").fill("QA 巡检")
    collection.get_by_role("button", name=spaced_label("查询")).click()
    card = page.locator(".app-card").filter(has_text="QA 巡检应用 2.0")
    card.get_by_role("button", name=spaced_label("删除")).click()
    page.get_by_role("button", name="确认删除").click()
    page.get_by_text("还没有应用", exact=True).wait_for()

    page.goto(f"{BASE_URL}/admin/appManage")
    page.wait_for_url("**/403")
    page.get_by_role("heading", name="这条权限分支不属于当前账号").wait_for()
    assert not any(path == "/api/app/admin/list/page/vo" for path, _ in backend.request_log)

    assert not backend.unhandled_api, backend.unhandled_api
    assert not errors, errors
    context.close()


def owner_mobile_flow(browser):
    backend = MockBackend("user")
    context, page, errors = new_context(browser, backend, {"width": 390, "height": 844})

    page.goto(BASE_URL)
    page.wait_for_load_state("networkidle")
    page.screenshot(path=ARTIFACTS / "home-mobile.png", full_page=True)
    assert page.locator(".app-collection__grid").first.evaluate(
        "el => getComputedStyle(el).gridTemplateColumns.split(' ').length"
    ) == 1
    assert_no_horizontal_overflow(page)

    page.goto(f"{BASE_URL}/app/1")
    page.wait_for_load_state("networkidle")
    switcher = page.locator(".workspace-view-switch")
    assert switcher.is_visible()
    switcher.get_by_text("对话", exact=True).click()
    assert page.locator(".conversation-pane").is_visible()
    assert not page.locator(".preview-pane").is_visible()
    switcher.get_by_text("预览", exact=True).click()
    assert page.locator(".preview-pane").is_visible()
    assert not page.locator(".conversation-pane").is_visible()
    mobile_frame = page.frame_locator("iframe")
    mobile_frame.locator("#preview-title").wait_for()
    page.wait_for_timeout(250)
    page.screenshot(path=ARTIFACTS / "workspace-mobile.png", full_page=True)
    assert_no_horizontal_overflow(page)

    assert not backend.unhandled_api, backend.unhandled_api
    assert not errors, errors
    context.close()


def generation_error_flow(browser):
    backend = MockBackend("user")
    backend.generation_error_message = "AI 返回内容不完整，请重试"
    context, page, errors = new_context(browser, backend, {"width": 1280, "height": 900})

    page.goto(f"{BASE_URL}/app/1")
    page.wait_for_load_state("networkidle")
    iframe = page.locator("iframe")
    iframe.wait_for()
    previous_preview = iframe.get_attribute("src")

    page.locator(".conversation-composer textarea").fill("继续调整页面")
    page.locator(".conversation-send").click()
    page.get_by_text("AI 返回内容不完整，请重试", exact=True).wait_for()

    page.get_by_text("已保留的部分内容", exact=True).wait_for()
    page.get_by_text("回复未完成", exact=True).wait_for()
    assert page.get_by_text("生成连接提前结束，请重试", exact=True).count() == 0
    assert iframe.get_attribute("src") == previous_preview
    assert not backend.unhandled_api, backend.unhandled_api
    assert not errors, errors
    context.close()


def admin_desktop_flow(browser):
    backend = MockBackend("admin")
    context, page, errors = new_context(browser, backend, {"width": 1440, "height": 1000})

    page.goto(f"{BASE_URL}/admin/appManage")
    page.wait_for_load_state("networkidle")
    page.get_by_role("heading", name="应用管理").wait_for()
    assert page.get_by_text("应用管理", exact=True).count() >= 2
    page.screenshot(path=ARTIFACTS / "admin-apps-desktop.png", full_page=True)
    assert_no_horizontal_overflow(page)

    page.locator("summary").click()
    page.get_by_placeholder("标识包含").fill("qa-app")
    page.locator(".app-admin__filter-actions").get_by_role(
        "button", name=spaced_label("查询")
    ).click()
    page.locator(".app-admin__table").get_by_text("普通应用", exact=True).wait_for()
    page.get_by_role("button", name=spaced_label("重置")).click()
    page.locator(".app-admin__table").get_by_text("待删除应用", exact=True).wait_for()

    row = page.locator(".ant-table-tbody tr").filter(has_text="普通应用")
    row.get_by_role("button", name=spaced_label("精选")).click()
    page.get_by_text("99 / 精选", exact=True).first.wait_for()
    assert any(
        path == "/api/app/admin/update" and body.get("priority") == 99
        for path, body in backend.request_log
    )

    row = page.locator(".ant-table-tbody tr").filter(has_text="普通应用")
    row.get_by_role("button", name=spaced_label("编辑")).click()
    page.wait_for_url("**/admin/app/201/edit")
    fields = page.locator(".admin-app-edit__form-panel input")
    fields.nth(0).fill("管理员修改应用")
    fields.nth(1).fill(f"{BASE_URL}/mock-cover/admin.svg")
    fields.nth(2).fill("99")
    page.get_by_role("button", name="保存更改").click()
    page.wait_for_url("**/admin/appManage")
    page.locator(".app-admin__table").get_by_text("管理员修改应用", exact=True).wait_for()

    delete_row = page.locator(".ant-table-tbody tr").filter(has_text="待删除应用")
    delete_row.get_by_role("button", name=spaced_label("删除")).click()
    page.get_by_role("button", name="确认删除").click()
    page.wait_for_timeout(100)
    assert page.get_by_text("待删除应用", exact=True).count() == 0
    page.screenshot(path=ARTIFACTS / "admin-apps-after-actions.png", full_page=True)

    assert not backend.unhandled_api, backend.unhandled_api
    assert not errors, errors
    context.close()


def admin_mobile_flow(browser):
    backend = MockBackend("admin")
    context, page, errors = new_context(browser, backend, {"width": 390, "height": 844})

    page.goto(f"{BASE_URL}/admin/appManage")
    page.wait_for_load_state("networkidle")
    assert not page.locator(".app-admin__table").is_visible()
    assert page.locator(".app-admin__mobile").is_visible()
    assert page.locator(".admin-app-card").count() == 3
    first_card = page.locator(".admin-app-card").first
    for label in ("编辑", "精选", "删除"):
        assert first_card.get_by_role("button", name=spaced_label(label)).is_visible()
    page.screenshot(path=ARTIFACTS / "admin-apps-mobile.png", full_page=True)
    assert_no_horizontal_overflow(page)

    assert not backend.unhandled_api, backend.unhandled_api
    assert not errors, errors
    context.close()


def reduced_motion_check(browser):
    backend = MockBackend("user")
    context = browser.new_context(
        viewport={"width": 1100, "height": 800},
        reduced_motion="reduce",
        locale="zh-CN",
    )
    context.route("**/*", backend.handle)
    page = context.new_page()
    page.goto(BASE_URL)
    page.wait_for_load_state("networkidle")
    animation = page.locator(".app-home").evaluate("el => getComputedStyle(el).animationName")
    assert animation == "none", animation
    context.close()


def main():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**browser_launch_options())
        owner_desktop_flow(browser)
        owner_mobile_flow(browser)
        generation_error_flow(browser)
        admin_desktop_flow(browser)
        admin_mobile_flow(browser)
        reduced_motion_check(browser)
        browser.close()
    print(
        "Browser QA passed: owner, admin, desktop, mobile, iframe, SSE error, reduced motion"
    )


if __name__ == "__main__":
    main()
