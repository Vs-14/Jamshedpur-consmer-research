"""Exercise the live routes with every Sheets request intercepted."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv("SURVEY_URL", "http://localhost:8080/")
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width":360,"height":740}, reduced_motion="reduce")
    sent, errors = [], []
    online = True

    def capture(route):
        sent.append(route.request.post_data_json)
        route.fulfill(json={"ok":online}, headers={"Access-Control-Allow-Origin":"*"})

    def open_survey(query=""):
        page = ctx.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(20000)
        page.goto(url + query)
        return page

    ctx.route("https://script.google.com/**", capture)
    p = open_survey("?fw=TEAM7")
    other = open_survey()
    p.click("#start")
    p.locator(".gender .pick").first.click()
    p.wait_for_selector(".age")
    other.click("#start")
    assert "another tab" in other.inner_text("body")
    other.close()
    p.reload()
    p.locator(".age .pick").nth(3).click()
    p.locator(".place .pick").first.click()
    p.reload()
    assert p.is_visible(".glue-scene") and p.evaluate("s.answers.D03")== "College student"
    p.locator(".glue .pick").nth(1).click()
    p.wait_for_selector(".recall")
    p.locator(".recall .pick").first.click()
    p.fill("#brand-name","Test recall")
    p.reload()
    assert p.input_value("#brand-name")=="Test recall"
    p.click("#next")
    p.get_by_role("button",name="Fevibond",exact=True).click()
    p.evaluate("flush()")
    before = p.evaluate("[s.id,s.orders,s.answers,s.startedAt,s.draft]")
    p.close()
    p = open_survey()
    assert p.evaluate("[s.id,s.orders,s.answers,s.startedAt,s.draft]")==before
    assert p.locator(".brands [aria-pressed=true]").count()==1
    p.click("#next")
    p.get_by_role("button",name="Yes",exact=True).click()
    p.wait_for_function("s.current==='U06'")
    print("Opening, text, selection order, close and reopen passed")
    # Move to the pricing screen and exercise the actual controls.
    p.evaluate("s.answers.W00='Yes';s.current='W01';render()")
    p.locator(".money .pick").nth(1).click()
    p.reload()
    assert p.inner_text("#total")=="₹20"
    p.click("#next")
    p.locator(".mix-options .pick").first.click()
    p.reload()
    assert p.locator(".mix-options [aria-pressed=true]").count()==1
    online = False
    for i in [1,2]:
        p.locator(".mix-options .pick").nth(i).click()
    p.wait_for_selector("#retry")
    assert p.is_disabled("#new")
    p.reload()
    p.wait_for_selector("#retry")
    assert p.is_disabled("#new")
    online = True
    p.click("#retry")
    p.wait_for_function("!pending[s.id]")
    assert {"awarenessSegment","usageSegment","purchaseSegment","consumerSegment"} <= sent[-1]["answers"].keys()
    assert sent[-1]["status"]=="complete" and sent[-1]["answers"]["W01"]=="₹20"
    assert all(r["participantId"]==before[0] and "deviceId" not in r and "fieldworker" not in r for r in sent)
    assert p.is_enabled("#new")
    p.click("#edit-mix")
    p.click("#back")
    assert p.locator(".reveal").count() and sent[-1]["status"]=="complete"
    p.reload()
    assert not p.locator("#start").count()
    p.click("#new")
    assert p.evaluate("s.id")!=before[0]
    p.click("#start")
    p.locator(".gender .pick").first.click()
    p.wait_for_selector(".age")
    p.evaluate("flush()")
    assert sent[-1]["participantId"]!=before[0]
    count=len(sent)
    for query in ["?test","?preview=full","?role=retailer&test"]:
        p.goto(url+query)
        p.click("#start")
        p.locator(".pick").first.click() if query!="?preview=full" else None
        p.evaluate("flush()")
        assert len(sent)==count
    print("Pricing, final choices, failed submission, retry, repeat submissions and practice isolation passed")
    p.goto(url+"?role=retailer")
    p.click("#start")
    p.locator(".retail-grid .pick").first.click()
    p.wait_for_function("s.current==='T02'")
    p.reload()
    assert p.locator(".retail-grid").count()
    for label in ["Never stocked","Low demand","None","No glue customers in 30 days","Reliable supply"]:
        p.get_by_role("button",name=label,exact=True).click()
    p.wait_for_selector(".shop-receipt")
    p.wait_for_function("!pending[s.id]")
    assert sent[-1]["role"]=="retailer" and sent[-1]["status"]=="complete"
    p.click("#new")
    assert p.evaluate("s.id")!=sent[-1]["participantId"]
    assert not errors, errors
    print("Retailer save, resume, receipt and reset passed")
