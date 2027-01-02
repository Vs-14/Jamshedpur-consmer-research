/* Measure recall before showing any brand marks. */
const CONFIG = { SHEETS_ENDPOINT: "https://script.google.com/macros/s/AKfycby0Ia0LjEqm50OF7OoITJ9z7MRnp9WrdfsiIheL6ztO20GgMi-Ho77WO3is0pniHbYG/exec", STUDY_VERSION: "v8.2-testing" };
const retail = new URLSearchParams(location.search).get("role") === "retailer";
const rebuilding = !retail && new URLSearchParams(location.search).get("preview") !== "full";
const role = retail ? "retailer" : "consumer";
// Rehearsals must never write to the live sheet or reuse a personal draft.
const rehearsal = new URLSearchParams(location.search).has("test") || (!retail && !rebuilding);
if (rehearsal) CONFIG.SHEETS_ENDPOINT = "";
const KEY = rehearsal ? "ef_demo_v8_" + (rebuilding ? "stories" : role) :
  retail ? "ef_v8_retailer" : "ef_v8_personal";
const QUEUE = "ef_outbox_" + role;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

const newId = () => "EF-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
const fresh = () => ({ packSurvey:true, id: newId(), startedAt: new Date().toISOString(), answers: {}, orders: {stories:shuffle(SCENES.map(row=>row[0]))}, ms: {}, current: "welcome", seq: 0, done: false });
let s = store.get(KEY) || fresh();
// Keep the original question and its meaning when resuming an earlier interview.
if(rebuilding && s.packSurvey===undefined) s.packSurvey=!(s.answers.F01 || s.draft?.question==="F01");
// Reconfirm old multiselect drafts without turning a former opt-out into a gender answer.
if(rebuilding && !s.done && s.opening){
  if(s.answers.D02==="Prefer not to say"){
    delete s.answers.D02;
    delete s.opening[0];
    s.current="gender";
  }
  if(Array.isArray(s.answers.D03)||Array.isArray(s.opening[2])){
    delete s.opening[2];
    delete s.answers.D03;
    if(!["welcome","gender","age"].includes(s.current)) s.current="place";
  }
}
let questions = questionnaire(retail,s.orders.stories);
const shownGames = new Set(s.games || []);
// A tab left open must not overwrite a newer response from this browser.
function staleTab() {
  const latest = store.get(KEY);
  if (latest && (latest.id !== s.id || latest.seq > s.seq)) {
    $("screen").innerHTML = '<h2>Survey open in another tab</h2><p>Continue there or reload to resume the latest answers.</p>';
    return true;
  }
  return false;
}
function save() {
  if (staleTab()) return;
  s.games = [...shownGames];
  store.set(KEY, s);
}
function saveDraft(value) {
  s.draft = {question:s.current, value};
  save();
}
function opening(step) {
  s.current = step;
  startOpening($("screen"), () => { s.current="welcome"; save(); render(); }, continuePreview);
}
// Recognising packaging alone does not establish prior name awareness.
const recalledName=a=>/^(?:fevi[ -]?bond|फ़?े[वब][िी][ -]?ब[ोॉ](?:ं|न्)ड)$/i.test((a.R01||"").trim());
const askName=a=>!!a.F01 && (s.packSurvey ? !recalledName(a) : !aware(a)&&recalledName(a));
const familiar=a=>(s.packSurvey ? recalledName(a) : !!aware(a)) || a.F27==="Yes";
const packStatus=a=>s.packSurvey ? (a.F01 ? (aware(a)?"Yes":"No") : undefined) : a.F20;
const needsPriceCheck=a=>!boughtLast(a)&&a.F07!=="Yes";
const uncertainProduct=a=>a.L03==="Fevibond"&&["I guessed",unsure].includes(a.F21);
const repeatUse=a=>a.F02===recent&&(["2–3 times","4 or more times"].includes(a.F04)||a.F30==="No");
const boughtLast=a=>["Bought in a shop","Quick delivery app","Online marketplace"].includes(a.L12);
const identified=a=>!!a.L03&&!["Other","Can’t remember"].includes(a.L03);
function priceExample(a){
  if(a.F23?.includes("Shoe repair")||a.S1m==="Glue"&&(a.S2m!=="Glue"||a.L01==="Repair")) return "three small shoe repairs";
  if(a.F23?.includes("Model or project")||a.L01==="Model or project"||a.S2m==="Glue") return "three small cardboard models";
  return "three small household jobs";
}
function alternativesFor(a) {
  const joined=a.L02||[];
  const soft=joined.some(m=>["Fabric","Leather or rexine"].includes(m));
  const paper=joined.includes("Paper or cardboard");
  return ["Tape",...(soft?["Sewing"]:[]),...(paper?["Stapler","Paper clips"]:[]),
    ...(joined.some(m=>["Wood or laminate","Metal","Other plastic","Acrylic"].includes(m))?["Screws or clips"]:[]),
    ...(a.L01==="Repair"?["Professional repair","Replacement"]:[]),"Other","Nothing else"];
}
function continuePreview(avatar) {
  const answers = s.answers;
  s.orders.stories = ["S1","S2"];
  const products = Object.keys(packPhotos);
  const brands = retailBrands;
  const full = questionnaire(false,[]);
  const original = (id,fields={})=>({...full.find(q=>q.id===id),...fields});
  const drivers=["I like the brand","Works on the material","Strong hold","Easy to use","Price","Already available","Recommended to me","Other",unsure];
  const tasks=["Art & craft","Repair","Model or project","Decorating","Assembly","Other"];
  const personal = [
    Q("L01","memory","What was the main purpose of your last glue job?",tasks),
    M("L09","memory","What inspired your art or craft project?",
      ["YouTube","Pinterest","Instagram","TV","Family","Only my own idea","Other"],{exclusive:"Only my own idea",show:a=>a.L01==="Art & craft"}),
    M("L02","memory","Which materials were you joining?",materials,{exclusive:unsure}),
    Q("L03","memory","Which glue did you mainly use?",[...products,"Hot glue","Loose glue","Other","Can’t remember"],{random:products.length}),
    Q("L12","memory","How did you get that glue?",["Bought in a shop","Quick delivery app","Online marketplace","Already had it","Someone else got it","Other",unsure]),
    Q("L07","memory","How often do you buy this glue?",["My usual choice","I buy it occasionally","First purchase",unsure],
      {show:a=>boughtLast(a)&&identified(a)}),
    Q("L13","memory","What did you first ask for at the shop?",["A specific brand","A type of glue","Help with my task","Just glue","Picked it myself","Other",unsure],
      {show:a=>a.L12==="Bought in a shop"}),
    Q("L14","memory","Where did the main recommendation come from?",["Shopkeeper","Family or friends","Teacher","Online review","No one","Other",unsure],
      {show:a=>a.L12!=="Someone else got it"}),
    Q("L11","memory","What mattered most in your choice?",drivers,{random:7,show:a=>a.L12!=="Someone else got it"}),
    M("L08","memory","What else did you consider for that job?",alternativesFor({}),{optionsFn:alternativesFor}),
    Q("L05","memory","How did the job turn out?",["Still holding","Came apart later","Didn’t stick","Too soon to tell"])
  ];
  const pack = '<div class="shelf-pack"><img src="packs/fevibond.png" alt="Fevibond tube"></div>';
  const experience = [
    original("F02",{show:a=>a.L03!=="Fevibond" && (familiar(a)||packStatus(a)==="Yes"),
      sceneArt:pack,options:uses(answers)?[recent,past,never,unsure]:[past,never,unsure],
      hint:uses(answers)?"Think about actual use, even if you knew only the pack.":"Think back to before the past 12 months."}),
    original("F09",{show:familiar}),
    Q("F21","fevibond","What helped you recognise the glue?",["The tube","The colours","The label","Someone showed me","Other",unsure],
      {show:a=>!familiar(a)&&(packStatus(a)==="Yes"||a.L03==="Fevibond")}),

    original("F18",{text:"How confident are you that you know which materials Fevibond can join?",show:tried}),
    original("F07",{show:a=>!uncertainProduct(a)&&(familiar(a)||packStatus(a)==="Yes"||tried(a))&&!(a.L03==="Fevibond"&&boughtLast(a))}),
    original("F15",{show:a=>a.F07==="Yes"||(!uncertainProduct(a)&&a.L03==="Fevibond"&&a.L12==="Bought in a shop"),
      options:[...outlets.slice(0,5),"Quick delivery app","Online marketplace","Other",unsure],
      optionsFn:a=>a.L03==="Fevibond"&&a.L12==="Bought in a shop"?[...outlets.slice(0,5),"Other",unsure]:[...outlets.slice(0,5),"Quick delivery app","Online marketplace","Other",unsure]}),
    ...(uses(answers)?[original("F04"),original("F19")]:[]),
    Q("F30","fevibond","Was that your first time ever using Fevibond?",["Yes","No",unsure],
      {show:a=>a.F02===recent&&a.F04==="Once"}),
    Q("F31","fevibond","Why did you use Fevibond more than once?",["Reliable results","Already had it","Easy to use","Price","Recommended to me","Other",unsure],
      {show:repeatUse,grid:"trial"}),
    Q("L15","fevibond","How did Fevibond compare for that job?",
      ["Didn’t know it then","Didn’t consider it","Couldn’t find it","Cost more","Less suitable","Trusted the other brand","Other",unsure],
      {show:a=>familiar(a)&&uses(a)&&products.includes(a.L03)&&a.L03!=="Fevibond"&&a.L12!=="Someone else got it"&&
        (a.F02===past||a.F02===never||a.F19==="No"),grid:"trial",
        context:()=> "You used "+s.answers.L03+" on your last project."}),
    original("F10",{options:[...tasks,unsure],show:a=>a.F02===past||(a.F02===recent&&a.F19==="No")}),
    M("F03","fevibond","Which materials did you join that time?",materials,{show:a=>!!a.F10&&a.F10!==unsure}),
    original("F12",{options:drivers,random:7,show:a=>!!a.F10&&a.F10!==unsure}),
    original("F05"),
    original("F14",{show:a=>uses(a)&&a.F02===past}),
    original("F06",{text:"What has kept you from trying Fevibond yourself?",show:a=>a.F02===never&&(familiar(a)||packStatus(a)==="Yes")&&!a.L15,
      options:["No need for it","Prefer another glue","Unsure how to use it","Couldn’t find it","Price","Bought for someone else","Other",unsure],
      optionsFn:a=>["No need for it","Prefer another glue","Unsure how to use it",...(a.F07==="Yes"?["Bought for someone else"]:["Couldn’t find it","Price"]),"Other",unsure]}),
    Q("F22","fevibond","What would help you tell if you’ve used this glue?",["Seeing the full pack","Asking someone familiar with it","Checking a past project","Other",unsure],
      {show:a=>a.F02===unsure||(!tried(a)&&packStatus(a)===unsure)}),
    M("F23","fevibond","Which jobs would you consider using Fevibond for?",
      ["Shoe repair","Model or project","Decorating","Fabric crafts","Other",NONE],
      {show:a=>!tried(a),exclusive:NONE,sceneArt:pack,grid:"trial",
       context:()=>familiar(s.answers)||packStatus(s.answers)==="Yes"?"Think of the Fevibond tube shown here.":"Fevibond is a multipurpose contact adhesive. You apply it to both surfaces before pressing them together."}),
    M("F26","fevibond","Which materials would you want to see it tested on?",materials,
      {show:a=>!tried(a)&&a.F23?.length>0&&!a.F23.includes(NONE),exclusive:unsure,grid:"samples"}),
    Q("F24","fevibond","Where would you look for Fevibond first?",[...outlets.slice(0,5),"Quick delivery app","Online marketplace","Other",unsure],
      {show:a=>!tried(a)&&a.F07!=="Yes"&&a.F23?.length>0&&!a.F23.includes(NONE)}),
    Q("F25","fevibond","What would hold you back from trying it?",["No suitable task","Prefer another glue","Prefer another method","Need more information","Other",unsure],
      {show:a=>a.F23?.includes(NONE)&&a.F02!==never&&uses(a)})
  ];
  questions=[
    Q("R01","recall","Which glue brand comes to mind first?",["I remember a name","None comes to mind"]),
    M("F01","aided",s.packSurvey?"Which of these products do you recognise?":"Which brands had you heard of before this survey?",[...brands,NONE],{random:brands.length,hint:s.packSurvey?"Tap all you had seen before this survey.":null}),
    Q("F27","aided","Before this survey, had you heard the name Fevibond?",["Yes","No",unsure],
      {show:askName}),
    Q("F20","aided","Before today, did you recognise this Fevibond pack?",["Yes","No",unsure],
      {sceneArt:pack,show:a=>!s.packSurvey&&!familiar(a)}),
    Q("F28","aided","What comes to mind when you see this pack?",null,
      {sceneArt:pack,show:a=>!familiar(a)&&(!askName(a)||!!a.F27)&&["No",unsure].includes(packStatus(a))}),
    ...(uses(answers)?personal:[Q("U06","habits","Why haven’t you used glue in the past year?",
      ["No need for it","Someone else did it","Used another method","Went to a professional","Replaced the item","Other"])]),
    ...storyQuestions(products,avatar),
    ...experience,
    M("X04","switching",uses(answers)?"What would make you try a new glue?":"If a job came up, what would make you consider using glue?",["Lower price","Free sample","See it work","Someone I trust suggests it","Other","Nothing"],{random:4,exclusive:"Nothing",ranked:true}),
    ...(uses(answers)?[original("F13",{text:"Which issue would you most want a glue to avoid?",
      options:["Weak hold","Slow drying","Mess or stains","Dries in the pack","Other"],random:4})]:[]),
    Q("W00","price","Would you consider buying glue yourself for a future job?",["Yes","No",unsure],{show:needsPriceCheck}),
    Q("W01","price","What’s the most you’d pay for enough glue for three small jobs?",[10,20,50,100],{show:a=>!needsPriceCheck(a)||a.W00==="Yes"}),
    original("P04",{text:"Build your ideal glue",options:Object.keys(formula),random:6,max:3})
  ];
  render();
}
function screens(list) {
  return rebuilding ? list.filter(q=>!parentOf[q.id] || ["L07","L05","F03","F18","F15","F12","F14"].includes(q.id)) : screenList(list);
}
const visible = () => questions.filter(q => !q.show || q.show(s.answers));

