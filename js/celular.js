/* Controle no celular: escolhe música, reage e escuta a voz para dar a nota. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, el = CG.el;
  var IDEIAS = ["Evidências", "Boate Azul", "Garçom", "Pense em Mim", "Tempo Perdido", "Anna Júlia", "Deixa a Vida Me Levar", "Fio de Cabelo", "Whisky a Go-Go", "Sozinho"];
  var partes = location.hash.slice(1).split("."), sala = partes[0], servidor = parseInt(partes[1], 10) || 0;
  var uid = CG.pega("uid") || CG.sorteia(12), nome = CG.pega("nome") || "";
  var E = null, rede = null, visto = 0, mic = null, aba = "cantar", ultimaBusca = "", batizou = CG.pega("batizou") === sala, editaFesta = false;
  CG.guarda("uid", uid);

  function manda(t, extra, leve) {
    var m = { t: t, uid: uid, nome: nome };
    if (!leve) m.id = CG.sorteia(10);
    Object.keys(extra || {}).forEach(function (k) { m[k] = extra[k]; });
    rede.enviar("pedido", m, leve);
  }
  function aviso(t) { $("aviso").textContent = t; $("aviso").hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(function () { $("aviso").hidden = true; }, 3500); }
  function entra() {
    $("entrada").hidden = true; $("app").hidden = false; $("meuNome").textContent = nome;
    rede = CG.liga(sala, [servidor], "estado", function () { manda("oi"); }, function () { visto = 0; desenha(); });
    rede.receber = function (m) {
      if (!Array.isArray(m.fila) || !Array.isArray(m.placar)) return;
      E = m; visto = Date.now(); desenha();
    };
    setInterval(function () { if (Date.now() - visto > 20000) { visto = 0; desenha(); } }, 5000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { manda("oi"); if (mic) tela(); } });
    desenha();
  }

  /* ---- Escolher música ---- */
  function poeNaFila(vid, titulo) {
    if (!E || !visto) return aviso("Sem ligação com a TV. Espere um instante.");
    var meus = E.fila.filter(function (x) { return x.uid === uid; }).length;
    if (meus >= E.max) return aviso("Você já tem " + E.max + " na fila. Cante uma antes!");
    manda("add", { vid: vid, titulo: titulo }); aviso("Entrou na fila!"); troca("fila");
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
  function ligaMic() {
    if (!navigator.mediaDevices) return aviso("Este navegador não libera o microfone.");
    var item = E.atual.id, AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (fluxo) {
      if (!E.atual || E.atual.id !== item) { fluxo.getTracks().forEach(function (t) { t.stop(); }); ctx.close(); return; }
      ctx.resume();
      var an = ctx.createAnalyser(); an.fftSize = 2048;
      ctx.createMediaStreamSource(fluxo).connect(an);
      var buf = new Float32Array(2048), juiz = new NOTA.Juiz(), n = 0;
      mic = { item: item, fluxo: fluxo, ctx: ctx, nota: 0 };
      mic.t = setInterval(function () {
        if (E.pausado || E.fase !== "tocando") return;
        an.getFloatTimeDomainData(buf);
        var t = NOTA.tom(buf, ctx.sampleRate); juiz.ouvir(t);
        var nivel = Math.min(1, Math.sqrt(t.volume) * 2);
        $("nivel").style.transform = "scaleX(" + nivel + ")";
        if (++n % 10 === 0) { mic.nota = juiz.nota(); $("minhaNota").textContent = mic.nota; manda("voz", { item: item, nota: mic.nota, nivel: nivel }, true); }
      }, 60);
      tela(); desenha();
    }).catch(function () { ctx.close(); aviso("Microfone bloqueado. Libere nas permissões do navegador."); });
  }
  function desligaMic() {
    if (!mic) return;
    clearInterval(mic.t); mic.fluxo.getTracks().forEach(function (t) { t.stop(); }); mic.ctx.close(); mic = null;
    if (tela.trava) { tela.trava.release(); tela.trava = null; }
  }
  function tela() { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { tela.trava = w; }).catch(function () {}); }

  /* ---- Tela ---- */
  function troca(a) {
    aba = a;
    ["cantar", "fila", "placar"].forEach(function (x) {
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
    var pergunta = E.dono === uid && (editaFesta || (!batizou && !E.festa));
    $("fFesta").hidden = !pergunta; $("bNomeFesta").hidden = E.dono !== uid || pergunta;
    var a = E.atual, minha = a && a.uid === uid && E.fase !== "nota", chefe = E.dono === uid;
    if (mic && (!a || a.id !== mic.item || E.fase === "nota")) desligaMic();
    $("vez").hidden = !minha;
    $("reage").hidden = !a || minha || E.fase === "chamada";
    $("agora").hidden = !a || minha;
    if (a) { $("agoraTxt").textContent = a.nome + " canta " + a.titulo; $("vezTitulo").textContent = a.titulo; }
    $("vezMsg").textContent = E.fase === "chamada" ? "Prepara! Já vai começar." : (E.pausado ? "Música pausada." : "Solta a voz!");
    $("bMic").hidden = !!mic; $("micLigado").hidden = !mic;
    if (!mic) $("minhaNota").textContent = "0";
    var pode = a && (minha || chefe) && E.fase !== "nota";
    $("comandos").hidden = !pode;
    $("bPausa").textContent = E.pausado ? "Tocar" : "Pausar"; $("bPausa").disabled = E.fase !== "tocando";
    var f = $("lista"); f.textContent = "";
    E.fila.forEach(function (x, i) {
      f.appendChild(el("li", {}, [el("b", { texto: String(i + 1) }),
        el("span", {}, [el("strong", { texto: x.titulo }), el("small", { texto: x.uid === uid ? "Você" : x.nome })]),
        (x.uid === uid || chefe) && el("button", { type: "button", "class": "tira", "aria-label": "Tirar " + x.titulo + " da fila", texto: "Tirar", clique: function () { manda("tira", { item: x.id }); } })]));
    });
    $("filaVazia").hidden = !!E.fila.length;
    $("qtd").textContent = E.fila.length ? " (" + E.fila.length + ")" : "";
    var p = $("ranking"); p.textContent = "";
    E.placar.forEach(function (x) {
      p.appendChild(el("li", {}, [el("b", { texto: x.nota }), el("span", {}, [el("strong", { texto: x.nome }), el("small", { texto: x.titulo + (x.chute ? " (no chute)" : "") })])]));
    });
    $("placarVazio").hidden = !!E.placar.length;
  }

  CG.EMOJIS.forEach(function (e) { $("reage").appendChild(el("button", { type: "button", "aria-label": "Mandar " + e, texto: e, clique: function () { manda("emoji", { e: e }, true); } })); });
  IDEIAS.forEach(function (t) { $("ideias").appendChild(el("button", { type: "button", texto: t, clique: function () { busca(t); } })); });
  ["cantar", "fila", "placar"].forEach(function (x) { $("a-" + x).addEventListener("click", function () { troca(x); }); });
  $("fBusca").addEventListener("submit", function (ev) { ev.preventDefault(); $("q").blur(); busca($("q").value); });
  $("fLink").addEventListener("submit", function (ev) { ev.preventDefault(); porLink($("link").value); });
  function fechaFesta() { batizou = true; editaFesta = false; CG.guarda("batizou", sala); $("qFesta").blur(); desenha(); }
  $("fFesta").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = CG.limpa($("qFesta").value, 32);
    if (!f) return aviso("Escreva o nome ou toque em Agora não.");
    manda("festa", { festa: f }); fechaFesta(); aviso("O nome já está na TV!");
  });
  $("bSemNome").addEventListener("click", fechaFesta);
  $("bNomeFesta").addEventListener("click", function () { editaFesta = true; $("qFesta").value = E.festa || ""; desenha(); window.scrollTo(0, 0); $("qFesta").focus(); });
  $("bMic").addEventListener("click", ligaMic);
  $("bPula").addEventListener("click", function () { manda("pula"); });
  $("bPausa").addEventListener("click", function () { manda("pausa"); });
  $("fNome").addEventListener("submit", function (ev) {
    ev.preventDefault(); nome = CG.limpa($("nome").value, 20); if (!nome) return; CG.guarda("nome", nome); entra();
  });
  window.addEventListener("hashchange", function () { location.reload(); });
  if (!/^[a-z0-9]{10}$/.test(sala) || !CONFIG.servidores[servidor]) { $("fNome").hidden = true; $("semSala").hidden = false; }
  $("nome").value = nome;
  FESTA.mascote($("mEntrada"), "parado"); FESTA.mascote($("mVez"), "cantando");
  $("fLink").hidden = !!CONFIG.chaveYoutube;
})();
