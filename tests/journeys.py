"""Walk the actual practice screens. Export an answer-by-answer audit without sending any data."""
import os, html, sys
from playwright.sync_api import sync_playwright

base=os.getenv("SURVEY_URL","http://localhost:8080/")
new={"F27":"No","U01":"No","F01":"None of these","S1":"Go to a cobbler","S2m":"Tape"}
active={"F27":"Yes","U01":"Yes","F01":"Fevibond","L01":"Repair","L03":"Fevibond","L12":"Bought in a shop","L14":"No one","L11":"Strong hold","L02":"Rubber","S1":"Try to fix it myself","S1m":"Glue","S1p":"DOMS","S2m":"Glue","S2p":"B-7000"}
shop={"T02":"In stock","T04":"1–5","T06":"Once","T07":"Repair","T05":"Repair","T17":"40–60%","T11":"A specific brand","T12":"Fevibond","T13":"Fevibond","T14":"Bought glue","T15":"Fevibond"}
runs=[
 ("Unfamiliar, no glue use, interested",dict(new,F27="No",F23="Shoe repair",F26="Leather or rexine",F24="Hardware shop"),"F27 F23 F26 F24","F02 F03 F09 F18 F06 F07 F05 L01 F13"),
 ("Uncertain name, no relevant task",dict(new,F27="Not sure",W00="No",F23="None of these"),"F28 F23","F02 F06 F24 F26 F25 W01"),
 ("Pack recognised, lapsed category user",dict(new,F01="Fevibond",F02="More than 12 months ago",F07="No",F10="Repair"),"F21 F10 F03 F12 F05","F09 F14 F04 F15"),
 ("Aware, bought for someone else",dict(new,F01="Fevibond",F27="Yes",F02="Never",F07="Yes",F06="Bought for someone else"),"F09 F15 F06 F23 F26","F20 F05 F18 F24"),
 ("Current user, shop purchase",active,"L07 L13 L14 F15 F04 F05","F02 F07 F10 F03 F12 F06 F14"),
 ("Recognised by use, online purchase",dict(active,F01="None of these",F27="No",L12="Quick delivery app"),"F21 F04 F05","F02 F09 L13 F07 F15"),
 ("Unfamiliar, guessed the product",dict(active,F01="None of these",F27="No",F21="I guessed",F23="None of these"),"F21 F22 F23","F04 F05 F07 F15 F18 F30 F31"),
 ("Different project, recent use",dict(active,L03="DOMS",F02="In the past 12 months",F19="No",F10="Art & craft",L12="Someone else got it"),"F02 F04 F10 F03 F12","L07 L11 L13 L14 F14"),
 ("Uncertain use, another glue",dict(active,L03="B-7000",F02="Not sure",F07="Not sure",F23="None of these"),"F22 F25","F10 F12 F06 F05 F15"),
 ("New to Fevibond, uses another brand",dict(active,F01="None of these",L03="DOMS",F27="No",F23="Model or project",F26="Acrylic"),"F23 F24 F26","F09 F02 F07 F05 F06 F18"),
 ("Lapsed user, switched products",dict(active,L03="DOMS",F02="More than 12 months ago",L12="Online marketplace",F14="Switched products"),"F14 F10 F05 L07","L13 F04 F06 F23"),
 ("Retailer, named request and purchase",shop,"T05 T09 T16 T11 T12 T13 T08 T15 T18","T03"),
 ("Retailer, never stocked, no customer",dict(shop,T02="Never stocked",T04="None",T07="No glue customers in 30 days"),"T03 T10","T05 T06 T09 T17 T11 T12 T13 T14 T18"),
 ("Retailer, all ask by brand, no sale",dict(shop,T17="All",T13="No advice",T14="Left without buying"),"T12 T14","T11 T08 T15 T18"),
 ("Retailer, no branded requests",dict(shop,T04="None",T17="None",T11="Just glue",T14="Bought a non-glue option",T15="Tape"),"T11 T15 T18","T05 T09 T12"),
]
report=['''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fevibond route audit</title><style>body{max-width:850px;margin:3em auto;padding:0 1em;background:#fffaf0;color:#17283d;font:16px/1.5 system-ui}summary{font-weight:bold;cursor:pointer}details{margin:.7em 0;padding:1em;border:1px solid #215263;border-radius:12px;background:white}li{padding:.45em}b{color:#006355}small{display:block}</style><h1>Fevibond route audit</h1><p>15 simulated interviews on the testing branch. Expand a run to see the prompts and choices in order. These answers are test inputs. No survey data was sent. F04 includes the project check F19 on the same screen.</p>''']
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for title,answers,required,excluded in runs:
  p=b.new_page(viewport={"width":360,"height":760},reduced_motion='reduce')
  p.route("https://script.google.com/**",lambda r:r.abort())
  p.goto(base+"?test"+("&role=retailer" if "T02" in answers else ""))
  rows=p.evaluate("""async ([a,hi])=>{
    const pause=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>pause(fn,ms<=500?0:ms,...args);
    const rows=[];
    const click=sel=>{const el=document.querySelector(sel);if(!el)throw Error(sel+" "+s.current);el.click()};
    const wait=()=>new Promise(r=>pause(r,10));
    const label=x=>hi ? translateDisplay(x) : x;
    const check=()=>{
      if(!hi)return;
      const english=[$("screen").innerText,...Array.from(document.querySelectorAll("#screen [aria-label]"),el=>el.getAttribute("aria-label"))].filter(t=>/[a-z]/i.test(t));
      if(english.length) throw Error("English on "+s.current+" "+english.join(" / "));
    };
    click(hi?"#start-hi":"#start"); await wait();
    if(!retail){
      for(const [key,index] of [["gender",2],["age",2],["place",1],["glue",+(a.U01==="No")]]){
        check();const el=document.querySelectorAll("."+key+" .pick")[index];
        rows.push([key,$("screen").querySelector("h2").textContent,el.innerText]);
        el.click();await wait();
      }
    }
    for(let i=0;!s.done&&i<60;i++){
      check();if($("skip-game")){click("#skip-game");await wait();check();}
      const k=s.current, q=questions.find(x=>x.id===k);
      if(!q||!$("prompt"))throw Error(k+" "+$("screen").innerText.slice(0,80));
      const text=[$("prompt").textContent,document.querySelector(".context")?.textContent,$("project-prompt")?.textContent].filter(Boolean).join(" · ");
      if(k==="L11"&&s.answers.L14==="No one"&&document.querySelector('[aria-label="Recommended to me"]'))throw Error("Conflicting recommendation");
      if(document.documentElement.scrollWidth>innerWidth)throw Error("Overflow "+k);
      const pick=(sel,val)=>{
        const choices=[...document.querySelectorAll(sel+" .pick")];
        const b=val?choices.find(el=>el.getAttribute("aria-label")===label(val)):choices.find(el=>![label("Other"),"Others"].includes(el.getAttribute("aria-label")));
        if(!b)throw Error(k+" missing "+val);b.click()
      };
      if(k==="F28")click("#next");
      else if(k==="P04")for(const label of ["Price","Bond strength","Clean finish"])pick(".mix-options",label);
      else if(k==="W01"){click(".money button");click("#next")}
      else if(k==="F04"){pick(".frequency");pick(".confirmation",a.F19);click("#next")}
      else if(k==="R01")click(".recall button:last-child");
      else if(k==="X04"){pick(".trial","Lower price");await wait();pick(".trial","Free sample");click("#next")}
      else {pick(".choices",a[k]);if(q.type==="multi")click("#next")}
      await wait();
      if(k===s.current&&!s.done)throw Error("Stuck "+k);
      const reply=k==="F04"?[s.answers.F04,s.answers.F19]:s.answers[k];
      rows.push([k,text,[].concat(reply).join(" · ")]);
    }
    if(!s.done||(!retail&&s.answers.X04.join("|")!=="Lower price|Free sample"))throw Error("Incomplete");
    check();return rows;
  }""",[answers,os.getenv("LANGUAGE_TEST")=="hi"])
  keys={r[0] for r in rows}
  assert set(required.split())<=keys and not keys.intersection(excluded.split()),(title,keys)
  report.append(f'<details><summary>{title} · {len(rows)} screens</summary><p>Checked for inclusion <b>{required}</b><br>Checked for exclusion <b>{excluded}</b></p><ol>')
  for k,q,v in rows:report.append(f'<li><small>{html.escape(k)}</small>{html.escape(q)}<br><b>{html.escape(v)}</b></li>')
  report.append('</ol></details>')
  print(title,len(rows))
  p.close()
 b.close()
if len(sys.argv)>1:
 with open(sys.argv[1],'w') as f:f.write(''.join(report))
