'use strict';
(() => {
  const $ = id => document.getElementById(id);
  let services = null, s = 0, n = 0;
  // The chosen file stays in this page's memory. Nothing is uploaded or stored.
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
  $('pick').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const f = $('file').files[0];
    $('file').value = '';
    if (!f) return;
    try {
      if (f.size > 2e6) throw 0;
      services = check(JSON.parse(await f.text()));
    } catch {
      services = null;
      $('fileMsg').textContent = 'That isn’t a prepared bulletin file. PDFs can’t be opened here yet.';
      return;
    }
    $('service').replaceChildren(...services.map((v, k) => new Option(v.title, k)));
    $('load').hidden = true;
    $('reader').hidden = false;
    choose(0);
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
})();
