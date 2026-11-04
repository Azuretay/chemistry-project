"""Lithium-style atom markup with source-derived shell counts and isotope composition."""
from html import escape
import math
import re
CORE = {'He': [2], 'Ne': [2, 8], 'Ar': [2, 8, 8], 'Kr': [2, 8, 18, 8], 'Xe': [2, 8, 18, 18, 8], 'Rn': [2, 8, 18, 32, 18, 8]}

def shell_counts(configuration, number):
    core = re.search(r'\[([A-Za-z]+)\]', configuration)
    counts = list(CORE[core[1]]) if core else []
    for shell, orbital, count in re.findall(r'(\d)([spdf])(\d+)', configuration):
        shell, count = int(shell), int(count)
        while len(counts) < shell: counts.append(0)
        counts[shell - 1] += count
    assert sum(counts) == number, (configuration, counts, number)
    return counts

def atomic_model(element, mass):
    """Reuse Lithium's SVG style, sizing and shell animation for each composition."""
    z = element['number']
    counts = shell_counts(element['properties']['ElectronConfiguration'], z)
    scale = 1.44 if z > 28 else 1.2 if z > 17 else 1
    output = [f'<svg class="element-atom" data-atom-scale="{scale:g}" viewBox="0 0 320 320" aria-hidden="true">']
    if z > 17:
        output.append(f'<g class="model-scale" transform="translate(160 160) scale({scale:g}) translate(-160 -160)">')
    for i, count in enumerate(counts):
        if not count: continue
        radius = 120 if len(counts) == 1 else 58 + 62 * i / (len(counts)-1)
        output.append(f'<circle class="model-shell" cx="160" cy="160" r="{radius:g}"/>')
    # A compact hexagonal cluster extends the original seven-particle Lithium nucleus.
    points = [(0,0)]
    ring = 1
    while len(points) < mass:
        candidates = []
        for q in range(-ring, ring+1):
            for r in range(-ring, ring+1):
                if max(abs(q),abs(r),abs(q+r)) == ring:
                    x,y = q+r/2, r*math.sqrt(3)/2
                    candidates.append((x,y))
        candidates.sort(key=lambda p: math.atan2(p[1],p[0]) % (2*math.pi))
        points.extend(candidates)
        ring += 1
    points = points[:mass]
    extent = max((math.hypot(x,y) for x,y in points),default=0)
    spacing = min(22, 34/extent) if extent else 22
    nucleon_size = min(8.5, spacing*.38636)
    hover = ' data-nucleus-hover="true"' if z > 17 else ''
    output.append(f'<g class="model-nucleus"{hover}>')
    for i,(x,y) in enumerate(points):
        kind = 'nucleus-proton' if i < z else 'nucleus-neutron'
        output.append(f'<circle class="{kind}" cx="{160+x*spacing:.3f}" cy="{160+y*spacing:.3f}" r="{nucleon_size:g}"/>')
    output.append('</g>')
    for i,count in enumerate(counts):
        if not count: continue
        radius = 120 if len(counts) == 1 else 58 + 62*i/(len(counts)-1)
        # Match Lithium's visible radius and outline after the whole-atom scaling.
        size = 6 / scale
        output.append(f'<g class="model-shell-electrons" data-shell="{i+1}" style="animation-duration:{6+4*i}s">')
        for j in range(count):
            angle=2*math.pi*j/count
            x,y=160+radius*math.cos(angle),160+radius*math.sin(angle)
            output.append(f'<circle class="model-electron" cx="{x:.3f}" cy="{y:.3f}" r="{size:.9f}" style="stroke-width:{1/scale:.9f}"/>')
        output.append('</g>')
    if z > 17:
        output.append('</g>')
    output.append('</svg>')
    return ''.join(output)
