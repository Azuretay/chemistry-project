"""Run with Firefox and geckodriver. Set PILOT_ONLY=1 to skip the general controls suite."""
import json
import os
from pathlib import Path
import socket
from subprocess import DEVNULL, Popen
import time
from urllib.error import URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]

with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    port = listener.getsockname()[1]


def request(path, data=None, method=None):
    body = None if data is None else json.dumps(data).encode()
    req = Request(f"http://127.0.0.1:{port}{path}", body,
                  {"Content-Type": "application/json"}, method=method)
    with urlopen(req, timeout=45) as response:
        return json.load(response)["value"]


def check_browser(session):
    def command(path, data=None):
        return request(f"/session/{session}/{path}", data)

    def script(js, *args):
        return command("execute/sync", {"script": js, "args": args})

    def open_page(name):
        command("frame", {"id": None})
        command("url", {"url": (ROOT / name).as_uri()})
        assert script("return Boolean(window.ChemistryTemperature)")

    def enter(selector, value):
        script("""
            const field = document.querySelector(arguments[0]);
            field.value = arguments[1];
            field.dispatchEvent(new Event('input', {bubbles: true}));
        """, selector, value)

    controls = ["#temperature-number", "#temperature-slider", "#pressure-number"]
    for width in (320, 390, 1440):
        command("window/rect", {"width": max(500, width), "height": 900})
        for page in ("oxygen.html", "hydrogen.html", "chem table.html"):
            open_page(page)
            # Firefox enforces a minimum window width. A same-page frame gives
            # its document a real, exact CSS viewport at phone widths.
            frame = command("execute/async", {"script": """
                const [width, done] = arguments;
                const frame = document.createElement('iframe');
                frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:800px;border:0`;
                frame.onload = () => done(frame);
                frame.src = location.href;
                document.body.append(frame);
            """, "args": [width]})
            command("frame", {"id": frame})
            script("document.querySelector('[data-temperature-reset]').click()")
            boxes = script("""
                return [...arguments[0], '#temperature-unit', '[data-temperature-reset]'].map(selector => {
                    const node = document.querySelector(selector);
                    const rect = node.getBoundingClientRect();
                    return [rect.left, rect.right, rect.height, innerWidth, parseFloat(getComputedStyle(node).fontSize)];
                });
            """, controls)
            for selector, (left, right, height, viewport, font) in zip(controls + ["#temperature-unit", "Reset"], boxes):
                assert viewport == width and left >= 0 and right <= viewport and height >= 44, (page, width, selector, boxes)
                if selector.endswith("-number"):
                    assert font >= 16, (page, width, selector, font)

            enter("#temperature-number", "-183.15")
            assert script("return document.querySelector('#temperature-slider').value") == "-183.15"
            enter("#pressure-number", "10")
            assert script("return ChemistryTemperature.getPressure()") == 10
            enter("#pressure-number", "0.01")
            assert script("return ChemistryTemperature.getPressure()") == 0.01
            assert script("return document.querySelector('#pressure-slider') === null")
            script("""
                document.querySelector('#temperature-slider').dispatchEvent(
                    new KeyboardEvent('keydown', {key: 'ArrowUp', cancelable: true}));
            """)
            assert script("return document.querySelector('#temperature-number').value") == "-182.15"
            enter("#temperature-number", "-274")
            assert script("""
                return !document.querySelector('#temperature-number').checkValidity() &&
                    ChemistryTemperature.getTemperature() === -182.15;
            """)
            enter("#temperature-number", "7000.25")
            assert script("return document.querySelector('#temperature-slider').value") == "7000.25"
            script("document.querySelector('[data-temperature-reset]').click()")
            assert script("return arguments[0].map(x => document.querySelector(x).value)", controls) == ["25", "25", "1"]

    open_page("oxygen.html")
    for temperature, pressure, color in (
        (-218.15, 100, "rgb(48, 80, 128)"),
        (-183.15, 2, "rgb(35, 100, 64)"),
        (-183.15, .5, "rgb(148, 53, 53)"),
        (25, 60, "rgb(25, 89, 91)"),
        (30, 340, "rgb(80, 80, 80)"),
    ):
        enter("#temperature-number", str(temperature))
        enter("#pressure-number", str(pressure))
        colors = script("""
            document.getAnimations().forEach(animation => {
                if (animation instanceof CSSTransition) animation.finish();
            });
            return ['.element-tile', '.dashboard-topbar', '.dashboard-sidebar', '[data-phase-indicator]'].map(
                selector => getComputedStyle(document.querySelector(selector)).backgroundColor);
        """)
        assert colors == [color] * 4, (temperature, pressure, colors)
    assert script("return document.querySelector('[data-plasma-preview]') === null")
    assert "Phase unavailable at these conditions" in script(
        "return document.querySelector('[data-phase-indicator]').textContent")

    for page in ("oxygen.html", "hydrogen-isotopes.html"):
        open_page(page)
        script("document.querySelector('[data-temperature-reset]').click()")
        assert script("return document.querySelector('.phase-picker').open") is False
        indicator = script("return document.querySelector('[data-phase-indicator]')")
        key = next(iter(indicator))
        command(f"element/{indicator[key]}/value", {"text": "\ue007"})
        assert script("return document.querySelector('.phase-picker').open") is True
        assert script("""
            return [...document.querySelectorAll('.phase-picker-list li')].map(node => node.textContent)
        """) == ["Solid", "Liquid", "Gas (current)", "Supercritical fluid",
                 "Plasma (outside the equilibrium phase model)"]
        enter("#temperature-number", "-260")
        assert script("return document.querySelector('.phase-picker-list li').textContent") == "Solid (current)"
        script("document.querySelector('[data-phase-indicator]').click()")
        assert script("return document.querySelector('.phase-picker').open") is False

    open_page("chem table.html")
    enter("#temperature-number", "25")
    enter("#pressure-number", "60")
    phase = script("""
        const oxygen = document.querySelector('[data-atomic-number="8"]');
        oxygen.focus();
        return [getComputedStyle(oxygen).backgroundColor,
            getComputedStyle(document.querySelector('[data-atomic-number="35"]')).backgroundColor,
            document.querySelector('#table-phase-summary').textContent];
    """)
    assert phase == ["rgb(25, 89, 91)", "rgb(80, 80, 80)", "Oxygen · Supercritical fluid · 25°C · 60 atm · Model-based · Experimental correlations"], phase

    phase_colors = {
        "Gas": "rgb(148, 53, 53)",
        "Liquid": "rgb(35, 100, 64)",
        "Solid": "rgb(48, 80, 128)",
        "Supercritical fluid": "rgb(25, 89, 91)",
        "Phase unavailable at these conditions": "rgb(80, 80, 80)",
    }
    for number, element, cold, warm, ambient in (
        (2, "helium", "Supercritical fluid", "Supercritical fluid", "Gas"),
        (8, "oxygen", "Liquid", "Supercritical fluid", "Gas"),
        (9, "fluorine", "Liquid", "Phase unavailable at these conditions", "Gas"),
        (10, "neon", "Supercritical fluid", "Supercritical fluid", "Gas"),
        (11, "sodium", "Solid", "Liquid", "Solid"),
        (80, "mercury", "Solid", "Liquid", "Liquid"),
    ):
        for temperature, pressure, expected in (
            ("-133.1", "100", cold), ("327.33", "100", warm), ("25", "1", ambient),
        ):
            open_page(f"{element}.html")
            enter("#temperature-number", temperature)
            enter("#pressure-number", pressure)
            detail = script("return document.querySelector('[data-phase-indicator]').textContent")
            assert detail.startswith(f"{expected} ·"), (element, temperature, detail)

            open_page("chem table.html")
            enter("#temperature-number", temperature)
            enter("#pressure-number", pressure)
            summary, color = script("""
                const tile = document.querySelector(`[data-atomic-number="${arguments[0]}"]`);
                tile.focus();
                document.getAnimations().forEach(animation => {
                    if (animation instanceof CSSTransition) animation.finish();
                });
                return [document.querySelector('#table-phase-summary').textContent,
                    getComputedStyle(tile).backgroundColor];
            """, number)
            assert summary.partition(" · ")[2] == detail, (element, temperature, summary, detail)
            assert color == phase_colors[expected], (element, temperature, expected, color)

    open_page("zinc-isotopes.html")
    enter("#temperature-number", "376.85")
    enter("#pressure-number", "1e-5")
    assert script("return document.querySelector('[data-phase-indicator]').textContent") == (
        "Gas · 376.85°C · 0.00001 atm · Model-based · Evaluated vapor-pressure estimate")
    enter("#pressure-number", "0.01")
    assert "Phase unavailable at these conditions" in script(
        "return document.querySelector('[data-phase-indicator]').textContent")

    open_page("argon.html")
    enter("#temperature-number", "25")
    enter("#pressure-number", "60")
    assert script("return document.querySelector('[data-phase-indicator]').textContent") == (
        "Supercritical fluid · 25°C · 60 atm · Model-based · Experimental correlations")

    def select_unit(unit):
        script("""
            const field = document.querySelector('#temperature-unit');
            field.value = arguments[0];
            field.dispatchEvent(new Event('change', {bubbles: true}));
        """, unit)

    select_unit("F")
    assert script("""
        return [document.querySelector('#temperature-number').value,
            ChemistryTemperature.getTemperature(), ChemistryTemperature.getPressure(),
            document.body.dataset.physicalState];
    """) == ["77", 25, 60, "supercritical"]
    assert "77°F" in script("return document.querySelector('[data-phase-indicator]').textContent")
    enter("#temperature-number", "-40")
    assert script("return ChemistryTemperature.getTemperature()") == -40
    select_unit("K")
    assert script("return document.querySelector('#temperature-number').value") == "233.15"
    enter("#temperature-number", "-0.01")
    assert script("""
        return !document.querySelector('#temperature-number').checkValidity() &&
            ChemistryTemperature.getTemperature() === -40;
    """)
    enter("#temperature-number", "0")
    assert script("return ChemistryTemperature.getTemperature()") == -273.15
    command("url", {"url": script("return ChemistryTemperature.prepareNavigationUrl('chem table.html')")})
    assert script("""
        return [document.querySelector('#temperature-unit').value,
            document.querySelector('#temperature-number').value, ChemistryTemperature.getPressure()];
    """) == ["K", "0", 60]
    script("document.querySelector('[data-temperature-reset]').click()")
    assert script("return document.querySelector('#temperature-number').value") == "298.15"
    select_unit("C")
    assert script("return document.querySelector('#temperature-number').value") == "25"


