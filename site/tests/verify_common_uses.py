"""Verify Common Uses coverage, source metadata, card content and scoped rendering."""
from pathlib import Path
from html import escape,unescape
import json,re
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
uses=json.loads((ROOT/'data/common-uses.json').read_text())['elements']
elements=json.loads((ROOT/'data/elements.json').read_text())['elements']
icons=json.loads((ROOT/'templates/use-icons.json').read_text())
assert set(uses)==set(elements)==set(map(str,range(1,119)))
allowed={'periodic-table.rsc.org','www.cancer.gov','science.nasa.gov','pds.nasa.gov'}
count=0
for z,e in elements.items():
 html=(ROOT/e['page']).read_text()
 section=re.search(r'<section class="detail-panel" aria-labelledby="uses-title">(.*?)</section>',html,re.S)[1]
 rendered=re.findall(r'<li class="use-card".*?</li>',section,re.S)
 cards=uses[z]['cards']
 assert 1<=len(cards)<=4 and len(rendered)==len(cards),e['name']
 assert len(set(c['key'] for c in cards))==len(cards)
 for card,content in zip(cards,rendered):
  assert re.fullmatch('[a-z0-9-]+',card['key'])
  assert len(card['description'])>=30
  assert escape(card['title']) in content and escape(card['description']) in content,(e['name'],card['key'])
  source=urlsplit(card['source']);assert source.scheme=='https' and source.hostname in allowed
  if not e['customPage']:
   assert card['material'] in ('element','compound','alloy','isotope','research')
   assert card['status'] in ('established','specialized','historical','research-only')
   assert card['icon'] in icons and icons[card['icon']] in content
   assert f'data-learn-more="element-{z}-use-{card["key"]}"' in content
   assert f'data-edit-id="use-{card["key"]}-description"' in content
   assert escape(card['source'],quote=True) in section
  count+=1
 if not e['customPage']:
  assert f'id="learn-more-element-{z}-uses"' in section,'legacy explanation Back anchor remains valid'
 if int(z)>=99 or int(z) in (85,87,91,97):
  assert len(cards)==1 and cards[0]['status']=='research-only'
  assert cards[0]['title']=='Research Only'
# Important scientific distinctions and supplemental primary sources.
assert '99m' in uses['43']['cards'][0]['description'] and 'excited' in uses['43']['cards'][0]['description']
assert any('dioxide' in c['description'] and c['material']=='compound' for c in uses['22']['cards'])
assert any('cancer.gov' in c['source'] for c in uses['71']['cards'])
assert all(c['status']=='research-only' for c in uses['89']['cards'])
assert any('nasa.gov' in c['source'] and '238' in c['description'] for c in uses['94']['cards'])
assert any('nasa.gov' in c['source'] and '244' in c['description'] for c in uses['96']['cards'])
assert count==293
print('PASS: 118 elements, 293 sourced use cards, correct material/status metadata, original custom content, reusable icons, per-card Learn More/edit controls and legacy Back anchors.')
