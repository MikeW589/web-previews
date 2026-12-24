'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const report = message => { $('signal').textContent = message; };
  let active;
  const unavailable = 'Local captions aren’t available here. Use the iPhone or Android steps above. No cloud service was started.';
  const ready = 'The meter checks for sound only. It cannot measure speech clarity.';
  const localOptions = {langs:['en-US'], processLocally:true};
  const engine = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  function finish(message = 'Stopped. Practice text cleared.') {
    const session = active;
    if (!session) return;
    active = null;
    clearTimeout(session.timer);
    cancelAnimationFrame(session.frame);
    session.stream?.getTracks().forEach(t => t.stop());
    if (session.context) session.context.close().catch(() => {});
    try { session.recognition?.abort(); } catch { /* already closed */ }
    $('level').hidden = true;
    $('level').value = 0;
    $('captions').hidden = true;
    $('captions').textContent = '';
    $('stop').hidden = true;
    $('meter').disabled = $('speech').disabled = false;
    report(message);
  }
  function begin() {
    if (active || $('listening').hidden || document.hidden) return;
    if (!window.isSecureContext || window.top !== window) {
      report('Open the demo directly over HTTPS. You can also use your phone’s own captions.'); return;
    }
    active = {};
    $('pack').hidden = true;
    $('meter').disabled = $('speech').disabled = true;
    $('stop').hidden = false;
    $('stop').focus({preventScroll:true});
    active.timer = setTimeout(() => finish('The request timed out. Try again when ready.'), 30000);
    return active;
  }
  $('stop').onclick = () => { finish(); $('meter').focus({preventScroll:true}); };
  document.addEventListener('end-practice', () => finish(ready));
  addEventListener('pagehide', () => finish());
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  $('meter').onclick = async () => {
    const s = begin();
    if (!s) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      finish('No microphone meter is available in this browser. Try the phone instructions above.'); return;
    }
    report('Allow the microphone to test the sound level, or cancel below.');
    try {
      s.context = new AudioContext();
      await s.context.resume();
      if (s !== active) return;
      const stream = await navigator.mediaDevices.getUserMedia({audio:true, video:false});
      if (s !== active) { stream.getTracks().forEach(t => t.stop()); return; }
      s.stream = stream;
      const input = s.context.createMediaStreamSource(stream);
      const analyser = s.context.createAnalyser();
      analyser.fftSize = 1024;
      input.connect(analyser); // No connection to speakers and no recording.
      const samples = new Float32Array(analyser.fftSize);
      let heard = false;
      function measure() {
        if (s !== active) return;
        analyser.getFloatTimeDomainData(samples);
        let power = 0;
        for (const sample of samples) power += sample*sample;
        const rms = Math.sqrt(power / samples.length);
        $('level').value = Math.min(1, rms * 8);
        if (!heard && rms > .008) {
          heard = true; report('Sound detected. This checks volume only. The mic stops automatically.');
        }
        s.frame = requestAnimationFrame(measure);
      }
      report('Listening for 15 seconds. Speak the sample phrase.');
      $('level').hidden = false;
      measure();
      clearTimeout(s.timer);
      s.timer = setTimeout(() => finish(heard ? 'Mic stopped. Sound detected. Check actual words with captions next.' : 'Mic stopped. Little sound detected. Check your microphone or move closer.'), 15000);
      stream.getTracks().forEach(track => track.onended = () => { if (s === active) finish('Microphone disconnected.'); });
    } catch {
      if (s === active) finish('Microphone unavailable. Check permission or try the phone’s own captions.');
    }
  };
  $('pack').onclick = async () => {
    if (active || $('pack').hidden) return;
    $('pack').hidden = true;
    report('Requesting the browser’s language download. The microphone is off.');
    try {
      const done = await engine().install(localOptions);
      if (!active) report(done ? 'English is available. Tap Try local captions to start.' : unavailable);
    } catch { if (!active) report('Could not install English. Use the phone tools above.'); }
  };
  $('speech').onclick = async () => {
    const s = begin();
    if (!s) return;
    report('Checking whether this browser can caption locally…');
    try {
      const Speech = engine();
      if (typeof Speech?.available !== 'function' || !('processLocally' in Speech.prototype)) {
        finish(unavailable); return;
      }
      const result = await Speech.available(localOptions);
      if (s !== active) return;
      if (result === 'downloadable' && typeof Speech.install === 'function') {
        finish('Your browser needs an optional language download. Use Wi-Fi if possible. The mic is off. After downloading, tap Try local captions again.');
        $('pack').hidden = false;
        return;
      }
      if (result !== 'available') { finish(unavailable); return; }
      const rec = new Speech();
      s.recognition = rec;
      rec.processLocally = true;
      if (rec.processLocally !== true) { finish(unavailable); return; }
      rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true;
      rec.onstart = () => {
        if (s !== active) { try { rec.abort(); } catch {} return; }
        report('Listening locally for up to two minutes. Stop to erase the text.');
        $('captions').hidden = false;
        clearTimeout(s.timer);
        s.timer = setTimeout(() => finish('Time limit reached. Listening stopped and text cleared.'), 120000);
      };
      rec.onresult = e => {
        if (s !== active) return;
        let words = '';
        for (let i = Math.max(0, e.results.length - 4); i < e.results.length; i++) {
          words += ' ' + e.results[i][0].transcript;
        }
        $('captions').textContent = words.trim().slice(-420);
      };
      rec.onerror = e => {
        if (s === active) finish(e.error === 'not-allowed' ? 'Microphone permission denied. Check permissions or use the phone tools.' : 'Local practice ended. Text cleared. Try the phone tools above.');
      };
      rec.onend = () => { if (s === active) finish(); };
      report('Waiting for microphone permission. Speak when listening begins.');
      rec.start();
    } catch { if (s === active) finish(unavailable); }
  };
})();
