const assert=require('node:assert/strict'),fs=require('node:fs');
const {createPage,walk,elements}=require('./helpers/preferences.cjs');
const preferenceKey='periodic-table:animations:v1';
let elementsChecked=0,listingsChecked=0;
for(const element of Object.values(elements))for(const [file,isotope]of [[element.page,false],[element.isotopeListing,true]]){
 const html=fs.readFileSync(file,'utf8'),attributes=isotope?{'data-isotope-listing':html.includes('data-isotope-listing="authored"')?'authored':'shared'}:{};
 const page=createPage({number:element.number,bodyAttributes:attributes,storage:new Map([[preferenceKey,'paused']])});
 const toggles=walk(page.body).filter(n=>n.hasAttribute('data-animation-toggle')||n.className==='animation-toggle');
 assert.equal(toggles.length,isotope?0:1,file);
 assert.equal(page.window.ChemistryAnimations.isPaused(),true,file+' must retain the preference for element pages');
 assert.equal(page.storage.get(preferenceKey),'paused');
 if(isotope){
  assert.equal(walk(page.body).filter(n=>n.id==='animation-status').length,0,file);
  listingsChecked++;
 }else{
  toggles[0].emit('click');assert.equal(page.window.ChemistryAnimations.isPaused(),false,file);
  elementsChecked++;
 }
}
const detailHtml=fs.readFileSync('isotope.html','utf8');
assert.match(detailHtml,/<figure class="atom-panel" tabindex="0" aria-labelledby="atom-title" aria-describedby="atom-caption">/);
// Preserve the explicit element-page choice through listing/detail routes even
// though neither page offers a toggle or applies that choice to hover animation.
for(const mode of ['normal','blocked','isolated'])for(const reduced of [false,true]){
 const storage=new Map(),base=mode==='isolated'?'file:///chemistry/site/':'https://chemistry.test/site/';
 const source=createPage({number:35,url:base+'bromine.html',storage,blocked:mode==='blocked',reduced});
 source.window.ChemistryAnimations.setPaused(true);source.window.ChemistryTemperature.setTemperature(100);
 let address=source.clickLink('bromine-isotopes.html');
 for(const [file,attributes]of [['bromine-isotopes.html',{'data-isotope-listing':'authored'}],['isotope.html?element=35&mass=79#atom-title',{'data-isotope-dashboard':''}]]){
  const page=createPage({number:35,url:address,storage:mode==='isolated'?new Map():storage,blocked:mode==='blocked',reduced,bodyAttributes:attributes});
  assert.equal(walk(page.body).filter(n=>n.className==='animation-toggle').length,0,file);
  assert.equal(page.window.ChemistryTemperature.getTemperature(),100);
  assert.equal(page.window.ChemistryAnimations.isPaused(),true);
  address=page.clickLink(file.startsWith('bromine-isotopes')?'isotope.html?element=35&mass=79#atom-title':'bromine.html');
 }
 const returned=createPage({number:35,url:address,storage:mode==='isolated'?new Map():storage,blocked:mode==='blocked',reduced});
 assert.equal(returned.window.ChemistryAnimations.isPaused(),true);
 assert.equal(returned.controls.children.filter(n=>n.className==='animation-toggle').length,1);
 assert.equal(returned.window.ChemistryTemperature.getTemperature(),100);
}
const stylesheet=fs.readFileSync('atomic-model.css','utf8');
assert.match(stylesheet,/body\[data-isotope-dashboard\] \.atom-panel:focus-visible \{ outline:/);
console.log(`PASS: ${elementsChecked} element pause controls remain functional; ${listingsChecked} listing controls and the detail control are absent; detail model keyboard focus and normal/blocked/isolated preference round trips remain intact.`);
