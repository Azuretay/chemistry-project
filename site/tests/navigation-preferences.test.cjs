const assert=require('node:assert/strict');
const {createPage,elements,Node}=require('./helpers/preferences.cjs');
const key='periodic-table:temperature-c:v1';
// The real explorer must route both mouse and native-button keyboard activation
// through the one shared temperature helper for every element.
for(const mode of ['normal','blocked','isolated'])for(const key of [null,'Enter',' ']){
 const p=createPage({table:true,number:0,blocked:mode==='blocked',url:mode==='isolated'?'file:///chemistry/site/chem%20table.html':'https://chemistry.test/site/chem%20table.html'});
 p.window.ChemistryTemperature.setTemperature(200);p.window.ChemistryAnimations.setPaused(true);
 p.load('data/isotopes.js');p.load('data/isotope-routes.js');p.load('isotope-explorer.js');
 p.window.installIsotopeExplorer(Object.values(elements).map(e=>({number:e.number,name:e.name,state:'solid'})));
 for(const card of p.cards){
  p.window.destination=undefined;
  const activate=()=>p.table.emit(key?'keydown':'click',key?{target:card,key}:{target:card});
  activate();assert.equal(p.window.destination,undefined);activate();
  const url=new URL(p.window.destination),number=Number(card.dataset.atomicNumber);
  assert.equal(url.pathname,`${mode==='isolated'?'/chemistry':''}/site/${elements[number].page}`);
  if(mode!=='normal'){
   assert.equal(url.searchParams.get('temperature'),'200');assert.equal(url.searchParams.get('animations'),'paused');
  }
 }
}
for(const mode of ['normal','blocked','isolated']){
 const shared=new Map(),source=createPage({storage:shared,blocked:mode==='blocked',url:mode==='isolated'?'file:///chemistry/site/lithium.html':'https://chemistry.test/site/lithium.html',number:3});
 source.window.ChemistryTemperature.setTemperature(200);source.window.ChemistryAnimations.setPaused(true);
 const href=source.clickLink('isotope.html?element=3&mass=7&return=token#atom-title');
 const url=new URL(href);assert.equal(url.searchParams.get('element'),'3');assert.equal(url.searchParams.get('mass'),'7');assert.equal(url.searchParams.get('return'),'token');assert.equal(url.hash,'#atom-title');
 const target=createPage({storage:mode==='isolated'?new Map():shared,blocked:mode==='blocked',url:href,number:3});
 assert.equal(target.window.ChemistryTemperature.getTemperature(),200);assert.equal(target.body.dataset.physicalState,'liquid');assert.equal(target.window.ChemistryAnimations.isPaused(),true);
 // Preserve unrelated history state, then restore each fallback history entry.
 const first=target.entry();target.window.ChemistryTemperature.setTemperature(1400);target.window.ChemistryAnimations.setPaused(false);const second=target.entry();
 assert.equal(target.history.state.otherFeature,'preserved');
 if(mode!=='normal'){
  source.emitWindow('pageshow',{persisted:true});assert.equal(source.window.ChemistryTemperature.getTemperature(),200);assert.equal(source.window.ChemistryAnimations.isPaused(),true);
  target.emitWindow('pageshow',{persisted:true});assert.equal(target.window.ChemistryTemperature.getTemperature(),1400);assert.equal(target.window.ChemistryAnimations.isPaused(),false);
  target.restoreEntry(first.url,first.state);assert.equal(target.window.ChemistryTemperature.getTemperature(),200);assert.equal(target.window.ChemistryAnimations.isPaused(),true);
  target.restoreEntry(second.url,second.state);assert.equal(target.window.ChemistryTemperature.getTemperature(),1400);assert.equal(target.window.ChemistryAnimations.isPaused(),false);
  // Reload from the URL works even with a new isolated storage area.
  const reloaded=createPage({url:second.url,blocked:mode==='blocked',number:3});assert.equal(reloaded.window.ChemistryTemperature.getTemperature(),1400);assert.equal(reloaded.window.ChemistryAnimations.isPaused(),false);
 }else{
  source.emitWindow('pageshow',{persisted:true});assert.equal(source.window.ChemistryTemperature.getTemperature(),1400);assert.equal(source.window.ChemistryAnimations.isPaused(),false);
 }
 const before=target.entry();
 assert.equal(target.clickLink('#properties-title'),new URL('#properties-title',before.url).href);
 assert.equal(target.clickLink('https://external.test/reference.html'),'https://external.test/reference.html');
 assert.equal(target.clickLink('isotope.html?mass=7',{download:''}),new URL('isotope.html?mass=7',before.url).href);
 if(mode==='isolated')assert.equal(target.clickLink('file:///outside/notes.html'),'file:///outside/notes.html');
}
const noHistory=createPage({blocked:true,historyBlocked:true,url:'file:///chemistry/site/helium.html?temperature=-273',number:2});
noHistory.window.ChemistryTemperature.setTemperature(-269);noHistory.window.ChemistryAnimations.setPaused(true);
noHistory.emitWindow('pageshow',{persisted:true});assert.equal(noHistory.window.ChemistryTemperature.getTemperature(),-269);assert.equal(noHistory.window.ChemistryAnimations.isPaused(),true);
assert.equal(noHistory.body.dataset.physicalState,'liquid');
for(const t of [-273,-269,25])assert.equal(noHistory.window.ChemistryTemperature.determinePhysicalState(2,t),t< -268.928?'liquid':'gas');
// Actual Learn More enhancement receives capture-phase preference decoration
// before it adds its own return token and uses location.assign().
for(const mode of ['normal','blocked','isolated']){
 const p=createPage({blocked:mode==='blocked',url:mode==='isolated'?'file:///chemistry/site/lithium.html':'https://chemistry.test/site/lithium.html',number:3});
 p.window.ChemistryTemperature.setTemperature(200);p.window.ChemistryAnimations.setPaused(true);
 const entry=new Node('div',{'data-learn-more':'element-3-uses'});entry.dataset={learnMore:'element-3-uses',learnMoreTitle:'Common Uses'};p.body.append(entry);p.load('learn-more.js');
 const link=entry.children.find(n=>n.className==='learn-more-action'),event={target:link,button:0,preventDefault(){this.defaultPrevented=true;}};
 for(const fn of p.docListeners.click||[])fn(event);for(const fn of link.listeners.click||[])fn(event);
 const destination=new URL(p.window.destination);assert.equal(destination.searchParams.get('topic'),'element-3-uses');assert(destination.searchParams.get('return'));assert.equal(destination.searchParams.get('back'),'history');
 assert.equal(p.history.state.otherFeature,'preserved');assert.equal(p.history.state.__learnMoreReturn.source,p.window.location.href);
 if(mode!=='normal'){
  assert.equal(destination.searchParams.get('temperature'),'200');assert.equal(destination.searchParams.get('animations'),'paused');
  assert.equal(p.history.state.__chemistryTemperature,200);assert.equal(p.history.state.__chemistryAnimationsPaused,true);
 }
}
console.log('PASS: real explorer mouse/keyboard routing for all 118 elements; normal/isolated/blocked storage; isotope/query/hash preservation; Back/Forward/reload, unavailable History and helium.');
