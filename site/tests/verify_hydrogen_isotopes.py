"""Verify compositions, model particle counts, links, and animation constraints."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, parse_qs
import json

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'data/isotopes.js').read_text().split('window.ISOTOPE_DATA = ')[1].removesuffix(';\n'))
class Cards(HTMLParser):
    def __init__(self):
        super().__init__(); self.cards = []; self.current = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'a' and a.get('class') == 'hydrogen-isotope-card':
            self.current = {'href': a['href'], 'p': 0, 'n': 0, 'e': 0, 'text': []}
            self.cards.append(self.current)
        if self.current and tag == 'circle':
            key = {'atom-proton': 'p', 'atom-neutron': 'n', 'atom-electron': 'e'}.get(a.get('class'))
            if key: self.current[key] += 1
    def handle_endtag(self, tag):
        if tag == 'a': self.current = None
    def handle_data(self, text):
        if self.current and text.strip(): self.current['text'].append(text.strip())
parser = Cards(); html = (ROOT / 'hydrogen-isotopes.html').read_text(); parser.feed(html)
assert len(parser.cards) == 7
for mass, card in enumerate(parser.cards, 1):
    assert (card['p'], card['n'], card['e']) == (1, mass - 1, 1)
    assert '¹²³⁴⁵⁶⁷'[mass - 1] + 'H' in card['text']
    assert ('Stable' if mass <= 2 else 'Radioactive') in card['text']
    abundance = ['Approximately 99.98%', 'Approximately 0.02%', 'Trace amounts'][mass - 1] if mass <= 3 else 'No measurable natural abundance'
    assert 'Natural abundance:' in card['text'] and abundance in card['text']
    route = urlsplit(card['href']); query = parse_qs(route.query)
    assert (ROOT / route.path).is_file()
    assert query == {'element': ['1'], 'mass': [str(mass)]}
    assert [mass, 'stable' if mass <= 2 else 'radioactive', 1] in data['elements']['1']['isotopes']
css = (ROOT / 'hydrogen-isotopes.css').read_text()
assert 'grid-template-columns: repeat(2, minmax(0, 1fr))' in css
assert '@media (max-width: 640px)' in css and 'grid-template-columns: minmax(0, 1fr)' in css
assert '@media (prefers-reduced-motion: no-preference)' in css
assert '6s linear infinite paused' in css
assert '.hydrogen-isotope-card:hover .atom-electron-track' in css
assert '.hydrogen-isotope-card:focus-visible .atom-electron-track' in css
assert 'quantum electron orbitals' in html and 'unbound nuclear resonances' in html
assert 'href="hydrogen-isotopes.html"' in (ROOT / 'hydrogen.html').read_text()
assert html.count('<script') == 5
for script in ['learn-more.js', 'data/phase-data.js', 'data/phase-models.js', 'temperature.js', 'animation-controls.js']:
    assert f'<script src="{script}" defer></script>' in html
assert html.count('data-temperature-input') == 1 and html.count('data-phase-indicator') == 1
assert 'percentages are approximate' in html and 'vary between natural samples' in html
assert 'data-learn-more="hydrogen-natural-abundance"' in html
assert html.index('id="natural-abundance-note"') > html.rindex('</svg>')  # Shared help is outside card links.
print('PASS: seven cards, exact nuclear/electron compositions, stability labels, valid detail routes, two-column/mobile rules, keyboard animation and reduced-motion gating.')
