from playwright.sync_api import sync_playwright
import os

def play_game(page, game):
    pad=page.locator(".game-board svg")
    pad.wait_for()
    assert page.locator(".game-clock strong").inner_text()=="3.0 s"
    r=pad.bounding_box()
    assert page.locator('.'+game+'-game').count()==1
    if game=="roof":
        assert page.locator('.model-roof').count()==1
        edges=page.locator('.roof-edge')
        assert edges.count()==2
        for i in [0,0,1]:
            edges.nth(i).tap()
            assert edges.nth(i).get_attribute("aria-pressed")=="true"
            if not i: assert not page.locator('.finished').count()
        assert page.locator('.game-note').inner_text()=="Roof in place!"
    else:
        for x,y in [(.02,.02),(.16,.58),(.5,.5),(.5,.26)]:
            page.touchscreen.tap(r['x']+r['width']*x,r['y']+r['height']*y)
            assert page.locator('#back').is_enabled()
            assert not page.locator('#glue-bead').get_attribute('d')
        curve=page.locator('#toe-edge').evaluate("""edge=>Array.from({length:16},(_,i)=>{
            const p=edge.getPointAtLength(edge.getTotalLength()*i/15).matrixTransform(edge.getScreenCTM());
            return [p.x,p.y];
        })""")
        page.mouse.move(*curve[0])
        page.mouse.down()
        for point in curve[1:]: page.mouse.move(*point)
        assert page.locator('#glue-bead').evaluate('p=>p.getTotalLength()>300')
        page.mouse.up()
        assert page.locator("#glue-bead").get_attribute("d")
    page.wait_for_selector('.finished')
    page.wait_for_selector('.apply-game',state='detached')
    assert page.evaluate('!("application" in s) && !document.querySelector("#glue-bead")')

