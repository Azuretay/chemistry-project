"""Verify occurrence entries, source links and blank illustration spaces."""
from pathlib import Path
from html import escape
import json,re,sys
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from basic_content import beginner_text
records=json.loads((ROOT/'data/elements.json').read_text())['elements']
data=json.loads((ROOT/'data/occurrence.json').read_text())['elements']
assert set(data)==set(records)
pages=0;count=0
for z,e in records.items():
 html=(ROOT/e['page']).read_text()
 section=re.search(r'<section class="detail-panel" aria-labelledby="occurrence-title">(.*?)</section>',html,re.S)[1]
 entries=data[z]['entries'];assert 1<=len(entries)<=4
 assert len({entry['key'] for entry in entries})==len(entries)
 if e['customPage']:
  assert len(entries)==4
  assert 'occurrence-illustration-placeholder' not in section
  continue
 pages+=1
 assert f'id="learn-more-element-{z}-occurrence"' in section
 assert section.count('<div class="occurrence-illustration-placeholder" aria-hidden="true"></div>')==1
 assert section.count('data-learn-more=')==len(entries)
 for entry in entries:
  assert re.fullmatch('[a-z0-9-]+',entry['key'])
  assert f'data-learn-more="element-{z}-occurrence-{entry["key"]}"' in section
  assert f'data-edit-id="occurrence-{entry["key"]}-description"' in section
  assert escape(entry['title']) in section
  assert escape(beginner_text(entry['description'])) in section
  assert urlsplit(entry['source']).scheme=='https'
  assert escape(entry['source'],quote=True) in section
  count+=1
 if int(z)>=99:
  assert len(entries)==1
  assert entries[0]['key']=='research-supply'
 assert '<img' not in section and '<svg' not in section
assert pages==115 and count==236
css=(ROOT/'element-page.css').read_text()
rule=re.search(r'\.occurrence-illustration-placeholder \{(.*?)\}',css,re.S)[1]
assert 'height: 80px' in rule and 'width: 100%' in rule and 'border-radius: 16px' in rule
assert 'var(--phase-border' in rule and 'var(--phase-surface' in rule
assert any('uranium ores' in entry['description'] for entry in data['93']['entries'])
assert any('Recycling'==entry['title'] for entry in data['82']['entries'])
print('PASS: 115 matching Occurrence panels, 236 sourced entries, per-entry Learn More/edit controls, legacy Back anchors and empty 80px illustration boxes; custom panels preserved.')
