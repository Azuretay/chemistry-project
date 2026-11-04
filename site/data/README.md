# Isotope data

Source: F. G. Kondev, M. Wang, W. J. Huang, S. Naimi and G. Audi,
*The NUBASE2020 evaluation of nuclear physics properties*, Chinese Physics C **45**,
030001 (2021), DOI [10.1088/1674-1137/abddae](https://doi.org/10.1088/1674-1137/abddae).

- [Published evaluation and methodology](https://www-nds.iaea.org/amdc/ame2020/NUBASE2020.pdf)
- [Original fixed-width machine-readable table, hosted by IAEA](https://www-nds.iaea.org/amdc/ame2020/nubase_4.mas20.txt)
- Retrieved October 31, 2026. Evaluation cutoff: **October 30, 2020**.
- `nubase2020.txt` preserves the source table and its format header. `isotopes.js`
  is the compact derived browser dataset and contains the raw file's SHA-256.

## Scope and scientific interpretation

There are **3,557 ground-state isotope records** for atomic numbers 1–118:
**3,339 experimentally observed** and **218 unobserved estimates**. The free neutron
(Z=0) and all excited states/isomers are excluded. “View All Isotopes” means all
available ground-state entries **in this versioned evaluation**, not a claim to
include discoveries after its cutoff. The source publication counts 3,340 observed
ground states because it also includes the free neutron.

The fixed-width discovery-year field (columns 115–118) distinguishes the observed
entries from the evaluation's unobserved extrapolations. Entries without a recorded
discovery are explicitly labeled **Estimated / unobserved** in the interface, and
their stability is displayed as **not experimentally established**. This is an
observation classification within NUBASE2020, not a claim about current discovery
status or a theoretical prediction calculated by this application.

A `#` in a mass, half-life, or spin field indicates a property estimated from
systematics. **It does not mean the isotope itself is unobserved**: for example,
Hydrogen-7 has an estimated mass but a recorded discovery. No isotope is generated
by filling a numerical range or inferring a mass from an atomic weight.

Each browser record is `[massNumber, stability, observed]`. Its parent object supplies
atomic number Z (protons); neutron count is exactly `massNumber - Z`. This integer
mass number is **not an atomic mass in u**. Names come from the table's existing
IUPAC element-name array. Hydrogen-1/2/3 retain Protium/Deuterium/Tritium aliases.

The source half-life field supplies stability: `stbl` → Stable, `p-unst` →
Particle-unstable, a nonempty half-life → Radioactive, and an absent half-life →
Stability not determined. Estimated/unobserved entries override these labels with
“Stability not experimentally established.” Stable means classified stable in this
evaluation; it does not assert that decay is theoretically impossible.

Initial selections contain up to three observed isotopes, ranked by stable status,
isotopic abundance, then half-life. Half-life units are converted only for this
ranking. Educational selections for H, C, Co, I, and U also include familiar
radioisotopes. Selections are interface choices, not new scientific claims.

## Reproduce and extend

Run `python3 scripts/build_isotopes.py` to regenerate `data/isotopes.js` from the
bundled source. No live API request is required when browsing. The small generated
script loads once, on the first element interaction, including when the table is
opened as a local file. Only the selected element's rows are rendered.

Run `python3 scripts/build_element_placeholders.py` to create missing element
landing pages; it never overwrites authored pages, including `hydrogen.html`.
Each element's second click opens `<lowercase element name>.html`. Replace a
placeholder with its authored page when ready.

Each isotope name links to its dedicated URL,
`isotope.html?element=<atomic number>&mass=<mass number>`. The shared
`isotope-page.js` renderer validates that the requested isotope exists in the
unchanged dataset before displaying its counts, stability and observation status.
Initial dropdowns show names only; full scientific details and source attribution
are disclosed on the isotope page. Estimated entries in the full dropdown have
an explanatory title and accessible label, and are explicitly identified on their
isotope pages. No existing element page is changed by this routing.

All 118 elements now have dedicated observed-isotope listing pages. The new shared listings exclude unobserved estimates, preserve the evaluation cutoff, and link to the existing isotope detail renderer. See [listing scope, generation and tests](isotope-listings.md).

The existing dedicated isotope URLs now use the full shared element-dashboard layout. See [isotope detail scope, source fields and testing](isotope-details.md). Parent-element reference properties remain distinguished from isotope-specific measurements.
