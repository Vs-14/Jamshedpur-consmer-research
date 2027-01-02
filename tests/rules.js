// Run with node tests/rules.js. The same source is used in the browser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {questionnaire,SCENES,parentOf,screenList} = vm.runInNewContext(
  fs.readFileSync('survey.js','utf8')+';({questionnaire,SCENES,parentOf,screenList})'
);
const questions=questionnaire(false);
const byId=id=>questions.find(q=>q.id===id);
for(const role of [false,true]){
 const rows=questionnaire(role), ids=rows.map(q=>q.id);
 assert.equal(ids.length,new Set(ids).size);
 for(const q of rows){
  if(q.show)assert(q.gate);
  if(parentOf[q.id])assert(ids.includes(parentOf[q.id])&&ids.indexOf(parentOf[q.id])<ids.indexOf(q.id));
 }
}
for(const order of ["123","132","213","231","312","321"]){
 const list=questionnaire(false,order.split('').map(x=>'S'+x));
 assert(list.findIndex(q=>q.id==='F01') < list.findIndex(q=>q.type==='scene'));
 assert(list.findIndex(q=>q.id==='F02') > list.findLastIndex(q=>q.type==='scene'));
 for(let mask=0; mask<8;mask++){
  const a={};
  for(const [i,row] of SCENES.entries()){
   a[row[0]]=mask & (1<<i)?'Use glue':'Not sure';
   if(a[row[0]]==='Use glue')a[row[0]+'p']=row[4][0];
  }
  const route=screenList(list.filter(q=>!q.show||q.show(a)));
  assert.equal(route.filter(q=>q.type==='scene').length,3);
  const follow=route.filter(q=>/^S[123]s$/.test(q.id));
  assert.equal(follow.length,mask?1:0);
  if(mask)assert.equal(follow[0].story,route.find(q=>q.shelf).story);
 }
}
for(const B00 of ["Yes","No","Not sure"]){
 for(const B05 of B00==="Yes"?["Yes","No","Not sure"]:[undefined]){
  for(const B02 of byId("B02").options){
   const a={B00,B05,B02,B01:"For that project"};
   assert.equal(byId("B07").show(a),!["Other","Not sure","Online"].includes(B02));
   assert.equal(byId("B06").show(a),B00==="Yes");
   const outcomes=byId("B09").optionsFn(a);
   assert(outcomes.includes("Left without buying"));
   assert.equal(outcomes.includes("Bought the planned brand"),B00==="Yes"&&B05!=="No");
   for(const B09 of outcomes){
    const b={...a,B09};
    if(["Left without buying","Bought a different solution","Not sure"].includes(B09)){
     assert(!byId('B04').show(b)&&!byId('B11').show(b));
    }
   }
  }
 }
}
for(const F01 of [['Fevibond'],['None of these']]){
 for(const F02 of byId("F02").options){
  const a={F01,F02};
  assert.equal(byId('F06').show(a),F01.includes('Fevibond')&&F02==="Never");
  assert.equal(byId('F14').show(a),F02==="More than 12 months ago");
  assert.equal(byId('F04').show(a),F02==="In the past 12 months");
  assert(!byId('F10').show({...a,F19:'Yes'}));
 }
}
console.log("Story permutations, eligibility, purchase outcomes and brand routing passed");

// Each shoe action has a useful follow-up. Uncertain shoppers still have priorities.
const stories = vm.runInNewContext(
  fs.readFileSync('survey.js','utf8')+'\n'+fs.readFileSync('shoe.js','utf8')+
  '\nstoryQuestions(["Fevibond"],[])', {occasionArt:{},reactions:{}}
);
const story=id=>stories.find(q=>q.id===id);
assert.deepEqual([...story('S1').options],['Go to a cobbler','Buy a new pair','Try to fix it myself']);
assert.deepEqual([...story('S1m').options],['Glue','Sewing','Tape']);
assert.deepEqual([...story('S2m').options],['Glue','Tape','Fold tabs','Stapler']);
assert.deepEqual([...story('S2alt').options],['Tape','Fold tabs','Stapler','Nothing else']);
for(const action of story('S1').options){
  assert.equal(['S1why','S1new','S1m'].filter(id=>story(id).show({S1:action})).length,1);
}
for(const id of ['S1','S2']){
  assert.deepEqual([...story(id+'p').options].slice(-3),['Hot glue','Loose glue','Other']);
  for(const method of story(id+'m').options)
    assert.equal(story(id+'p').show({[id+'m']:method}),method==='Glue');
  assert(story(id+'r').show({[id+'p']:'Other'}));
  assert(story(id+'alt').show({[id+'p']:'Other'}));
}
assert(!story('S2r').show({S1r:'Price',S2p:'Other'}));
console.log('Consumer story choices and follow-ups passed');

// Cover shop status, demand, advice and outcomes independently of the sample interviews.
const shop = questionnaire(true);
const retailField = id => shop.find(q=>q.id===id);
const eligible = (id,a) => !!retailField(id).show(a);
assert.equal(screenList(shop).length,shop.length);
assert(shop.every(q=>q.type!=="text" && q.options.length));
for(const T02 of retailField('T02').options){
  for(const T04 of retailField('T04').options){
    const a={T02,T04};
    const demand=['1–5','6–15','16 or more'].includes(T04);
    assert.equal(eligible('T03',a),['Never stocked','Stopped stocking'].includes(T02));
    assert.equal(eligible('T06',a),['In stock','Temporarily out'].includes(T02));
    assert.equal(eligible('T05',a),demand);
    assert.equal(eligible('T09',{...a,T06:'Never'}),demand && T02!=='In stock');
    assert.equal(retailField('T07').optionsFn(a).includes('No glue customers in 30 days'),!demand);
    assert.equal(retailField('T12').optionsFn(a).includes('Fevibond'),T04!=='None');
    assert.equal(retailField('T15').optionsFn({...a,T14:'Bought glue'}).includes('Fevibond'),T02!=='Never stocked');
  }
}
assert(!eligible('T11',{T07:'No glue customers in 30 days'}));
assert(!retailField('T16').options.includes('Fevibond'));
for(const T09 of retailField("T09").options) assert.equal(eligible('T16',{T09}),T09==='Bought a different glue');
for(const T11 of retailField("T11").options) assert.equal(eligible('T12',{T11}),T11==='A specific brand');
for(const T13 of retailField('T13').options) assert.equal(eligible('T08',{T13}),!['No advice','Not sure'].includes(T13));
for(const T14 of retailField('T14').options) assert.equal(eligible('T15',{T14}),T14.startsWith('Bought'));
assert(!retailField('T15').optionsFn({T14:'Bought a non-glue option'}).includes('Fevibond'));
console.log('Retailer stock, demand, advice and purchase branches passed');

for(const id of ['T12','T13','T15','T16']){
  const q=retailField(id);
  for(const a of [{T14:'Bought glue'},{T14:'Bought glue',T02:'Never stocked',T04:'None'},{T14:'Bought a non-glue option'}]){
    const options=q.optionsFn?q.optionsFn(a):q.options;
    assert(options.includes('Other') && !options.includes('Not sure'));
    const hot=options.indexOf('Hot glue');
    if(hot>=0) assert.deepEqual([...options.slice(hot,hot+3)],['Hot glue','Loose glue','Other']);
  }
}
