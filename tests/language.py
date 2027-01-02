"""Check language persistence, switching, Hindi recall and a simulated microphone."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv("SURVEY_URL", "http://localhost:8080/")
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=[
        "--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    for role in ("", "&role=retailer"):
        page = browser.new_page(viewport={"width":320,"height":650}, reduced_motion="reduce")
        page.set_default_timeout(10000)
        page.route("https://**", lambda route: route.abort())
        page.goto(base + "?test" + role)
        page.click("#start-hi")
        page.reload()
        assert page.evaluate("document.documentElement.lang==='hi' && s.language==='hi'")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if role:
            page.click(".pick:last-child")
            page.fill("#other-text","खिलौने की दुकान")
            page.click("#record")
            page.wait_for_selector("#record:has-text('रोकें')")
            page.wait_for_timeout(550)
            page.click("#record")
            page.wait_for_selector("#record-status:has-text('रिकॉर्ड हो गया')")
            page.click("#remove-audio")
            page.click("#other-next")
            page.wait_for_selector(".shelf-pack")
            assert page.evaluate('s.answers.T01==="Other" && s.answers.T01_other==="खिलौने की दुकान"')
        else:
            assert page.evaluate('recallConflict({F01:[NONE],R01:"फेविबॉन्ड"})')
            page.locator(".gender button").first.click()
            page.locator(".age button").nth(2).click()
            page.wait_for_selector(".place")
            assert not page.locator("#next").count()
            page.locator(".place .pick").last.click()
            assert page.inner_text("#next").startswith("आगे बढ़ें")
            page.fill("#other-text","खेती")
            page.click("#next")
            assert page.evaluate('s.answers.D03_other==="खेती"')
            page.click("#previous")
            page.locator(".place .pick").first.click()
            assert page.is_visible(".glue-scene")
            assert page.evaluate('s.answers.D03==="School student" && !s.answers.D03_other')
            for _ in range(4):
                page.click("#previous")
            page.click("#start")
            assert page.inner_text("h2")=="What’s your gender?"
        page.evaluate("restartInterview()")
        assert page.is_visible("#start-hi") and page.is_visible("#start")
        page.close()
    browser.close()