// Preserve the original evidence alongside the four analysis columns.
function segments(a){
  const name=familiar(a);
  const awarenessSegment=!a.F01 || (askName(a)&&!a.F27) ? "Pending" :
    name?"Heard of brand":a.F27===unsure?"Name unsure":
    packStatus(a)==="Yes"?"Pack only":packStatus(a)===unsure?"Pack unsure":packStatus(a)==="No"?"Unfamiliar":"Pending";
  const noRecognition=awarenessSegment!=="Pending"&&!name&&["No",unsure].includes(packStatus(a));
  const usageSegment=a.F02===recent ?
    (a.F30==="Yes"?"First use":repeatUse(a)?"Repeat use":"Recent, frequency unclear") :
    a.F02===past?"Lapsed":a.F02===never?"Never used":a.F02===unsure?"Unsure":
    noRecognition?"Use not asked":"Pending";
  const purchaseSegment=uncertainProduct(a)?"Unsure":a.F07==="Yes"||(a.L03==="Fevibond"&&boughtLast(a))?"Bought":
    a.F07==="No"?"Never bought":a.F07===unsure?"Unsure":
    noRecognition&&!tried(a)?"Purchase not asked":"Pending";
  const consumerSegment=awarenessSegment==="Pending"?"Pending":
    name?(tried(a)?"Heard and used":a.F02===never?"Heard, never used":a.F02===unsure?"Heard, use unsure":"Pending"):
    a.F27===unsure?"Name unsure":uncertainProduct(a)?"Use unsure":tried(a)?"Used without name recognition":
    packStatus(a)==="Yes"?"Pack only":packStatus(a)===unsure?"Recognition unsure":"Never heard";
  return {awarenessSegment,usageSegment,purchaseSegment,consumerSegment};
}

