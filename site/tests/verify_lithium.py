"""Lithium content, template, isotope, and navigation checks without browser dependencies."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit, parse_qs
import json
import re
ROOT = Path(__file__).resolve().parents[1]
hydrogen = (ROOT / 'hydrogen.html').read_text()
lithium = (ROOT / 'lithium.html').read_text()
registry = json.loads((ROOT / 'learn-more-topics.js').read_text().split('window.LEARN_MORE_TOPICS = ')[1].removesuffix(';\n'))
dataset = json.loads((ROOT / 'data/isotopes.js').read_text().split('window.ISOTOPE_DATA = ')[1].removesuffix(';\n'))
normalize = lambda s: re.sub(r'#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b', '#COLOR', s.replace('lithium', 'hydrogen'))
assert normalize(re.search(r'<style>(.*?)</style>', hydrogen, re.S)[1]) == normalize(re.search(r'<style>(.*?)</style>', lithium, re.S)[1])
for section in ['properties-title', 'appearance-title', 'occurrence-title', 'isotopes-title', 'facts-title', 'uses-title']:
    assert f'id="{section}"' in lithium
for css_class in ['property-card', 'appearance-item', 'use-card']:
    assert lithium.count(f'class="{css_class}"') == hydrogen.count(f'class="{css_class}"')
assert re.findall(r'<section class="([^"]+)" aria-labelledby="([^"]+)"', lithium) == re.findall(r'<section class="([^"]+)" aria-labelledby="([^"]+)"', hydrogen)
assert '<title>Lithium (Li)</title>' in lithium
assert '<span class="tile-symbol">Li</span>' in lithium
assert '<span class="tile-number">3</span>' in lithium
for value in ['453.65 K', '180.50°C', '1615 K', '1342°C', '0.534 g/cm³', '182 pm', 'Non-bonded', '1s² 2s¹']:
    assert value in lithium
assert lithium.count('class="nucleus-proton"') == 3
assert lithium.count('class="nucleus-neutron"') == 4
assert lithium.count('class="lithium-electron"') == 3
inner = re.search(r'<g class="lithium-shell-electrons inner">(.*?)</g>', lithium)[1]
assert inner.count('class="lithium-electron"') == 2
assert "const storagePrefix = 'lithium-page:editor:v1:'" in lithium
assert 'src="learn-more.js"' in lithium
entries = re.findall(r'data-learn-more="([^"]+)" data-learn-more-href="([^"]+)" data-learn-more-title="([^"]+)"', lithium)
assert len(entries) == 20
for topic, href, title in entries:
    assert registry[topic]['title'] == title and registry[topic]['source'] == 'lithium.html'
    assert parse_qs(urlsplit(href).query)['topic'] == [topic]
    assert (ROOT / urlsplit(href).path).is_file()

class Structure(HTMLParser):
    def __init__(self): super().__init__(); self.stack = []
    def handle_starttag(self, tag, attrs):
        if tag not in ['meta', 'link', 'input', 'br', 'hr', 'img']: self.stack.append(tag)
    def handle_endtag(self, tag): assert self.stack.pop() == tag, tag
for name in ['lithium.html', 'lithium-isotopes.html', 'lithium-explanation.html']:
    text = (ROOT / name).read_text()
    parser = Structure(); parser.feed(text); assert not parser.stack
    ids = re.findall(r'\bid="([^"]+)"', text); assert len(ids) == len(set(ids))
    for ref in re.findall(r'(?:href|src)="([^"]+)"', text):
        parsed = urlsplit(ref.replace('&amp;', '&'))
        if parsed.scheme: continue
        if parsed.path: assert (ROOT / unquote(parsed.path)).exists(), (name, ref)
        elif parsed.fragment: assert parsed.fragment in ids, (name, ref)
    assert 'hydrogen' not in text.lower()
index = (ROOT / 'lithium-isotopes.html').read_text()
cards = re.findall(r'<a class="lithium-isotope-card".*?</a>', index, re.S)
observed = [r for r in dataset['elements']['3']['isotopes'] if r[2]]
assert len(cards) == len(observed)
for card, (mass, stability, _) in zip(cards, observed):
    assert f'mass={mass}"' in card
    assert card.count('class="nucleus-proton"') == 3
    assert card.count('class="nucleus-neutron"') == mass - 3
    assert card.count('class="lithium-electron"') == 3
    assert ('Stable' if stability == 'stable' else 'Stability not determined' if stability == 'unknown' else 'Radioactive') in card
assert 'hydrogen-nebula' not in (ROOT / 'lithium-atmosphere.css').read_text()
assert 'prefers-reduced-motion: no-preference' in (ROOT / 'lithium-atmosphere.css').read_text()
assert '36s' in (ROOT / 'lithium-atmosphere.css').read_text()
print('PASS: Lithium template/layout parity, values, atomic counts, 20 Learn More topics, valid local links, unique IDs, isolated editor storage, complete versioned isotope overview, and reduced-motion metal background.')
