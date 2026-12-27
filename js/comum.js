/* Funções usadas pela TV e pelo celular. */
(function () {
  "use strict";
  var EMOJIS = ["👏", "🔥", "😂", "❤️", "🎉", "🙉"];

  function sorteia(n) {
    var abc = "abcdefghjkmnpqrstuvwxyz23456789", v = new Uint8Array(n), s = "";
    crypto.getRandomValues(v);
    for (var i = 0; i < n; i++) s += abc[v[i] % abc.length];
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
    return String(t == null ? "" : t).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  }
  function guarda(k, v) { try { localStorage.setItem("cg_" + k, JSON.stringify(v)); } catch (e) {} }
  function pega(k) { try { return JSON.parse(localStorage.getItem("cg_" + k)); } catch (e) { return null; } }

  /* Liga em um dos servidores. "quais" = lista de posições a tentar, em ordem. */
  function liga(sala, quais, ouvir, aoLigar, aoCair) {
    var base = "canta-galera/v1/" + sala + "/", vez = 0, cli = null, firme = false, escolhido = -1;
    function tenta() {
      var n = quais[vez % quais.length];
      vez++;
      var c = mqtt.connect(CONFIG.servidores[n], {
        clientId: "cg_" + sorteia(14), keepalive: 30, reconnectPeriod: 2500, connectTimeout: 7000, clean: true
      });
      cli = c;
      var desiste = setTimeout(function () {
        if (!firme) { c.end(true); aoCair(); tenta(); }
      }, 8000);
      c.on("connect", function () {
        if (c !== cli) return;
        firme = true; escolhido = n; clearTimeout(desiste);
        c.subscribe(base + ouvir, { qos: 1 }, function () { aoLigar(n); });
      });
      c.on("close", function () { if (c === cli && firme) aoCair(); });
      c.on("error", function () {});
      c.on("message", function (topico, corpo) {
        if (corpo.length > 60000) return;
        var m; try { m = JSON.parse(corpo.toString()); } catch (e) { return; }
        if (m && typeof m === "object") api.receber(m);
      });
    }
    var api = {
      receber: function () {},
      enviar: function (canal, obj, leve) {
        if (cli && (cli.connected || !leve)) cli.publish(base + canal, JSON.stringify(obj), { qos: leve ? 0 : 1 });
      },
      fechar: function () { var c = cli; cli = null; if (c) c.end(true); },
      servidor: function () { return escolhido; }
    };
    tenta();
    return api;
  }
  window.CG = { EMOJIS: EMOJIS, sorteia: sorteia, el: el, idDoVideo: idDoVideo, limpa: limpa, guarda: guarda, pega: pega, liga: liga };
})();