/* Each send carries the full record, so retries and partial responses are safe. */
let sending = Promise.resolve();
// Keep retail and consumer retries independent. Preserve queued v7 submissions.
const pending = rehearsal ? {} : store.get(QUEUE) || {};
if (!rehearsal) {
  const legacy = store.get("ef_v7_queue") || {};
  for (const [id,record] of Object.entries(legacy)) {
    if (record.role !== role) continue;
    if (!pending[id] || pending[id].seq < record.seq) pending[id] = record;
    delete legacy[id];
  }
  store.set(QUEUE,pending);
  if (store.get(QUEUE)) store.set("ef_v7_queue",legacy);
}
function sync() {
  if (staleTab()) return;
  delete s.draft;
  pruneOther(s.answers);
  if (rehearsal) return save();
  s.seq = Math.max(s.seq + 1, Date.now());
  pending[s.id] = {
    participantId:s.id, studyVersion:rebuilding&&s.packSurvey?"v8.3-testing":CONFIG.STUDY_VERSION,
    role, seq:s.seq, status:s.done ? "complete" : "partial", lastQuestion:s.done ? "END" : s.current,
    startedAt:s.startedAt, updatedAt:new Date().toISOString(), answers:{...s.answers,...(rebuilding?segments(s.answers):{})}
  };
  store.set(QUEUE,pending);
  save();
  return flush();
}
function flush() {
  return (sending = sending.then(async () => {
    if (!CONFIG.SHEETS_ENDPOINT) return false;
    for (const [id, record] of Object.entries(pending)) {
      try {
        delete record.deviceId; delete record.fieldworker;
        const res = await fetch(CONFIG.SHEETS_ENDPOINT, { method: "POST", signal: AbortSignal.timeout?.(30000), keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(record) });
        if (!res.ok || (await res.json()).ok !== true) continue;
        if (pending[id]?.seq !== record.seq) continue;
        const queued = store.get(QUEUE) || {};
        if (queued[id]?.seq > record.seq) {
          delete pending[id];
          continue;
        }
        delete pending[id];
        delete queued[id];
        store.set(QUEUE,queued);
      } catch (e) { /* A later online event or manual retry will resend this snapshot. */ }
    }
    if ($("status")) updateStatus();
    return !Object.keys(pending).length;
  }));
}
/* Called by the four opening screens, before the main questions start. */
function saveOpening(answers, nextStep) {
  if (staleTab()) return;
  if (answers.U01 && answers.U01 !== s.answers.U01) {
    s.answers=Object.fromEntries(Object.entries(s.answers).filter(([key])=>["D03","D03_audio","D03_other","D01","D02","R01"].includes(key)));
    delete s.otherDrafts; shownGames.clear();
  }
  Object.assign(s.answers, answers);
  s.current = nextStep==="R01" && s.answers.R01!==undefined ? "F01" : nextStep;
  sync();
}
function updateStatus() {
  const waiting=!!pending[s.id] || audioWaiting(s.id);
  $("status").textContent = rehearsal ? "Practice complete. No answers were sent." :
    waiting ? "Waiting to send. Reconnect and keep this page open." : "Your response has been submitted.";
  if ($("retry")) $("retry").hidden=!waiting;
  if ($("new")) $("new").disabled=waiting;
}
function reportStatus() {
  if ($("new")) $("new").disabled=true;
  if (rehearsal || (!pending[s.id] && !audioWaiting(s.id))) return updateStatus();
  $("status").textContent="Sending your response…";
  if ($("new")) $("new").disabled=true;
  $("retry").hidden=true;
  $("retry").onclick=reportStatus;
  flush();
  flushAudio();
}

