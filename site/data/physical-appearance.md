# Physical Appearance panels

The 115 shared element pages use the existing Hydrogen/Lithium/Bromine four-row presentation: physical state, color, odor and appearance. Their original row styles, editing keys and Learn More topics remain intact. The original three custom panels and their working illustrations/animations are not modified.

`physical-appearance.json` centralizes color and odor fields and their sources for all 118 elements. Existing independently worded appearance summaries remain in `element-summaries.json`; the shared beginner-language helper renders them. The physical-state reference still comes from the unchanged shared approximately-1-atm phase data at 25°C, not a second temperature model. Appearance descriptions refer to reference conditions rather than changing with the slider; the live state badge and interface colors continue to follow it.

Most fields were checked against the corresponding [RSC element pages](https://periodic-table.rsc.org/), including their Appearance sections. The RSC phosphorus, carbon, sulfur, selenium and tin descriptions distinguish different forms where appropriate. Supplemental color references are recorded directly in the data:

- [Sodium physical description, PubChem](https://pubchem.ncbi.nlm.nih.gov/compound/7440-23-5).
- [Rubidium's RSC description](https://periodic-table.rsc.org/element/37/rubidium), including its silvery-white appearance.
- [Silver, PubChem](https://pubchem.ncbi.nlm.nih.gov/element/47).
- [Tin, PubChem](https://pubchem.ncbi.nlm.nih.gov/element/Sn).
- [Rhenium, PubChem](https://pubchem.ncbi.nlm.nih.gov/element/Rhenium).
- [Titanium, NIH MeSH](https://meshb.nlm.nih.gov/record/ui?name=Titanium), describing its gray metallic appearance.

A null field displays “Not stated in the reference.” No odor is inferred merely because an element is a metal. Bulk appearance is not invented for astatine, francium or the heaviest elements. This label describes a gap in the consulted material, not a claim that the property is scientifically unknowable. Existing custom-panel descriptions remain unchanged.

Every newly generated panel has one empty `appearance-illustration-placeholder`: 56px high, full available width, 16px rounded corners, and the existing phase-colored surface/border. It has no label, image, icon, text or animation. It is hidden from accessibility APIs while empty and does not intercept focus. Future illustrations can replace this component without changing the other panels. No new artwork is generated.

The shared template and generator populate all pages without changing their other sections. Run `python3 scripts/build_element_pages.py` to rebuild. `python3 tests/verify_physical_appearance.py` verifies coverage, source metadata, field values, four-row structure, empty placeholder dimensions and preservation of custom illustrations. Existing layout, atom, isotope, temperature and navigation regression tests also apply.
