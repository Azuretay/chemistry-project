"""Verify all rendered element pages against the central scientific inputs."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote, parse_qs
import hashlib
import importlib.util
import json
import re
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('pages', ROOT / 'scripts/build_element_pages.py')
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)
records = json.loads((ROOT / 'data/elements.json').read_text())
isotopes = pages.browser_data('data/isotopes.js')['elements']
phases = pages.browser_data('data/phase-data.js')['elements']
assert records['sourceSha256'] == hashlib.sha256((ROOT / 'data/pubchem-periodic-table.json').read_bytes()).hexdigest()
assert len(records['elements']) == 118

class Page(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.ids = []; self.links = []; self.assets = []; self.tags = []
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs); self.tags.append((tag, a))
        if 'id' in a: self.ids.append(a['id'])
        if tag == 'a': self.links.append(a.get('href', ''))
        if tag in ('script', 'link'): self.assets.append(a.get('src', a.get('href', '')))

sizes = []
for key, element in records['elements'].items():
    path = ROOT / element['page']
    assert path.is_file(), element['name']
    html = path.read_text()
    if element['customPage']:
        assert pages.MARKER not in html
        continue
    assert pages.MARKER in html
    assert 'Element page coming soon' not in html
    page = Page(html)
    assert len(page.ids) == len(set(page.ids)), path
    assert {'atom-title','properties-title','appearance-title','occurrence-title','isotopes-title','facts-title','uses-title'} <= set(page.ids)
    assert sum('data-phase-indicator' in a for _, a in page.tags) == 1
    inputs = [a for tag, a in page.tags if tag == 'input' and 'data-temperature-input' in a]
    assert len(inputs) == 1 and inputs[0]['min'] == '-273.15' and inputs[0]['max'] == '6000'
    electrons = [a for tag, a in page.tags if tag == 'circle' and a.get('class') == 'model-electron']
    assert len(electrons) == element['number'], element['name']
    model_mass = isotopes[key]['initial'][0]
    assert f'{model_mass-element["number"]} neutrons' in html
    assert sum(a.get('class') == 'nucleus-proton' for _, a in page.tags) == element['number']
    assert sum(a.get('class') == 'nucleus-neutron' for _, a in page.tags) == model_mass-element['number']
    assert sum(pages.shell_counts(element['properties']['ElectronConfiguration'], element['number'])) == element['number']
    assert element['isotopeListing'] and f'href="{element["isotopeListing"]}"' in html
    assert 'Full isotope listing page unavailable' not in html
    for link in page.links + page.assets:
        parsed = urlsplit(link)
        if parsed.scheme: continue
        destination = ROOT / unquote(parsed.path) if parsed.path else path
        assert destination.is_file(), (path.name, link)
        if parsed.fragment and destination.suffix == '.html':
            target_ids = page.ids if destination == path else Page(destination.read_text()).ids
            assert parsed.fragment in target_ids, (path.name, link)
        if parsed.path == 'isotope.html':
            query = parse_qs(parsed.query); z = query['element'][0]; mass = int(query['mass'][0])
            assert z == key
            assert any(r[0] == mass and r[2] for r in isotopes[z]['isotopes'])
    assert f'RSC element reference' in html and element['summary']['source'] in html
    if element['number'] >= 100:
        assert 'Tabulated / theoretical' in html or element['number'] == 103
        assert element['properties']['Density'] is None
    sizes.append(path.stat().st_size)
assert len(sizes) == 115
assert max(sizes) < 100000, max(sizes)
print('PASS: 115 complete static pages; 118 canonical routes; source checksum; valid local links/anchors; observed isotope previews; exact electron and nuclear counts; uncertainty labels; shared controls and custom-page exclusion.')
