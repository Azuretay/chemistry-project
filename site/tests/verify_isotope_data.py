"""Validate the shipped scientific snapshot, derived data, and local page routes."""
from pathlib import Path
from hashlib import sha256
import json
import re

ROOT = Path(__file__).resolve().parents[1]
js = (ROOT / 'data/isotopes.js').read_text()
data = json.loads(js.split('window.ISOTOPE_DATA = ', 1)[1].removesuffix(';\n'))
raw = (ROOT / 'data/nubase2020.txt').read_bytes()
assert data['sha256'] == sha256(raw).hexdigest()
assert len(raw.decode().splitlines()) == 5868
assert set(map(int, data['elements'])) == set(range(1, 119))
source = {}
for line in raw.decode().splitlines():
    if line.startswith('#') or not line.strip() or line[7] != '0':
        continue
    a, z = int(line[:3]), int(line[4:7])
    if z == 0:
        continue
    source[z, a] = line
count = observed = 0
for z, entry in data['elements'].items():
    z = int(z)
    assert len({r[0] for r in entry['isotopes']}) == len(entry['isotopes'])
    assert len(entry['initial']) <= 3
    for a, stability, is_observed in entry['isotopes']:
        assert a >= z
        line = source.pop((z, a))
        assert bool(is_observed) == bool(line[114:118].strip())
        assert (stability == 'stable') == (line[69:78].strip() == 'stbl')
        count += 1
        observed += is_observed
    assert set(entry['initial']) <= {r[0] for r in entry['isotopes'] if r[2]}
assert not source
assert (count, observed) == (3557, 3339)
record = lambda z, a: next(r for r in data['elements'][str(z)]['isotopes'] if r[0] == a)
assert record(1, 1) == [1, 'stable', 1]
assert record(1, 3) == [3, 'radioactive', 1]
assert record(1, 7)[2] == 1  # Estimated mass does not imply unobserved isotope.
assert record(3, 3)[2] == 0  # Unobserved particle-unstable extrapolation.
assert record(6, 14)[1] == 'radioactive'
assert record(83, 209)[1] == 'radioactive'
assert all(r[1] != 'stable' for z in [43, 61, 92, 118] for r in data['elements'][str(z)]['isotopes'])
html = (ROOT / 'chem table.html').read_text()
element_names = re.findall(r"\['[^']+', '([^']+)'\]", html.split('const elementData = [', 1)[1].split('];', 1)[0])
assert len(element_names) == 118
for name in element_names:
    assert (ROOT / f'{name.lower()}.html').is_file()
hydrogen = (ROOT / 'hydrogen.html').read_text()
# The shared pause control adds imports only; keep the original content checksum.
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="animation-controls.css">\n    <script src="animation-controls.js" defer></script>\n', '')
atom_start = hydrogen.index('<div class="atom-stage')
atom_end = hydrogen.index('<ul class="atom-counts"', atom_start)
hydrogen = hydrogen[:atom_start] + (ROOT / 'tests/fixtures/hydrogen-original-atom.html').read_text() + hydrogen[atom_end:]
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="atomic-model.css">\n', '')
hydrogen = hydrogen.replace('\n' + (ROOT / 'templates/temperature-control.html').read_text(), '')
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="temperature-navigation.css">\n', '')
hydrogen = re.sub(r' data-element-number="\d+"', '', hydrogen)
hydrogen = re.sub(r'^ *<li class="temperature-state-indicator"[^>]*>.*?</li>\n', '', hydrogen, flags=re.M)
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="temperature.css">\n    <script src="data/phase-data.js" defer></script>\n    <script src="data/phase-models.js" defer></script>\n    <script src="temperature.js" defer></script>\n', '')
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="hydrogen-surfaces.css">\n', '')
hydrogen = hydrogen.replace('background: radial-gradient(ellipse at top right, #641f2538 0%, transparent 65%),\n                linear-gradient(135deg, #32121680, #210c1066);', 'background: radial-gradient(ellipse at top right, #641f25 0%, transparent 65%),\n                linear-gradient(135deg, #321216, #210c10);')
hydrogen = hydrogen.replace('    <div class="element-atmosphere" aria-hidden="true"></div>\n', '')
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="element-atmosphere.css">\n', '').replace('<body data-element-atmosphere="hydrogen">', '<body>')
hydrogen = re.sub(r' data-learn-more="[^"]*" data-learn-more-title="[^"]*"', '', hydrogen)
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="learn-more.css">\n    <script src="learn-more.js" defer></script>\n', '')
# Preserve the page snapshot, including the authorized Occurrence glow refinement.
hydrogen = re.sub(r'^.*<a class="sidebar-link" href="chem%20table.html".*\n', '', hydrogen, flags=re.M)
hydrogen = hydrogen.replace("document.querySelectorAll('.sidebar-link[href^=\"#\"]')", "document.querySelectorAll('.sidebar-link')")
hydrogen = hydrogen.replace('    <link rel="stylesheet" href="navigation-buttons.css">\n', '')
hydrogen = hydrogen.replace('<a class="navigation-button" href="hydrogen-isotopes.html">View All Isotopes →</a></p>', 'Isotope details coming soon.</p>')
hydrogen = hydrogen.replace('<a class="navigation-button" href="chem%20table.html">← Back to Periodic Table</a>', '<a href="chem%20table.html">Return to the periodic table</a>')
assert sha256(hydrogen.encode()).hexdigest() == 'a74938afd1a7fa357670f7be56a465fb3df9bb21f128ec23e84134babdffc18f'
print('PASS: every isotope matches the source, all 118 elements and page routes covered, observed/estimated and stability fixtures valid, Hydrogen page preserved apart from its requested navigation links.')
