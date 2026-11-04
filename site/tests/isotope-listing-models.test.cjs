/* Check real SVG rendering and lazy mount/unmount without browser dependencies. */
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
class Node {
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.listeners={};this.dataset={};}
 setAttribute(k,v){this.attrs[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 get firstElementChild(){return this.children[0]||null;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 closest(){return this.card;}
 contains(node){return node===this||this.children.some(n=>n.contains(node));}
}
const document={readyState:'interactive',getElementById:()=>null,createElementNS:(_,tag)=>new Node(tag)};
const context={window:{},document};vm.runInNewContext(fs.readFileSync('element-isotopes.js','utf8'),context);
const create=context.window.IsotopeListingModels.createModel;
const dataContext={window:{}};vm.runInNewContext(fs.readFileSync('data/isotopes.js','utf8'),dataContext);
const elements=JSON.parse(fs.readFileSync('data/elements.json','utf8')).elements;
const walk=n=>[n,...n.children.flatMap(walk)];
let total=0;
for(const [z,e] of Object.entries(elements)) {
 const html=fs.readFileSync(e.isotopeListing,'utf8');
 const model=html.match(/id="isotope-model-data">(.*?)<\/script>/);
 if(!model)continue;
 const {shells}=JSON.parse(model[1]);
 for(const [mass,,observed] of dataContext.window.ISOTOPE_DATA.elements[z].isotopes) {
  if(!observed)continue;
  const svg=create(Number(z),mass,shells);const nodes=walk(svg);
  const count=cls=>nodes.filter(n=>n.attrs.class===cls).length;
  assert.equal(count('listing-proton'),Number(z));assert.equal(count('listing-neutron'),mass-Number(z));assert.equal(count('listing-electron'),Number(z));
  const groups=nodes.filter(n=>n.attrs.class==='listing-electron-track');
  assert.deepEqual(groups.map(n=>n.children.length),shells.filter(Boolean));
  for(const node of nodes.filter(n=>n.tag==='circle')) {
   assert(Number(node.attrs.r)>0);
   assert(Number(node.attrs.cx)-Number(node.attrs.r)>=0&&Number(node.attrs.cx)+Number(node.attrs.r)<=320);
   assert(Number(node.attrs.cy)-Number(node.attrs.r)>=0&&Number(node.attrs.cy)+Number(node.attrs.r)<=320);
  }
  total++;
 }
}
assert.equal(total,3322);
let observeCallback;const observed=[];
const model=new Node('div');model.dataset.mass='9';model.card=new Node('a');
const lazyDocument={readyState:'interactive',createElementNS:document.createElementNS,getElementById:()=>({textContent:JSON.stringify({number:4,shells:[2,2]})}),querySelectorAll:()=>[model]};
const lazy={window:{IntersectionObserver:class {constructor(fn){observeCallback=fn;}observe(node){observed.push(node);}}},document:lazyDocument};
vm.runInNewContext(fs.readFileSync('element-isotopes.js','utf8'),lazy);
assert.equal(observed.length,1);assert.equal(model.children.length,0);
observeCallback([{target:model,isIntersecting:true}]);assert.equal(model.children.length,1);
observeCallback([{target:model,isIntersecting:false}]);assert.equal(model.children.length,0);
model.card.listeners.focus();assert.equal(model.children.length,1);
assert.throws(()=>create(4,3,[2,2]),/Invalid isotope/);
console.log(`PASS: ${total} miniature atoms have exact proton/neutron/electron counts, sourced shell populations and safe bounds; lazy mounting, cleanup and keyboard focus work.`);
