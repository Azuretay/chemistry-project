/* Real dashboard modules, minimal DOM, and full scientific/model coverage. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node {
 constructor(tag='div'){this.tagName=tag;this.attrs={};this.dataset={};this.children=[];this.listeners={};this._text='';this.props={};this.style={setProperty:(k,v)=>this.props[k]=v};this.hidden=false;this.value='';const c=new Set();this.classList={contains:x=>c.has(x),toggle:(x,on)=>{on=on===undefined?!c.has(x):on;on?c.add(x):c.delete(x);return on;}};}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v);if(k==='id')this.id=String(v);}
 getAttribute(k){return this.attrs[k];}hasAttribute(k){return Object.hasOwn(this.attrs,k);}
 append(...nodes){for(const n of nodes){if(n.parent)n.parent.children=n.parent.children.filter(c=>c!==n);n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children.forEach(n=>n.parent=null);this.children=[];this._text='';this.append(...nodes);}
 set textContent(v){this.replaceChildren();this._text=String(v);}get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
 get childNodes(){return this.children;}get firstElementChild(){return this.children[0]||null;}
 querySelectorAll(s){const matches=n=>s.startsWith('.')?(n.className||'').split(' ').includes(s.slice(1)):n.tagName===s;return this.children.flatMap(n=>[...(matches(n)?[n]:[]),...n.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 addEventListener(k,fn){(this.listeners[k] ||= []).push(fn);}emit(k,extra={}){for(const fn of this.listeners[k]||[])fn({target:this,preventDefault(){},...extra});}
 after(n){this.editButton=n;}focus(){this.focused=true;}scrollIntoView(){this.scrolled=true;}showModal(){this.open=true;}close(){this.open=false;this.emit('close');}
}
const walk=n=>[n,...n.children.flatMap(walk)];
const dataContext={window:{}};vm.runInNewContext(fs.readFileSync('data/isotopes.js','utf8'),dataContext);const isotopes=dataContext.window.ISOTOPE_DATA;
const basicDocument={readyState:'loading',addEventListener(){},createElementNS:(_,tag)=>new Node(tag),createElement:tag=>new Node(tag)};
const basic={window:{},document:basicDocument};vm.runInNewContext(fs.readFileSync('element-isotopes.js','utf8'),basic);vm.runInNewContext(fs.readFileSync('isotope-dashboard.js','utf8'),basic);
const contexts={};let modelCount=0;
for(const [z,entry] of Object.entries(isotopes.elements)){
 const c={window:{}};vm.runInNewContext(fs.readFileSync(`data/isotope-context/${z}.js`,'utf8'),c);const context=contexts[z]=c.window.ISOTOPE_ELEMENT_CONTEXT;
 for(const [mass,state,observed] of entry.isotopes){
  const page={number:Number(z),mass,record:[mass,state,observed],stability:observed?state:'Not experimentally established'};
  const svg=basic.window.IsotopeDashboard.makeModel(Number(z),mass,context.shells);const nodes=walk(svg);
  const count=cls=>nodes.filter(n=>n.className===cls).length;
  assert.equal(count('nucleus-proton'),Number(z));assert.equal(count('nucleus-neutron'),mass-Number(z));assert.equal(count('model-electron'),Number(z));
  const scale=Number(svg.attrs['data-atom-scale']);
  for(const n of nodes.filter(n=>n.className==='model-electron'))assert(Math.abs(Number(n.attrs.r)*scale-6)<1e-8);
  assert.deepEqual(nodes.filter(n=>n.className==='model-shell-electrons').map(n=>n.children.length),Array.from(context.shells).filter(Boolean));
  const props=basic.window.IsotopeDashboard.properties(page,context);assert.equal(props.length,8);assert.equal(props[2][2],mass-Number(z));assert.equal(props[3][2],Number(z));
  if(!observed){assert.match(props[6][2],/Not experimentally established/);assert(basic.window.IsotopeDashboard.useCards(context,mass,false).every(c=>!c.isotopeSpecific));}
  modelCount++;
 }
}
assert.equal(modelCount,3557);
assert.match(basic.window.IsotopeDashboard.halfLifeLabel(contexts[1].isotopes[3]),/12.32 years/);
assert(basic.window.IsotopeDashboard.useCards(contexts[27],60,true).some(c=>c.isotopeSpecific&&c.key==='radiation-sources'));
assert(!basic.window.IsotopeDashboard.useCards(contexts[43],99,true).some(c=>c.key==='medical-imaging'),'Tc-99m must not be assigned to ground-state Tc-99');
function environment(z,mass,storage=new Map()){
 const html=fs.readFileSync('isotope.html','utf8');const ids={};const created=[];
 for(const match of html.matchAll(/id="([^"]+)"/g)){const n=new Node();n.id=match[1];ids[n.id]=n;}
 const body=new Node('body'),head=new Node('head');const listeners={};const window={location:{search:`?element=${z}&mass=${mass}`},listeners:{},addEventListener(k,fn){this.listeners[k]=fn;},matchMedia:()=>({matches:false})};
 const toggles=[new Node('button'),new Node('button')];toggles.forEach(t=>t.setAttribute('aria-expanded','false'));
 const links=[...html.matchAll(/class="sidebar-link" href="(#[^"]+)" aria-label="([^"]+)"/g)].map(m=>{const n=new Node('a');n.hash=m[1];n.setAttribute('aria-label',m[2]);return n;});
 const input=ids['temperature-slider'],output=new Node('output'),reset=new Node('button'),badge=new Node('li');
 const document={body,head,readyState:'loading',getElementById:id=>ids[id]||null,createElement:tag=>{const n=new Node(tag);created.push(n);return n;},createElementNS:(_,tag)=>new Node(tag),createTextNode:text=>{const n=new Node('#text');n.textContent=text;return n;},addEventListener(k,fn){(listeners[k] ||= []).push(fn);},dispatchEvent(){},querySelectorAll(s){
  if(s.startsWith('#periodic-table'))return [];
  if(s==='[data-phase-indicator]')return [badge];
  if(s==='[data-temperature-input]')return [input];
  if(s==='[data-temperature-output], [data-temperature-display]')return [output];
  if(s==='[data-temperature-reset]')return [reset];
  if(s==='[data-plasma-preview]')return [];
  if(s==='[data-edit-id]')return created.filter(n=>n.dataset.editId);
  if(s==='[data-sidebar-toggle]')return toggles;
  if(s==='.sidebar-link[href^="#"]')return links;
  if (/^\[data-(?:temperature-number|pressure-[a-z]+)\]$/.test(s))return [];
  throw Error(s);
 }};
 const loaded=[];let enhanced=false;
 window.LearnMore={enhance(root){assert.equal(root.id,'isotope-content');enhanced=true;}};
 const context=vm.createContext({window,document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},URLSearchParams,CustomEvent:class{},console});
 const append=head.append.bind(head);head.append=script=>{append(script);loaded.push(script.src);vm.runInContext(fs.readFileSync(script.src,'utf8'),context);script.onload?.();};
 for(const script of ['data/isotopes.js','isotope-page.js','data/phase-data.js','data/phase-models.js','temperature.js','element-isotopes.js','isotope-dashboard.js'])vm.runInContext(fs.readFileSync(script,'utf8'),context);
 for(const fn of listeners.DOMContentLoaded||[])fn();
 return {window,body,ids,input,reset,badge,toggles,storage,loaded,created,get enhanced(){return enhanced;}};
}
const storage=new Map([['periodic-table:temperature-c:v1','200']]);
for(const [z,m] of [[1,1],[1,3],[3,7],[15,31],[27,60],[35,79],[43,99],[92,238],[118,294]]){
 const e=environment(z,m,storage);
 assert.equal(e.ids['isotope-content'].hidden,false,`${z}/${m} rendered`);assert.equal(e.ids['isotope-context-status'].hidden,true);
 assert.equal(e.body.dataset.elementNumber,String(z));assert.equal(e.input.value,'200');assert(e.enhanced);
 assert.deepEqual(e.loaded,[`data/isotope-context/${z}.js`,'element-page.js']);
 assert.equal(e.ids['isotope-listing-link'].href,contexts[z].listing);assert.equal(e.ids['isotope-details'].children.length,8);
 assert.equal(e.body.dataset.editorPrefix,`isotope-${z}-${m}-page:editor:v1:`);
 assert(e.created.filter(n=>n.dataset.learnMore).every(n=>n.dataset.learnMore.startsWith(`isotope-${z}-${m}-`)));
 e.input.value='25';e.input.emit('input');assert.equal(e.window.ChemistryTemperature.getTemperature(),25);
 e.input.value='200';e.input.emit('input');
 e.toggles[0].emit('click');assert.equal(e.toggles[1].getAttribute('aria-expanded'),'true');
}
const editStorage=new Map();const protium=environment(1,1,editStorage);
const target=protium.created.find(n=>n.dataset.editId==='appearance-color');
target.editButton.emit('click');assert.equal(protium.ids['text-editor'].open,true);
protium.ids['editor-value'].value='Local isotope note';protium.ids['text-editor-form'].emit('submit');
assert.equal(editStorage.get('isotope-1-1-page:editor:v1:appearance-color'),'Local isotope note');
const tritium=environment(1,3,editStorage);
assert.equal(tritium.created.find(n=>n.dataset.editId==='appearance-color').textContent,'Colorless');
assert(!editStorage.has('element-1-page:editor:v1:appearance-color'));
const estimate=Object.entries(isotopes.elements).flatMap(([z,e])=>e.isotopes.filter(r=>!r[2]).map(r=>[Number(z),r[0]]))[0];
const predicted=environment(...estimate);assert.match(predicted.ids['isotope-status'].textContent,/Estimated \/ unobserved/);
const invalid=environment(119,999);assert.match(invalid.ids['isotope-context-status'].textContent,/Choose a valid isotope/);assert.equal(invalid.loaded.length,0);
console.log('PASS: all 3,557 isotope models/properties; half-life labels; predicted-record handling; isotope-use filtering; per-element context loading; full dashboard rendering; listing/back links, temperature persistence, sidebar and isolated editor prefix.');
