const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
let submit;const input={value:''},status={};
const cards=[['1','H','Hydrogen'],['3','Li','Lithium'],['15','P','Phosphorus'],['35','Br','Bromine']].map(([number,symbol,name])=>({dataset:{atomicNumber:number},querySelector:s=>({textContent:s==='.element-name'?name:symbol}),focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}}));
const form={addEventListener:(type,fn)=>submit=fn};const document={querySelector:s=>s==='[data-table-search]'?form:status,getElementById:()=>input,querySelectorAll:()=>cards};
vm.runInNewContext(fs.readFileSync('table-navigation.js','utf8'),{document});
for(const [query,index] of [['H',0],['lithium',1],['15',2],['bro',3]]) {input.value=query;let prevented=false;submit({preventDefault(){prevented=true;}});assert(prevented);assert(cards[index].focused&&cards[index].scrolled);assert.match(status.textContent,/Found/);}
input.value='nonexistent';submit({preventDefault(){}});assert.equal(status.textContent,'No matching element.');
const html=fs.readFileSync('chem table.html','utf8');
const header=html.match(/<header class="dashboard-topbar table-topbar">([\s\S]*?)<\/header>/)[1];
assert(header.includes('data-temperature-input')&&header.includes('data-temperature-reset'));
assert.equal((html.match(/data-temperature-input/g)||[]).length,1);
assert(!html.match(/<main>[\s\S]*?data-temperature-input/));
console.log('PASS: periodic-table topbar has one temperature control; search finds names/symbols/numbers without invoking tile click handlers.');
