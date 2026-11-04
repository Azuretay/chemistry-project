# Shared element pages

## Structure and preservation

Hydrogen, Lithium and Bromine retain their individually authored pages, styles, background artwork, Learn More behavior and Physical Appearance/Occurrence animations. Their topbars now include the shared temperature control. Hydrogen and Lithium keep their original custom atom models. Bromine uses the shared Hydrogen-style atom markup with its original Br-79 composition. Lithium’s model was restored at the user’s request; its topbar temperature control remains. They are marked `customPage` in the central element records and are never overwritten by the shared generator.

The remaining 115 landing pages now use `templates/element-page.html`. The shared sections mirror the established pages: identification header, atomic model and properties, appearance/occurrence/isotope row, quick facts and uses, sidebar, sources and return navigation. `element-layout.css` contains the exact layout CSS extracted from Hydrogen, including panel geometry, typography, atom sizing, sidebar and responsive container queries. `element-page.css` imports that shared reference and supplies neutral paints, generated-model styles and source-note styles. No custom artwork or decorative illustrations are generated. The existing shared temperature CSS supplies state paints.

Pages are generated as complete static HTML: scientific content and isotope links do not require a network request or JavaScript rendering. The existing shared temperature and Learn More components run alongside the reused Hydrogen editor, section search and sidebar behavior in `element-page.js`. Editor storage is isolated by atomic number. `data/element-topics.js` registers the generated pages’ topics with the existing explanation renderer, preserving coming-soon labels and exact Back behavior. Each page loads the small existing phase dataset, not the complete 118-element content dataset or full isotope dataset.

## Central scientific data

