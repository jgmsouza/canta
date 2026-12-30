/* Mural da Festa. As fotos ficam só no aparelho da TV (memória e IndexedDB)
   e são apagadas quando outra festa começa ou quando a festa é encerrada. */
(function () {
  "use strict";
  var banco = null, urls = {}, chegando = {}, TAM = 36000, MAX_PEDACOS = 6;
  function abre() {
    if (banco) return banco;
    banco = new Promise(function (ok) {
      try {
        var r = indexedDB.open("canta_fotos", 1);
        r.onupgradeneeded = function () { r.result.createObjectStore("f"); };
        r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return banco;
  }
  function loja(modo, faz) {
    return abre().then(function (b) {
      if (!b) return null;
      return new Promise(function (ok) {
        var t = b.transaction("f", modo), r = faz(t.objectStore("f"));
        t.oncomplete = function () { ok(r && r.result); }; t.onerror = t.onabort = function () { ok(null); };
      });
    }).catch(function () { return null; });
  }
  function b64(u) { var s = ""; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }

  window.FOTOS = {
    /* ---- TV ---- */
    guarda: function (chave, blob) {
      if (urls[chave]) URL.revokeObjectURL(urls[chave]);
      urls[chave] = URL.createObjectURL(blob);
      return loja("readwrite", function (s) { return s.put(blob, chave); });
    },
    apaga: function (chave) { if (urls[chave]) { URL.revokeObjectURL(urls[chave]); delete urls[chave]; } return loja("readwrite", function (s) { return s.delete(chave); }); },
    limpa: function () { Object.keys(urls).forEach(function (k) { URL.revokeObjectURL(urls[k]); }); urls = {}; chegando = {}; return loja("readwrite", function (s) { return s.clear(); }); },
    carrega: function () {
      return loja("readonly", function (s) { return s.getAllKeys(); }).then(function (ks) {
        return Promise.all((ks || []).map(function (k) { return loja("readonly", function (s) { return s.get(k); }).then(function (b) { if (b) urls[k] = URL.createObjectURL(b); }); }));
      });
    },
    chaves: function () { return Object.keys(urls); },
    url: function (chave) { return urls[chave]; },
    /* Junta os pedaços de um aparelho. Resolve com o blob quando a foto está inteira e é mesmo uma imagem. */
    pedaco: function (pid, m) {
      var n = m.q | 0, i = m.i | 0;
      if (typeof m.d !== "string" || m.d.length > 50000 || !/^[\w-]{8}$/.test(m.id) || n < 1 || n > MAX_PEDACOS || i < 0 || i >= n) return Promise.resolve(null);
      var c = chegando[pid];
      if (!c || c.id !== m.id) c = chegando[pid] = { id: m.id, n: n, p: [], t: Date.now() };
      if (c.n !== n) return Promise.resolve(null);
      c.p[i] = m.d;
      for (var k = 0; k < n; k++) if (!c.p[k]) return Promise.resolve(null);
      delete chegando[pid];
      var partes;
      try { partes = c.p.map(function (d) { var s = atob(d), u = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) u[j] = s.charCodeAt(j); return u; }); } catch (e) { return Promise.resolve(null); }
      if (partes[0][0] !== 0xff || partes[0][1] !== 0xd8) return Promise.resolve(null);
      var blob = new Blob(partes, { type: "image/jpeg" }), u = URL.createObjectURL(blob);
      return new Promise(function (ok) {
        var img = new Image();
        img.onload = function () { URL.revokeObjectURL(u); ok(img.naturalWidth <= 1400 && img.naturalHeight <= 1400 ? blob : null); };
        img.onerror = function () { URL.revokeObjectURL(u); ok(null); };
        img.src = u;
      });
    },
    /* ---- Celular ----
       Reduz e redesenha a foto. Redesenhar também tira a localização gravada no arquivo. */
    prepara: function (arquivo, lado, quadrada, limite) {
      return new Promise(function (ok, erro) {
        var u = URL.createObjectURL(arquivo), img = new Image();
        img.onerror = function () { URL.revokeObjectURL(u); erro(new Error("imagem")); };
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight, c = document.createElement("canvas"), x = c.getContext("2d");
          if (quadrada) { var l = Math.min(w, h); c.width = c.height = lado; x.drawImage(img, (w - l) / 2, (h - l) * 0.35, l, l, 0, 0, lado, lado); }
          else { var e = Math.min(1, lado / Math.max(w, h)); c.width = Math.round(w * e); c.height = Math.round(h * e); x.drawImage(img, 0, 0, c.width, c.height); }
          URL.revokeObjectURL(u);
          (function tenta(q) {
            c.toBlob(function (b) {
              if (!b) return erro(new Error("imagem"));
              if (b.size > limite && q > 0.35) return tenta(q - 0.12);
              ok(b);
            }, "image/jpeg", q);
          })(0.78);
        };
        img.src = u;
      });
    },
    parte: function (blob) {
      return new Response(blob).arrayBuffer().then(function (a) {
        var u = new Uint8Array(a), r = [];
        for (var i = 0; i < u.length; i += TAM) r.push(b64(u.subarray(i, i + TAM)));
        return r;
      });
    }
  };

  /* Passa fotos dentro de um quadro, em duas folhas que se alternam. */
  function Passador(quadro) {
    this.q = quadro; this.t = null; this.k = 0; this.vez = 0;
    this.f = [0, 1].map(function () {
      var f = CG.el("figure", { "class": "folha" }, [CG.el("img", { alt: "" }), CG.el("figcaption")]);
      quadro.appendChild(f); return f;
    });
  }
  /* pega(k) devolve a foto da vez ou null para acabar. */
  Passador.prototype.toca = function (pega, ms, mudou, acabou) {
    var self = this; this.para(); this.k = 0; this.vivo = {}; var vivo = this.vivo;
    (function anda() {
      if (self.vivo !== vivo) return;
      var x = pega(self.k++);
      if (!x) { self.para(); if (acabou) acabou(); return; }
      var f = self.f[self.vez ^= 1], img = f.firstChild, url = FOTOS.url("f:" + x.id);
      if (!url) return void (self.t = setTimeout(anda, 30));
      img.src = url;
      var mostra = function () {
        if (self.vivo !== vivo) return;
        f.lastChild.textContent = "Foto " + x.n + " · " + x.nome;
        f.className = "folha entra e" + (self.k % 4); self.f[self.vez ^ 1].classList.remove("entra");
        mudou(x.id); self.t = setTimeout(anda, ms);
      };
      (img.decode ? img.decode() : Promise.resolve()).then(mostra, mostra);
    })();
  };
  Passador.prototype.para = function () { clearTimeout(this.t); this.vivo = null; this.f.forEach(function (f) { f.classList.remove("entra"); }); };
  window.Passador = Passador;
})();
