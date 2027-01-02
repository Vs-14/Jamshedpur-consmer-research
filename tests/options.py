"""Exercise combinations of visible buttons, including selections made in reverse order."""
import os
from playwright.sync_api import sync_playwright

url=os.getenv("SURVEY_URL","http://localhost:8080/")
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    p=browser.new_page(viewport={"width":360,"height":740},reduced_motion="reduce")
    p.route("https://script.google.com/**",lambda route:route.abort())
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(url+"?test")
    p.click("#start")
    p.locator(".gender button").first.click()
    p.locator(".age button").nth(2).click()
    p.wait_for_selector(".place")
    assert not p.locator("#next").count()
    p.get_by_role("button",name="Other",exact=True).click()
    p.fill("#other-text","Local craft")
    p.reload()
    assert p.input_value("#other-text")=="Local craft"
    p.click("#next")
    assert p.evaluate("s.answers.D03_other")=="Local craft"
    p.click("#previous")
    p.get_by_role("button",name="College student",exact=True).click()
    assert p.is_visible(".glue-scene")
    assert p.evaluate("s.answers.D03==='College student' && !s.answers.D03_other")
    p.click("#previous")
    p.click("#previous")
    p.locator(".age button").first.click()
    p.wait_for_selector(".place")
    assert not p.locator("#next").count() and p.evaluate("!s.answers.D03")
    assert not p.locator(".place [aria-pressed=true]").count()
    p.get_by_role("button",name="School student",exact=True).click()
    assert p.evaluate("s.answers.D03")== "School student"
    results=p.evaluate("""()=>{
      const assert=(yes,msg)=>{if(!yes)throw Error(msg)};
      const screen=$("screen");
      const banned=["Vocational trainee","Looking for work","Prefer not to say"];
      for(let i=0;i<8;i++){
        s.opening[1]=i;
        opening("place");
        const labels=[...screen.querySelectorAll(".place .pick")].map(el=>el.innerText);
        for(const [j,label] of labels.entries()){
          assert(!banned.includes(label),"irrelevant role");
          screen.querySelectorAll(".place .pick")[j].click();
          if(label==="Other"){
            assert(s.current==="place" && $("next") && $("record"),"Other should wait");
            $("next").click();
          }
          assert(s.current==="glue" && s.answers.D03===label,"role did not advance");
          $("previous").click();
          assert(screen.querySelectorAll(".place .pick[aria-pressed=true]").length===1,"role collision");
        }
      }
      s.answers={U01:"Yes",L02:["Fabric","Metal","Paper or cardboard"],L01:"Repair"};
      s.current="R01";
      continuePreview([0,2,1,""]);
      const all=questions.concat(questionnaire(true));
      let pairs=0;
      const checked=[];
      const alone={F01:NONE,L09:"Only my own idea",L02:unsure,L08:"Nothing else",S1alt:"Nothing else",
        S2alt:"Nothing else",F03:unsure,F23:NONE,F26:unsure,X04:"Nothing",T05:unsure};
      for(const q of all){
        if(q.type!=="multi"||q.id==="P04")continue;
        const opts=optionsFor(q);
        assert(opts.includes(alone[q.id]),"missing exclusive option "+q.id);
        assert(opts.length===new Set(opts).size,"duplicate option "+q.id);
        checked.push(q.id);
        // Exercise both tap orders, including Other, rank changes and removal.
        s.current=q.id;
        occasionTiles(screen,q,opts,[],()=>{},()=>{});
        const tiles=[...screen.querySelectorAll(".pick")];
        const selected=()=>tiles.filter(b=>b.getAttribute("aria-pressed")==="true");
        for(const [i,first] of tiles.entries())for(const [j,second] of tiles.entries()){
          if(i===j)continue;
          first.click();second.click();
          const only=opts[i]===alone[q.id]||opts[j]===alone[q.id];
          const expected=only?[opts[j]]:[opts[i],opts[j]];
          assert(JSON.stringify(s.draft.value)===JSON.stringify(expected),q.id+" "+expected);
          assert(selected().length===expected.length&&selected().includes(second),q.id+" display");
          assert(!!screen.querySelector(".other-panel")===expected.includes("Other"),q.id+" orphan details");
          if(q.ranked&&!only)assert(first.dataset.rank==="1"&&second.dataset.rank==="2","rank");
          for(const tile of selected())tile.click();
          assert($("next").disabled,q.id+" empty");
          pairs++;
        }
      }
      const choices=(id,a)=>{
        s.answers=a;
        return optionsFor(all.find(q=>q.id===id));
      };
      for(const id of ["Loose glue","Hot glue","Other","Can’t remember"]){
        const drivers=choices("L11",{L03:id,L14:"No one",L12:"Bought in a shop"});
        for(const label of ["I like the brand","Recommended to me","Already available"])assert(!drivers.includes(label),label);
      }
      const glass=choices("L08",{L02:["Glass or ceramic"],L01:"Repair"});
      assert(!glass.includes("Sewing")&&!glass.includes("Stapler")&&glass.includes("Professional repair"),"glass repair");
      assert(choices("L08",{L02:["Fabric"]}).includes("Sewing"),"fabric sewing");
      assert(!choices("T06",{T02:"Temporarily out"}).includes("Never"),"current stockout");
      assert(!choices("T03",{T02:"Stopped stocking"}).includes("Unfamiliar with it"),"former stockist");
      assert(!choices("T08",{T02:"Never stocked",T13:"Fevibond"}).includes("In stock"),"stock advice");
      assert(!choices("T18",{T13:"No advice",T14:"Bought a non-glue option"}).includes("Your advice"),"no advice");
      return {pairs,checked};
    }""")
    print(results)
    assert not errors,errors
    browser.close()
