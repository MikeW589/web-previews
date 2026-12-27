'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const MAX_LINES = 300, STALL_MS = 30000;
  const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  let session = null, wanted = false, lock = null, timer = 0, dog = 0;
  let fails = 0, follow = true, listened = 0, since = 0, reconnects = 0, words = 0;
  let scale = 1.75, dry = 0;

  // Counts only, never sound or words. Included when notes are copied.
  const seen = { starts: 0, audio: 0, sound: 0, speech: 0, results: 0 }, errors = {};
  let micResult = 'not run', checking = null;

  const say = t => { if ($('status').textContent !== t) $('status').textContent = t; };
  function toEnd() { $('scroll').scrollTop = $('scroll').scrollHeight; }
  let book = false;
  // While the bulletin is open, the newest words show in a strip below it.
  function strip() {
    const now = $('now').textContent;
    const last = $('log').lastElementChild?.textContent || '';
    $('strip').textContent = (now || last).slice(-90);
    $('strip').hidden = !book || !wanted || !$('strip').textContent;
  }
  function moved() { strip(); if (follow && !book) toEnd(); }
  document.addEventListener('view', e => {
    book = e.detail;
    if (book) $('latest').hidden = true;
    moved();
  });

  // Text exists only in this page. It is never stored or sent by this script.
  function line(text) {
    const p = document.createElement('p');
    p.textContent = text;
    $('log').append(p);
    while ($('log').children.length > MAX_LINES) $('log').firstChild.remove();
    words += text.split(/\s+/).length;
    return p;
  }
  function commit(s, text) {
    text = text.trim();
    const key = plain(text);
    if (!key) return;
    // Some Android versions finalize the same growing phrase again and again.
    if (s.lastKey && (key === s.lastKey || key.startsWith(s.lastKey + ' '))) {
      words += text.split(/\s+/).length - s.lastLine.textContent.split(/\s+/).length;
      s.lastLine.textContent = text;
    } else s.lastLine = line(text);
    s.lastKey = key;
  }
  function flush(s) {
    if (s.interim) commit(s, s.interim);
    s.interim = '';
    $('now').textContent = '';
  }

  async function awake() {
    if (!wanted || lock || !navigator.wakeLock) return;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!wanted) { l.release(); return; }
      lock = l;
      l.addEventListener('release', () => { if (lock === l) lock = null; });
    } catch { /* the phone may refuse on low battery */ }
  }
  function watch(s) {
    clearTimeout(dog);
    dog = setTimeout(() => { if (s === session) { if (!s.heard) dry++; drop(s); again(300); } }, STALL_MS);
  }
  function drop(s) {
    if (s !== session) return;
    session = null;
    clearTimeout(dog);
    flush(s);
    moved();
    try { s.rec.abort(); } catch { /* already ended */ }
  }
  function again(wait) {
    if (!wanted) return;
    reconnects++;
    clearTimeout(timer);
    timer = setTimeout(open, wait);
  }

  function open() {
    if (!wanted || session) return;
    const rec = new Speech();
    const s = session = { rec, interim: '', done: 0, lastKey: '', lastLine: null, error: '' };
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => { if (s === session) { seen.starts++; say(!dry ? 'Listening · Pause for prayers' : seen.sound || seen.speech ? 'Hearing sound, but no words yet. Move closer, or use Live Transcribe.' : 'Listening, but no words yet. Try Mic check, or use Live Transcribe.'); watch(s); } };
    rec.onaudiostart = () => { seen.audio++; };
    rec.onsoundstart = () => { seen.sound++; };
    rec.onspeechstart = () => { seen.speech++; if (s === session) watch(s); };
    rec.onresult = e => {
      if (s !== session) return;
      seen.results++;
      fails = 0;
      if (!s.heard) { s.heard = true; dry = 0; say('Listening · Pause for prayers'); }
      watch(s);
      s.interim = '';
      for (let i = s.done; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal && i === s.done) { commit(s, r[0].transcript); s.done++; }
        else s.interim += r[0].transcript;
      }
      $('now').textContent = s.interim.trim();
      moved();
    };
    rec.onerror = e => {
      if (s !== session) return;
      s.error = e.error;
      errors[e.error] = (errors[e.error] || 0) + 1;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') stop('Microphone blocked. Allow it in the browser’s site settings, or use Live Transcribe.');
      else if (e.error === 'audio-capture') stop('No microphone available. Close other apps that use it, then try again.');
      else if (e.error === 'language-not-supported') stop('English captions aren’t available here. Use Live Transcribe.');
    };
    rec.onend = () => {
      if (s !== session) return;
      session = null;
      clearTimeout(dog);
      flush(s);
      moved();
      if (!s.heard) dry++;
      if (s.error && s.error !== 'no-speech') {
        fails++;
        say(s.error === 'network' ? 'No connection to the speech service. Retrying…' : 'Captions interrupted. Retrying…');
      }
      again(fails ? Math.min(15000, 1000 * 2 ** fails) : 150);
    };
    watch(s);
    try { rec.start(); } catch { drop(s); stop('Captions could not start. Use Live Transcribe.'); }
  }

  function start() {
    if (wanted) return;
    checking?.();
    if (!window.isSecureContext || !Speech) {
      say('This browser has no captions. Try Chrome or Live Transcribe.');
      return;
    }
    wanted = true; fails = 0; dry = 0; follow = true; since = Date.now();
    $('intro').hidden = true;
    $('clear').hidden = false;
    $('go').textContent = 'Pause';
    $('go').classList.add('on');
    say('Starting… allow the microphone if asked');
    awake();
    open();
    toEnd();
  }
  function stop(message) {
    if (!wanted) return;
    wanted = false;
    listened += Date.now() - since;
    clearTimeout(timer);
    if (session) drop(session);
    if (lock) { lock.release().catch(() => {}); lock = null; }
    $('go').textContent = 'Resume captions';
    $('go').classList.remove('on');
    strip();
    say(message || 'Paused · Microphone off');
  }

  // Measures loudness for 10 seconds with captions off, since phones may not share the microphone.
  async function micCheck() {
    if (checking) { checking(); return; }
    stop();
    let over = false, stream = null, audio = null, tick = 0, top = 0;
    const end = message => {
      if (over) return;
      over = true; checking = null;
      clearInterval(tick);
      stream?.getTracks().forEach(t => t.stop());
      audio?.close().catch(() => {});
      $('level').hidden = true;
      $('mic').textContent = 'Mic check';
      say(message || 'Mic check stopped · Microphone off');
    };
    checking = end;
    $('mic').textContent = 'Stop check';
    say('Allow the microphone if asked');
    try {
      const got = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false } });
      if (over) { got.getTracks().forEach(t => t.stop()); return; }
      stream = got;
      audio = new AudioContext();
      await audio.resume();
      if (over) return;
      const node = audio.createAnalyser();
      node.fftSize = 8192;                              // longer than the 100 ms tick, so no sound is skipped
      const data = new Float32Array(node.fftSize), from = Date.now();
      audio.createMediaStreamSource(stream).connect(node);
      $('level').hidden = false;
      say('Mic check: the bar should move when someone speaks');
      tick = setInterval(() => {
        node.getFloatTimeDomainData(data);
        const db = 20 * Math.log10(Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length) || 1e-6);
        const now = Math.max(0, Math.min(100, Math.round((db + 80) * 1.25)));   // -80 dB is 0, full scale is 100
        $('level').value = now;
        top = Math.max(top, now);
        if (Date.now() - from < 10000) return;
        micResult = 'loudest ' + top + ' of 100';
        end(top ? 'Mic check done: loudest ' + top + ' of 100 · Microphone off' : 'The browser is getting no sound from the microphone.');
      }, 100);
    } catch (e) {
      micResult = 'failed: ' + e.name;
      end(e.name === 'NotAllowedError' ? 'Microphone blocked. Allow it in the browser’s site settings.' : 'The microphone couldn’t be opened. Close other apps that use it.');
    }
  }
  $('mic').onclick = micCheck;
  $('go').onclick = () => wanted ? stop() : start();
  $('clear').onclick = () => {
    $('log').replaceChildren();
    $('now').textContent = '';
    if (session) { session.interim = ''; session.lastKey = ''; session.lastLine = null; }
    follow = true; $('latest').hidden = true; strip();
  };
  $('scroll').addEventListener('scroll', () => {
    const el = $('scroll');
    if (book) return;
    follow = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    $('latest').hidden = follow || !$('log').children.length;
  }, { passive: true });
  $('latest').onclick = () => { follow = true; toEnd(); };
  addEventListener('resize', moved);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) checking?.();
    if (document.hidden) stop('Paused because you left the page · Microphone off');
  });
  addEventListener('pagehide', () => { checking?.(); stop(); });

  function size(d) {
    scale = Math.min(4, Math.max(1.25, scale + d));
    document.documentElement.style.setProperty('--scale', scale);
    $('less').disabled = scale <= 1.25;
    $('more').disabled = scale >= 4;
    moved();
  }
  $('less').onclick = () => size(-.25);
  $('more').onclick = () => size(.25);
  $('theme').onclick = () => {
    const dark = document.documentElement.classList.toggle('dark');
    $('theme').setAttribute('aria-pressed', dark);
  };

  const summary = () => {
    const ms = listened + (wanted ? Date.now() - since : 0);
    return `Listened ${Math.round(ms / 6000) / 10} min · about ${words} words · ${reconnects} reconnects\nMic check: ${micResult}\nSpeech service: `
      + Object.entries({ ...seen, ...errors }).map(([k, v]) => k + ' ' + v).join(', ');
  };
  $('notes').onclick = () => { $('stats').textContent = summary(); $('copied').textContent = ''; $('sheet').showModal(); };
  $('close').onclick = () => $('sheet').close();
  $('copy').onclick = async () => {
    const text = ['Live captions test', 'Seat: ' + $('seat').value, 'Delay: ' + $('delay').value,
      'Speaking: ' + $('speech').value, 'Readings: ' + $('reading').value, 'Notes: ' + ($('extra').value.trim() || 'none'), summary()].join('\n');
    try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copied. Paste it into a message to yourself.'; }
    catch { $('copied').textContent = 'Could not copy. Take a screenshot instead.'; }
  };
})();
