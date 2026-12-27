/* Tela da TV: dona da fila, do vídeo e do placar. Os celulares só mandam pedidos. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, el = CG.el, limpa = CG.limpa;
  var S = null, rede = null, player = null, ytPronto = false, relogio = null, vistos = [], dono = null;
  var voz = null, ultimoEmoji = {}, ligado = false, vigia = null;

  function salva() { CG.guarda("festa", { sala: S.sala, festa: S.festa, fila: S.fila, placar: S.placar, dono: dono, quando: Date.now() }); }
  function nova() {
    S = { sala: CG.sorteia(10), fila: [], placar: [], fase: "espera", atual: null, pausado: false, aviso: "", festa: "" };
    dono = null;
  }
  function comeca(continuar) {
    var v = CG.pega("festa");
    nova(); FESTA.acorda();
    if (continuar && v) { S.sala = v.sala; S.festa = v.festa || ""; S.fila = v.fila || []; S.placar = v.placar || []; dono = v.dono || null; }
    $("inicio").hidden = true; $("palco").hidden = false;
    if (!window.YT || !YT.Player) {
      var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
      window.onYouTubeIframeAPIReady = criaPlayer;
      s.onerror = function () { aviso("Sem acesso ao YouTube. Confira a internet da TV."); };
      document.head.appendChild(s);
    }
    rede = CG.liga(S.sala, CONFIG.servidores.map(function (_, i) { return i; }), "pedido", function () {
      ligado = true; desenhaQR(); publica(); desenha();
    }, function () { ligado = false; desenha(); });
    rede.receber = recebe;
    setInterval(publica, 8000);
    if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(function () {});
    salva(); desenha(); proxima();
  }
  function criaPlayer() {
    player = new YT.Player("video", {
      width: "100%", height: "100%",
      playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, origin: location.origin },
      events: {
        onReady: function () { ytPronto = true; proxima(); },
        onStateChange: function (e) {
          if (S.fase !== "tocando") return;
          if (e.data === 0) termina();
          if (e.data === 1) {
            clearTimeout(vigia); S.pausado = false;
            var d = player.getVideoData && player.getVideoData();
            if (d && d.title && !S.atual.oficial) { S.atual.titulo = limpa(d.title, 120); S.atual.oficial = true; }
            publica(); desenha();
          }
          if (e.data === 2) { S.pausado = true; publica(); desenha(); }
        },
        onError: function () { falhou("Este vídeo não toca fora do YouTube. Escolha outra versão."); }
      }
    });
  }

  /* ---- Andamento da festa ---- */
  function proxima() {
    if (!S || S.fase !== "espera" || !ytPronto || !S.fila.length) return;
    S.atual = S.fila.shift(); S.fase = "chamada"; S.pausado = false; voz = null;
    var n = CONFIG.segundosChamada;
    $("contagem").textContent = n;
    clearInterval(relogio);
    relogio = setInterval(function () {
      n--; $("contagem").textContent = Math.max(n, 0);
      if (n <= 3) FESTA.som.bipe(n <= 0);
      if (n <= 0) { clearInterval(relogio); toca(); }
    }, 1000);
    muda();
  }
  function toca() {
    S.fase = "tocando"; muda();
    player.loadVideoById(S.atual.vid);
    clearTimeout(vigia);
    vigia = setTimeout(function () {
      if (S.fase !== "tocando" || S.pausado || player.getPlayerState() === 1) return;
      S.pausado = true; publica(); aviso("O vídeo não começou sozinho. Aperte Tocar aqui na TV."); $("bPausa").focus();
    }, 8000);
  }
  function falhou(txt) {
    if (S.fase !== "tocando") return;
    clearTimeout(vigia); S.fase = "espera"; S.atual = null; aviso(txt); muda(); setTimeout(proxima, 4000);
  }
  function termina() {
    clearTimeout(vigia);
    var a = S.atual, comVoz = voz && voz.nota > 0;
    var n = comVoz ? voz.nota : 60 + Math.floor(Math.random() * 41);
    S.fase = "nota"; S.resultado = { nome: a.nome, titulo: a.titulo, nota: n, chute: !comVoz };
    S.placar.push({ nome: a.nome, titulo: a.titulo, nota: n, chute: !comVoz });
    S.placar.sort(function (x, y) { return y.nota - x.nota; });
    S.placar = S.placar.slice(0, 40);
    muda();
    var pose = n >= 70 ? "festa" : n >= 50 ? "parado" : "triste";
    $("nota").className = "suspense"; $("notaNum").textContent = "0"; FESTA.mascote($("mNota"), "cantando"); FESTA.som.rufo(2.4);
    var t0 = Date.now(), sobe = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / 2400);
      $("notaNum").textContent = Math.round(n * (1 - Math.pow(1 - p, 3)));
      if (p < 1) return;
      clearInterval(sobe); $("nota").className = ""; FESTA.mascote($("mNota"), pose);
      if (n >= 70) { FESTA.som.vitoria(); FESTA.confete(6500); } else if (n >= 50) FESTA.som.valeu(); else FESTA.som.ops();
    }, 40);
    relogio = setTimeout(function () { S.fase = "espera"; S.atual = null; S.resultado = null; muda(); proxima(); }, 10500);
  }
  function pula() {
    if (S.fase === "chamada") { clearInterval(relogio); }
    else if (S.fase === "tocando") { clearTimeout(vigia); player.stopVideo(); }
    else return;
    S.fase = "espera"; S.atual = null; muda(); setTimeout(proxima, 800);
  }
  function pausa() {
    if (S.fase !== "tocando") return;
    if (player.getPlayerState() === 1) player.pauseVideo(); else player.playVideo();
  }
  function muda() { salva(); publica(); desenha(); }
  function aviso(t) { S.aviso = t; desenha(); clearTimeout(aviso.t); aviso.t = setTimeout(function () { S.aviso = ""; desenha(); }, 6000); }

  /* ---- Pedidos dos celulares ---- */
  function recebe(m) {
    var uid = limpa(m.uid, 20), nome = limpa(m.nome, 20);
    if (!uid) return;
    if (m.id) { if (vistos.indexOf(m.id) >= 0) return; vistos.push(m.id); if (vistos.length > 300) vistos.shift(); }
    var manda = uid === dono, canta = S.atual && S.atual.uid === uid;
    if (m.t === "oi") { if (!dono && nome) { dono = uid; salva(); } publica(); }
    else if (m.t === "festa" && manda) { S.festa = limpa(m.festa, 32); muda(); }
    else if (m.t === "add") {
      var meus = S.fila.filter(function (x) { return x.uid === uid; }).length;
      if (!/^[\w-]{11}$/.test(m.vid) || !nome || S.fila.length >= 80 || meus >= CONFIG.maxPorPessoa) return;
      S.fila.push({ id: CG.sorteia(8), vid: m.vid, titulo: limpa(m.titulo, 120) || "Música do YouTube", nome: nome, uid: uid });
      muda(); proxima();
    } else if (m.t === "tira") {
      S.fila = S.fila.filter(function (x) { return !(x.id === m.item && (manda || x.uid === uid)); }); muda();
    } else if (m.t === "pula" && (manda || canta)) pula();
    else if (m.t === "pausa" && (manda || canta)) pausa();
    else if (m.t === "emoji" && CG.EMOJIS.indexOf(m.e) >= 0) {
      if (Date.now() - (ultimoEmoji[uid] || 0) < 250) return;
      ultimoEmoji[uid] = Date.now(); voa(m.e, nome);
    } else if (m.t === "voz" && canta && S.fase === "tocando" && m.item === S.atual.id) {
      voz = { nota: Math.max(0, Math.min(100, Math.round(+m.nota) || 0)), nivel: Math.max(0, Math.min(1, +m.nivel || 0)) };
      desenhaVoz();
    }
  }
  function publica() {
    if (!rede || !ligado) return;
    rede.enviar("estado", { festa: S.festa, fila: S.fila, atual: S.atual, fase: S.fase, pausado: S.pausado, placar: S.placar.slice(0, 20), resultado: S.resultado || null, dono: dono, max: CONFIG.maxPorPessoa });
  }

  /* ---- Tela ---- */
  function endereco() {
    return location.href.split(/[?#]/)[0].replace(/[^\/]*$/, "") + "celular.html#" + S.sala + "." + rede.servidor();
  }
  function desenhaQR() {
    var q = qrcode(0, "M"); q.addData(endereco()); q.make();
    var svg = q.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
    ["qrGrande", "qrPequeno"].forEach(function (i) { $(i).innerHTML = svg; });
  }
  function linha(x, i) {
    return el("li", {}, [el("b", { texto: String(i + 1) }), el("span", { "class": "tit", texto: x.titulo }), el("span", { "class": "quem", texto: x.nome })]);
  }
  function lista(alvo, itens, max, vazio) {
    alvo.textContent = "";
    itens.slice(0, max).forEach(function (x, i) { alvo.appendChild(linha(x, i)); });
    if (!itens.length) alvo.appendChild(el("li", { "class": "vazio", texto: vazio }));
  }
  function desenha() {
    document.body.setAttribute("data-fase", S.fase);
    document.body.setAttribute("data-rede", ligado ? "sim" : "nao");
    $("festaNome").textContent = S.festa; $("festaNome").hidden = !S.festa;
    $("aviso").textContent = S.aviso; $("aviso").hidden = !S.aviso;
    lista($("filaEspera"), S.fila, 5, "Leia o QR code e escolha a primeira música.");
    lista($("filaLado"), S.fila, 4, "Ninguém na fila ainda.");
    var p = $("placar"); p.textContent = "";
    S.placar.slice(0, 5).forEach(function (x) {
      p.appendChild(el("li", {}, [el("b", { texto: x.nota }), el("span", { "class": "tit", texto: x.nome }), el("span", { "class": "quem", texto: x.titulo })]));
    });
    $("blocoPlacar").hidden = !S.placar.length;
    if (S.atual) {
      $("chamaNome").textContent = S.atual.nome; $("chamaTitulo").textContent = S.atual.titulo;
      $("tocaNome").textContent = S.atual.nome; $("tocaTitulo").textContent = S.atual.titulo;
    }
    if (S.resultado) {
      $("notaNome").textContent = S.resultado.nome;
      $("notaFrase").textContent = frase(S.resultado.nota);
      $("notaTipo").textContent = S.resultado.chute ? "Nota no chute: o microfone do celular estava desligado." : "Nota aproximada, medida pelo celular.";
    }
    $("bPausa").textContent = S.pausado ? "Tocar" : "Pausar";
    desenhaVoz();
  }
  function desenhaVoz() {
    $("medidor").hidden = !voz;
    if (voz) { $("vozNota").textContent = voz.nota; $("vozNivel").style.transform = "scaleX(" + voz.nivel + ")"; }
    $("semVoz").hidden = !!voz;
  }
  function frase(n) {
    return n >= 95 ? "Pode gravar o disco!" : n >= 85 ? "Arrasou, a galera pediu bis!" : n >= 70 ? "Mandou bem!" : n >= 50 ? "Valeu pela coragem!" : "O que importa é cantar alto!";
  }
  function voa(e, nome) {
    var d = el("div", { "class": "voa" }, [el("span", { texto: e }), el("small", { texto: nome })]);
    d.style.left = (4 + Math.random() * 60) + "%";
    $("ceu").appendChild(d); setTimeout(function () { d.remove(); }, 3200);
    if ($("ceu").children.length > 25) $("ceu").removeChild($("ceu").firstChild);
  }

  // O navegador só aceita tela cheia depois de um clique; por isso entra junto com a festa.
  function telaCheia() {
    var d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!f || document.fullscreenElement || document.webkitFullscreenElement) return;
    try { var r = f.call(d); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  function botoesCheia() {
    var d = document.documentElement, some = !!(document.fullscreenElement || document.webkitFullscreenElement) || !(d.requestFullscreen || d.webkitRequestFullscreen);
    [].forEach.call(document.querySelectorAll(".cheia"), function (b) { b.hidden = some; });
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (e) { document.addEventListener(e, botoesCheia); });
  [].forEach.call(document.querySelectorAll(".cheia"), function (b) { b.addEventListener("click", telaCheia); });
  botoesCheia();
  $("bNova").addEventListener("click", function () { telaCheia(); comeca(false); });
  $("bContinua").addEventListener("click", function () { telaCheia(); comeca(true); });
  $("bPausa").addEventListener("click", pausa);
  $("bPula").addEventListener("click", pula);
  FESTA.varal($("varal1"), 18); FESTA.varal($("varal2"), 18);
  FESTA.mascote($("mInicio"), "festa"); FESTA.mascote($("mEspera"), "parado"); FESTA.mascote($("mChama"), "cantando");
  var v = CG.pega("festa");
  if (v && Date.now() - v.quando < 12 * 3600e3 && ((v.fila || []).length || (v.placar || []).length)) $("bContinua").hidden = false;
  ($("bContinua").hidden ? $("bNova") : $("bContinua")).focus();
  if (location.protocol === "file:") $("soSite").hidden = false;
})();
