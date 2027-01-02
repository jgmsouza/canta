/* Controle no celular: escolhe música, reage e escuta a voz para dar a nota. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, el = CG.el;
  var IDEIAS = ["Evidências", "Boate Azul", "Garçom", "Pense em Mim", "Tempo Perdido", "Anna Júlia", "Deixa a Vida Me Levar", "Fio de Cabelo", "Whisky a Go-Go", "Sozinho"];
  var partes = location.hash.slice(1).split("."), segredo = partes[0], tvPid = partes[1] || "";
  var eu = null, pid = "", nome = CG.pega("nome") || "";
  var E = null, rede = null, visto = 0, ultimaBusca = "", batizou = CG.pega("batizou") === segredo, editaFesta = false, pedido = null, vezDe = "";
  var masc = new MascotController(["esperando", "cantando"]);

  function manda(t, extra, leve) {
    var m = { t: t, nome: nome };
    Object.keys(extra || {}).forEach(function (k) { m[k] = extra[k]; });
    if (rede) rede.enviar(m, leve);
  }
  function aviso(t) { $("aviso").textContent = t; $("aviso").hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(function () { $("aviso").hidden = true; }, 3800); }
  function entra() {
    $("entrada").hidden = true; $("app").hidden = false; $("meuNome").textContent = nome;
    masc.mover($("mVez")).estado("cantando");
    CG.identidade(CG.pega("eu")).then(function (i) {
      eu = i; pid = i.pid; CG.guarda("eu", i.salvar);
      $("minhaBola").appendChild(CG.bola(nome, pid));
      rede = CG.canal({ segredo: segredo, eu: eu, ouvir: "estado", falar: "pedido", so: tvPid, receber: recebe,
        mudou: function (l) { if (l) manda("oi"); else { visto = 0; desenha(); } } });
    });
    setInterval(function () { if (visto && Date.now() - visto > 20000) { visto = 0; desenha(); } }, 4000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { manda("oi"); if (mic) tela(); } });
    desenha();
  }
  function recebe(m) {
    if (m.t === "ft") return veioFoto(m);
    if (!Array.isArray(m.fila) || !Array.isArray(m.placar)) return;
    E = m; visto = Date.now();
    if (pedido) { // só confirma quando a música aparece mesmo na fila da TV
      var i = E.fila.findIndex(function (x) { return x.vid === pedido.vid && x.pid === pid; });
      if (i >= 0 || (E.atual && E.atual.vid === pedido.vid && E.atual.pid === pid)) {
        clearTimeout(pedido.t); lembra(pedido.vid, pedido.titulo); pedido = null;
        aviso(i < 0 ? "É agora! Prepara a voz!" : i === 0 ? "Entrou na fila! Você é o próximo." : "Entrou na fila! Você é o " + (i + 1) + "º.");
        troca("fila");
      }
    }
    desenha();
  }

  /* ---- Escolher música ---- */
  function poeNaFila(vid, titulo) {
    if (!E || !visto) return aviso("Sem ligação com a TV. Espere um instante.");
    if (pedido) return;
    var igual = E.fila.concat(E.atual || []).filter(function (x) { return x.vid === vid; })[0];
    if (igual) return aviso(igual.pid === pid ? "Essa você já escolheu." : "Essa já está na fila, escolhida por " + igual.nome + ".");
    if (E.fila.filter(function (x) { return x.pid === pid; }).length >= E.max) return aviso("Você já tem " + E.max + " na fila. Cante uma antes!");
    manda("add", { vid: vid, titulo: titulo }); aviso("Mandando para a TV…");
    pedido = { vid: vid, titulo: titulo, t: setTimeout(function () { pedido = null; aviso("A TV não confirmou. Tente de novo."); }, 7000) };
  }
  function lembra(vid, titulo) {
    var h = (CG.pega("minhas") || []).filter(function (x) { return x.vid !== vid; });
    h.unshift({ vid: vid, t: titulo || "Música do YouTube" }); CG.guarda("minhas", h.slice(0, 8)); minhas();
  }
  function minhas() {
    var h = CG.pega("minhas") || [], c = $("minhas"); c.textContent = "";
    $("blocoMinhas").hidden = !h.length;
    h.forEach(function (x) { c.appendChild(el("button", { type: "button", texto: x.t, clique: function () { poeNaFila(x.vid, x.t); } })); });
  }
  function busca(q) {
    q = CG.limpa(q, 80); if (!q) return;
    ultimaBusca = q; $("q").value = q;
    var vid = CG.idDoVideo(q);
    if (vid && /[\/.]/.test(q)) return porLink(q);
    var r = $("resultados"); r.textContent = "";
    if (!CONFIG.chaveYoutube) return semChave(q);
    $("fLink").hidden = true;
    var pronto = CG.pega("b_" + q.toLowerCase());
    if (pronto) return mostra(pronto);
    r.appendChild(el("p", { "class": "dica", texto: "Buscando…" }));
    var u = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&regionCode=BR&q=" +
      encodeURIComponent(q + " karaokê") + "&key=" + encodeURIComponent(CONFIG.chaveYoutube);
    fetch(u).then(function (x) { if (!x.ok) throw x.status; return x.json(); }).then(function (d) {
      if (q !== ultimaBusca) return;
      var achados = (d.items || []).map(function (i) {
        return { vid: i.id.videoId, t: new DOMParser().parseFromString(i.snippet.title, "text/html").documentElement.textContent, canal: i.snippet.channelTitle };
      });
      if (achados.length) CG.guarda("b_" + q.toLowerCase(), achados); // repetir a busca não gasta o limite do dia
      mostra(achados);
    }).catch(function () { r.textContent = ""; semChave(q, "A busca não respondeu ou passou do limite de hoje."); });
  }
  function mostra(achados) {
    var r = $("resultados"); r.textContent = "";
    achados.forEach(function (x) {
      r.appendChild(el("button", { "class": "achado", type: "button", clique: function () { poeNaFila(x.vid, x.t); } }, [
        el("img", { src: "https://i.ytimg.com/vi/" + x.vid + "/mqdefault.jpg", alt: "", width: "112", height: "63", loading: "lazy" }),
        el("span", {}, [el("b", { texto: x.t }), el("small", { texto: x.canal })])
      ]));
    });
    if (!achados.length) r.appendChild(el("p", { "class": "dica", texto: "Nada encontrado. Tente o nome do cantor." }));
  }
  function semChave(q, motivo) {
    var r = $("resultados");
    $("fLink").hidden = false;
    if (motivo) r.appendChild(el("p", { "class": "dica", texto: motivo }));
    r.appendChild(el("a", { "class": "botao", target: "_blank", rel: "noopener", href: "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " karaokê"), texto: "Ver “" + q + "” no YouTube" }));
    r.appendChild(el("p", { "class": "dica", texto: "No vídeo, toque em Compartilhar e Copiar link. Volte aqui e cole no campo abaixo." }));
    $("link").focus({ preventScroll: true });
  }
  function porLink(t) {
    var vid = CG.idDoVideo(t);
    if (!vid) return aviso("Esse link não é de um vídeo do YouTube.");
    var reserva = CG.idDoVideo(ultimaBusca) ? "" : ultimaBusca, feito = false;
    function vai(titulo) { if (feito) return; feito = true; $("link").value = ""; if ($("q").value === t) $("q").value = ""; poeNaFila(vid, titulo || reserva); }
    setTimeout(vai, 2500);
    fetch("https://noembed.com/embed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid))
      .then(function (x) { return x.json(); }).then(function (d) { vai(d.title); }).catch(function () { vai(); });
  }

  /* ---- Microfone: só escuta para dar nota. O áudio não sai do celular. ---- */
  var mic = null, teste = null, liberado = false, abrindo = false, cal = CG.pega("mic");
  function abreMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("sem"));
    var AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    ctx.resume();
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (fluxo) {
      var an = ctx.createAnalyser(), grave = ctx.createBiquadFilter(), agudo = ctx.createBiquadFilter();
      an.fftSize = 2048;
      grave.type = "highpass"; grave.frequency.value = 85; // tira ronco de caixa e ventilador
      agudo.type = "lowpass"; agudo.frequency.value = 2200; // tira chiado; a voz continua inteira para a medição
      ctx.createMediaStreamSource(fluxo).connect(grave); grave.connect(agudo); agudo.connect(an);
      return Promise.resolve(ctx.resume()).catch(function () {}).then(function () {
        liberado = true;
        var buf = new Float32Array(2048), antes = performance.now();
        return {
          ler: function () { var a = performance.now(), dt = (a - antes) / 1000; antes = a; an.getFloatTimeDomainData(buf); return { t: NOTA.tom(buf, ctx.sampleRate), dt: dt }; },
          vivo: function () { return ctx.state === "running"; },
          fecha: function () { fluxo.getTracks().forEach(function (t) { t.stop(); }); ctx.close(); }
        };
      });
    }).catch(function (e) { ctx.close(); throw e; });
  }
  function reclamaMic(e) {
    aviso(e && e.message === "sem" ? "Este navegador não libera o microfone." : e && e.name === "NotFoundError" ? "Não achei um microfone neste aparelho." : "Microfone bloqueado. Libere nas permissões do navegador.");
  }
  function nivelDe(t) { return Math.max(0, Math.min(1, (NOTA.db(t.volume) + 55) / 45)); }

  function ligaMic(sozinho) {
    if (mic || abrindo || !E || !E.atual) return;
    var item = E.atual.id; abrindo = true;
    fechaTeste();
    abreMic().then(function (m) {
      abrindo = false;
      if (!E.atual || E.atual.id !== item || E.fase === "nota") return m.fecha();
      if (!m.vivo()) { m.fecha(); if (!sozinho) aviso("O microfone não respondeu. Toque de novo."); return; }
      var juiz = new NOTA.Juiz(cal || {}), n = 0;
      mic = { item: item, m: m, juiz: juiz };
      mic.t = setInterval(function () {
        var x = m.ler();
        $("nivel").style.transform = "scaleX(" + nivelDe(x.t) + ")";
        if (E.pausado || E.fase !== "tocando") return;
        juiz.ouvir(x.t, x.dt); var p = juiz.parcial(x.dt);
        document.body.classList.toggle("ouvindo", juiz.ativa);
        if (++n % 10) return;
        $("minhaNota").textContent = juiz.ouviu() ? p : "…";
        var nivel = juiz.ativa ? nivelDe(x.t) : 0;
        masc.intensidade(nivel);
        manda("voz", { item: item, nota: p, fim: juiz.nota(), ouviu: juiz.ouviu(), nivel: Math.round(nivel * 100) / 100 }, true);
      }, 60);
      tela(); desenha();
    }).catch(function (e) { abrindo = false; if (!sozinho) reclamaMic(e); });
  }
  function desligaMic() {
    if (!mic) return;
    clearInterval(mic.t); mic.m.fecha(); mic = null; document.body.classList.remove("ouvindo");
    if (tela.trava) { tela.trava.release(); tela.trava = null; }
  }
  function tela() { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { tela.trava = w; }).catch(function () {}); }

  /* Teste do microfone: um instante de silêncio, um pouco de voz e pronto. */
  function abreTeste() {
    if (teste || mic) return;
    $("teste").hidden = false; $("bTesteOk").hidden = true; $("bDeNovo").hidden = true; $("testeMsg").textContent = "Permita o uso do microfone…";
    marcaSens();
    abreMic().then(function (m) {
      if ($("teste").hidden) return m.fecha();
      var fase = "silencio", quieto = [], voz = [], t0 = performance.now(), ouvidos = 0;
      $("testeMsg").textContent = "Fique em silêncio um instante…";
      teste = { m: m, reinicia: function () { fase = "silencio"; quieto = []; voz = []; ouvidos = 0; t0 = performance.now(); $("bDeNovo").hidden = true; $("bTesteOk").hidden = true; $("testeMsg").textContent = "Fique em silêncio um instante…"; } };
      teste.t = setInterval(function () {
        var x = m.ler().t, s = (performance.now() - t0) / 1000;
        $("nivelTeste").style.transform = "scaleX(" + nivelDe(x) + ")";
        if (fase === "silencio") {
          if (s > 0.4) quieto.push(x);
          if (s > 1.9) { fase = "voz"; t0 = performance.now(); $("testeMsg").textContent = "Agora cante “lá lá lá”, do jeito que vai cantar."; }
        } else if (fase === "voz") {
          voz.push(x); if (x.hz && x.clareza > 0.75) ouvidos++;
          if (ouvidos > 35 || s > 8) {
            fase = "pronto";
            var r = NOTA.calibra(quieto, voz, (cal || {}).sens);
            if (r.voz !== undefined) { cal = { voz: r.voz, ruido: r.ruido, sens: r.sens }; CG.guarda("mic", cal); }
            $("testeMsg").textContent = r.ok ? "Ouvi você direitinho! Pode cantar." : r.motivo === "baixo" ? "Quase não ouvi. Chegue mais perto e tente de novo." : "Tem bastante barulho aí. Chegue o celular mais perto da boca.";
            $("bTesteOk").hidden = !r.ok && r.motivo === "baixo"; $("bDeNovo").hidden = false; marcaSens();
          }
        }
      }, 60);
    }).catch(function (e) { reclamaMic(e); fechaTeste(); });
  }
  function fechaTeste() { $("teste").hidden = true; if (teste) { clearInterval(teste.t); teste.m.fecha(); teste = null; } desenha(); }
  function marcaSens() {
    var s = (cal || {}).sens || "normal";
    [].forEach.call(document.querySelectorAll("[data-sens]"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-sens") === s ? "true" : "false"); });
  }
  [].forEach.call(document.querySelectorAll("[data-sens]"), function (b) {
    b.addEventListener("click", function () { cal = cal || {}; cal.sens = b.getAttribute("data-sens"); CG.guarda("mic", cal); if (mic) mic.juiz.cal.sens = cal.sens; marcaSens(); });
  });

  /* ---- Fotos ---- */
  var selfie = null, foto = null, indo = null, selfieFeita = CG.pega("selfie") === segredo, minhasFotos = {};
  function mandaFoto(blob, tipo, feito) {
    if (indo) return aviso("Espere a outra foto terminar.");
    if (!E || !visto) return aviso("Sem ligação com a TV. Espere um instante.");
    var id = CG.sorteia(8);
    aviso("Mandando a foto…");
    indo = { id: id, tipo: tipo, feito: feito, t: setTimeout(function () { indo = null; aviso("A foto não chegou. Tente de novo."); desenha(); }, 25000) };
    FOTOS.parte(blob).then(function (ps) {
      ps.forEach(function (d, i) { manda("foto", { id: id, tipo: tipo, i: i, q: ps.length, d: d }); });
    });
    desenha();
  }
  function chegou() { clearTimeout(indo.t); var f = indo.feito; indo = null; f(); desenha(); }
  function escolheu(input, lado, quadrada, limite, usa) {
    input.addEventListener("change", function () {
      var a = input.files && input.files[0]; input.value = "";
      if (!a) return;
      FOTOS.prepara(a, lado, quadrada, limite).then(function (b) { usa({ blob: b, url: URL.createObjectURL(b) }); }).catch(function () { aviso("Não consegui abrir essa foto."); });
    });
  }
  escolheu($("selfieArq"), 420, true, 60000, function (f) { selfie = f; $("selfieProva").src = f.url; $("selfieProva").hidden = false; $("bSelfieOk").hidden = false; $("selfieTxt").textContent = "Tirar outra"; $("selfieTirar").classList.add("fraco"); });
  function recebeFoto(f) { foto = f; $("fotoImg").src = f.url; desenha(); }
  escolheu($("fotoCam"), 1100, false, 170000, recebeFoto); escolheu($("fotoGal"), 1100, false, 170000, recebeFoto);
  function fechaSelfie() { selfieFeita = true; CG.guarda("selfie", segredo); desenha(); }
  $("bSelfieOk").addEventListener("click", function () {
    mandaFoto(selfie.blob, "rosto", function () { aviso("Pronto! Você vai aparecer na TV na sua vez."); });
    var m = $("minhaBola"); m.textContent = ""; m.appendChild(el("img", { "class": "bola", alt: "", src: selfie.url })); fechaSelfie();
  });
  $("bSelfieNao").addEventListener("click", fechaSelfie);
  $("bFotoOk").addEventListener("click", function () {
    var f = foto; if (!f) return;
    mandaFoto(f.blob, "mural", function () { foto = null; aviso("A foto chegou na TV!"); });
    if (indo) minhasFotos[indo.id] = f.url;
  });
  $("bFotoNao").addEventListener("click", function () { foto = null; desenha(); });
  var apagando = {};
  function apaga(id, botao) {
    if (!visto) return aviso("Sem ligação com a TV. Espere um instante.");
    manda("tirafoto", { item: id }); if (botao) { botao.textContent = "Apagando…"; botao.disabled = true; }
    apagando[id] = setTimeout(function () { delete apagando[id]; $("listaFotos").removeAttribute("data-k"); aviso("A TV não confirmou. Tente de novo."); desenha(); }, 7000);
  }
  // Vale a foto que estava na tela quando o dedo encostou, mesmo que ela troque logo depois.
  var alvoTela = null;
  $("bTiraTela").addEventListener("pointerdown", function () { alvoTela = E.naTela; });
  $("bTiraTela").addEventListener("click", function () { var id = alvoTela || E.naTela; alvoTela = null; if (id) apaga(id); });
  $("bTiraSelfie").addEventListener("click", function () { manda("tirarosto"); var m = $("minhaBola"); m.textContent = ""; m.appendChild(CG.bola(nome, pid)); aviso("Selfie apagada da TV."); });
  $("bPulaFotos").addEventListener("click", function () { manda("pulaclipe"); });
  $("bVolta").addEventListener("click", function () { manda("volta"); });
  $("bFotosOn").addEventListener("click", function () { manda("fotos", { sim: !E.fotosOn }); });
  $("bFim").addEventListener("click", function () {
    var b = this;
    if (b.getAttribute("data-certeza")) { b.removeAttribute("data-certeza"); b.textContent = b.getAttribute("data-txt"); manda("fim"); return; }
    b.setAttribute("data-txt", b.textContent); b.setAttribute("data-certeza", "1"); b.textContent = "Encerrar mesmo? Toque de novo";
    setTimeout(function () { if (b.getAttribute("data-certeza")) { b.removeAttribute("data-certeza"); b.textContent = b.getAttribute("data-txt"); } }, 5000);
  });
  /* Baixar as fotos no fim da festa. Elas chegam da TV e ficam só nesta página até a pessoa salvar. */
  var levo = {}, lista = [], pedindo = false, ultimaVinda = 0, tentativas = 0;
  function faltando() { return lista.filter(function (f) { return !levo[f.id]; }); }
  function pedeFotos() { ultimaVinda = Date.now(); manda("querofotos", { ids: faltando().map(function (f) { return f.id; }) }); }
  function veioFoto(m) {
    visto = Date.now(); if (pedindo) ultimaVinda = visto;
    if (!pedindo || levo[m.id] || !lista.some(function (f) { return f.id === m.id; })) return;
    FOTOS.pedaco("tv", m).then(function (b) {
      if (!b) return;
      levo[m.id] = { blob: b, url: URL.createObjectURL(b) }; tentativas = 0;
      if (!faltando().length) { pedindo = false; aviso("As fotos chegaram! Agora salve."); }
      desenhaBaixar();
    });
  }
  setInterval(function () { // pedaço perdido no caminho: pede de novo o que falta
    if (!pedindo || Date.now() - ultimaVinda < 6000) return;
    if (++tentativas > 6) { pedindo = false; aviso("Não consegui baixar todas. Confira se a TV continua ligada."); return desenhaBaixar(); }
    pedeFotos();
  }, 1500);
  function arquivos() { return lista.filter(function (f) { return levo[f.id]; }).map(function (f) { return new File([levo[f.id].blob], FOTOS.nome(f), { type: "image/jpeg" }); }); }
  function desenhaBaixar() {
    var tenho = Object.keys(levo).length, fim = E && E.fase === "fim" && E.baixar && (E.fotos || []).length > 0;
    if (fim && !pedindo) lista = E.fotos.slice();
    $("baixar").hidden = !fim && !tenho && !pedindo;
    var falta = faltando().length, pronto = tenho > 0 && !pedindo;
    $("baixarTxt").textContent = pedindo ? "Baixando " + tenho + " de " + lista.length + "… Deixe esta tela aberta." : pronto ? (falta ? tenho + " de " + lista.length + " fotos chegaram." : "As " + tenho + " fotos estão aqui. Salve antes de fechar esta página.") : "São " + lista.length + (lista.length > 1 ? " fotos" : " foto") + ". Baixe enquanto a TV está ligada.";
    $("baixarBarra").hidden = !pedindo; $("baixarNivel").style.transform = "scaleX(" + (lista.length ? tenho / lista.length : 0) + ")";
    $("bBaixar").hidden = pedindo || !falta || !fim; $("bBaixar").textContent = tenho ? "Baixar as que faltam" : "Baixar as fotos da festa";
    var fs = pronto ? arquivos() : [], da = false;
    try { da = !!(fs.length && navigator.canShare && /Android|iPhone|iPad|Macintosh.*Mobile/i.test(navigator.userAgent) && navigator.canShare({ files: fs })); } catch (e) {}
    $("bSalvar").hidden = !da; $("bZip").hidden = !pronto;
    var g = $("grade");
    if (mudou(g, Object.keys(levo))) { g.textContent = ""; lista.forEach(function (f) { if (levo[f.id]) g.appendChild(el("a", { href: levo[f.id].url, download: FOTOS.nome(f), "aria-label": "Salvar foto " + f.n }, [el("img", { alt: "Foto " + f.n + ", de " + f.nome, src: levo[f.id].url })])); }); }
  }
  $("bBaixar").addEventListener("click", function () { if (!visto) return aviso("Sem ligação com a TV. Espere um instante."); pedindo = true; tentativas = 0; pedeFotos(); desenhaBaixar(); });
  $("bSalvar").addEventListener("click", function () {
    navigator.share({ files: arquivos() }).catch(function (e) { if (e && e.name !== "AbortError") aviso("Não deu por aqui. Use o arquivo .zip ou toque em cada foto."); });
  });
  $("bZip").addEventListener("click", function () { FOTOS.zip(arquivos().map(function (a) { return { nome: a.name, blob: a }; })).then(function (z) { FOTOS.baixa(z, "fotos-da-festa.zip"); }); });
  $("bBaixarOn").addEventListener("click", function () { manda("baixar", { sim: !E.baixar }); });

  function desenhaFotos(chefe) {
    desenhaBaixar(); $("bBaixarOn").textContent = E.baixar ? "Não deixar os convidados baixarem" : "Deixar os convidados baixarem";
    var fs = Array.isArray(E.fotos) ? E.fotos : [], minhas = fs.filter(function (f) { return f.pid === pid; }), l = $("listaFotos"), cheio = fs.length >= E.maxFotos || minhas.length >= E.minhasMax;
    if (indo && indo.tipo === "rosto" && E.rostos && E.rostos[pid] === indo.id) return chegou();
    if (indo && indo.tipo === "mural" && fs.some(function (f) { return f.id === indo.id; })) return chegou();
    $("fotoConta").textContent = !E.fotosOn ? "As fotos estão desligadas nesta festa." : fs.length >= E.maxFotos ? "O mural está cheio. Apague uma foto para mandar outra." : minhas.length >= E.minhasMax ? "Você já mandou " + E.minhasMax + " fotos. Apague uma para mandar outra." :
      E.faltam === 1 ? "Falta 1 foto para o clipe da galera!" : "Faltam " + E.faltam + " fotos para o clipe da galera!";
    $("fotoEnvio").hidden = !E.fotosOn || cheio || !!foto || !!indo; $("fotoProva").hidden = !foto; $("bFotoOk").disabled = !!indo; $("bFotoOk").textContent = indo ? "Mandando…" : "Mandar para a TV";
    var refaz = mudou(l, [chefe, chefe ? fs : minhas, Object.keys(minhasFotos).length]); if (refaz) l.textContent = "";
    if (refaz) (chefe ? fs : minhas).slice().reverse().forEach(function (f) {
      l.appendChild(el("li", {}, [minhasFotos[f.id] ? el("img", { "class": "mini", alt: "", src: minhasFotos[f.id] }) : CG.bola(f.nome, f.pid),
        el("span", {}, [el("strong", { texto: "Foto " + f.n }), el("small", { texto: f.pid === pid ? "Sua" : f.nome })]),
        el("button", { type: "button", "class": "tira", "aria-label": "Apagar foto " + f.n, texto: "Apagar", clique: function () { apaga(f.id, this); } })]));
    });
    Object.keys(apagando).forEach(function (id) { if (!fs.some(function (f) { return f.id === id; })) { clearTimeout(apagando[id]); delete apagando[id]; aviso("Foto apagada!"); } });
    $("bTiraSelfie").hidden = !(E.rostos && E.rostos[pid]);
    $("chefeFotos").hidden = !chefe;
    var t = fs.filter(function (f) { return f.id === E.naTela; })[0];
    $("naTela").hidden = !t; if (t) $("naTelaTxt").textContent = "Na TV agora: foto " + t.n + ", de " + t.nome;
    $("bPulaFotos").hidden = !((E.fase === "clipe" || E.fase === "fim") && E.naTela); $("bVolta").hidden = E.fase !== "fim"; $("bFim").hidden = E.fase === "fim";
    $("bFotosOn").textContent = E.fotosOn ? "Desligar as fotos" : "Ligar as fotos";
  }

  /* ---- Tela ---- */
  // Só refaz uma lista quando ela muda; refazer com o dedo na tela perderia o toque.
  function mudou(alvo, dados) { var k = JSON.stringify(dados); if (alvo.getAttribute("data-k") === k) return false; alvo.setAttribute("data-k", k); return true; }
  function troca(a) {
    ["cantar", "fila", "fotos", "placar"].forEach(function (x) {
      $("p-" + x).hidden = x !== a; $("a-" + x).setAttribute("aria-current", x === a ? "page" : "false");
    });
    window.scrollTo(0, 0);
  }
  function desenha() {
    var on = !!visto && !!E;
    document.body.setAttribute("data-rede", on ? "sim" : "nao");
    $("ligacao").textContent = on ? "Ligado na TV" : "Procurando a TV…";
    if (!E) return;
    $("festaNome").textContent = CG.limpa(E.festa, 32);
    // Quem leu o QR code primeiro escolhe o nome da festa.
    var pergunta = E.dono === pid && (editaFesta || (!batizou && !E.festa));
    $("fFesta").hidden = !pergunta; $("bNomeFesta").hidden = E.dono !== pid || pergunta;
    var a = E.atual, minha = a && a.pid === pid && E.fase !== "nota", chefe = E.dono === pid, r = E.resultado;
    if (mic && (!a || a.id !== mic.item || E.fase === "nota")) desligaMic();
    if (minha && vezDe !== a.id) { // chegou a vez: avisa e, se o microfone já foi testado, liga sozinho
      vezDe = a.id; window.scrollTo(0, 0);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      if (liberado) ligaMic(true);
    }
    $("selfie").hidden = selfieFeita || pergunta || !!minha || !E.fotosOn || !$("teste").hidden;
    desenhaFotos(chefe);
    $("vez").hidden = !minha;
    $("reage").hidden = !a || minha || E.fase === "chamada";
    var show = E.fase === "clipe" || E.fase === "fim";
    $("agora").hidden = (!a || minha) && !show;
    if (show) $("agoraTxt").textContent = E.fase === "clipe" ? "Olha a TV: está passando o clipe da galera!" : "Festa encerrada. Olha a TV e obrigado por cantar!";
    if (a) {
      $("agoraTxt").textContent = r && E.fase === "nota" ? (r.semVoz ? r.nome + " ficou sem nota" : r.nome + " tirou " + r.nota + (r.recorde ? ", recorde da noite!" : "")) :
        (E.fase === "chamada" ? "Já vai: " : "") + a.nome + " canta " + a.titulo;
      $("vezTitulo").textContent = a.titulo;
    }
    var i = E.fila.findIndex(function (x) { return x.pid === pid; }), antes = i + (a ? 1 : 0);
    $("posicao").hidden = i < 0 || minha;
    $("posicaoTxt").textContent = i === 0 ? "Você é o próximo a cantar!" : "Sua vez: daqui a " + antes + " músicas.";
    $("bTestar").hidden = !!(cal && cal.voz !== undefined);
    $("vezMsg").textContent = E.fase === "chamada" ? "Prepara! Já vai começar." : (E.pausado ? "Música pausada." : "Solta a voz!");
    $("bMic").hidden = !!mic; $("micLigado").hidden = !mic;
    if (!mic) $("minhaNota").textContent = "…";
    $("comandos").hidden = !(a && (minha || chefe) && E.fase !== "nota");
    $("bPausa").textContent = E.pausado ? "Tocar" : "Pausar"; $("bPausa").disabled = E.fase !== "tocando";
    var f = $("lista"), refaz = mudou(f, [E.fila, chefe]); if (refaz) f.textContent = "";
    if (refaz) E.fila.forEach(function (x, k) {
      f.appendChild(el("li", { "class": x.pid === pid ? "meu" : null }, [el("b", { texto: String(k + 1) }), CG.bola(x.nome, x.pid),
        el("span", {}, [el("strong", { texto: x.titulo }), el("small", { texto: x.pid === pid ? "Você" : x.nome })]),
        (x.pid === pid || chefe) && el("button", { type: "button", "class": "tira", "aria-label": "Tirar " + x.titulo + " da fila", texto: "Tirar", clique: function () { manda("tira", { item: x.id }); } })]));
    });
    $("filaVazia").hidden = !!E.fila.length;
    $("qtd").textContent = E.fila.length ? " (" + E.fila.length + ")" : "";
    var p = $("ranking"); p.textContent = "";
    E.placar.forEach(function (x) {
      p.appendChild(el("li", { "class": x.pid === pid ? "meu" : null }, [el("b", { texto: x.nota }), CG.bola(x.nome, x.pid), el("span", {}, [el("strong", { texto: x.nome }), el("small", { texto: x.titulo + (x.chute ? " (no chute)" : "") })])]));
    });
    $("placarVazio").hidden = !!E.placar.length;
  }

  CG.EMOJIS.forEach(function (e) { $("reage").appendChild(el("button", { type: "button", "aria-label": "Mandar " + e, texto: e, clique: function () { manda("emoji", { e: e }, true); } })); });
  IDEIAS.forEach(function (t) { $("ideias").appendChild(el("button", { type: "button", texto: t, clique: function () { busca(t); } })); });
  ["cantar", "fila", "fotos", "placar"].forEach(function (x) { $("a-" + x).addEventListener("click", function () { troca(x); }); });
  $("fBusca").addEventListener("submit", function (ev) { ev.preventDefault(); $("q").blur(); busca($("q").value); });
  $("fLink").addEventListener("submit", function (ev) { ev.preventDefault(); porLink($("link").value); });
  function fechaFesta() { batizou = true; editaFesta = false; CG.guarda("batizou", segredo); $("qFesta").blur(); desenha(); }
  $("fFesta").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = CG.limpa($("qFesta").value, 32);
    if (!f) return aviso("Escreva o nome ou toque em Agora não.");
    manda("festa", { festa: f }); fechaFesta(); aviso("O nome já está na TV!");
  });
  $("bSemNome").addEventListener("click", fechaFesta);
  $("bNomeFesta").addEventListener("click", function () { editaFesta = true; $("qFesta").value = E.festa || ""; desenha(); window.scrollTo(0, 0); $("qFesta").focus(); });
  $("bMic").addEventListener("click", function () { ligaMic(false); });
  $("bTestar").addEventListener("click", abreTeste); $("bTestarSempre").addEventListener("click", abreTeste);
  $("bFechaTeste").addEventListener("click", fechaTeste); $("bTesteOk").addEventListener("click", fechaTeste);
  $("bDeNovo").addEventListener("click", function () { if (teste) teste.reinicia(); });
  $("bPula").addEventListener("click", function () { if (E.atual) manda("pula", { item: E.atual.id }); });
  $("bPausa").addEventListener("click", function () { manda("pausa"); });
  $("fNome").addEventListener("submit", function (ev) {
    ev.preventDefault(); nome = CG.limpa($("nome").value, 20); if (!nome) return; CG.guarda("nome", nome); entra();
  });
  window.addEventListener("hashchange", function () { location.reload(); });
  if (!CG.seguro || !/^[a-z0-9]{20}$/.test(segredo) || !/^[\w-]{16}$/.test(tvPid)) { $("fNome").hidden = true; $("semSala").hidden = false; }
  $("nome").value = nome;
  masc.mover($("mEntrada")).estado("esperando");
  $("fLink").hidden = !!CONFIG.chaveYoutube;
  minhas(); marcaSens();
})();
