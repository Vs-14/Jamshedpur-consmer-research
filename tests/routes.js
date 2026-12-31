// Test the active questionnaire, including app.js overrides and compound screens.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(name+'.js','utf8');
const source=['survey','occasion','shoe','studio'].map(read).join('\n')+'\n'+read('app').split('window.addEventListener("online"')[0];
const {form,price,segments}=vm.runInNewContext(source+`
render=()=>{};
({form:a=>{s.answers=a;continuePreview([]);return screens(visible());},segments,price:priceExample})
`,{URLSearchParams,location:{search:'?test'}});
const has=(ids,k)=>ids.includes(k);
const recent="In the past 12 months",past="More than 12 months ago",unsure="Not sure";
let consumers=0,retailers=0;
const paths=new Set();
function consumer(a) {
 const list=form(a),ids=list.map(q=>q.id);
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(ids[0],'R01');assert.equal(ids[1],'F01');
 assert.equal(ids.at(-1),'P04');
 const check=(k,want)=>assert.equal(has(ids,k),!!want,k+' '+JSON.stringify(a));
 const aware=a.F01.includes("Fevibond"), used=[recent,past].includes(a.F02);
 const identified=aware||a.F20==='Yes'||a.L03==='Fevibond';
 check('F20',!aware);
 check('F28',!aware&&a.F20!=='Yes');
 if(!aware) assert(ids.indexOf('F20')<ids.indexOf('S1'));
 check('L15',aware&&a.L03==='DOMS'&&a.L12!=='Someone else got it'&&(a.F02===past||a.F02==='Never'||a.F19==='No'));
 const buyer=['Bought in a shop','Quick delivery app','Online marketplace'].includes(a.L12)||a.F07==='Yes';
 check('W00',!buyer);check('W01',buyer||a.W00==='Yes');
 check('F30',a.F04==='Once');check('F31',a.F04==='2–3 times'||a.F30==='No');
 check('F09',aware);check('F21',identified&&!aware);
 check('F02',identified&&a.L03!=='Fevibond');
 check('F07',identified&&!(a.L03==='Fevibond'&&['Bought in a shop','Quick delivery app','Online marketplace'].includes(a.L12)));
 check('F15',a.F07==='Yes'||a.L03==='Fevibond'&&a.L12==='Bought in a shop');
 check('F04',a.F02===recent);check('F05',used);check('F18',used);
 check('F06',a.F02==='Never'&&!a.L15);check('F14',a.F02===past&&a.U01==='Yes');
 check('F22',(!used&&a.F20===unsure)||a.F02===unsure);check('F23',!used);
 check('F26',!used&&a.F23.includes('Shoe repair'));
 check('F24',!used&&a.F07!=='Yes'&&a.F23.includes('Shoe repair'));
 check('F25',!used&&a.F23.includes('None of these')&&a.F02!=='Never'&&a.U01==='Yes');
 check('F10',a.F02===past||a.F19==='No');check('F03',a.F10==='Repair');check('F12',a.F10==='Repair');
 check('U06',a.U01==='No'); check('L09',a.L01==='Art & craft');check('F13',a.U01==='Yes');
 check('L07',a.L03!=='Can’t remember'&&['Bought in a shop','Quick delivery app','Online marketplace'].includes(a.L12));
 check('L13',a.L12==='Bought in a shop');check('L11',a.U01==='Yes'&&a.L12!=='Someone else got it');
 if(a.U01==='No') assert(!list.find(q=>q.id==='F02')?.options.includes(recent));
 if(!identified) assert(!ids.some(k=>['F02','F03','F04','F05','F06','F07','F09','F10','F12','F14','F15','F18'].includes(k)));
 paths.add(ids.join(' '));consumers++;
}
for(const U01 of ['Yes','No'])
for(const F01 of [['Fevibond'],['None of these']])
for(const L03 of U01==='Yes'?['Fevibond','DOMS','Can’t remember']:[undefined])
for(const F20 of !F01.includes('Fevibond')?['Yes','No',unsure]:[undefined])
for(const F02 of L03==='Fevibond'?[recent]:F20&&F20!=='Yes'?[undefined]:[past,'Never',unsure,...(U01==='Yes'?[recent]:[])])
for(const L12 of U01==='Yes'?['Already had it','Someone else got it','Bought in a shop','Online marketplace','Quick delivery app']:[undefined])
for(const F07 of !F02||L03==='Fevibond'&&!['Already had it','Someone else got it'].includes(L12)?[undefined]:['Yes','No',unsure])
for(const F19 of F02!==recent?[undefined]:L03==='Fevibond'?['On its own','With another glue']:['Yes, as well','No',unsure])
for(const F10 of F02===past||F19==='No'?['Repair',unsure]:[undefined])
for(const F23 of [recent,past].includes(F02)?[undefined]:[['Shoe repair'],['None of these']])
for(const L01 of U01==='Yes'?['Repair','Art & craft','Assembly']:[undefined])
 {
 const L15=F01.includes('Fevibond')&&L03==='DOMS'&&L12!=='Someone else got it'&&(F02===past||F02==='Never'||F19==='No')?'Cost more':undefined;
 const buyer=['Bought in a shop','Quick delivery app','Online marketplace'].includes(L12)||F07==='Yes';
 for(const W00 of buyer?[undefined]:['Yes','No',unsure])
 for(const [F04,F30] of F02===recent?[['Once','Yes'],['Once','No'],['Once',unsure],['2–3 times'],[unsure]]:[[]])
 consumer({U01,L01,L03,L12,F01,F02,F07,F19,F20,F10,F23,F04,F30,W00,L15});
}
const mismatch={R01:" Fevi Bond ",F01:["None of these"],U01:"No"};
assert(form(mismatch).some(q=>q.id==="F27"));
assert(!form({...mismatch,F27:"Yes"}).some(q=>q.id==="F20"));
assert.equal(segments({...mismatch,F27:"Yes",F02:"Never"}).consumerSegment,"Heard, never used");
assert.equal(segments({...mismatch,F27:"No",F20:"No"}).usageSegment,"Use not asked");
assert.equal(segments({...mismatch,F27:"No",F20:"No"}).consumerSegment,"Never heard");
const buyer={F01:["Fevibond"],F02:recent,F04:"Once",L03:"Fevibond",L12:"Bought in a shop"};
assert.equal(segments(buyer).purchaseSegment,"Bought");
assert.equal(segments({...buyer,F30:"Yes"}).usageSegment,"First use");
assert.equal(segments({...buyer,F30:"No"}).usageSegment,"Repeat use");
assert.equal(segments({...buyer,F30:unsure}).usageSegment,"Recent, frequency unclear");
console.log(consumers,'consumer combinations,',paths.size,'distinct screen sequences before varying story answers');
const retail=vm.runInNewContext(read('survey')+';questionnaire(true)');
function walk(i,a,ids){
 if(i===retail.length){
  const customer=a.T07!=='No glue customers in 30 days';
  const check=(id,v)=>assert.equal(ids.includes(id),!!v,id+' '+JSON.stringify(a));
  check('T17',customer);check('T11',customer&&a.T17!=='All');
  check('T12',a.T17==='All'||a.T11==='A specific brand');
  check('T13',customer);check('T14',customer);check('T08',a.T13&&a.T13!=='No advice');
  check('T18',a.T14?.startsWith('Bought'));check('T15',a.T14?.startsWith('Bought'));
  check('T16',a.T09==='Bought a different glue');
  retailers++;return;
 }
 const q=retail[i];
 if(q.show&&!q.show(a))return walk(i+1,a,ids);
 const opts=q.optionsFn?q.optionsFn(a):q.options;
 if(q.id==='T12')assert.equal(opts.includes('Fevibond'),a.T04!=='None');
 if(q.id==='T15')assert.equal(opts.includes('Fevibond'),a.T14==='Bought glue'&&a.T02!=='Never stocked');
 if(q.id==='T13')assert(opts.includes('Fevibond'));
 const cases={T02:opts,T04:['None','1–5',unsure],T06:['Never','Once'],T09:['Bought a different glue','Left without buying'],T07:['Repair','No glue customers in 30 days'],T17:['None','About half','All',unsure],T11:['A specific brand','Just glue'],T13:['Fevibond','No advice'],T14:opts};
 for(const choice of cases[q.id]||[opts[0]])if(opts.includes(choice)) walk(i+1,{...a,[q.id]:choice},[...ids,q.id]);
}
walk(0,{},[]);
console.log(retailers,'retailer combinations');
