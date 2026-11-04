/* Shared bulk-phase model and controls. Artwork and particle animations are independent. */
window.ChemistryTemperature = (() => {
    'use strict';
    const DEFAULT = 25, MIN = -273, MAX = 6000;
    const STORAGE_KEY = 'periodic-table:temperature-c:v1';
    const NAVIGATION_PARAM = 'temperature';
    const HISTORY_KEY = '__chemistryTemperature';
    const STATES = ['solid', 'liquid', 'gas', 'unknown'];
    const COLORS = {solid: '#305080', liquid: '#236440', gas: '#943535', unknown: '#505050'};
    const ACCENTS = {solid: '#7fb6ff', liquid: '#7bd7a0', gas: '#ef9292', unknown: '#a5a5a5'};
    const records = window.ELEMENT_PHASE_DATA.elements;
    const bindings = new WeakSet();
    const subscribers = new Set();
    let currentTemperature = DEFAULT;
    let storageAvailable = true;
    let cards = [], indicators = [], inputs = [], outputs = [];
    function normalizeTemperature(value) {
        if (value === null || value === undefined || String(value).trim() === '') return DEFAULT;
        const number = Number(value);
        return Number.isFinite(number) ? Math.round(Math.max(MIN, Math.min(MAX, number))) : DEFAULT;
    }
    function readTemperature() {
        try {
            const value = localStorage.getItem(STORAGE_KEY);
            return value === null ? DEFAULT : normalizeTemperature(value);
        } catch { storageAvailable = false; return currentTemperature; }
    }
    function saveTemperature(value) {
        const temperature = normalizeTemperature(value);
        try { localStorage.setItem(STORAGE_KEY, String(temperature)); }
        catch { storageAvailable = false; /* Navigation URLs preserve it when storage is unavailable. */ }
        return temperature;
    }
    function describePhysicalState(element, temperatureC) {
        const record = typeof element === 'object' && element ? element : records[element];
        const temperature = Number(temperatureC);
        const result = (state, reason) => ({state, reason: reason || record?.note || ''});
        if (!record || temperatureC === null || temperatureC === undefined || String(temperatureC).trim() === '' || !Number.isFinite(temperature) || temperature < -273.15) return result('unknown', 'No valid temperature/phase record.');
        const finite = Number.isFinite;
        if (record.kind === 'unknown') return result('unknown');
        if (record.kind === 'no-solid-at-1atm') return finite(record.boilingC) ? result(temperature >= record.boilingC ? 'gas' : 'liquid') : result('unknown');
        if (record.kind === 'sublimation') return finite(record.sublimationC) ? result(temperature >= record.sublimationC ? 'gas' : 'solid') : result('unknown');
        if (record.kind === 'complex') return finite(record.solidBelowC) && temperature < record.solidBelowC ? result('solid') : result('unknown');
        // Extension point for a future decomposing reference form: never invent its products' phase.
        if (record.kind === 'decomposes') return finite(record.decompositionC) && temperature < record.decompositionC ? result('solid') : result('unknown');
        if (record.kind !== 'ordinary') return result('unknown', 'Unsupported transition path.');
        const melt = record.meltingC, boil = record.boilingC;
        if (finite(melt) && finite(boil) && melt >= boil) return result('unknown', 'Transition data are inconsistent at this pressure.');
        if (finite(boil) && temperature >= boil) return result('gas');
        if (finite(melt) && temperature < melt) return result('solid');
        if (finite(melt) && finite(boil)) return result('liquid');
        return result('unknown', record.note || 'A transition temperature is missing; a hotter/cooler phase cannot be established.');
    }
    function determinePhysicalState(element, temperatureC) { return describePhysicalState(element, temperatureC).state; }
    function formatTemperature(value) { return `${value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('en-US')}°C`; }
    function applyElementColor(node, state) {
        if (!STATES.includes(state)) state = 'unknown';
        STATES.forEach(name => node.classList.toggle(name, name === state));
        node.dataset.physicalState = state;
    }
    function updateElementColors() {
        const temperature = formatTemperature(currentTemperature);
        const popup = document.getElementById('element-isotope-dropdown');
        for (const {node, number, name, symbol} of cards) {
            const info = describePhysicalState(number, currentTemperature);
            if (node.dataset.physicalState !== info.state) applyElementColor(node, info.state);
            const label = info.state === 'unknown' ? 'unknown or uncertain' : info.state;
            node.setAttribute('aria-label', `${number}, ${name}, ${symbol}, ${label} at ${temperature} and approximately 1 atmosphere. ${info.reason}`.trim());
            node.title = `${label[0].toUpperCase() + label.slice(1)} at ${temperature}. ${info.reason}`.trim();
            if (node.classList.contains('expanded') && popup) popup.style.setProperty('--dropdown-color', `var(--${info.state})`);
        }
        const number = Number(document.body.dataset.elementNumber);
        if (records[number]) {
            const info = describePhysicalState(number, currentTemperature);
            document.body.dataset.physicalState = info.state;
            document.body.dataset.temperatureC = String(currentTemperature);
            document.body.style.setProperty('--selected-phase-color', COLORS[info.state]);
            document.body.style.setProperty('--selected-phase-accent', ACCENTS[info.state]);
            for (const indicator of indicators) {
                indicator.dataset.state = info.state;
                const state = info.state[0].toUpperCase() + info.state.slice(1);
                indicator.textContent = `${state} · ${temperature}`;
                indicator.title = `State at the selected temperature, approximately 1 atm. ${info.reason} Illustrations and reference-condition data remain unchanged.`;
                indicator.setAttribute('aria-label', `${state} at ${temperature}, approximately 1 atmosphere. ${info.reason}`);
            }
        }
    }
    function updateControls() {
        for (const input of inputs) {
            input.value = String(currentTemperature);
            input.setAttribute('aria-valuetext', `${currentTemperature} degrees Celsius at approximately one atmosphere`);
        }
        for (const output of outputs) output.textContent = formatTemperature(currentTemperature);
    }
    function setTemperature(value, {persist = true} = {}) {
        const next = persist ? saveTemperature(value) : normalizeTemperature(value);
        const changed = next !== currentTemperature;
        currentTemperature = next;
        updateControls();
        updateElementColors();
        if (persist) rememberTemperature();
        if (changed) {
            const detail = {temperatureC: currentTemperature, pressureAtm: 1};
            subscribers.forEach(callback => callback(detail));
            document.dispatchEvent(new CustomEvent('chemistry:temperaturechange', {detail}));
        }
        return currentTemperature;
    }
    function synchronizeTemperatureControls(root = document) {
        inputs = [...root.querySelectorAll('[data-temperature-input]')];
        outputs = [...root.querySelectorAll('[data-temperature-output], [data-temperature-display]')];
        inputs.forEach(input => {
            if (bindings.has(input)) return;
            bindings.add(input);
            input.addEventListener('input', () => setTemperature(input.value));
        });
        root.querySelectorAll('[data-temperature-reset]').forEach(button => {
            if (bindings.has(button)) return;
            bindings.add(button);
            button.addEventListener('click', () => setTemperature(DEFAULT));
        });
        updateControls();
    }
    function initialize() {
        cards = [...document.querySelectorAll('#periodic-table .element[data-atomic-number]')].map(node => ({
            node, number: Number(node.dataset.atomicNumber),
            name: node.querySelector('.element-name')?.textContent || records[node.dataset.atomicNumber]?.name || '',
            symbol: node.querySelector('.element-symbol')?.textContent || records[node.dataset.atomicNumber]?.symbol || ''
        }));
        indicators = [...document.querySelectorAll('[data-phase-indicator]')];
        synchronizeTemperatureControls();
        // A file URL can have separate storage for each HTML file. Carry the
        // selected temperature on internal links as well as using localStorage.
        const navigationValue = navigationTemperature();
        setTemperature(navigationValue === null ? readTemperature() : navigationValue, {persist: navigationValue !== null});
    }
    currentTemperature = readTemperature();
    function needsNavigationFallback() { return window.location?.protocol === 'file:' || !storageAvailable; }
    function navigationTemperature() {
        const value = window.location?.search ? new URLSearchParams(window.location.search).get(NAVIGATION_PARAM) : null;
        return value !== null && value.trim() !== '' && Number.isFinite(Number(value)) ? normalizeTemperature(value) : null;
    }
    function rememberTemperature() {
        if (!needsNavigationFallback() || !window.location?.href || !window.history?.replaceState) return;
        try {
            const url = new URL(window.location.href);
            url.searchParams.set(NAVIGATION_PARAM, String(currentTemperature));
            window.history.replaceState({...window.history.state, [HISTORY_KEY]: currentTemperature}, '', url.href);
        } catch { /* Carried links and the live page still work without History access. */ }
    }
    function prepareNavigationUrl(href) {
        let result = href;
        if (needsNavigationFallback() && window.location?.href) {
            result = temperatureNavigationUrl(href);
        }
        return window.ChemistryAnimations?.prepareNavigationUrl(result) ?? result;
    }
    function temperatureNavigationUrl(href) {
        const destination = new URL(href, window.location.href);
        const source = new URL(window.location.href);
        if (destination.protocol !== source.protocol || destination.host !== source.host || !destination.pathname.endsWith('.html')) return href;
        if (source.protocol === 'file:' && destination.pathname.slice(0, destination.pathname.lastIndexOf('/')) !== source.pathname.slice(0, source.pathname.lastIndexOf('/'))) return href;
        if (destination.pathname === source.pathname && destination.search === source.search) return href;
        destination.searchParams.set(NAVIGATION_PARAM, String(currentTemperature));
        return destination.href;
    }
    function preserveNavigationTemperature(event) {
        const link = event.target.closest?.('a[href]');
        if (!link || link.hasAttribute('download')) return;
        link.href = prepareNavigationUrl(link.href);
    }
    for (const type of ['click', 'auxclick', 'contextmenu']) {
        document.addEventListener(type, preserveNavigationTemperature, {capture: true});
    }
    window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) setTemperature(event.newValue === null ? DEFAULT : event.newValue, {persist: false});
    });
    function restoreTemperature(event) {
        const stored = readTemperature();
        let value = stored;
        if (needsNavigationFallback()) {
            const saved = window.history?.state?.[HISTORY_KEY];
            value = typeof saved === 'number' && Number.isFinite(saved) ? saved
                : event?.type === 'popstate' ? navigationTemperature() ?? stored : currentTemperature;
        }
        setTemperature(value, {persist: false});
    }
    window.addEventListener('pageshow', restoreTemperature);
    window.addEventListener('popstate', restoreTemperature);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
    else initialize();
    return {
        DEFAULT, MIN, MAX, STORAGE_KEY, COLORS, HISTORY_KEY,
        readTemperature, saveTemperature, normalizeTemperature,
        determinePhysicalState, describePhysicalState, applyElementColor,
        updateElementColors, synchronizeTemperatureControls, setTemperature,
        getTemperature: () => currentTemperature, prepareNavigationUrl,
        subscribe(callback) { subscribers.add(callback); return () => subscribers.delete(callback); }
    };
})();
