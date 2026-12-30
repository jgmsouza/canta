/* Clima de festa: sons e confete. Tudo é gerado aqui, sem arquivos de som. */
(function () {
  "use strict";
  var ac = null;
  function acorda() {
    if (CONFIG.sons === false) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {}
  }
  function nota(hz, em, dura, vol, tipo) {
    if (!ac) return;
    var t = ac.currentTime + em, o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo || "square"; o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dura + 0.05);
  }
  function chiado(em, dura, hz, vol) {
    if (!ac) return;
    var n = Math.floor(ac.sampleRate * dura), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = hz; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(ac.destination); s.start(ac.currentTime + em);
  }
  var som = {
    bipe: function (ultimo) { nota(ultimo ? 1047 : 523, 0, ultimo ? 0.5 : 0.15, 0.08); },
    rufo: function (s) { for (var t = 0; t < s; t += 0.055) chiado(t, 0.07, 260, 0.25 + 0.5 * t / s); },
    vitoria: function () {
      [[523, 0], [523, 0.14], [523, 0.28], [659, 0.42], [784, 0.62], [659, 0.8], [784, 0.94]].forEach(function (x, i) {
        nota(x[0], x[1], i === 6 ? 0.9 : 0.2, 0.08); nota(x[0] / 2, x[1], i === 6 ? 0.9 : 0.2, 0.06, "sawtooth");
      });
      palmas(3.2);
    },
    valeu: function () { [[523, 0], [659, 0.15], [784, 0.3]].forEach(function (x) { nota(x[0], x[1], 0.35, 0.07); }); palmas(1.6); },
    ops: function () { [[392, 0], [370, 0.28], [349, 0.56], [330, 0.84]].forEach(function (x, i) { nota(x[0], x[1], i === 3 ? 0.9 : 0.26, 0.07, "sawtooth"); }); }
  };
  function palmas(s) { for (var t = 0; t < s; t += 0.022 + Math.random() * 0.02) chiado(t, 0.05, 900 + Math.random() * 1400, 0.35 * (1 - t / s) + 0.05); }

  function confete(ms) {
    if (document.body.classList.contains("leve") || window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    var c = document.createElement("canvas"), x = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight;
    var cores = ["#ffc71f", "#ff5a3c", "#fff", "#35d08a", "#ff7ab8"], p = [], fim = Date.now() + ms, antes = Date.now();
    W = c.width = Math.min(W, 1280); H = c.height = Math.round(W * innerHeight / innerWidth); c.className = "confete"; document.body.appendChild(c);
    for (var i = 0; i < 90; i++) p.push({ x: Math.random() * W, y: -Math.random() * H, v: H * (0.25 + Math.random() * 0.3), g: Math.random() * 6, l: W * 0.006 + Math.random() * W * 0.007, c: cores[i % 5] });
    (function anda() {
      var agora = Date.now(), dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      if (agora > fim) return c.remove();
      x.clearRect(0, 0, W, H); x.globalAlpha = Math.min(1, (fim - agora) / 800);
      p.forEach(function (o) {
        o.y += o.v * dt; o.g += 5 * dt; if (o.y > H) o.y = -20;
        x.save(); x.translate(o.x + Math.sin(o.g) * 14, o.y); x.rotate(o.g); x.scale(1, Math.abs(Math.cos(o.g))); x.fillStyle = o.c; x.fillRect(-o.l / 2, -o.l, o.l, o.l * 1.8); x.restore();
      });
      requestAnimationFrame(anda);
    })();
  }
  function varal(alvo, n) { for (var i = 0; i < n; i++) alvo.appendChild(document.createElement("i")); }
  /* Musiquinha do clipe: batida e acordes próprios, sem direitos de ninguém. */
  var tocando = null;
  function musica(sim) {
    clearTimeout(tocando); tocando = null;
    if (!sim || !ac) return;
    var AC = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 59, 62, 67]], hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); }, c = 0, b = 60 / 124;
    (function compasso() {
      var a = AC[c++ % 4], i;
      [0, 1.5, 2, 3.5].forEach(function (t, k) { nota(hz(a[0] - (k === 3 ? 5 : 0)), t * b, 0.3, 0.09, "triangle"); });
      [0.5, 1, 2.5, 3, 3.5].forEach(function (t) { a.slice(1).forEach(function (m) { nota(hz(m), t * b, 0.16, 0.022, "sawtooth"); }); });
      [0, 2, 1, 2, 0, 2, 1, 2].forEach(function (k, j) { nota(hz(a[1 + k] + 12), j * b / 2, 0.14, 0.02, "square"); });
      for (i = 0; i < 8; i++) chiado(i * b / 2, 0.05, 7000, i % 2 ? 0.16 : 0.07);
      [1, 3].forEach(function (t) { chiado(t * b, 0.14, 1600, 0.3); });
      tocando = setTimeout(compasso, 4 * b * 1000 - 8);
    })();
  }
  window.FESTA = { musica: musica, acorda: acorda, som: som, confete: confete, varal: varal };
})();
