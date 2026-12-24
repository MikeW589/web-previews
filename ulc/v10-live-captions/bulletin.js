'use strict';
(() => {
  const $ = id => document.getElementById(id);
  let services = null, s = 0, n = 0;
  // Bulletins stay in this page's memory. Nothing is uploaded or stored.
  function check(d) {
    const str = (x, max) => typeof x === 'string' && x.length <= max;
    if (d?.format !== 'sunday-bulletin-1' || !Array.isArray(d.services) || !d.services.length) throw 0;
    for (const v of d.services) {
      if (!str(v.title, 200) || !Array.isArray(v.sections) || !v.sections.length) throw 0;
      for (const x of v.sections) {
        if (!str(x.name, 200) || !Array.isArray(x.blocks) || (x.detail && !str(x.detail, 300))) throw 0;
        for (const b of x.blocks) if (!['one', 'all', 'cue'].includes(b.who) || !str(b.text, 20000)) throw 0;
      }
    }
    return d.services;
  }
  function add(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.textContent = text;
    $('page').append(e);
  }
  function show(focus) {
    const list = services[s].sections, x = list[n];
    $('page').replaceChildren();
    add('h2', '', x.name);
    if (x.detail) add('p', 'detail', x.detail);
    for (const b of x.blocks) add('p', b.who, b.text);
    $('part').selectedIndex = n;
    $('prev').disabled = n === 0;
    $('next').disabled = n === list.length - 1;
    $('book').scrollTop = 0;
    if (focus) $('page').focus({ preventScroll: true });
  }
  function choose(i) {
    s = i; n = 0;
    $('part').replaceChildren(...services[s].sections.map((x, k) => new Option((k + 1) + ' · ' + x.name, k)));
    show();
  }
  // Every PDF in this public Google Drive folder is shown. Reading a folder needs a free Drive API key,
  // limited to this website and to the Drive API. Without one, the reader asks for the PDFs instead.
  const FOLDER = '1uk1cEyNrApXakYdxc5hG6y2M2FFCeEqD', KEY = '';
  const API = 'https://www.googleapis.com/drive/v3/files';
  const message = t => { $('fileMsg').textContent = t; };
  function ready(list, expected) {
    services = check({ format: 'sunday-bulletin-1', services: list });
    $('service').replaceChildren(...services.map((v, k) => new Option(v.title, k)));
    $('load').hidden = true;
    $('reader').hidden = false;
    $('partial').hidden = list.length === expected;
    choose(0);
  }
  async function get(url) {
    const res = await fetch(url, { cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(25000) });
    if (!res.ok) throw new Error(res.status);
    return res;
  }
  async function drive() {
    if (!KEY) return;
    $('retry').hidden = true;
    message('Loading from Google Drive…');
    try {
      const q = new URLSearchParams({ q: `'${FOLDER}' in parents and mimeType = 'application/pdf' and trashed = false`, fields: 'files(id)', orderBy: 'name', pageSize: 10, key: KEY });
      const { files } = await (await get(API + '?' + q)).json();
      const results = await Promise.allSettled(files.map(async f =>
        convertBulletin(new Uint8Array(await (await get(`${API}/${encodeURIComponent(f.id)}?alt=media&key=${KEY}`)).arrayBuffer()))));
      if (services) return;                             // PDFs were chosen meanwhile
      const good = results.filter(r => r.status === 'fulfilled').map(r => r.value);
      if (!good.length) throw 0;
      ready(good, files.length);
    } catch {
      if (services) return;
      message('Google Drive didn’t answer. Try again, or choose the PDFs below.');
      $('retry').hidden = false;
    }
  }
  $('retry').onclick = drive;
  $('pick').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const chosen = [...$('file').files].slice(0, 10);
    $('file').value = '';
    if (!chosen.length) return;
    message('Opening…');
    const results = await Promise.allSettled(chosen.map(async f => {
      if (f.size > 2e7) throw 0;
      return convertBulletin(new Uint8Array(await f.arrayBuffer()));
    }));
    const good = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    if (good.length) ready(good, chosen.length);
    else message('That couldn’t be read as a bulletin PDF.');
  };
  $('service').onchange = () => choose($('service').selectedIndex);
  $('part').onchange = () => { n = $('part').selectedIndex; show(); };
  $('prev').onclick = () => { n--; show(true); };
  $('next').onclick = () => { n++; show(true); };
  function view(book) {
    $('book').hidden = !book;
    $('scroll').hidden = book;
    $('tabBook').setAttribute('aria-pressed', book);
    $('tabCap').setAttribute('aria-pressed', !book);
    document.dispatchEvent(new CustomEvent('view', { detail: book }));
  }
  $('tabBook').onclick = () => view(true);
  $('tabCap').onclick = () => view(false);
  drive();
})();
