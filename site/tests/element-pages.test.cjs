/* Exercise the actual shared-page wiring without a browser or external packages. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Node {
    constructor(attrs={}) { this.attrs=attrs;this.dataset={};this.listeners={};this.props={};this.children=[];this.style={setProperty:(k,v)=>this.props[k]=v};this.textContent='';const classes=new Set();this.classList={contains:x=>classes.has(x),toggle:(x,on)=>{on=on===undefined?!classes.has(x):on;on?classes.add(x):classes.delete(x);return on;}}; }
    append(...nodes){this.children.push(...nodes);}
    setAttribute(k,v){this.attrs[k]=v;}
    getAttribute(k){return this.attrs[k];}
    addEventListener(type,callback){(this.listeners[type] ||= []).push(callback);}
    emit(type,extra={}){for(const fn of this.listeners[type]||[])fn({target:this,...extra});}
    hasAttribute(k){return Object.hasOwn(this.attrs,k);}
    after(node){this.editButton=node;}
    scrollIntoView(){this.scrolled=true;}
    showModal(){this.open=true;}
    close(){this.open=false;this.emit('close');}
    focus(){this.focused=true;}
}
function loadPage(filename,storage) {
    const html=fs.readFileSync(filename,'utf8');
    const body=new Node(),motionHost=new Node();
    body.dataset.elementNumber=html.match(/data-element-number="(\d+)"/)[1];
    body.dataset.sidebarExpanded='false';
    const input=new Node(),output=new Node(),reset=new Node(),indicator=new Node(),toggle=new Node({'aria-expanded':'false'});
    assert(html.includes('data-temperature-input') && html.includes('data-sidebar-toggle'));
    const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
    const toggle2=new Node({'aria-expanded':'false'});
    const edits=[...html.matchAll(/data-edit-id="([^"]+)" data-edit-label="([^"]+)"/g)].map(m=>{const node=new Node();node.dataset={editId:m[1],editLabel:m[2]};node.textContent='Original';return node;});
    const links=[...html.matchAll(/class="sidebar-link" href="(#[^"]+)" aria-label="([^"]+)"/g)].map(m=>{const node=new Node({'aria-label':m[2]});node.hash=m[1];return node;});
    const document={body,readyState:'interactive',listeners:{},
        querySelectorAll(selector){
            if(selector.startsWith('#periodic-table'))return [];
            if(selector==='[data-phase-indicator]')return [indicator];
            if(selector==='[data-temperature-input]')return [input];
            if(selector==='[data-temperature-output], [data-temperature-display]')return [output];
            if(selector==='[data-temperature-reset]')return [reset];
            if(selector==='[data-plasma-preview]')return [];
            if(selector==='[data-edit-id]')return edits;
            if(selector==='[data-sidebar-toggle]')return [toggle,toggle2];
            if(selector==='.sidebar-link[href^="#"]')return links;
            if (/^\[data-(?:temperature-number|pressure-[a-z]+)\]$/.test(selector))return [];
            throw Error(selector);
        },
        querySelector:selector=>selector==='.temperature-controls'?motionHost:selector==='[data-sidebar-toggle]'?toggle:null,
        getElementById:id=>ids[id]||null,
        createElement:()=>new Node(),
        addEventListener(type,fn){this.listeners[type]=fn;},
        dispatchEvent(){}
    };
    const callbacks={};
    const window={matchMedia:()=>({matches:false}),listeners:{},addEventListener(type,fn){(callbacks[type] ||= []).push(fn);this.listeners[type]=event=>callbacks[type].forEach(callback=>callback(event));}};
    const context=vm.createContext({window,document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,CustomEvent:class{},console});
    const scripts=[...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map(m=>m[1]);
    assert.deepEqual(scripts,['learn-more.js','data/phase-data.js','data/phase-models.js','temperature.js','element-page.js','animation-controls.js']);
    // Learn More is exercised against the generated topics in learn-more.test.cjs.
    for(const script of scripts.filter(s=>s!=='learn-more.js'))vm.runInContext(fs.readFileSync(script,'utf8'),context);
    return {body,input,output,reset,indicator,toggle,toggle2,ids,edits,links,document,window,api:window.ChemistryTemperature};
}
const key='periodic-table:temperature-c:v1';
for(const [file,temp,state] of [
    ['iron.html',25,'solid'],['iron.html',1600,'liquid'],['iron.html',3000,'gas'],
    ['oxygen.html',25,'gas'],['oxygen.html',-200,'liquid'],['oxygen.html',-230,'solid'],
    ['mercury.html',25,'liquid'],['mercury.html',-50,'solid'],['mercury.html',400,'gas'],
    ['helium.html',-273,'liquid'],['francium.html',25,'unknown'],['oganesson.html',6000,'unknown'],
    ['arsenic.html',700,'gas'],['carbon.html',4000,'gas'],['phosphorus.html',100,'unknown']
]) {
    const storage=new Map([[key,String(temp)]]), page=loadPage(file,storage);
    assert.equal(page.body.dataset.physicalState,state,`${file} initial ${temp}`);
    assert.equal(page.body.props['--selected-phase-color'],page.api.COLORS[state]);
    assert.equal(page.input.value,String(temp));
    page.reset.emit('click');assert.equal(storage.get(key),'25');assert.equal(page.input.value,'25');
    page.input.value=String(temp);page.input.emit('input');
    assert.equal(page.body.dataset.physicalState,state,`${file} slider ${temp}`);
    assert.equal(storage.get(key),String(temp));
    page.toggle.emit('click');assert.equal(page.body.dataset.sidebarExpanded,'true');
    assert.equal(page.toggle.getAttribute('aria-expanded'),'true');
    page.ids['dashboard-sidebar'].emit('keydown',{key:'Escape'});
    assert.equal(page.body.dataset.sidebarExpanded,'false');assert.equal(page.toggle.focused,true);
}
// Titanium pilot: synchronized controls, section search and per-element editor storage.
const titaniumStorage=new Map();const titanium=loadPage('titanium.html',titaniumStorage);
titanium.toggle2.emit('click');assert.equal(titanium.toggle.getAttribute('aria-expanded'),'true');
titanium.ids['section-search'].value='Key Properties';
const preventDefault=()=>{};
titanium.ids['dashboard-search'].emit('submit',{preventDefault});
assert.equal(titanium.ids['properties-title'].focused,true);assert.equal(titanium.ids['properties-title'].scrolled,true);
assert.match(titanium.ids['navigation-status'].textContent,/Showing Key Properties/);
titanium.ids['section-search'].value='No such section';titanium.ids['dashboard-search'].emit('submit',{preventDefault});
assert.match(titanium.ids['navigation-status'].textContent,/No matching section/);
titanium.ids['edit-mode-toggle'].emit('click');assert.equal(titanium.body.classList.contains('edit-mode'),true);
titanium.edits[0].editButton.emit('click');assert.equal(titanium.ids['text-editor'].open,true);
titanium.ids['editor-value'].value='Local draft';titanium.ids['text-editor-form'].emit('submit',{preventDefault});
assert.equal(titanium.edits[0].textContent,'Local draft');assert.equal(titanium.ids['text-editor'].open,false);
assert.equal(titaniumStorage.get('element-22-page:editor:v1:header-description'),'Local draft');
const reloaded=loadPage('titanium.html',titaniumStorage);assert.equal(reloaded.edits[0].textContent,'Local draft');
const otherElement=loadPage('iron.html',titaniumStorage);assert.equal(otherElement.edits[0].textContent,'Original');
const shared=new Map();const iron=loadPage('iron.html',shared);
iron.input.value='200';iron.input.emit('input');
const mercury=loadPage('mercury.html',shared);
assert.equal(mercury.input.value,'200');assert.equal(mercury.body.dataset.physicalState,'liquid');
mercury.input.value='6000';mercury.input.emit('input');
iron.window.listeners.pageshow();assert.equal(iron.input.value,'6000');assert.equal(iron.body.dataset.physicalState,'gas');
assert.equal(iron.body.props.backgroundImage,undefined,'temperature must not assign background artwork');
console.log('PASS: actual shared-page script order, initial saved states, sliders/reset, cross-page/Back persistence, solids/liquids/gases/unknown exceptions, synchronized sidebar toggles, Escape focus, section search, editing/save/reload and isolated editor storage.');