def check_pilot(session, reduced):
    def command(path, data=None):
        return request(f"/session/{session}/{path}", data)

    def script(js, *args):
        return command("execute/sync", {"script": js, "args": args})

    conditions = {
        "hydrogen": [(-260, 1, "solid"), (-255, 1, "liquid"), (25, 1, "gas"),
                     (25, 20, "supercritical"), (-259.193, 7360 / 101325, "unknown"),
                     (25, 1000, "unknown")],
        "lithium": [(25, 1, "solid"), (200, 1, "liquid"), (1400, 1, "gas"), (25, 100, "unknown")],
        "bromine": [(-20, 1, "solid"), (25, 1, "liquid"), (100, 1, "gas"), (25, 100, "unknown")],
    }
    for element, cases in conditions.items():
        command("url", {"url": (ROOT / f"{element}.html").as_uri()})
        for temp, pressure, state in cases:
            assert script("""
                const [t,p] = arguments;
                ChemistryTemperature.setTemperature(t);
                ChemistryTemperature.setPressure(p);
                const panel = document.querySelector('[data-pilot-appearance]');
                const canvas = panel.querySelector('canvas');
                return [panel.hidden, panel.dataset.phase, document.body.dataset.physicalState,
                    canvas.hidden, document.querySelector('[data-pilot-fallback]').hidden];
            """, temp, pressure) == [False, state, state, state == "unknown", True], (element, temp, pressure)
        assert script("""
            return document.querySelectorAll('[aria-labelledby="occurrence-title"] ' +
                ':is(.pilot-occurrence-scenes svg, .occurrence-source img)').length;
        """) == 3
        assert script("""
            return document.querySelectorAll('[aria-labelledby="appearance-title"] [data-learn-more]').length;
        """) == 4
        script("ChemistryTemperature.setPressure(1); ChemistryTemperature.setTemperature(25);")
        frame = command("execute/async", {"script": """
            const done = arguments[0];
            const frame = document.createElement('iframe');
            frame.style.cssText = 'position:fixed;inset:0;width:320px;height:800px;border:0';
            frame.onload = () => done(frame);
            frame.src = location.href;
            document.body.append(frame);
        """, "args": []})
        command("frame", {"id": frame})
        assert script("""
            return Array.from(document.querySelectorAll('[data-pilot-appearance] canvas, ' +
                '.pilot-occurrence-scenes svg, .occurrence-source img')).every(node => {
                const rect = node.getBoundingClientRect();
                return rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth;
            });
        """), element
        command("frame", {"id": None})

    command("url", {"url": (ROOT / "hydrogen.html").as_uri() + "?temperature=25&pressure=1&animations=running"})
    assert script("return matchMedia('(prefers-reduced-motion: reduce)').matches") == reduced
    prefix = "[data-pilot-appearance] canvas"

    def frames(selector):
        return command("execute/async", {"script": """
            const [selector, done] = arguments;
            const canvas = document.querySelector(selector);
            canvas.scrollIntoView({block:'center', behavior:'instant'});
            let draws = 0, browserFrames = 0, intersection;
            const observer = new IntersectionObserver(([entry]) => { intersection = entry.isIntersecting; });
            observer.observe(canvas);
            let pending;
            function countFrames() {
                browserFrames++;
                pending = requestAnimationFrame(countFrames);
            }
            pending = requestAnimationFrame(countFrames);
            const context = canvas.getContext('2d');
            const clear = context.clearRect;
            context.clearRect = function (...args) {
                draws++;
                return clear.apply(this, args);
            };
            setTimeout(() => {
                context.clearRect = clear;
                observer.disconnect();
                cancelAnimationFrame(pending);
                done([draws, browserFrames, intersection]);
            }, 750);
        """, "args": [selector]})

    draws, browser_frames, intersection = frames(prefix)
    assert (draws == 0 if reduced else 1 <= draws <= 19), (reduced, draws, browser_frames, intersection, script("""
        const canvas = document.querySelector('[data-pilot-appearance] canvas');
        const rect = canvas.getBoundingClientRect();
        return [rect.top, rect.bottom, innerHeight, document.hidden, ChemistryAnimations.isPaused(),
            canvas.closest('figure').dataset.phase];
    """))
    script("ChemistryAnimations.setPaused(true)")
    assert not frames(prefix)[0]
    assert script("""
        const teaching = document.querySelector('[data-pilot-plasma]');
        teaching.open = true;
        ChemistryAnimations.setPaused(false);
        return document.body.dataset.physicalState;
    """) == "gas"
    draws, browser_frames, intersection = frames("[data-pilot-plasma] canvas")
    assert (draws == 0 if reduced else 1 <= draws <= 19), (reduced, draws, browser_frames, intersection)


