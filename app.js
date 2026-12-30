/* Measure recall before showing any brand marks. */
const CONFIG = { SHEETS_ENDPOINT: "https://script.google.com/macros/s/AKfycby0Ia0LjEqm50OF7OoITJ9z7MRnp9WrdfsiIheL6ztO20GgMi-Ho77WO3is0pniHbYG/exec", STUDY_VERSION: "v7.0" };
const retail = new URLSearchParams(location.search).get("role") === "retailer";
const rebuilding = !retail && new URLSearchParams(location.search).get("preview") !== "full";
const role = retail ? "retailer" : "consumer";
// Rehearsals must never write to the live sheet or reuse a personal draft.
const rehearsal = new URLSearchParams(location.search).has("test") || (!retail && !rebuilding);
if (rehearsal) CONFIG.SHEETS_ENDPOINT = "";
const KEY = rehearsal ? "ef_demo_" + (rebuilding ? "stories" : role) :
  retail ? "ef_v7_retailer" : "ef_v7_personal";
const QUEUE = "ef_outbox_" + role;
const DEVICE = "ef_device_id";
const FIELDWORKER = (new URLSearchParams(location.search).get("fw") || "").slice(0, 20);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

/* A random browser identifier. It does not identify a physical phone. */
const deviceId = (() => {
  let id = store.get(DEVICE);
  if (!id) { id = "DV-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); store.set(DEVICE, id); }
  return id;
})();
const ONE_PER_DEVICE = !retail && !rehearsal;
const DONE = "ef_done";
const newId = () => "EF-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
const fresh = () => ({ fieldworker: FIELDWORKER, id: ONE_PER_DEVICE ? "EF-" + deviceId.slice(3) : newId(), startedAt: new Date().toISOString(), answers: {}, orders: {stories:shuffle(SCENES.map(row=>row[0]))}, ms: {}, current: "welcome", seq: 0, done: false });
let s = store.get(KEY) || fresh();
s.fieldworker ??= FIELDWORKER;
let questions = questionnaire(retail,s.orders.stories);
const shownGames = new Set(s.games || []);
// A tab left open must not overwrite a newer response from this browser.
function staleTab() {
  if (!ONE_PER_DEVICE) return false;
  if (store.get(DONE) && !s.editing) {
    lockedScreen();
    return true;
  }
  const latest = store.get(KEY);
  if (latest && latest.seq > s.seq) {
    $("screen").innerHTML = '<h2>Survey open in another tab</h2><p>Continue there or reload to resume the latest answers.</p>';
    return true;
  }
  return false;
}
function save() {
  if (staleTab()) return;
  if (ONE_PER_DEVICE && store.get(DONE) && s.editing && !s.done) return;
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
function continuePreview(avatar) {
  const answers = s.answers;
  s.orders.stories = ["S1","S2"];
  const products = Object.keys(packPhotos);
  const brands = Object.keys(brandMarks);
  const full = questionnaire(false,[]);
  const original = (id,fields={})=>({...full.find(q=>q.id===id),...fields});
  const drivers=["Works on the material","Strong hold","Easy to use","Price","Already available","Recommended to me","Other",unsure];
  const tasks=["Art & craft","Repair","Model or project","Decorating","Assembly","Other"];
  const personal = [
    Q("L01","memory","What did you use glue for last time?",tasks),
    Q("L09","memory","What inspired your art or craft project most?",
      ["YouTube","Pinterest","Instagram","TV","Family","My own idea","Other"],{show:a=>a.L01==="Art & craft"}),
    M("L02","memory","Which materials were you joining?",materials.filter(m=>m!==unsure)),
    Q("L03","memory","Which glue did you mainly use?",[...products,"Hot glue","Loose glue","Other","Can’t remember"],{random:products.length}),
    Q("L07","memory","Who chose the glue?",["Myself","Shopkeeper","Family","Others"]),
    Q("L11","memory","Why was this glue chosen?",drivers,{random:6}),
    Q("L12","memory","How did you get that glue?",["Bought in a shop","Bought online","Already had it","Someone else got it","Other",unsure]),
    Q("L13","memory","What happened at the shop?",["Asked for it and got it","Took the seller’s advice","First choice unavailable","Chose from the shelf","Other",unsure],
      {show:a=>a.L12==="Bought in a shop"}),
    M("L08","memory","What else did you consider for that job?",["Rubber bands","Tape","Stapler","Sewing","Other","Nothing else"]),
    Q("L05","memory","How did the job turn out?",["Still holding","Came apart later","Didn’t stick","Too soon to tell"])
  ];
  const experience = [
    original("F02",uses(answers)?{show:a=>a.L03!=="Fevibond"}:{options:[past,never,unsure],hint:"Think back to before the past 12 months."}),
    original("F09",{optionsFn:a=>aware(a)?original("F09").options:[...original("F09").options.slice(0,-2),"Used it without knowing the name","Other",unsure]}),
    M("F03","fevibond","Which materials would you expect Fevibond to stick?",materials,informed),
    original("F18"),original("F07"),original("F15"),
    ...(uses(answers)?[original("F04"),original("F19")]:[]),
    original("F10",{options:[...tasks,unsure],show:a=>tried(a)&&!["Yes","On its own","With another glue","Yes, as well"].includes(a.F19)}),
    original("F12",{options:drivers,random:6}),
    original("F05"),
    original("F14",uses(answers)?{}:{options:["No further need","Switched methods","Poor results","Price","Couldn’t find it","Others handle the work","Other",unsure]}),
    original("F06",{text:"Why haven’t you tried Fevibond?",options:["No need for it","Prefer another glue","Unsure how to use it","Couldn’t find it","Price","Other"]})
  ];
  questions=[
    Q("R01","recall","Which glue brand comes to mind first?",["I remember a name","None comes to mind"]),
    M("F01","aided","Which brands had you heard of before this survey?",[...brands,NONE],{random:brands.length}),
    ...(uses(answers)?personal:[Q("U06","habits","Why haven’t you used glue in the past year?",
      ["No need for it","Someone else did it","Used another method","Went to a professional","Replaced the item","Other"])]),
    ...storyQuestions(products,avatar),
    ...experience,
    original("X04",{text:"What would make you try a new glue?",options:["Lower price","Free sample","See it work","Someone I trust suggests it","Other","Nothing"],random:4}),
    ...(uses(answers)?[original("F13",{text:"What frustrates you most about using glue?",
      options:["Weak hold","Slow drying","Mess or stains","Dries in the pack","Other","Nothing"],random:4})]:[]),
    Q("W01","price","What’s the most you’d pay for a 50 ml tube of multipurpose glue?",[10,20,50,100]),
    original("P04",{text:"Build your ideal glue",options:Object.keys(formula),random:6,max:3})
  ];
  render();
}
function screens(list) {
  return rebuilding ? list.filter(q=>!parentOf[q.id] || ["L07","L05","F03","F18","F15","F12","F14"].includes(q.id)) : screenList(list);
}
const visible = () => questions.filter(q => !q.show || q.show(s.answers));

function segment(a) {
  if (retail) return "retailer";
  if (!a.F02) return "incomplete";
  if (!aware(a)) return tried(a) ? "recognition_use_mismatch" : "not_recognised";
  return a.F02===recent ? "current" : a.F02===past ? "lapsed" : a.F02===never ? "non_trier" : "unsure";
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
    participantId:s.id, deviceId, fieldworker:s.fieldworker, studyVersion:CONFIG.STUDY_VERSION,
    role, seq:s.seq, status:s.done ? "complete" : "partial", lastQuestion:s.done ? "END" : s.current,
    startedAt:s.startedAt, updatedAt:new Date().toISOString(), answers:{...s.answers}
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
        const res = await fetch(CONFIG.SHEETS_ENDPOINT, { method: "POST", signal: AbortSignal.timeout?.(30000), keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(record) });
        if (!res.ok || (await res.json()).ok !== true) continue;
        if (pending[id]?.seq !== record.seq) continue;
        const queued = store.get(QUEUE) || {};
        if (queued[id]?.seq > record.seq) {
          delete pending[id];
          continue;
        }
        if (ONE_PER_DEVICE && id===s.id && record.status==="complete") {
          store.set(DONE,true);
          store.del(KEY);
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
    const {D00,D01,D02,R01}=s.answers;
    s.answers={D00,D01,D02,R01};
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
  if (!s.orders[q.id]) s.orders[q.id] = shuffle(base.slice(0, q.random));
  return [...s.orders[q.id], ...base.slice(q.random)];
}

function render() {
  $("screen").classList.toggle("shop",retail);
  const welcome = s.current === "welcome";
  if (welcome) {
    $("screen").innerHTML = `<div class="cover">${retail ? shopScene("welcome") : illustration("welcome")}</div>
      ${retail ? `<small>Shopkeeper interview</small><h1>Behind the counter</h1><p>Tell us what customers ask for and what you keep in stock. No customer names, please.</p>` : `<small>Everyday life · ${rebuilding?2:3} mini stories</small>
      <h1>What would you do?</h1>
      <p>Tell us about the things you make, decorate or repair. Then choose what you’d do in ${rebuilding?"two":"three"} short stories. There are no right answers.</p>`}
      <button id="start" class="btn btn-primary">Let's begin <span>→</span></button>
      <p class="note">Taking part is voluntary. You can stop anytime. ${CONFIG.SHEETS_ENDPOINT ? "We save your answers as you go, including incomplete responses." : "Preview only. Answers stay in this browser."} Please leave out personal details.</p>`;
    $("start").onclick = () => {
      if (rebuilding) {
        return opening("gender");
      }
      s.current = questions[0].id;
      s.startedAt = new Date().toISOString();
      sync();
      render();
    };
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
    if ([q,...children].some(item=>JSON.stringify(s.answers[item.id])!==JSON.stringify(drafts[item.id]))) {
      if (rebuilding && ["L01","L09","L02","L03"].includes(q.id)) {
        for(const item of questions) if(item.sec==="fevibond") delete s.answers[item.id];
      }
      if (retail && q.id==="T02") delete s.answers.T10;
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
      if (rebuilding && item.id==="F02" && s.answers.L03==="Fevibond") s.answers.F02=recent;
      else if (item.show && !item.show(s.answers)) delete s.answers[item.id];
    }

    if (!rebuilding && q.id==="P04" && !drafts.P04.includes(s.answers.P05)) delete s.answers.P05;
    const next = screens(visible()), j = next.findIndex(x => x.id === q.id) + 1;
    if (j < next.length) s.current = next[j].id; else s.done = true;
    sync(); // save first, so an answer is kept even if they leave during a game
    if(retail && q.id==="T15" && !["Other",unsure].includes(s.answers.T15) && !shownGames.has("bag")){
      shownGames.add("bag");
      save();
      return bagPurchase($("screen"),s.answers.T15,render);
    }
    const game = q.id==="S1p" ? "shoe" : q.id==="S2p" ? "photo" :
      q.id==="L03" ? (s.answers.L01==="Repair" ? "shoe" : "photo") : null;
    if (rebuilding && game && !shownGames.has(game)) {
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
  if(retail) return retailerTiles($("screen"),q,optionsFor(q),value,s.answers,previousTile,choice=>advance({[q.id]:choice},[]));
  if (rebuilding) {
    const choose=choice=>advance({[q.id]:choice},[]);
    const screen=$("screen");
    const correctPack=()=>{ keepTime(); s.current="L03"; render(); };
    if(q.id==="R01") return recallTiles(screen,q,previousTile,choose);
    if(q.id==="W01") return priceTiles(screen,q,value,choose);
    if(q.id==="P04") return blendTiles(screen,optionsFor(q),s.editing ? ()=>{delete s.draft;s.done=true;render();} : previousTile,choose);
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
    if(q.id==="L11") fields.text=["Other","Can’t remember"].includes(s.answers.L03)?q.text:"Why was "+s.answers.L03+" chosen?";
    if(q.id==="S1r"||q.id==="S2r"){
      const task=q.id==="S1r"?"Shoe repair":"Scrapbook";
      const pack=s.answers[q.id.slice(0,2)+"p"];
      if(pack===unsure || pack==="Other"){
        fields.text="What would matter most when choosing a glue?";
        fields.context=()=>task;
      } else fields.context=()=>task+" · "+pack;
    }
    return occasionTiles(screen,fields,optionsFor(q),value,previousTile,choose);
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

function thanks() {
  if(rebuilding) {
    blendResult($("screen"),s.answers.P04,()=>{
      s.editing=true; s.done=false; s.current="P04"; render();
    },()=>{shownGames.clear();s=fresh();save();render();});
    if (ONE_PER_DEVICE) $("new").remove();
    $("status").insertAdjacentHTML("afterend",'<button class="btn btn-secondary" id="retry" hidden>Retry sending</button>');
    return reportStatus();
  }
  window.scrollTo(0, 0);
  $("screen").onchange = null;
  $("screen").oninput = null;
  $("screen").innerHTML = `${retail ? shopReceipt(s.answers) : passport(s.answers) + `<small>${rebuilding?2:3} stories complete</small><h2>${profileTitle(s.answers)}</h2><p>Your top pick was <strong>${esc(s.answers.P05 || s.answers.P04[0])}</strong>.</p>`}<h1>Thanks for sharing!</h1><p class="note" id="status">Sending your response…</p><div class="actions"><button class="btn btn-secondary" id="retry">Retry sending</button><button class="btn btn-primary" id="new">New response</button></div>`;
  $("new").onclick = () => {
    shownGames.clear();
    s = fresh();
    questions = questionnaire(retail,s.orders.stories);
    save();
    render();
    window.scrollTo(0, 0);
  };
  reportStatus();
}

function lockedScreen(){
  $("screen").innerHTML="<h1>Thanks!</h1><p>This browser has already submitted the survey.</p>";
}
window.addEventListener("online", flush);
setInterval(() => { if (Object.keys(pending).length) flush(); }, 15000);
window.addEventListener("storage", e => {
  if (ONE_PER_DEVICE && e.key===DONE && store.get(DONE)) lockedScreen();
});
window.addEventListener("pageshow", e => { if (e.persisted) staleTab(); });
if (!rehearsal && store.get(DEVICE)!==deviceId) {
  $("screen").innerHTML="<h2>Browser storage is unavailable</h2><p>Allow site data in this browser and reload so your answers can be saved.</p>";
} else if (ONE_PER_DEVICE && store.get(DONE) && !pending[s.id]) lockedScreen();
else if (ONE_PER_DEVICE && pending[s.id]?.status==="complete" && !s.done) {
  // A v7 completion may have been queued before local drafts existed.
  $("screen").innerHTML='<h1>Thanks for sharing!</h1><p id="status"></p><button class="btn btn-primary" id="retry">Retry sending</button>';
  reportStatus();
} else if (rebuilding && !s.done && s.current!=="welcome") opening(s.current);
else render();
if (Object.keys(pending).length) flush();
flushAudio();
