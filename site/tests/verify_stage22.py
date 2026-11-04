"""Verify shared control wiring and byte-identical regeneration outside the project."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import tempfile,shutil,subprocess,sys,json,os
ROOT=Path(__file__).resolve().parents[1]
class Page(HTMLParser):
 def __init__(self,s):super().__init__();self.tags=[];self.feed(s)
 def handle_starttag(self,t,a):self.tags.append((t,dict(a)))
records=json.loads((ROOT/'data/elements.json').read_text())['elements']
isotopes=json.loads((ROOT/'data/isotopes.js').read_text().split('=',1)[1].strip().rstrip(';'))['elements']
assert len(records)==len(isotopes)==118
assert sum(len(e['isotopes']) for e in isotopes.values())==3557
pages=list(ROOT.glob('*.html'));assert len(pages)==241
for p in pages:
 html=p.read_text();page=Page(html)
 assert html.count('src="animation-controls.js" defer')==1,p.name
 assert html.count('href="animation-controls.css"')==1,p.name
 assert html.index('src="data/phase-data.js"')<html.index('src="temperature.js"'),p.name
 if p.name=='chem table.html':
  # Blocking body scripts execute before the deferred head control script.
  assert '<script src="temperature.js"></script>' in html
  assert '<script src="animation-controls.js" defer></script>' in html
 else:assert html.index('src="temperature.js"')<html.index('src="animation-controls.js"'),p.name
 assert 'class="temperature-controls"' in html or 'aria-label="Return navigation"' in html,p.name
 for t,a in page.tags:
  value=a.get('src') if t=='script' else a.get('href') if t=='link' else None
  if value:
   parsed=urlsplit(value)
   if not parsed.scheme:assert (ROOT/unquote(parsed.path)).is_file(),(p.name,value)
for template in ['element-page.html','element-isotopes.html']:
 text=(ROOT/'templates'/template).read_text();assert 'animation-controls.js' in text and 'animation-controls.css' in text
# Run the real generators on a copy, so verification never edits original pages/data.
with tempfile.TemporaryDirectory(prefix='chemistry-stage22-regeneration-') as folder:
 copied=Path(folder)/'site'
 shutil.copytree(ROOT,copied,ignore=shutil.ignore_patterns('node_modules','__pycache__'))
 expected={p.name:p.read_bytes() for p in pages}
 for script in ['build_element_pages.py','build_isotope_pages.py','clean_isotope_models.py']:
  result=subprocess.run([sys.executable,'-B',str(copied/'scripts'/script)],cwd=copied,env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'},capture_output=True,text=True)
  assert result.returncode==0,result.stdout+result.stderr
 for name,content in expected.items():assert (copied/name).read_bytes()==content,('Regeneration lost a shared control or lazy-model correction',name)
print('PASS: 241 page/control resources and script order; 118 elements, 118 listings, 3,557 records; shared templates, exact page regeneration and static-model cleanup preserve corrections in an isolated copy.')