firefox = os.getenv("FIREFOX")
options = {"args": ["-headless"], "prefs": {"ui.prefersReducedMotion": 1, "network.proxy.type": 1,
           "network.proxy.http": "127.0.0.1", "network.proxy.http_port": 9,
           "network.proxy.ssl": "127.0.0.1", "network.proxy.ssl_port": 9}}
if firefox:
    options["binary"] = firefox
with Popen([os.getenv("GECKODRIVER", "geckodriver"), "--port", str(port), "--profile-root", "/tmp"],
           stdout=DEVNULL, stderr=DEVNULL) as driver:
    try:
        for attempt in range(50):
            try:
                request("/status")
                break
            except URLError:
                if driver.poll() is not None:
                    raise RuntimeError("geckodriver exited before accepting connections")
                time.sleep(.1)
        for reduced in (True, False):
            options["prefs"]["ui.prefersReducedMotion"] = int(reduced)
            session = request("/session", {"capabilities": {"alwaysMatch": {
                "browserName": "firefox", "moz:firefoxOptions": options}}})["sessionId"]
            try:
                if reduced and not os.getenv("PILOT_ONLY"):
                    check_browser(session)
                check_pilot(session, reduced)
            finally:
                request(f"/session/{session}", method="DELETE")
    finally:
        driver.terminate()

if not os.getenv("PILOT_ONLY"):
    print("PASS: Firefox desktop and phone-width controls, temperature units, validation, and phase display.")
print("PASS: Pilot phase illustrations, occurrence scenes, phone sizing, animation pause, and reduced motion.")