function optionsFor(q) {
  const base = q.optionsFn ? q.optionsFn(s.answers) : q.options;
  if (!q.random) return base;
  if (!s.orders[q.id] || s.orders[q.id].length!==q.random || s.orders[q.id].some(x=>!base.slice(0,q.random).includes(x))) s.orders[q.id] = shuffle(base.slice(0, q.random));
  const ordered=[...s.orders[q.id], ...base.slice(q.random)];
  if(q.id==="L11" && rebuilding) {
    const a=s.answers;
    return ordered.filter(d=>{
      if(d==="Recommended to me") return a.L14!=="No one";
      if(d==="Already available") return !boughtLast(a);
      if(d==="I like the brand") return identified(a)&&!["Loose glue","Hot glue"].includes(a.L03);
      return true;
    });
  }
  return ordered;
}

function render() {
  $("screen").classList.toggle("shop",retail);
  const welcome = s.current === "welcome";
  if (welcome) {
    setLanguage("en");
    $("screen").innerHTML = `<div class="languages">
      <h1 lang="hi">अपनी भाषा चुनें</h1><h2>Choose your language</h2>
      <div class="choices">
        <button id="start-hi" lang="hi" class="pick"><b aria-hidden="true">अ</b>हिन्दी</button>
        <button id="start" class="pick"><b aria-hidden="true">A</b>English</button>
      </div>
    </div>`;
    const start = language => {
      if(staleTab()) return;
      s.language=language;
      setLanguage(language);
      if (rebuilding) {
        return opening("gender");
      }
      s.current = questions[0].id;
      s.startedAt = new Date().toISOString();
      sync();
      render();
    };
    // The archived pilot has its own English-only question set.
    if(!retail && !rebuilding){
      $("screen").innerHTML='<h1>Earlier survey pilot</h1><button id="start" class="btn btn-primary">Begin practice →</button>';
    } else $("start-hi").onclick=()=>start("hi");
    $("start").onclick=()=>start("en");
    return;
  }
  if (s.done) return thanks();
  if (staleTab()) return;
  const list = screens(visible());
  let i = list.findIndex(q => q.id === s.current);
  if (i < 0) { i = 0; s.current = list[0].id; }
  const q = list[i];
  if (s.draft?.question!==q.id) delete s.draft;
  if (retail || rebuilding) { optionsFor(q); save(); }
  const value = s.draft?.value ?? s.answers[q.id], shownAt = Date.now();
  const keepTime = () => { s.ms[q.id] = (s.ms[q.id] || 0) + Date.now() - shownAt; };
  function advance(drafts, children) {
    if (staleTab()) return;
    if (rebuilding && q.id==="W01") {
      s.answers.W02=priceExample(s.answers);
    }
    if ([q,...children].some(item=>JSON.stringify(s.answers[item.id])!==JSON.stringify(drafts[item.id]))) {
      if (rebuilding && ["F01","F27","F20","L01","L09","L02","L03","L12"].includes(q.id)) {
        for(const item of questions) if(item.sec==="fevibond") delete s.answers[item.id];
      }
      if (retail) {
        for(const item of questions.slice(questions.indexOf(q)+1)) delete s.answers[item.id];
      }
      // A changed answer can change the meaning of later answers in this section.
      for (const later of questions.slice(questions.indexOf(q)+1)) {
        if (later.sec !== q.sec) break;
        if ((rebuilding && q.sec==="memory") || later.show || later.optionsFn) delete s.answers[later.id];
      }
    }
    keepTime();
    for (const item of [q,...children]) {
      if (item.id in drafts) s.answers[item.id]=drafts[item.id];
      else delete s.answers[item.id];
    }
    // Remove answers from branches that no longer apply after a revision.
    for (const item of questions) {
      if (rebuilding && item.id==="F02" && s.answers.L03==="Fevibond") s.answers.F02=uncertainProduct(s.answers)?unsure:recent;
      else if (item.show && !item.show(s.answers)) delete s.answers[item.id];
    }

    if (!rebuilding && q.id==="P04" && !drafts.P04.includes(s.answers.P05)) delete s.answers.P05;

    if(rebuilding && !s.answers.W01) delete s.answers.W02;
    if(rebuilding && q.id!=="W01" && s.answers.W02 && s.answers.W02!==priceExample(s.answers)){
      delete s.answers.W01; delete s.answers.W02;
    }
    for(const key of Object.keys(s.otherDrafts||{})){
      if(!isOther(s.answers[key])) delete s.otherDrafts[key];
    }
    const next = screens(visible()), j = next.findIndex(x => x.id === q.id) + 1;
    if (j < next.length) s.current = next[j].id; else {s.done=true;delete s.editing;}
    sync(); // save first, so an answer is kept even if they leave during a game
    if(retail && q.id==="T15" && !["Other",unsure].includes(s.answers.T15) && !shownGames.has("bag")){
      shownGames.add("bag");
      save();
      return bagPurchase($("screen"),s.answers.T15,render);
    }
    // A past project doesn't tell us how they would tackle either story.
    const game = q.id==="S1p" ? "shoe" : q.id==="S2p" ? "roof" : null;
    if (rebuilding && game && drafts[q.id]!==unsure && drafts[q.id]!=="Can’t remember" && !shownGames.has(game)) {
      return playApplication($("screen"), game, () => {
        s.current = q.id;
        render();
      }, () => {
        shownGames.add(game);
        render();
      });
    }
    render(); window.scrollTo(0, 0);
  }
  function previousTile() {
    keepTime();
    if(retail && !i){ s.current="welcome"; save(); render(); return; }
    if (!i || (rebuilding && q.id==="F01")) {
      opening("glue");
      return;
    }
    s.current = list[i-1].id;
    render();
  }
  if(retail) {
    retailerTiles($("screen"),q,optionsFor(q),value,s.answers,previousTile,choice=>advance({[q.id]:choice},[]));
    const correction=q.id==="T12"&&s.answers.T04==="None"?["T04","No Fevibond requests reported. Change request count"]:
      q.id==="T15"&&s.answers.T14==="Bought glue"&&s.answers.T02==="Never stocked"?["T02","Never stocked Fevibond. Change stock answer"]:
      q.id==="T11"&&s.answers.T17==="None"?["T17","No brand requests reported. Change estimate"]:null;
    if(correction){
      const button=document.createElement("button");
      button.className="previous";
      button.textContent=correction[1];
      button.onclick=()=>{cancelRecording();s.current=correction[0];render();};
      $("screen").append(button);
    }
    return;
  }
  if (rebuilding) {
    const choose=choice=>advance({[q.id]:choice},[]);
    const screen=$("screen");
    const correctPack=()=>{ keepTime(); s.current="L03"; render(); };
    if(q.id==="F28"){
      prepare(screen,`<h2 id="prompt" tabindex="-1">${q.text}</h2>${q.sceneArt}
        <label for="impression">Optional · A few words in your own language</label>
        <textarea id="impression" rows="3" maxlength="300"></textarea>
        <div class="actions"><button class="btn btn-primary" id="next">Continue →</button></div>`,previousTile);
      const input=$("impression");
      input.value=value||"";
      input.oninput=()=>saveDraft(input.value);
      $("next").onclick=()=>choose(input.value.trim());
      return;
    }
    if(q.id==="R01") return recallTiles(screen,q,previousTile,choose);
    if(q.id==="W01") return priceTiles(screen,q,value,choose);
    if(q.id==="P04") return blendTiles(screen,optionsFor(q),s.editing ? ()=>{delete s.editing;delete s.draft;s.done=true;save();render();} : previousTile,choose);
    if(q.id==="F04"){
      const confirmation=questions.find(item=>item.id==="F19");
      const pack=s.answers.L03;
      const unknown=["Can’t remember","Other"].includes(pack);
      const options=pack==="Fevibond"?["On its own","With another glue"]:
        unknown?["Yes","No",unsure]:["No","Yes, as well",unsure];
      const follow={...confirmation,options,text:pack==="Fevibond"?"Did you use Fevibond on its own for that project?":
        unknown?confirmation.text:"Did you also use Fevibond on the project with "+pack+"?"};
      return usageTiles(screen,[q,follow],s.answers,previousTile,
        drafts=>advance(drafts,[confirmation]),correctPack);
    }
    const fields={...q};
    if(["L11","L07"].includes(q.id)&&identified(s.answers)) fields.context=()=>s.answers.L03;
    if(q.id==="L15" && tried(s.answers)) fields.options=q.options.filter(o=>o!=="Didn’t know it then");
    if(q.id==="F05"&&s.answers.F30==="Yes") fields.text="How satisfied were you with your first use of Fevibond?";
    if(q.id==="F06" && !uses(s.answers)) fields.text="Why haven’t you tried Fevibond so far?";
    if(q.id==="F06" && s.answers.F07==="Yes") fields.text="You bought Fevibond. Why haven’t you used it yourself?";
    if(q.id==="F03" && s.answers.F02===past) fields.text="Which materials did you join the last time you used Fevibond?";
    if(q.id==="F15"&&s.answers.L03==="Fevibond"&&s.answers.L12==="Bought in a shop") fields.text="What kind of shop sold you that tube?";
    if(q.id==="F21"&&s.answers.L03==="Fevibond"){
      fields.text="How did you identify the glue you used last time?";
      fields.options=[...q.options.slice(0,-2),"I guessed", "Other",unsure];
    }
    if(q.id==="F02"&&!familiar(s.answers)) fields.text="When did you last use the glue in this pack yourself?";
    if(q.id==="F22"&&packStatus(s.answers)===unsure&&!uncertainProduct(s.answers)){
      fields.text="What would help you recognise this glue?";
      fields.options=["Seeing the full pack","Seeing it in a shop","Hearing the name","Other",unsure];
    }
    if(q.id==="S1r"||q.id==="S2r"){
      const task=q.id==="S1r"?"Shoe repair":"Dollhouse";
      const pack=s.answers[q.id.slice(0,2)+"p"];
      if(pack===unsure || pack==="Other"){
        fields.text="What would matter most when choosing a glue?";
        fields.context=()=>task;
      } else fields.context=()=>task+" · "+pack;
    }
    return occasionTiles(screen,fields,optionsFor(fields),value,previousTile,choose);
  }
  const scene = q.type === "scene";
  const tiles = tiled(q);
  let body;
  if (q.type === "text") body = `<textarea aria-labelledby="prompt" id="text">${esc(value || "")}</textarea>`;
  else {
    const type = q.type === "multi" ? "checkbox" : "radio";
    const checked = o => (q.type === "multi" ? (value || []).includes(o) : value === o) ? "checked" : "";
    body = `<div class="${tiles ? "product-grid" : "option-list"}">` + optionsFor(q).map(o => tiles
      ? `<label class="product-option"><input type="${type}" name="answer" value="${esc(o)}" ${checked(o)}><span class="product-art"><span class="pack-brand">${esc(o)}</span></span></label>`
      : `<label class="option"><input type="${type}" name="answer" value="${esc(o)}" ${checked(o)}><span>${esc(o)}</span></label>`).join("") + "</div>";
  }
  const caption = q.context ? `<p class="context">${esc(q.context(s.answers))}</p>` : q.story ? `<small>${q.caption}</small>` : "";
  const art = scene ? `<div class="stage">${illustration(q.id)}<button id="replay" aria-label="Replay animation">↻</button></div>` : "";
  if(q.shelf) body = `<div class="shelf">${body}</div>`;
  /* Back stays inside a section, so later brand names cannot change earlier answers. */
  const canBack = i===0 ? rebuilding : list[i - 1].sec === q.sec;
  $("screen").innerHTML = `${chapterArt(q, s.answers)}${art}${caption}<h2 id="prompt" tabindex="-1">${esc(q.text)}</h2>${q.from ? `<p>You chose <strong>${esc(s.answers[q.from])}</strong></p>` : ""}${q.optional ? "<small>Optional</small>" : ""}${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ""}${body}<div id="q-error" class="error" role="alert"></div><div class="actions">${canBack ? '<button class="btn btn-secondary" id="back">Back</button>' : ""}<button class="btn btn-primary" id="next">${i === list.length - 1 ? "Finish" : "Continue"} <span>→</span></button></div>`;

  document.querySelector("h2").focus({preventScroll:true});
  window.scrollTo(0, 0);
  if (scene) $("replay").onclick = () => {
    s.replays ||= {};
    s.replays[q.id] = (s.replays[q.id] || 0) + 1;
    document.querySelector(".stage svg").outerHTML = illustration(q.id);
  };

  const updateCoins = () => {
    if (!q.max) return;
    const count = document.querySelectorAll('input[name="answer"]:checked').length;
    $("coins").innerHTML = [1,2,3].map(n => `<b class="${n <= count ? "placed" : ""}">★</b>`).join("") + `<small>${count} of 3 placed</small>`;
  };
  updateCoins();
  if (q.type === "multi") $("screen").onchange = e => {
    const solo = [NONE, "Not sure"], boxes = [...document.querySelectorAll('input[name="answer"]')];
    if (e.target.checked) boxes.forEach(b => { if (b !== e.target && (solo.includes(e.target.value) || solo.includes(b.value))) b.checked = false; });
    $("q-error").textContent = "";
    if (q.max && boxes.filter(b => b.checked).length > q.max) {
      e.target.checked = false;
      $("q-error").textContent = "Take back a star before placing another.";
    }
    updateCoins();
  }; else $("screen").onchange = null;

  save();
  const children = (pairs[q.id] || []).map(id=>questions.find(item=>item.id===id));
  const drafts = {...s.answers};
  const primary = () => {
    if (q.type === "text") return $("text").value.trim();
    const selected = Array.from(document.querySelectorAll('input[name="answer"]:checked'), el=>el.value);
    return q.type === "multi" ? selected : selected[0] || "";
  };
  // Re-evaluate dependent controls locally. Commit the card only on Continue.
  const refresh = () => {
    drafts[q.id] = primary();
    for (const item of children) {
      const box = $("field-"+item.id);
      box.hidden = !!item.show && !item.show(drafts);
      if (box.hidden) {
        delete drafts[item.id];
        $(item.id).value = "";
      } else drafts[item.id] = $(item.id).value.trim();
    }
  };
  for (const item of children) {
    const choices = item.options;
    const control = choices ? `<select id="${item.id}"><option value="">Choose one</option>${choices.map(o=>`<option>${esc(o)}</option>`).join("")}</select>` :
      `<input id="${item.id}" type="text" autocomplete="off">`;
    $("q-error").insertAdjacentHTML("beforebegin",`<div class="detail" id="field-${item.id}">
      <label for="${item.id}">${esc(item.text)}${item.optional?" (optional)":""}</label>
      ${item.hint?`<p>${esc(item.hint)}</p>`:""}${control}</div>`);
    $(item.id).value = drafts[item.id] || "";
  }
  $("screen").oninput = children.length ? refresh : null;
  refresh();

  if (canBack) $("back").onclick = () => {
    if(i===0){
      $("screen").oninput = $("screen").onchange = null;
      s.current="welcome"; render();
      return;
    }
    keepTime(); s.current = list[i - 1].id; save(); render();
  };
  $("next").onclick = () => {
    refresh();
    const val = drafts[q.id];
    if (!q.optional && !val.length) { $("q-error").textContent = "Please choose an answer to continue."; return; }
    if (q.max && val.length > q.max) { $("q-error").textContent = `Please choose up to ${q.max}.`; return; }
    for (const item of children) {
      if (item.id in drafts && !item.optional && !drafts[item.id]) {
        $("q-error").textContent = "Please answer the highlighted question.";
        $(item.id).focus();
        return;
      }
    }
    advance(drafts, children);
  };
}

