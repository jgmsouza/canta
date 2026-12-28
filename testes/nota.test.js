// Confere o cálculo da nota com vozes geradas no computador. Rode: node testes/nota.test.js
const { NOTA } = require("../js/nota.js"), SR = 48000;
let s = 1, falhas = 0;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sn = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
function voz({ sec = 60, erro = 0, vib = 0.25, pausa = 0.25, ganho = 0.12, fala = false, ate = sec } = {}) {
  const y = new Float32Array(sec * SR), mel = [0, 2, 4, 5, 7, 5, 4, 2, 0, 7, 9, 7, 5, 4]; let f = 0, t = 0, k = 0;
  while (t < ate) {
    const d = 0.35 + rnd() * 0.6, m = 57 + (fala ? sn() * 3 : mel[k++ % 14] + sn() * erro), queda = fala ? 3 + rnd() * 4 : 0;
    for (let i = 0; i < d * SR && t * SR + i < y.length; i++) {
      const n = m - queda * i / (d * SR) + vib * Math.sin(2 * Math.PI * 5.5 * i / SR); f += 440 * 2 ** ((n - 69) / 12) / SR;
      let v = 0; for (let q = 1; q < 7; q++) v += Math.sin(2 * Math.PI * q * f) / q;
      y[Math.floor(t * SR) + i] = v * ganho * Math.min(1, i / 900, (d * SR - i) / 900);
    }
    t += d; if (rnd() < pausa) t += 0.4 + rnd() * 2.5;
  }
  return y;
}
function nota(x) { const j = new NOTA.Juiz(); for (let i = 0; i + 2048 < x.length; i += 2880) j.ouvir(NOTA.tom(x.slice(i, i + 2048), SR), 0.06); return j.ouviu() ? j.nota() : null; }
function confere(nome, n, ok) { if (!ok) falhas++; console.log(ok ? "ok   " : "FALHA", nome, n === null ? "sem nota" : n); }
const bom = nota(voz()), baixo = nota(voz({ ganho: 0.012 })), alto = nota(voz({ ganho: 0.4 }));
confere("afinado", bom, bom >= 90);
let n = nota(voz({ erro: 0.35 })); confere("razoável", n, n >= 72);
n = nota(voz({ erro: 1.2 })); confere("desafinado não é humilhado", n, n >= 55 && n < bom - 8);
n = nota(voz({ fala: true })); confere("falando", n, n < 85);
n = nota(voz({ vib: 0.8 })); confere("vibrato forte", n, n >= 88);
n = nota(voz({ pausa: 0.8 })); confere("muitas pausas", n, n >= 88);
confere("volume não muda a nota", baixo + " / " + alto, Math.abs(baixo - alto) <= 5);
n = nota(new Float32Array(20 * SR)); confere("silêncio", n, n === null);
n = nota(Float32Array.from({ length: 20 * SR }, () => sn() * 0.03)); confere("ruído", n, n === null);
process.exit(falhas ? 1 : 0);
