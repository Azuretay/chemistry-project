/* Real markup + shared runtime + CSS cascade checks. This is not a browser renderer. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const postcss=require('postcss'),selectorParser=require('postcss-selector-parser');
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'temperature-audit-'));
let markup;try {execFileSync('python3',['tests/helpers/temperature-dom.py',path.join(tmp,'dom.json')],{stdio:'ignore'});markup=JSON.parse(fs.readFileSync(path.join(tmp,'dom.json'),'utf8'));}finally{fs.rmSync(tmp,{recursive:true,force:true});}
const {pages,detail,table}=markup;
const selectorCache=new Map();
function selectors(s){if(!selectorCache.has(s))selectorCache.set(s,selectorParser().astSync(s).nodes);return selectorCache.get(s);}
function all(n){return n.children.flatMap(c=>[c,...all(c)]);}
function matchSimple(n,s,hover){
 if(s.type==='class')return (n.attrs.class||'').split(/\s+/).includes(s.value);
 if(s.type==='id')return n.attrs.id===s.value;
 if(s.type==='tag')return n.tag===s.value;
 if(s.type==='universal')return true;
 if(s.type==='attribute'){
  const v=n.attrs[s.attribute];if(v===undefined)return false;if(!s.operator)return true;
  return ({'=':()=>v===s.value,'~=':()=>v.split(/\s+/).includes(s.value),'^=':()=>v.startsWith(s.value),'$=':()=>v.endsWith(s.value),'*=':()=>v.includes(s.value),'|=':()=>v===s.value||v.startsWith(s.value+'-')})[s.operator]?.()||false;
 }
 if(s.type==='pseudo'){
  if(s.value===':is'||s.value===':where')return s.nodes.some(t=>matches(n,t,hover));
  if(s.value===':not')return !s.nodes.some(t=>matches(n,t,hover));
  if(s.value===':has')return all(n).some(c=>s.nodes.some(t=>matches(c,t,hover)));
  if(s.value===':root')return n.tag==='html';
  if(s.value==='::before'||s.value==='::after')return n.pseudo===s.value;
  if(s.value===':empty')return !n.children.length&&!n.textContent.trim();
  if(s.value===':hover')return hover===n||!!hover&&ancestors(hover).includes(n);
  if(s.value===':focus-visible')return n.attrs['data-test-focus']==='true';
  if(s.value===':focus-within')return [n,...all(n)].some(c=>c.attrs['data-test-focus']==='true');
  if(s.value===':first-child')return n.parent?.children[0]===n;
  if(s.value===':last-child')return n.parent?.children.at(-1)===n;
  if(s.value===':nth-child'){const i=(n.parent?.children.indexOf(n)??-1)+1,arg=s.nodes[0].toString();return arg==='even'?i%2===0:arg==='odd'?i%2===1:i===Number(arg);}
  // This evaluates selector/declaration state, not painted generated content,
  // browser focus handling, animation timing or layout.
  return false;
 }
 return false;
}
function ancestors(n){const out=[];while(n.parent){out.push(n.parent);n=n.parent;}return out;}
function matches(n,sel,hover){
 const parts=sel.nodes;function visit(node,end){
  if(!node)return false;let i=end;
  while(i>=0&&parts[i].type!=='combinator')i--;
  const compound=parts.slice(i+1,end+1);
  // Reject cheap tag/class/attribute mismatches before traversing :has().
  for(const s of compound.filter(s=>s.type!=='pseudo'))if(!matchSimple(node,s,hover))return false;
  for(const s of compound.filter(s=>s.type==='pseudo'))if(!matchSimple(node,s,hover))return false;
  if(i<0)return true;const op=parts[i].value.trim();
  if(op==='>')return visit(node.parent,i-1);
  if(op==='+'){const siblings=node.parent?.children||[];return visit(siblings[siblings.indexOf(node)-1],i-1);}
  if(op==='~'){const siblings=node.parent?.children||[];return siblings.slice(0,siblings.indexOf(node)).some(s=>visit(s,i-1));}
  return ancestors(node).some(p=>visit(p,i-1));
 }return visit(n,parts.length-1);
}
function specificity(sel){let v=[0,0,0];for(const n of sel.nodes){
 if(n.type==='id')v[0]++;else if(n.type==='class'||n.type==='attribute')v[1]++;
 else if(n.type==='tag')v[2]++;
 else if(n.type==='pseudo'){
  if(n.value===':where')continue;
  if([':is',':not',':has'].includes(n.value)) {const m=n.nodes.map(specificity).sort(compare).at(-1);v=v.map((x,i)=>x+m[i]);}
  else if(n.value.startsWith('::'))v[2]++;else v[1]++;
 }
}return v;}
function compare(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
const cssCache=new Map();
function cssRules(source,width=1440,motion='reduce'){
 const cacheKey=motion+'\0'+width+'\0'+source;
 if(cssCache.has(cacheKey))return cssCache.get(cacheKey);
 const out=[];function walk(root){for(const n of root.nodes||[]){
  if(n.type==='atrule'){
   if(n.name==='import'){const file=n.params.match(/["']([^"']+)["']/)?.[1];assert(file,n.params);out.push(...cssRules(fs.readFileSync(file,'utf8'),width,motion));}
   else if(n.name==='media'){
    // Evaluate the two motion settings and the requested viewport independently.
    const maxWidth=n.params.match(/max-width:\s*([\d.]+)px/);
    const mediaMotion=n.params.match(/prefers-reduced-motion:\s*(reduce|no-preference)/);
    if((!mediaMotion||mediaMotion[1]===motion)&&(!maxWidth||width<=Number(maxWidth[1])))walk(n);
   }
  }else if(n.type==='rule'){
   const declarations=n.nodes.filter(d=>d.type==='decl');
   for(const sel of selectors(n.selector))out.push({sel,spec:specificity(sel),declarations});
  }
 }}walk(postcss.parse(source));cssCache.set(cacheKey,out);return out;
}
function hydrate(page,width=1440,motion='reduce'){
 const nodes=page.nodes.map(d=>({...d,attrs:{...d.attrs},children:[],textContent:d.text,listeners:{},props:{}}));
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i],p=n.parent===null?null:nodes[n.parent];n.parent=p;p?.children.push(n);
  n.dataset=new Proxy({}, {get:(_,k)=>n.attrs['data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())],set:(_,k,v)=>{n.attrs['data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]=String(v);return true;}});
  n.classList={contains:c=>(n.attrs.class||'').split(/\s+/).includes(c),toggle(c,on){const classes=new Set((n.attrs.class||'').split(/\s+/).filter(Boolean));on?classes.add(c):classes.delete(c);n.attrs.class=[...classes].join(' ');}};
  n.style={setProperty:(k,v)=>n.props[k]=v};n.setAttribute=(k,v)=>n.attrs[k]=v;
  n.addEventListener=(type,cb)=>(n.listeners[type]||=[]).push(cb);
  n.querySelectorAll=s=>all(n).filter(c=>selectors(s).some(t=>matches(c,t)));
  n.querySelector=s=>n.querySelectorAll(s)[0]||null;
 }
 const doc={body:nodes.find(n=>n.tag==='body'),readyState:'loading',listeners:{},querySelectorAll:s=>nodes.filter(n=>selectors(s).some(t=>matches(n,t))),getElementById:id=>nodes.find(n=>n.attrs.id===id)||null,addEventListener(type,fn){this.listeners[type]=fn;},dispatchEvent(){}};
 const rules=[];
 for(const n of nodes){if(n.tag==='style')rules.push(...cssRules(n.text,width,motion));else if(n.tag==='link'&&n.attrs.rel==='stylesheet')rules.push(...cssRules(fs.readFileSync(n.attrs.href,'utf8'),width,motion));}
 const rawCache=new WeakMap();
 function rawStyle(n,hover){
  let cache=rawCache.get(n);if(!cache){cache=new Map();rawCache.set(n,cache);}if(cache.has(hover))return cache.get(hover);
  const winning=new Map();for(const [order,r]of rules.entries())if(matches(n,r.sel,hover))for(const d of r.declarations){
   const rank=[d.important?1:0,...r.spec,order];
   // Normalize the paint shorthands used in this site.
   const props=d.prop==='background'?['background','background-color']:d.prop==='border'?['border','border-color']:d.prop==='animation'?['animation','animation-play-state']: [d.prop];
   for(const prop of props)if(!winning.has(prop)||compare(rank,winning.get(prop).rank)>=0)winning.set(prop,{rank,value:prop==='animation-play-state'&&d.prop==='animation'?(d.value.match(/\b(paused|running)\b/)?.[1]||'running'):d.value});
  }
  const raw=Object.fromEntries([...winning].map(([k,v])=>[k,v.value]));
  cache.set(hover,raw);return raw;
 }
 function paints(n,hover){
  const raw=rawStyle(n,hover);
  function variable(key){for(const p of [n,...ancestors(n)]){if(p.props[key])return p.props[key];const value=rawStyle(p,hover)[key];if(value)return value;}return null;}
  function resolve(value){let out=value;for(let i=0;i<6;i++){const next=out.replace(/var\((--[\w-]+)(?:,\s*([^()]*))?\)/g,(_,key,fallback)=>variable(key)||fallback||'unset');if(next===out)break;out=next;}return out;}
  return Object.fromEntries(Object.entries(raw).filter(([k])=>!k.startsWith('--')).map(([k,v])=>[k,resolve(v)]));
 }
 return {nodes,doc,paints};
}
function stateAt(r,t){
 if(r.kind==='unknown')return 'unknown';
 if(r.kind==='no-solid-at-1atm')return t<r.boilingC?'liquid':'gas';
 if(r.kind==='sublimation')return t<r.sublimationC?'solid':'gas';
 if(r.kind==='complex')return t<r.solidBelowC?'solid':'unknown';
 if(r.boilingC!==null&&t>=r.boilingC)return 'gas';
 if(r.meltingC!==null&&t<r.meltingC)return 'solid';
 return r.meltingC!==null&&r.boilingC!==null?'liquid':'unknown';
}
const phaseContext={window:{}};vm.runInNewContext(fs.readFileSync('data/phase-data.js','utf8'),phaseContext);
const records=phaseContext.window.ELEMENT_PHASE_DATA.elements;
let pageChecks=0,componentChecks=0;
const source=fs.readFileSync('temperature.js','utf8');
const pilotSource=fs.readFileSync('data/phase-models.js','utf8');
for(const page of pages){
 const {nodes,doc,paints}=hydrate(page),select=s=>doc.querySelectorAll(s);
 assert.equal(doc.body.dataset.elementNumber,String(page.number),page.file);
 assert.equal(select('[data-pressure-input]').length,0,page.file);
 for(const sel of ['[data-temperature-input]','[data-temperature-number]','[data-pressure-number]','[data-temperature-reset]','[data-phase-indicator]'])assert.equal(select(sel).length,1,`${page.file} ${sel}`);
 const scripts=nodes.filter(n=>n.tag==='script'&&n.attrs.src).map(n=>n.attrs.src);
 assert(scripts.indexOf('data/phase-data.js')>=0&&scripts.indexOf('data/phase-data.js')<scripts.indexOf('temperature.js'),page.file);
 const shared=new Map([['periodic-table:temperature-c:v1','200']]),window={addEventListener(){}};
 const context=vm.createContext({window,document:doc,localStorage:{getItem:k=>shared.get(k)??null,setItem:(k,v)=>shared.set(k,v)},CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail;}}});
 vm.runInContext(fs.readFileSync('data/phase-data.js','utf8'),context);vm.runInContext(pilotSource,context);vm.runInContext(source,context);doc.listeners.DOMContentLoaded();
 const api=window.ChemistryTemperature;
 assert.equal(api.getTemperature(),200,page.file);
 const record=records[page.number];
 const modeledNormalTransitions = {
  7: {meltingC: 63.171 - 273.15, boilingC: 77.355 - 273.15},
  9: {meltingC: 53.491 - 273.15, boilingC: 84.950 - 273.15},
  10: {meltingC: 24.563 - 273.15, boilingC: 27.10 - 273.15}
 };
 const referenceRecord = {...record, ...modeledNormalTransitions[page.number]};
 const stateAtReference = t => t > ([1, 8].includes(page.number) ? 726.85 : 6000)
  ? 'unknown' : stateAt(referenceRecord,t);
 // Exhaustively verify every selectable degree against a separate reference resolver.
 for(let t=-273;t<=6000;t++)assert.equal(api.determinePhysicalState(page.number,t),stateAtReference(t),`${page.file} ${t}`);
 const temps=new Set([-273,-260,-255,-20,25,200,1400,6000]);
 for(const key of ['meltingC','boilingC','sublimationC','solidBelowC'])if(Number.isFinite(record[key]))for(const t of [Math.floor(record[key])-1,Math.floor(record[key]),Math.ceil(record[key]),Math.ceil(record[key])+1])if(t>=-273&&t<=6000)temps.add(t);
 const badges=select('.isotope-badge'),classifiedCards=select('.element-isotope-card[data-stability="radioactive"], .element-isotope-card[data-stability="particle-unstable"], .bromine-isotope-card.radioactive, .bromine-isotope-card.unknown, .hydrogen-isotope-card:has(.isotope-badge.radioactive), .lithium-isotope-card:has(.isotope-badge.radioactive)');
 const art=select('body, .element-atmosphere, .metal-structure, .mineral-scene, .phase-illustration, .occurrence-source, .br2-molecule, .br2-atom, .hydrogen-nebula, .gas-illustration, .gas-container, .gas-particle, .space-illustration, .space-scene, .space-star, .nucleus-neutron, .listing-neutron, .atom-neutron');
 const protectedNodes=[...new Set([...badges,...classifiedCards,...art])];
 // Check every badge/classified card; sample one per artwork class (same rules).
 const protectedSamples=protectedNodes.filter((n,i)=>badges.includes(n)||classifiedCards.includes(n)||protectedNodes.findIndex(c=>c.attrs.class===n.attrs.class)===i);
 const baseline=new Map(protectedSamples.map(n=>[n,[paints(n),paints(n,n)]]));
 const components=['.element-labels li:not([data-stability], [data-phase-indicator])','.element-tile','[data-phase-indicator]','.element-header','.atom-panel','.properties-panel','.isotopes-panel','.detail-panel','.property-card','.appearance-item','.occurrence-details > div','.atom-counts li','.quick-facts-list li','.use-card','.use-icon','.navigation-button','.editor-button','.learn-more-action'];
 const unclassified=select('.element-isotope-card, .hydrogen-isotope-card, .lithium-isotope-card, .bromine-isotope-card').filter(n=>!classifiedCards.includes(n));
 const samples=[...new Set([...components.flatMap(s=>select(s)),...unclassified])];
 if(page.listing&&doc.body.dataset.isotopeListing==='shared'){
  const model=select('[data-isotope-model]')[0];
  for(const cls of ['listing-proton','listing-neutron','listing-orbit','listing-electron']){const particle={tag:'circle',attrs:{class:cls},parent:model,children:[],props:{},textContent:''};model.children.push(particle);nodes.push(particle);}
 }
 const proton=select('.listing-proton, .atom-panel .nucleus-proton, .mini-atom .atom-proton, .mini-atom .lithium-atom .nucleus-proton, .bromine-isotope-card:not(.radioactive, .unknown) .nucleus-proton')[0];
 for(const t of temps){
  const input=select('[data-temperature-input]')[0];input.value=String(t);input.listeners.input[0]();
  const state=stateAtReference(t);
  const color={solid:'#305080',liquid:'#236440',gas:'#943535',unknown:'#505050'}[state];
  assert.equal(doc.body.dataset.physicalState,state,`${page.file} ${t}`);
  assert.equal(shared.get(api.STORAGE_KEY),String(t));
  assert.equal(select('[data-phase-indicator]')[0].dataset.state,state);
  assert.equal(input.value,String(t));
  for(const text of select('.element-tile .tile-number, .element-tile .tile-mass'))assert.equal(paints(text).color,'#fff',`${page.file} small tile text must not inherit a low-contrast phase accent`);
  for(const n of samples){const p=paints(n);if(n.classList.contains('element-tile')||n.attrs['data-phase-indicator']!==undefined)assert.equal(p['background-color'],color,`${page.file} ${n.attrs.class} ${t}: ${p['background-color']}`);else assert(p['background-color']?.includes(color),`${page.file} ${n.attrs.class} is missing ${color}`);if(n.attrs['data-phase-indicator']===undefined)assert(paints(n,n)['background-color']?.includes(color),`${page.file} ${n.attrs.class} hover is missing ${color}`);componentChecks++;}
  if(proton)assert.equal(paints(proton).fill,color,`${page.file} atom ${t}`);
  for(const n of protectedSamples){assert.deepEqual(paints(n),baseline.get(n)[0],`${page.file} changed scientific/artwork paint ${n.attrs.class}`);assert.deepEqual(paints(n,n),baseline.get(n)[1],`${page.file} changed classified hover ${n.attrs.class}`);}
 }
 // Reset stays in sync and does not accumulate duplicate handlers.
 api.synchronizeTemperatureControls();assert.equal(select('[data-temperature-input]')[0].listeners.input.length,1);
 select('[data-temperature-reset]')[0].listeners.click[0]();assert.equal(api.getTemperature(),25);
 pageChecks++;
}
assert.equal(pageChecks,236);
console.log(`PASS: ${pageChecks} real pages (118 elements + 118 listings); 1,480,664 per-degree phase comparisons; ${componentChecks} component cascade checks, stored-load/input/reset wiring, protected badges/cards/artwork and hover paints.`);

// The isotope detail dashboard renders stability into a label beside phase.
for(const stability of ['stable','radioactive','particle-unstable','unknown']){
 // Fresh DOM/cascade cache for each classification, just as each detail URL loads.
 const {doc,paints}=hydrate({nodes:detail});doc.body.dataset.elementNumber='3';doc.body.dataset.physicalState='solid';
 const badge=doc.getElementById('isotope-stability-label');badge.dataset.stability=stability;
 doc.body.props['--selected-phase-color']='#305080';doc.body.props['--selected-phase-accent']='#7fb6ff';
 const baseline=paints(badge);
 for(const color of ['#236440','#943535','#505050']){doc.body.props['--selected-phase-color']=color;assert.deepEqual(paints(badge),baseline,stability);}
 assert(!JSON.stringify(baseline).includes('unset'),stability);
}
console.log('PASS: isotope detail nuclear-stability labels stay independent in all four physical-state palettes.');

// Every dedicated isotope URL uses this same template. Its navigation must
// receive the exact same normal/hover paints as Nickel, including expansion.
const nickelMarkup=pages.find(p=>p.file==='nickel.html');
const navigationSelectors=['.dashboard-topbar','.dashboard-sidebar','.sidebar-inner','.nav-control','.dashboard-search input','.sidebar-link','.lab-logo','.editor-button'];
let navigationChecks=0;
for(const width of [1440,480])for(const number of Object.keys(records))for(const expanded of [false,true]){
 const nickel=hydrate(nickelMarkup,width),isotope=hydrate({nodes:detail},width);
 for(const page of [nickel,isotope]){
  page.doc.body.dataset.elementNumber=number;
  page.doc.body.dataset.physicalState='solid';
  page.doc.getElementById('dashboard-shell').classList.toggle('sidebar-expanded',expanded);
 }
 for(const [state,color,accent] of [['solid','#305080','#7fb6ff'],['liquid','#236440','#7bd7a0'],['gas','#943535','#ef9292'],['unknown','#505050','#a5a5a5']]){
  for(const page of [nickel,isotope]){
   page.doc.body.dataset.physicalState=state;
   page.doc.body.props['--selected-phase-color']=color;
   page.doc.body.props['--selected-phase-accent']=accent;
  }
  for(const selector of navigationSelectors){
   const actual=isotope.doc.querySelectorAll(selector),reference=nickel.doc.querySelectorAll(selector);
   assert.equal(actual.length,reference.length,`${number} ${selector} structure`);
   for(let i=0;i<actual.length;i++){
    for(const hover of [false,true])assert.deepEqual(isotope.paints(actual[i],hover?actual[i]:undefined),nickel.paints(reference[i],hover?reference[i]:undefined),`${number} ${state} expanded=${expanded} ${selector} hover=${hover}`);
    if(['.dashboard-topbar','.dashboard-sidebar'].includes(selector)||selector==='.sidebar-inner'&&expanded)assert(isotope.paints(actual[i])['background-color'].includes(color),`${number} ${state} ${selector} phase fill`);
    navigationChecks++;
   }
  }
 }
}
console.log(`PASS: ${navigationChecks} isotope navigation comparisons against Nickel for all 118 parent elements, four palettes, desktop/mobile normal/hover paints and collapsed/expanded sidebars.`);

// The actual table builder creates these simple card/label nodes. Apply the
// real table/atmosphere styles in every interactive state without a renderer.
let tileChecks=0;
for(const state of ['solid','liquid','gas','unknown'])for(const mode of ['normal','hover','focus','selected','selected-hover','selected-focus'])for(const artwork of [null,'hydrogen','lithium']){
 const nodes=table.map(n=>({...n,attrs:{...n.attrs}}));
 const parent=nodes.findIndex(n=>n.attrs.id==='periodic-table'),cardIndex=nodes.length;
 nodes.push({tag:'div',attrs:{class:`element ${state}${mode.startsWith('selected')?' expanded':''}`,...(artwork?{'data-atmosphere':artwork}:{}),...(mode.includes('focus')?{'data-test-focus':'true'}:{})},parent,text:''});
 for(const cls of ['atomic-number','element-name'])nodes.push({tag:'span',attrs:{class:cls},parent:cardIndex,text:'test'});
 const doc=hydrate({nodes}),card=doc.nodes[cardIndex];
 const expected=mode==='selected-hover'?{solid:'#3b6194',liquid:'#2c784e',gas:'#a63e3e',unknown:'#606060'}[state]:{solid:'#305080',liquid:'#236440',gas:'#943535',unknown:'#505050'}[state];
 const hover=mode.includes('hover')?card:undefined;
 assert.equal(doc.paints(card,hover)['background-color'],expected);
 for(const label of card.children){const paints=doc.paints(label,hover);assert.equal(paints.color,'#fff');if(artwork)assert(paints['text-shadow'].includes('#121212'));tileChecks++;}
 if(mode.includes('focus'))assert(doc.paints(card).outline,'keyboard focus outline must remain');
}
console.log(`PASS: ${tileChecks} small table text checks across all four palettes, normal/hover/focus/selected states, and both unchanged hover artworks.`);

let motionChecks=0;
for(const file of ['hydrogen.html','helium.html','lithium.html','bromine.html','nickel.html','uranium.html','oganesson.html'])for(const motion of ['no-preference','reduce'])for(const paused of [false,true]){
 const original=file==='isotope.html'?detail:pages.find(p=>p.file===file).nodes;
 const nodes=original.map(n=>({...n,attrs:{...n.attrs}}));
 const model=nodes.findIndex(n=>'data-isotope-model' in n.attrs);
 if(model>=0)nodes.push({tag:'g',attrs:{class:'listing-electron-track'},parent:model,text:''});
 const detailModel=nodes.findIndex(n=>n.attrs.id==='isotope-atomic-model');
 if(detailModel>=0){const svg=nodes.length;nodes.push({tag:'svg',attrs:{class:'element-atom'},parent:detailModel,text:''});nodes.push({tag:'g',attrs:{class:'model-shell-electrons'},parent:svg,text:''});}
 const doc=hydrate({nodes},1440,motion);doc.doc.body.dataset.animationsPaused=String(paused);
 const targets=doc.doc.querySelectorAll('.model-shell-electrons, .lithium-shell-electrons, .atom-electron-track, .bromine-shell-electrons, .br2-molecule, .element-atmosphere, .listing-electron-track');
 assert(targets.length,file+' must exercise motion targets');
 for(const node of targets)for(const hovered of [undefined,node]){
  const paint=doc.paints(node,hovered);
  if(paused||motion==='reduce')assert.equal(paint['animation-play-state'],'paused',`${file} ${motion} paused=${paused} must win against hover/focus animation rules`);
  motionChecks++;
 }
}
console.log(`PASS: ${motionChecks} actual-stylesheet animation checks on element pages, both motion settings and hover states; shared element pause overrides existing keyframes without replacing them.`);

// Isotopes intentionally ignore the stored continuous-motion pause preference.
// Evaluate actual styles for every listing and the detail template on entry,
// hover/focus, and after those interactions end, with both system preferences.
let isotopeMotionChecks=0;
for(const page of [...pages.filter(p=>p.listing),{file:'isotope.html',nodes:detail}])for(const motion of ['no-preference','reduce'])for(const paused of [false,true])for(const mode of ['idle','hover','focus','leave','blur']){
 const nodes=page.nodes.map(n=>({...n,attrs:{...n.attrs}}));
 const slot=nodes.findIndex(n=>'data-isotope-model' in n.attrs);
 const detailSlot=nodes.findIndex(n=>n.attrs.id==='isotope-atomic-model');
 const bromine=page.file==='bromine-isotopes.html';
 const hasTrack=nodes.some(n=>(n.attrs.class||'').split(/\s+/).some(c=>['atom-electron-track','lithium-shell-electrons','bromine-shell-electrons','listing-electron-track','model-shell-electrons'].includes(c)));
 if((slot>=0||detailSlot>=0)&&!hasTrack){
  const svg=nodes.length;
  nodes.push({tag:'svg',attrs:bromine?{class:'bromine-atom','data-isotope-cleanup':'true'}:{class:detailSlot>=0?'element-atom':''},parent:slot>=0?slot:detailSlot,text:''});
  nodes.push({tag:'g',attrs:{class:detailSlot>=0?'model-shell-electrons':bromine?'bromine-shell-electrons shell-1':'listing-electron-track'},parent:svg,text:''});
 }
 // Virtual pseudo targets let the same source evaluator inspect glow/background
 // play-state declarations. They do not simulate browser-generated pixels.
 let glow=-1;
 if(bromine){
  const card=nodes.find(n=>(n.attrs.class||'').split(/\s+/).includes('radioactive')&&n.tag==='a');
  glow=nodes.length;
  nodes.push({...card,attrs:{...card.attrs,...(mode==='focus'?{'data-test-focus':'true'}:{})},pseudo:'::before'});
 }
 const atmosphere=nodes.find(n=>(n.attrs.class||'').split(/\s+/).includes('element-atmosphere'));
 if(atmosphere)for(const pseudo of ['::before','::after'])nodes.push({...atmosphere,attrs:{...atmosphere.attrs},pseudo});
 const track=nodes.findIndex(n=>(n.attrs.class||'').split(/\s+/).some(c=>['atom-electron-track','lithium-shell-electrons','bromine-shell-electrons','listing-electron-track','model-shell-electrons'].includes(c)));
 assert(track>=0,page.file+' must contain or lazily create a model');
 let interaction=nodes[track].parent;
 while(interaction!==null&&!/(?:^|\s)(?:atom-panel|\S*isotope-card)(?:\s|$)/.test(nodes[interaction].attrs.class||''))interaction=nodes[interaction].parent;
 assert(interaction!==null,page.file+' interaction target');
 if(mode==='focus')nodes[interaction].attrs['data-test-focus']='true';
 const doc=hydrate({nodes},1440,motion);doc.doc.body.dataset.animationsPaused=String(paused);
 const hovered=mode==='hover'?doc.nodes[interaction]:undefined;
 const expected=motion==='no-preference'&&['hover','focus'].includes(mode)?'running':'paused';
 assert.equal(doc.paints(doc.nodes[track],hovered)['animation-play-state'],expected,`${page.file} ${motion} savedPause=${paused} ${mode}`);
 isotopeMotionChecks++;
 if(glow>=0){assert.equal(doc.paints(doc.nodes[glow],mode==='hover'?doc.nodes[glow]:undefined)['animation-play-state'],expected,'Bromine pseudo-element glow '+mode);isotopeMotionChecks++;}
 for(const atmosphere of doc.doc.querySelectorAll('.element-atmosphere'))assert.equal(doc.paints(atmosphere,hovered)['animation-play-state'],'paused',page.file+' background remains static');
 // Shared radioactive glows have the same interaction-only lifecycle.
 const radioactive=doc.doc.querySelectorAll('.element-isotope-card[data-stability="radioactive"]')[0];
 if(radioactive){
  radioactive.attrs['data-model-visible']='true';
  if(mode==='focus')radioactive.attrs['data-test-focus']='true';
  assert.equal(doc.paints(radioactive,mode==='hover'?radioactive:undefined)['animation-play-state'],expected,page.file+' radioactive glow '+mode);
  isotopeMotionChecks++;
 }
}
assert.equal(pages.filter(p=>p.listing).length,118);
console.log(`PASS: ${isotopeMotionChecks} actual-stylesheet isotope interaction checks across all 118 listings and the detail template; idle/hover/focus/leave/blur, both reduced-motion settings and both stored element-pause choices. No continuously running isotope tracks/glows at rest.`);
