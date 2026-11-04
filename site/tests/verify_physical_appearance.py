"""Check sourced appearance fields and genuinely empty illustration spaces."""
from pathlib import Path
from html import escape
import json,re
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
records=json.loads((ROOT/'data/elements.json').read_text())['elements']
data=json.loads((ROOT/'data/physical-appearance.json').read_text())['elements']
assert set(data)==set(records)
count=0
for z,e in records.items():
 html=(ROOT/e['page']).read_text()
 section=re.search(r'<section class="detail-panel" aria-labelledby="appearance-title">(.*?)</section>',html,re.S)[1]
 assert section.count('class="appearance-item"')==4
 if e['customPage']:
  assert 'appearance-illustration-placeholder' not in section
  continue
 count+=1
 for field in ['color','odor']:
  expected=escape(data[z][field] or 'Not stated in the reference')
  assert f'data-edit-id="physical-{field}"' in section
  assert f'>{expected}</span>' in section,(e['name'],field)
 assert section.count('<div class="appearance-illustration-placeholder" aria-hidden="true"></div>')==1,e['name']
 assert len(re.findall(r'data-learn-more=',section))==4
 assert 'at 25°C, ≈1 atm' in section
 for source in data[z]['sources']:
  assert urlsplit(source).scheme=='https'
  assert escape(source,quote=True) in section
 for field in ['color','odor']:
  if data[z][field] is None:assert 'Not stated in the reference' in section
 assert 'Not separately tabulated' not in section
assert count==115
assert data['2']['color']=='Colorless' and data['2']['odor']=='Odorless'
assert data['17']['color']=='Yellow-green' and 'irritating' in data['17']['odor']
assert 'depending on form' in data['15']['color']
for z in ['85','87',*map(str,range(100,119))]:assert data[z]['color'] is None and data[z]['odor'] is None
css=(ROOT/'element-page.css').read_text()
rule=re.search(r'\.appearance-illustration-placeholder \{(.*?)\}',css,re.S)[1]
assert 'height: 56px' in rule and 'width: 100%' in rule and 'border-radius: 16px' in rule
assert 'var(--phase-border' in rule and 'var(--phase-surface' in rule
print('PASS: 118 appearance records; 115 matching four-row panels with sourced fields and empty 56px illustration boxes; custom illustrations preserved; unreported data remains explicit.')
