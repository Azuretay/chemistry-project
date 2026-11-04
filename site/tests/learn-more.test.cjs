/* Exercise both real scripts with history/storage and a minimal DOM harness. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let focused;
class Node {
    constructor(tag) {
        this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.style = {transition: ''};
        const classes = new Set();
        this.classList = {contains: c => classes.has(c), toggle: (c, yes) => yes ? classes.add(c) : classes.delete(c)};
    }
    append(...nodes) {this.children.push(...nodes);}
    replaceChildren(...nodes) {this.children = nodes;}
    setAttribute(k, v) {this.attrs[k] = v;}
    addEventListener(type, fn) {this.listeners[type] = fn;}
    querySelector(selector) {return this.children.find(n => selector === 'dd' ? n.tagName === 'dd' : n.className === selector.slice(1)) || this.children.map(n => n.querySelector(selector)).find(Boolean) || null;}
    focus(options) {focused = this; assert.equal(options.preventScroll, true);}
}
const sourceScript = fs.readFileSync('learn-more.js', 'utf8');
const pageScript = fs.readFileSync('explanation.js', 'utf8');
const registryContext = {window: {}};
vm.runInNewContext(fs.readFileSync('learn-more-topics.js', 'utf8'), registryContext);
vm.runInNewContext(fs.readFileSync('data/element-topics.js', 'utf8'), registryContext);
vm.runInNewContext(fs.readFileSync('data/isotopes.js','utf8'), registryContext);
vm.runInNewContext(fs.readFileSync('data/isotope-detail-topics.js','utf8'), {...registryContext,URLSearchParams,window:{...registryContext.window,location:{search:''}}});
const registry = registryContext.window.LEARN_MORE_TOPICS;
const commonUses = JSON.parse(fs.readFileSync('data/common-uses.json','utf8')).elements;
const occurrences = JSON.parse(fs.readFileSync('data/occurrence.json','utf8')).elements;
for (const element of Object.values(JSON.parse(fs.readFileSync('data/elements.json','utf8')).elements)) {
    if (element.customPage) continue;
    const entries = [...fs.readFileSync(element.page,'utf8').matchAll(/data-learn-more="([^"]+)"/g)];
    assert.equal(entries.length,12+commonUses[element.number].cards.length+occurrences[element.number].entries.length);
    for (const entry of entries) {
        assert.equal(registry[entry[1]].source,element.page);
        assert.equal(registry[entry[1]].element,element.name);
        assert.equal(registry[entry[1]].entryId,`learn-more-${entry[1]}`);
    }
}

const html = fs.readFileSync('hydrogen.html', 'utf8');
const entryInfo = [...html.matchAll(/data-learn-more="([^"]*)" data-learn-more-title="([^"]*)"/g)];
assert.equal(entryInfo.length, 20);
assert.deepEqual(Object.keys(registry).filter(key => registry[key].source === 'hydrogen.html'), entryInfo.map(m => m[1]));
function event(extra = {}) {return {button: 0, prevented: false, preventDefault() {this.prevented = true;}, ...extra};}
function sourceEnvironment(base, blockedStorage = false) {
    const sourceURL = new URL('hydrogen.html#properties-title', base);
    const entries = entryInfo.map((m, i) => {
        const n = new Node(i < 16 ? 'div' : 'li');
        n.dataset = {learnMore: m[1], learnMoreTitle: m[2]};
        if (i < 16) n.append(new Node('dd'));
        return n;
    });
    const shell = new Node('div');
    const toggles = [new Node('button'), new Node('button')];
    const document = {createElement: tag => new Node(tag), getElementById: id => id === 'dashboard-shell' ? shell : entries.find(e => e.id === id), querySelectorAll: selector => selector === '[data-learn-more]' ? entries : toggles};
    const history = {state: {otherFeature: 'preserved'}, length: 2, backCalls: 0, replaceState(next) {this.state = next;}, back() {this.backCalls++;}};
    const data = new Map();
    const sessionStorage = {
        getItem: key => {if (blockedStorage) throw Error('blocked'); return data.get(key) || null;},
        setItem: (key, value) => {if (blockedStorage) throw Error('blocked'); data.set(key, value);},
        removeItem: key => {if (blockedStorage) throw Error('blocked'); data.delete(key);}
    };
    const listeners = {};
    const frames = [];
    const window = {
        location: {href: sourceURL.href, origin: sourceURL.origin, assign(url) {window.destination = url;}},
        scrollX: 0, scrollY: 0,
        scrollTo({left, top, behavior}) {assert.equal(behavior, 'instant'); window.scrollX = left; window.scrollY = top;},
        addEventListener(type, fn) {listeners[type] = fn;}
    };
    vm.runInNewContext(sourceScript, {window, document, history, sessionStorage, URL, requestAnimationFrame: fn => frames.push(fn)});
    const flush = () => {while (frames.length) frames.shift()();};
    return {entries, shell, toggles, document, window, history, sessionStorage, listeners, flush, sourceURL};
}
function explanationEnvironment(env, url, topics = registry) {
    const nodes = Object.fromEntries(['explanation-back', 'explanation-title', 'explanation-element', 'explanation-content'].map(id => [id, new Node('div')]));
    nodes['explanation-back'].href = 'hydrogen.html';
    nodes['explanation-content'].textContent = 'Explanation coming soon';
    const document = {getElementById: id => nodes[id], createElement: tag => new Node(tag)};
    vm.runInNewContext(pageScript, {window: {LEARN_MORE_TOPICS: topics, location: {href: url, search: new URL(url).search}}, document, history: env.history, sessionStorage: env.sessionStorage, URL, URLSearchParams});
    return nodes;
}
for (const base of ['https://example.test/project/', 'file:///tmp/project/']) {
    for (const blockedStorage of [false, true]) {
        const env = sourceEnvironment(base, blockedStorage);
        for (const [i, entry] of env.entries.entries()) {
            const control = entry.querySelector('.learn-more-action');
            assert.equal(control.tagName, 'a');
            assert.equal(control.textContent, 'Learn More ↗');
            assert.equal(control.attrs['aria-label'], 'Learn more about ' + entry.dataset.learnMoreTitle);
            assert.equal(control.attrs['aria-haspopup'], undefined);
            const clean = new URL(control.href, env.sourceURL);
            assert.equal(clean.pathname.split('/').pop(), 'explanation.html');
            assert.equal(clean.searchParams.get('topic'), entry.dataset.learnMore);
            assert.equal(clean.searchParams.has('return'), false);
            env.window.scrollX = 3; env.window.scrollY = 400 + 57 * i;
            env.shell.classList.toggle('sidebar-expanded', i % 2 === 1);
            const click = event(); control.listeners.click(click);
            assert.equal(entry.listeners.click, undefined, 'single-clicking the entry must not navigate');
            control.click = () => control.listeners.click(event());
            entry.listeners.dblclick(event({target: {closest: () => null}}));
            assert.equal(new URL(env.window.destination).searchParams.get('topic'), entry.dataset.learnMore);
            const afterBox = env.window.destination;
            entry.listeners.dblclick(event({target: {closest: () => ({tagName: 'button'})}}));
            assert.equal(env.window.destination, afterBox, 'nested controls must keep their behavior');
            // Native double-click often selects a word; that must not block navigation.
            let activated = false;
            control.click = () => { activated = true; control.listeners.click(event()); };
            env.window.getSelection = () => ({toString: () => 'selected word'});
            entry.listeners.dblclick(event({target: {closest: () => null}}));
            assert(activated, 'double-click should navigate even when the browser selects a word');
            env.window.getSelection = () => null;
            assert(click.prevented);
            const savedY = env.window.scrollY;
            assert.equal(env.history.state.otherFeature, 'preserved');
            const nodes = explanationEnvironment(env, env.window.destination);
            assert.equal(nodes['explanation-title'].textContent, entry.dataset.learnMoreTitle);
            assert.equal(nodes['explanation-content'].textContent, 'Explanation coming soon');
            assert.equal(nodes['explanation-element'].textContent, 'Hydrogen');
            const backClick = event(); nodes['explanation-back'].listeners.click(backClick);
            assert(backClick.prevented);
            assert.equal(env.history.backCalls, i + 1);
            env.window.scrollX = 0; env.window.scrollY = 0;
            env.shell.classList.toggle('sidebar-expanded', false);
            env.listeners.pageshow({persisted: i % 2 === 0}); env.flush();
            assert.equal(env.window.scrollY, savedY);
            assert.equal(env.window.scrollX, 3);
            assert.equal(focused, control);
            assert.equal(env.shell.classList.contains('sidebar-expanded'), i % 2 === 1);
            assert.equal(env.history.state.__learnMoreReturn, undefined);
            assert.equal(env.shell.style.transition, '');
            assert.equal(env.history.state.otherFeature, 'preserved');
            if (entry.tagName === 'div') assert(entry.querySelector('dd').children.includes(control));
        }
        env.window.LearnMore.enhance();
        assert(env.entries.every(e => (e.querySelector('dd') || e).children.length === 1));
        const control = env.entries[0].querySelector('.learn-more-action');
        for (const modifier of [{ctrlKey: true}, {metaKey: true}, {shiftKey: true}, {button: 1}]) {
            const click = event(modifier); control.listeners.click(click); assert.equal(click.prevented, false);
        }
        assert.equal(env.history.state.__learnMoreReturn, undefined);
        const direct = explanationEnvironment(env, new URL(control.href, env.sourceURL).href);
        assert.match(direct['explanation-back'].href, /hydrogen.html#learn-more-hydrogen-atomic-number$/);
        const directClick = event(); direct['explanation-back'].listeners.click(directClick); assert.equal(directClick.prevented, false);
        const unknown = explanationEnvironment(env, new URL('explanation.html?topic=missing', base).href);
        assert.equal(unknown['explanation-title'].textContent, 'Topic unavailable');
        const topic = env.entries[0].dataset.learnMore;
        const authored = {...registry, [topic]: {...registry[topic], paragraphs: ['A reviewed explanation.']}};
        const published = explanationEnvironment(env, new URL(control.href, env.sourceURL).href, authored);
        assert.equal(published['explanation-content'].children[0].textContent, 'A reviewed explanation.');
    }
}
// Natural-abundance help on the isotope overview reuses the same Back contract.
for (const blocked of [false, true]) {
    const env = sourceEnvironment('https://example.test/project/', blocked);
    const note = new Node('p');
    note.id = 'natural-abundance-note';
    note.dataset = {learnMore: 'hydrogen-natural-abundance', learnMoreTitle: 'Natural abundance'};
    env.entries.push(note);
    env.window.location.href = 'https://example.test/project/hydrogen-isotopes.html';
    env.window.LearnMore.enhance({querySelectorAll: () => [note]});
    env.window.scrollY = 987;
    const control = note.querySelector('.learn-more-action');
    control.listeners.click(event());
    const nodes = explanationEnvironment(env, env.window.destination);
    assert.equal(nodes['explanation-title'].textContent, 'Natural abundance');
    assert.equal(nodes['explanation-content'].children.length, 6);
    const sources = nodes['explanation-content'].children[5];
    assert.equal(sources.children.length, 4);
    const direct = explanationEnvironment(env, 'https://example.test/project/explanation.html?topic=hydrogen-natural-abundance');
    assert.equal(direct['explanation-back'].href, 'https://example.test/project/hydrogen-isotopes.html#natural-abundance-note');
    nodes['explanation-back'].listeners.click(event());
    env.window.scrollY = 0;
    env.listeners.pageshow({}); env.flush();
    assert.equal(env.window.scrollY, 987);
    assert.equal(focused, control);
}
// Element templates keep identical click/double-click and exact return behavior.
for (const elementName of ['lithium', 'bromine']) {
const lithiumEntries = [...fs.readFileSync(`${elementName}.html`, 'utf8').matchAll(/data-learn-more="([^"]+)" data-learn-more-href="([^"]+)" data-learn-more-title="([^"]+)"/g)];
assert.equal(lithiumEntries.length, 20);
for (const base of ['https://example.test/project/', 'file:///tmp/project/']) {
    for (const blocked of [false, true]) {
        const env = sourceEnvironment(base, blocked);
        env.window.location.href = new URL(`${elementName}.html`, base).href;
        for (const [i, match] of lithiumEntries.entries()) {
            const entry = new Node('div'); entry.append(new Node('dd'));
            entry.dataset = {learnMore: match[1], learnMoreHref: match[2], learnMoreTitle: match[3]};
            env.entries.push(entry);
            env.window.LearnMore.enhance({querySelectorAll: () => [entry]});
            const control = entry.querySelector('.learn-more-action');
            assert.equal(control.href, match[2]);
            assert.equal(entry.listeners.click, undefined);
            control.click = () => control.listeners.click(event());
            env.window.scrollY = 250 + 49 * i;
            const originalY = env.window.scrollY;
            entry.listeners.dblclick(event({target: {closest: () => null}}));
            const page = explanationEnvironment(env, env.window.destination);
            assert.equal(page['explanation-element'].textContent, elementName[0].toUpperCase() + elementName.slice(1));
            assert.equal(page['explanation-title'].textContent, match[3]);
            assert.equal(page['explanation-content'].textContent, 'Explanation coming soon');
            page['explanation-back'].listeners.click(event());
            env.window.scrollY = 0;
            env.listeners.pageshow({}); env.flush();
            assert.equal(env.window.scrollY, originalY);
            assert.equal(focused, control);
        }
    }
}
}
// Newly generated pages reuse the same coming-soon renderer and exact Back contract.
for (const elementName of ['titanium', 'iron', 'oxygen', 'mercury', 'oganesson']) {
    const matches = [...fs.readFileSync(`${elementName}.html`, 'utf8').matchAll(/data-learn-more="([^"]+)" data-learn-more-title="([^"]+)"/g)];
    const number = JSON.parse(fs.readFileSync('data/elements.json','utf8')).elements;
    const element = Object.values(number).find(e=>e.page===`${elementName}.html`);
    assert.equal(matches.length, 12+commonUses[element.number].cards.length+occurrences[element.number].entries.length);
    for (const base of ['https://example.test/project/', 'file:///tmp/project/']) for (const blocked of [false, true]) {
        const env = sourceEnvironment(base, blocked);
        env.window.location.href = new URL(`${elementName}.html`, base).href;
        for (const [i, match] of matches.entries()) {
            const entry = new Node('div');entry.append(new Node('dd'));
            entry.dataset = {learnMore:match[1],learnMoreTitle:match[2]};
            env.entries.push(entry);env.window.LearnMore.enhance({querySelectorAll:()=>[entry]});
            const control = entry.querySelector('.learn-more-action');
            assert.equal(control.href, `explanation.html?topic=${match[1]}`);
            control.click = () => control.listeners.click(event());
            env.window.scrollY = 300 + i * 70;const originalY=env.window.scrollY;
            entry.listeners.dblclick(event({target:{closest:()=>null}}));
            const page=explanationEnvironment(env,env.window.destination);
            assert.equal(page['explanation-element'].textContent,registry[match[1]].element);
            assert.notEqual(page['explanation-title'].textContent,'Topic unavailable');
            assert.equal(page['explanation-content'].textContent,'Explanation coming soon');
            const direct=explanationEnvironment(env,new URL(control.href,base).href);
            assert.equal(direct['explanation-back'].href,new URL(`${elementName}.html#learn-more-${match[1]}`,base).href);
            page['explanation-back'].listeners.click(event());
            env.window.scrollY=0;env.listeners.pageshow({});env.flush();
            assert.equal(env.window.scrollY,originalY);assert.equal(focused,control);
        }
    }
}
console.log('PASS: generated Titanium/Iron/Oxygen/Mercury/Oganesson topic routes, double-click, coming-soon state, direct Back and exact return under HTTP/file and blocked storage.');
// Isotope topics resolve to their own detail URL and restore after async context loads.
for (const base of ['https://example.test/project/', 'file:///tmp/project/']) for (const blocked of [false,true]) {
    const env=sourceEnvironment(base,blocked);
    env.window.location.href=new URL('isotope.html?element=35&mass=81',base).href;
    const entry=new Node('div');entry.append(new Node('dd'));
    entry.dataset={learnMore:'isotope-35-81-property-neutrons',learnMoreTitle:'Neutrons'};
    env.entries.push(entry);env.window.LearnMore.enhance({querySelectorAll:()=>[entry]});
    const control=entry.querySelector('.learn-more-action');env.window.scrollY=1450;
    control.listeners.click(event());
    const isotopeTopics={window:{LEARN_MORE_TOPICS:{...registry},ISOTOPE_DATA:registryContext.window.ISOTOPE_DATA,location:{search:new URL(env.window.destination).search}},URLSearchParams};
    vm.runInNewContext(fs.readFileSync('data/isotope-detail-topics.js','utf8'),isotopeTopics);
    const page=explanationEnvironment(env,env.window.destination,isotopeTopics.window.LEARN_MORE_TOPICS);
    assert.equal(page['explanation-title'].textContent,'Neutrons');
    assert.equal(page['explanation-element'].textContent,'Bromine-81');
    assert.equal(page['explanation-content'].textContent,'Explanation coming soon');
    const direct=explanationEnvironment(env,new URL('explanation.html?topic=isotope-35-81-property-neutrons',base).href,isotopeTopics.window.LEARN_MORE_TOPICS);
    assert.equal(direct['explanation-back'].href,new URL('isotope.html?element=35&mass=81#learn-more-isotope-35-81-property-neutrons',base).href);
    env.document.body={dataset:{isotopeDashboard:''}};
    env.window.scrollY=0;env.listeners.pageshow({});env.flush();
    assert.equal(env.window.scrollY,0,'async isotope return waits for content/editor initialization');
    env.document.body.dataset.isotopeReady='true';env.window.LearnMore.restorePosition();env.flush();
    assert.equal(env.window.scrollY,1450);assert.equal(focused,control);
}
console.log('PASS: isotope-specific explanation routes, direct Back, and deferred exact scroll/focus restoration after context loading.');
const css = fs.readFileSync('learn-more.css', 'utf8');
assert(css.includes('position: absolute') && css.includes('opacity 160ms ease'));
assert(css.includes(':focus-within') && css.includes(':focus-visible') && css.includes('(any-pointer: coarse)') && css.includes('prefers-reduced-motion: reduce'));
const pageHTML = fs.readFileSync('explanation.html', 'utf8');
assert(pageHTML.includes('id="explanation-back"') && pageHTML.includes('← Back') && pageHTML.includes('Explanation coming soon'));
console.log('PASS: all 20 topic URLs; HTTP/file navigation; normal and blocked storage; exact scroll/sidebar/focus restoration; history-state preservation; direct/new-tab fallback; unknown and authored topics; no source-page layout changes.');
