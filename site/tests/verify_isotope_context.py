"""Check every compiled isotope context against the original scientific inputs."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import hashlib,json,re
ROOT=Path(__file__).resolve().parents[1]
raw=(ROOT/'data/nubase2020.txt').read_bytes()
isotopes=json.loads((ROOT/'data/isotopes.js').read_text().split('=',1)[1].strip().rstrip(';'))['elements']
extra={}
for line in raw.decode().splitlines():
 if not line or line.startswith('#'):continue
 z,a,state=int(line[4:7]),int(line[:3]),line[7]
 if not 1<=z<=118 or state!='0':continue
 abundance=re.search(r'IS=([0-9.]+)',line[119:])
 extra[z,a]=(line[69:78].strip() or None,line[78:80].strip() or None,abundance[1] if abundance else None)
count=0
for z,source in isotopes.items():
 path=ROOT/f'data/isotope-context/{z}.js'
 context=json.loads(path.read_text().split('=',1)[1].strip().rstrip(';'))
 assert context['number']==int(z) and sum(context['shells'])==int(z)
 assert context['sourceSha256']==hashlib.sha256(raw).hexdigest()
 assert (ROOT/context['page']).is_file() and (ROOT/context['listing']).is_file()
 assert set(map(int,context['isotopes']))=={r[0] for r in source['isotopes']}
 for mass,stability,observed in source['isotopes']:
  r=context['isotopes'][str(mass)]
  assert r['stability']==stability and r['observed']==bool(observed)
  assert (r['halfLife'],r['halfLifeUnit'],r['naturalAbundancePercent'])==extra[int(z),mass]
  assert r['halfLifeEstimated']==('#' in (r['halfLife'] or ''))
  count+=1
 assert path.stat().st_size<30000,path
assert count==3557
class Page(HTMLParser):
 def __init__(self,html):super().__init__();self.stack=[];self.ids=[];self.links=[];self.inputs=0;self.feed(html)
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id'])
  if tag in ['a','script','link']:
   href=a.get('href',a.get('src'))
   if href:self.links.append(href)
  if 'data-temperature-input' in a:
   self.inputs+=1;assert any(v.get('class')=='dashboard-topbar' for _,v in self.stack)
  if tag not in ['meta','link','input','br','img','hr']:self.stack.append((tag,a))
 def handle_endtag(self,tag):assert self.stack.pop()[0]==tag,tag
html=(ROOT/'isotope.html').read_text();page=Page(html)
assert not page.stack and len(page.ids)==len(set(page.ids)) and page.inputs==1
for name in ['atom-title','properties-title','appearance-title','occurrence-title','isotopes-title','facts-title','uses-title','dashboard-search','text-editor']:
 assert name in page.ids
for href in page.links:
 url=urlsplit(href)
 if url.scheme:continue
 if url.path:assert (ROOT/unquote(url.path)).is_file(),href
 if url.fragment:assert url.fragment in page.ids,href
assert html.index('src="isotope-page.js"')<html.index('src="isotope-dashboard.js"')
assert 'Parent-element phase' in html and 'Isotope-specific phase measurements' in html
print('PASS: 118 compact contexts; all 3,557 records match the raw half-life/abundance fields and isotope dataset; valid dashboard structure, shared controls, links and scientific scope labels.')
