'use strict';
// Turns a bulletin PDF into sections. Bold type marks the congregation's words.
// Reading stops at the postlude, before dedications, prayer lists and contacts.
window.convertBulletin = async data => {
  const lib = await import('./pdfjs/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = './pdfjs/pdf.worker.min.mjs';
  const HEAD = /^(THE |O )?[A-Z][A-Z’',]{3,}/, CUE = /^(Please (rise|be seated)|You may be seated|Silence for)/;
  const STOP = /^(THE BEAUTIFUL|IN OUR PRAYERS|ASSISTING IN)/;
  const COVER = /^(\w+ \d+, 20\d\d|.* Campus|Christmas Day|Lessons and Carols)$/;
  const SUNG = /HYMN|SONG|CAROL|OFFERTORY$|ACCLAMATION|CANTICLE|HOLY/;
  const clean = t => t.replace(/\[[a-z]\]/g, '').replace(/\s+/g, ' ').trim();
  const pdf = await lib.getDocument({ data, isEvalSupported: false }).promise;
  if (pdf.numPages > 40) throw new Error('too long');

  async function lines(n) {
    const page = await pdf.getPage(n);
    await page.getOperatorList();                       // makes font names available
    const width = page.getViewport({ scale: 1 }).width, bold = {}, ink = [];
    for (const i of (await page.getTextContent()).items) {
      if (!i.str?.trim()) continue;
      bold[i.fontName] ??= /bold/i.test(page.commonObjs.get(i.fontName)?.name || '');
      ink.push({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]), b: bold[i.fontName] });
    }
    if (!ink.length) return [];
    const count = {};
    for (const i of ink) count[i.h.toFixed(1)] = (count[i.h.toFixed(1)] || 0) + i.s.length;
    const normal = +Object.entries(count).sort((a, b) => b[1] - a[1])[0][0], small = i => i.h < normal * .8;
    const rows = [];
    for (const i of ink.filter(i => !small(i)).sort((a, b) => b.y - a.y)) {
      const r = rows.at(-1);
      if (r && r[0].y - i.y < 5) r.push(i); else rows.push([i]);
    }
    for (const i of ink.filter(small)) {                // superscripts and small capitals
      const mid = i.y + i.h * .35;
      const r = rows.find(r => mid > r[0].y - 2 && mid < r[0].y + r[0].h + 1);
      if (r && !(/^[\d\s]+$/.test(i.s) && i.y > r[0].y + 1)) r.push(i);
    }
    return rows.map(r => {
      r.sort((a, b) => a.x - b.x);
      const runs = [];
      let end = null;
      for (const i of r) {
        const t = (end !== null && i.x - end > normal * .13 ? ' ' : '') + i.s;
        if (runs.length && runs.at(-1).b === i.b) runs.at(-1).t += t; else runs.push({ b: i.b, t });
        end = i.x + i.w;
      }
      return { y: r[0].y, right: end / width, runs };
    });
  }

  const cover = [], sections = [{ name: 'Welcome', blocks: [] }];
  let prev = null, done = false;
  for (let n = 1; n <= pdf.numPages && !done; n++) {
    if (prev) prev.y = null;
    for (const { y, right, runs } of await lines(n)) {
      const text = clean(runs.map(r => r.t).join('')), first = clean(runs[0].t), here = sections.at(-1);
      if (!text) continue;
      if (STOP.test(text)) { done = true; break; }
      if (n === 1 && sections.length === 1 && COVER.test(text)) { cover.push(text); continue; }
      if (runs[0].b && HEAD.test(first)) {
        const name = first.replace(/[ “:]+$/, '');
        if (name === 'LESSONS AND CAROLS') continue;
        sections.push({ name, detail: clean(text.slice(name.length)).replace(/^[:; ]+/, ''), blocks: [] });
        prev = null;
        if (name.startsWith('POSTLUDE')) { done = true; break; }
        continue;
      }
      if (CUE.test(text)) { here.blocks.push({ who: 'cue', text }); prev = null; continue; }
      let gap = !!prev && prev.y !== null && prev.y - y > 22;
      const sung = SUNG.test(here.name);
      runs.forEach((r, k) => {
        const t = clean(r.t);
        if (!t) return;
        const last = here.blocks.at(-1);
        if (t === '.' && last) { last.text += t; return; }
        const all = r.b || (k === 0 && /^\d+$/.test(t) && runs.length > 1) || /^[. ]*Refrain[:;]?$/.test(t);
        const who = all ? 'all' : 'one';
        if (sung && k === 0 && /^(\d|Refrain[:;])/.test(t)) gap = true;
        if (last && last.who === who && prev && !gap) last.text += (k || (prev.right > .82 && !sung) ? ' ' : '\n') + t;
        else here.blocks.push({ who, text: t });
        gap = false;
        prev = { y, right };
      });
      prev = { y, right };
    }
  }
  await pdf.destroy();
  const list = sections.filter(s => s.blocks.length || s.detail || s.name !== 'Welcome');
  if (list.length < 3) throw new Error('no bulletin found');
  cover.sort((a, b) => /20\d\d$/.test(a) - /20\d\d$/.test(b));
  return { title: cover.join(' · ') || 'Bulletin', sections: list };
};
