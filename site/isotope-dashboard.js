/* Full isotope pages share the established dashboard and dedicated query URLs. */
window.IsotopeDashboard = (() => {
    'use strict';
    const units={ys:'yoctoseconds',zs:'zeptoseconds',as:'attoseconds',fs:'femtoseconds',ps:'picoseconds',ns:'nanoseconds',us:'microseconds',ms:'milliseconds',s:'seconds',m:'minutes',h:'hours',d:'days',y:'years',ky:'thousand years',My:'million years',Gy:'billion years',Ty:'trillion years',Py:'quadrillion years',Ey:'quintillion years',Zy:'sextillion years',Yy:'septillion years'};
    const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
    const byId=id=>document.getElementById(id);
    const link=(href,text,cls='navigation-button')=>{const a=node('a',cls,text);a.href=href;return a;};
    function halfLifeLabel(record) {
        if (!record.halfLife) return record.observed?'Not tabulated':'Not experimentally established';
        if(record.halfLife==='stbl')return record.observed?'Stable in NUBASE2020':'Not experimentally established';
        if(record.halfLife==='p-unst')return record.observed?'Particle-unstable':'Not experimentally established';
        const value=record.halfLife.replace(/#/g,'');
        return `${value} ${units[record.halfLifeUnit]||record.halfLifeUnit||''}`.trim()+(record.halfLifeEstimated?' (estimated)':'')+(!record.observed?' — not experimentally established':'');
    }
    function makeModel(number,mass,shells) {
        const svg=window.IsotopeListingModels.createModel(number,mass,shells,{presentation:'detail'});
        svg.setAttribute('class','element-atom');
        const classes={'listing-orbit':'model-shell','listing-proton':'nucleus-proton','listing-neutron':'nucleus-neutron','listing-electron':'model-electron','listing-nucleus':'model-nucleus','listing-electron-track':'model-shell-electrons'};
        for(const [from,to] of Object.entries(classes))svg.querySelectorAll('.'+from).forEach(e=>e.setAttribute('class',to));
        const scale=number>28?1.44:number>17?1.2:1;
        svg.setAttribute('data-atom-scale',String(scale));
        svg.querySelectorAll('.model-electron').forEach(e=>{e.setAttribute('r',String(6/scale));e.setAttribute('style',`stroke-width:${1/scale}`);});
        if(number>17)svg.querySelector('.model-nucleus').setAttribute('data-nucleus-hover','true');
        if(scale!==1){
            const group=document.createElementNS('http://www.w3.org/2000/svg','g');
            group.setAttribute('class','model-scale');group.setAttribute('transform',`translate(160 160) scale(${scale}) translate(-160 -160)`);
            group.append(...svg.childNodes);svg.append(group);
        }
        return svg;
    }
    function useCards(context,mass,observed) {
        const escaped=context.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        const matches=new RegExp(`\\b${escaped}[- ]${mass}(?![0-9a-z])`,'i');
        return context.uses.flatMap(card=>{
            const specific=observed&&matches.test(card.description);
            if(card.material==='isotope'&&!specific)return [];
            return [{...card,isotopeSpecific:specific}];
        }).sort((a,b)=>Number(b.isotopeSpecific)-Number(a.isotopeSpecific));
    }
    function properties(page,context) {
        const record=context.isotopes[page.mass];
        return [
            ['mass','Mass number',page.mass],['protons','Protons',page.number],['neutrons','Neutrons',page.mass-page.number],['electrons','Neutral electrons',page.number],
            ['stability','Nuclear stability',page.stability],['half-life','Tabulated half-life',halfLifeLabel(record)],
            ['abundance','Natural abundance',record.observed&&record.naturalAbundancePercent!==null?`Approximately ${record.naturalAbundancePercent}% in the reference; varies by sample`:record.observed?'Not tabulated in this evaluation':'Not experimentally established'],
            ['configuration','Electron configuration',context.configuration]
        ];
    }
    function render(page,context) {
        const record=context.isotopes[page.mass];
        if(context.number!==page.number||!record||record.observed!==Boolean(page.record[2])||record.stability!==page.record[1])throw new Error('Isotope context does not match the evaluation');
        document.body.dataset.elementNumber=String(page.number);
        document.body.dataset.editorPrefix=`isotope-${page.number}-${page.mass}-page:editor:v1:`;
        const topic=key=>`isotope-${page.number}-${page.mass}-${key}`;
        function editable(tag,id,label,text){const e=node(tag,'',text);e.dataset.editId=id;e.dataset.editLabel=label;return e;}
        function row(key,title,value,cls){
            const e=node('div',cls);e.dataset.learnMore=topic(key);e.dataset.learnMoreTitle=title;
            const dt=node('dt','',title),dd=node('dd');dd.append(editable('span',key,title,value));e.append(dt,dd);return e;
        }
        function sources(container,urls){
            const unique=[...new Set(urls)];const p=node('p','reference-note');
            unique.filter(url=>/^https:\/\//.test(url)).forEach((url,i)=>{if(i)p.append(document.createTextNode(' · '));p.append(link(url,url.includes('rsc.org')?'RSC source':url.includes('nasa.gov')?'NASA source':url.includes('cancer.gov')?'NCI source':'Source',''));});container.append(p);
        }
        byId('isotope-atomic-number').textContent=String(page.number);
        byId('isotope-symbol').textContent=context.symbol;
        byId('isotope-element-name').textContent=context.name;
        byId('isotope-mass-label').textContent=`Mass number ${page.mass}`;
        byId('isotope-stability-label').textContent=page.stability;
        byId('isotope-stability-label').dataset.stability=record.observed?record.stability:'unknown';
        for(const id of ['isotope-listing-link','isotope-all-link']){const a=byId(id);a.href=context.listing;a.hidden=false;a.textContent=`View All ${context.name} Isotopes →`;}
        byId('atom-title').textContent=page.name;
        const stage=byId('isotope-atomic-model');stage.replaceChildren(makeModel(page.number,page.mass,context.shells));
        stage.setAttribute('aria-label',`${page.name}: ${page.number} protons, ${page.mass-page.number} neutrons and ${page.number} electrons. ${record.observed?'Observed nucleus':'Estimated, unobserved nucleus'}.`);
        const counts=byId('isotope-particle-counts');counts.replaceChildren(...[`${page.number} protons`,`${page.mass-page.number} neutrons`,`${page.number} electrons`].map(text=>node('li','',text)));
        byId('atom-caption').append(document.createTextNode(' '+context.configurationNote));
        const details=byId('isotope-details');details.replaceChildren(...properties(page,context).map(([key,title,value])=>row('property-'+key,title,value,'property-card')));
        const appearance=byId('isotope-appearance');
        const state=window.ChemistryTemperature.determinePhysicalState(page.number,25);
        appearance.replaceChildren(...[
            ['state','Physical state',`${state[0].toUpperCase()+state.slice(1)} at 25°C, approximately 1 atm`],
            ['color','Color',context.appearance.color||'Not stated in the reference'],['odor','Odor',context.appearance.odor||'Not stated in the reference'],['description','Appearance',context.appearance.description]
        ].map(([key,title,value])=>row('appearance-'+key,title,value,'appearance-item')));
        const occurrence=byId('isotope-occurrence');occurrence.replaceChildren(...context.occurrence.map(e=>row('occurrence-'+e.key,e.title,e.description,'')));
        const all=window.ISOTOPE_DATA.elements[page.number].isotopes;
        const others=[...new Set([...context.preview,...all.filter(r=>r[2]).map(r=>r[0])])].filter(m=>m!==page.mass).slice(0,3);
        const siblings=byId('isotope-siblings');siblings.replaceChildren();
        for(const mass of others){
            const li=node('li');const a=link(`isotope.html?element=${page.number}&mass=${mass}`,'','isotope-card');
            const info=node('span'),related=all.find(r=>r[0]===mass);
            const label={stable:'Stable',radioactive:'Radioactive','particle-unstable':'Particle-unstable',unknown:'Stability not determined'}[related[1]];
            info.append(node('span','isotope-name',`${context.name}-${mass}`),node('span','isotope-particles',`${page.number} protons · ${mass-page.number} neutrons`),node('span','isotope-badge '+(related[1]==='particle-unstable'?'radioactive':related[1]),label));
            a.append(node('span','isotope-notation',`${mass}${context.symbol}`),info,node('span','isotope-arrow','→'));li.append(a);siblings.append(li);
        }
        if(!others.length)siblings.append(node('li','reference-note','No other observed isotope is included in this evaluation.'));
        const facts=byId('isotope-facts');facts.replaceChildren(...[
            `Mass number ${page.mass} counts protons plus neutrons; it is not an atomic mass in u.`,
            `This isotope has ${page.mass-page.number} neutrons. Other isotopes of ${context.name} have the same proton count and different neutron counts.`,
            record.observed?'This nucleus is classified as observed in the versioned NUBASE2020 evaluation.':'This record is an unobserved estimate in NUBASE2020; its illustration does not establish that the isotope exists.',
            'Half-life is the time for half of a sample’s radioactive nuclei to decay.'
        ].map(text=>{const li=node('li');li.append(node('span','',text));return li;}));
        const uses=byId('isotope-uses');uses.replaceChildren();const cards=useCards(context,page.mass,record.observed);
        for(const card of cards){
            const li=node('li','use-card');li.dataset.learnMore=topic('use-'+card.key);li.dataset.learnMoreTitle=card.title;
            const icon=node('div','use-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML=card.iconSvg;
            const scope=node('span','isotope-application-scope',card.isotopeSpecific?'Isotope-specific application':'Parent-element context');
            const h3=node('h3');h3.append(editable('span','use-'+card.key+'-title',card.title,card.title));
            const p=node('p');p.append(editable('span','use-'+card.key+'-description',card.title,card.description));li.append(icon,scope,h3,p);uses.append(li);
        }
        if(!cards.length){const li=node('li','use-card');li.append(node('p','','No isotope-specific use is authored for this record. '),link(context.page,`See ${context.name} applications`));uses.append(li);}
        const sourceLinks=byId('isotope-source-links');sourceLinks.replaceChildren();sources(sourceLinks,[...context.appearance.sources,...context.occurrence.map(e=>e.source),...cards.map(e=>e.source)]);
        byId('isotope-content').hidden=false;byId('isotope-context-status').hidden=true;
        window.ChemistryTemperature.setTemperature(window.ChemistryTemperature.readTemperature(),{persist:false});
        window.LearnMore.enhance(byId('isotope-content'));
        // The reused editor/navigation module initializes after dynamic entries exist.
        const behavior=document.createElement('script');behavior.src='element-page.js';
        const ready=()=>{document.body.dataset.isotopeReady='true';window.LearnMore.restorePosition?.();};
        behavior.onload=ready;behavior.onerror=ready;document.head.append(behavior);
    }
    function initialize(){
        const page=window.ISOTOPE_PAGE;
        if(!page){byId('isotope-context-status').textContent='Choose a valid isotope from the periodic table or an element isotope listing.';return;}
        const script=document.createElement('script');script.src=`data/isotope-context/${page.number}.js`;
        script.onload=()=>{try{render(page,window.ISOTOPE_ELEMENT_CONTEXT);}catch{byId('isotope-context-status').textContent='Element information could not load. Reload to retry; use the element link above to continue.';}};
        script.onerror=()=>{byId('isotope-context-status').textContent='Element information could not load. Reload to retry; use the element link above to continue.';};
        document.head.append(script);
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
    return {halfLifeLabel,makeModel,useCards,properties,render};
})();
