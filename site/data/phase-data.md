# Temperature and bulk-phase data (approximately 1 atm)

## Sources and reproducibility

- Primary numerical snapshot: [PubChem Periodic Table JSON](https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON), retrieved **November 1, 2026**. Its full, unmodified values are preserved in `pubchem-periodic-table.json`.
- PubChem provides melting/boiling temperatures in kelvin. `scripts/build_phase_data.py` converts them to Celsius using **°C = K − 273.15**; blank values stay `null`.
- [RSC periodic table](https://periodic-table.rsc.org/) supplies the documented normal-pressure overrides and exception checks. Each derived element record includes its source URLs and any limitation note.
- The derived browser file, `phase-data.js`, covers all 118 elements and includes the source snapshot's SHA-256. Run `python3 scripts/build_phase_data.py` to regenerate it. Browsing never requires a live scientific API.

These are approximate tabulated reference values, not a full pressure-dependent phase diagram or a claim that all properties were directly measured. The model assumes a pure element near equilibrium at approximately 1 atm; it excludes chemical reactions with air, finite sample lifetimes, kinetic/metastable effects, high-temperature dissociation, and plasma. A gas color does not specify molecular or ionization state. Reference-form limitations are retained below rather than silently filling gaps.

## Rules and exceptions

For ordinary records with both transitions: below melting is **solid**; at/above melting and below boiling is **liquid**; at/above boiling is **gas**. Equality chooses the hotter state as a UI convention; real transitions can have coexisting phases.

When one transition is missing, only the range justified by the other is colored: below a known melting point can be solid; at/above a known boiling point can be gas. A missing boiling point does **not** imply indefinite liquid stability. Other ranges stay **unknown**.

- **Helium (2):** [RSC helium](https://periodic-table.rsc.org/element/2) and [RSC helium discussion](https://edu.rsc.org/elements/helium/2020011.article). No solid phase is used at 1 atm. Below −268.928°C helium is liquid; at/above that it is gas. PubChem's pressure-dependent melting value is excluded.
- **Carbon (6):** [RSC carbon](https://periodic-table.rsc.org/element/6). Graphite reference sublimes at approximately 3825°C: solid below, gas at/above. No unsupported liquid interval is shown.
- **Arsenic (33):** [RSC arsenic](https://periodic-table.rsc.org/element/33). Gray arsenic sublimes at approximately 616°C at this pressure. Its high-pressure melting entry is excluded.
- **Phosphorus (15):** [RSC phosphorus](https://periodic-table.rsc.org/element/15). Its allotropes have different melting, conversion, and sublimation paths. The model shows solid below the white-phosphorus melting reference (44.15°C), and **unknown above it**, rather than treating white-phosphorus values as universal. A full allotrope model is deferred.
- **Astatine (85), Francium (87), and Fermium–Oganesson (100–118):** unknown at every slider temperature. Reliable bulk transitions at 1 atm are insufficient for this model; estimates/predictions are excluded. In particular, francium's competing melting estimates straddle room temperature. See [RSC francium](https://periodic-table.rsc.org/element/87), [PDG francium](https://pdg.lbl.gov/2022/AtomicNuclearProperties/HTML/francium_Fr.html), and corresponding RSC entries.
- **Protactinium (91):** no boiling point in the snapshot; unknown at/above 1571.85°C.
- **Curium (96):** RSC reports no boiling point; the competing PubChem boiling estimate is not used. Solid below 1345°C, unknown at/above.
- **Berkelium (97):** the RSC melting reference of 986°C replaces a conflicting PubChem value. No boiling point is used; unknown at/above 986°C.
- **Californium (98), Einsteinium (99):** no boiling point is used; unknown at/above their tabulated melting references, 900°C and 860°C respectively.

The generic resolver also supports `kind: "decomposes"`: below a documented decomposition threshold a reference form can be solid, and at/above it the model returns unknown. No decomposition thresholds are fabricated for this element dataset. Changing allotrope, chemical decomposition, and sublimation are not treated as ordinary melting/boiling.

## Shared implementation

`temperature.js` exposes `ChemistryTemperature`:

- `readTemperature()` / `saveTemperature(value)` — safe localStorage helpers, default 25°C.
- `determinePhysicalState(numberOrRecord, celsius)` — reusable pure state resolver; fractional transition boundaries are preserved.
- `describePhysicalState(...)` — state plus explanatory limitation.
- `setTemperature(value)` — normalizes slider selection, persists it, updates controls and colors, and emits changes.
- `applyElementColor(node, state)` / `updateElementColors()` — preserve existing tile nodes, listeners, expanded state, and dropdown links.
- `synchronizeTemperatureControls(root)` — reusable range/reset binding.
- `getTemperature()` / `subscribe(callback)` and the `chemistry:temperaturechange` DOM event — future particle/background hooks. Existing animations do not subscribe and remain unchanged.

The slider spans −273°C to 6000°C in 1°C steps. Saved values are validated and clamped; storage failures do not prevent use on the current page. `pageshow` restores current state after browser Back; storage events synchronize other open tabs. Element landing pages show a live state badge and state-related border accents. Their distinctive backgrounds and reference-condition information remain independent.

Tests: `node tests/temperature.test.cjs`, plus existing isotope, navigation, and element checks. Test coverage includes all six requested examples, exact transition equality, partial/unknown data, sublimation, allotropes, helium, persistence, reset, cross-tab/Back synchronization, blocked storage, open dropdown color, and stable DOM identity.

The existing shared controls now live beside search in the periodic table and element-page topbars. Their range, state resolver and storage key are unchanged; `temperature-navigation.css` handles responsive placement. Atomic artwork and shell diagrams do not subscribe to temperature changes.

## Listing and color audit

All 118 isotope listings now offer the shared slider, reset and live parent-element phase indicator. Main and listing atomic protons/electrons/shell strokes inherit phase variables through CSS; no atom animation subscribes to temperature events. Neutrons, nuclear stability badges, classified card treatments and reference artwork remain independent. Stable isotope badges are fixed scientific labels rather than physical-state indicators.

For local-file pages, or when localStorage fails, internal HTML links carry a validated `temperature` query parameter while preserving isotope parameters and anchors. Shared-origin storage still drives Back/pageshow and cross-tab synchronization; isolated/denied file storage can limit browser-history synchronization. See the [full audit](../../docs/temperature-audit.md) for automated coverage and the outstanding browser-rendered visual review.
