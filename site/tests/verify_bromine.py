"""Verify Bromine science, routes, and structural parity with the Lithium template."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, parse_qs, unquote
import json
import re
import subprocess
ROOT = Path(__file__).resolve().parents[1]
page = (ROOT / 'bromine.html').read_text()
lithium = (ROOT / 'lithium.html').read_text()
registry = json.loads((ROOT / 'learn-more-topics.js').read_text().split('window.LEARN_MORE_TOPICS = ')[1].removesuffix(';\n'))
data = json.loads((ROOT / 'data/isotopes.js').read_text().split('window.ISOTOPE_DATA = ')[1].removesuffix(';\n'))
assert '<title>Bromine (Br)</title>' in page
assert '<span class="tile-number">35</span>' in page and '<span class="tile-symbol">Br</span>' in page
assert 'data-element-theme="bromine"' in page
assert page.count('class="nucleus-proton"') == 35
assert page.count('class="nucleus-neutron"') == 44
assert page.count('class="model-electron"') == 35
shells = re.findall(r'<g class="model-shell-electrons" data-shell="\d"[^>]*>(.*?)</g>',page)
assert [s.count('class="model-electron"') for s in shells] == [2,8,18,7]
for value in ['Bromine-79', '44 Neutrons', '35 Protons', '35 Electrons', 'Liquid at 25°C and 1 atm', '79.904', '185 pm', '266 K', '332 K', '3.1028 g/cm³', '2.96', '[Ar] 3d¹⁰ 4s² 4p⁵']:
    assert value in page, value
# Layout and responsive CSS stay identical after normalizing only colors and element names.
a = re.search(r'<style>(.*?)</style>',page,re.S)[1]
b = re.search(r'<style>(.*?)</style>',lithium,re.S)[1]
normalize=lambda s:re.sub(r'#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b','#COLOR',s.replace('bromine','element').replace('lithium','element'))
assert normalize(a)==normalize(b)
assert re.findall(r'<section class="([^"]+)" aria-labelledby="([^"]+)"',page)==re.findall(r'<section class="([^"]+)" aria-labelledby="([^"]+)"',lithium)
for name in ['property-card','appearance-item','use-card']:
    assert page.count(f'class="{name}"')==lithium.count(f'class="{name}"')
preview=re.search(r'<ul class="isotope-list">(.*?)</ul>',page,re.S)[1]
assert re.findall(r'element=35&amp;mass=(\d+)',preview)==['79','81']
assert preview.count('>Stable</span>')==2
for mass in [79,81]:assert [mass,'stable',1] in data['elements']['35']['isotopes']
assert 'bromine-page:editor:v1:' in page and 'lithium-page:' not in page
entries=re.findall(r'data-learn-more="([^"]+)" data-learn-more-href="([^"]+)" data-learn-more-title="([^"]+)"',page)
assert len(entries)==20
for topic,href,title in entries:
    assert registry[topic]['title']==title and registry[topic]['source']=='bromine.html'
    assert parse_qs(urlsplit(href).query)['topic']==[topic]
class Structure(HTMLParser):
    def __init__(self):super().__init__();self.stack=[]
    def handle_starttag(self,tag,attrs):
        if tag not in ['link','meta','input','img','br','hr']:self.stack.append(tag)
    def handle_endtag(self,tag):assert self.stack.pop()==tag,tag
for name in ['bromine.html','bromine-isotopes.html','bromine-explanation.html']:
    html=(ROOT/name).read_text();parser=Structure();parser.feed(html);assert not parser.stack
    ids=re.findall(r'\bid="([^"]+)"',html);assert len(ids)==len(set(ids))
    for ref in re.findall(r'(?:href|src)="([^"]+)"',html):
        target=urlsplit(ref.replace('&amp;','&'))
        if target.scheme:continue
        if target.path:assert (ROOT/unquote(target.path)).exists(),(name,ref)
        elif target.fragment:assert target.fragment in ids,(name,ref)
    assert 'lithium' not in html.lower(),name
index=(ROOT/'bromine-isotopes.html').read_text()
expected=[r[0] for r in data['elements']['35']['isotopes'] if r[2]]
assert [int(x) for x in re.findall(r'element=35&amp;mass=(\d+)',index)]==expected
assert len(re.findall(r'id="br-(?:79|81)-stability">Stable</span>',index))==2
assert 'no-preference' in (ROOT/'bromine-theme.css').read_text()
for i,script in enumerate(re.findall(r'<script>(.*?)</script>',page,re.S)):
    path=Path(f'/tmp/bromine-inline-{i}.js');path.write_text(script);subprocess.run(['node','--check',str(path)],check=True)
print('PASS: 35p/44n/35e, shell counts 2–8–18–7, two stable previews, all isotope links, 20 topic routes, green theme, template parity, editor isolation, HTML structure, and script syntax.')
