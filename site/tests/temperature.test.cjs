const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Node {
    constructor() {
        this.dataset = {}; this.attrs = {}; this.listeners = {}; this.value = ''; this.textContent = '';
        this.props = {}; this.style = {setProperty: (k,v) => this.props[k]=v};
        this.classes = new Set();
        this.classList = {contains: c => this.classes.has(c), toggle: (c,on) => on ? this.classes.add(c) : this.classes.delete(c)};
    }
    setAttribute(k,v) {this.attrs[k]=v;}
    addEventListener(type,fn) {(this.listeners[type] ||= []).push(fn);}
    emit(type) {(this.listeners[type] || []).forEach(fn=>fn({target:this}));}
}
function environment(storage = new Map(), number = 35) {
    const root = new Node(); root.dataset = {elementNumber:String(number), elementTheme:'bromine', elementAtmosphere:'distinct-art'};
    root.props.backgroundImage='url(original-art.webp)';
    const input = new Node(), output = new Node(), caption = new Node(), reset = new Node(), indicator = new Node(), popup = new Node();
    const tiles=Array.from({length:118},(_,i)=>{
        const n=new Node();n.dataset.atomicNumber=String(i+1);n.classes.add('element');n.classes.add('solid');
        const name=new Node();name.textContent=`Name ${i+1}`;const symbol=new Node();symbol.textContent=`Symbol ${i+1}`;
        n.querySelector=selector=>selector==='.element-name'?name:symbol;
        n.children=[name,symbol];return n;
    });
    tiles[34].classes.add('expanded');
    const events=[], docListeners={}, winListeners={};
    const document={body:root,readyState:'loading',
        querySelectorAll(selector) {
            if(selector==='#periodic-table .element[data-atomic-number]')return tiles;
            if(selector==='[data-phase-indicator]')return [indicator];
            if(selector==='[data-temperature-input]')return [input];
            if(selector==='[data-temperature-output], [data-temperature-display]')return [output,caption];
            if(selector==='[data-temperature-reset]')return [reset];
            throw Error(selector);
        },
        getElementById:id=>id==='element-isotope-dropdown'?popup:null,
        addEventListener:(type,fn)=>docListeners[type]=fn,
        dispatchEvent:e=>events.push(e)
    };
    let blocked=false, writes=0;
    const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return storage.has(k)?storage.get(k):null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');writes++;storage.set(k,v);}};
    const window={addEventListener:(type,fn)=>winListeners[type]=fn};
    const context=vm.createContext({window,document,localStorage,console,URL,URLSearchParams,CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail;}}});
    vm.runInContext(fs.readFileSync('data/phase-data.js','utf8'),context);
    vm.runInContext(fs.readFileSync('temperature.js','utf8'),context);
    return {api:window.ChemistryTemperature,data:window.ELEMENT_PHASE_DATA,window,document,root,input,output,caption,reset,indicator,popup,tiles,events,docListeners,winListeners,storage,block(v){blocked=v;},get writes(){return writes;}};
}
const fresh=environment();const api=fresh.api;
// Hydrogen/Phosphorus pilot: the same persisted setting drives both page themes.
for (const temperature of [-260,-255,25,100]) {
    const storage=new Map([['periodic-table:temperature-c:v1',String(temperature)]]);
    const hydrogen=environment(storage,1);hydrogen.docListeners.DOMContentLoaded();
    const phosphorus=environment(storage,15);phosphorus.docListeners.DOMContentLoaded();
    assert.equal(phosphorus.api.getTemperature(),hydrogen.api.getTemperature());
    assert.equal(phosphorus.root.dataset.physicalState,temperature<44.15?'solid':'unknown');
    assert.equal(hydrogen.root.dataset.physicalState,temperature<-259.16?'solid':temperature<-252.879?'liquid':'gas');
    phosphorus.api.setTemperature(25);hydrogen.winListeners.pageshow();
    assert.equal(hydrogen.api.getTemperature(),25);
}
console.log('PASS: Hydrogen/Phosphorus pilot shared temperature, correct phase themes and navigation persistence.');

assert.equal(api.getTemperature(),25);assert.equal(api.readTemperature(),25);
const examples=[[35,25,'liquid'],[35,-20,'solid'],[35,100,'gas'],[1,25,'gas'],[3,25,'solid'],[3,200,'liquid']];
for(const [z,t,state] of examples)assert.equal(api.determinePhysicalState(z,t),state);
// Landing-page theme must use the same resolver on initial saved load and live updates.
const themeExamples = [[1,-260,'solid'],[1,-255,'liquid'],[1,25,'gas'],[3,25,'solid'],[3,200,'liquid'],[3,1400,'gas'],[35,-20,'solid'],[35,25,'liquid'],[35,100,'gas'],[100,25,'unknown']];
for (const [z,t,state] of themeExamples) {
    const page = environment(new Map([[api.STORAGE_KEY,String(t)]]),z);
    page.docListeners.DOMContentLoaded();
    assert.equal(page.root.dataset.physicalState,state);
    assert.equal(page.root.props['--selected-phase-color'],api.COLORS[state]);
    assert.equal(page.root.props.backgroundImage,'url(original-art.webp)');
    page.api.setTemperature(25);
    page.api.setTemperature(t);
    assert.equal(page.root.dataset.physicalState,state);
    assert.equal(page.root.props['--selected-phase-color'],api.COLORS[state]);
}
console.log('PASS: saved-load and live interface theme states for Hydrogen −260/−255/25°C, Lithium 25/200/1400°C, Bromine and unknown data.');

