"""Check the Titanium pilot or full rollout against Hydrogen's reference layout."""
from pathlib import Path
import argparse
import json
import re
import textwrap
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--element', type=int)
args = parser.parse_args()
hydrogen = (ROOT / 'hydrogen.html').read_text()
reference = textwrap.dedent(re.search(r'<style>(.*?)</style>', hydrogen, re.S)[1]).strip()
shared = (ROOT / 'element-layout.css').read_text().split('\n', 1)[1].strip()
assert reference == shared, 'Shared geometry must match Hydrogen, including all responsive overrides'
assert '@import url("element-layout.css")' in (ROOT / 'element-page.css').read_text()
records = json.loads((ROOT / 'data/elements.json').read_text())['elements']
sections = re.findall(r'<section class="([^\"]+)" aria-labelledby="([^\"]+)"', hydrogen)
checked = 0
for key, element in records.items():
    if element['customPage'] or args.element is not None and int(key) != args.element: continue
    html = (ROOT / element['page']).read_text()
    assert re.findall(r'<section class="([^\"]+)" aria-labelledby="([^\"]+)"', html) == sections, element['name']
    for cls in ['dashboard-topbar', 'dashboard-shell', 'dashboard-sidebar', 'sidebar-inner', 'dashboard-main', 'element-header', 'element-tile', 'header-copy', 'element-labels', 'information-panels', 'atom-panel', 'atom-stage', 'atom-counts', 'properties-panel', 'properties-grid', 'lower-information-panels', 'additional-panels', 'uses-grid', 'text-editor']:
        assert re.search(r'class="[^"]*\b'+re.escape(cls)+r'\b[^"]*"', html), (element['name'], cls)
    assert html.count('class="property-card"') == hydrogen.count('class="property-card"') == 8
    assert html.count('class="appearance-item"') == hydrogen.count('class="appearance-item"') == 4
    assert html.count('data-sidebar-toggle') == 2
    assert 'id="dashboard-search"' in html and 'id="edit-mode-toggle"' not in html
    assert html.count('data-learn-more=') == 12 + len(json.loads((ROOT/'data/common-uses.json').read_text())['elements'][key]['cards']) + len(json.loads((ROOT/'data/occurrence.json').read_text())['elements'][key]['entries'])
    assert 'src="learn-more.js"' in html
    assert 'element-atmosphere' not in html and 'data-element-atmosphere' not in html
    checked += 1
assert checked == (1 if args.element else 115)
print(f'PASS: {checked} page(s) use Hydrogen’s exact layout CSS, responsive geometry, panel structure, 240px atom presentation, eight property rows, four appearance rows, navigation/search/editor and Learn More hooks.')
