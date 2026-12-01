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
    setCustomValidity(message) { this.validationMessage = message; }
    removeAttribute(k) { delete this.attrs[k]; }
    setAttribute(k,v) {this.attrs[k]=v;}
    addEventListener(type,fn) {(this.listeners[type] ||= []).push(fn);}
    emit(type) {(this.listeners[type] || []).forEach(fn=>fn({target:this}));}
}
function environment(storage = new Map(), number = 35) {
    const root = new Node(); root.dataset = {elementNumber:String(number), elementTheme:'bromine', elementAtmosphere:'distinct-art'};
    root.props.backgroundImage='url(original-art.webp)';
    const input = new Node(), output = new Node(), caption = new Node(), reset = new Node(), indicator = new Node(), popup = new Node();
    const temperatureNumber = new Node(), pressureNumber = new Node(), pressureDisplay = new Node();
    temperatureNumber.type = pressureNumber.type = 'number';
    pressureDisplay.dataset.pressureDisplay = '';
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
            if(selector==='[data-temperature-number]')return [temperatureNumber];
            if(selector==='[data-pressure-number]')return [pressureNumber];
            if(selector==='[data-pressure-display]')return [pressureDisplay];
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
    vm.runInContext(fs.readFileSync('data/phase-models.js','utf8'),context);
    vm.runInContext(fs.readFileSync('temperature.js','utf8'),context);
    return {api:window.ChemistryTemperature,data:window.ELEMENT_PHASE_DATA,window,document,root,input,output,caption,reset,indicator,popup,tiles,events,temperatureNumber,pressureNumber,pressureDisplay,docListeners,winListeners,storage,block(v){blocked=v;},get writes(){return writes;}};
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
assert.equal(api.normalizeTemperature(-999),25);assert.equal(api.normalizeTemperature(7000),7000);
const shared=new Map([[api.STORAGE_KEY,'200']]);const env=environment(shared);
const nodes=env.tiles.slice();const children=env.tiles.map(n=>n.children.slice());
env.docListeners.DOMContentLoaded();
assert.equal(env.api.getTemperature(),200);assert.equal(env.input.value,'200');assert.equal(env.output.textContent,'200°C');
assert(env.tiles[2].classes.has('liquid'));assert(env.tiles[34].classes.has('gas'));assert(env.tiles[34].classes.has('expanded'));
assert.equal(env.popup.props['--dropdown-color'],'var(--gas)');
assert.equal(env.indicator.textContent,'Gas · 200°C · 1 atm · Model-based · 1 atm reference data');
assert.equal(env.root.props['--selected-phase-color'],api.COLORS.gas);
assert.equal(env.root.props.backgroundImage,'url(original-art.webp)');assert.equal(env.root.dataset.elementTheme,'bromine');
let notifications=0;const unsubscribe=env.api.subscribe(()=>notifications++);
env.input.value='-20';env.input.emit('input');
assert.equal(shared.get(api.STORAGE_KEY),'-20');assert(env.tiles[34].classes.has('solid'));
assert.equal(env.popup.props['--dropdown-color'],'var(--solid)');assert.equal(env.indicator.textContent,'Solid · −20°C · 1 atm · Model-based · 1 atm reference data');
env.input.value='100';env.input.emit('input');assert(env.tiles[34].classes.has('gas'));assert.equal(notifications,2);unsubscribe();
env.reset.emit('click');assert.equal(env.api.getTemperature(),25);assert.equal(env.input.value,'25');assert.equal(shared.get(api.STORAGE_KEY),'25');
assert.equal(env.indicator.textContent,'Liquid · 25°C · 1 atm · Model-based · 1 atm reference data');
for(let i=0;i<118;i++){assert.equal(env.tiles[i],nodes[i]);assert.deepEqual(env.tiles[i].children,children[i]);}
assert(env.tiles[34].classes.has('expanded'));
env.api.synchronizeTemperatureControls();env.api.synchronizeTemperatureControls();
assert.equal(env.input.listeners.input.length,1);assert.equal(env.reset.listeners.click.length,1);
const writes=env.writes;env.winListeners.storage({key:api.STORAGE_KEY,newValue:'200'});
assert.equal(env.api.getTemperature(),200);assert.equal(env.writes,writes);assert.equal(env.output.textContent,'200°C');
shared.set(api.STORAGE_KEY,'-20');env.winListeners.pageshow({persisted:true});assert.equal(env.api.getTemperature(),-20);
env.block(true);env.api.setTemperature(200);assert.equal(env.api.readTemperature(),200);env.winListeners.pageshow({persisted:true});assert.equal(env.api.getTemperature(),200);env.block(false);
env.api.setTemperature(200);const anotherPage=environment(shared,3);anotherPage.docListeners.DOMContentLoaded();
assert.equal(anotherPage.api.getTemperature(),200);assert.equal(anotherPage.indicator.textContent,'Liquid · 200°C · 1 atm · Model-based · 1 atm reference data');
assert.equal(anotherPage.root.props['--selected-phase-color'],api.COLORS.liquid);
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

const conditions = environment(new Map(), 8);
conditions.docListeners.DOMContentLoaded();
const enter = (control, value) => {
    control.value = value;
    control.emit('input');
};
enter(conditions.temperatureNumber, '-180.5');
assert.equal(conditions.input.value, '-180.5');
enter(conditions.input, '-183.15');
assert.equal(conditions.temperatureNumber.value, '-183.15');
enter(conditions.pressureNumber, '10');
assert.equal(conditions.api.getPressure(), 10);
assert.equal(conditions.pressureDisplay.textContent, '10 atm');
assert.equal(conditions.tiles[7].dataset.physicalState, 'liquid');
assert.match(conditions.indicator.textContent, /Liquid · −183.15°C · 10 atm · Model-based/);
assert.equal(conditions.tiles[34].dataset.physicalState, 'unknown');
assert.match(conditions.tiles[34].attrs['aria-label'], /Phase unavailable at these conditions/);
enter(conditions.pressureNumber, '0.01');
assert.equal(conditions.api.getPressure(), 0.01);
assert.equal(conditions.tiles[7].dataset.physicalState, 'gas');
assert.equal(conditions.events.at(-1).detail.pressureAtm, 0.01);
enter(conditions.temperatureNumber, '7000.25');
assert.equal(conditions.api.getTemperature(), 7000.25);
assert.equal(conditions.input.value, '7000.25');
assert.equal(conditions.input.max, '7000.25');
for (const invalid of ['', '-273.151', 'Infinity']) {
    enter(conditions.temperatureNumber, invalid);
    assert.equal(conditions.api.getTemperature(), 7000.25);
    assert.equal(conditions.temperatureNumber.attrs['aria-invalid'], 'true');
}
for (const invalid of ['', '0', '-1', 'Infinity']) {
    enter(conditions.pressureNumber, invalid);
    assert.equal(conditions.api.getPressure(), 0.01);
    assert.equal(conditions.pressureNumber.attrs['aria-invalid'], 'true');
}
enter(conditions.temperatureNumber, '-273.15');
assert.equal(conditions.api.getTemperature(), -273.15);
conditions.reset.emit('click');
assert.equal(conditions.api.getPressure(), 1);
assert.equal(conditions.api.getTemperature(), 25);
assert.equal(conditions.pressureNumber.value, '1');
assert.equal(conditions.temperatureNumber.value, '25');
assert.equal(conditions.input.max, '6000');
assert.equal(conditions.pressureNumber.validationMessage, '');
filePage.api.setPressure(20);
const pressureURL = clickLink(filePage, 'file:///chemistry/site/oxygen.html');
assert.equal(new URL(pressureURL).searchParams.get('pressure'), '20');
const oxygen = environment(new Map(), 8);
oxygen.window.location = new URL(pressureURL);
oxygen.docListeners.DOMContentLoaded();
assert.equal(oxygen.api.getPressure(), 20);
assert.equal(oxygen.api.getTemperature(), 200);
assert.equal(oxygen.storage.get(api.PRESSURE_KEY), '20');

function assertState(z, kelvin, atm, state) {
    assert.equal(api.determinePhysicalState(z, kelvin - 273.15, atm), state, `${z}, ${kelvin} K, ${atm} atm`);
}
for (const [z, kelvin, atm, state] of [
    [1, 20, 0.5, 'gas'], [1, 20, 2, 'liquid'], [1, 20, 250, 'solid'],
    [1, 10, 0.001, 'gas'], [1, 10, 0.01, 'solid'], [1, 35, 20, 'supercritical'],
    [8, 90, 0.5, 'gas'], [8, 90, 2, 'liquid'], [8, 55, 100, 'solid'],
    [8, 50, 0.0001, 'gas'], [8, 50, 0.001, 'solid'], [8, 155, 60, 'supercritical'],
    [8, 155, 40, 'gas'], [8, 151, 60, 'liquid'],
    [8, 43, 0.001, 'unknown'], [8, 400, 1, 'gas'], [8, 400, 2, 'gas'], [8, 301, 2, 'gas'], [8, 100, 340, 'unknown'],
    [1, 13.98, 2, 'unknown'], [1, 1001, 2, 'unknown'], [1, 100, 800, 'unknown']
]) assertState(z, kelvin, atm, state);

for (const [z, kelvin, pa, label] of [
    [1, 13.957, 7360, 'Triple point'], [8, 54.361, 146.33, 'Triple point'],
    [1, 33.145, 1296400, 'Critical point'], [8, 154.581, 5043000, 'Critical point'],
    [1, 20, 90724.81380533746, 'Liquid and gas coexist'],
    [8, 90, 99348.73731587252, 'Liquid and gas coexist'],
    [1, 20, 22179218.71809846, 'Solid and liquid coexist'],
    [8, 55, 5599763.957220898, 'Solid and liquid coexist'],
    [1, 10, 215.2301062768995, 'Solid and gas coexist'],
    [8, 50, 29.879619381163387, 'Solid and gas coexist']
]) {
    const phase = api.describePhysicalState(z, kelvin - 273.15, pa / 101325);
    assert.match(phase.label ?? '', new RegExp(label));
    assert.equal(phase.evidence, 'Model-based · Experimental correlations');
}
conditions.api.setPressure(60);
conditions.api.setTemperature(-118.15);
assert.equal(conditions.root.props['--selected-phase-color'], 'var(--supercritical)');
assert(conditions.tiles[7].classes.has('supercritical'));
assert(conditions.tiles[34].classes.has('unknown'));
console.log('PASS: numeric and slider synchronization, input validation, reset, pressure navigation, and H₂/O₂ boundary predictions.');

for (const [z, kelvin, criticalPa] of [
    [2, 5.1953, 228320], [7, 126.192, 3395800], [9, 144.31, 5215000],
    [10, 44.4, 2661630], [17, 416.8654, 7635000],
    [18, 150.687, 4863000], [36, 209.46, 5520190], [54, 289.74, 5840000], [80, 1764, 167e6]
]) {
    assert.equal(api.describePhysicalState(z, kelvin - 273.15, criticalPa / 101325).label, 'Critical point');
    assertState(z, kelvin + 1, criticalPa / 101325, 'gas');
    assertState(z, kelvin + 1, criticalPa * 1.02 / 101325, 'supercritical');
    assertState(z, kelvin, criticalPa * 1.02 / 101325, 'liquid');
}

for (const [z, kelvin, pa] of [
    [7, 63.151, 12523], [9, 53.4811, 252], [10, 24.556, 43300],
    [17, 172.17, 1381], [18, 83.8058, 68891],
    [36, 115.76, 73150], [54, 161.36, 81624], [80, 234.3156, 0.0002982781219124586]
]) {
    assert.match(api.describePhysicalState(z, kelvin - 273.15, pa / 101325).label, /^Triple point/);
}

for (const [z, kelvin, pa] of [
    [7, 70, 38547.7442723338], [18, 100, 323774.75289936917], [54, 200, 520531.82591168367]
]) {
    assertState(z, kelvin, pa * 0.98 / 101325, 'gas');
    assertState(z, kelvin, pa * 1.02 / 101325, 'liquid');
    assert.equal(api.describePhysicalState(z, kelvin - 273.15, pa / 101325).label, 'Liquid and gas coexist');
}

for (const [z, kelvin, atm, state] of [
    [2, 4, 0.8, 'gas'], [2, 4, 1.1, 'liquid'], [2, 4, 140, 'solid'],
    [2, 5.1, 2, 'gas'], [2, 5.1, 2.2, 'liquid'], [2, 2, 0.1, 'liquid'],
    [2, 1, 100, 'solid'], [2, 1, 0.1, 'unknown'],
    [7, 60, 0.06, 'gas'], [7, 60, 0.1, 'solid'], [7, 30, 0.1, 'solid'],
    [7, 63.160, 1, 'solid'], [7, 63.160, 1.000001, 'solid'],
    [7, 63.1511, 12523 / 101325, 'gas'],
    [9, 84, 1, 'liquid'], [9, 85, 1, 'gas'], [9, 45, 0.1, 'unknown'],
    [9, 54.408, 9.5e6 / 101325, 'liquid'], [9, 54.408, 9.7e6 / 101325, 'solid'],
    [10, 20, 0.01, 'gas'], [10, 20, 0.1, 'solid'],
    [10, 26, 0.5, 'gas'], [10, 26, 1.1, 'liquid'], [10, 24.8, 90, 'solid'],
    [10, 27.08, 1, 'liquid'], [10, 44.2, 26, 'unknown'],
    [7, 64, 100, 'solid'], [7, 64, 25, 'liquid'],
    [11, 1100, 0.5, 'gas'], [11, 1100, 2, 'liquid'], [11, 2504, 270, 'unknown'],
    [17, 220, 4, 'unknown'], [17, 441, 100, 'unknown'],
    [18, 70, 0.05, 'gas'], [18, 70, 0.15, 'solid'], [18, 90, 300, 'solid'],
    [18, 90, 100, 'liquid'], [18, 175, 1000, 'unknown'],
    [36, 100, 0.1, 'gas'], [36, 100, 0.2, 'solid'], [36, 150, 4, 'gas'],
    [36, 150, 10, 'liquid'], [36, 120, 2, 'unknown'], [36, 209, 55, 'unknown'],
    [54, 150, 0.3, 'gas'], [54, 150, 0.6, 'solid'],
    [54, 165, 4, 'unknown'], [54, 298, 100, 'supercritical'],
    // NISTIR mercury Table 4 puts saturation pressure at 0.2613271 Pa at 298.15 K.
    [80, 298.15, 0.25 / 101325, 'gas'], [80, 298.15, 0.27 / 101325, 'liquid'],
    [80, 240, 1200, 'solid'], [80, 240, 1000, 'liquid'], [80, 230, 2, 'solid'],
    [30, 650, 1e-5, 'gas'], [30, 650, 1e-4, 'solid'], [30, 720, 5e-4, 'liquid'],
    [30, 650, 4.7575637386524e-5, 'unknown'], [30, 650, 0.01, 'unknown'],
    [30, 650, 1e-16, 'unknown'], [30, 692.68, 1e-4, 'unknown'],
    [26, 1700, 1e-8, 'gas'], [26, 1700, 1e-5, 'solid'],
    [3, 975, 1e-5, 'gas'], [3, 1001, 1e-5, 'unknown'],
    [6, 4000, 2, 'unknown'], [33, 900, 2, 'unknown'], [118, 298, 1e-8, 'unknown']
]) assertState(z, kelvin, atm, state);

assert.match(api.describePhysicalState(30, 650 - 273.15, 1e-5).evidence, /Evaluated vapor-pressure estimate/);
assert.match(api.describePhysicalState(18, 100 - 273.15, 4).evidence, /Experimental correlations/);
assert.equal(api.describePhysicalState(30, 650 - 273.15, 0.01).evidence, 'Unavailable');
console.log('PASS: expanded coexistence, critical points, experimental and estimated phase coverage, and out-of-range conditions.');

// 100 standard atmospheres are 10.1325 MPa. Both temperatures are entered in Celsius.
for (const [z, cold, warm] of [
    [2, 'supercritical', 'supercritical'],
    [9, 'liquid', 'unknown'],
    [10, 'supercritical', 'supercritical']
]) {
    assert.equal(api.determinePhysicalState(z, -133.1, 100), cold);
    assert.equal(api.determinePhysicalState(z, 327.33, 100), warm);
    assert.equal(api.determinePhysicalState(z, 25, 1), 'gas');
    for (const invalid of [0, -1, NaN, Infinity, '']) {
        assert.equal(api.determinePhysicalState(z, 25, invalid), 'unknown');
    }
    assert.equal(api.determinePhysicalState(z, -273.16, 1), 'unknown');
}

for (const [z, kelvin, atm, state] of [
    // Published normal boiling points: ITS-90, NBS TN 392 and Ancsin's neon measurements.
    [2, 4.21, 1, 'liquid'], [2, 4.24, 1, 'gas'],
    [9, 84.92, 1, 'liquid'], [9, 84.98, 1, 'gas'],
    [10, 27.07, 1, 'liquid'], [10, 27.14, 1, 'gas'],
    // Measured fluorine melting pressure at 54.708 K is 12.6979 MPa (TN 392 Table 6).
    [9, 54.708, 12.67e6 / 101325, 'liquid'], [9, 54.708, 12.72e6 / 101325, 'solid'],
    // The documented critical temperatures bracket these points at 100 atm.
    [9, 144.30, 100, 'liquid'], [9, 144.32, 100, 'supercritical'],
    [10, 44.39, 100, 'liquid'], [10, 44.41, 100, 'supercritical'],
    // Check both sides of the earlier artificial ceilings.
    [2, 499.99, 100, 'supercritical'], [2, 500.01, 100, 'supercritical'],
    [10, 283.14, 99, 'supercritical'], [10, 283.16, 101, 'supercritical'],
    [9, 140.05, 98, 'liquid'], [9, 140.05, 100, 'liquid'],
    [2, 1500.01, 100, 'unknown'], [10, 700.01, 100, 'unknown'],
    [9, 300.01, 100, 'unknown'], [9, 140.05, 13.01e6 / 101325, 'unknown'],
    [10, 140.05, 12.01e6 / 101325, 'unknown']
]) assertState(z, kelvin, atm, state);
console.log('PASS: helium, fluorine and neon coverage repairs at reference, boundary and reported conditions.');

for (const [z, ambient, cold, warm] of [
    [8, 'gas', 'liquid', 'supercritical'],
    [11, 'solid', 'solid', 'liquid'],
    [80, 'liquid', 'solid', 'liquid']
]) {
    assert.equal(api.determinePhysicalState(z, 25, 1), ambient);
    assert.equal(api.determinePhysicalState(z, -133.1, 100), cold);
    assert.equal(api.determinePhysicalState(z, 327.33, 100), warm);
    for (const invalid of [0, -1, Infinity, '']) {
        assert.equal(api.determinePhysicalState(z, 25, invalid), 'unknown');
    }
    assert.equal(api.determinePhysicalState(z, -274, 100), 'unknown');
}
for (const [z, kelvin, atm, state] of [
    // Oxygen: BIPM normal melting and NIST normal boiling, rounded to 54.37 and 90.19 K.
    [8, 54.32, 1, 'solid'], [8, 54.42, 1, 'liquid'],
    [8, 90.14, 1, 'liquid'], [8, 90.24, 1, 'gas'],
    [8, 299.99, 100, 'supercritical'], [8, 300.01, 100, 'supercritical'],
    [8, 1000.01, 100, 'unknown'], [8, 600.48, 340, 'unknown'],
    // NIST TN 2273 evaluates sodium at 370.93 K and 1156.09 K (both at 1 atm).
    [11, 370.80, 1, 'solid'], [11, 371.06, 1, 'liquid'],
    [11, 1155.89, 1, 'liquid'], [11, 1156.29, 1, 'gas'],
    [11, 370.80, 100, 'solid'], [11, 370.94, 100, 'unknown'],
    [11, 140.05, 0.5, 'unknown'], [11, 19, 100, 'unknown'],
    // Mercury: NIST normal transitions and the positive low-pressure melting slope.
    [80, 234.28, 1, 'solid'], [80, 234.36, 1, 'liquid'],
    [80, 629.6, 1, 'liquid'], [80, 630.1, 1, 'gas'],
    [80, 234.7, 100, 'solid'], [80, 235.0, 100, 'liquid'],
    [80, 140.05, 0.5, 'unknown'], [80, 99, 100, 'unknown']
]) assertState(z, kelvin, atm, state);
assert.match(api.describePhysicalState(8, 327.33, 100).evidence, /Reference fluid range/);
for (const z of [11, 80]) {
    assert.match(api.describePhysicalState(z, -133.1, 100).evidence, /Experimental phase bounds/);
}
assert.match(api.describePhysicalState(11, 65, 1e-12).evidence, /Evaluated vapor-pressure estimate/);
console.log('PASS: oxygen and compressed sodium/mercury ranges, evidence and reference conditions.');

for (const [z, kelvin, mpa] of [
    [16, 1343, 25], [17, 430, 15], [34, 1923, 40],
    [36, 600.48, 10.1325], [37, 2123, 22.1], [54, 600.48, 10.1325], [55, 2150, 15]
]) {
    const info = api.describePhysicalState(z, kelvin - 273.15, mpa * 1e6 / 101325);
    assert.equal(info.state, 'supercritical');
    assert.match(info.evidence, /Reference fluid range/);
}
for (const [z, kelvin, mpa] of [
    [16, 1344, 25], [17, 430, 20.1], [34, 1923, 38.5],
    [36, 751, 10.1325], [37, 2100, 20], [54, 289.74, 15],
    [55, 2150, 9.4], [11, 2600, 30]
]) assertState(z, kelvin, mpa * 1e6 / 101325, 'unknown');
console.log('PASS: evidence-bounded supercritical regions and unsupported conditions.');
