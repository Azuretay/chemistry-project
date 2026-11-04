/* Reusable topic links with per-history-entry return state; no content layout changes. */
window.LearnMore = (() => {
    'use strict';
    const returnKey = '__learnMoreReturn';
    let restoring = false;
    function remember(topic, entry) {
        const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        const shell = document.getElementById('dashboard-shell');
        const state = {
            token, topic, source: window.location.href, entryId: entry.id,
            x: window.scrollX, y: window.scrollY,
            sidebarExpanded: shell ? shell.classList.contains('sidebar-expanded') : null
        };
        let canGoBack = false;
        // History state survives page reloads and works even if storage is unavailable.
        try {
            history.replaceState({...history.state, [returnKey]: state}, '', window.location.href);
            canGoBack = true;
        } catch { /* Native browser restoration remains available. */ }
        try { sessionStorage.setItem(`learn-more:return:${token}`, JSON.stringify(state)); }
        catch { /* Storage is optional. */ }
        return {token, canGoBack};
    }
    function restorePosition() {
        const saved = history.state?.[returnKey];
        if (!saved || restoring || saved.source !== window.location.href) return;
        // Isotope dashboards load their element context asynchronously. Restore
        // only after those entries and any browser-local edits are ready.
        if (document.body?.dataset?.isotopeDashboard !== undefined && document.body.dataset.isotopeReady !== 'true') return;
        restoring = true;
        const shell = document.getElementById('dashboard-shell');
        const priorTransition = shell?.style.transition;
        if (shell && saved.sidebarExpanded !== null) {
            shell.style.transition = 'none';
            shell.classList.toggle('sidebar-expanded', saved.sidebarExpanded);
            document.querySelectorAll('[data-sidebar-toggle]').forEach(button => {
                button.setAttribute('aria-expanded', String(saved.sidebarExpanded));
                button.setAttribute('aria-label', saved.sidebarExpanded ? 'Collapse navigation menu' : 'Expand navigation menu');
            });
        }
        // Two frames let native history restoration and responsive layout finish first.
        requestAnimationFrame(() => requestAnimationFrame(() => {
            document.getElementById(saved.entryId)?.querySelector('.learn-more-action')?.focus({preventScroll: true});
            window.scrollTo({left: saved.x, top: saved.y, behavior: 'instant'});
            try {
                const next = {...history.state};
                delete next[returnKey];
                history.replaceState(next, '', window.location.href);
            } catch { /* A failed cleanup does not prevent returning. */ }
            try { sessionStorage.removeItem(`learn-more:return:${saved.token}`); } catch { /* Optional. */ }
            if (shell) requestAnimationFrame(() => { shell.style.transition = priorTransition; });
            restoring = false;
        }));
    }
    function enhance(root = document, {routes = {}} = {}) {
        root.querySelectorAll('[data-learn-more]').forEach(entry => {
            if (entry.querySelector('.learn-more-action')) return;
            const topic = entry.dataset.learnMore;
            const label = entry.dataset.learnMoreTitle || topic;
            const route = entry.dataset.learnMoreHref || routes[topic] || `explanation.html?topic=${encodeURIComponent(topic)}`;
            if (!entry.id) entry.id = `learn-more-${topic}`;
            const control = document.createElement('a');
            control.className = 'learn-more-action';
            control.href = route;
            control.textContent = 'Learn More ↗';
            control.setAttribute('aria-label', `Learn more about ${label}`);
            control.addEventListener('click', event => {
                // Preserve normal new-tab, modifier-key, and context-menu behavior.
                if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                const destination = new URL(control.href, window.location.href);
                if (destination.origin !== window.location.origin) return;
                event.preventDefault();
                const saved = remember(topic, entry);
                destination.searchParams.set('return', saved.token);
                if (saved.canGoBack) destination.searchParams.set('back', 'history');
                window.location.assign(destination.href);
            });
            // Double-clicking entry content activates the same native link and return flow.
            entry.addEventListener('dblclick', event => {
                if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                if (event.target.closest('a, button, input, textarea, select, label, [contenteditable]')) return;
                control.click();
            });
            // Actions belong inside dd so definition-list groups stay valid.
            const value = entry.querySelector('dd');
            (value || entry).append(control);
        });
    }
    window.addEventListener('pageshow', restorePosition);
    window.addEventListener('popstate', restorePosition);
    return {enhance, restorePosition};
})();
window.LearnMore.enhance();
