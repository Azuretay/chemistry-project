/* Check visual geometry invariants for every isotope, not screenshots. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
class Node {constructor(tag){this.tag=tag;this.attrs={};this.children=[];}setAttribute(k,v){this.attrs[k]=String(v);}append(...nodes){this.children.push(...nodes);}}
const context={window:{},document:{readyState:'loading',addEventListener(){},createElementNS:(_,tag)=>new Node(tag)}};
vm.runInNewContext(fs.readFileSync('element-isotopes.js','utf8'),context);
const source={window:{}};vm.runInNewContext(fs.readFileSync('data/isotopes.js','utf8'),source);
const walk=n=>[n,...n.children.flatMap(walk)];let total=0;
for(const [z,entry]of Object.entries(source.window.ISOTOPE_DATA.elements)){
 const c={window:{}};vm.runInNewContext(fs.readFileSync(`data/isotope-context/${z}.js`,'utf8'),c);
 const shells=c.window.ISOTOPE_ELEMENT_CONTEXT.shells;
 for(const [mass]of entry.isotopes){
  const svg=context.window.IsotopeListingModels.createModel(Number(z),mass,shells),nodes=walk(svg);
  const nucleus=nodes.find(n=>n.attrs.class==='listing-nucleus').children;
  const xs=nucleus.map(n=>Number(n.attrs.cx)),ys=nucleus.map(n=>Number(n.attrs.cy));
  assert(Math.abs(xs.reduce((a,b)=>a+b,0)/mass-160)<1e-8);
  assert(Math.abs(ys.reduce((a,b)=>a+b,0)/mass-160)<1e-8);
  for(const n of nucleus)assert(Math.hypot(Number(n.attrs.cx)-160,Number(n.attrs.cy)-160)+Number(n.attrs.r)<44,'nucleus clears first shell');
  const electrons=nodes.filter(n=>n.attrs.class==='listing-electron');
  for(const n of electrons)assert.equal(Number(n.attrs.r),6,'Lithium-sized electrons on cards');
  for(let i=0;i<electrons.length;i++)for(let j=i+1;j<electrons.length;j++){
   const a=electrons[i],b=electrons[j];
   assert(Math.hypot(Number(a.attrs.cx)-Number(b.attrs.cx),Number(a.attrs.cy)-Number(b.attrs.cy))>13,'electrons do not overlap at rest');
  }
  total++;
 }
}
assert.equal(total,3557);
let staticCount=0;
for(const [name,z,shells] of [['hydrogen',1,[1]],['lithium',3,[2,1]],['bromine',35,[2,8,18,7]]]) {
 // Bromine now supplies these same authored shapes lazily. Keep comparing its
 // geometry with the independent Python authoring renderer, not an empty slot.
 let html;
 if(name==='bromine'){
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'isotope-geometry-reference-'));
  try{
   const output=path.join(scratch,'bromine.html');
   execFileSync('python3',['-B','-c',
    'import sys; from pathlib import Path; sys.path.insert(0,"scripts"); from clean_isotope_models import svg_model; Path(sys.argv[1]).write_text("".join(\'<a class="bromine-isotope-card" href="isotope.html?element=35&amp;mass=%s">%s</a>\'%(m,svg_model(35,m,[2,8,18,7],"bromine")) for m in range(68,99)))',output
   ],{stdio:'ignore'});
   html=fs.readFileSync(output,'utf8');
  }finally{fs.rmSync(scratch,{recursive:true,force:true});}
 }else html=fs.readFileSync(`${name}-isotopes.html`,'utf8');
 const cards=[...html.matchAll(/<a class="(?:hydrogen|lithium|bromine)-isotope-card[^\"]*"[^>]*>.*?<\/a>/gs)];
 for(const match of cards){
  const mass=Number(match[0].match(/&amp;mass=(\d+)/)[1]);
  const compiled=[...match[0].matchAll(/<circle\b([^>]+)>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(a=>[a[1],a[2]]))).filter(a=>['atom-proton','atom-neutron','nucleus-proton','nucleus-neutron'].includes(a.class));
  const svg=context.window.IsotopeListingModels.createModel(z,mass,shells);
  const points=walk(svg).find(n=>n.attrs.class==='listing-nucleus').children;
  assert.equal(compiled.length,mass);
  points.forEach((p,i)=>{assert(Math.abs(Number(p.attrs.cx)-Number(compiled[i].cx))<1e-7);assert(Math.abs(Number(p.attrs.cy)-Number(compiled[i].cy))<1e-7);assert(Math.abs(Number(p.attrs.r)-Number(compiled[i].r))<1e-7);});
  if(mass>1)for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++) {
   const a=points[i].attrs,b=points[j].attrs,stroke=Number(a.style.split(':')[1]);
   assert(Math.hypot(Number(a.cx)-Number(b.cx),Number(a.cy)-Number(b.cy))>2*Number(a.r)+stroke,'nuclear spheres remain individually separated');
  }
  staticCount++;
 }
}
assert.equal(staticCount,48);
console.log('PASS: all 3,557 isotope nuclei centered; shells clear nuclei; Lithium-sized card electrons do not overlap at rest; static and lazy renderers share identical cluster geometry.');
