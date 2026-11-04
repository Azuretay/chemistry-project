/* One persistent motion preference. CSS freezes visual animation, not UI transitions. */
window.ChemistryAnimations = (() => {
    'use strict';
    const STORAGE_KEY = 'periodic-table:animations:v1';
    const HISTORY_KEY = '__chemistryAnimationsPaused';
    const PARAMETER = 'animations';
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let userPaused = false, storageAvailable = true, initialized = false;
    let button, status;

    function readPreference() {
        try { return localStorage.getItem(STORAGE_KEY) === 'paused'; }
        catch { storageAvailable = false; return userPaused; }
    }
    function navigationPreference() {
        const value = new URLSearchParams(window.location?.search || '').get(PARAMETER);
        return value === 'paused' ? true : value === 'running' ? false : null;
    }
    function needsFallback() { return window.location?.protocol === 'file:' || !storageAvailable; }
    function isPaused() { return userPaused || Boolean(reducedMotion?.matches); }
    function render() {
        const paused = isPaused(), systemPaused = Boolean(reducedMotion?.matches);
        document.body.dataset.animationsPaused = String(paused);
        if (!button) return;
        // A stable label plus aria-pressed follows the native toggle-button pattern.
        button.setAttribute('aria-pressed', String(paused));
        button.setAttribute('aria-disabled', String(systemPaused));
        const message = systemPaused
            ? 'Animations paused by your system reduced-motion preference.'
            : paused ? 'Animations paused. Activate Pause animations again to resume.'
                : 'Animations enabled. Activate Pause animations to pause continuous motion.';
        button.title = message;
        if (status.textContent !== message) status.textContent = message;
    }
    function rememberPreference() {
        if (!needsFallback() || !window.location?.href || !window.history?.replaceState) return;
        try {
            const url = new URL(window.location.href);
            url.searchParams.set(PARAMETER, userPaused ? 'paused' : 'running');
            window.history.replaceState({...window.history.state, [HISTORY_KEY]: userPaused}, '', url.href);
        } catch { /* Explicit internal links still carry the preference. */ }
    }
    function setPaused(value, {persist = true} = {}) {
        userPaused = Boolean(value);
        if (persist) {
            try { localStorage.setItem(STORAGE_KEY, userPaused ? 'paused' : 'running'); }
            catch { storageAvailable = false; }
        }
        render();
        if (persist) rememberPreference();
    }
    function prepareNavigationUrl(href) {
        if (!needsFallback() || !window.location?.href) return href;
        const source = new URL(window.location.href), target = new URL(href, source.href);
        if (source.protocol !== target.protocol || source.host !== target.host || !target.pathname.endsWith('.html')) return href;
        if (source.protocol === 'file:' && source.pathname.slice(0, source.pathname.lastIndexOf('/')) !== target.pathname.slice(0, target.pathname.lastIndexOf('/'))) return href;
        if (source.pathname === target.pathname && source.search === target.search) return href;
        target.searchParams.set(PARAMETER, userPaused ? 'paused' : 'running');
        return target.href;
    }
    function initialize() {
        if (initialized) return;
        initialized = true;
        // Isotope motion is interaction-only. Keep carrying the element-page
        // preference through these pages, without adding a continuous-motion toggle.
        if (!document.body.hasAttribute('data-isotope-listing') && !document.body.hasAttribute('data-isotope-dashboard')) {
            const host = document.querySelector('.temperature-controls') || document.querySelector('.dashboard-topbar')
                || document.querySelector('main nav') || document.body;
            button = document.createElement('button');
            button.type = 'button';
            button.className = 'animation-toggle';
            button.dataset.animationToggle = '';
            button.textContent = 'Pause animations';
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-describedby', 'animation-status');
            status = document.createElement('span');
            status.id = 'animation-status';
            status.className = 'animation-status';
            status.setAttribute('role', 'status');
            status.setAttribute('aria-live', 'polite');
            button.addEventListener('click', () => {
                if (!reducedMotion?.matches) setPaused(!userPaused);
            });
            host.append(button, status);
        }
        const carried = navigationPreference();
        setPaused(carried === null ? readPreference() : carried, {persist: carried !== null});
    }
    function restorePreference(event) {
        const stored = readPreference();
        let value = stored;
        if (needsFallback()) {
            const saved = window.history?.state?.[HISTORY_KEY];
            value = typeof saved === 'boolean' ? saved
                : event?.type === 'popstate' ? navigationPreference() ?? stored : userPaused;
        }
        setPaused(value, {persist: false});
    }
    for (const type of ['click', 'auxclick', 'contextmenu']) document.addEventListener(type, event => {
        const link = event.target.closest?.('a[href]');
        if (link && !link.hasAttribute('download')) link.href = prepareNavigationUrl(link.href);
    }, {capture: true});
    window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) setPaused(event.newValue === 'paused', {persist: false});
    });
    window.addEventListener('pageshow', restorePreference);
    window.addEventListener('popstate', restorePreference);
    if (reducedMotion?.addEventListener) reducedMotion.addEventListener('change', render);
    else reducedMotion?.addListener?.(render);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
    else initialize();
    return {STORAGE_KEY, HISTORY_KEY, isPaused, setPaused, prepareNavigationUrl};
})();
