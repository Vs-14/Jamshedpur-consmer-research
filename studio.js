// Consumer-only interactions. No gameplay or personal profile is sent anywhere.
Object.assign(reactions,{
  "Art & craft":"🎨","Model or project":"🏗️",Decorating:"🎀","Assembly":"🧰",
  "My own idea":"💡","Can’t remember":"🤔","Already available":"📦",
  "Bought in a shop":"🏪","Bought online":"📱","Already had it":"🏠","Someone else got it":"🛍️",
  "Asked for it and got it":"🎯","Took the seller’s advice":"💬","First choice unavailable":"🚫","Chose from the shelf":"🛒",
  "Someone else did it":"👥","Used another method":"🧵","Went to a professional":"🧑‍🔧","Replaced the item":"🛍️",
  "Leave it for now":"⏸️","I wouldn’t attach them":"🙅","Used it without knowing the name":"🤔",
  "On its own":"☝️","With another glue":"✌️","Yes, as well":"✌️",
  "I remember a name":"💡","None comes to mind":"🤔",Skip:"⏭️",
  "Another amount":"🪙","Wouldn’t buy":"🙅"
});
occasionArt.Glue='<path fill="#ffcc43" d="M40 36L48 6H52L60 36Z"/><rect x="31" y="31" width="38" height="12" rx="3" fill="#ff855a"/><rect x="20" y="43" width="60" height="51" rx="12" fill="ivory"/><path d="M50 52Q29 81 50 82Q71 81 50 52Z" fill="#7adeff"/>';
const formula={
  "Price":["#ffda70","fits your budget"],
  "Bond strength":["#91e7cf","grips firmly"],
  "Long-lasting result":["#d7c3ff","lasts over time"],
  "Drying time":["#ffb19e","sets quickly"],
  "Easy application":["#9edaff","goes on easily"],
  "Clean finish":["#ffc0df","leaves a neat finish"]
};
function prepare(screen,html,back) {
  screen.oninput=screen.onchange=null;
  screen.innerHTML=`<div class="occasion studio">${back?'<button class="previous" id="back">← Back</button>':""}${html}</div>`;
  if(back) $("back").onclick=back;
  $("prompt").focus({preventScroll:true});
  window.scrollTo(0,0);
}

function recallTiles(screen,back,choose){
  prepare(screen,`<h2 id="prompt" tabindex="-1">Which glue brand comes to mind first?</h2>
    <div class="choices recall">${["I remember a name","None comes to mind","Skip"].map(label=>`<button class="pick" aria-pressed="false">${tilePicture(label)}<span>${label}</span></button>`).join("")}</div>
    <form id="brand-entry" hidden><label for="brand-name">Enter just the first brand you thought of</label>
    <input id="brand-name" type="text" maxlength="60" autocomplete="off" spellcheck="false" required>
    <div class="actions"><button class="btn btn-primary" id="next" disabled>Continue <span>→</span></button></div></form>`,back);
  const input=$("brand-name");
  const buttons=screen.querySelectorAll(".pick");
  buttons[0].onclick=()=>{
    buttons[0].setAttribute("aria-pressed",true);
    $("brand-entry").hidden=false;input.focus();
  };
  buttons[1].onclick=()=>choose("None comes to mind");
  buttons[2].onclick=()=>choose("Skip");
  input.oninput=()=>$("next").disabled=!input.value.trim();
  $("brand-entry").onsubmit=e=>{e.preventDefault();if(input.value.trim())choose(input.value.trim());};
}

