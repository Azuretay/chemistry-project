"""Verify the Hydrogen/Phosphorus pilot or all landing-page atoms and topbar controls."""
from html.parser import HTMLParser
from pathlib import Path
import argparse
import json
import re
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from atomic_models import shell_counts
parser = argparse.ArgumentParser(); parser.add_argument('--pilot', action='store_true'); args = parser.parse_args()
records = json.loads((ROOT / 'data/elements.json').read_text())['elements']
isotopes = json.loads((ROOT / 'data/isotopes.js').read_text().split('=',1)[1].strip().rstrip(';'))['elements']

class Page(HTMLParser):
    def __init__(self, html):
        super().__init__();self.stack=[];self.tags=[];self.shells={};self.active_shell=None;self.feed(html)
    def handle_starttag(self, tag, attrs):
        a=dict(attrs);self.tags.append((tag,a,list(self.stack)))
        if a.get('class') == 'model-shell-electrons': self.active_shell=a.get('data-shell','1')
        if a.get('class') == 'model-electron': self.shells[self.active_shell]=self.shells.get(self.active_shell,0)+1
        if tag not in ['meta','link','input','br','hr','img']: self.stack.append((tag,a))
    def handle_endtag(self,tag):
        assert self.stack and self.stack[-1][0] == tag, tag
        _, a=self.stack.pop()
        if a.get('class') == 'model-shell-electrons':self.active_shell=None

for key in (['1','15'] if args.pilot else records):
    e=records[key];html=(ROOT/e['page']).read_text();p=Page(html)
    mass={1:1,3:7,35:79}.get(e['number'],isotopes[key]['initial'][0])
    count=lambda cls:sum(a.get('class')==cls for _,a,_ in p.tags)
    if e['number'] == 3:  # Lithium intentionally retains its original custom SVG.
        assert count('nucleus-proton') == 3
        assert count('nucleus-neutron') == 4
        assert count('lithium-electron') == 3
        shells = re.findall(r'<g class="lithium-shell-electrons [^"]+">(.*?)</g>', html)
        assert [part.count('class="lithium-electron"') for part in shells] == [2,1]
    else:
        assert count('nucleus-proton')==e['number'],e['name']
        assert count('nucleus-neutron')==mass-e['number'],e['name']
        assert count('model-electron')==e['number'],e['name']
        assert list(p.shells.values())==[n for n in shell_counts(e['properties']['ElectronConfiguration'],e['number']) if n],e['name']
    controls=[(a,anc) for _,a,anc in p.tags if 'data-temperature-controls' in a]
    assert len(controls)==1,e['name']
    assert any(a.get('class')=='dashboard-topbar' for _,a in controls[0][1]),e['name']
    assert not any(a.get('class')=='dashboard-main' for _,a in controls[0][1]),e['name']
    assert sum('data-temperature-input' in a for _,a,_ in p.tags)==1
    assert 'temperature-navigation.css' in html
    # Search form closes immediately before the control; no intervening UI.
    assert re.search(r'</form>\s*<section class="temperature-controls"',html)
    assert not p.stack,e['name']
print('PASS: correct nuclear/electron compositions, source-derived shells, one shared slider beside search, and valid HTML for '+('Hydrogen/Phosphorus pilot.' if args.pilot else 'all 118 elements.'))

css = (ROOT/'atomic-model.css').read_text()
lithium_css = (ROOT/'lithium-theme.css').read_text()
for paints in ['fill: #427bc4; stroke: #b7d7ff', 'fill: #788b9c; stroke: #d5e1eb', 'fill: #d3e9ff; stroke: #75b4f3', 'stroke: #83b9f15c']:
    assert paints in css and paints in lithium_css
assert 'animation: element-shell-turn 6s linear infinite' in css
assert 'animation-play-state: paused' in css and 'prefers-reduced-motion: reduce' in css
print('PASS: Lithium sphere colors, shell strokes, rotation style, hover pause and reduced motion.')
