"""Clean only static isotope SVGs, using the same Lithium-style geometry as the shared renderer."""
from pathlib import Path
import json,math,re,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from atomic_models import shell_counts

def nucleus_geometry(mass):
    ring=0
    while 1+3*ring*(ring+1)<mass:ring+=1
    points=[]
    for q in range(-ring,ring+1):
        for r in range(max(-ring,-q-ring),min(ring,-q+ring)+1):
            x,y=q+r/2,r*math.sqrt(3)/2
            points.append((round(x*x+y*y,10),(math.atan2(y,x)+2*math.pi)%(2*math.pi),x,y))
    chosen=sorted(points)[:mass]
    cx=sum(p[2] for p in chosen)/mass;cy=sum(p[3] for p in chosen)/mass
    extent=max(math.hypot(p[2]-cx,p[3]-cy) for p in chosen)
    spacing=min(22,34/extent) if extent else 22
    radius=min(8.5,spacing*.39);stroke=min(1,max(.3,radius*.15))
    return [(160+(p[2]-cx)*spacing,160+(p[3]-cy)*spacing) for p in chosen],radius,stroke

def svg_model(number,mass,shells,style):
    names={
      'hydrogen':('','atom-orbit','atom-nucleus','atom-proton','atom-neutron','atom-electron-track','atom-electron','model-note'),
      'lithium':('lithium-atom','lithium-shell','lithium-nucleus','nucleus-proton','nucleus-neutron','lithium-shell-electrons','lithium-electron','model-note'),
      'bromine':('bromine-atom','bromine-shell','bromine-nucleus','nucleus-proton','nucleus-neutron','bromine-shell-electrons','bromine-electron','bromine-model-note')
    }
    css,orbit,nucleus,proton,neutron,track,electron,note=names[style]
    css=f' class="{css}"' if css else ''
    svg=[f'<svg{css} data-isotope-cleanup="true" viewBox="0 0 320 320" role="img" aria-label="Schematic: {number} protons, {mass-number} neutrons, {number} electrons" aria-describedby="{note}">']
    outer=140 if len(shells)>4 else 120
    radii=[120 if len(shells)==1 else 58+(outer-58)*i/(len(shells)-1) for i in range(len(shells))]
    for r in radii:svg.append(f'<circle class="{orbit}" cx="160" cy="160" r="{r:.8f}"/>')
    points,size,stroke=nucleus_geometry(mass)
    svg.append(f'<g class="{nucleus}">')
    for i,(x,y) in enumerate(points):
        is_proton=i<number if mass<=7 else (i+1)*number//mass>i*number//mass
        svg.append(f'<circle class="{proton if is_proton else neutron}" cx="{x:.8f}" cy="{y:.8f}" r="{size:.8f}" style="stroke-width:{stroke:.8f}"/>')
    svg.append('</g>')
    for i,count in enumerate(shells):
        if not count:continue
        cls=track+(' inner' if i==0 else ' outer') if style=='lithium' else track+(f' shell-{i+1}' if style=='bromine' else '')
        svg.append(f'<g class="{cls}" data-shell="{i+1}" style="animation-duration:{6+4*i}s">')
        phase=i*math.pi*(3-math.sqrt(5)) if len(shells)>2 else 0
        for j in range(count):
            angle=2*math.pi*j/count+phase;x,y=160+radii[i]*math.cos(angle),160+radii[i]*math.sin(angle)
            svg.append(f'<circle class="{electron}" cx="{x:.8f}" cy="{y:.8f}" r="6"/>')
        svg.append('</g>')
    svg.append('</svg>')
    return ''.join(svg)

def build():
    data=json.loads((ROOT/'data/elements.json').read_text())['elements'];count=0
    for number,name in [(1,'hydrogen'),(3,'lithium'),(35,'bromine')]:
        path=ROOT/f'{name}-isotopes.html';html=path.read_text();shells=shell_counts(data[str(number)]['properties']['ElectronConfiguration'],number)
        def replace(match):
            nonlocal count
            card=match[0];mass=int(re.search(r'&amp;mass=(\d+)',card)[1])
            # Lazy cards use the same geometry at runtime; do not embed it again.
            if 'data-isotope-model' in card:
                assert '<svg' not in card
                return card
            card,n=re.subn(r'<svg\b.*?</svg>',lambda _:svg_model(number,mass,shells,name),card,count=1,flags=re.S)
            assert n==1;count+=1;return card
        html=re.sub(r'<a class="'+name+r'-isotope-card[^\"]*"[^>]*>.*?</a>',replace,html,flags=re.S)
        if 'href="isotope-atoms.css"' not in html:html=html.replace('</head>','    <link rel="stylesheet" href="isotope-atoms.css">\n</head>')
        path.write_text(html)
    print(f'Cleaned {count} existing isotope-card SVGs; all content, links and page layouts preserved.')

if __name__=='__main__':build()
