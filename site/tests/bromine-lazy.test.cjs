const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {loadRenderer,slots,walk}=require('./helpers/isotope-models.cjs');
const html=fs.readFileSync('bromine-isotopes.html','utf8');
const data=JSON.parse(html.match(/id="isotope-model-data">(.*?)<\/script>/s)[1]);
const isotopeData=JSON.parse(fs.readFileSync('data/isotopes.js','utf8').split('=',2)[1].trim().replace(/;$/,''));
const expected=isotopeData.elements['35'].isotopes.filter(r=>r[2]);
const masses=[...html.matchAll(/data-isotope-model data-mass="(\d+)"/g)].map(m=>Number(m[1]));
assert.deepEqual(masses,expected.map(r=>r[0]));assert.equal(masses.length,31);
assert.deepEqual(data,{number:35,shells:[2,8,18,7],theme:'bromine'});
assert(!html.includes('<svg'));assert(!html.includes('<circle'));assert(html.includes('src="element-isotopes.js" defer'));
const models=slots(masses),renderer=loadRenderer({data,models});
assert.equal(renderer.observed.length,31);assert.equal(renderer.observerOptions.rootMargin,'200px');
assert(models.every(n=>n.children.length===0));
// The independent original Python authoring renderer is the geometry/style
// reference. Compare every particle, shell, class, stroke and duration.
let reference;
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'bromine-model-reference-'));
try{
 const output=path.join(scratch,'models.json');
 execFileSync('python3',['-B','-c',
  'import sys,json,xml.etree.ElementTree as ET; from pathlib import Path; sys.path.insert(0,"scripts"); from clean_isotope_models import svg_model; Path(sys.argv[2]).write_text(json.dumps([[{"tag":n.tag,"attrs":n.attrib} for n in ET.fromstring(svg_model(35,m,[2,8,18,7],"bromine")).iter()] for m in json.loads(sys.argv[1])]))',JSON.stringify(masses),output
 ],{stdio:'ignore'});
 reference=JSON.parse(fs.readFileSync(output,'utf8'));
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
for(let i=0;i<models.length;i++){
 const model=models[i];renderer.intersect([{target:model,isIntersecting:true}]);
 const svg=model.firstElementChild,nodes=walk(svg),mass=masses[i];
 const byClass=cls=>nodes.filter(n=>(n.attrs.class||'').split(' ').includes(cls));
 assert.equal(byClass('nucleus-proton').length,35);assert.equal(byClass('nucleus-neutron').length,mass-35);assert.equal(byClass('bromine-electron').length,35);
 assert.deepEqual(byClass('bromine-shell-electrons').map(n=>n.children.length),[2,8,18,7]);
 assert.equal(nodes.length,reference[i].length);
 for(let j=0;j<nodes.length;j++){
  const actual=nodes[j],original=reference[i][j];assert.equal(actual.tag,original.tag);
  for(const key of ['class','data-shell','data-isotope-cleanup','viewBox'])assert.equal(actual.attrs[key],original.attrs[key]);
  for(const key of ['cx','cy','r'])if(key in original.attrs)assert(Math.abs(Number(actual.attrs[key])-Number(original.attrs[key]))<1e-7,`${mass} ${j} ${key}`);
  if(original.attrs.style){
   if(original.attrs.style.startsWith('stroke-width:'))assert(Math.abs(Number(actual.attrs.style.split(':')[1])-Number(original.attrs.style.split(':')[1]))<1e-7);
   else assert.equal(actual.attrs.style,original.attrs.style);
  }
 }
 const first=svg;renderer.intersect([{target:model,isIntersecting:true}]);assert.equal(model.firstElementChild,first,'repeated visibility must not duplicate models');
 renderer.intersect([{target:model,isIntersecting:false}]);assert.equal(model.children.length,0);assert.equal(model.closest('a').dataset.modelVisible,'false');
}
// Scroll a bounded six-card window through the real lifecycle, retaining all
// textual cards while releasing particle trees outside the observer margin.
let maximumModelNodes=0;
for(let start=0;start<masses.length;start++){
 renderer.intersect(models.map((target,i)=>({target,isIntersecting:i>=start&&i<start+6})));
 assert(models.filter(n=>n.firstElementChild).length<=6);
 maximumModelNodes=Math.max(maximumModelNodes,models.reduce((sum,n)=>sum+(n.firstElementChild?walk(n.firstElementChild).length:0),0));
}
renderer.intersect(models.map(target=>({target,isIntersecting:false})));assert(models.every(n=>!n.firstElementChild));
const model=models[0],card=model.closest('a');renderer.document.activeElement=card;card.emit('focus');assert(model.firstElementChild);
renderer.intersect([{target:model,isIntersecting:false}]);assert(model.firstElementChild,'keep a focused model until focus ends');
renderer.document.activeElement=null;card.emit('blur');assert.equal(model.firstElementChild,null);
const eagerModels=slots(masses),fallback=loadRenderer({data,models:eagerModels,observer:false});
assert(eagerModels.every(n=>n.firstElementChild),'without IntersectionObserver, preserve complete diagrams');
eagerModels[0].closest('a').emit('blur');assert(eagerModels[0].firstElementChild,'fallback must not erase models on blur');
const fullModelNodes=eagerModels.reduce((sum,n)=>sum+walk(n.firstElementChild).length,0);
assert.equal(fullModelNodes,3968);
console.log(`PASS: all 31 Bromine models preserve every original particle/shell geometry and theme; lazy mount/release/remount, focused-card retention and no-observer fallback pass. Zero initial particle trees; six-card simulated window holds at most ${maximumModelNodes} model nodes versus ${fullModelNodes} with all models mounted (VM counts, not a browser measurement).`);
