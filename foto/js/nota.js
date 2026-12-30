/* Nota aproximada pela voz, feita para divertir.
   O app não conhece a melodia da música. Ele avalia só os momentos em que ouviu voz:
   participação 35%, afinação 30%, estabilidade 15%, clareza 10%, regularidade 10%.
   Silêncio, respiração e dúvida do detector não tiram ponto. O volume não dá ponto. */
(function (raiz) {
  "use strict";
  var PESOS = { participacao: 0.35, afinacao: 0.30, estabilidade: 0.15, clareza: 0.10, regularidade: 0.10 };
  // Quanto a voz pode ficar abaixo do nível da calibração (em dB) e ainda contar.
  var SENSIBILIDADE = { baixa: 9, normal: 16, alta: 24 };
  function lim(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function faixa(x, a, b) { return lim((x - a) / (b - a)); }
  function mediana(v) { var o = v.slice().sort(function (a, b) { return a - b; }); return o[o.length >> 1]; }
  function db(v) { return 20 * Math.log(Math.max(v, 1e-6)) / Math.LN10; }

  /* Frequência da voz por autocorrelação. Devolve {hz, clareza, volume}. */
  function tom(entrada, taxa) {
    var buf = entrada, i, k;
    if (taxa > 30000) { // metade das amostras: 4x menos conta para o celular
      buf = new Float32Array(entrada.length >> 1);
      for (i = 0, k = 0; k < buf.length; i += 2, k++) buf[k] = (entrada[i] + entrada[i + 1]) / 2;
      taxa /= 2;
    }
    var n = buf.length, soma = 0, media = 0;
    for (i = 0; i < n; i++) media += buf[i];
    media /= n;
    for (i = 0; i < n; i++) { buf[i] -= media; soma += buf[i] * buf[i]; }
    var volume = Math.sqrt(soma / n);
    if (volume < 0.0008) return { hz: 0, clareza: 0, volume: volume };
    var min = Math.floor(taxa / 1000), max = Math.min(Math.floor(taxa / 75), n >> 1), jan = n - max;
    var c = new Float32Array(max + 2), melhor = 0, lag, a, b, r;
    a = 0; for (i = 0; i < jan; i++) a += buf[i] * buf[i];
    b = 0; for (i = min; i < min + jan; i++) b += buf[i] * buf[i];
    for (lag = min; lag <= max; lag++) {
      r = 0;
      for (i = 0; i < jan; i++) r += buf[i] * buf[i + lag];
      c[lag] = r / (Math.sqrt(a * b) || 1);
      if (c[lag] > melhor) melhor = c[lag];
      b += buf[lag + jan < n ? lag + jan : n - 1] * buf[lag + jan < n ? lag + jan : n - 1] - buf[lag] * buf[lag];
    }
    for (lag = min + 1; lag < max; lag++) {
      if (c[lag] > melhor * 0.9 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) {
        var d = c[lag - 1] - 2 * c[lag] + c[lag + 1], ajuste = d ? 0.5 * (c[lag - 1] - c[lag + 1]) / d : 0;
        return { hz: taxa / (lag + ajuste), clareza: Math.min(1, c[lag]), volume: volume };
      }
    }
    return { hz: 0, clareza: 0, volume: volume };
  }

  /* calibragem: { voz: dB, ruido: dB, sens: "baixa" | "normal" | "alta" } — tudo opcional. */
  function Juiz(calibragem) {
    var c = calibragem || {};
    this.cal = { voz: c.voz, ruido: c.ruido, sens: SENSIBILIDADE[c.sens] ? c.sens : "normal" };
    this.t = 0; this.vozT = 0; this.silencio = 0; this.perdoado = 0; this.primeira = null;
    this.vols = []; this.passo = 0; this.rec = []; this.tons = [];
    this.firme = 0; this.julgado = 0; this.clar = 0; this.clarT = 0;
    this.janelas = []; this.exposta = 0; this.ativa = false;
  }
  Juiz.prototype.corte = function () {
    var folga = SENSIBILIDADE[this.cal.sens], v = this.vols, piso, pico;
    if (v.length > 40) { var o = v.slice().sort(function (a, b) { return a - b; }); piso = o[Math.floor(o.length * 0.1)]; pico = o[Math.floor(o.length * 0.92)]; }
    var ref = this.cal.voz !== undefined ? this.cal.voz : pico;
    // Voz mais baixa que na calibração: acompanha a pessoa, sem ir longe demais.
    if (this.cal.voz !== undefined && pico !== undefined) ref = Math.max(this.cal.voz - 12, Math.min(this.cal.voz, pico));
    var corte = ref === undefined ? -52 : ref - folga;
    if (this.cal.ruido !== undefined) corte = Math.max(corte, Math.min(this.cal.ruido + 5, ref === undefined ? -40 : ref - 7));
    if (piso !== undefined && pico - piso > 14) corte = Math.max(corte, piso + 4);
    return Math.max(-58, Math.min(-18, corte));
  };
  /* Ouve um instante. dt = segundos desde o anterior. */
  Juiz.prototype.ouvir = function (t, dt) {
    dt = Math.min(0.25, dt || 0.06);
    this.t += dt;
    var v = db(t.volume);
    if (v > -70) { this.vols.push(v); if (this.vols.length > 300) this.vols.shift(); }
    if (this.passo++ % 15 === 0) this._corte = this.corte();
    var temVoz = t.hz > 0 && t.clareza > 0.72 && v > this._corte;
    // Um quadro solto não vira voz nem silêncio.
    this.rec.push(temVoz ? 69 + 12 * Math.log(t.hz / 440) / Math.LN2 : null);
    if (this.rec.length > 7) this.rec.shift();
    var viz = this.rec.slice(-5).filter(function (x) { return x !== null; });
    this.ativa = viz.length >= 3;
    var j = Math.floor(this.t / 10);
    this.janelas[j] = this.janelas[j] || 0;
    if (!this.ativa) {
      this.silencio += dt;
      if (this.silencio > 5 && this.primeira !== null) this.perdoado += dt; // parte instrumental
      return;
    }
    if (this.primeira === null) this.primeira = this.t;
    this.silencio = 0; this.vozT += dt; this.janelas[j] += dt;
    this.clar += faixa(t.clareza || 0.72, 0.72, 0.93) * dt; this.clarT += dt;
    if (viz.length < 4) return;
    // A média de uns 0,3 s absorve o vibrato; a mediana ignora saltos de oitava do detector.
    var med = mediana(viz), perto = viz.filter(function (x) { return Math.abs(x - med) < 4; });
    if (perto.length < 4) return;
    var media = perto.reduce(function (a, b) { return a + b; }, 0) / perto.length;
    var desvio = Math.sqrt(perto.reduce(function (a, b) { return a + (b - media) * (b - media); }, 0) / perto.length);
    var tol = 0.5 + 0.5 * (1 - faixa(t.clareza, 0.72, 0.95)); // dúvida do detector aumenta a tolerância
    this.julgado += dt;
    var f = 1 - faixa(desvio, tol, tol * 2.6);
    this.firme += f * dt;
    if (f > 0.6) this.tons.push([media, dt * f]);
  };
  Juiz.prototype.partes = function () {
    var self = this, util = Math.max(1, this.t - (this.primeira || 0) * 0.7 - this.perdoado);
    var alvo = Math.max(4, Math.min(45, Math.max(util * 0.33, this.t * 0.2)));
    var participacao = lim(this.vozT / alvo);
    var conf = faixa(this.julgado, 2, 10);
    var estab = this.julgado ? faixa(this.firme / this.julgado, 0.25, 0.97) : 0.7;
    estab = 0.7 * (1 - conf) + estab * conf;
    // Afinação: as notas seguradas combinam entre si? Serve qualquer tom, até fora do diapasão.
    var x = 0, y = 0, p = 0, h = [], i;
    this.tons.forEach(function (n) { x += Math.cos(2 * Math.PI * n[0]) * n[1]; y += Math.sin(2 * Math.PI * n[0]) * n[1]; p += n[1]; });
    var afin = 0.65;
    if (p > 0) {
      var junto = Math.sqrt(x * x + y * y) / p, fora = Math.atan2(y, x) / (2 * Math.PI), escala = 0;
      for (i = 0; i < 12; i++) h[i] = 0;
      this.tons.forEach(function (n) { h[((Math.round(n[0] - fora) % 12) + 12) % 12] += n[1]; });
      for (i = 0; i < 12; i++) { var s = [0, 2, 4, 5, 7, 9, 11].reduce(function (a, g) { return a + h[(i + g) % 12]; }, 0) / p; if (s > escala) escala = s; }
      var usadas = h.filter(function (z) { return z > p * 0.04; }).length;
      var bruto = 0.6 * faixa(junto, 0.02, 0.62) + 0.4 * faixa(escala, 0.62, 1);
      if (usadas < 3) bruto = Math.min(bruto, 0.05 + 0.15 * usadas); // um zumbido parado não é melodia
      var certeza = faixa(p, 1.5, 9);
      afin = 0.65 * (1 - certeza) + bruto * certeza;
    }
    var clareza = this.clarT ? this.clar / this.clarT : 0;
    var com = 0, conta = 0, ult = Math.floor(this.t / 10);
    for (i = 0; i <= ult; i++) {
      if (i === ult && this.t % 10 < 6) continue;
      if (self.primeira === null || i < Math.floor(self.primeira / 10)) continue;
      conta++; if ((self.janelas[i] || 0) > 0.8) com++;
    }
    var regular = conta < 2 ? 0.8 : faixa((com + Math.min(this.perdoado / 10, conta * 0.4)) / conta, 0.25, 0.85);
    return { participacao: participacao, afinacao: afin, estabilidade: estab, clareza: clareza, regularidade: regular };
  };
  /* Menos de 3 segundos de voz: não há o que julgar. */
  Juiz.prototype.ouviu = function () { return this.vozT >= 3; };
  /* Nota da apresentação inteira. */
  Juiz.prototype.nota = function () {
    if (!this.ouviu()) return 0;
    var p = this.partes(), s = 0;
    Object.keys(PESOS).forEach(function (k) { s += PESOS[k] * p[k]; });
    // Curva de festa: ergue o meio da escala. Quem quase não cantou continua embaixo.
    var n = 100 * Math.pow(lim(s), 0.85);
    return Math.round(Math.min(100, n * (0.45 + 0.55 * faixa(p.participacao, 0, 0.6))));
  };
  /* Nota para mostrar durante a música: anda devagar e fica parada nas pausas. */
  Juiz.prototype.parcial = function (dt) {
    if (!this.ouviu()) return 0;
    var n = this.nota();
    if (!this.exposta) this.exposta = Math.max(50, n);
    if (this.ativa) { var d = n - this.exposta; this.exposta += Math.max(-1.2 * dt, Math.min(3 * dt, d)); }
    return Math.round(this.exposta);
  };

  /* Teste do microfone: ouve o ambiente e depois a voz. */
  function calibra(silencio, voz, sens) {
    var s = silencio.map(function (t) { return db(t.volume); });
    var v = voz.filter(function (t) { return t.hz && t.clareza > 0.75; }).map(function (t) { return db(t.volume); });
    var ruido = s.length ? mediana(s) : -70;
    if (v.length < 8) return { ok: false, motivo: "baixo" };
    var nivel = mediana(v);
    return { ok: nivel > ruido + 6, motivo: "barulho", voz: nivel, ruido: ruido, sens: sens || "normal" };
  }
  raiz.NOTA = { tom: tom, Juiz: Juiz, calibra: calibra, db: db, PESOS: PESOS };
})(typeof window !== "undefined" ? window : module.exports);
