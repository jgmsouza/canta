/* Vídeo de lembrança da festa: abertura, fotos, números, ranking e música campeã.
   Tudo é desenhado e gravado no próprio navegador; nada é enviado para fora. */
(function () {
  "use strict";
  var L = 1280, A = 720, BPM = 124, C = 4 * 60 / BPM; // C = duração de um compasso
  var COR = { azul: "#1b2fa8", noite: "#0b1550", gema: "#ffc71f", tomate: "#d9331f", branco: "#fff", louca: "#f3f5ff" };
  function lim(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function suave(x) { x = lim(x); return 1 - Math.pow(1 - x, 3); }
  function mola(x) { x = lim(x); return x === 0 || x === 1 ? x : Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * 2.0944) + 1; }
  function acaso(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function imagem(src) { return new Promise(function (ok) { if (!src) return ok(null); var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function tituloLimpo(t) {
    var r = String(t || "").replace(/[(\[][^)\]]*(karaok|playback|vers|official|oficial|hd|letra|legend)[^)\]]*[)\]]/gi, "").replace(/[\s|\-–]*(karaok[eê]|playback).*$/i, "").replace(/[\s\-–|·:]+$/, "").replace(/\s+/g, " ").trim();
    return r.length > 2 ? r : String(t || "");
  }
  function data(q) {
    var d = new Date(q), madruga = d.getHours() < 7; if (madruga) d = new Date(q - 864e5 / 3);
    var M = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    return (madruga ? "Noite de " : "") + d.getDate() + " de " + M[d.getMonth()] + " de " + d.getFullYear();
  }

  /* dados: { festa, quando, placar, fotos:[{id,n,nome}] } */
  function prepara(dados) {
    var placar = dados.placar || [], vistos = {}, conta = {}, nomes = {};
    placar.forEach(function (x) { conta[x.pid] = (conta[x.pid] || 0) + 1; nomes[x.pid] = x.nome; });
    var tres = placar.filter(function (x) { return vistos[x.pid] ? false : (vistos[x.pid] = true); }).slice(0, 3);
    var mais = Object.keys(conta).sort(function (a, b) { return conta[b] - conta[a]; })[0];
    var P = ["apresentando", "dj", "surpreso", "notadez", "trofeu", "rindo"];
    return Promise.all([
      Promise.all(dados.fotos.map(function (f) { return imagem(FOTOS.url("f:" + f.id)); })),
      Promise.all(tres.map(function (x) { return imagem(FOTOS.url("r:" + x.pid)); })),
      Promise.all(P.map(function (p) { return imagem("../mascote/" + p + ".png"); })),
      document.fonts ? Promise.all([document.fonts.load("40px Bungee"), document.fonts.load("700 30px Barlow"), document.fonts.load("500 30px Barlow")]) : null
    ]).then(function (r) {
      var fotos = dados.fotos.map(function (f, i) { return { i: r[0][i], nome: f.nome }; }).filter(function (f) { return f.i; }), masc = {};
      P.forEach(function (p, i) { masc[p] = r[2][i]; });
      var porFoto = fotos.length > 24 ? 1 : 1.5, c = [], t = 0;
      function cena(nome, compassos) { c.push({ nome: nome, de: t, ate: t += compassos * C }); }
      cena("abertura", 2); if (fotos.length) cena("fotos", Math.ceil(fotos.length * porFoto));
      cena("numeros", 2.5);
      if (tres[2]) cena("p3", 1); if (tres[1]) cena("p2", 1);
      if (tres[0]) { cena("suspense", 1); cena("p1", 2); cena("campea", 2.5); }
      cena("fim", 2.5);
      return { festa: dados.festa || "Festa da galera", data: data(dados.quando || Date.now()), fotos: fotos, porFoto: porFoto * C, tres: tres.map(function (x, i) { return { nome: x.nome, nota: x.nota, titulo: tituloLimpo(x.titulo), img: r[1][i] }; }),
        musicas: placar.length, gente: Object.keys(conta).length, mais: mais && conta[mais] > 1 ? { nome: nomes[mais], n: conta[mais] } : null, masc: masc, cenas: c, dura: t };
    });
  }

  /* ---- Desenho: cada quadro depende só do tempo ---- */
  function pincel(x) {
    var p = {
      fundo: function (t, a, b, raios) {
        x.fillStyle = a; x.fillRect(0, 0, L, A); x.save(); x.translate(L / 2, A * 0.55); x.rotate(t * 0.12); x.fillStyle = b; x.globalAlpha = raios;
        for (var i = 0; i < 18; i++) { x.rotate(Math.PI / 9); x.beginPath(); x.moveTo(0, 0); x.lineTo(1100, -96); x.lineTo(1100, 96); x.fill(); } x.restore();
      },
      fonte: function (px, tipo) { x.font = tipo === "t" ? px + "px Bungee" : (tipo || 700) + " " + px + "px Barlow"; },
      // Quebra e diminui até caber. Devolve a altura usada.
      texto: function (s, cx, cy, larg, px, cor, tipo, linhas, sombra) {
        var ls; s = String(s);
        for (;; px -= 3) {
          p.fonte(px, tipo); ls = [""];
          s.split(" ").forEach(function (w) { var u = ls[ls.length - 1], n = u ? u + " " + w : w; if (!u || x.measureText(n).width <= larg) ls[ls.length - 1] = n; else ls.push(w); });
          if (px < 20 || (ls.length <= (linhas || 1) && ls.every(function (l) { return x.measureText(l).width <= larg; }))) break;
        }
        x.textAlign = "center"; x.textBaseline = "middle"; var e = px * 1.08;
        ls.forEach(function (l, i) { var y = cy + (i - (ls.length - 1) / 2) * e; if (sombra) { x.fillStyle = COR.noite; x.fillText(l, cx + px * 0.1, y + px * 0.1); x.fillStyle = COR.tomate; x.fillText(l, cx + px * 0.05, y + px * 0.05); } x.fillStyle = cor; x.fillText(l, cx, y); });
        return ls.length * e;
      },
      junto: function (cx, cy, esc, rot, alfa, f) { if (esc <= 0 || alfa <= 0) return; x.save(); x.globalAlpha = lim(alfa); x.translate(cx, cy); x.rotate(rot); x.scale(esc, esc); f(); x.restore(); },
      masc: function (i, cx, base, alt, t, pulo) { if (!i) return; var w = i.width * alt / i.height, b = Math.sin(t * Math.PI * BPM / 60); x.save(); x.translate(cx, base - (pulo ? Math.abs(b) * alt * 0.05 : 0)); x.rotate(b * 0.025); x.drawImage(i, -w / 2, -alt, w, alt); x.restore(); },
      rosto: function (q, cx, cy, r, borda) {
        x.save(); x.beginPath(); x.arc(cx, cy, r + 10, 0, 7); x.fillStyle = borda; x.fill(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
        if (q.img) { var l = Math.min(q.img.width, q.img.height); x.drawImage(q.img, (q.img.width - l) / 2, (q.img.height - l) / 2, l, l, cx - r, cy - r, r * 2, r * 2); }
        else { x.fillStyle = COR.louca; x.fillRect(cx - r, cy - r, r * 2, r * 2); p.texto((Array.from(q.nome)[0] || "?").toUpperCase(), cx, cy + r * 0.06, r * 2, r * 1.1, COR.azul, "t"); } x.restore();
      },
      papel: function (t) {
        var c = [COR.gema, "#ff5a3c", "#fff", "#35d08a", "#ff7ab8"];
        for (var i = 0; i < 110; i++) { var y = (acaso(i) * 1.3 - 1.15 + t * (0.28 + acaso(i + 50) * 0.3)) * A; if (y < -20 || y > A + 20) continue; x.save(); x.translate(acaso(i + 9) * L + Math.sin(t * 3 + i) * 18, y); x.rotate(t * 4 + i); x.scale(1, Math.cos(t * 6 + i)); x.fillStyle = c[i % 5]; x.fillRect(-7, -11, 14, 22); x.restore(); }
      },
      varal: function (t) { var c = [COR.gema, "#ff5a3c", "#35d08a", "#ff7ab8"]; x.fillStyle = COR.noite; x.fillRect(0, 0, L, 6); for (var i = 0; i < 20; i++) { var px = 32 + i * 64; x.globalAlpha = (Math.floor(t * 2) + i) % 4 ? 1 : 0.35; x.fillStyle = c[i % 4]; x.beginPath(); x.ellipse(px, 26, 11, 14, 0, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = COR.noite; x.fillRect(px - 8, 4, 16, 11); } }
    };
    return p;
  }
  function folha(x, p, v, k, t) { // t = segundos desde que a foto entrou
    var f = v.fotos[k], w = f.i.width, h = f.i.height, e = Math.min(740 / w, 510 / h), lg = w * e, al = h * e, lado = k % 4, m = mola(t / 0.75), r = (acaso(k + 3) - 0.5) * 0.11, cx = 765 + (acaso(k + 7) - 0.5) * 50, cy = 352 + (acaso(k + 11) - 0.5) * 24;
    var dx = lado === 0 ? 1100 : lado === 1 ? -1400 : 0, dy = lado === 2 ? -850 : lado === 3 ? 850 : 0, z = 1 + Math.min(t, v.porFoto) * 0.012;
    p.junto(cx + dx * (1 - m), cy + dy * (1 - m), z, r + (1 - m) * 0.5, 1, function () {
      x.fillStyle = "rgba(5,10,50,.35)"; x.fillRect(-lg / 2 - 10, -al / 2 - 6, lg + 36, al + 78); x.fillStyle = "#fff"; x.fillRect(-lg / 2 - 18, -al / 2 - 18, lg + 36, al + 78);
      x.drawImage(f.i, -lg / 2, -al / 2, lg, al); p.texto(f.nome, 0, al / 2 + 31, lg, 30, COR.noite);
    });
  }
  function quadro(x, v, t) {
    var p = pincel(x), c = v.cenas.filter(function (q) { return t < q.ate; })[0] || v.cenas[v.cenas.length - 1], s = t - c.de, d = c.ate - c.de;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
    if (c.nome === "abertura") {
      p.fundo(t, COR.azul, "#fff", 0.07); p.varal(t);
      p.junto(480, 320, mola(s / 0.9), -0.05, 1, function () { p.texto(v.festa, 0, 0, 760, 128, COR.gema, "t", 3, true); });
      p.junto(480, 560, 1, 0, suave((s - 0.9) / 0.5), function () { p.texto(v.data, 0, 0, 760, 38, COR.branco); });
      p.masc(v.masc.apresentando, 1060 + 500 * (1 - suave((s - 0.3) / 0.6)), 700, 560, t);
    } else if (c.nome === "fotos") {
      var k = Math.min(v.fotos.length - 1, Math.floor(s / v.porFoto)), cores = [COR.azul, "#a5281a", "#14725a", "#6a2f9c"];
      p.fundo(t, cores[Math.floor(k / 4) % 4], "#fff", 0.06);
      for (var j = Math.max(0, k - 2); j <= k; j++) folha(x, p, v, j, s - j * v.porFoto);
      p.texto(v.festa, 160, 90, 270, 44, COR.gema, "t", 3); p.masc(k % 6 === 5 ? v.masc.rindo : v.masc.dj, 165, 705, 380, t, true);
    } else if (c.nome === "numeros") {
      p.fundo(t, COR.gema, "#fff", 0.25); p.junto(640, 110, mola(s / 0.6), 0, 1, function () { p.texto("A noite em números", 0, 0, 1100, 66, COR.azul, "t"); });
      var ns = [[v.musicas, v.musicas === 1 ? "música cantada" : "músicas cantadas"], [v.fotos.length, v.fotos.length === 1 ? "foto" : "fotos"], [v.gente, v.gente === 1 ? "cantor" : "cantores"]].filter(function (n) { return n[0]; });
      ns.forEach(function (n, i) { var q = s - 0.35 - i * 0.35, cx = 640 + (i - (ns.length - 1) / 2) * 370; p.junto(cx, 330, mola(q / 0.6), 0, 1, function () { p.texto(Math.round(n[0] * suave(q / 1)), 0, 0, 340, 170, COR.tomate, "t"); p.texto(n[1], 0, 110, 340, 34, COR.noite); }); });
      if (v.mais) p.junto(640, 575, 1, 0, suave((s - 1.7) / 0.5), function () { p.texto("Quem mais cantou: " + v.mais.nome + ", " + v.mais.n + " vezes", 0, 0, 1100, 42, COR.azul); });
    } else if (c.nome === "p3" || c.nome === "p2") {
      var n = c.nome === "p3" ? 2 : 1, q = v.tres[n];
      p.fundo(t, n === 2 ? "#14725a" : "#6a2f9c", "#fff", 0.07);
      p.junto(330, 360, mola(s / 0.6), 0, 1, function () { p.texto(n + 1 + "º", 0, 0, 460, 260, COR.gema, "t", 1, true); });
      p.junto(840 + 700 * (1 - suave(s / 0.45)), 0, 1, 0, 1, function () { p.rosto(q, 0, 220, 120, COR.branco); p.texto(q.nome, 0, 405, 640, 76, COR.branco, "t"); p.texto(q.nota + " pontos", 0, 480, 640, 46, COR.gema); p.texto(q.titulo, 0, 560, 680, 32, COR.branco, 500, 2); });
    } else if (c.nome === "suspense") {
      var tr = 3 + 7 * s / d; x.translate((acaso(Math.floor(t * 30)) - 0.5) * tr, (acaso(Math.floor(t * 30) + 5) - 0.5) * tr);
      x.fillStyle = COR.noite; x.fillRect(-20, -20, L + 40, A + 40); p.masc(v.masc.surpreso, 300, 700, 560, 0); p.texto("E o campeão da noite é…", 830, 350, 720, 84, COR.gema, "t", 3);
    } else if (c.nome === "p1") {
      var w = v.tres[0]; p.fundo(t, COR.gema, "#fff", 0.35); p.masc(w.nota >= 97 ? v.masc.notadez : v.masc.trofeu, 270, 705, 600, t, true);
      p.junto(840, 235, mola(s / 0.7), 0, 1, function () { p.rosto(w, 0, 0, 150, COR.azul); });
      p.junto(840, 470, mola((s - 0.15) / 0.7), 0, 1, function () { p.texto(w.nome, 0, 0, 760, 124, COR.azul, "t"); });
      p.junto(840, 590, mola((s - 0.4) / 0.6), 0, 1, function () { p.texto(w.nota + " pontos", 0, 0, 700, 72, COR.tomate, "t"); }); p.papel(s);
    } else if (c.nome === "campea") {
      var g = v.tres[0]; p.fundo(t, COR.azul, "#fff", 0.07); p.masc(v.masc.trofeu, 1060, 705, 500, t, true);
      p.texto("A música campeã", 470, 130, 800, 54, COR.branco, "t"); p.junto(470, 340, mola(s / 0.8), -0.03, 1, function () { p.texto(g.titulo, 0, 0, 800, 104, COR.gema, "t", 4, true); });
      p.junto(470, 590, 1, 0, suave((s - 0.7) / 0.5), function () { p.texto("na voz de " + g.nome, 0, 0, 800, 48, COR.branco); }); p.papel(s + 2 * C);
    } else {
      p.fundo(t, COR.azul, "#fff", 0.07); p.varal(t); p.masc(v.masc.dj, 250, 705, 540, t, true);
      p.junto(800, 300, mola(s / 0.8), -0.03, 1, function () { p.texto("Até a próxima festa!", 0, 0, 820, 104, COR.gema, "t", 2, true); });
      p.junto(800, 520, 1, 0, suave((s - 0.8) / 0.5), function () { p.texto(v.festa + " · " + v.data, 0, 0, 820, 32, COR.branco); p.texto("Canta Galera · Criado por Guilherme Medeiros", 0, 50, 820, 28, COR.gema); });
      var f = lim((s - (d - 0.7)) / 0.7); if (f) { x.globalAlpha = f; x.fillStyle = "#000"; x.fillRect(0, 0, L, A); }
    }
  }

  /* ---- Trilha: composta aqui, acompanha as cenas. Livre de direitos de terceiros. ---- */
  // As notas são calculadas direto nas amostras: bem mais leve que montar milhares de osciladores.
  function trilha(v, ctx) {
    var S = 32000, N = Math.ceil((v.dura + 0.3) * S), y = new Float32Array(N), b = 60 / BPM, PI2 = Math.PI * 2;
    function nota(m, t, du, vol, tipo, corte) {
      var f = 440 * Math.pow(2, (m - 69) / 12) / S, i0 = Math.floor(t * S), n = Math.min(N - i0, Math.floor(du * S)), fa = 0, lp = 0, k = 1 - Math.exp(-PI2 * (corte || 6000) / S), e = vol, q = Math.pow(0.008, 1 / (du * S)), at = 0.008 * S, o;
      for (var i = 0; i < n; i++) { fa += f; if (fa >= 1) fa -= 1; o = tipo === "square" ? (fa < 0.5 ? 1 : -1) : tipo === "triangle" ? 4 * Math.abs(fa - 0.5) - 1 : 2 * fa - 1; lp += k * (o - lp); y[i0 + i] += lp * e * (i < at ? i / at : 1); e *= q; }
    }
    function bumbo(t) { var i0 = Math.floor(t * S), n = Math.min(N - i0, 0.28 * S | 0), fa = 0; for (var i = 0; i < n; i++) { var u = i / S; fa += (44 + 96 * Math.exp(-u * 26)) / S; y[i0 + i] += Math.sin(PI2 * fa) * 0.75 * Math.exp(-u * 15); } }
    function chiado(t, du, f0, vol, q0) {
      var i0 = Math.max(0, Math.floor(t * S)), n = Math.min(N - i0, Math.floor(du * S)), w = PI2 * Math.min(f0, S * 0.42) / S, al = Math.sin(w) / (2 * (q0 || 0.8)), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = vol, q = Math.pow(0.005, 1 / (du * S));
      for (var i = 0; i < n; i++) { var r = Math.random() * 2 - 1, z = b0 * (r - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = r; y2 = y1; y1 = z; y[i0 + i] += z * e; e *= q; }
    }
    var AC = [[36, 60, 64, 67], [33, 57, 60, 64], [41, 60, 65, 69], [43, 59, 62, 67]], MEL = [[76, 0, 79, 76, 0, 74, 72, 0], [72, 0, 76, 72, 0, 69, 72, 0], [77, 0, 81, 77, 0, 76, 74, 0], [74, 0, 79, 83, 0, 79, 74, 0]];
    function banda(t, k, forca) {
      var a = AC[k % 4], j;
      for (j = 0; j < 4; j++) if (forca > 1 || j % 2 === 0) bumbo(t + j * b);
      for (j = 0; j < 8; j++) { chiado(t + j * b / 2, 0.05, 9000, j % 2 ? 0.16 : 0.07); nota(a[0] + (j % 4 === 3 ? 12 : 0), t + j * b / 2, 0.2, 0.17, "triangle", 900); }
      [1, 3].forEach(function (q) { chiado(t + q * b, 0.16, 1700, 0.42, 0.6); });
      [0.5, 1.5, 2.5, 3.5].forEach(function (q) { a.slice(1).forEach(function (m) { nota(m, t + q * b, 0.19, 0.085, "sawtooth", 2800); }); });
      if (forca > 1) for (j = 0; j < 8; j++) if (MEL[k % 4][j]) nota(MEL[k % 4][j], t + j * b / 2, 0.26, 0.12, "square", 3600);
    }
    var k = 0;
    v.cenas.forEach(function (c) {
      var n = (c.ate - c.de) / C, j, t;
      if (c.nome === "suspense") { for (t = c.de, j = 0; t < c.ate - 0.03; t += 0.052, j++) chiado(t, 0.07, 320 + j * 8, 0.12 + 0.4 * (t - c.de) / C, 1.2); [0, 1, 2, 3].forEach(function (q) { nota(43 + q, c.de + q * b, 0.5, 0.16, "sawtooth", 700); }); return; }
      for (j = 0; j < n - 0.01; j++) { t = c.de + j * C; if (n - j < 0.9) { AC[0].forEach(function (m, i) { nota(m + (i ? 12 : 0), t, 1.2, 0.12, "sawtooth", 3000); }); bumbo(t); chiado(t, 0.9, 6000, 0.3, 0.4); } else banda(t, k++, c.nome === "abertura" && j === 0 ? 1 : 2); }
      if (c.nome === "p1") [[72, 0], [72, 0.5], [72, 1], [76, 1.5], [79, 2], [84, 3]].forEach(function (q, i) { nota(q[0], c.de + q[1] * b, i === 5 ? 1.2 : 0.3, 0.13, "sawtooth", 4200); nota(q[0] - 5, c.de + q[1] * b, i === 5 ? 1.2 : 0.3, 0.08, "sawtooth", 3600); });
      if (c.nome === "p1") for (t = c.de; t < c.de + 3.4; t += 0.028) chiado(t, 0.05, 900 + Math.random() * 1600, 0.16 * (1 - (t - c.de) / 3.6), 1);
      if (c.nome !== "abertura") chiado(c.de, 1.1, 5200, 0.28, 0.3);
    });
    for (var i = 0; i < N; i++) y[i] = Math.tanh(y[i] * 1.25) * 0.85; // segura os picos
    var buf = ctx.createBuffer(1, N, S); buf.copyToChannel(y, 0); return buf;
  }

  /* ---- Gravação ---- */
  function formato() { return ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].filter(function (m) { return window.MediaRecorder && MediaRecorder.isTypeSupported(m); })[0]; }
  /* Grava tocando na tela. aviso(0..1) a cada instante. Devolve { pronto: Promise<Blob>, para() }. */
  function grava(tela, v, aviso) {
    var x = tela.getContext("2d"), ctx = new (window.AudioContext || window.webkitAudioContext)(), parado = false, rec, ok, erro;
    tela.width = L; tela.height = A; ctx.resume(); quadro(x, v, 0);
    var pronto = new Promise(function (a, b) { ok = a; erro = b; });
    new Promise(function (a) { setTimeout(a, 60); }).then(function () {
      if (parado) return;
      var buf = trilha(v, ctx);
      var saida = ctx.createMediaStreamDestination(), fonte = ctx.createBufferSource(), fl = tela.captureStream(30), pedacos = [], tipo = formato();
      fonte.buffer = buf; fonte.connect(saida); fonte.connect(ctx.destination);
      rec = new MediaRecorder(new MediaStream(fl.getVideoTracks().concat(saida.stream.getAudioTracks())), { mimeType: tipo, videoBitsPerSecond: 3000000, audioBitsPerSecond: 128000 });
      rec.ondataavailable = function (e) { if (e.data.size) pedacos.push(e.data); };
      rec.onerror = function () { erro(new Error("gravação")); };
      rec.onstop = function () { document.removeEventListener("visibilitychange", pausa); ctx.close(); if (parado) erro(new Error("cancelado")); else ok(new Blob(pedacos, { type: tipo.split(";")[0] })); };
      // Se a pessoa trocar de aba, a gravação espera.
      function pausa() { if (document.hidden) { if (rec.state === "recording") rec.pause(); ctx.suspend(); } else { ctx.resume().then(function () { if (rec.state === "paused") rec.resume(); }); } }
      document.addEventListener("visibilitychange", pausa);
      rec.start(1000); var t0 = ctx.currentTime + 0.05; fonte.start(t0);
      (function anda() {
        if (parado) return;
        var t = Math.max(0, ctx.currentTime - t0);
        if (t >= v.dura) { quadro(x, v, v.dura - 0.01); return setTimeout(function () { rec.stop(); }, 250); }
        quadro(x, v, t); aviso(t / v.dura); requestAnimationFrame(anda);
      })();
    }).catch(erro);
    return { pronto: pronto, para: function () { parado = true; if (rec && rec.state !== "inactive") rec.stop(); else { ctx.close(); erro(new Error("cancelado")); } } };
  }

  /* ---- Janela ---- */
  function abre(dados) {
    var el = CG.el, tela = el("canvas", { width: L, height: A }), msg = el("p", { texto: "Preparando o vídeo…" }), nivel = el("i"), botoes = el("div", { "class": "acoes" }), filme = null, url = null;
    var cx = el("div", { id: "filme", role: "dialog", "aria-label": "Vídeo da festa" }, [tela, el("div", { "class": "barra" }, [nivel]), msg, botoes]);
    function fecha() { if (filme) filme.para(); if (url) URL.revokeObjectURL(url); cx.remove(); }
    function botao(t, f) { var b = el("button", { type: "button", texto: t, clique: f }); botoes.appendChild(b); return b; }
    document.body.appendChild(cx); botao("Cancelar", fecha).focus();
    if (!formato() || !tela.captureStream) { msg.textContent = "Este aparelho não consegue gravar vídeo. Abra no Chrome de um computador."; return; }
    prepara(dados).then(function (v) {
      if (!cx.parentNode) return;
      filme = grava(tela, v, function (k) { nivel.style.transform = "scaleX(" + k + ")"; msg.textContent = "Gravando enquanto toca: faltam " + Math.ceil(v.dura * (1 - k)) + " segundos. Deixe esta tela aberta."; });
      return filme.pronto.then(function (blob) {
        filme = null; url = URL.createObjectURL(blob);
        var nome = "video-" + (v.festa.normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").toLowerCase() || "da-festa") + (/mp4/.test(blob.type) ? ".mp4" : ".webm");
        var ver = el("video", { controls: "", playsinline: "", src: url }); cx.replaceChild(ver, tela); cx.querySelector(".barra").remove(); botoes.textContent = "";
        msg.textContent = "Pronto! " + Math.round(v.dura) + " segundos, " + (blob.size / 1048576).toFixed(0) + " MB.";
        botao("Salvar o vídeo", function () { FOTOS.baixa(blob, nome); }).focus(); botao("Fechar", fecha);
        window.VIDEO.ultimo = { blob: blob, nome: nome };
      });
    }).catch(function (e) { if (e && e.message === "cancelado") return; filme = null; msg.textContent = "Não consegui gravar o vídeo. Feche e tente de novo."; });
  }
  window.VIDEO = { trilha: trilha, abre: abre, prepara: prepara, quadro: quadro, ultimo: null };
})();
