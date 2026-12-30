/* Funções usadas pela TV e pelo celular. */
(function () {
  "use strict";
  // Teste: reserva novo, porque o HiveMQ ficou fora do ar em 30/12/2026.
  if (/github\.io$/.test(location.hostname)) CONFIG.servidores = ["wss://broker.emqx.io:8084/mqtt", "wss://broker-cn.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
  var EMOJIS = ["👏", "🔥", "😂", "❤️", "🎉", "🙉"];
  var sub = window.crypto && crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
  var ALG = { name: "ECDSA", namedCurve: "P-256" }, SIG = { name: "ECDSA", hash: "SHA-256" };

  function sorteia(n) {
    var abc = "abcdefghjkmnpqrstuvwxyz23456789", v = new Uint8Array(1), s = "";
    while (s.length < n) { crypto.getRandomValues(v); if (v[0] < 248) s += abc[v[0] % 31]; }
    return s;
  }
  // Monta elementos sem usar innerHTML, para nenhum nome ou título virar código.
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") e.textContent = attrs[k];
      else if (k === "clique") e.addEventListener("click", attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f) e.appendChild(f); });
    return e;
  }
  function idDoVideo(t) {
    t = String(t || "").trim();
    var m = t.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/);
    return m ? m[1] : (/^[\w-]{11}$/.test(t) ? t : null);
  }
  function limpa(t, max) {
    return String(t == null ? "" : t).replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  }
  function guarda(k, v) { try { localStorage.setItem("cgt_" + k, JSON.stringify(v)); } catch (e) {} }
  function pega(k) { try { return JSON.parse(localStorage.getItem("cgt_" + k)); } catch (e) { return null; } }
  // Bolinha com a inicial, sempre da mesma cor para a mesma pessoa.
  function bola(nome, pid) {
    var c = ["#ffc71f", "#ff8a5c", "#35d08a", "#ff9ccb", "#7fd3ff", "#d9b3ff"], n = 0, i;
    for (i = 0; i < String(pid).length; i++) n += String(pid).charCodeAt(i);
    var b = el("i", { "class": "bola", "aria-hidden": "true", texto: (Array.from(nome || "?")[0] || "?").toUpperCase() });
    b.style.background = c[n % c.length];
    return b;
  }

  /* ---- Segurança ----
     Os servidores são públicos, então nada confia neles:
     - o segredo da sala só existe no QR code; tudo trafega cifrado com ele (AES-GCM);
     - cada aparelho tem a própria chave e assina o que envia (ECDSA);
     - o QR code leva a impressão digital da TV, então ninguém se passa por ela;
     - a numeração crescente (n) barra mensagem repetida. */
  function b64(u) { var s = ""; u = new Uint8Array(u); for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function un64(t) { var s = atob(t.replace(/-/g, "+").replace(/_/g, "/")), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function resumo(t) { return sub.digest("SHA-256", typeof t === "string" ? enc.encode(t) : t); }

  function abreIdentidade(par, pub) {
    return resumo(un64(pub)).then(function (h) { return { chave: par, pub: pub, pid: b64(h).slice(0, 16) }; });
  }
  function identidade(guardada) {
    if (guardada && guardada.jwk && guardada.pub) {
      return sub.importKey("jwk", guardada.jwk, ALG, false, ["sign"]).then(function (k) {
        return abreIdentidade(k, guardada.pub).then(function (i) { i.salvar = guardada; return i; });
      }).catch(function () { return identidade(null); });
    }
    return sub.generateKey(ALG, true, ["sign", "verify"]).then(function (par) {
      return Promise.all([sub.exportKey("jwk", par.privateKey), sub.exportKey("raw", par.publicKey)]).then(function (r) {
        var pub = b64(r[1]);
        return abreIdentidade(par.privateKey, pub).then(function (i) { i.salvar = { jwk: r[0], pub: pub }; return i; });
      });
    });
  }

  /* Canal da festa.
     o = { segredo, eu, ouvir, falar, todos, so, vistos, receber(m, pid), mudou(ligado) }
     todos: a TV fica nos dois servidores ao mesmo tempo; o celular usa um e troca se ele falhar.
     so: aceita apenas mensagens assinadas por este pid. */
  function canal(o) {
    var chave = null, topico = "", clientes = [], vez = 0, fila = Promise.resolve(), espera = 0;
    var chaves = {}, qtdChaves = 0, ultimo = 0, vistos = o.vistos || {}, ouviu = 0, fechado = false, estava = null;

    function ligado() { return clientes.some(function (c) { return c.connected; }); }
    function avisa() { var l = ligado(); if (l !== estava) { estava = l; o.mudou(l); } }
    function conecta(url) {
      var c = mqtt.connect(url, { clientId: "cg_" + sorteia(16), keepalive: 25, reconnectPeriod: 2000, connectTimeout: 7000, clean: true, queueQoSZero: false });
      clientes.push(c);
      c.on("connect", function () {
        c.subscribe(topico + o.ouvir, { qos: 1 }, function () { if (clientes.indexOf(c) >= 0) { estava = null; avisa(); } });
      });
      c.on("close", avisa);
      c.on("error", function () {});
      c.on("message", function (_, corpo) {
        if (corpo.length > 90000 || espera > 150) return; // enxurrada: descarta
        espera++;
        var texto = corpo.toString();
        fila = fila.then(function () { return abre(texto); }).catch(function () {}).then(function () { espera--; });
      });
    }
    function solta(c) { clientes = clientes.filter(function (x) { return x !== c; }); c.end(true); }
    function abre(texto) {
      var u = un64(texto);
      return sub.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, chave, u.slice(12)).then(function (claro) {
        var env = JSON.parse(dec.decode(claro));
        if (typeof env.p !== "string" || typeof env.s !== "string" || typeof env.b !== "string" || env.p.length > 120) return;
        return verificador(env.p).then(function (v) {
          if (o.so && v.pid !== o.so) return;
          return sub.verify(SIG, v.chave, un64(env.s), enc.encode(o.ouvir + "|" + env.b)).then(function (ok) {
            if (!ok) return;
            var m = JSON.parse(env.b);
            if (!m || typeof m !== "object" || typeof m.n !== "number" || !(m.n > (vistos[v.pid] || 0))) return;
            vistos[v.pid] = m.n; ouviu = Date.now();
            o.receber(m, v.pid);
          });
        });
      });
    }
    function verificador(pub) {
      if (chaves[pub]) return Promise.resolve(chaves[pub]);
      if (qtdChaves > 150) { chaves = {}; qtdChaves = 0; }
      var bruto = un64(pub);
      return Promise.all([sub.importKey("raw", bruto, ALG, false, ["verify"]), resumo(bruto)]).then(function (r) {
        qtdChaves++; return (chaves[pub] = { chave: r[0], pid: b64(r[1]).slice(0, 16) });
      });
    }
    var saida = Promise.resolve();
    function enviar(obj, leve) {
      if (!chave) return;
      ultimo = Math.max(Date.now(), ultimo + 1);
      var m = { n: ultimo }; Object.keys(obj).forEach(function (k) { m[k] = obj[k]; });
      var corpo = JSON.stringify(m), iv = crypto.getRandomValues(new Uint8Array(12));
      saida = saida.then(function () { return sub.sign(SIG, o.eu.chave, enc.encode(o.falar + "|" + corpo)); }).then(function (s) {
        return sub.encrypt({ name: "AES-GCM", iv: iv }, chave, enc.encode(JSON.stringify({ p: o.eu.pub, s: b64(s), b: corpo })));
      }).then(function (c) {
        var tudo = new Uint8Array(12 + c.byteLength); tudo.set(iv); tudo.set(new Uint8Array(c), 12);
        var t = b64(tudo);
        clientes.forEach(function (x) { if (x.connected) x.publish(topico + o.falar, t, { qos: leve ? 0 : 1 }); });
      }).catch(function () {});
    }
    // Celular: sem notícia da TV, tenta o outro servidor.
    function troca() {
      if (fechado) return;
      ouviu = Date.now();
      clientes.slice().forEach(solta);
      conecta(CONFIG.servidores[vez++ % CONFIG.servidores.length]);
    }
    Promise.all([resumo("sala:" + o.segredo), resumo("chave:" + o.segredo)]).then(function (r) {
      topico = "canta-galera/v2/" + b64(r[0]).slice(0, 24) + "/";
      return sub.importKey("raw", r[1], "AES-GCM", false, ["encrypt", "decrypt"]);
    }).then(function (k) {
      chave = k;
      if (o.todos) CONFIG.servidores.forEach(conecta);
      else {
        troca();
        setInterval(function () { if (!document.hidden && Date.now() - ouviu > (clientes[0] && clientes[0].connected ? 20000 : 9000)) troca(); }, 1500);
      }
    });
    return { enviar: enviar, ligado: ligado, vistos: vistos, fechar: function () { fechado = true; clientes.slice().forEach(solta); } };
  }
  window.CG = { EMOJIS: EMOJIS, seguro: !!sub, sorteia: sorteia, el: el, bola: bola, idDoVideo: idDoVideo, limpa: limpa, guarda: guarda, pega: pega, identidade: identidade, canal: canal };
})();
