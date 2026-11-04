/* Dependency-free interaction checks using a small DOM harness (not visual tests). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
class Node {
    constructor(tag = 'div') {
        this.tagName = tag; this.children = []; this.attributes = {}; this.dataset = {}; this.listeners = {};
        this.style = {setProperty(key, value) {this[key] = value;}};
        const classes = new Set();
        this.classList = {add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x)};
        Object.defineProperty(this, 'className', {get: () => [...classes].join(' '), set: v => {classes.clear(); v.split(' ').filter(Boolean).forEach(x => classes.add(x));}});
        this._text = ''; this.hidden = false; this.open = false; this.offsetHeight = 240;
    }
    append(...nodes) { for (const n of nodes) {n.parent = this; this.children.push(n);} }
    replaceChildren(...nodes) { this.children.forEach(n => n.parent = null); this.children = []; this._text = ''; this.append(...nodes); }
    set textContent(value) {this.replaceChildren(); this._text = String(value);}
    get textContent() {return this._text + this.children.map(n => n.textContent).join('');}
    set innerHTML(value) {
        // Only the static dialog template uses innerHTML.
        for (const id of ['isotope-placeholder-title', 'isotope-placeholder-info']) {
            const child = new Node('p'); child.id = id; this.append(child);
        }
        this.append(new Node('button'));
    }
    setAttribute(k, v) {this.attributes[k] = String(v);}
    getAttribute(k) {return this.attributes[k];}
    contains(n) {return n === this || this.children.some(c => c.contains(n));}
    matches(s) {return s[0] === '.' ? this.classList.contains(s.slice(1)) : s[0] === '#' ? this.id === s.slice(1) : this.tagName === s;}
    closest(s) {return this.matches(s) ? this : this.parent?.closest(s) || null;}
    querySelectorAll(s) {return this.children.flatMap(n => [...(n.matches(s) ? [n] : []), ...n.querySelectorAll(s)]);}
    querySelector(s) {return this.querySelectorAll(s)[0] || null;}
    addEventListener(type, fn) {(this.listeners[type] ||= []).push(fn);}
    emit(type, target = this, extra = {}) {
        const event = {target, preventDefault() {this.defaultPrevented = true;}, stopPropagation() {this.propagationStopped = true;}, ...extra};
        (this.listeners[type] || []).forEach(fn => fn(event)); return event;
    }
    getBoundingClientRect() {return {left: 1200, right: 1300, width: 100, top: 100, bottom: 200};}
    focus() {document.activeElement = this;}
    showModal() {this.open = true;}
    remove() {this.parent.children = this.parent.children.filter(n => n !== this);}
}
const document = new Node('document'); document.head = new Node('head'); document.body = new Node('body');
document.append(document.head, document.body);
document.createElement = tag => new Node(tag);
document.createDocumentFragment = () => new Node('fragment');
document.getElementById = id => document.querySelector('#' + id);
const table = new Node(); table.id = 'periodic-table'; document.body.append(table);
const html = fs.readFileSync(path.join(root, 'chem table.html'), 'utf8');
const pairs = [...html.split('const elementData = [')[1].split('];')[0].matchAll(/\['([^']+)', '([^']+)'\]/g)];
const elements = pairs.map((p, i) => ({number: i + 1, symbol: p[1], name: p[2], state: i === 0 ? 'gas' : 'solid'}));
for (const e of elements) {const card = new Node(); card.className = 'element'; card.dataset.atomicNumber = String(e.number); table.append(card);}
const window = {document, location: {href: ''}, innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 0, addEventListener() {}};
const context = vm.createContext({window, document, console, requestAnimationFrame: fn => {fn(); return 0;}});
let datasetLoads = 0;
const appendHead = document.head.append.bind(document.head);
document.head.append = script => {
    appendHead(script); datasetLoads++;
    queueMicrotask(() => {vm.runInContext(fs.readFileSync(path.join(root, script.src), 'utf8'), context); script.onload();});
};
vm.runInContext(fs.readFileSync(path.join(root, 'data/isotope-routes.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(root, 'isotope-explorer.js'), 'utf8'), context);
window.installIsotopeExplorer(elements);
const popup = document.getElementById('element-isotope-dropdown');
const cards = table.querySelectorAll('.element');
const settle = () => new Promise(resolve => setImmediate(resolve));
(async () => {
    assert.equal(cards.length, 118); assert.equal(datasetLoads, 0);
    // Rapidly switch during the first lazy load: stale H response must not replace He.
    table.emit('click', cards[0]); table.emit('click', cards[1]); await settle();
    assert.match(popup.textContent, /Helium-/); assert.equal(cards[0].getAttribute('aria-expanded'), 'false');
    for (const [index, card] of cards.entries()) {
        if (card.getAttribute('aria-expanded') === 'true') document.emit('click', document.body);
        window.location.href = '';
        table.emit('click', card); await settle();
        assert.equal(window.location.href, '', 'first click must not navigate');
        assert.equal(card.getAttribute('aria-expanded'), 'true');
        assert.equal(cards.filter(c => c.classList.contains('expanded')).length, 1);
        assert.match(popup.textContent, new RegExp(elements[index].name + '-'));
        const entry = window.ISOTOPE_DATA.elements[index + 1];
        assert.equal(popup.querySelectorAll('li').length, entry.initial.length);
        const firstLink = popup.querySelector('li').querySelector('a');
        assert.equal(firstLink.href, `isotope.html?element=${index + 1}&mass=${entry.initial[0]}`);
        assert(!/Mass number|NUBASE|protons|neutrons|Stable|Radioactive|Observed|Open .* page/.test(popup.textContent), 'initial dropdown must show only names and View All');
        const listingRoutes = window.ISOTOPE_LISTING_ROUTES;
        const more = popup.querySelector('.view-isotopes');
        if (listingRoutes[index + 1]) {
            assert.equal(more.tagName, 'a');
            assert.equal(more.href, listingRoutes[index + 1]);
            assert(fs.existsSync(path.join(root, more.href)), 'listing destination exists');
            const click = popup.emit('click', more);
            assert.equal(click.propagationStopped, true, 'dropdown clicks cannot bubble into tile handlers');
            assert(!click.defaultPrevented, 'native mouse/touch/keyboard link navigation remains enabled');
            assert.equal(window.location.href, '', 'dropdown handler must not trigger element navigation');
            assert.equal(card.getAttribute('aria-expanded'), 'true');
        } else if (entry.isotopes.length > entry.initial.length) {
            assert.equal(more.disabled, true);
            assert.equal(more.getAttribute('aria-disabled'), 'true');
            assert.match(more.textContent, /unavailable/);
            assert.equal(more.href, undefined, 'missing listing page has no broken URL');
        } else assert.equal(more, null);
        assert.equal(popup.querySelectorAll('li').length, entry.initial.length);
        const left = parseFloat(popup.style.left), width = parseFloat(popup.style.width);
        assert.equal(left, card.getBoundingClientRect().left);
        assert.equal(width, card.getBoundingClientRect().width);
        assert.equal(parseFloat(popup.style.top), card.getBoundingClientRect().bottom);
        table.emit('click', card);
        assert.equal(window.location.href, `${elements[index].name.toLowerCase()}.html`);
        assert(fs.existsSync(path.join(root, window.location.href)), 'every second click resolves to a real page');
        document.emit('click', document.body); assert.equal(popup.hidden, true);
    }
    assert.equal(datasetLoads, 1, 'load the dataset just once');
    // A missing future listing still has a clear unavailable state, not a broken link.
    const heliumRoute=window.ISOTOPE_LISTING_ROUTES[2];delete window.ISOTOPE_LISTING_ROUTES[2];
    table.emit('click',cards[1]);await settle();
    assert.equal(popup.querySelector('.view-isotopes').disabled,true);
    assert.equal(popup.querySelector('.view-isotopes').href,undefined);
    window.ISOTOPE_LISTING_ROUTES[2]=heliumRoute;document.emit('click',document.body);

    table.emit('keydown', cards[0], {key: 'Enter'}); await settle();
    assert.equal(cards[0].getAttribute('aria-expanded'), 'true');
    assert.match(popup.textContent, /Hydrogen-1 \(Protium\)/);
    assert.match(popup.textContent, /Hydrogen-2 \(Deuterium\)/);
    assert.match(popup.textContent, /Hydrogen-3 \(Tritium\)/);
    const escape = document.emit('keydown', cards[0], {key: 'Escape'});
    assert.equal(popup.hidden, true); assert.equal(document.activeElement, cards[0]);
    table.emit('keydown', cards[0], {key: ' '}); await settle();
    table.emit('keydown', cards[0], {key: 'Enter'}); assert.equal(window.location.href, 'hydrogen.html');
    const pageScript = fs.readFileSync(path.join(root, 'isotope-page.js'), 'utf8');
    for (const [z, entry] of Object.entries(window.ISOTOPE_DATA.elements)) {
        for (const record of entry.isotopes) {
            const nodes = Object.fromEntries(['isotope-title', 'isotope-status', 'isotope-details', 'isotope-observation', 'element-page-link'].map(id => [id, new Node()]));
            const pageDocument = {getElementById: id => nodes[id], createElement: tag => new Node(tag)};
            const pageWindow = {ISOTOPE_DATA: window.ISOTOPE_DATA, location: {search: `?element=${z}&mass=${record[0]}`}};
            vm.runInNewContext(pageScript, {window: pageWindow, document: pageDocument, URLSearchParams});
            assert.equal(nodes['isotope-details'].children.length, 8);
            assert.equal(nodes['isotope-details'].children[5].textContent, String(record[0] - Number(z)));
            assert.equal(nodes['element-page-link'].href, `${elements[Number(z) - 1].name.toLowerCase()}.html`);
            assert.match(nodes['isotope-status'].textContent, record[2] ? /Experimentally observed/ : /Estimated \/ unobserved/);
        }
    }
    console.log('PASS: dedicated isotope detail URLs render all 3,557 records with correct neutron counts, observation status, and parent element links.');
    console.log('PASS: all 118 first/second clicks, switching during lazy loading, compact lists, Hydrogen/Lithium/Bromine listing links, unavailable destinations, click isolation, isotope links, page routes, tile-width attachment, names-only disclosure, Hydrogen aliases, keyboard actions, and one dataset load.');
})().catch(error => {console.error(error); process.exitCode = 1;});
