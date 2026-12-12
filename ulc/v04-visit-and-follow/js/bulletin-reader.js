(() => {
    const source = document.querySelector('[data-word]').dataset.word;
    const reader = document.querySelector('#order');
    const status = document.querySelector('#status');
    const retry = document.querySelector('#retry');
    const controls = document.querySelector('#tools');
    const sections = document.querySelector('#sections');
    const jumps = document.querySelector('#jumps');
    const back = document.querySelector('#back');
    const mode = document.querySelector('#mode');
    const turn = document.querySelector('#turn');
    const previous = document.querySelector('#previous');
    const next = document.querySelector('#next');
    const place = document.querySelector('#place');
    const scaleKey = 'ulc-reader-scale';
    const duration = 8000;
    let size = 100;

    try {
        const saved = Number(localStorage.getItem(scaleKey));
        if (saved >= 1 && saved <= 2) size = Math.round(saved * 10) * 10;
    } catch {
        size = 100;
    }

    function resize(next) {
        size = Math.max(100, Math.min(200, next));
        reader.style.fontSize = `${size * 1.16}%`;
        document.querySelector('#scale').textContent = `${size}%`;
        document.querySelector('#larger').disabled = size === 200;
        document.querySelector('#smaller').disabled = size === 100;
        try {
            localStorage.setItem(scaleKey, String(size / 100));
        } catch {
            return;
        }
    }
    document.querySelector('#larger').addEventListener('click', () => resize(size + 10));
    document.querySelector('#smaller').addEventListener('click', () => resize(size - 10));
    document.querySelector('#reset').addEventListener('click', () => resize(100));
    resize(size);

    function loadScript(url, signal) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            function done(event) {
                signal.removeEventListener('abort', done);
                script.remove();
                if (event.type === 'load') resolve();
                else reject(new Error('Resource unavailable'));
            }
            script.src = url;
            script.onload = script.onerror = done;
            signal.addEventListener('abort', done, { once: true });
            document.head.append(script);
        });
    }

    async function bytes(signal) {
        if (!source) throw new Error('Missing reference');
        if (location.protocol === 'file:') {
            if (source !== 'documents/Current%20Bulletin.docx') throw new Error('No bundled example');
            if (!window.localExample) await loadScript('js/local-example.js', signal);
            return Uint8Array.from(atob(window.localExample), letter => letter.charCodeAt(0)).buffer;
        }
        const response = await fetch(source, { cache: 'no-store', credentials: 'omit', signal });
        if (!response.ok) throw new Error('File unavailable');
        return response.arrayBuffer();
    }

    function readableContent(html) {
        const template = document.createElement('template');
        template.innerHTML = html;
        const content = template.content;
        const allowed = new Set('P STRONG EM B I SUP SUB A OL UL LI BR TABLE THEAD TBODY TR TH TD H1 H2 H3 H4 H5 H6'.split(' '));
        for (const element of content.querySelectorAll('*')) {
            if (!allowed.has(element.tagName)) {
                if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG'].includes(element.tagName)) element.remove();
                else element.replaceWith(...element.childNodes);
                continue;
            }
            const href = element.getAttribute('href') || '';
            for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
            if (element.tagName === 'A' && /^https?:\/\//i.test(href)) element.href = href;
        }
        if (!content.textContent.trim()) throw new Error('Empty document');
        return content;
    }

    function buildJumps(content) {
        const links = document.createDocumentFragment();
        const seen = new Map();
        const markers = /^(?:gathering|call to worship|word|meal|sending|blessing|prayers|communion|offering|announcements|(?:first |second )?reading|gospel|(?:opening |gathering |sending )?hymn)(?:\s*[:#–—-]\s*.+)?$/i;
        for (const block of content.querySelectorAll('h1,h2,h3,h4,h5,h6,p')) {
            const label = block.textContent.trim().replace(/\s+/g, ' ');
            if (!label) continue;
            if (block.tagName === 'P') {
                if (block.querySelector('br') || label.length > 100) continue;
                const marked = block.querySelector(':scope > strong, :scope > b');
                const prefix = /^(?:(?:GATHERING|SENDING|COMMUNION|OPENING) (?:HYMNS?|SONG)|HYMN OF THE DAY|GOSPEL ACCLAMATION|PRAYERS|OFFERING|DIALOGUE|THANKSGIVING|CONFESSION|ASSISTING IN WORSHIP)\b/;
                if (!markers.test(label) && !(marked && prefix.test(label))) continue;
            }
            const count = (seen.get(label) || 0) + 1;
            seen.set(label, count);
            const heading = document.createElement('h2');
            heading.append(...block.childNodes);
            heading.tabIndex = -1;
            heading.id = `section-${links.childElementCount + 1}`;
            block.replaceWith(heading);
            const link = document.createElement('a');
            link.href = '#' + heading.id;
            link.textContent = count === 1 ? label : `${label} (${count})`;
            links.append(link);
        }
        sections.hidden = !links.childElementCount;
        jumps.replaceChildren(links);
    }

    function enableSections() {
        const headings = [...reader.querySelectorAll('h2')];
        const groups = [];
        let current = 0;
        if (headings.length > 1 && headings.every(heading => heading.parentNode === reader)) {
            for (const heading of headings) {
                const group = document.createElement('section');
                group.setAttribute('aria-labelledby', heading.id);
                heading.before(group);
                group.append(heading);
                while (group.nextSibling && group.nextSibling.nodeName !== 'H2') group.append(group.nextSibling);
                groups.push(group);
            }
            mode.hidden = false;
        }

        function reveal(index) {
            current = index;
            groups.forEach((group, position) => group.classList.toggle('outside', !turn.hidden && position !== current));
            jumps.querySelector('[aria-current]')?.removeAttribute('aria-current');
            if (!turn.hidden) jumps.children[current].setAttribute('aria-current', 'location');
            previous.disabled = current === 0;
            next.disabled = current === headings.length - 1;
            place.textContent = `${current + 1} of ${headings.length}`;
            sections.open = false;
            const heading = headings[current];
            heading.focus({ preventScroll: true });
            const fits = back.getBoundingClientRect().bottom - controls.getBoundingClientRect().top < innerHeight - 48;
            const start = !turn.hidden && fits ? controls : heading;
            start.scrollIntoView({ block: 'start' });
        }

        function followHash() {
            const index = headings.findIndex(heading => '#' + heading.id === location.hash);
            if (index !== -1) reveal(index);
        }
        jumps.addEventListener('click', event => {
            const link = event.target.closest('a');
            if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            const index = headings.findIndex(heading => '#' + heading.id === link.hash);
            if (turn.hidden && location.hash !== link.hash) location.hash = link.hash;
            else reveal(index);
        });
        window.addEventListener('hashchange', followHash);
        mode.addEventListener('click', () => {
            turn.hidden = !turn.hidden;
            mode.textContent = turn.hidden ? 'Read one section at a time' : 'Show full bulletin';
            reveal(current);
        });
        previous.addEventListener('click', () => reveal(current - 1));
        next.addEventListener('click', () => reveal(current + 1));
        followHash();
    }

    async function convert(signal) {
        const [arrayBuffer] = await Promise.all([
            bytes(signal),
            window.mammoth || loadScript('vendor/mammoth.browser.min.js', signal),
        ]);
        if (!window.mammoth) throw new Error('Reader unavailable');
        if (!arrayBuffer.byteLength || signal.aborted) throw new Error('Missing content');
        const result = await window.mammoth.convertToHtml({ arrayBuffer }, {
            externalFileAccess: false,
            includeEmbeddedStyleMap: false,
            convertImage: () => [],
        });
        return readableContent(result.value);
    }

    async function load() {
        const isRetry = !retry.hidden;
        retry.hidden = true;
        status.textContent = 'Opening the bulletin…';
        if (isRetry) status.focus();
        const controller = new AbortController();
        let timer;
        const deadline = new Promise((resolve, reject) => {
            timer = setTimeout(() => {
                controller.abort();
                reject(new Error('Timed out'));
            }, duration);
        });
        try {
            const content = await Promise.race([convert(controller.signal), deadline]);
            buildJumps(content);
            reader.replaceChildren(content);
            reader.hidden = controls.hidden = back.hidden = false;
            status.textContent = location.protocol === 'file:' ? 'Showing the bundled practice bulletin.' : 'Practice bulletin ready.';
            if (isRetry) controls.focus();
            enableSections();
        } catch {
            status.textContent = 'The reader couldn’t open this bulletin. Try a PDF, the weekly email or the church office.';
            retry.hidden = false;
        } finally {
            clearTimeout(timer);
            controller.abort();
        }
    }
    retry.addEventListener('click', load);
    load();
})();
