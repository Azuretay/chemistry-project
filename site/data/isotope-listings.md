# Shared isotope listing pages

There is now a listing route for every element. The existing Hydrogen, Lithium and Bromine listings are preserved unchanged. Beryllium did not previously have a listing file and is included among the 115 newly generated pages.

The new pages contain **3,291 experimentally observed ground-state isotope cards** from the unchanged NUBASE2020 dataset. The three existing listings contain the other 48 observed records, for **3,339** total. The list is explicitly versioned to the evaluation's October 30, 2020 cutoff; it is not a claim to include discoveries after that date. Unobserved estimates are excluded from these listings. Isotope details still use the existing `isotope.html?element=Z&mass=A` renderer, which can distinguish both observed and estimated records.

## Presentation and accessibility

`templates/element-isotopes.html` and `element-isotopes.css` reuse Hydrogen's existing two-column card geometry, spacing, typography and mobile single-column breakpoint. Each card has the name, nuclear symbol, proton/neutron/neutral-electron counts, the exact dataset stability classification and a miniature model. Radioactive and particle-unstable cards receive restrained pink-purple backgrounds/glows; unknown stability is explicitly labeled rather than inferred. No natural-abundance values are invented or inferred from stability. Existing custom backgrounds are untouched; new listings use a neutral dark background.

Cards are native links, with visible keyboard focus. Atom models are stationary until hover or keyboard focus. Reduced-motion disables rotation, glow animation and transitions inherited from the reference. The current shared temperature variables supply state accents; isotope nuclear-stability labels never change with temperature.

`element-isotopes.js` uses source-derived shell populations compiled into each page. A neutral model always contains Z protons, Z electrons and A−Z neutrons. These are simplified educational composition diagrams, not literal quantum orbitals or claims of enduring neutral atoms for unbound nuclei. Heavy-element configurations retain the source's theoretical-status note.

To avoid thousands of live particle nodes on long pages, IntersectionObserver creates only nearby models and removes offscreen models. Keyboard focus also renders the focused card. A fallback renders models normally when the observer API is unavailable. Radioactive card glows only run for nearby rendered cards. Content and links are static HTML and remain usable without JavaScript.

## Generation and routes

```sh
python3 scripts/build_isotope_pages.py
python3 scripts/build_element_data.py
python3 scripts/build_element_pages.py
```

The listing generator preserves any existing file without its generated marker, so authored pages are never overwritten. `--element 4` supports a single-element pilot. It also writes `data/isotope-routes.js`, containing only listing files that exist. The main table loads this small routing manifest before installing its existing dropdown component. The element-data builder discovers existing listing files and the shared page generator links to them. If a future listing is missing, the existing unavailable-state behavior remains supported.

The NUBASE raw file, isotope dataset, and existing listing pages are not changed by generation. Main element-page scientific content, atom models, temperature controls and animations are unchanged; their isotope-listing notices become working links.

Tests: `python3 tests/verify_isotope_listings.py`, `node tests/isotope-listing-models.test.cjs`, `node tests/isotope-explorer.test.cjs`, and existing element/temperature/navigation regressions. They verify all 118 routes, all 3,291 new card records, every model's particle counts and shells, lazy rendering cleanup, focus support, valid local destinations and preservation of existing pages. Browser screenshot testing is unavailable in this workspace.
