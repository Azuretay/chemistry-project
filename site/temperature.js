/* Shared bulk-phase model and controls. Artwork and particle animations are independent. */
window.ChemistryTemperature = (() => {
    'use strict';
    const DEFAULT = 25, MIN = -273.15, MAX = 6000;
    const STORAGE_KEY = 'periodic-table:temperature-c:v1';
    const UNIT_KEY = 'periodic-table:temperature-unit:v1';
    const UNIT_PARAM = 'temperatureUnit', UNIT_HISTORY_KEY = '__chemistryTemperatureUnit';
    const UNITS = {
        C: {symbol: '°C', name: 'degrees Celsius', scale: 1, offset: 0, min: MIN},
        F: {symbol: '°F', name: 'degrees Fahrenheit', scale: 1.8, offset: 32, min: -459.67},
        K: {symbol: 'K', name: 'kelvin', scale: 1, offset: 273.15, min: 0}
    };
    const DEFAULT_PRESSURE = 1, PRESSURE_KEY = 'periodic-table:pressure-atm:v1';
    const PRESSURE_PARAM = 'pressure', PRESSURE_HISTORY_KEY = '__chemistryPressure';
    const UNAVAILABLE = 'Phase unavailable at these conditions';
    const NAVIGATION_PARAM = 'temperature';
    const HISTORY_KEY = '__chemistryTemperature';
    const STATES = ['solid', 'liquid', 'gas', 'supercritical', 'unknown'];
    const COLORS = Object.fromEntries(STATES.map(state => [state, `var(--${state})`]));
    const records = window.ELEMENT_PHASE_DATA.elements;
    const bindings = new WeakSet();
    const subscribers = new Set();
    let currentTemperature = DEFAULT;
    let currentPressure = DEFAULT_PRESSURE;
    let currentUnit = 'C';
    let storageAvailable = true;
    let cards = [], indicators = [], inputs = [], outputs = [];
    const phaseLists = new WeakMap();
    let validationStatus, tableSummary, selectedCard;
    let unitSelect, temperatureLabel, temperatureHelp;
    function parseUnit(value) { return Object.hasOwn(UNITS, value) ? value : null; }
    function parseNumber(value) {
        if (typeof value !== 'string' && typeof value !== 'number') return null;
        const number = String(value).trim() === '' ? NaN : Number(value);
        return Number.isFinite(number) ? number : null;
    }
    function parseTemperature(value) {
        const number = parseNumber(value);
        return number !== null && number >= MIN ? number : null;
    }
    function parsePressure(value) {
        const number = parseNumber(value);
        return number !== null && number > 0 ? number : null;
    }
    function normalizeTemperature(value) { return parseTemperature(value) ?? DEFAULT; }
    function readStored(key, parse, fallback, current) {
        try { return parse(localStorage.getItem(key)) ?? fallback; }
        catch { storageAvailable = false; return current; }
    }
    function readTemperature() { return readStored(STORAGE_KEY, parseTemperature, DEFAULT, currentTemperature); }
    function readPressure() { return readStored(PRESSURE_KEY, parsePressure, DEFAULT_PRESSURE, currentPressure); }
    function readUnit() { return readStored(UNIT_KEY, parseUnit, 'C', currentUnit); }
    function saveValue(key, value) {
        try { localStorage.setItem(key, String(value)); }
        catch { storageAvailable = false; /* Navigation URLs preserve the conditions. */ }
    }
    function saveTemperature(value) {
        const temperature = normalizeTemperature(value);
        saveValue(STORAGE_KEY, temperature);
        return temperature;
    }
    function describePhysicalState(element, temperatureC, pressureAtm = DEFAULT_PRESSURE) {
        const temperature = parseTemperature(temperatureC);
        const pressure = parsePressure(pressureAtm);
        if (temperature === null || pressure === null) {
            return {state: 'unknown', evidence: 'Unavailable', reason: 'Enter a valid temperature and positive absolute pressure.'};
        }
        const phaseModels = window.ChemistryPhaseModels;
        const modeled = phaseModels?.usesModelAtReferencePressure(element)
            ? phaseModels.predict(element, temperature, pressure)
            : null;
        if (modeled && (pressure !== DEFAULT_PRESSURE || modeled.state !== 'unknown' || modeled.label)) return modeled;
        const referenceLimit = phaseModels?.referenceUpperC(element);
        if (pressure === DEFAULT_PRESSURE && temperature <= (referenceLimit ?? MAX)) {
            const info = referencePhase(element, temperature);
            return {...info, evidence: info.state === 'unknown' ? 'Unavailable' : 'Model-based · 1 atm reference data'};
        }
        return modeled ?? phaseModels?.predict(element, temperature, pressure) ?? {
            state: 'unknown', evidence: 'Unavailable',
            reason: pressure === DEFAULT_PRESSURE ? 'Outside the 1 atm reference range.' : 'No validated pressure-dependent data for this element.'
        };
    }
    function referencePhase(element, temperature) {
        const record = typeof element === 'object' && element ? element : records[element];
        const result = (state, reason) => ({state, reason: reason || record?.note || ''});
        if (!record) return result('unknown', 'No valid temperature/phase record.');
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
    function determinePhysicalState(element, temperatureC, pressureAtm) { return describePhysicalState(element, temperatureC, pressureAtm).state; }
    function formatNumber(value) { return String(value).replace(/^-/, '−'); }
    function displayTemperature(celsius) {
        const {scale, offset, min} = UNITS[currentUnit];
        if (celsius === MIN) return min;
        if (currentUnit === 'C') return celsius;
        const converted = celsius * scale + offset;
        // Avoid displaying binary floating-point artifacts from unit conversion.
        return Number(converted.toPrecision(15));
    }
    function parseDisplayedTemperature(raw) {
        const value = parseNumber(raw);
        const {scale, offset, min} = UNITS[currentUnit];
        if (value === null || value < min) return null;
        if (value === min) return MIN;
        if (currentUnit === 'C') return value;
        return parseTemperature(Number(((value - offset) / scale).toPrecision(15)));
    }
    function formatTemperature(value) {
        return `${formatNumber(displayTemperature(value))}${currentUnit === 'K' ? ' ' : ''}${UNITS[currentUnit].symbol}`;
    }
    function minimumTemperatureMessage() {
        const unit = UNITS[currentUnit];
        return `Enter a temperature at or above ${formatNumber(unit.min)} ${unit.symbol}.`;
    }
    function phaseLabel(info) {
        return info.label ?? ({unknown: UNAVAILABLE, supercritical: 'Supercritical fluid'})[info.state] ??
            info.state[0].toUpperCase() + info.state.slice(1);
    }
    function attachPhaseList(indicator) {
        const doc = indicator.ownerDocument;
        if (!doc) return indicator;
        const details = doc.createElement('details');
        details.className = 'phase-picker';
        const summary = doc.createElement('summary');
        summary.className = indicator.className;
        summary.dataset.phaseIndicator = '';
        summary.setAttribute('aria-live', 'polite');
        summary.textContent = indicator.textContent;
        const list = doc.createElement('ul');
        list.className = 'phase-picker-list';
        const rows = [
            ['solid', 'Solid'],
            ['liquid', 'Liquid'],
            ['gas', 'Gas'],
            ['supercritical', 'Supercritical fluid'],
            ['plasma', 'Plasma (outside the equilibrium phase model)']
        ].map(([state, name]) => {
            const row = doc.createElement('li');
            row.textContent = name;
            list.append(row);
            return {state, name, row};
        });
        details.append(summary, list);
        if (indicator.tagName === 'LI') {
            indicator.removeAttribute('data-phase-indicator');
            indicator.removeAttribute('aria-live');
            indicator.className = 'phase-picker-item';
            indicator.replaceChildren(details);
        } else {
            indicator.replaceWith(details);
        }
        phaseLists.set(summary, rows);
        return summary;
    }
    function applyElementColor(node, state) {
        if (!STATES.includes(state)) state = 'unknown';
        STATES.forEach(name => node.classList.toggle(name, name === state));
        node.dataset.physicalState = state;
    }
    function updateElementColors() {
        const temperature = formatTemperature(currentTemperature);
        const conditions = `${temperature} · ${currentPressure} atm`;
        const popup = document.getElementById('element-isotope-dropdown');
        for (const {node, number, name, symbol} of cards) {
            const info = describePhysicalState(number, currentTemperature, currentPressure);
            if (node.dataset.physicalState !== info.state) applyElementColor(node, info.state);
            const summary = `${phaseLabel(info)} · ${conditions} · ${info.evidence}`;
            node.dataset.phaseSummary = summary;
            node.setAttribute('aria-label', `${number}, ${name}, ${symbol}. ${summary}. ${info.reason ?? ''}`.trim());
            node.title = `${summary}. ${info.reason ?? ''}`.trim();
            if (node.classList.contains('expanded') && popup) {
                popup.style.setProperty('--dropdown-color', `var(--${info.state})`);
            }
        }
        if (selectedCard) updateTableSummary();
        const number = Number(document.body.dataset.elementNumber);
        if (records[number]) {
            const info = describePhysicalState(number, currentTemperature, currentPressure);
            document.body.dataset.physicalState = info.state;
            document.body.dataset.temperatureC = String(currentTemperature);
            document.body.dataset.pressureAtm = String(currentPressure);
            document.body.style.setProperty('--selected-phase-color', COLORS[info.state]);
            document.body.style.setProperty('--selected-phase-accent', `var(--${info.state}-accent)`);
            document.body.style.setProperty('--calculated-phase-color', COLORS[info.state]);
            document.body.style.setProperty('--calculated-phase-accent', `var(--${info.state}-accent)`);
            for (const indicator of indicators) {
                indicator.dataset.state = info.state;
                indicator.textContent = `${phaseLabel(info)} · ${conditions} · ${info.evidence}`;
                indicator.title = info.reason ?? '';
                for (const {state, name, row} of phaseLists.get(indicator) ?? []) {
                    row.textContent = state === info.state ? `${name} (current)` : name;
                }
            }
        }
    }
    function updateControls(editing) {
        const unit = UNITS[currentUnit];
        if (unitSelect) unitSelect.value = currentUnit;
        if (temperatureLabel) temperatureLabel.textContent = `Temperature (${unit.symbol})`;
        if (temperatureHelp) temperatureHelp.textContent = `${minimumTemperatureMessage()} The slider extends to include temperatures above ${formatTemperature(MAX)}.`;
        for (const input of inputs) {
            const kind = input.dataset.conditionKind;
            const pressure = kind === 'pressure';
            const value = pressure ? currentPressure : currentTemperature;
            if (input.type === 'number') {
                if (!pressure) input.min = String(unit.min);
                if (input !== editing) {
                    input.value = String(pressure ? value : displayTemperature(value));
                    input.setCustomValidity('');
                    input.removeAttribute('aria-invalid');
                }
                continue;
            }
            // Extend the temperature slider to include larger numeric entries.
            input.min = String(MIN);
            input.max = String(Math.max(MAX, value));
            input.value = String(value);
            input.setAttribute('aria-label', `Temperature slider (${unit.name})`);
            input.setAttribute('aria-valuetext', `${displayTemperature(value)} ${unit.name}`);
        }
        for (const output of outputs) {
            output.textContent = 'pressureDisplay' in output.dataset ? `${currentPressure} atm` : formatTemperature(currentTemperature);
        }
    }
    function setUnit(unit, {persist = true} = {}) {
        currentUnit = unit;
        if (persist) {
            saveValue(UNIT_KEY, unit);
            rememberTemperature();
        }
        updateControls();
        if (validationStatus) validationStatus.textContent = '';
        updateElementColors();
    }
    function setConditions(temperature, pressure, {persist = true, editing} = {}) {
        const changed = temperature !== currentTemperature || pressure !== currentPressure;
        currentTemperature = temperature;
        currentPressure = pressure;
        if (persist) {
            saveValue(STORAGE_KEY, temperature);
            saveValue(PRESSURE_KEY, pressure);
            rememberTemperature();
        }
        updateControls(editing);
        if (!editing && validationStatus) validationStatus.textContent = '';
        updateElementColors();
        if (changed) {
            const detail = {temperatureC: temperature, pressureAtm: pressure};
            subscribers.forEach(callback => callback(detail));
            document.dispatchEvent(new CustomEvent('chemistry:temperaturechange', {detail}));
        }
    }
    function setTemperature(value, options) {
        const next = parseTemperature(value);
        if (next !== null) setConditions(next, currentPressure, options);
        return currentTemperature;
    }
    function setPressure(value, options) {
        const next = parsePressure(value);
        if (next !== null) setConditions(currentTemperature, next, options);
        return currentPressure;
    }
    function bindConditionInput(input, kind) {
        input.dataset.conditionKind = kind;
        if (bindings.has(input)) return;
        bindings.add(input);
        const pressure = kind === 'pressure';
        const set = pressure ? setPressure : setTemperature;
        if (input.type !== 'number') {
            const setFromSlider = value => {
                setTemperature(Number(value.toFixed(2)));
            };
            input.addEventListener('input', () => setFromSlider(Number(input.value)));
            input.addEventListener('keydown', event => {
                const direction = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
                if (!direction) return;
                event.preventDefault();
                const value = Number(input.value) + direction;
                setFromSlider(Math.min(Number(input.max), Math.max(Number(input.min), value)));
            });
            return;
        }
        const parse = pressure ? parsePressure : parseDisplayedTemperature;
        const message = pressure ? () => 'Enter a positive pressure in atmospheres.' : minimumTemperatureMessage;
        const validate = () => {
            const value = parse(input.value);
            input.setCustomValidity(value === null ? message() : '');
            if (value === null) input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
            return value;
        };
        input.addEventListener('input', () => {
            const value = validate();
            if (value !== null) {
                set(value, {editing: input});
                if (validationStatus) validationStatus.textContent = '';
            }
        });
        input.addEventListener('blur', () => {
            const value = validate();
            if (value === null && validationStatus) validationStatus.textContent = message() + ' The previous value is still in use.';
        });
        input.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                if (validate() === null) input.reportValidity();
                else input.blur();
            }
        });
    }
    function synchronizeTemperatureControls(root = document) {
        const temperatureInputs = [...root.querySelectorAll('[data-temperature-input]'), ...root.querySelectorAll('[data-temperature-number]')];
        const pressureInputs = root.querySelectorAll('[data-pressure-number]');
        inputs = [...temperatureInputs, ...pressureInputs];
        outputs = [...root.querySelectorAll('[data-temperature-output], [data-temperature-display]'), ...root.querySelectorAll('[data-pressure-display]')];
        validationStatus = root.querySelector?.('[data-condition-error]');
        unitSelect = root.querySelector?.('[data-temperature-unit]');
        temperatureLabel = root.querySelector?.('[data-temperature-label]');
        temperatureHelp = root.querySelector?.('[data-temperature-help]');
        if (unitSelect && !bindings.has(unitSelect)) {
            bindings.add(unitSelect);
            unitSelect.addEventListener('change', event => {
                const unit = parseUnit(event.target.value);
                if (unit) setUnit(unit);
            });
        }
        temperatureInputs.forEach(input => bindConditionInput(input, 'temperature'));
        pressureInputs.forEach(input => bindConditionInput(input, 'pressure'));
        root.querySelectorAll('[data-temperature-reset]').forEach(button => {
            if (bindings.has(button)) return;
            bindings.add(button);
            button.addEventListener('click', () => setConditions(DEFAULT, DEFAULT_PRESSURE));
        });
        updateControls();
    }
    function updateTableSummary() {
        const name = selectedCard.querySelector('.element-name').textContent;
        tableSummary.textContent = `${name} · ${selectedCard.dataset.phaseSummary}`;
        tableSummary.hidden = false;
    }
    function initialize() {
        tableSummary = document.getElementById('table-phase-summary');
        if (tableSummary) {
            const table = document.getElementById('periodic-table');
            for (const eventType of ['focusin', 'click']) {
                table.addEventListener(eventType, event => {
                    const card = event.target.closest('.element[data-atomic-number]');
                    if (card) {
                        selectedCard = card;
                        updateTableSummary();
                    }
                });
            }
        }
        cards = [...document.querySelectorAll('#periodic-table .element[data-atomic-number]')].map(node => ({
            node, number: Number(node.dataset.atomicNumber),
            name: node.querySelector('.element-name')?.textContent || records[node.dataset.atomicNumber]?.name || '',
            symbol: node.querySelector('.element-symbol')?.textContent || records[node.dataset.atomicNumber]?.symbol || ''
        }));
        indicators = [...document.querySelectorAll('[data-phase-indicator]')].map(attachPhaseList);
        const unit = navigationValue(UNIT_PARAM, parseUnit);
        currentUnit = unit ?? readUnit();
        if (unit !== null) saveValue(UNIT_KEY, unit);
        synchronizeTemperatureControls();
        // A file URL can have separate storage for each HTML file. Carry the
        // selected conditions on internal links as well as using localStorage.
        const temperature = navigationValue(NAVIGATION_PARAM, parseTemperature);
        const pressure = navigationValue(PRESSURE_PARAM, parsePressure);
        setConditions(temperature ?? readTemperature(), pressure ?? readPressure(), {
            persist: temperature !== null || pressure !== null || unit !== null
        });
    }
    currentTemperature = readTemperature();
    currentPressure = readPressure();
    function needsNavigationFallback() { return window.location?.protocol === 'file:' || !storageAvailable; }
    function navigationValue(param, parse) {
        return parse(window.location?.search ? new URLSearchParams(window.location.search).get(param) : null);
    }
    function rememberTemperature() {
        if (!needsNavigationFallback() || !window.location?.href || !window.history?.replaceState) return;
        try {
            const url = new URL(window.location.href);
            url.searchParams.set(NAVIGATION_PARAM, String(currentTemperature));
            url.searchParams.set(PRESSURE_PARAM, String(currentPressure));
            if (currentUnit === 'C') url.searchParams.delete(UNIT_PARAM);
            else url.searchParams.set(UNIT_PARAM, currentUnit);
            window.history.replaceState({...window.history.state, [HISTORY_KEY]: currentTemperature, [PRESSURE_HISTORY_KEY]: currentPressure, [UNIT_HISTORY_KEY]: currentUnit}, '', url.href);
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
        destination.searchParams.set(PRESSURE_PARAM, String(currentPressure));
        if (currentUnit === 'C') destination.searchParams.delete(UNIT_PARAM);
        else destination.searchParams.set(UNIT_PARAM, currentUnit);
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
        const options = {persist: false};
        if (event.key === UNIT_KEY || event.key === null) setUnit(parseUnit(event.newValue) ?? 'C', options);
        if (event.key === null) setConditions(DEFAULT, DEFAULT_PRESSURE, options);
        if (event.key === STORAGE_KEY) setTemperature(parseTemperature(event.newValue) ?? DEFAULT, options);
        if (event.key === PRESSURE_KEY) setPressure(parsePressure(event.newValue) ?? DEFAULT_PRESSURE, options);
    });
    function restoreTemperature(event) {
        const restore = (key, param, parse, read, current) => {
            if (!needsNavigationFallback()) return read();
            return parse(window.history?.state?.[key]) ??
                (event?.type === 'popstate' ? navigationValue(param, parse) ?? read() : current);
        };
        currentUnit = restore(UNIT_HISTORY_KEY, UNIT_PARAM, parseUnit, readUnit, currentUnit);
        setConditions(
            restore(HISTORY_KEY, NAVIGATION_PARAM, parseTemperature, readTemperature, currentTemperature),
            restore(PRESSURE_HISTORY_KEY, PRESSURE_PARAM, parsePressure, readPressure, currentPressure),
            {persist: false}
        );
    }
    window.addEventListener('pageshow', restoreTemperature);
    window.addEventListener('popstate', restoreTemperature);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
    else initialize();
    return {
        DEFAULT, MIN, MAX, STORAGE_KEY, COLORS, HISTORY_KEY, PRESSURE_KEY,
        readTemperature, saveTemperature, normalizeTemperature,
        determinePhysicalState, describePhysicalState, applyElementColor,
        updateElementColors, synchronizeTemperatureControls, setTemperature,
        getTemperature: () => currentTemperature, getPressure: () => currentPressure, setPressure, prepareNavigationUrl,
        subscribe(callback) { subscribers.add(callback); return () => subscribers.delete(callback); }
    };
})();
