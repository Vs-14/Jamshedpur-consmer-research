// Check response updates against a small in-memory Sheet. Never contact Google.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const tabs={};
const spreadsheet={
  getSheetByName:name=>tabs[name],
  insertSheet(name){
    const rows=[];
    let width=26;
    return tabs[name]={
      rows,clear(){rows.length=0},setFrozenRows(){},getMaxRows:()=>100,
      getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,
      getMaxColumns:()=>width,insertColumnsAfter(i,n){width+=n},
      getRange(r,c,h=1,w=1){
        return {
          getValue:()=>rows[r-1][c-1],
          getValues:()=>rows.slice(r-1,r-1+h).map(row=>row.slice(c-1,c-1+w)),
          setValues(data){
            assert(w<=width);
            data.forEach((values,i)=>{rows[r+i-1]=values});
            return this;
          },setFontWeight(){}
        };
      }
    };
  }
};
const api=vm.runInNewContext(fs.readFileSync("Code.gs","utf8")+';({setup,doPost})',{
  SpreadsheetApp:{getActiveSpreadsheet:()=>spreadsheet},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  ContentService:{MimeType:{},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})}
});
api.setup();
function submit(role,participantId,seq,answers){
  const payload={role,participantId,seq,answers,deviceId:"legacy",fieldworker:"old"};
  const response=api.doPost({postData:{contents:JSON.stringify(payload)}});
  assert(response.ok,response.error);
}
submit("consumer","EF-abcdef",1,{F20:"No",F23:["Shoe repair"]});
const group={awarenessSegment:"Unfamiliar",usageSegment:"Use not asked",purchaseSegment:"Purchase not asked",consumerSegment:"Never heard"};
submit("consumer","EF-abcdef",2,{...group,F20:"No",F23:["None of these"],X04:["Free sample","Lower price"]});
submit("consumer","EF-abcdef",1,{F20:"Yes"});
submit("consumer","EF-abcdeg",1,{L03:"DOMS",W02:"three small shoe repairs"});
submit("retailer","EF-abcdeh",1,{T17:"About half",T18:"Price"});
const [headers,a,b]=tabs.Consumers.rows;
assert.equal(tabs.Consumers.rows.length,3);
for(const [key,value] of Object.entries(group)){
  assert.equal(a[headers.indexOf(key)],value);
  assert(!tabs.Retailers.rows[0].includes(key));
}
assert.equal(a[headers.indexOf("X04")],"Free sample | Lower price");
assert.equal(a[headers.indexOf("F23")],"None of these");
assert.equal(b[headers.indexOf("L03")],"DOMS");
assert.equal(tabs.Retailers.rows[1][tabs.Retailers.rows[0].indexOf("T18")],"Price");
for(const tab of [tabs.Consumers,tabs.Retailers]) {
  assert(!tab.rows[0].includes("fieldworker")&&!tab.rows[0].includes("deviceId"));
}
console.log("Sheet headers, repeat interviews, selection order, updates and stale retries passed");
