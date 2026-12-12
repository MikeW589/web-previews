(() => {
    const toggle = document.querySelector('#toggle');
    const menu = document.querySelector('#menu');
    const donate = document.querySelector('.donate');
    const small = matchMedia('(max-width: 1050px)');

    function setMenu(expanded) {
        toggle.hidden = !small.matches;
        menu.hidden = small.matches && !expanded;
        toggle.setAttribute('aria-expanded', String(small.matches && expanded));
    }
    toggle.addEventListener('click', () => setMenu(menu.hidden));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && small.matches && !menu.hidden) {
            setMenu(false);
            toggle.focus();
        }
    });
    menu.addEventListener('click', event => {
        if (event.target.closest('a')) setMenu(false);
    });
    small.addEventListener('change', () => {
        const current = document.activeElement;
        if (small.matches) toggle.before(donate);
        else menu.after(donate);
        if (current === donate) donate.focus();
        setMenu(false);
        if (menu.hidden && menu.contains(current)) toggle.focus();
        if (toggle.hidden && current === toggle) menu.querySelector('a').focus();
    });
    if (small.matches) toggle.before(donate);
    setMenu(false);
    for (const button of document.querySelectorAll('[data-print]')) {
        button.hidden = false;
        button.addEventListener('click', () => window.print());
    }
    for (const button of document.querySelectorAll('[data-copy]')) {
        const block = button.closest('.destination, .service');
        const address = block.querySelector('.address');
        const status = block.querySelector('.copy-status');
        button.hidden = false;
        button.addEventListener('click', async () => {
            status.textContent = '';
            try {
                await navigator.clipboard.writeText(address.textContent);
                status.textContent = 'Address copied.';
            } catch {
                window.getSelection()?.selectAllChildren(address);
                status.textContent = 'Copy the street and city above manually.';
            }
        });
    }
    async function checkDocument(link) {
        if (location.protocol === 'file:' || link.origin !== location.origin) return;
        try {
            const response = await fetch(link.href, { cache: 'no-store', credentials: 'omit' });
            const sample = response.ok ? await response.blob() : null;
            const invalid = sample && await sample.slice(0, 5).text() !== '%PDF-';
            if ([403, 404, 410].includes(response.status) || invalid) {
                const title = link.querySelector('small') || link;
                title.textContent = (title === link ? title.textContent + ' unavailable. ' : '') + 'Ask the office';
                link.href = 'contact.html';
            }
        } catch {
            return;
        }
    }
    for (const link of document.querySelectorAll('a[href$=".pdf"]')) checkDocument(link);
    for (const image of document.images) {
        const failed = () => {
            const frame = image.closest('figure') || image.closest('picture');
            if (frame) frame.hidden = true;
        };
        image.addEventListener('error', failed);
        if (image.complete && !image.naturalWidth) failed();
    }
})();