// These illustrated note buttons stay sharp even on high-density phone screens.
function rupeeNote(amount) {
  const petals=Array.from({length:12},(_,i)=>
    `<ellipse rx="13" ry="34" transform="rotate(${i*15})"/>`).join("");
  return `<svg class="note-art" viewBox="0 0 240 114" aria-hidden="true">
    <rect width="240" height="114" fill="var(--paper-note)"/>
    <path fill="currentColor" opacity=".14" d="M0 0h41v114H0zM222 0h18v114h-18z"/>
    <g stroke="currentColor" fill="none">
      <path d="M7 18q11 0 11-11h204q0 11 11 11v78q-11 0-11 11H18q0-11-11-11Z" stroke-width="2"/>
      <rect x="11" y="11" width="218" height="92" rx="10" stroke-dasharray="2 3"/>
      <g opacity=".35" transform="translate(49 53) scale(1.24)">${petals}</g>
      <g opacity=".22" transform="translate(164 56) scale(1.85 1.16)">${petals}</g>
    </g>
    <g stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
      <path fill="var(--wash)" d="M17 104Q18 89 40 81L41 69H65L68 84Q85 90 90 104Z"/>
      <path fill="var(--paper-note)" d="M37 57Q26 49 29 63Q30 70 37 71Q44 90 58 86Q73 84 74 60L73 46C76 15 34 16 35 45Z"/>
      <path fill="none" d="M36 52L46 56M58 56Q61 54 64 56M60 60l3 7-5 1M48 70q8 8 18 2M40 83q8 14 29 20M34 86l10 17"/>
      <g fill="#fff" fill-opacity=".6"><circle cx="51" cy="57" r="8"/><circle cx="71" cy="56" r="7"/></g>
      <path d="M49 57h3m17-1h2M54 71l4-1 5 1" fill="none"/>
    </g>
    <text x="157" y="76" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="850" font-size="${amount===100?49:57}" letter-spacing="-2" fill="currentColor">₹${amount}</text>
  </svg>`;
}

function priceTiles(screen,q,value,choose) {
  let total=value?Number(value.slice(1)):0;
  prepare(screen,`<h2 id="prompt" tabindex="-1">${q.text}</h2>
    <div class="price-total"><output id="total" aria-live="polite"></output>
      <button id="clear-price" aria-label="Reset total" title="Reset total" hidden>↺</button>
    </div>
    <p>Tap notes to add them. You can tap each one more than once.</p>
    <div class="choices money">${q.options.map(amount=>`<button class="pick" aria-label="Add ₹${amount}">${rupeeNote(amount)}</button>`).join("")}</div>
    <div class="actions"><button class="btn btn-primary" id="next" disabled>Continue <span>→</span></button></div>`);
  function update(){
    $("total").textContent="₹"+total.toLocaleString("en-IN");
    $("clear-price").hidden=!total;
    $("next").disabled=!total;
  }
  screen.querySelectorAll(".money button").forEach((button,i)=>{
    button.onclick=()=>{ total+=q.options[i]; update(); };
  });
  $("clear-price").onclick=()=>{total=0;update();};
  $("next").onclick=()=>choose("₹"+total);
  update();
}

