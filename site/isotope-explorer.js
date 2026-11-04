/* Shared interaction for all 118 tiles. Data loads once, only when first requested. */
window.installIsotopeExplorer = function (elements) {
    'use strict';
    const table = document.getElementById('periodic-table');
    const popup = document.createElement('div');
    popup.id = 'element-isotope-dropdown';
    popup.className = 'hydrogen-isotopes isotope-dropdown';
    popup.hidden = true;
    popup.setAttribute('role', 'region');
    document.body.append(popup);
    let active = null;
    let loadPromise;
    // Only publish routes for isotope listing pages that actually exist.
    const isotopeListings = window.ISOTOPE_LISTING_ROUTES || {1: 'hydrogen-isotopes.html', 3: 'lithium-isotopes.html', 35: 'bromine-isotopes.html'};
    let positionFrame = 0;
    const cards = [...table.querySelectorAll('.element')];
    cards.forEach(card => {
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-expanded', 'false');
        card.setAttribute('aria-controls', popup.id);
        card.setAttribute('aria-keyshortcuts', 'Enter Space Escape');
    });
    function loadData() {
        if (window.ISOTOPE_DATA) return Promise.resolve(window.ISOTOPE_DATA);
        if (!loadPromise) {
            loadPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'data/isotopes.js';
                script.onload = () => window.ISOTOPE_DATA ? resolve(window.ISOTOPE_DATA) : reject(new Error('Missing isotope dataset'));
                script.onerror = () => { script.remove(); reject(new Error('Could not load isotope dataset')); };
                document.head.append(script);
            }).catch(error => { loadPromise = undefined; throw error; });
        }
        return loadPromise;
    }
    function positionPopup() {
        if (!active || popup.hidden) return;
        const rect = active.getBoundingClientRect();
        // Match the visible tile, including its existing zoom, and stay beneath it.
        popup.style.width = `${rect.width}px`;
        popup.style.left = `${rect.left + window.scrollX}px`;
        popup.style.top = `${rect.bottom + window.scrollY}px`;
        popup.style.fontSize = `${rect.width * 0.13}px`;
    }
    function schedulePosition() {
        if (positionFrame) return;
        positionFrame = requestAnimationFrame(() => { positionFrame = 0; positionPopup(); });
    }
    function closeDropdown() {
        if (active) {
            active.classList.remove('expanded');
            active.setAttribute('aria-expanded', 'false');
        }
        active = null;
        popup.hidden = true;
        popup.replaceChildren();
    }
    function isotopeName(element, mass) {
        const alias = element.number === 1 ? {1: 'Protium', 2: 'Deuterium', 3: 'Tritium'}[mass] : null;
        return `${element.name}-${mass}${alias ? ` (${alias})` : ''}`;
    }
    function renderDropdown(element, entry) {
        popup.replaceChildren();
        popup.setAttribute('aria-label', `${element.name} isotopes`);
        popup.setAttribute('aria-busy', 'false');
        const list = document.createElement('ul');
        list.className = 'isotope-options';
        const records = entry.initial.slice(0, 3).map(mass => entry.isotopes.find(r => r[0] === mass));
        const fragment = document.createDocumentFragment();
        for (const record of records) {
            const row = document.createElement('li');
            const link = document.createElement('a');
            link.href = `isotope.html?element=${element.number}&mass=${record[0]}`;
            link.textContent = isotopeName(element, record[0]);
            if (!record[2]) {
                link.title = 'Estimated / unobserved in NUBASE2020';
                link.setAttribute('aria-label', `${link.textContent}, estimated / unobserved in NUBASE2020`);
            }
            row.append(link);
            fragment.append(row);
        }
        list.append(fragment);
        popup.append(list);
        if (isotopeListings[element.number] || entry.isotopes.length > entry.initial.length) {
            const destination = isotopeListings[element.number];
            const more = document.createElement(destination ? 'a' : 'button');
            if (destination) more.href = destination;
            else {
                more.type = 'button';
                more.disabled = true;
                more.setAttribute('aria-disabled', 'true');
                more.title = `${element.name} isotope listing page is not available yet.`;
            }
            more.className = 'view-isotopes';
            more.textContent = destination ? 'View All' : 'View All (unavailable)';
            popup.append(more);
        }
        positionPopup();
    }
    async function openDropdown(card) {
        closeDropdown();
        active = card;
        card.classList.add('expanded');
        card.setAttribute('aria-expanded', 'true');
        popup.hidden = false;
        popup.style.setProperty('--dropdown-color', `var(--${card.dataset.physicalState || elements[Number(card.dataset.atomicNumber) - 1].state})`);
        popup.replaceChildren();
        popup.setAttribute('aria-busy', 'true');
        positionPopup();
        const element = elements[Number(card.dataset.atomicNumber) - 1];
        try {
            const data = await loadData();
            if (active !== card) return;
            renderDropdown(element, data.elements[element.number]);
        } catch {
            if (active !== card) return;
            popup.setAttribute('aria-busy', 'false');
            popup.textContent = 'Isotope data could not load. Close and reopen this element to retry.';
            positionPopup();
        }
    }
    function activate(card) {
        if (active === card) {
            const element = elements[Number(card.dataset.atomicNumber) - 1];
            const destination = `${element.name.toLowerCase()}.html`;
            window.location.href = window.ChemistryTemperature?.prepareNavigationUrl(destination) ?? destination;
        } else openDropdown(card);
    }
    // Keep native anchor navigation while isolating dropdown clicks from tile handlers.
    popup.addEventListener('click', event => event.stopPropagation());
    table.addEventListener('click', event => {
        const card = event.target.closest('.element');
        if (card) activate(card);
    });
    table.addEventListener('keydown', event => {
        const card = event.target.closest('.element');
        if (!card || event.repeat) return;
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(card); }
        if (event.key === 'ArrowDown' && card === active) {
            event.preventDefault(); popup.querySelector('a')?.focus();
        }
    });
    document.addEventListener('click', event => {
        if (!event.target.closest('.element') && !popup.contains(event.target)) closeDropdown();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && active) {
            const card = active;
            closeDropdown();
            card.focus({preventScroll: true});
        }
    });
    window.addEventListener('resize', schedulePosition);
    window.addEventListener('scroll', event => {
        if (active && !popup.contains(event.target)) schedulePosition();
    }, true);
    // Track the existing tile zoom so the dropdown remains attached throughout.
    let zoomFrame = 0;
    let zoomUntil = 0;
    table.addEventListener('transitionrun', event => {
        if (event.target !== active || event.propertyName !== 'transform') return;
        zoomUntil = performance.now() + 250;
        if (zoomFrame) return;
        function trackZoom() {
            positionPopup();
            zoomFrame = active && performance.now() < zoomUntil ? requestAnimationFrame(trackZoom) : 0;
        }
        zoomFrame = requestAnimationFrame(trackZoom);
    });
    // Reposition after the existing tile zoom finishes.
    table.addEventListener('transitionend', event => { if (event.target === active) positionPopup(); });
};
