/* Educational particle sketches for the three pilot pages. The phase resolver owns classification. */
(() => {
    'use strict';
    const phase = window.ChemistryTemperature;
    const panel = document.querySelector('[data-pilot-appearance]');
    const element = Number(document.body.dataset.elementNumber);
    const species = {
        1: {name: 'H₂ molecules', paired: true, color: '#f6c3bd'},
        3: {name: 'Li atoms', paired: false, color: '#c5dcef'},
        35: {name: 'Br₂ molecules', paired: true, color: '#e98b63'}
    }[element];
    if (!phase || !panel || !species) return;

    const states = {
        solid: ['Solid', 'Particles vibrate around fixed positions. The ordered sketch does not identify a crystal structure.'],
        liquid: ['Liquid', 'Closely spaced particles move past one another.'],
        gas: ['Gas', 'Dispersed particles move in different directions and bounce off each other and the diagram walls.'],
        supercritical: ['Supercritical fluid', 'Shown as one dense, mobile fluid. Actual density varies with temperature and pressure.']
    };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const interval = 1000 / 24;

    function createScene(canvas) {
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        const width = canvas.width, height = canvas.height;
        const clampPosition = (value, limit) => Math.max(10, Math.min(limit - 10, value));
        let state, particles = [], frame = 0, last = 0, elapsed = 0, visible = false;

        function circle(x, y, radius, color) {
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
        }

        function draw() {
            ctx.clearRect(0, 0, width, height);
            for (const [index, p] of particles.entries()) {
                const vibration = state === 'solid' ? 1.2 : 0;
                ctx.save();
                ctx.translate(p.x + vibration * Math.sin(elapsed * 5 + index),
                    p.y + vibration * Math.cos(elapsed * 6 + index * 2));
                if (p.charge) {
                    const ion = p.charge === '+';
                    circle(0, 0, ion ? 8 : 5, ion ? '#ffb978' : '#9adcf5');
                    ctx.fillStyle = '#142033';
                    ctx.font = 'bold 10px system-ui';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(p.charge, 0, 0);
                } else {
                    ctx.rotate(p.angle);
                    if (state !== 'plasma' && species.paired) {
                        circle(-3.6, 0, 4.5, species.color);
                        circle(3.6, 0, 4.5, species.color);
                        circle(-4.8, -1.5, 1.2, '#fff8ed');
                        circle(2.4, -1.5, 1.2, '#fff8ed');
                    } else {
                        circle(0, 0, 5, species.color);
                        circle(-1.6, -1.6, 1.6, '#fff8ed');
                    }
                }
                ctx.restore();
            }
        }

        function move(dt) {
            if (state === 'solid') return;
            for (const p of particles) {
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.angle += p.spin * dt;
                for (const [position, velocity, limit] of [['x', 'vx', width], ['y', 'vy', height]]) {
                    if (p[position] < 10) {
                        p[position] = 10;
                        p[velocity] = Math.abs(p[velocity]);
                    } else if (p[position] > limit - 10) {
                        p[position] = limit - 10;
                        p[velocity] = -Math.abs(p[velocity]);
                    }
                }
            }
            if (state === 'plasma') return; // This sketch does not model electromagnetic interactions.
            for (let i = 0; i < particles.length; i++) {
                const a = particles[i];
                for (let j = i + 1; j < particles.length; j++) {
                    const b = particles[j];
                    const dx = b.x - a.x, dy = b.y - a.y;
                    const distance = Math.hypot(dx, dy);
                    const diameter = species.paired ? 16 : 11;
                    if (distance >= diameter || distance === 0) continue;
                    const nx = dx / distance, ny = dy / distance;
                    const overlap = (diameter - distance) / 2;
                    a.x = clampPosition(a.x - overlap * nx, width);
                    b.x = clampPosition(b.x + overlap * nx, width);
                    a.y = clampPosition(a.y - overlap * ny, height);
                    b.y = clampPosition(b.y + overlap * ny, height);
                    const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
                    if (approach <= 0) continue;
                    a.vx -= approach * nx; b.vx += approach * nx;
                    a.vy -= approach * ny; b.vy += approach * ny;
                }
            }
        }

        function tick(now) {
            frame = 0;
            if (!canAnimate()) return;
            if (!last) last = now;
            if (now - last >= interval) {
                const dt = Math.min((now - last) / 1000, 0.06);
                elapsed += dt;
                last = now;
                move(dt);
                draw();
            }
            frame = requestAnimationFrame(tick);
        }

        function canAnimate() {
            return particles.length > 0 && visible && !document.hidden &&
                !motion.matches && !window.ChemistryAnimations?.isPaused();
        }

        function synchronize() {
            if (canAnimate()) {
                if (!frame) frame = requestAnimationFrame(tick);
            } else if (frame) {
                cancelAnimationFrame(frame);
                frame = 0;
                last = 0;
            }
        }

        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            synchronize();
        });
        observer.observe(canvas);

        function setState(next) {
            if (next === state) return;
            state = next;
            elapsed = 0;
            const layouts = {
                solid: [8, 3, 19, 19, 0],
                liquid: [9, 4, 23, 20, 28],
                gas: [4, 2, 70, 34, 56],
                supercritical: [7, 3, 33, 27, 38],
                plasma: [5, 2, 49, 36, 55]
            };
            particles = [];
            if (layouts[next]) {
                const [cols, rows, dx, dy, speed] = layouts[next];
                const jitter = next === 'solid' ? 0 : 8;
                for (let row = 0; row < rows; row++) {
                    for (let col = 0; col < cols; col++) {
                        const angle = Math.random() * Math.PI * 2;
                        const index = particles.length;
                        const charge = next === 'plasma' ? [null, '+', '−', '+', '−'][index % 5] : null;
                        const velocity = speed * (charge === '−' ? 1.45 : 0.6 + Math.random() * 0.4);
                        particles.push({
                            x: width / 2 + (col - (cols - 1) / 2) * dx + (Math.random() - 0.5) * jitter,
                            y: height / 2 + (row - (rows - 1) / 2) * dy + (Math.random() - 0.5) * jitter,
                            vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
                            angle: next === 'solid' ? 0 : angle, spin: Math.random() * 2 - 1, charge
                        });
                    }
                }
            }
            draw();
            synchronize();
        }

        return {setState, synchronize};
    }

    const canvas = panel.querySelector('canvas');
    const caption = panel.querySelector('figcaption');
    const appearance = createScene(canvas);
    if (!appearance) return;
    const plasma = document.querySelector('[data-pilot-plasma] canvas');
    const plasmaScene = plasma && createScene(plasma);
    plasmaScene?.setState('plasma');

    function update({temperatureC, pressureAtm}) {
        const info = phase.describePhysicalState(element, temperatureC, pressureAtm);
        const state = states[info.state];
        panel.dataset.phase = info.state;
        canvas.hidden = !state;
        appearance.setState(info.state);
        const speciesNote = element === 3 && info.state === 'gas'
            ? ' The sketch shows atomic lithium and omits other vapor species.' : '';
        caption.textContent = state
            ? `${state[0]} · ${species.name}. ${state[1]}${speciesNote} Educational diagram, not to scale.`
            : `${info.label || 'Phase unavailable at these conditions'}. ${info.reason || 'No single-phase illustration is shown.'}`;
    }

    function synchronize() {
        appearance.synchronize();
        plasmaScene?.synchronize();
    }

    update({temperatureC: phase.getTemperature(), pressureAtm: phase.getPressure()});
    phase.subscribe(update);
    panel.hidden = false;
    document.querySelector('[data-pilot-fallback]').hidden = true;
    if (motion.addEventListener) motion.addEventListener('change', synchronize);
    else motion.addListener(synchronize);
    document.addEventListener('visibilitychange', synchronize);
    new MutationObserver(synchronize).observe(document.body, {attributes: true, attributeFilter: ['data-animations-paused']});
})();