- `pubchem-periodic-table.json`: existing numerical snapshot from the [NIH PubChem periodic table service](https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON). Source values and blank fields are retained unchanged in this snapshot.
- `element-summaries.json`: concise, independently worded appearance, occurrence/preparation and use summaries, reviewed against the [RSC element pages](https://periodic-table.rsc.org/). Each entry carries its specific source link. Superheavy elements are described as laboratory products without inventing bulk appearance.
- `elements.json`: central compiled records for all 118 elements, combining canonical website names/routes, properties, source links and custom-page flags. No missing property is computed from a neighboring element or guessed.
- `phase-data.js`: the existing conservative approximately-1-atm phase model; melting and boiling displays use the same records as the slider. See [phase limitations](phase-data.md) for helium, sublimation, phosphorus, and uncertain heavy elements.
- `isotopes.js`: unchanged NUBASE2020 isotope data. Only observed ground states in its initial selection are used in previews. Individual links use the existing `isotope.html?element=Z&mass=A` renderer. No new listing or isotope detail pages are created.

Numerical values are tabulated reference values, not necessarily new measurements or current recommended precision. Atomic masses are not mass numbers. Some radioactive-element masses are isotope-specific rather than standard atomic weights. Density is not recalculated with temperature; gas densities depend on source reference conditions. Atomic radii follow PubChem's tabulation and should not be confused with a unique hard-sphere atomic boundary. For elements 100–118, astatine and francium, unverified density, radius, electronegativity and ionization estimates are withheld even where the snapshot supplies values. Blank fields display “Not established in this dataset”, which does not assert that science has never determined them.

The older PubChem lawrencium configuration is overridden with `[Rn]5f14 7s2 7p1`, as tabulated by [RSC lawrencium](https://periodic-table.rsc.org/element/103/lawrencium), with a theoretical-status note. Configurations for elements 100–118 are explicitly labeled tabulated/theoretical with experimental occupancy not established here. Configuration-derived rings are schematic electron counts, not quantum orbitals or classical paths.

The atomic model chooses the first observed initial isotope in NUBASE2020, not a rounded atomic weight or an invented “average nucleus.” Its neutron count is A−Z; neutral electron count is Z. Electron configuration parsing in `scripts/atomic_models.py` expands the documented noble-gas core and verifies that displayed electrons sum to Z. Individual proton and neutron spheres state the nuclear composition visually, while the surrounding counts and accessible label give exact totals. The renderer reuses Hydrogen’s shaded spherical proton/electron style, outer orbit size and `atom-orbit-turn` animation. It runs gently by default and pauses on hover, like Hydrogen; reduced-motion disables it. Larger nuclei use smaller spheres inside the same centered stage. Neutrons use a silver version of the same sphere shading. This is independent of temperature; Physical Appearance particle animations are untouched.

## Missing information and scope

- All 118 elements now have isotope listing pages. The existing Hydrogen, Lithium and Bromine pages are preserved; the remaining 115 use the shared isotope listing template. See [isotope listing architecture](isotope-listings.md).
- Bulk appearance for astatine, francium and the heaviest laboratory-made elements is not claimed. Source preparation information is intentionally brief for elements 113–115 and 117–118; detailed synthesis coverage is not yet included.
- Appearance depends on allotrope, oxidation and reference conditions. Carbon, phosphorus, sulfur and tin explicitly acknowledge their multiple forms; the diagrams do not imply the slider changes those forms.
- Phase uncertainties remain those of the shared model: At, Fr and Fm–Og unknown throughout; phosphorus uncertain at/above 44.15°C; Pa, Cm, Bk, Cf and Es uncertain above established melting references where boiling data are missing.
- Isotope scope remains NUBASE2020's cutoff, including its original observation classifications. This is not a current exhaustive discovery catalog.
- Newly generated pages do not gain custom artwork, particle illustrations or authored Learn More explanations. They reuse the existing coming-soon explanation renderer, editor, double-click interaction and exact Back behavior. Custom artwork, isotope overviews and scientific source values remain unchanged. History, experiments and videos are not implemented. Color and odor are not separately structured in the source summaries and are labeled accordingly; the verified appearance prose is retained in its own row.

## Rebuilding and customization

Run from the project root:

```sh
python3 scripts/build_element_data.py
python3 scripts/build_element_pages.py
```

Titanium was rendered and checked first with `python3 scripts/build_element_pages.py --element 22` and `python3 tests/verify_element_layout.py --element 22`, before applying the template to the other 114 generated pages. The layout check compares the shared reference CSS exactly to Hydrogen and verifies section structure, panel classes, eight property rows, four appearance rows and interaction hooks. Content lengths and card counts vary with each element; no empty cards are manufactured to fill space. Browser-based pixel comparison was unavailable in this environment.

Edit the shared template/CSS for structural changes; edit the summary source file for prose. Rebuilding compiles those inputs into `elements.json` and 115 static pages. The generator preserves `customPage` elements and any existing page that has neither its generated marker nor the old placeholder marker. Mark an element as custom in `build_element_data.py` when transitioning it to a fully authored page. Optionally add a per-record `stylesheet` route (and its source in the data builder) for isolated future customization. No artwork is generated automatically.

`build_element_placeholders.py` remains the older missing-route fallback utility and never overwrites existing files; use the new generator for functional page builds. The main table's established canonical lowercase element routes and all click/dropdown logic are unchanged.

Verification:

```sh
python3 tests/verify_element_layout.py
python3 tests/verify_element_pages.py
node tests/element-pages.test.cjs
node tests/temperature.test.cjs
node tests/isotope-explorer.test.cjs
python3 tests/verify_temperature_integration.py
```

## Hydrogen/Phosphorus pilot and topbar controls

The atomic/navigation update was applied to Hydrogen and Phosphorus first, with counts, shells and shared-temperature/persistence checks before the full rollout. Hydrogen remains 1p/0n/1e; Phosphorus-31 has 15p/16n/15e with shells 2–8–5. Its phase model remains conservative (unknown above the white-phosphorus reference), not a fabricated generic liquid phase.

`templates/temperature-control.html` is the one reusable control markup. Generated pages render it immediately after the search form. The custom pages and table contain the same markup; `temperature-navigation.css` wraps it on narrow screens. The body controls have been removed. The table previously had no navigation search, so a compact find form now focuses an existing element tile without activating it; `table-navigation.js` never invokes isotope or element navigation. All controls still bind to the unchanged `temperature.js` API and storage key.

`scripts/basic_content.py` presents the sourced summaries in simpler language, with at most two short definitions per section. It does not supply missing scientific values. Quick facts focus on observed-isotope stability, the representative isotope and its shell arrangement. The former ionization-energy fact remains available in the source/details area, with a brief definition. A few Lithium/Bromine sentences explain brines and compounds in plainer language.

Additional checks: `python3 tests/verify_atom_navigation.py --pilot`, `python3 tests/verify_atom_navigation.py`, and `node tests/table-navigation.test.cjs`. Browser screenshot verification is unavailable because the installed Firefox requires a writable snap runtime outside the workspace; automated structure, counts, source-data, state, persistence and interaction checks are used instead.

## Current atomic design

All main element pages now use Lithium's restored SVG artwork as the shared reference. Lithium itself is unchanged. `scripts/atomic_models.py` uses its blue protons, silver neutrons, pale-blue electrons, thin orbit strokes and shell rotation/hover pause, with the same reduced-motion support. Composition and configuration sources are unchanged. Larger nuclei use scaled compact hexagonal clusters, and electron shells use the tabulated occupancy. Single-shell models use the same outer orbit radius; two-shell models use Lithium's original 58/120 radii. Temperature controls, backgrounds, element prose, and isotope-page diagrams are untouched by this design update. Earlier Hydrogen-style implementation notes above describe the preceding revision.

## Current Common Uses content

The Common Uses panel now uses the structured `common-uses.json` data rather than the older single-sentence `element-summaries.json` uses field. The original three authored panels are preserved. New cards match their existing grid, icons, titles, descriptions, hover/edit controls and Learn More behavior. See [card sources and generation](common-uses.md) for scope and provenance.

## Current Physical Appearance content

The four appearance rows now use `physical-appearance.json` for sourced color/odor descriptions and retain the existing appearance summaries and reference-state calculation. All 115 generated panels include an empty, theme-colored 56px illustration placeholder. The three custom scenes are unchanged. See [appearance sources and placeholder behavior](physical-appearance.md); earlier statements about color/odor not being separately structured describe the preceding revision.

## Current Occurrence content

The Occurrence panel now uses the structured `occurrence.json` data instead of a single summary row. Generated pages retain the established titled-entry presentation and include a blank 80px illustration box. Original custom panels are preserved. See [occurrence sources and placeholder behavior](occurrence.md).
