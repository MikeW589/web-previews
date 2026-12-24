'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const order = [
    ['Gathering', 'Welcome', 'There is a place for each of us here. Let us greet one another in peace.', 'Peace be with you.'],
    ['Prayer', 'Opening prayer', 'God of kindness, open our hearts to the needs of our neighbors.', 'Help us listen with care.'],
    ['Reading', 'A reflection', 'An empty chair can be an invitation. Think of someone who might be glad to sit beside you.', null],
    ['Prayers', 'For our neighbors', 'For those who feel alone, and for those caring for a loved one, we pray.', 'May they find comfort and companionship.'],
    ['Sending', 'Go in peace', 'Carry this welcome into the week ahead.', 'We will go in peace.']
  ];
  const key = 'ulc-sunday-v09-';
  function get(name) { try { return localStorage.getItem(key+name); } catch { return null; } }
  function put(name, value) { try { localStorage.setItem(key+name, value); } catch { /* usable without storage */ } }
  let size = Number(get('size')), index = 0;
  if (![100, 125, 150, 175, 200].includes(size)) size = 125;
  function adjust(delta) {
    size = Math.min(200, Math.max(100, size + delta));
    document.documentElement.style.setProperty('--scale', size / 100);
    $('size').value = size + '%';
    $('less').disabled = size === 100;
    $('more').disabled = size === 200;
    put('size', size);
  }
  function contrast(dark) {
    document.documentElement.classList.toggle('dark', dark);
    $('theme').setAttribute('aria-pressed', dark);
    put('dark', dark);
  }
  $('less').onclick = () => adjust(-25);
  $('more').onclick = () => adjust(25);
  $('theme').onclick = () => contrast(!document.documentElement.classList.contains('dark'));
  contrast(get('dark') === 'true');
  adjust(0);
  function element(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function show(n, moveFocus = false) {
    index = n;
    const [,title,lead,reply] = order[n];
    const box = $('reading');
    box.replaceChildren(element('h2', title));
    function line(who, words, style) {
      const block = element('div', '', 'line ' + style);
      block.append(element('div', who, 'role'), element('p', words));
      box.append(block);
    }
    if (!$('mine').checked) line(reply ? 'Leader' : 'Reader', lead, '');
    if (reply) line('Everyone', reply, 'response');
    else line('Listen', 'There is no spoken response here.', 'response');
    $('jump').selectedIndex = n;
    $('prev').disabled = n === 0;
    $('next').querySelector('span').textContent = n === order.length-1 ? 'Start again' : 'Next';
    if (moveFocus) {
      box.focus({preventScroll: true});
      if (box.getBoundingClientRect().top < 0) box.scrollIntoView({block:'start'});
    }
  }
  order.forEach(([name], i) => $('jump').add(new Option((i+1) + ' · ' + name, i)));
  $('mine').checked = get('mine') === 'true';
  $('mine').onchange = () => { put('mine', $('mine').checked); show(index); };
  $('jump').onchange = () => show($('jump').selectedIndex);
  $('prev').onclick = () => show(Math.max(0, index - 1), true);
  $('next').onclick = () => show((index+1) % order.length, true);
  show(0);
  function switchMode(hearing) {
    if (!hearing) document.dispatchEvent(new Event('end-practice'));
    $('listening').hidden = !hearing;
    $('service').hidden = hearing;
    $('read').setAttribute('aria-pressed', !hearing);
    $('hear').setAttribute('aria-pressed', hearing);
  }
  $('read').onclick = () => switchMode(false);
  $('hear').onclick = () => switchMode(true);

  const local = location.protocol === 'file:';
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('how').onclick = () => {
    document.dispatchEvent(new Event('end-practice'));
    $('installInfo').textContent = local || !window.isSecureContext
      ? 'This copy is a file or an insecure page. Installation needs a hosted HTTPS link. A developer can also use localhost on this device.'
      : installed() ? 'Sunday is open as an app on this device.' : 'No account or app store purchase is needed. You can also keep using the browser.';
    $('install').showModal();
  };
  let deferred;
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); deferred = event; $('prompt').hidden = false;
  });
  $('prompt').onclick = async () => {
    const choice = deferred;
    deferred = null; $('prompt').hidden = true;
    try { await choice.prompt(); } catch { $('installInfo').textContent = 'Use your browser menu instead.'; }
  };
  addEventListener('appinstalled', () => {
    $('prompt').hidden = true;
    $('installInfo').textContent = 'Sunday is installed. Open it online once before going offline.';
  });

  async function prepare() {
    if (local) { $('offline').textContent = 'Local file · Install needs HTTPS'; return; }
    if (!window.isSecureContext || !navigator.serviceWorker) {
      $('offline').textContent = 'Offline copy unavailable'; return;
    }
    const status = $('offline');
    status.textContent = 'Preparing offline practice…';
    const timer = setTimeout(() => { status.textContent = 'Offline copy unconfirmed'; }, 10000);
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', {scope:'./'});
      await navigator.serviceWorker.ready;
      const channel = new MessageChannel();
      channel.port1.onmessage = e => {
        clearTimeout(timer);
        status.textContent = e.data === 'saved-v09' ? 'Practice saved offline' : 'Offline copy unconfirmed';
        channel.port1.close();
      };
      reg.active.postMessage('check', [channel.port2]);
    } catch {
      clearTimeout(timer); status.textContent = 'Offline copy unavailable';
    }
  }
  prepare();
})();