with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height in [(390,800),(320,568),(768,900)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,
                              reduced_motion='reduce' if width==320 else 'no-preference')
        page.set_default_timeout(20000)
        page.route("https://script.google.com/**",lambda r:r.abort())
        page.goto(os.getenv("SURVEY_URL","http://127.0.0.1:8080/")+"?test")
        page.tap("#start")
        for group,n in [('gender',3),('age',8),('place',7)]:
            page.wait_for_selector('.'+group)
            page.wait_for_timeout(400)
            buttons=page.locator('.pick')
            assert buttons.count()==n
            if group=='gender': assert buttons.all_inner_texts()==['Male','Female','Another gender']
            if group=='age': assert page.locator('.age svg').count()==8
            if group=='place': assert buttons.last.inner_text()=='Other'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width==390 and os.getenv("CAPTURE"):
                page.screenshot(path='/workspace/'+group+'.png')
            buttons.nth((0 if width==320 else 2 if width==768 else 1) if group=="gender" else 1).tap()
        page.tap("#next")
        page.wait_for_selector(".glue-scene")
        page.tap("#previous")
        page.tap("#previous")
        assert page.locator('.age [aria-pressed=true]').inner_text()=='13–17'
        page.locator(".age .pick").nth({320:0,390:5,768:7}[width]).tap()
        page.locator(".place .pick").last.tap()
        assert page.locator(".place [aria-pressed=true]").count()==1
        page.locator(".place .pick").first.tap()
        assert page.locator(".place [aria-pressed=true]").count()==1
        if width==320:
            assert page.locator(".place .pick").all_inner_texts()==["School student","Other"]
        else:
            page.locator(".place .pick").nth(1).tap()
            assert page.locator(".place [aria-pressed=true]").count()==1
            assert page.locator(".place .pick").first.get_attribute("aria-pressed")=="false"
        page.tap("#next")
        def wait(q):
            page.wait_for_function('id=>s.current===id && !document.querySelector(".apply-game,.glue-scene")',arg=q)
            assert not page.locator('.dots,progress,.progress-track,[role=progressbar]').count()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not page.locator(".pick").filter(has_text='undefined').count()
        def pick(q, label=None, multi=False):
            wait(q)
            tile=page.locator('.pick').first if label is None else page.get_by_role('button',name=label,exact=True)
            tile.tap()
            if multi: page.tap('#next')
        page.locator(".glue .pick").nth(int(width==320)).tap()
        wait('R01')
        assert page.locator('.recall .pick span:last-child').all_inner_texts()==['I remember a name','None comes to mind']
        if width==390:
            page.locator('.recall .pick').first.tap()
            page.fill('#brand-name','Fevibond')
            page.tap('#next')
        else: page.locator('.recall .pick').nth(1).tap()
        wait('F01')
        page.tap('#back')
        page.locator(".glue .pick").nth(int(width==320)).tap()
        pick('F01','None of these' if width==320 else 'Fevibond',True)
        if width==320:
            pick('F20','No')
            wait('F28')
            page.fill('#impression','A red tube')
            page.tap('#next')
            pick('U06')
            wait('S1')
            assert page.locator('.shoe-actions .pick').all_inner_texts()==['Go to a cobbler','Buy a new pair','Try to fix it myself']
            pick('S1','Go to a cobbler')
            pick('S1why')
            wait('S2m')
            assert page.locator('.methods .pick').count()==4
            pick('S2m','Tape')
            pick('F23','None of these',True)
            assert page.evaluate('!shownGames.size')
        else:
            pick('L01','Art & craft' if width==390 else 'Repair')
            if width==390: pick('L09','Only my own idea',True)
            pick('L02',multi=True)
            pick('L03','Fevibond' if width==390 else 'Dendrite')
            assert not page.locator('.apply-game').count()
            pick('L12','Bought in a shop' if width==390 else 'Already had it')
            if width==390:
                pick('L07')
                pick('L13')
            pick('L14')
            pick('L11','Strong hold')
            pick('L08','Nothing else',True)
            pick('L05')
            pick('S1','Try to fix it myself')
            pick('S1m','Glue')
            pick('S1p','Hot glue')
            play_game(page,'shoe')
            pick('S1r','Strong hold')
            pick('S1alt','Nothing else',True)
            pick('S2m','Glue')
            pick('S2p','Fevicol MR')
            play_game(page,'roof')
            pick('S2alt','Tape',True)
            assert page.evaluate('shownGames.size===2')
            if width==768: pick('F02','More than 12 months ago')
            pick('F09')
            pick('F18')
            if width==768: pick('F07','Yes')
            wait('F15')
            if width==390:
                pick('F15')
                wait('F04')
                assert page.locator('.confirmation .pick').count()==2
                page.locator('.frequency .pick').first.tap()
                assert page.is_disabled('#next')
                page.locator('.confirmation .pick').first.tap()
                page.tap('#next')
                pick('F30','Yes')
                wait('F05')
                assert page.evaluate('s.answers.F04==="Once" && s.answers.F19==="On its own" && s.answers.F02===recent')
                page.tap('#back')
                page.tap('#back')
                assert page.locator('.usage [aria-pressed=true]').count()==2
                page.tap('#next')
            else:
                page.tap('#back')
                pick('F07','No')
                pick('L15','Less suitable')
                pick('F10')
                pick('F03','Acrylic',True)
                pick('F12','Strong hold')
            if width==390: pick('F30','Yes')
            pick('F05')
            if width==768: pick('F14')
        pick('X04','Free sample',True)
        if width!=320: pick('F13')
        if width!=390: pick('W00','Yes')
        wait('W01')
        assert page.locator('.note-art').count()==4
        assert 'three' in page.inner_text('#prompt')
        notes=page.locator('.money .pick')
        assert notes.count()==4 and page.is_enabled('#next')
        for taps in [[3,2],[0,0,0],[1,0]]:
            for i in taps: notes.nth(i).tap()
            assert page.inner_text('#total')==('₹150' if taps[0]==3 else '₹30')
            if taps!=[1,0]:
                page.tap('#clear-price')
                assert page.is_enabled('#next')
        page.tap('#next')
        wait('P04')
        assert page.evaluate('s.answers.W01')=='₹30'
        page.tap('#back')
        wait('W01')
        assert page.inner_text('#total')=='₹30'
        page.tap('#next')
        wait('P04')
        picks=page.locator('.mix-options .pick')
        assert picks.count()==6
        colors=picks.evaluate_all("els=>els.map(el=>el.style.getPropertyValue('--tile'))")
        for i in [0,1,0,2,3]: picks.nth(i).tap()
        page.wait_for_selector('.reveal')
        assert page.locator('.layer rect').evaluate_all("els=>els.map(el=>el.getAttribute('fill'))")==colors[1:4]
        page.tap('#edit-mix')
        picks.nth(2).tap()
        picks.nth(5).tap()
        page.wait_for_selector('.reveal')
        assert page.evaluate('s.done && s.answers.P04.length===3')
        page.tap("#new")
        assert page.is_visible("#start")
        assert page.evaluate('!Object.keys(s.answers).length')
        page.close()
        print(width,'passed',flush=True)
