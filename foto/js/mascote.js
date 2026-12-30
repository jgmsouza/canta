/* MascotController: um único mascote que muda de estado e de lugar na tela.
   As imagens são carregadas uma vez só; trocar de pose é só trocar de camada. */
(function () {
  "use strict";
  var POSES = { esperando: "parado", cantando: "cantando", comemorando: "festa", triste: "triste" };
  // Poses extras: só entram se estiverem em CONFIG.posesExtras. Sem elas, usa a pose do lado direito.
  var EXTRAS = { apresentando: "esperando", notadez: "trofeu", trofeu: "comemorando", aprovando: "esperando", apontando: "cantando", dj: "esperando", dormindo: "esperando", surpreso: "cantando", coracao: "", rindo: "" };
  var el = CG.el, tem = {};
  (CONFIG.posesExtras || []).forEach(function (n) { if (n in EXTRAS) { POSES[n] = n; tem[n] = true; } });

  // so: lista de estados que esta tela usa (o celular carrega só dois).
  function MascotController(so) {
    var self = this;
    this.el = el("div", { "class": "masc", "aria-hidden": "true" });
    this.corpo = el("div", { "class": "masc-corpo" });
    this.el.appendChild(this.corpo);
    this.poses = {}; this.voz = 0; this.ultimoPulo = 0; this.atual = "";
    Object.keys(POSES).filter(function (e) { return !so || so.indexOf(e) >= 0; }).forEach(function (e) {
      var nome = POSES[e], p = el("div", { "class": "masc-pose p-" + e });
      if (CONFIG.mascotePNG && e !== "triste" && !tem[e]) {
        var rabo = el("img", { "class": "masc-cauda", alt: "", src: "../mascote/" + nome + "-cauda.png" });
        rabo.onerror = function () { rabo.remove(); };
        p.appendChild(rabo);
      }
      var img = el("img", { "class": "masc-img", alt: "" });
      img.onerror = function () { img.onerror = null; if (tem[e]) { tem[e] = false; delete POSES[e]; delete self.poses[e]; if (self.atual === e) { self.atual = ""; self.estado(e); } return p.remove(); } img.src = "../mascote/" + nome + ".svg"; };
      img.src = "../mascote/" + nome + (CONFIG.mascotePNG ? ".png" : ".svg");
      p.appendChild(img);
      if (e === "cantando") p.appendChild(el("div", { "class": "masc-ondas" }, [el("i"), el("i"), el("i")]));
      if (e === "triste") p.appendChild(el("i", { "class": "masc-lagrima" }));
      if (e === "comemorando" || e === "trofeu" || e === "notadez") p.appendChild(el("div", { "class": "masc-estrelas" }, [1, 2, 3, 4, 5, 6].map(function () { return el("i", { texto: "★" }); })));
      self.poses[e] = p; self.corpo.appendChild(p);
    });
    this.estado("esperando");
  }
  MascotController.prototype.mover = function (lugar) { if (this.el.parentNode !== lugar) lugar.appendChild(this.el); return this; };
  MascotController.prototype.estado = function (e) {
    while (e && !this.poses[e]) e = EXTRAS[e]; // sem o desenho, cai para a pose parecida
    if (!e || e === this.atual) return this;
    this.atual = e; this.el.setAttribute("data-estado", e);
    return this;
  };
  /* 0 a 1. Suaviza para o corpo não tremer com a voz. */
  MascotController.prototype.intensidade = function (v) {
    this.voz += (Math.max(0, Math.min(1, v)) - this.voz) * 0.5;
    this.el.style.setProperty("--voz", this.voz.toFixed(2));
    return this;
  };
  /* Reação rápida da galera: troca de pose por 2 segundos, ou só pula se a pose não existir. */
  MascotController.prototype.reagir = function (e) {
    var self = this, volta = this.atual;
    if (!tem[e]) return e === "surpreso" ? undefined : this.pular();
    if (this.reagindo) return;
    this.reagindo = true; this.estado(e);
    setTimeout(function () { self.reagindo = false; if (self.atual === e) self.estado(volta); }, 2000);
  };
  MascotController.prototype.tem = function (e) { return !!tem[e]; };
  /* Pulinho de resposta às reações da galera, no máximo um a cada 4 segundos. */
  MascotController.prototype.pular = function () {
    var c = this.el, agora = Date.now();
    if (agora - this.ultimoPulo < 4000) return;
    this.ultimoPulo = agora; c.classList.add("pulo");
    setTimeout(function () { c.classList.remove("pulo"); }, 700);
  };
  window.MascotController = MascotController;
})();
