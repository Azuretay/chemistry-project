"""Create missing element landing pages only; never overwrite authored pages."""
from pathlib import Path
import re
ROOT = Path(__file__).resolve().parents[1]

def build():
    html = (ROOT / 'chem table.html').read_text()
    data = html.split('const elementData = [', 1)[1].split('];', 1)[0]
    elements = re.findall(r"\['([^']+)', '([^']+)'\]", data)
    assert len(elements) == 118
    for number, (symbol, name) in enumerate(elements, 1):
        page = ROOT / f'{name.lower()}.html'
        if page.exists():
            continue
        page.write_text(f'''<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{name} ({symbol}) — Coming soon</title>
    <link rel="stylesheet" href="element-placeholder.css">
    <link rel="stylesheet" href="navigation-buttons.css">
    <link rel="stylesheet" href="temperature.css">
    <script src="data/phase-data.js" defer></script>
    <script src="temperature.js" defer></script>
</head>
<body data-element-number="{number}">
    <main>
        <h1>{name} ({symbol})</h1>
        <p>Atomic number {number}</p>
        <p class="temperature-state-indicator" data-phase-indicator aria-live="polite">State at selected temperature</p>
        <p class="placeholder-label">Element page coming soon</p>
        <p>A dedicated information page for {name} has not been written yet. Its isotope list is available from the periodic table.</p>
        <p><a class="navigation-button" href="chem%20table.html">← Back to Periodic Table</a></p>
    </main>
</body>
</html>
''')
    print('Verified landing pages for all 118 elements; existing pages preserved.')

if __name__ == '__main__':
    build()
