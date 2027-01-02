/* Tela da TV: dona da fila, do vídeo e do placar. Os celulares só mandam pedidos,
   e a TV confere cada um antes de aceitar. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, el = CG.el, limpa = CG.limpa;
  var S = null, rede = null, eu = null, player = null, ytPronto = false, relogio = null, vigia = null;
  var ligado = false, voz = null, gente = {}, fichas = {}, masc = new MascotController();
  var MAX_FILA = 80, MAX_GENTE = 60, MAX_FOTOS = 40, FOTOS_PESSOA = 10, CLIPE = 10;
  var pMural = new Passador($("qMural")), pClipe = new Passador($("qClipe")), muralT = null, naTela = null, rostos = {};

  /* ---- Guardar e recuperar a festa ---- */
  function salva() {
    var fila = S.fila.slice();
    // Música interrompida por queda ou recarga volta para o começo da fila.
    if (S.atual && (S.fase === "chamada" || S.fase === "tocando")) fila.unshift(S.atual);
    CG.guarda("festa2", { segredo: S.segredo, eu: eu && eu.salvar, festa: S.festa, fila: fila, placar: S.placar, dono: S.dono, fotos: S.fotos, fotosOn: S.fotosOn, baixar: S.baixar, total: S.total, marco: S.marco, vistos: rede ? rede.vistos : S.vistos, quando: Date.now() });
  }
  function festaSalva() {
    var v = CG.pega("festa2");
    return v && v.segredo && v.eu && Date.now() - v.quando < 12 * 3600e3 && ((v.fila || []).length || (v.placar || []).length || v.dono) ? v : null;
  }
  function comeca(continuar) {
    var v = continuar ? festaSalva() : null;
    FESTA.acorda();
    if (!CG.seguro) { $("soSite").hidden = false; return; }
    S = { segredo: v ? v.segredo : CG.sorteia(20), festa: v ? v.festa || "" : "", fila: v ? v.fila || [] : [], placar: v ? v.placar || [] : [], dono: v ? v.dono || null : null,
      vistos: v ? v.vistos || {} : {}, fase: "espera", atual: null, pausado: false, aviso: "", resultado: null,
      fotos: v ? v.fotos || [] : [], fotosOn: v ? v.fotosOn !== false : true, baixar: v ? v.baixar !== false : true, total: v ? v.total || 0 : 0, marco: v ? v.marco || 0 : 0 };
    if (!v) FOTOS.limpa();
    else FOTOS.carrega().then(function () { S.fotos = S.fotos.filter(function (f) { return FOTOS.url("f:" + f.id); });
      FOTOS.chaves().forEach(function (k) { if (k.slice(0, 2) === "r:") rostos[k.slice(2)] = "salvo"; }); muda(); });
    $("inicio").hidden = true; $("palco").classList.remove("fora");
    if (!player) carregaYT();
    CG.identidade(v && v.eu).then(function (i) {
      eu = i;
      rede = CG.canal({ segredo: S.segredo, eu: eu, ouvir: "pedido", falar: "estado", todos: true, vistos: S.vistos, receber: recebe,
        mudou: function (l) { ligado = l; if (l) publica(); desenha(); } });
      desenhaQR(); salva(); desenha();
    });
    setInterval(publicaJa, 8000);
    if (navigator.wakeLock) {
      var acesa = function () { if (!document.hidden) navigator.wakeLock.request("screen").catch(function () {}); };
      acesa(); document.addEventListener("visibilitychange", acesa);
    }
    desenha(); proxima(); medeTV();
  }
  // Carrega antes do clique de começar: assim o clique já libera o som do vídeo.
  function carregaYT() {
    var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
    window.onYouTubeIframeAPIReady = criaPlayer;
    s.onerror = function () { if (S) aviso("Sem acesso ao YouTube. Confira a internet da TV."); };
    document.head.appendChild(s);
  }
  function criaPlayer() {
    if (player) return;
    player = new YT.Player("video", {
      width: "100%", height: "100%",
      playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, origin: location.origin },
      events: {
        onReady: function () { ytPronto = true; proxima(); },
        onStateChange: function (e) {
          if (!S || S.fase !== "tocando") return;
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
    if (!S || S.fase !== "espera") return;
    if (S.fotosOn && S.total - S.marco >= CLIPE && S.fotos.length >= CLIPE / 2) return clipe();
    if (!ytPronto || !S.fila.length) return;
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
    S.fase = "tocando"; masc.intensidade(0); muda();
    player.loadVideoById(S.atual.vid);
    clearTimeout(vigia);
    vigia = setTimeout(function () {
      if (S.fase !== "tocando" || S.pausado || player.getPlayerState() === 1) return;
      S.pausado = true; publica(); aviso("O vídeo não começou sozinho. Aperte Tocar aqui na TV."); $("bPausa").focus();
    }, 8000);
  }
  function falhou(txt) {
    if (!S || S.fase !== "tocando") return;
    clearTimeout(vigia); S.fase = "espera"; S.atual = null; aviso(txt); muda(); setTimeout(proxima, 4000);
  }
  function termina() {
    clearTimeout(vigia);
    var a = S.atual, r = { nome: a.nome, titulo: a.titulo, pid: a.pid, nota: 0, chute: !voz, semVoz: !!voz && !voz.ouviu };
    if (!r.semVoz) {
      r.nota = voz ? voz.fim : 60 + Math.floor(Math.random() * 36);
      var medidas = S.placar.filter(function (x) { return !x.chute; });
      r.recorde = !r.chute && medidas.length > 0 && medidas.every(function (x) { return x.nota < r.nota; });
      var linha = { nome: a.nome, titulo: a.titulo, pid: a.pid, nota: r.nota, chute: r.chute };
      S.placar.push(linha);
      S.placar.sort(function (x, y) { return y.nota - x.nota; });
      r.lugar = S.placar.indexOf(linha) + 1; r.total = S.placar.length;
      S.placar = S.placar.slice(0, 40);
    }
    S.fase = "nota"; S.resultado = r;
    muda();
    $("nota").className = r.semVoz ? "semvoz" : "suspense";
    if (r.semVoz) { masc.estado("esperando"); FESTA.som.valeu(); }
    else {
      $("notaNum").textContent = "0"; masc.estado("surpreso"); FESTA.som.rufo(2.4);
      var t0 = Date.now(), n = r.nota, sobe = setInterval(function () {
        var p = Math.min(1, (Date.now() - t0) / 2400);
        $("notaNum").textContent = Math.round(n * (1 - Math.pow(1 - p, 3)));
        if (S.fase !== "nota") return clearInterval(sobe);
        if (p < 1) return;
        clearInterval(sobe); $("nota").className = r.recorde ? "recorde" : "";
        if (n >= 70 || r.recorde) { masc.estado(n >= 97 ? "notadez" : n >= 90 || r.recorde ? "trofeu" : masc.tem("aprovando") && n < 80 ? "aprovando" : "comemorando"); FESTA.som.vitoria(); FESTA.confete(r.recorde ? 7500 : 6000); }
        else if (n >= 45) { masc.estado("aprovando"); FESTA.som.valeu(); }
        else { masc.estado("triste"); FESTA.som.ops(); }
      }, 50);
    }
    relogio = setTimeout(function () { S.fase = "espera"; S.atual = null; S.resultado = null; muda(); proxima(); }, r.semVoz ? 6000 : 11000);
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

  /* ---- Mural da Festa ---- */
  function bola(nome, pid) {
    var u = FOTOS.url("r:" + pid);
    return u ? el("img", { "class": "bola", alt: "", src: u }) : CG.bola(nome, pid);
  }
  function mostrando(id) { naTela = id; publica(); }
  function chegouFoto(m, pid, nome) {
    var rosto = m.tipo === "rosto";
    if (!S.fotosOn) return;
    if (!rosto && (S.fotos.length >= MAX_FOTOS || S.fotos.filter(function (f) { return f.pid === pid; }).length >= FOTOS_PESSOA || S.fotos.some(function (f) { return f.id === m.id; }))) return publica();
    FOTOS.pedaco(pid, m).then(function (blob) {
      if (!blob || !S.fotosOn) return;
      FOTOS.guarda((rosto ? "r:" + pid : "f:" + m.id), blob);
      if (rosto) rostos[pid] = m.id;
      else { S.fotos.push({ id: m.id, n: ++S.total, nome: nome, pid: pid }); if (S.fase === "espera") FESTA.som.bipe(true); }
      muda(); setTimeout(proxima, 1500);
    });
  }
  function tiraFoto(id) {
    S.fotos = S.fotos.filter(function (f) { return f.id !== id; }); FOTOS.apaga("f:" + id);
    [pMural, pClipe].forEach(function (p) { p.f.forEach(function (f) { if (naTela === id) f.classList.remove("entra"); }); });
    if (naTela === id) naTela = null;
    muda();
  }
  // Fila vazia: depois de alguns segundos, as fotos ocupam a tela de espera. O QR code continua lá.
  function cuidaMural() {
    var quer = S.fase === "espera" && !S.fila.length && S.fotosOn && S.fotos.length > 0;
    if (!quer) { clearTimeout(muralT); muralT = null; if (!$("mural").hidden) { pMural.para(); $("mural").hidden = true; naTela = null; } }
    else if (!muralT) muralT = setTimeout(function () {
      $("mural").hidden = false; desenha();
      pMural.toca(function (k) { return S.fotos.length ? S.fotos[S.fotos.length - 1 - k % S.fotos.length] : null; }, 6000, mostrando, desenha);
    }, 8000);
    $("espera").classList.toggle("com-mural", !$("mural").hidden);
  }
  // A cada 10 fotos novas, um clipe entre duas músicas.
  function clipe() {
    S.marco = S.total; S.fase = "clipe"; $("podio").hidden = true; $("bPulaClipe").hidden = false;
    tituloClipe("Olha a galera aí!"); masc.estado("comemorando");
    var fs = S.fotos.slice(-CLIPE); FESTA.musica(true); muda();
    pClipe.toca(function (k) { return fs[k] && S.fotos.indexOf(fs[k]) < 0 ? { id: "-" } : fs[k]; }, 3000, mostrando, fechaClipe);
  }
  // Diminui a letra quando o nome da festa tem palavra comprida.
  function tituloClipe(t) {
    var maior = Math.max.apply(null, t.split(" ").map(function (p) { return p.length; }));
    $("clipeNome").textContent = t; $("clipeNome").style.fontSize = Math.min(3.6, 23 / (maior * 0.8)).toFixed(2) + "vw";
  }
  function fechaClipe() {
    if (S.fase !== "clipe") return;
    pClipe.para(); FESTA.musica(false); naTela = null; S.fase = "espera"; muda(); proxima();
  }
  // Fim da festa: todas as fotos e depois o pódio.
  function encerra() {
    if (S.fase === "tocando") player.stopVideo();
    clearInterval(relogio); clearTimeout(relogio); clearTimeout(vigia);
    S.atual = null; S.resultado = null; S.fase = "fim"; masc.estado("apresentando");
    $("podio").hidden = true; tituloClipe(S.festa || "Que festa!"); FESTA.musica(true); muda();
    var fs = S.fotosOn ? S.fotos.slice() : []; $("bPulaClipe").hidden = !fs.length;
    pClipe.toca(function (k) { return fs[k] && S.fotos.indexOf(fs[k]) < 0 ? { id: "-" } : fs[k]; }, fs.length > 20 ? 2400 : 3200, mostrando, podio);
  }
  function podio() {
    if (S.fase !== "fim") return;
    pClipe.para(); naTela = null; $("bPulaClipe").hidden = true;
    var vistos = {}, tres = S.placar.filter(function (x) { return vistos[x.pid] ? false : (vistos[x.pid] = true); }).slice(0, 3), l = $("podioLista");
    l.textContent = "";
    tres.forEach(function (x, i) { l.appendChild(el("li", { "class": "p" + (i + 1) }, [bola(x.nome, x.pid), el("strong", { texto: x.nome }), el("b", { texto: x.nota }), el("span", { texto: (i + 1) + "º" })])); });
    $("clipeNome").textContent = ""; $("podioNome").textContent = tres.length ? "Os melhores da noite" : "Valeu, galera!";
    $("podioConta").textContent = [S.placar.length && S.placar.length + (S.placar.length > 1 ? " músicas cantadas" : " música cantada"), S.fotos.length && S.fotos.length + (S.fotos.length > 1 ? " fotos" : " foto")].filter(Boolean).join(" e ");
    $("podio").hidden = false; $("bDeNovo").hidden = $("bBaixaTV").hidden = !S.fotos.length; $("podioBaixa").hidden = !S.baixar || !S.fotos.length;
    masc.estado("trofeu"); FESTA.musica(false); FESTA.som.vitoria(); FESTA.confete(9000); publica(); $("bVolta").focus();
  }
  /* Fotos para os celulares no fim da festa: uma fila só, servida a todos ao mesmo tempo. */
  var saindo = [], ocupado = false;
  function pediram(ids) {
    if (S.fase !== "fim" || !S.baixar || !Array.isArray(ids)) return;
    ids.slice(0, MAX_FOTOS).forEach(function (id) { if (saindo.indexOf(id) < 0 && S.fotos.some(function (f) { return f.id === id; })) saindo.push(id); });
    if (!ocupado) entrega();
  }
  function entrega() {
    var id = saindo[0], f = S.fotos.filter(function (x) { return x.id === id; })[0];
    if (!id || S.fase !== "fim" || !S.baixar) { saindo = []; ocupado = false; return; }
    ocupado = true;
    FOTOS.blob("f:" + id).then(function (b) { return b && f ? FOTOS.parte(b) : []; }).catch(function () { return []; }).then(function (ps) {
      var i = 0;
      (function passo() {
        if (i >= ps.length) { saindo.shift(); return setTimeout(entrega, 120); }
        rede.enviar({ t: "ft", id: id, i: i, q: ps.length, d: ps[i++] }); setTimeout(passo, 220);
      })();
    });
  }
  function baixaZip(fotos, festa) {
    return Promise.all(fotos.map(function (f) { return FOTOS.blob("f:" + f.id).then(function (b) { return b && { nome: FOTOS.nome(f), blob: b }; }); })).then(function (as) {
      as = as.filter(Boolean); if (!as.length) return 0;
      return FOTOS.zip(as).then(function (z) { FOTOS.baixa(z, "fotos-" + (limpa(festa, 32).normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").toLowerCase() || "da-festa") + ".zip"); return as.length; });
    });
  }
  function volta() { if (S.fase !== "fim") return; pClipe.para(); FESTA.musica(false); naTela = null; S.fase = "espera"; muda(); proxima(); }

  function muda() { salva(); publica(); desenha(); }
  function aviso(t) { S.aviso = t; desenha(); clearTimeout(aviso.t); aviso.t = setTimeout(function () { S.aviso = ""; desenha(); }, 6000); }

  /* ---- Pedidos dos celulares ----
     Aqui a assinatura já foi conferida: pid é mesmo o aparelho que enviou. */
  function temFicha(pid) { // limite de pedidos por aparelho
    var f = fichas[pid] || (fichas[pid] = { q: 15, t: Date.now() }), a = Date.now();
    f.q = Math.min(15, f.q + (a - f.t) / 200); f.t = a;
    if (f.q < 1) return false;
    f.q--; return true;
  }
  function recebe(m, pid) {
    var nome = limpa(m.nome, 20);
    if (!nome || typeof m.t !== "string") return;
    if (!gente[pid] && Object.keys(gente).length >= MAX_GENTE) return;
    gente[pid] = nome;
    if (!temFicha(pid)) return;
    var manda = pid === S.dono, canta = !!S.atual && S.atual.pid === pid;
    switch (m.t) {
      case "oi":
        if (!S.dono) { S.dono = pid; salva(); }
        publica(); break;
      case "festa":
        if (manda) { S.festa = limpa(m.festa, 32); muda(); } break;
      case "add":
        var meus = S.fila.filter(function (x) { return x.pid === pid; }).length;
        var repetida = S.fila.concat(S.atual || []).some(function (x) { return x.vid === m.vid; });
        if (typeof m.vid !== "string" || !/^[\w-]{11}$/.test(m.vid) || repetida || S.fila.length >= MAX_FILA || meus >= CONFIG.maxPorPessoa) { publica(); return; }
        S.fila.push({ id: CG.sorteia(8), vid: m.vid, titulo: limpa(m.titulo, 120) || "Música do YouTube", nome: nome, pid: pid });
        muda(); proxima(); break;
      case "tira":
        S.fila = S.fila.filter(function (x) { return !(x.id === m.item && (manda || x.pid === pid)); }); muda(); break;
      case "pula": if ((manda || canta) && S.atual && m.item === S.atual.id) pula(); break;
      case "pausa": if (manda || canta) pausa(); break;
      case "foto": chegouFoto(m, pid, nome); break;
      case "tirafoto":
        if (S.fotos.some(function (f) { return f.id === m.item && (manda || f.pid === pid); })) tiraFoto(m.item); break;
      case "tirarosto": FOTOS.apaga("r:" + pid); delete rostos[pid]; muda(); break;
      case "fotos": if (manda) { S.fotosOn = m.sim === true; if (!S.fotosOn && S.fase === "clipe") fechaClipe(); muda(); } break;
      case "pulaclipe": if (manda) { if (S.fase === "clipe") fechaClipe(); else if (S.fase === "fim") podio(); } break;
      case "querofotos": pediram(m.ids); break;
      case "baixar": if (manda) { S.baixar = m.sim === true; $("podioBaixa").hidden = !S.baixar || !S.fotos.length; muda(); } break;
      case "fim": if (manda && S.fase !== "fim") encerra(); break;
      case "volta": if (manda) volta(); break;
      case "emoji":
        if (CG.EMOJIS.indexOf(m.e) < 0) return;
        voa(m.e, nome); if (m.e !== "🙉" && S.fase === "tocando") masc.reagir(m.e === "❤️" ? "coracao" : m.e === "😂" ? "rindo" : "pulo");
        if (m.e === "🙉" && S.fase === "tocando") masc.reagir("surpreso"); break;
      case "voz":
        if (!canta || S.fase !== "tocando" || m.item !== S.atual.id) return;
        voz = { nota: inteiro(m.nota), fim: inteiro(m.fim), ouviu: m.ouviu === true, nivel: Math.max(0, Math.min(1, +m.nivel || 0)) };
        masc.intensidade(voz.nivel); desenhaVoz(); break;
    }
  }
  function inteiro(x) { return Math.max(0, Math.min(100, Math.round(+x) || 0)); }
  function publica() { clearTimeout(publica.t); publica.t = setTimeout(publicaJa, 60); }
  function publicaJa() {
    if (!rede || !ligado) return;
    rede.enviar({ festa: S.festa, fila: S.fila, atual: S.atual, fase: S.fase, pausado: S.pausado, placar: S.placar.slice(0, 20), resultado: S.resultado, dono: S.dono, max: CONFIG.maxPorPessoa,
      fotos: S.fotos, fotosOn: S.fotosOn, baixar: S.baixar, naTela: naTela, rostos: rostos, faltam: Math.max(1, CLIPE - (S.total - S.marco)), maxFotos: MAX_FOTOS, minhasMax: FOTOS_PESSOA });
  }

  /* ---- Tela ---- */
  function endereco() {
    return location.href.split(/[?#]/)[0].replace(/[^\/]*$/, "") + "celular.html#" + S.segredo + "." + eu.pid;
  }
  function desenhaQR() {
    var q = qrcode(0, "M"); q.addData(endereco()); q.make();
    var svg = q.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
    ["qrGrande", "qrPequeno"].forEach(function (i) { $(i).innerHTML = svg; });
  }
  function lista(alvo, itens, max, vazio) {
    alvo.textContent = "";
    itens.slice(0, max).forEach(function (x, i) {
      alvo.appendChild(el("li", {}, [el("b", { texto: String(i + 1) }), bola(x.nome, x.pid), el("span", { "class": "tit", texto: x.titulo }), el("span", { "class": "quem", texto: x.nome })]));
    });
    if (!itens.length) alvo.appendChild(el("li", { "class": "vazio", texto: vazio }));
    else if (itens.length > max) alvo.appendChild(el("li", { "class": "vazio", texto: "e mais " + (itens.length - max) }));
  }
  var LUGAR = { espera: "mEspera", chamada: "mChama", tocando: "mShow", nota: "mNota", clipe: "mClipe", fim: "mClipe" }, POSE = { espera: "esperando", chamada: "apontando", tocando: "cantando" };
  function desenha() {
    document.body.setAttribute("data-fase", S.fase);
    sono(); cuidaMural();
    document.body.setAttribute("data-rede", ligado ? "sim" : "nao");
    masc.mover($(LUGAR[S.fase])); if (POSE[S.fase] && !masc.reagindo) masc.estado(S.fase === "espera" && S.dono ? (sono() ? "dormindo" : "dj") : POSE[S.fase]);
    $("festaNome").textContent = S.festa; $("festaNome").hidden = !S.festa;
    $("aviso").textContent = S.aviso; $("aviso").hidden = !S.aviso;
    lista($("filaEspera"), S.fila, 5, S.dono ? "A fila está vazia. Quem é o próximo?" : "Leia o QR code e escolha a primeira música.");
    lista($("filaLado"), S.fila, 2, "Ninguém na fila ainda.");
    var p = $("placar"); p.textContent = "";
    S.placar.slice(0, 3).forEach(function (x) {
      p.appendChild(el("li", {}, [el("b", { texto: x.nota }), bola(x.nome, x.pid), el("span", { "class": "tit", texto: x.nome }), el("span", { "class": "quem", texto: x.titulo })]));
    });
    $("blocoPlacar").hidden = !S.placar.length;
    var falta = CLIPE - (S.total - S.marco);
    $("convFoto").hidden = !S.fotosOn || !S.dono || S.fotos.length >= MAX_FOTOS;
    $("convFoto").textContent = S.total ? "Mais " + falta + (falta > 1 ? " fotos" : " foto") + " e sai o clipe da galera!" : "Mande fotos pelo celular: com 10, sai o clipe da galera!";
    if (S.atual) {
      var rosto = FOTOS.url("r:" + S.atual.pid);
      $("chamaRosto").hidden = !rosto; if (rosto && $("chamaRosto").getAttribute("src") !== rosto) $("chamaRosto").src = rosto;
      $("chamaNome").textContent = S.atual.nome; $("chamaTitulo").textContent = S.atual.titulo;
      $("tocaNome").textContent = S.atual.nome; $("tocaTitulo").textContent = S.atual.titulo;
    }
    var r = S.resultado, prox = S.fila[0];
    if (r) {
      $("notaNome").textContent = r.nome;
      $("notaFrase").textContent = r.semVoz ? "Cadê a voz?" : r.recorde ? "Recorde da noite!" : frase(r.nota);
      $("notaTipo").textContent = r.semVoz ? "O microfone do celular não ouviu quase nada, então esta ficou sem nota." :
        r.chute ? "Nota no chute: o microfone do celular estava desligado." : r.total > 1 ? r.lugar + "º lugar da noite" : "Abriu o placar da noite!";
      $("notaProx").textContent = prox ? "A seguir: " + prox.nome + " canta " + prox.titulo : "";
      $("notaProx").hidden = !prox;
    }
    $("bPausa").textContent = S.pausado ? "Tocar" : "Pausar";
    desenhaVoz();
  }
  // Fila vazia há mais de um minuto: o mascote cochila até alguém escolher música.
  var parada = 0;
  function sono() {
    if (S.fila.length || S.fase !== "espera") { parada = 0; return false; }
    if (!parada) { parada = Date.now(); clearTimeout(sono.t); sono.t = setTimeout(function () { if (parada) desenha(); }, 65000); }
    return Date.now() - parada > 60000;
  }
  function desenhaVoz() {
    $("medidor").hidden = !voz; $("semVoz").hidden = !!voz;
    if (voz) { $("vozNota").textContent = voz.ouviu ? voz.nota : "…"; $("vozNivel").style.transform = "scaleX(" + voz.nivel + ")"; }
  }
  function frase(n) {
    return n >= 97 ? "Nota dez!" : n >= 90 ? "Pode gravar o disco!" : n >= 80 ? "A galera pediu bis!" : n >= 70 ? "Mandou bem!" : n >= 60 ? "Diversão garantida!" : n >= 50 ? "Cantou do seu jeito!" : "Valeu pela coragem!";
  }
  function voa(e, nome) {
    var d = el("div", { "class": "voa" }, [el("span", { texto: e }), el("small", { texto: nome })]);
    d.style.left = (4 + Math.random() * 60) + "%";
    $("ceu").appendChild(d); setTimeout(function () { d.remove(); }, 3200);
    if ($("ceu").children.length > 14) $("ceu").removeChild($("ceu").firstChild);
  }

  /* ---- Modo leve, para TV e stick mais fracos ---- */
  var gosto = CG.pega("leve");
  function leve(sim) {
    document.body.classList.toggle("leve", sim);
    $("bLeve").setAttribute("aria-pressed", sim ? "true" : "false");
    $("bLeve").textContent = "Modo leve: " + (sim ? "ligado" : "desligado");
  }
  $("bLeve").addEventListener("click", function () { gosto = !document.body.classList.contains("leve"); CG.guarda("leve", gosto); leve(gosto); });
  leve(gosto === null ? /AFT|Silk|CrKey|Web0S|Tizen|SMART-TV|SmartTV|BRAVIA|GoogleTV|Android TV/i.test(navigator.userAgent) : gosto);
  function medeTV() { // se a tela ficar aos trancos, liga o modo leve sozinho
    if (gosto !== null || document.body.classList.contains("leve") || !window.requestAnimationFrame) return;
    setTimeout(function () {
      var n = 0, t0 = performance.now();
      (function conta() {
        if (document.hidden) return;
        n++; var d = performance.now() - t0;
        if (d < 3000) return requestAnimationFrame(conta);
        if (n / d * 1000 < 22) { leve(true); aviso("Modo leve ligado para a TV não travar."); }
      })();
    }, 2500);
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
  // Fotos da última festa continuam aqui até serem apagadas: dá para baixar, e começar outra festa pede confirmação.
  var velha = CG.pega("festa2"), sobrou = 0;
  if (velha && (velha.fotos || []).length) FOTOS.carrega().then(function () {
    var fs = velha.fotos.filter(function (f) { return FOTOS.url("f:" + f.id); });
    sobrou = fs.length; if (!sobrou) return;
    $("guardadasTxt").textContent = (sobrou > 1 ? sobrou + " fotos guardadas" : "1 foto guardada") + " da festa" + (velha.festa ? " “" + velha.festa + "”" : " anterior");
    $("guardadas").hidden = false;
    $("bGuardadas").addEventListener("click", function () { baixaZip(fs, velha.festa || "").then(function () { $("bGuardadas").textContent = "Baixadas! Baixar de novo"; }); });
  });
  $("bVideoVelha").addEventListener("click", function () { VIDEO.abre({ festa: velha.festa, quando: velha.quando, placar: velha.placar, fotos: velha.fotos }); });
  $("bVideo").addEventListener("click", function () { VIDEO.abre({ festa: S.festa, quando: Date.now(), placar: S.placar, fotos: S.fotos }); });
  $("bNova").addEventListener("click", function () {
    if (sobrou && !this.getAttribute("data-certeza")) {
      this.setAttribute("data-certeza", "1"); this.textContent = "Apagar as " + sobrou + " fotos e começar"; return;
    }
    telaCheia(); comeca(false);
  });
  $("bBaixaTV").addEventListener("click", function () { baixaZip(S.fotos, S.festa).then(function (n) { if (n) aviso("Fotos salvas nos downloads deste aparelho."); }); });
  $("bContinua").addEventListener("click", function () { telaCheia(); comeca(true); });
  $("bPausa").addEventListener("click", pausa);
  $("bPula").addEventListener("click", pula);
  $("bPulaClipe").addEventListener("click", function () { if (S.fase === "clipe") fechaClipe(); else podio(); });
  $("bDeNovo").addEventListener("click", encerra);
  $("bVolta").addEventListener("click", volta);
  $("bApaga").addEventListener("click", function () {
    if (this.getAttribute("data-certeza")) { FOTOS.limpa().then(function () { CG.guarda("festa2", null); location.reload(); }); return; }
    this.setAttribute("data-certeza", "1"); this.textContent = "Apagar tudo mesmo?";
  });
  FESTA.varal($("varal1"), 18); FESTA.varal($("varal2"), 18);
  masc.mover($("mInicio")).estado("apresentando");
  if (festaSalva()) $("bContinua").hidden = false;
  ($("bContinua").hidden ? $("bNova") : $("bContinua")).focus();
  carregaYT();
  if (location.protocol === "file:" || !CG.seguro) $("soSite").hidden = false;
})();
