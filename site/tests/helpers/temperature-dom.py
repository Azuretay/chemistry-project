"""Serialize real page structure for the temperature audit without a browser dependency."""
from html.parser import HTMLParser
from pathlib import Path
import json,sys,subprocess
ROOT=Path(__file__).resolve().parents[2]
class Page(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.nodes=[];self.stack=[];self.styles=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);i=len(self.nodes);self.nodes.append({'tag':tag,'attrs':a,'parent':self.stack[-1] if self.stack else None,'text':''})
  if tag not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):self.stack.append(i)
 def handle_startendtag(self,tag,attrs):
  self.handle_starttag(tag,attrs)
  if self.stack and self.nodes[self.stack[-1]]['tag']==tag:self.stack.pop()
 def handle_endtag(self,tag):
  for j in range(len(self.stack)-1,-1,-1):
   if self.nodes[self.stack[j]]['tag']==tag:self.stack=self.stack[:j];break
 def handle_data(self,text):
  if self.stack:self.nodes[self.stack[-1]]['text']+=text
records=json.loads((ROOT/'data/elements.json').read_text())['elements']
pages=[]
for z,e in records.items():
 for file in (e['page'],e['isotopeListing']):
  p=Page();p.feed((ROOT/file).read_text())
  if file=='bromine-isotopes.html':
   # Audit the actual lazy-created particles as well as static card surfaces.
   # Their original Bromine classes must retain independent phase/stability paints.
   models=json.loads(subprocess.check_output(['node',str(ROOT/'tests/helpers/isotope-models.cjs'),file],cwd=ROOT,text=True))
   slots={int(n['attrs']['data-mass']):i for i,n in enumerate(p.nodes) if 'data-isotope-model' in n['attrs']}
   def append(node,parent):
    index=len(p.nodes);p.nodes.append({'tag':node['tag'],'attrs':node['attrs'],'parent':parent,'text':''})
    for child in node['children']:append(child,index)
   for model in models:append(model['svg'],slots[model['mass']])
  pages.append({'file':file,'number':int(z),'listing':file==e['isotopeListing'],'nodes':p.nodes})
detail=Page();detail.feed((ROOT/'isotope.html').read_text())
table=Page();table.feed((ROOT/'chem table.html').read_text())
result=json.dumps({'pages':pages,'detail':detail.nodes,'table':table.nodes},separators=(',',':'))
if len(sys.argv)>1:Path(sys.argv[1]).write_text(result)
else:print(result)