for(const record of Object.values(fresh.data.elements)) {
    if(record.kind==='ordinary' && record.meltingC!==null && record.boilingC!==null) {
        assert.equal(api.determinePhysicalState(record,record.meltingC-0.0001),'solid');
        assert.equal(api.determinePhysicalState(record,record.meltingC),'liquid');
        assert.equal(api.determinePhysicalState(record,record.boilingC-0.0001),'liquid');
        assert.equal(api.determinePhysicalState(record,record.boilingC),'gas');
    }
}
assert.equal(api.determinePhysicalState(2,-273),'liquid');
assert.equal(api.determinePhysicalState(2,-268.928),'gas');
assert.equal(api.determinePhysicalState(6,3824),'solid');assert.equal(api.determinePhysicalState(6,3825),'gas');
assert.equal(api.determinePhysicalState(33,615.99),'solid');assert.equal(api.determinePhysicalState(33,616),'gas');
assert.equal(api.determinePhysicalState(53,150),'liquid'); // Iodine has an ordinary liquid interval at 1 atm.
assert.equal(api.determinePhysicalState(15,25),'solid');assert.equal(api.determinePhysicalState(15,44.15),'unknown');
for(const z of [85,87,...Array.from({length:19},(_,i)=>i+100)])for(const t of [-273,25,6000])assert.equal(api.determinePhysicalState(z,t),'unknown');
for(const z of [91,96,97,98,99]) {
    const r=fresh.data.elements[z];assert.equal(api.determinePhysicalState(z,r.meltingC-1),'solid');assert.equal(api.determinePhysicalState(z,r.meltingC),'unknown');
}
assert.equal(api.determinePhysicalState({kind:'ordinary',meltingC:null,boilingC:100},99),'unknown');
assert.equal(api.determinePhysicalState({kind:'ordinary',meltingC:null,boilingC:100},100),'gas');
assert.equal(api.determinePhysicalState({kind:'ordinary',meltingC:100,boilingC:null},100),'unknown');
assert.equal(api.determinePhysicalState({kind:'ordinary',meltingC:200,boilingC:100},300),'unknown');
assert.equal(api.determinePhysicalState({kind:'decomposes',decompositionC:100},20),'solid');
assert.equal(api.determinePhysicalState({kind:'decomposes',decompositionC:100},100),'unknown');
for(const t of [null,undefined,'','not-a-temperature',NaN,-274])assert.equal(api.determinePhysicalState(35,t),'unknown');
for(const invalid of ['', 'null', 'not a number','Infinity']) {fresh.storage.set(api.STORAGE_KEY,invalid);assert.equal(api.readTemperature(),25);}
assert.equal(api.normalizeTemperature(-999),-273);assert.equal(api.normalizeTemperature(7000),6000);
const shared=new Map([[api.STORAGE_KEY,'200']]);const env=environment(shared);
const nodes=env.tiles.slice();const children=env.tiles.map(n=>n.children.slice());
env.docListeners.DOMContentLoaded();
assert.equal(env.api.getTemperature(),200);assert.equal(env.input.value,'200');assert.equal(env.output.textContent,'200°C');
assert(env.tiles[2].classes.has('liquid'));assert(env.tiles[34].classes.has('gas'));assert(env.tiles[34].classes.has('expanded'));
assert.equal(env.popup.props['--dropdown-color'],'var(--gas)');
assert.equal(env.indicator.textContent,'Gas · 200°C');
assert.equal(env.root.props['--selected-phase-color'],'#943535');
assert.equal(env.root.props.backgroundImage,'url(original-art.webp)');assert.equal(env.root.dataset.elementTheme,'bromine');
let notifications=0;const unsubscribe=env.api.subscribe(()=>notifications++);
env.input.value='-20';env.input.emit('input');
assert.equal(shared.get(api.STORAGE_KEY),'-20');assert(env.tiles[34].classes.has('solid'));
assert.equal(env.popup.props['--dropdown-color'],'var(--solid)');assert.equal(env.indicator.textContent,'Solid · −20°C');
env.input.value='100';env.input.emit('input');assert(env.tiles[34].classes.has('gas'));assert.equal(notifications,2);unsubscribe();
env.reset.emit('click');assert.equal(env.api.getTemperature(),25);assert.equal(env.input.value,'25');assert.equal(shared.get(api.STORAGE_KEY),'25');
assert.equal(env.indicator.textContent,'Liquid · 25°C');
for(let i=0;i<118;i++){assert.equal(env.tiles[i],nodes[i]);assert.deepEqual(env.tiles[i].children,children[i]);}
assert(env.tiles[34].classes.has('expanded'));
env.api.synchronizeTemperatureControls();env.api.synchronizeTemperatureControls();
assert.equal(env.input.listeners.input.length,1);assert.equal(env.reset.listeners.click.length,1);
const writes=env.writes;env.winListeners.storage({key:api.STORAGE_KEY,newValue:'200'});
assert.equal(env.api.getTemperature(),200);assert.equal(env.writes,writes);assert.equal(env.output.textContent,'200°C');
shared.set(api.STORAGE_KEY,'-20');env.winListeners.pageshow({persisted:true});assert.equal(env.api.getTemperature(),-20);
env.block(true);env.api.setTemperature(200);assert.equal(env.api.readTemperature(),200);env.winListeners.pageshow({persisted:true});assert.equal(env.api.getTemperature(),200);env.block(false);
env.api.setTemperature(200);const anotherPage=environment(shared,3);anotherPage.docListeners.DOMContentLoaded();
assert.equal(anotherPage.api.getTemperature(),200);assert.equal(anotherPage.indicator.textContent,'Liquid · 200°C');
assert.equal(anotherPage.root.props['--selected-phase-color'],'#236440');
assert(env.events.every(e=>e.type==='chemistry:temperaturechange' && e.detail.pressureAtm===1));
// File links must persist selection even when each file has its own storage.
const filePage=environment(new Map(),3);
filePage.window.location=new URL('file:///chemistry/site/lithium.html');
filePage.docListeners.DOMContentLoaded();filePage.api.setTemperature(200);
function clickLink(env,href,download=false) {
    const link={href,hasAttribute:key=>key==='download'&&download};
    env.docListeners.click({target:{closest:()=>link}});return link.href;
}
const detailURL=clickLink(filePage,'file:///chemistry/site/isotope.html?element=3&mass=7#atom-title');
assert.equal(new URL(detailURL).searchParams.get('temperature'),'200');
assert.equal(new URL(detailURL).searchParams.get('mass'),'7');
assert.equal(new URL(detailURL).hash,'#atom-title');
const fileDetail=environment(new Map(),3);fileDetail.window.location=new URL(detailURL);fileDetail.docListeners.DOMContentLoaded();
assert.equal(fileDetail.api.getTemperature(),200);assert.equal(fileDetail.indicator.dataset.state,'liquid');
fileDetail.api.setTemperature(1400);
const listingURL=clickLink(fileDetail,'file:///chemistry/site/lithium-isotopes.html');
const fileListing=environment(new Map(),3);fileListing.window.location=new URL(listingURL);fileListing.docListeners.DOMContentLoaded();
assert.equal(fileListing.api.getTemperature(),1400);assert.equal(fileListing.indicator.dataset.state,'gas');
assert.equal(clickLink(filePage,'https://example.org/reference.html'),'https://example.org/reference.html');
assert.equal(clickLink(filePage,'file:///outside/notes.html'),'file:///outside/notes.html');
assert.equal(clickLink(filePage,'file:///chemistry/site/lithium.html#atom-title'),'file:///chemistry/site/lithium.html#atom-title');
assert.equal(clickLink(filePage,'file:///chemistry/site/lithium.html',true),'file:///chemistry/site/lithium.html');
const blockedPage=environment();blockedPage.window.location=new URL('https://chemistry.example/bromine.html');blockedPage.block(true);blockedPage.docListeners.DOMContentLoaded();blockedPage.api.setTemperature(-20);
assert.equal(new URL(clickLink(blockedPage,'https://chemistry.example/bromine-isotopes.html')).searchParams.get('temperature'),'-20');
assert.equal(clickLink(blockedPage,'https://external.example/reference.html'),'https://external.example/reference.html');
const malformed=environment();malformed.window.location=new URL('https://chemistry.example/bromine.html?temperature=oops');malformed.docListeners.DOMContentLoaded();assert.equal(malformed.api.getTemperature(),25);
console.log('PASS: file element → isotope detail → listing navigation with isolated storage; blocked-storage URL fallback; preserved query/hash, external/download/anchor exclusions and invalid URL values.');
console.log('PASS: six requested examples; all complete-data transition boundaries; helium/sublimation/allotrope/decomposition exceptions; missing/predicted data; persistence/reset/Back/cross-tab/blocked storage; controls, state accents, open dropdown color, and unchanged tile identity.');
