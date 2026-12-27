/* Nota aproximada pela voz. Não conhece a melodia da música: mede se a pessoa
   cantou, se segurou as notas, se ficou perto de notas musicais e se variou o tom. */
(function (raiz) {
  "use strict";
  // Descobre a frequência da voz por autocorrelação. Devolve {hz, clareza, volume}.
  function tom(buf, taxa) {
    var n = buf.length, i, soma = 0;
    for (i = 0; i < n; i++) soma += buf[i] * buf[i];
    var volume = Math.sqrt(soma / n);
    if (volume < 0.004) return { hz: 0, clareza: 0, volume: volume };
    var min = Math.floor(taxa / 900), max = Math.min(Math.floor(taxa / 75), n >> 1), jan = n - max;
    var c = new Float32Array(max + 2), melhor = 0, lag, a, b, r;
    for (lag = min; lag <= max; lag++) {
      r = 0; a = 0; b = 0;
      for (i = 0; i < jan; i++) { r += buf[i] * buf[i + lag]; a += buf[i] * buf[i]; b += buf[i + lag] * buf[i + lag]; }
      c[lag] = r / (Math.sqrt(a * b) || 1);
      if (c[lag] > melhor) melhor = c[lag];
    }
    // Primeiro pico alto: evita confundir com a oitava de baixo.
    for (lag = min + 1; lag < max; lag++) {
      if (c[lag] > melhor * 0.93 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) {
        var d = c[lag - 1] - 2 * c[lag] + c[lag + 1], ajuste = d ? 0.5 * (c[lag - 1] - c[lag + 1]) / d : 0;
        return { hz: taxa / (lag + ajuste), clareza: c[lag], volume: volume };
      }
    }
    return { hz: 0, clareza: 0, volume: volume };
  }
  function Juiz() { this.total = 0; this.cantou = 0; this.firme = 0; this.afinado = 0; this.tons = {}; this.ultimo = null; this.vols = []; this.piso = 0.004; }
  Juiz.prototype.ouvir = function (t) {
    this.total++;
    this.vols.push(t.volume);
    if (this.vols.length > 200) this.vols.shift();
    if (this.total % 20 === 0) {
      var o = this.vols.slice().sort(function (a, b) { return a - b; });
      this.piso = Math.max(0.004, Math.min(0.03, o[Math.floor(o.length * 0.15)] * 1.5));
    }
    if (!t.hz || t.clareza < 0.85 || t.volume < this.piso) { this.ultimo = null; return; }
    this.cantou++;
    var m = 69 + 12 * Math.log(t.hz / 440) / Math.LN2;
    if (this.ultimo !== null && Math.abs(m - this.ultimo) < 0.45) {
      this.firme++;
      this.afinado += 1 - Math.min(1, Math.abs(m - Math.round(m)) * 2);
      var k = Math.round(m); this.tons[k] = (this.tons[k] || 0) + 1;
    }
    this.ultimo = m;
  };
  Juiz.prototype.nota = function () {
    if (this.cantou < 25) return 0;
    var self = this, lim = function (x) { return Math.max(0, Math.min(1, x)); };
    var presenca = lim(this.cantou / this.total / 0.35);
    var firmeza = lim((this.firme / this.cantou - 0.25) / 0.55);
    var afina = this.firme ? lim((this.afinado / this.firme - 0.35) / 0.4) : 0;
    var usados = Object.keys(this.tons).filter(function (k) { return self.tons[k] >= 3; }).length;
    var variou = lim((usados - 1) / 6);
    return Math.round(100 * lim(0.10 + 0.36 * presenca + 0.30 * firmeza + 0.24 * afina) * (0.5 + 0.5 * variou));
  };
  raiz.NOTA = { tom: tom, Juiz: Juiz };
})(typeof window !== "undefined" ? window : module.exports);
