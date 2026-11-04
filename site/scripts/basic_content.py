"""Beginner-facing wording over existing sourced records; no scientific values inferred."""
import re
from html import escape

def beginner_text(text):
    replacements = {
        'cryogenic': 'very-low-temperature',
        'lustrous': 'shiny',
        'malleable': 'easily shaped',
        'uranium-fission products': 'products of splitting uranium nuclei',
        'heavy-element targets': 'targets made from heavy atoms',
        '; source details are not included in this dataset': '',
        'alluvial deposits': 'sand and gravel left by flowing water',
        'refractory metal': 'heat-resistant metal',
        'electrolytic copper refining': 'copper purification using electricity',
        'nickel refining': 'nickel purification',
        'zinc refining': 'zinc purification',
        'other metal refining': 'purification of other metals',
        'neutron irradiation': 'exposure to neutrons',
        'irradiated nuclear fuel': 'used nuclear fuel',
        'metastable nuclear state': 'short-lived excited form of the nucleus',
        'transuranium': 'heavier than uranium',
    }
    for old, new in replacements.items():
        text = re.sub(re.escape(old), lambda m: new.capitalize() if m[0][0].isupper() else new, text, flags=re.I)
    # Explain at most two unfamiliar terms in each concise section.
    explanations = [
        (r'\balloys?\b', 'An alloy is a mixture containing metals.'),
        (r'\bcatalysts?\b', 'A catalyst helps a chemical reaction happen faster.'),
        (r'\bsemiconductors?\b', 'A semiconductor is a material used to control electric current.'),
        (r'\ballotropes?\b', 'Allotropes are different forms of the same element.'),
        (r'\blanthanides\b', 'Lanthanides are the elements from lanthanum to lutetium.'),
        (r'\bradioactive\b', 'Radioactive atoms can change and release radiation.'),
    ]
    notes = [explanation for pattern, explanation in explanations if re.search(pattern, text, re.I)][:2]
    if notes:
        text = text.rstrip('. ') + '. ' + ' '.join(notes)
    return text

def quick_facts(element, entry, counts, mass):
    stable = sum(r[1] == 'stable' and bool(r[2]) for r in entry['isotopes'])
    stability = f'{stable} observed isotope' + (' is' if stable == 1 else 's are') + ' classified as stable in NUBASE2020.' if stable else 'None of its observed isotopes in NUBASE2020 are classified as stable.'
    arrangement = '–'.join(map(str, counts))
    prediction = ' This is a tabulated/theoretical arrangement.' if element['number'] >= 100 else ''
    facts = [stability,
        f'Isotopes have different numbers of neutrons. The model uses {element["name"]}-{mass}, with {mass-element["number"]} neutrons.',
        f'Its shell arrangement is {arrangement}. Shells describe the main energy levels occupied by electrons; the circles are a simplified guide.' + prediction]
    return ''.join(f'<li><span data-edit-id="quick-fact-{i}" data-edit-label="Quick fact {i}">{escape(text)}</span></li>' for i, text in enumerate(facts, 1))
