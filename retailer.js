// Retailer-only artwork and answer labels. Use the same tiles and pack assets as the consumer flow.
const shopIcons={
  "In stock":"📦","Temporarily out":"⏳","Stopped stocking":"🛑","Never stocked":"🚫",
  "Low demand":"📉","Low margin":"🪙","Supply problems":"🚚","No shelf space":"📚","Unfamiliar with it":"❓",
  "Never":"✅","Once":"☝️","More than once":"🔁",
  "None":"0️⃣","1–5":"👤","6–15":"👥","16 or more":"👨‍👩‍👧‍👦",
  "Bought a different glue":"🔄","Bought a non-glue option":"🧰","Tried another shop":"🏪","Waited for stock":"⏳",
  "Left without buying":"🚶","All requests filled":"✅","No glue customers in 30 days":"🚪",
  "A specific brand":"🏷️","A type of glue":"🧴","Help choosing":"💬","A non-glue option":"🧰","No advice":"🙅",
  "Customer budget":"💰","Higher margin":"📈","Customer feedback":"⭐","Habit":"🔁","Bought glue":"🛍️",
  "More customer demand":"👥","Reliable supply":"🚚","Smaller packs":"📦","Counter display":"🏪","Product demo":"🎬"
};

function shopScene(kind){
  const isVisit=kind==="visit";
  const bottle=(x,y,c)=>`<g transform="translate(${x} ${y})">
    <path d="M5 10 8 0h3l3 10" fill="#ffcc43"/><rect x="0" y="10" width="19" height="28" rx="5" fill="ivory"/>
    <path fill="${c}" d="M0 18h19v11H0z"/></g>`;
  const person=(x,color)=>`<g transform="translate(${x} 0)">
    <path fill="${color}" d="M-44 163v-16a44 38 0 0 1 88 0v16"/>
    <circle cy="89" r="27" fill="#182638"/><path d="M-10 92v-3m20 3v-3M-7 101q7 7 14 0" stroke="ivory"/>
    <path d="m-20 115 20 17 20-17" fill="ivory"/></g>`;
  return `<svg class="shop-scene" aria-hidden="true" viewBox="0 0 400 195" stroke="#182638" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <rect width="400" height="195" fill="#bdeedc" stroke="none"/>
    <path d="M24 60v94M376 60v94" stroke="#83d3bc" stroke-width="4"/>
    <g stroke-width="3">
      ${[0,1].map(i=>`<g transform="translate(0 ${i*50})">
        <g class="stock-row">${["#ff8969","#9fd7fe","#ffcc43"].map((c,j)=>bottle(49+j*27,55,c)).join("")}</g>
        <rect x="39" y="93" width="94" height="7" rx="3" fill="#ffb766"/></g>`).join("")}
    </g>
    ${person(192,"#ffc744")}
    ${isVisit?`<g class="shop-visitor">${person(313,"#bfabff")}
      <path d="M231 63q0-10 10-10h39q10 0 10 10v15q0 10-10 10h-2l3 11-17-11h-23q-10 0-10-10Z" fill="ivory"/>
      <path d="M246 70h1m13 0h1m13 0h1" stroke-width="6"/></g>`:
    `<path class="shop-wave" d="M219 130q30 12 37-37" stroke-width="13"/>
     <path d="M277 155v-44h65v44" fill="#ff8566"/><path d="M296 118V98a13 13 0 0 1 26 0v20"/>
     <path d="m309 123 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#ffda70"/>`}
    <path d="M-4 155h408v44H-4z" fill="#f5b669"/><path d="M0 165h400M29 179h33m279 4h36" stroke="#c57d47"/>
    <g class="awning">${Array.from({length:10},(_,i)=>`<path d="M${40*i} -5h40v30a20 20 0 0 1-40 0Z" fill="${i%2?"#fffbea":"#ff8969"}"/>`).join("")}</g>
  </svg>`;
}

function shopProduct(label){
  return ({Fevicol:"Fevicol MR",Camel:"Camel Paste",Loctite:"Loctite 495"})[label]||label;
}

function retailerTiles(screen,q,options,value,answers,back,choose){
  const fields={...q};
  fields.badge=({T01:"Your shop",T02:"Your shelf",T03:"Your shelf",T06:"Your shelf",
    T17:"Customer demand",T04:"Customer demand",T05:"Customer demand",T09:"When stock runs out",T16:"When stock runs out",
    T10:"Your priorities"})[q.id] || "Last customer";
  if(q.id==="T02") fields.sceneArt='<div class="shelf-pack"><img src="packs/fevibond.png" alt="Fevibond tube"></div>';
  if(q.id==="T07"){
    fields.sceneArt=shopScene("visit");
    fields.context=()=>"Think about the last 30 days, across all brands.";
  }
  if(q.id==="T05") fields.context=()=>answers.T04+" customers asked by name";
  if(q.id==="T13" && answers.T12 && !["Other",unsure].includes(answers.T12))
    fields.context=()=>"They asked for "+answers.T12;
  if(q.id==="T08" && answers.T02==="Never stocked" && answers.T13==="Fevibond") options=options.filter(label=>label!=="In stock");
  if(q.id==="T08" && answers.T13!=="Other") fields.context=()=>"Your suggestion · "+answers.T13;
  if(q.id==="T10" && !["In stock","Temporarily out"].includes(answers.T02)) fields.text="What would encourage you to stock Fevibond?";
  const logos=q.id==="T12";
  const packs=["T13","T15","T16"].includes(q.id) && options.includes("Hot glue");
  fields.grid="retail-grid"+(logos?" shop-logos":packs?" shop-packs":"");
  fields.logoOnly=label=>logos && retailBrands.includes(label);
  fields.picture=label=>{
    if(fields.logoOnly(label)) return brandTile(label);
    const product=shopProduct(label);
    if(packPhotos[product]) return tilePicture(product);
    const symbol=shopIcons[label];
    return symbol?`<span class="reaction" aria-hidden="true">${symbol}</span>`:tilePicture(label);
  };
  occasionTiles(screen,fields,options,value,back,choose);
}

// Repeat only the retailer's answers. Never infer performance from the size of the shop.
function shopReceipt(a){
  const rows=[["Shop",a.T01],["Fevibond stock",a.T02],["Requests in 30 days",a.T04],
    ["Customer bought",a.T15 && ![unsure,"Other"].includes(a.T15)?a.T15:null],
    ["Your priority",a.T10]];
  return `<div class="shop-close">${shopScene("welcome")}
    <section class="shop-receipt"><small>Your shop at a glance</small>
    <dl>${rows.filter(([,v])=>v).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    </section></div>`;
}

// A short, optional checkout interaction. No game state is added to the response.
function bagPurchase(screen,label,finish){
  const product=shopProduct(label);
  screen.innerHTML=`<div class="checkout">
    <div class="stephead"><small>At the counter</small><button class="previous" id="skip-game">Skip</button></div>
    <h2 id="bag-title" tabindex="-1">Drag the item into the bag</h2>
    <div class="bag-stage">
      <button class="pick" id="bag-item" aria-label="Pack ${esc(label)}">${tilePicture(product)}<span>${esc(label)}</span></button>
      <svg viewBox="0 0 180 150" aria-hidden="true" stroke="#182638" stroke-width="5" stroke-linejoin="round">
        <path d="M54 61V39a36 36 0 0 1 72 0v22" fill="none"/>
        <path fill="#ffb65b" d="M22 46H158L174 144H6Z"/>
        <path fill="#ffda70" d="M22 46H158L145 144H35Z"/>
        <path fill="#fffbea" d="M90 65l10 19 22 4-16 15 4 22-20-10-20 10 4-22-16-15 22-4Z"/>
      </svg>
    </div>
    <p role="status" id="bag-clock"></p></div>`;
  const stage=screen.querySelector(".checkout"), item=$("bag-item"), clock=$("bag-clock");
  $("bag-title").focus({preventScroll:true});
  window.scrollTo(0,0);
  let packed=false;
  const end=performance.now()+3000;
  function tick(){
    if(!stage.isConnected || packed) return;
    const seconds=Math.ceil((end-performance.now())/1000);
    if(seconds<=0) return finish();
    clock.textContent=seconds+" s";
    setTimeout(tick,Math.max(1,end-performance.now()-(seconds-1)*1000));
  }
  $("skip-game").onclick=finish;
  item.style.touchAction="none";
  let start;
  item.onpointerdown=e=>{
    if(packed) return;
    start=[e.clientX,e.clientY];
    item.setPointerCapture(e.pointerId);
  };
  item.onpointermove=e=>{
    if(!start) return;
    item.style.translate=(e.clientX-start[0])+"px "+(e.clientY-start[1])+"px";
  };
  item.onpointercancel=()=>{start=null;item.style.translate="";};
  item.onpointerup=e=>{
    const rect=stage.querySelector(".bag-stage > svg").getBoundingClientRect();
    item.onpointercancel();
    if(e.clientX>=rect.left-12 && e.clientX<=rect.right+12 && e.clientY>=rect.top-12 && e.clientY<=rect.bottom+12) pack();
  };
  item.onclick=e=>{if(!e.detail) pack();};
  function pack(){
    if(packed) return;
    packed=true;
    item.disabled=true;
    stage.classList.add("packed");
    clock.textContent="Packed!";
    setTimeout(()=>{if(stage.isConnected) finish();},650);
  };
  tick();
}
