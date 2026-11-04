# Full isotope detail dashboards

Every existing `isotope.html?element=Z&mass=A` URL now opens the shared scientific dashboard rather than a bare detail screen. There are **3,557 supported ground-state records**: **3,339 classified observed** and **218 unobserved estimates** in NUBASE2020. This remains the evaluation's versioned scope, with a cutoff of October 30, 2020, rather than a claim to include later discoveries.

The periodic table dropdowns, main element isotope previews and all 118 per-element isotope listings already use these native links. Their URL format and click behavior are unchanged, so existing links and bookmarks now open the upgraded pages. The listing pages still show observed records; direct URLs for the evaluation's estimated entries remain supported and explicitly labeled unobserved. No thousands of duplicated HTML files are required.

## Shared layout and interactions

`isotope.html` uses the same shared layout CSS and navigation shell as the Hydrogen/Lithium/Bromine element-page template: identification tile and badges, topbar search/temperature slider, sidebar, atomic model, properties, appearance, occurrence, sibling isotope previews, quick facts and uses. It preserves keyboard navigation, reduced-motion behavior, editor controls and Learn More interactions. New isotope pages have a neutral background and empty appearance/occurrence illustration areas; existing element artwork and isotope listing designs are unchanged.

The main-model renderer reuses the existing isotope SVG component, with Lithium-style particle colors, source-derived shell populations, the existing element-dependent enlargement, nucleus hover and electron sizing. Its nucleus has exactly Z protons and A−Z neutrons, with Z electrons for a neutral diagram. Very short-lived and estimated nuclei remain explicitly schematic; circular paths are not quantum orbitals.

The unchanged shared temperature system controls the slider, saved setting, state accents and atom colors. **The phase is the parent-element reference model, not an isotope-specific phase prediction.** This distinction is visible beside the header and in the reference sections. Element-level chemical information is not relabeled as measured isotope-specific data.

`element-page.js` initializes its existing editor/navigation behavior after the isotope content arrives. Its optional `data-editor-prefix` isolates saved edits by element and isotope; ordinary element pages keep their existing keys. `learn-more.js` exposes its existing restore function and waits for asynchronous isotope content/editor initialization before restoring position and focus. `data/isotope-detail-topics.js` registers only the requested isotope topic in the shared explanation renderer. Unauthored explanations retain the existing “Explanation coming soon” behavior and a working Back link; no empty new explanation files are generated.

## Data and scientific boundaries

`isotope-page.js` continues to validate the request against the unchanged isotope dataset and display its original observation/stability classification. It exposes the validated record to `isotope-dashboard.js`; invalid records do not request an element context.

`scripts/build_isotope_context.py` compiles **118 small per-element scripts** in `data/isotope-context/`. Only the selected element's context is loaded. Contexts reuse `elements.json`, `physical-appearance.json`, `occurrence.json`, `common-uses.json` and the original authored descriptions/icons where applicable. Each carries the SHA-256 of `nubase2020.txt`.

Additional isotope properties come directly from the source's documented fixed-width fields:

- Mass number and atomic number identify the existing ground-state record; neutron count is exactly A−Z.
- Half-life uses columns 70–78 and units 79–80. `stbl` and `p-unst` retain their meanings. A `#` is rendered as estimated; inequality bounds are retained. Compact values do not show all source uncertainty fields; the evaluation remains the reference for those details. A blank value is not guessed.
- A natural-abundance value is shown only where the `IS=` field explicitly provides a percentage. The UI labels it approximate and sample-dependent. Absence of the field means not tabulated, never zero.
- Estimated/unobserved entries do not receive experimentally established stability or abundance labels.
- Mass number is explicitly distinguished from atomic mass in u. No isotope mass is invented from a parent element's average atomic weight.

Appearance and occurrence describe the parent element and carry their source links. Uses explicitly distinguish parent-element context from a reviewed card that names the actual isotope. A card describing Technetium-99m does not match ground-state Technetium-99. Isotope-specific cards for other masses are excluded; no new applications are inferred merely from similar chemistry. The related-isotope section links back to valid observed records and the parent's full listing.

## Generation and verification

Isotope atoms use Lithium's compact nucleus and electron style. The shared renderer centers closely packed proton/neutron clusters, keeps particle outlines proportional, and staggers shell positions for readability. Card diagrams use additional shell spacing for atoms with more than four shells; full-page diagrams retain their existing overall size. Composition and electron-shell populations remain source-derived. Geometry is cached by mass number and listing diagrams remain lazily rendered.

The authored Hydrogen, Lithium and Bromine listing diagrams use the same geometry, regenerated with `python3 scripts/clean_isotope_models.py`. Their existing palettes, hover interactions and card content are preserved. `node tests/isotope-model-cleanup.test.cjs` verifies all 3,557 model compositions' geometry and checks the authored diagrams against the shared renderer.

```sh
python3 scripts/build_isotope_context.py
python3 tests/verify_isotope_context.py
node tests/isotope-dashboard.test.cjs
node tests/isotope-explorer.test.cjs
node tests/learn-more.test.cjs
```

Tests compare every compiled property with the original source and every model with its isotope composition. They also exercise full Hydrogen/Lithium/Phosphorus/Cobalt/Bromine/Technetium/Uranium/Oganesson pages, invalid and estimated records, shared temperature persistence, editor isolation, context loading, listing links and exact Learn More return behavior. Existing element, listing, artwork, particle-animation and navigation checks remain applicable. Browser screenshot verification is unavailable in this workspace.