function restartInterview(){
  if(staleTab() || pending[s.id] || audioWaiting(s.id)) return;
  shownGames.clear();
  s=fresh();
  questions=questionnaire(retail,s.orders.stories);
  store.set(KEY,s);
  render();
  window.scrollTo(0,0);
}
function thanks() {
  if(rebuilding) {
    delete s.editing;
    blendResult($("screen"),s.answers.P04,()=>{
      s.editing=true; s.done=false; s.current="P04"; render();
    },restartInterview);
    $("new").disabled=!rehearsal;
    $("status").insertAdjacentHTML("afterend",'<button class="btn btn-secondary" id="retry" hidden>Retry sending</button>');
    return reportStatus();
  }
  window.scrollTo(0, 0);
  $("screen").onchange = null;
  $("screen").oninput = null;
  $("screen").innerHTML = `${retail ? shopReceipt(s.answers) : passport(s.answers) + `<small>${rebuilding?2:3} stories complete</small><h2>${profileTitle(s.answers)}</h2><p>Your top pick was <strong>${esc(s.answers.P05 || s.answers.P04[0])}</strong>.</p>`}<h1>Thanks for sharing!</h1><p class="note" id="status">Sending your response…</p><div class="actions"><button class="btn btn-secondary" id="retry">Retry sending</button><button class="btn btn-primary" id="new">New response</button></div>`;
  $("new").onclick = restartInterview;
  reportStatus();
}

window.addEventListener("online", flush);
setInterval(() => { if (Object.keys(pending).length) flush(); }, 15000);
window.addEventListener("pageshow", e => { if (e.persisted) staleTab(); });
setLanguage(s.language || "en");
if (rebuilding && s.current!=="welcome") opening(s.current);
else render();
if (Object.keys(pending).length) flush();
flushAudio();
