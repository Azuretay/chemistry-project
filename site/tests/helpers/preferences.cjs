/* Minimal DOM/history harness for the actual shared preference modules. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const elements=JSON.parse(fs.readFileSync(path.join(root,'data/elements.json'),'utf8')).elements;
class Node {
 constructor(tag='div',attrs={}){this.tagName=tag.toUpperCase();this.attrs={...attrs};this.children=[];this.parent=null;this.dataset={};this.listeners={};this.props={};this.style={setProperty:(k,v)=>this.props[k]=v};this.textContent='';this.hidden=false;this.value='';
  this.classList={contains:c=>(this.className||'').split(/\s+/).includes(c),add:c=>{if(!this.classList.contains(c))this.className=(this.className+' '+c).trim();},remove:c=>{this.className=this.className.split(/\s+/).filter(x=>x!==c).join(' ');},toggle:(c,on)=>{on=on===undefined?!this.classList.contains(c):on;on?this.classList.add(c):this.classList.remove(c);return on;}};
 }
 get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
 get id(){return this.attrs.id||'';}set id(v){this.attrs.id=v;}
 get href(){return this.attrs.href||'';}set href(v){this.attrs.href=String(v);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}hasAttribute(k){return Object.hasOwn(this.attrs,k);}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children.forEach(n=>n.parent=null);this.children=[];this.textContent='';this.append(...nodes);}
 addEventListener(type,fn){(this.listeners[type]||=[]).push(fn);}
 emit(type,extra={}){const e={target:this,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...extra};for(const fn of this.listeners[type]||[])fn(e);return e;}
 matches(s){if(s==='a[href]')return this.tagName==='A'&&this.hasAttribute('href');if(s[0]==='[')return this.hasAttribute(s.slice(1,-1));if(s[0]==='.')return this.classList.contains(s.slice(1));if(s[0]==='#')return this.id===s.slice(1);return this.tagName===s.toUpperCase();}
 closest(s){return this.matches(s)?this:this.parent?.closest(s)||null;}
 querySelectorAll(s){return this.children.flatMap(c=>[...(c.matches(s)?[c]:[]),...c.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 contains(n){return n===this||this.children.some(c=>c.contains(n));}
 getBoundingClientRect(){return {left:10,top:10,bottom:110,width:100,height:100};}
 focus(){this.focused=true;}
}
function createPage(options={}){
 const storage=options.storage||new Map(),body=new Node('body',options.bodyAttributes||{}),head=new Node('head');
 body.dataset.elementNumber=String(options.number??35);
 let address=new URL(options.url||'https://chemistry.test/site/bromine.html'),storageBlocked=!!options.blocked,historyBlocked=!!options.historyBlocked;
 const winListeners={},docListeners={},frames=[];
 const history={state:options.historyState||{otherFeature:'preserved'},writes:0,replaceState(state,title,url){if(historyBlocked)throw Error('history unavailable');this.state=state;this.writes++;if(url)address=new URL(url,address.href);}};
 const location={get href(){return address.href;},set href(v){window.destination=new URL(v,address.href).href;},get search(){return address.search;},get protocol(){return address.protocol;},get host(){return address.host;},get origin(){return address.origin;},assign(v){this.href=v;}};
 const media={matches:!!options.reduced,listeners:[],addEventListener(type,fn){this.listeners.push(fn);},addListener(fn){this.listeners.push(fn);}};
 if(options.legacyMedia)media.addEventListener=undefined;
 const window={location,history,matchMedia:()=>media,addEventListener(type,fn){(winListeners[type]||=[]).push(fn);},scrollX:0,scrollY:0};
 const input=new Node('input'),output=new Node('output'),reset=new Node('button'),indicator=new Node('span'),controls=new Node('section',{class:'temperature-controls'}),nav=new Node('nav',{class:'dashboard-topbar'}),table=new Node('div',{id:'periodic-table'});
 nav.append(controls);body.append(nav,table);controls.append(input,output,reset,indicator);
 const cards=Object.values(elements).map(e=>{const n=new Node('div',{class:'element solid'});n.dataset.atomicNumber=String(e.number);const name=new Node('span',{class:'element-name'});name.textContent=e.name;const symbol=new Node('strong',{class:'element-symbol'});symbol.textContent=e.symbol;n.append(name,symbol);return n;});
 if(options.table)table.append(...cards);
 const document={body,head,readyState:'loading',createElement:t=>new Node(t),createDocumentFragment:()=>new Node('fragment'),
  addEventListener(type,fn){(docListeners[type]||=[]).push(fn);},dispatchEvent(){},
  getElementById:id=>[body,head,...walk(body),...walk(head)].find(n=>n.id===id)||null,
  querySelector(s){if(s==='.temperature-controls')return options.noTemperatureHost?null:controls;if(s==='.dashboard-topbar')return nav;if(s==='main nav')return nav;return this.querySelectorAll(s)[0]||null;},
  querySelectorAll(s){
   if(s==='#periodic-table .element[data-atomic-number]')return options.table?cards:[];
   if(s==='[data-phase-indicator]')return [indicator];
   if(s==='[data-temperature-input]')return [input];
   if(s==='[data-temperature-output], [data-temperature-display]')return [output];
   if(s==='[data-temperature-reset]')return [reset];
   if(s==='[data-plasma-preview]')return [];
   return [...walk(body),...walk(head)].filter(n=>n.matches(s));
  }
 };
 const session=new Map();
 const context=vm.createContext({window,document,history,URL,URLSearchParams,sessionStorage:{getItem:k=>{if(storageBlocked)throw Error('storage unavailable');return session.get(k)??null;},setItem:(k,v)=>{if(storageBlocked)throw Error('storage unavailable');session.set(k,v);}},localStorage:{getItem:k=>{if(storageBlocked)throw Error('storage unavailable');return storage.get(k)??null;},setItem:(k,v)=>{if(storageBlocked||options.writeBlocked)throw Error('storage unavailable');storage.set(k,v);}},CustomEvent:class{},console,requestAnimationFrame:fn=>{frames.push(fn);return frames.length;}});
 function load(file){vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});}
 load('data/phase-data.js');load('temperature.js');
 if(options.motion!==false)load('animation-controls.js');
 const emitWindow=(type,event={})=>{for(const fn of winListeners[type]||[])fn({type,...event});};
 function ready(){for(const fn of docListeners.DOMContentLoaded||[])fn();document.readyState='complete';}
 if(!options.deferReady)ready();
 return {window,document,context,storage,history,media,body,input,output,reset,indicator,controls,nav,table,cards,load,ready,winListeners,docListeners,
  emitWindow,
  setReduced(value){media.matches=value;for(const fn of media.listeners)fn({matches:value});},
  blockStorage(value=true){storageBlocked=value;},blockHistory(value=true){historyBlocked=value;},
  restoreEntry(url,state,event='popstate'){address=new URL(url);history.state=state;emitWindow(event,{persisted:event==='pageshow'});},
  clickLink(href,extra={}){const a=new Node('a',{href});Object.assign(a.attrs,extra);Object.defineProperty(a,'href',{get(){return new URL(a.attrs.href,address.href).href;},set(v){a.attrs.href=v;}});for(const fn of docListeners.click||[])fn({target:a});return a.href;},
  entry(){return {url:address.href,state:{...history.state}};}
 };
}
function walk(n){return n.children.flatMap(c=>[c,...walk(c)]);}
module.exports={createPage,Node,walk,elements};
