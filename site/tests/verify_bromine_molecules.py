"""Check mode, particle count, conservative movement bounds, and motion accessibility."""
from pathlib import Path
from html.parser import HTMLParser
import math
import re
ROOT=Path(__file__).resolve().parents[1]
html=(ROOT/'bromine.html').read_text()
css=(ROOT/'bromine-molecules.css').read_text()
class Molecules(HTMLParser):
    def __init__(self):super().__init__();self.molecules=[];self.atoms=0;self.mode=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'br2-model' in a.get('class','').split():self.mode=a.get('data-phase');assert a.get('role')=='img'
        if a.get('class')=='br2-molecule':
            values=dict(re.findall(r'(--[a-z]+):\s*([^;]+)',a['style']))
            self.molecules.append(values)
        if a.get('class')=='br2-atom':self.atoms+=1
parser=Molecules();parser.feed(html)
assert parser.mode=='liquid'
assert len(parser.molecules)==12 and parser.atoms==24
assert len({m['--rate'] for m in parser.molecules})==12
assert len({m['--delay'] for m in parser.molecules})==12
assert '--br2-liquid-duration: 12s' in css
assert 'height: 56px' in css and 'overflow: hidden' in css and 'contain: paint' in css
assert '@media (prefers-reduced-motion: no-preference)' in css
assert re.findall(r'@keyframes\s+([\w-]+)',css)==['br2-liquid-slide']
assert '[data-phase="solid"]' not in css and '[data-phase="gas"]' not in css
assert 'transition:' not in css and '<script src="bromine-molecules' not in html
# A rotated 24x11px molecule fits inside a disk of this radius at every angle.
radius=math.hypot(12,5.5)
for width in [96,120,160,188,240,320,480,900]:
    # Existing illustration has 1px borders and a 56px border-box height.
    inner_width=width-2;inner_height=54
    field_width=min(inner_width-24,240);field_height=inner_height-12
    field_left=(inner_width-field_width)/2
    for m in parser.molecules:
        x=min(max(float(m['--x'].removesuffix('%'))/100*field_width,24),field_width-24)
        y=float(m['--y'].removesuffix('%'))/100*field_height
        dx=abs(float(m['--dx'].removesuffix('px')));dy=abs(float(m['--dy'].removesuffix('px')))
        assert field_left+x-dx-radius>0
        assert field_left+x+dx+radius<inner_width
        assert 6+y-dy-radius>0
        assert 6+y+dy+radius<inner_height
print('PASS: 12 paired molecules, liquid-only mode, independent timings, 56px container, reduced-motion gating, and safe movement bounds across narrow/wide containers.')
