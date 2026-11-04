/* Execute the real lazy renderer with controllable viewport/focus observations. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
class Node {
 constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.listeners={};this.parent=null;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
 get firstElementChild(){return this.children[0]||null;}
 addEventListener(type,fn){(this.listeners[type]||=[]).push(fn);}
 emit(type){for(const fn of this.listeners[type]||[])fn({target:this});}
 closest(tag){return this.tag===tag?this:this.parent?.closest(tag)||null;}
 contains(node){return node===this||this.children.some(n=>n.contains(node));}
}
function loadRenderer({data=null,models=[],observer=true}={}){
 let callback,observerOptions;
 const observed=[];
 const document={readyState:'interactive',activeElement:null,createElementNS:(_,tag)=>new Node(tag),
  getElementById:id=>id==='isotope-model-data'&&data?{textContent:JSON.stringify(data)}:null,
  querySelectorAll:()=>models};
 const window=observer?{IntersectionObserver:class {
  constructor(fn,options){callback=fn;observerOptions=options;}
  observe(node){observed.push(node);}
 }}:{};
 vm.runInNewContext(fs.readFileSync(path.join(root,'element-isotopes.js'),'utf8'),{window,document});
 return {document,window,observed,get observerOptions(){return observerOptions;},
  intersect(entries){callback(entries);},createModel:window.IsotopeListingModels.createModel};
}
function slots(masses){return masses.map(mass=>{const model=new Node('div'),card=new Node('a');model.dataset.mass=String(mass);card.append(model);return model;});}
const walk=n=>[n,...n.children.flatMap(walk)];
const serialize=n=>({tag:n.tag,attrs:n.attrs,children:n.children.map(serialize)});
module.exports={Node,loadRenderer,slots,walk,serialize};
if(require.main===module){
 const html=fs.readFileSync(path.join(root,process.argv[2]),'utf8');
 const data=JSON.parse(html.match(/id="isotope-model-data">(.*?)<\/script>/s)[1]);
 const models=slots([...html.matchAll(/data-isotope-model data-mass="(\d+)"/g)].map(m=>Number(m[1])));
 const renderer=loadRenderer({data,models});renderer.intersect(models.map(target=>({target,isIntersecting:true})));
 process.stdout.write(JSON.stringify(models.map(model=>({mass:Number(model.dataset.mass),svg:serialize(model.firstElementChild)}))));
}
