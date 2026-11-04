# Common Uses cards

`common-uses.json` contains representative use cards for all 118 elements: **293 cards** total. The original Hydrogen, Lithium and Bromine sections (12 cards) are preserved exactly. The other 115 pages now display **281** cards using the same `uses-grid`, `use-card`, icon, title and description structure as those original sections.

## Scientific sources and scope

Each card carries its own source URL. Most use the Royal Society of Chemistry's element-specific Uses section, for example [Beryllium](https://periodic-table.rsc.org/element/4/beryllium), [Iron](https://periodic-table.rsc.org/element/26/iron) and [Californium](https://periodic-table.rsc.org/element/98/californium). The text is a concise, independently worded summary, not a reproduction of the source prose. The primary RSC pages already consulted for the element summaries were reviewed in full for their Uses sections, with targeted current checks for specific isotope applications.

Supplemental primary sources:

- [National Cancer Institute: lutetium Lu 177-dotatate](https://www.cancer.gov/about-cancer/treatment/drugs/lutetiumlu177-dotatate), for the Lutetium-177 medicine example.
- [National Cancer Institute: actinium Ac 225 FPI-2068](https://www.cancer.gov/publications/dictionaries/cancer-drug/def/actinium-ac-225-fpi-2068), for investigational targeted treatments; the card says research, not a general approved treatment.
- [NASA: Plutonium-238](https://science.nasa.gov/planetary-science/programs/radioisotope-power-systems/about-plutonium-238/), for spacecraft power from radioactive-decay heat.
- [NASA PDS: Curiosity APXS instrument](https://pds.nasa.gov/ds-view/pds/viewContext.jsp?identifier=urn%3Anasa%3Apds%3Acontext%3Ainstrument%3Aapxs.msl&version=1.0), for Curium-244 rock and soil analysis.

Cards distinguish applications of the element, its compounds, metal mixtures (alloys), and specific isotopes. Technetium-99m is explicitly identified as an excited nuclear state; it is not confused with the ground-state isotope detail page. No new isotope scientific values, abundance estimates or phase data are introduced.

The selection is educational and representative, not a market-share ranking or an exhaustive claim about current commercial applications. Specialized and historical applications are identified in their wording and metadata. Research-only elements receive one honest research card rather than four invented consumer uses. Radon's former medical application is explicitly described as replaced by alternatives. Modern isotope-specific examples supplement the older RSC text where appropriate.

## Reusable implementation

Each element entry has a source and a list of cards. Each generated card stores a stable key, title, beginner-friendly description, material category, application status, existing icon key and primary source. `templates/use-icons.json` reuses six icons already present on Hydrogen and Lithium; no new emblem or illustration is designed.

`build_element_pages.py` renders the cards from this central data and aggregates their source links in the Common Uses panel. Individual titles and descriptions remain editable in local browser storage with distinct keys. Old saved single-summary text is not erased. The old `learn-more-element-Z-uses` anchor remains on the group for older links. Every new card has a specific Learn More topic, registered through `data/element-topics.js`, and reuses the existing coming-soon explanation and exact Back behavior. No new empty explanation files are created.

Regenerate with `python3 scripts/build_element_pages.py`. The authored Hydrogen, Lithium and Bromine pages are still excluded. No Common Uses CSS was changed: spacing, responsive card layout, hover states, state colors and icon sizing reuse the existing design. All other sections, atom models, temperature controls, artwork and isotope links are unchanged.

Verification: `python3 tests/verify_common_uses.py`, existing element-layout/content tests, and `node tests/learn-more.test.cjs`. Checks cover all 118 entries, card counts/content, source metadata, research-only cases, material distinctions, existing icons, per-card editing/links and exact return behavior. Browser pixel comparison remains unavailable in this workspace.
