"""Check shared temperature wiring across all element landing pages."""
from pathlib import Path
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
table = (ROOT / 'chem table.html').read_text()
element_source = table.split('const elementData = [', 1)[1].split('];', 1)[0]
elements = re.findall(r"\['([^']+)', '([^']+)'\]", element_source)
assert len(elements) == 118
for number, (_, name) in enumerate(elements, 1):
    html = (ROOT / f'{name.lower()}.html').read_text()
    assert f'data-element-number="{number}"' in html, name
    for control in ('data-temperature-number', 'data-pressure-number'):
        assert html.count(control) == 1, name
    assert 'data-pressure-input' not in html, name
    assert html.count('data-phase-indicator') == 1, name
    assert 'data-plasma-preview' not in html, name
    assert 'plasma-preview-help' not in html, name
    assert html.count('href="temperature.css"') == 1, name
    assert html.count('src="temperature.js" defer') == 1, name
    assert html.index('src="data/phase-data.js"') < html.index('src="temperature.js"'), name
assert 'min="-273.15" max="6000" step="any" value="25"' in table
assert table.index('src="data/phase-data.js"') < table.index('src="temperature.js"') < table.index('const elementData')
for control in ('data-temperature-reset', 'data-temperature-number', 'data-pressure-number'):
    assert control in table
assert 'data-pressure-input' not in table
raw = (ROOT / 'data/phase-data.js').read_text()
data = json.loads(raw.split('=', 1)[1].strip().rstrip(';'))
assert data['sourceSha256'] == hashlib.sha256((ROOT / 'data/pubchem-periodic-table.json').read_bytes()).hexdigest()
assert len(data['elements']) == 118
assert data['pressureAtm'] == 1 and data['units'] == 'celsius'
for record in data['elements'].values():
    assert record['sources']
    if record['kind'] == 'ordinary' and record['meltingC'] is not None and record['boilingC'] is not None:
        assert record['meltingC'] < record['boilingC']
print('PASS: all 118 page integrations, table controls/script order, source snapshot checksum, and phase data structure.')
