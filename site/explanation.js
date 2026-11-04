/* A dedicated URL per topic, with a shared template and an exact return path. */
(() => {
    'use strict';
    const params = new URLSearchParams(window.location.search);
    const topic = params.get('topic');
    const item = Object.hasOwn(window.LEARN_MORE_TOPICS || {}, topic) ? window.LEARN_MORE_TOPICS[topic] : null;
    const back = document.getElementById('explanation-back');
    const content = document.getElementById('explanation-content');
    if (!item) {
        document.getElementById('explanation-title').textContent = 'Topic unavailable';
        // Keep the clearly labeled placeholder and the working fallback Back link.
        return;
    }
    document.title = `${item.title} — ${item.element} | Periodic Table Explorer`;
    document.getElementById('explanation-title').textContent = item.title;
    document.getElementById('explanation-element').textContent = item.element;
    const source = new URL(item.source, window.location.href);
    // Directly opened pages return to the precise entry without needing history.
    source.hash = item.entryId || `learn-more-${topic}`;
    back.href = source.href;
    const token = params.get('return');
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(`learn-more:return:${token}`)); }
    catch { /* Back still works when storage is disabled. */ }
    if (saved && saved.topic === topic) {
        try {
            const prior = new URL(saved.source);
            const expected = new URL(item.source, window.location.href);
            if (prior.origin === expected.origin && prior.pathname === expected.pathname) back.href = prior.href;
        } catch { /* Ignore malformed storage and keep the section fallback. */ }
    }
    back.addEventListener('click', event => {
        if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (token && params.get('back') === 'history' && history.length > 1) {
            event.preventDefault();
            history.back();
        }
    });
    if (Array.isArray(item.paragraphs) && item.paragraphs.length) {
        content.replaceChildren();
        for (const text of item.paragraphs) {
            const paragraph = document.createElement('p');
            paragraph.textContent = text;
            content.append(paragraph);
        }
        if (Array.isArray(item.sources)) {
            const sources = document.createElement('p');
            sources.className = 'explanation-sources';
            const heading = document.createElement('strong');
            heading.textContent = 'Sources';
            sources.append(heading);
            for (const reference of item.sources) {
                const link = document.createElement('a');
                link.href = reference.url;
                link.textContent = reference.title;
                sources.append(link);
            }
            content.append(sources);
        }
    }
})();
