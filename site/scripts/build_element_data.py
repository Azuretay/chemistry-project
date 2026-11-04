"""Compile the shared element records; do not infer missing scientific values."""
from pathlib import Path
import hashlib
import json
import re
ROOT = Path(__file__).resolve().parents[1]
PUBCHEM = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON'
CUSTOM = {1, 3, 35}

def build():
    raw = (ROOT / 'data/pubchem-periodic-table.json').read_bytes()
    source = json.loads(raw)
    columns = source['Table']['Columns']['Column']
    table = (ROOT / 'chem table.html').read_text()
    names = re.findall(r"\['([^']+)', '([^']+)'\]", table.split('const elementData = [', 1)[1].split('];', 1)[0])
    summaries = json.loads((ROOT / 'data/element-summaries.json').read_text())['elements']
    result = {'source': PUBCHEM, 'sourceSha256': hashlib.sha256(raw).hexdigest(), 'reviewed': '2026-11-01', 'elements': {}}
    for row in source['Table']['Row']:
        values = dict(zip(columns, row['Cell']))
        z = int(values['AtomicNumber'])
        symbol, name = names[z - 1]
        assert values['Symbol'] == symbol
        period = next(i + 1 for i, upper in enumerate([2, 10, 18, 36, 54, 86, 118]) if z <= upper)
        properties = {key: values[key].strip() or None for key in ['AtomicMass', 'ElectronConfiguration', 'Electronegativity', 'AtomicRadius', 'IonizationEnergy', 'Density']}
        excluded = []
        # Avoid presenting unsupported heavy-element estimates as measured properties.
        if z >= 100 or z in (85, 87):
            for key in ['Density', 'Electronegativity', 'AtomicRadius', 'IonizationEnergy']:
                if properties[key] is not None:
                    excluded.append(key)
                properties[key] = None
        sources = [PUBCHEM, f'https://periodic-table.rsc.org/element/{z}']
        configuration_note = 'Tabulated ground-state configuration.'
        if z >= 100:
            configuration_note = 'Tabulated / theoretical configuration; experimental orbital occupancy is not established here.'
        if z == 103:
            properties['ElectronConfiguration'] = '[Rn]5f14 7s2 7p1'
            configuration_note = 'Revised configuration from RSC; based on relativistic calculations.'
        result['elements'][str(z)] = {
            'number': z, 'symbol': symbol, 'name': name, 'page': f'{name.lower()}.html',
            'period': period, 'family': values['GroupBlock'], 'customPage': z in CUSTOM,
            'properties': properties, 'configurationNote': configuration_note,
            'excludedUnverifiedProperties': excluded, 'sources': sources,
            'summary': summaries.get(str(z)),
            'isotopeListing': f'{name.lower()}-isotopes.html' if (ROOT / f'{name.lower()}-isotopes.html').is_file() else None
        }
        assert z in CUSTOM or result['elements'][str(z)]['summary']
    assert len(result['elements']) == 118
    (ROOT / 'data/elements.json').write_text(json.dumps(result, indent=2) + '\n')
    return result

if __name__ == '__main__':
    build()
    print('Built 118 central element records; blank and unsupported values remain unavailable.')