// The same colour and pictogram identify a choice in the grid and in the bottle.
function bottle(picks) {
  return `<svg class="mix" viewBox="0 0 160 240" role="img" aria-label="${esc(picks.length?picks.join(", "):"Empty glue bottle")}">
    <defs><clipPath id="tank"><path d="M62 61H98Q134 68 134 95V205Q134 222 117 222H43Q26 222 26 205V95Q26 68 62 61Z"/></clipPath></defs>
    <ellipse cx="80" cy="226" rx="68" ry="8" fill="#182638" opacity=".12"/>
    <g stroke="#182638" stroke-width="5" stroke-linejoin="round">
      <path d="M64 43L75 7H85L96 43" fill="#ffcc43"/>
      <rect x="47" y="39" width="66" height="27" rx="7" fill="#ff885e"/>
      <path d="M59 46v13m14-13v13m14-13v13m14-13v13" stroke-width="3"/>
      <path d="M62 61H98Q134 68 134 95V205Q134 222 117 222H43Q26 222 26 205V95Q26 68 62 61Z" fill="#fffeef"/>
    </g>
    <g clip-path="url(#tank)">
      ${[0,1,2].map(i=>`<g class="layer" transform="translate(0 ${168-i*54})"></g>`).join("")}
      <path d="M26 114h108M26 168h108" stroke="#182638" stroke-width="2" stroke-dasharray="6 5" opacity=".5"/>
      <path d="M40 94v101" stroke="white" opacity=".6" stroke-width="7" stroke-linecap="round"/>
    </g>
    <path d="M62 61H98Q134 68 134 95V205Q134 222 117 222H43Q26 222 26 205V95Q26 68 62 61Z" fill="none" stroke="#182638" stroke-width="5"/>
  </svg>`;
}
function fillMix(root,picks){
  root.querySelector(".mix").setAttribute("aria-label",picks.join(", ")||"Empty glue bottle");
  root.querySelectorAll(".layer").forEach((layer,i)=>{
    const label=picks[i]||"";
    if(layer.dataset.item===label)return;
    layer.dataset.item=label;
    layer.innerHTML=label?`<g class="pour"><rect x="24" width="112" height="55" fill="${formula[label][0]}"/>
      <text x="80" y="38" text-anchor="middle" font-size="29">${reactions[label]}</text></g>`:"";
  });
}
function blendTiles(screen,options,back,choose){
  const picks=[...(s.answers.P04||[])];
  let locked=false;
  prepare(screen,`<div class="blender"><h2 tabindex="-1" id="prompt">Build your ideal glue</h2>
    <p>Pick three things that matter most. Tap again to swap a choice.</p>
    ${bottle(picks)}
    <div class="choices mix-options">${options.map(label=>`<button class="pick" style="--tile:${formula[label][0]}" aria-label="${label}">
    ${tilePicture(label)}<span>${label}</span></button>`).join("")}</div>
    <div role="status" id="mix-status"></div>
    <button class="btn btn-primary" id="show-mix" hidden>See my glue</button></div>`,()=>{if(!locked)back();});
  const buttons=screen.querySelectorAll(".mix-options button");
  function update(editing=false){
    fillMix(screen,picks);
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",picks.includes(options[i])));
    $("mix-status").textContent=editing && picks.length===3?"Tap a selected tile to replace it.":"";
    $("show-mix").hidden=!editing || picks.length!==3;
  }
  function reveal(){
    locked=true;
    const panel=screen.querySelector(".blender");
    panel.classList.add("blending");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(()=>{if(panel.isConnected)choose(picks);},reduced?150:950);
  }
  $("show-mix").onclick=reveal;
  buttons.forEach((b,i)=>b.onclick=()=>{
    if(locked)return;
    const pos=picks.indexOf(options[i]);
    if(pos!==-1)picks.splice(pos,1);
    else if(picks.length<3)picks.push(options[i]);
    else return;
    update();
    if(picks.length===3)reveal();
  });
  update(true);
}
function blendResult(screen,picks,edit,restart){
  const features=picks.map(label=>formula[label][1]);
  const text=(items)=>items[0]+", "+items[1]+" and "+items[2];
  const long=picks.includes("Long-lasting result"),strong=picks.includes("Bond strength");
  const neat=picks.includes("Clean finish"),quick=picks.includes("Drying time");
  const [title,insight]=long&&strong
    ? ["The long-term planner","You’d rather fix something once and trust it to stand up to everyday use."]
    : neat&&quick ? ["The efficient finisher","You like to keep things moving without leaving a mess behind."]
    : neat ? ["The detail lover","You care as much about how the finished piece looks as how well it works."]
    : picks.includes("Price") ? ["The careful shopper","You weigh what a product does for you against every rupee you spend."]
    : quick ? ["The quick finisher","You like to get straight to the next step instead of waiting around."]
    : ["The practical maker","You want tools you can count on without a complicated routine."];
  prepare(screen,`<div class="reveal"><small>Your glue blend</small>
    <h2 tabindex="-1" id="prompt">${title}</h2>${bottle(picks)}
    <p>Your ideal glue ${text(features)}.</p>
    <p>${insight}</p>
    <button class="previous" id="edit-mix">Change my choices</button></div>
    <h3>Thanks for sharing!</h3>
    <p class="note">Preview complete. No answers were sent.</p>
    <div class="actions"><button class="btn btn-primary" id="new">New response <span>→</span></button></div>`);
  fillMix(screen,picks);
  $("edit-mix").onclick=edit;
  $("new").onclick=restart;
}
