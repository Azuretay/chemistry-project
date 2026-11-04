/* Reused Hydrogen editor, section search and sidebar behavior. Element-scoped storage. */
(() => {
    const storagePrefix = document.body.dataset.editorPrefix || `element-${document.body.dataset.elementNumber}-page:editor:v1:`;
    const toggle = document.getElementById('edit-mode-toggle');
    const status = document.getElementById('edit-mode-status');
    const dialog = document.getElementById('text-editor');
    const input = document.getElementById('editor-value');
    const error = document.getElementById('editor-error');
    let activeTarget = null;
    let storageUnavailable = false;

    document.querySelectorAll('[data-edit-id]').forEach(target => {
        try {
            const saved = localStorage.getItem(storagePrefix + target.dataset.editId);
            if (saved !== null) target.textContent = saved;
        } catch {
            storageUnavailable = true;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'editor-button section-edit-button';
        button.textContent = 'Edit';
        button.setAttribute('aria-label', 'Edit ' + target.dataset.editLabel);
        button.setAttribute('aria-haspopup', 'dialog');
        button.addEventListener('click', () => {
            activeTarget = target;
            input.value = target.textContent;
            document.getElementById('editor-field-label').textContent = target.dataset.editLabel;
            error.textContent = '';
            dialog.showModal();
            input.focus();
        });
        target.after(button);
    });

    toggle.addEventListener('click', () => {
        const enabled = document.body.classList.toggle('edit-mode');
        toggle.setAttribute('aria-pressed', String(enabled));
        status.textContent = enabled
            ? 'Editing active · Changes stay in this browser.' + (storageUnavailable ? ' Browser storage is unavailable; saving may fail.' : '')
            : '';
    });
    document.getElementById('editor-cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { activeTarget = null; });
    document.getElementById('text-editor-form').addEventListener('submit', event => {
        event.preventDefault();
        if (!activeTarget) return;
        if (!input.value.trim()) {
            error.textContent = 'Enter some text before saving.';
            input.focus();
            return;
        }
        try {
            localStorage.setItem(storagePrefix + activeTarget.dataset.editId, input.value);
        } catch {
            error.textContent = 'Could not save to browser storage. Check browser storage settings or space, then try again. Your draft is still here.';
            return;
        }
        activeTarget.textContent = input.value;
        dialog.close();
        status.textContent = 'Editing active · Saved in this browser.';
    });
})();
(() => {
    const shell = document.getElementById('dashboard-shell');
    const toggles = document.querySelectorAll('[data-sidebar-toggle]');
    function setExpanded(expanded) {
        shell.classList.toggle('sidebar-expanded', expanded);
        document.body.dataset.sidebarExpanded = String(expanded);
        toggles.forEach(button => {
            button.setAttribute('aria-expanded', String(expanded));
            button.setAttribute('aria-label', expanded ? 'Collapse navigation menu' : 'Expand navigation menu');
        });
    }
    toggles.forEach(button => button.addEventListener('click', () => {
        setExpanded(!shell.classList.contains('sidebar-expanded'));
    }));
    document.getElementById('dashboard-sidebar').addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            setExpanded(false);
            toggles[0].focus();
        }
    });
    const links = [...document.querySelectorAll('.sidebar-link[href^="#"]')];
    function visit(link) {
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
        if (window.matchMedia('(max-width: 600px)').matches) setExpanded(false);
    }
    links.forEach(link => link.addEventListener('click', event => {
        event.preventDefault();
        visit(link);
    }));
    document.getElementById('dashboard-search').addEventListener('submit', event => {
        event.preventDefault();
        const query = document.getElementById('section-search').value.trim().toLowerCase();
        const link = query && links.find(item => item.getAttribute('aria-label').toLowerCase().includes(query));
        const status = document.getElementById('navigation-status');
        if (link) {
            visit(link);
            status.textContent = 'Showing ' + link.getAttribute('aria-label') + '.';
        } else {
            status.textContent = query ? 'No matching section. Try Key Properties, Isotopes, or Common Uses.' : 'Enter a section name to search.';
        }
    });
})();
