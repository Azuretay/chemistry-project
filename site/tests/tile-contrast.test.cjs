const assert=require('node:assert/strict'),fs=require('node:fs');
const colors={solid:'#305080',liquid:'#236440',gas:'#943535',unknown:'#505050'};
const hover={solid:'#3b6194',liquid:'#2c784e',gas:'#a63e3e',unknown:'#606060'};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const luminance=v=>v.map(linear).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const whiteContrast=v=>1.05/(luminance(v)+.05);
for(const [state,color]of Object.entries(colors))assert(whiteContrast(rgb(color))>=4.5,state);
for(const [state,color]of Object.entries(hover))assert(whiteContrast(rgb(color))>=4.5,state+' selected hover');
assert(whiteContrast(rgb('#121212'))>=4.5,'opaque glyph halo supports small text over artwork');
// Sample both common sRGB interpolation and Oklab color interpolation, including
// a conservative 5% white inset highlight. These are mathematical source checks,
// not a substitute for checking actual browser pixels/antialiasing.
function lab(color){const [r,g,b]=color.map(linear);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];}
function fromLab([L,a,b]){const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(v=>{v=Math.max(0,Math.min(1,v));return v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;});}
const fills=Object.values({...colors,...Object.fromEntries(Object.entries(hover).map(([k,v])=>[k+'-hover',v]))}).map(rgb);let samples=0,minimum=Infinity;
for(const a of fills)for(const b of fills)for(let step=0;step<=100;step++)for(const mode of ['srgb','oklab']){
 const t=step/100,from=mode==='srgb'?a:lab(a),to=mode==='srgb'?b:lab(b);let value=from.map((v,i)=>v+(to[i]-v)*t);if(mode==='oklab')value=fromLab(value);
 const ratio=whiteContrast(value.map(v=>v*.95+.05));minimum=Math.min(minimum,ratio);assert(ratio>=4.5,`${mode} transition step ${step}`);samples++;
}
const css=fs.readFileSync('temperature.css','utf8');assert.match(css,/\.element-tile :is\(\.tile-number, \.tile-mass\),\s*#periodic-table \.element :is\(\.atomic-number, \.element-name\) \{ color: #fff; \}/);
assert.match(css,/#periodic-table \.element\[data-atmosphere\] :is\(\.atomic-number, \.element-name\)/);
console.log(`PASS: all four base/selected-hover palettes and ${samples} transition samples meet 4.5:1 with fixed white small text (sampled minimum ${minimum.toFixed(2)}:1); image-backed tiles retain art with an opaque glyph halo.`);
