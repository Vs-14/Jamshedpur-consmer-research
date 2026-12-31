// Consumer-only interactions. No gameplay or personal profile is sent anywhere.
Object.assign(reactions,{
  "Art & craft":"🎨","Model or project":"🏗️",Decorating:"🎀","Assembly":"🧰",
  "My own idea":"💡","Can’t remember":"🤔","Already available":"📦",
  "Bought in a shop":"🏪","Bought online":"📱","Already had it":"🏠","Someone else got it":"🛍️",
  "Asked for it and got it":"🎯","Took the seller’s advice":"💬","First choice unavailable":"🚫","Chose from the shelf":"🛒",
  "Someone else did it":"👥","Used another method":"🧵","Went to a professional":"🧑‍🔧","Replaced the item":"🛍️",
  "Photo sleeves":"🗂️","Used it without knowing the name":"🤔",
  "On its own":"☝️","With another glue":"✌️","Yes, as well":"✌️",
  "I remember a name":"💡","None comes to mind":"🤔",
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

function recallTiles(screen,q,back,choose){
  prepare(screen,`<h2 id="prompt" tabindex="-1">${q.text}</h2>
    <div class="choices recall">${q.options.map(label=>`<button class="pick" aria-pressed="false">${tilePicture(label)}<span>${label}</span></button>`).join("")}</div>
    <form id="brand-entry" hidden><label for="brand-name">Enter just the first brand you thought of</label>
    <input id="brand-name" type="text" maxlength="60" autocomplete="off" spellcheck="false" required>
    <div class="actions"><button class="btn btn-primary" id="next" disabled>Continue <span>→</span></button></div></form>`,back);
  const input=$("brand-name");
  const buttons=screen.querySelectorAll(".pick");
  buttons[0].onclick=()=>{
    buttons[0].setAttribute("aria-pressed",true);
    $("brand-entry").hidden=false;input.focus();
  };
  buttons[1].onclick=()=>choose(q.options[1]);
  input.oninput=()=>{saveDraft(input.value);$("next").disabled=!input.value.trim();};
  if(s.draft){buttons[0].click();input.value=s.draft.value;input.oninput();}
  $("brand-entry").onsubmit=e=>{e.preventDefault();if(input.value.trim())choose(input.value.trim());};
}

// Display a front-only window on each original. All viewports share a 2.1:1 ratio.
// Source width, height, crop left, crop top and crop width in image pixels.
const noteFrames = {
  10: [738,384,0,15,738],
  20: [642,311,0,3,642],
  50: [321,157,0,2,321],
  100:[738,408,105,77,540]
};
function rupeeNote(amount) {
  const [width,height,left,top,cropWidth]=noteFrames[amount];
  return `<svg class="note-art" viewBox="${left} ${top} ${cropWidth} ${cropWidth/2.1}" aria-hidden="true" overflow="hidden">
    <image href="assets/notes/${amount}.jpeg" width="${width}" height="${height}"/>
  </svg>`;
}

function priceTiles(screen,q,value,choose) {
  let total=value?Number(value.slice(1)):0;
  prepare(screen,`<h2 id="prompt" tabindex="-1">What’s the most you’d pay for enough glue for ${priceExample(s.answers)}?</h2>
    <div class="price-total"><output id="total" aria-live="polite"></output>
      <button id="clear-price" aria-label="Reset total" title="Reset total" hidden>↺</button>
    </div>
    <p>Tap a note as often as you like. Leave ₹0 if you wouldn’t buy.</p>
    <div class="choices money">${q.options.map(amount=>`<button class="pick" aria-label="Add ₹${amount}">${rupeeNote(amount)}</button>`).join("")}</div>
    <div class="actions"><button class="btn btn-primary" id="next" disabled>Continue <span>→</span></button></div>`);
  function update(){
    $("total").textContent="₹"+total.toLocaleString("en-IN");
    saveDraft("₹"+total);
    $("clear-price").hidden=!total;
    $("next").disabled=false;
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
  const picks=[...(s.draft?.value ?? s.answers.P04 ?? [])];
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
    saveDraft(picks);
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
    <p class="note" id="status" role="status"></p>
    <div class="actions"><button class="btn btn-primary" id="new">New response <span>→</span></button></div>`);
  fillMix(screen,picks);
  $("edit-mix").onclick=edit;
  $("new").onclick=restart;
}
