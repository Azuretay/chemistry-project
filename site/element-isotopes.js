/* Lazy miniature models: only cards near the viewport retain SVG particle nodes. */
window.IsotopeListingModels = (() => {
    'use strict';
    const NS = 'http://www.w3.org/2000/svg';
    const nucleusCache = new Map();
    function node(tag, attributes) {
        const element = document.createElementNS(NS, tag);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
        return element;
    }
    function nucleusGeometry(mass) {
        if(nucleusCache.has(mass))return nucleusCache.get(mass);
        let ring=0;
        while(1+3*ring*(ring+1)<mass)ring++;
        const candidates=[];
        for(let q=-ring;q<=ring;q++)for(let r=Math.max(-ring,-q-ring);r<=Math.min(ring,-q+ring);r++){
            const x=q+r/2,y=r*Math.sqrt(3)/2;
            candidates.push({x,y,distance:Math.round((x*x+y*y)*1e10)/1e10,angle:(Math.atan2(y,x)+2*Math.PI)%(2*Math.PI)});
        }
        candidates.sort((a,b)=>a.distance-b.distance||a.angle-b.angle);
        const points=candidates.slice(0,mass);
        const cx=points.reduce((sum,p)=>sum+p.x,0)/mass,cy=points.reduce((sum,p)=>sum+p.y,0)/mass;
        const extent=Math.max(...points.map(p=>Math.hypot(p.x-cx,p.y-cy)));
        const spacing=extent?Math.min(22,34/extent):22;
        const radius=Math.min(8.5,spacing*.39),stroke=Math.min(1,Math.max(.3,radius*.15));
        const geometry={points:points.map(p=>({x:160+(p.x-cx)*spacing,y:160+(p.y-cy)*spacing})),radius,stroke};
        nucleusCache.set(mass,geometry);
        return geometry;
    }
    function createModel(number, mass, shells, {presentation='card', theme='shared'}={}) {
        if (!Number.isInteger(number) || !Number.isInteger(mass) || mass < number || shells.reduce((sum,n)=>sum+n,0) !== number) throw new Error('Invalid isotope model composition');
        // Preserve the authored Bromine palette and shell treatments while using
        // the same particle geometry and viewport lifecycle as other listings.
        const bromine = theme === 'bromine';
        const classes = bromine
            ? {orbit:'bromine-shell', nucleus:'bromine-nucleus', proton:'nucleus-proton', neutron:'nucleus-neutron', track:'bromine-shell-electrons', electron:'bromine-electron'}
            : {orbit:'listing-orbit', nucleus:'listing-nucleus', proton:'listing-proton', neutron:'listing-neutron', track:'listing-electron-track', electron:'listing-electron'};
        const svg = node('svg', {viewBox: '0 0 320 320', 'aria-hidden': 'true'});
        if (bromine) {
            svg.setAttribute('class', 'bromine-atom');
            svg.setAttribute('data-isotope-cleanup', 'true');
        }
        // More room for many shells on cards; full-page atoms retain their chosen size.
        const outer=presentation==='card'&&shells.length>4?140:120;
        const shellRadius=index=>shells.length===1?120:58+(outer-58)*index/(shells.length-1);
        shells.forEach((count, index) => {
            if (!count) return;
            const radius = shellRadius(index);
            svg.append(node('circle', {class: classes.orbit, cx: 160, cy: 160, r: radius}));
        });
        // Closely packed spheres extend Lithium's nucleus; all clusters are centered.
        const nucleus = node('g', {class: classes.nucleus});
        const geometry=nucleusGeometry(mass);
        for (let i=0; i<mass; i++) {
            const proton=mass<=7?i<number:Math.floor((i+1)*number/mass)>Math.floor(i*number/mass);
            nucleus.append(node('circle', {class:proton?classes.proton:classes.neutron, cx:geometry.points[i].x, cy:geometry.points[i].y, r:geometry.radius,style:`stroke-width:${geometry.stroke}`}));
        }
        svg.append(nucleus);
        shells.forEach((count,index) => {
            if (!count) return;
            const radius = shellRadius(index);
            const track = node('g', {class:classes.track+(bromine?` shell-${index+1}`:''),'data-shell':index+1,style:`animation-duration:${6+4*index}s`});
            for(let i=0;i<count;i++) {
                const phase=shells.length>2?index*Math.PI*(3-Math.sqrt(5)):0;
                const angle=2*Math.PI*i/count+phase;
                track.append(node('circle',{class:classes.electron,cx:160+radius*Math.cos(angle),cy:160+radius*Math.sin(angle),r:6}));
            }
            svg.append(track);
        });
        return svg;
    }
    function initialize() {
        const data = document.getElementById('isotope-model-data');
        if (!data) return;
        const {number,shells,theme} = JSON.parse(data.textContent);
        const models = [...document.querySelectorAll('[data-isotope-model]')];
        const nearby = new WeakSet();
        function render(model) {
            if (!model.firstElementChild) model.append(createModel(number,Number(model.dataset.mass),shells,{theme}));
            model.closest('a').dataset.modelVisible = 'true';
        }
        function release(model) {
            model.replaceChildren();
            model.closest('a').dataset.modelVisible = 'false';
        }
        if ('IntersectionObserver' in window) {
            const observer = new window.IntersectionObserver(entries => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        nearby.add(entry.target);
                        render(entry.target);
                    }
                    else {
                        nearby.delete(entry.target);
                        if (!entry.target.closest('a').contains(document.activeElement)) release(entry.target);
                    }
                }
            }, {rootMargin:'200px'});
            models.forEach(model => observer.observe(model));
        } else models.forEach(render);
        models.forEach(model => {
            const card = model.closest('a');
            card.addEventListener('focus',()=>render(model));
            card.addEventListener('blur',()=>{
                if ('IntersectionObserver' in window && !nearby.has(model)) release(model);
            });
        });
    }
    if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',initialize,{once:true});
    else initialize();
    return {createModel};
})();
