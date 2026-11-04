/* One dedicated URL per isotope; all scientific values use the unchanged dataset. */
(() => {
    'use strict';
    const names = ["Hydrogen", "Helium", "Lithium", "Beryllium", "Boron", "Carbon", "Nitrogen", "Oxygen", "Fluorine", "Neon", "Sodium", "Magnesium", "Aluminium", "Silicon", "Phosphorus", "Sulfur", "Chlorine", "Argon", "Potassium", "Calcium", "Scandium", "Titanium", "Vanadium", "Chromium", "Manganese", "Iron", "Cobalt", "Nickel", "Copper", "Zinc", "Gallium", "Germanium", "Arsenic", "Selenium", "Bromine", "Krypton", "Rubidium", "Strontium", "Yttrium", "Zirconium", "Niobium", "Molybdenum", "Technetium", "Ruthenium", "Rhodium", "Palladium", "Silver", "Cadmium", "Indium", "Tin", "Antimony", "Tellurium", "Iodine", "Xenon", "Caesium", "Barium", "Lanthanum", "Cerium", "Praseodymium", "Neodymium", "Promethium", "Samarium", "Europium", "Gadolinium", "Terbium", "Dysprosium", "Holmium", "Erbium", "Thulium", "Ytterbium", "Lutetium", "Hafnium", "Tantalum", "Tungsten", "Rhenium", "Osmium", "Iridium", "Platinum", "Gold", "Mercury", "Thallium", "Lead", "Bismuth", "Polonium", "Astatine", "Radon", "Francium", "Radium", "Actinium", "Thorium", "Protactinium", "Uranium", "Neptunium", "Plutonium", "Americium", "Curium", "Berkelium", "Californium", "Einsteinium", "Fermium", "Mendelevium", "Nobelium", "Lawrencium", "Rutherfordium", "Dubnium", "Seaborgium", "Bohrium", "Hassium", "Meitnerium", "Darmstadtium", "Roentgenium", "Copernicium", "Nihonium", "Flerovium", "Moscovium", "Livermorium", "Tennessine", "Oganesson"];
    const params = new URLSearchParams(window.location.search);
    const z = Number(params.get('element'));
    const mass = Number(params.get('mass'));
    const status = document.getElementById('isotope-status');
    const entry = window.ISOTOPE_DATA?.elements[z];
    const record = Number.isInteger(z) && Number.isInteger(mass) && entry?.isotopes.find(row => row[0] === mass);
    if (!record || !names[z - 1]) {
        status.textContent = 'This isotope is not available in the bundled evaluation. Choose an isotope from the periodic table.';
        return;
    }
    const alias = z === 1 ? {1: 'Protium', 2: 'Deuterium', 3: 'Tritium'}[mass] : null;
    const name = `${names[z - 1]}-${mass}${alias ? ` (${alias})` : ''}`;
    document.title = `${name} — Isotope details`;
    document.getElementById('isotope-title').textContent = name;
    status.textContent = record[2] ? 'Experimentally observed in NUBASE2020' : 'Estimated / unobserved in NUBASE2020';
    const stability = record[2] ? {
        stable: 'Stable', radioactive: 'Radioactive', 'particle-unstable': 'Particle-unstable', unknown: 'Not determined'
    }[record[1]] : 'Not experimentally established';
    const details = document.getElementById('isotope-details');
    for (const [label, value] of [['Mass number', mass], ['Protons', z], ['Neutrons', mass - z], ['Stability', stability]]) {
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = value;
        details.append(term, description);
    }
    document.getElementById('isotope-observation').textContent = record[2]
        ? 'This ground-state isotope has a recorded experimental discovery in the evaluation.'
        : 'This entry is a theoretical extrapolation from neighboring nuclei, not an experimentally observed discovery in this evaluation. Later discoveries are outside this dataset.';
    window.ISOTOPE_PAGE = {number:z,mass,record,name,stability};
    const link = document.getElementById('element-page-link');
    link.href = `${names[z - 1].toLowerCase()}.html`;
    link.textContent = `Open ${names[z - 1]} page`;
    link.hidden = false;
})();
