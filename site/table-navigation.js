/* Locate an existing tile without activating it or changing isotope dropdown behavior. */
(() => {
    const form = document.querySelector('[data-table-search]');
    if (!form) return;
    form.addEventListener('submit', event => {
        event.preventDefault();
        const query = document.getElementById('element-search').value.trim().toLowerCase();
        const cards = [...document.querySelectorAll('#periodic-table .element')];
        const name = card => card.querySelector('.element-name').textContent.toLowerCase();
        const symbol = card => card.querySelector('.element-symbol').textContent.toLowerCase();
        const card = query && (cards.find(card => card.dataset.atomicNumber === query || name(card) === query || symbol(card) === query) || cards.find(card => name(card).startsWith(query)));
        const status = document.querySelector('[data-table-search-status]');
        if (!card) { status.textContent = query ? 'No matching element.' : 'Enter an element name, symbol or atomic number.'; return; }
        card.focus({preventScroll: true});
        card.scrollIntoView({block: 'center', inline: 'center'});
        status.textContent = `Found ${card.querySelector('.element-name').textContent}.`;
    });
})();
