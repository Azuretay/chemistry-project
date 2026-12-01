"""Check every particle, status, and destination in the Bromine overview."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, parse_qs
import json
import re
import subprocess
ROOT=Path(__file__).resolve().parents[1]
html=(ROOT/'bromine-isotopes.html').read_text()
data=json.loads((ROOT/'data/isotopes.js').read_text().split('window.ISOTOPE_DATA = ')[1].removesuffix(';\n'))
expected=[r for r in data['elements']['35']['isotopes'] if r[2]]
class Cards(HTMLParser):
    def __init__(self):super().__init__();self.cards=[];self.current=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);classes=a.get('class','').split()
        if tag=='a' and 'bromine-isotope-card' in classes:
            self.current={'href':a['href'],'classes':classes,'models':[],'text':[]};self.cards.append(self.current)
        if not self.current:return
        if 'data-isotope-model' in a:self.current['models'].append(a)
    def handle_endtag(self,tag):
        if tag=='a':self.current=None
    def handle_data(self,text):
        if self.current and text.strip():self.current['text'].append(text.strip())
parser=Cards();parser.feed(html)
assert len(parser.cards)==len(expected)==31
assert '<svg' not in html and '<circle' not in html
configuration=json.loads(re.search(r'id="isotope-model-data">(.*?)</script>',html)[1])
assert configuration=={'number':35,'shells':[2,8,18,7],'theme':'bromine'}
# Count particles from the actual shared JavaScript renderer after lazy mounting,
# rather than treating missing static SVG markup as a missing scientific model.
rendered=json.loads(subprocess.check_output(['node',str(ROOT/'tests/helpers/isotope-models.cjs'),'bromine-isotopes.html'],cwd=ROOT,text=True))
assert [m['mass'] for m in rendered]==[r[0] for r in expected]
def walk(node):
    yield node
    for child in node['children']:yield from walk(child)
stable=[];unknown=[]
for card,(mass,status,observed),model in zip(parser.cards,expected,rendered):
    route=urlsplit(card['href']);assert route.path=='isotope.html'
    assert parse_qs(route.query)=={'element':['35'],'mass':[str(mass)]}
    nodes=list(walk(model['svg']))
    def count(cls):return sum(cls in n['attrs'].get('class','').split() for n in nodes)
    assert (count('nucleus-proton'),count('nucleus-neutron'),count('bromine-electron'))==(35,mass-35,35)
    assert [len(n['children']) for n in nodes if 'data-shell' in n['attrs']]==[2,8,18,7]
    assert len(card['models'])==1
    slot=card['models'][0]
    assert slot['data-mass']==str(mass) and slot['role']=='img'
    assert slot['aria-label']==f'Schematic: 35 protons, {mass-35} neutrons, 35 electrons'
    assert slot['aria-describedby']=='bromine-model-note'
    assert status in card['classes']
    assert f'Bromine-{mass}' in card['text']
    assert ''.join('⁰¹²³⁴⁵⁶⁷⁸⁹'[int(n)] for n in str(mass))+'Br' in card['text']
    label={'stable':'Stable','radioactive':'Radioactive','unknown':'Stability not determined','particle-unstable':'Particle-unstable'}[status]
    assert label in card['text']
    if status=='stable':stable.append(mass)
    if status=='unknown':unknown.append(mass);assert 'Radioactive' not in card['text']
assert stable==[79,81] and unknown==[68]
assert 'Predicted entries and later discoveries are outside this list; missing stability information is labeled rather than guessed.' in html
assert 'through October 30, 2020' in html
assert 'https://www-nds.iaea.org/amdc/ame2020/NUBASE2020.pdf' in html
assert 'https://www.ciaaw.org/bromine.htm' in html
assert 'not quantum electron orbitals' in html
css=(ROOT/'bromine-isotopes.css').read_text()
hcss=(ROOT/'hydrogen-isotopes.css').read_text()
for geometry in ['grid-template-columns: repeat(2, minmax(0, 1fr))','gap: 14px','grid-template-columns: minmax(0, 1fr) minmax(100px, 140px)','gap: 12px','padding: 14px','border-radius: 16px','font-size: 17px','font-size: 30px','gap: 2px 10px','font-size: 14px']:
    assert geometry in css and geometry in hcss,geometry
assert '@media (max-width: 640px)' in css and '@media (max-width: 380px)' in css
assert 'prefers-reduced-motion: no-preference' in css and 'prefers-reduced-motion: reduce' in css
assert 'linear-gradient(135deg, #492039, #322041)' in css
assert 'animation: bromine-isotope-glow 5s' in css
assert 'pointer-events: none' in css
assert re.findall(r'<script src="([^"]+)" defer></script>', html) == ['data/phase-data.js', 'data/phase-models.js', 'temperature.js', 'element-isotopes.js', 'animation-controls.js']
assert html.count('data-temperature-input') == 1 and html.count('data-phase-indicator') == 1
print('PASS: all 31 existing isotopes and links, actual lazy-model 35p/35e per atom, exact neutron counts, shell populations, accessible slots, stable/unknown labels, source scope, Hydrogen card geometry, responsive rules, and reduced-motion gating.')
