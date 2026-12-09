/* FlashPapo — MyFlash: vídeos curtos em tela cheia, um por vez, puxando para cima (como o TikTok).
   - "Para você": mais recentes misturados com os mais curtidos/comentados/compartilhados;
     "Seguindo": só de quem você segue;
   - curtir (toque duplo ou coração), comentar, compartilhar; disco da música → página da faixa;
   - música do FlashPapo com letra mostra o karaokê por cima do vídeo;
   - cartão "Artista em destaque" entre os vídeos (faixas com nível Destaque ou mais).
   O feed fica num painel fixo FORA do #main: o app redesenha o #main o tempo todo e isso
   não pode reiniciar o vídeo. Depende de social.js, social-midia.js, social-flash.js e social-artista.js. */
(function () {
  "use strict";
  if (!window.SOCIAL || !window.SOCIAL.ext || !window.SOCIAL.ext.flash) return;
  const X = window.SOCIAL.ext, A = window.SOCIAL._, F = X.flash;
  const { SO, fb, D, C, TS, K, ic, esc, P, av, eu, pintar, abrirTela, topo, toast, msgErro, ofensivo } = A;
  const $ = s => document.querySelector(s);
  const I = {
    voce: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    aovivo: ic('<circle cx="12" cy="12" r="2.4"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.4 5.4a9.3 9.3 0 0 0 0 13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2"/>'),
    globo: ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3z"/>'),
    amigos: ic('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.2c2.4.2 4.2 1.8 5 4.6"/>'),
    coracao: ic('<path d="M12 20s-7.5-4.6-9.3-9.2A5 5 0 0 1 12 6a5 5 0 0 1 9.3 4.8C19.5 15.4 12 20 12 20z"/>'),
    coment: ic('<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 20.5l1.6-5A8.5 8.5 0 1 1 21 11.5z"/>'),
    enviar: ic('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),
    nota: ic('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
    som: ic('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    semSom: ic('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    camera: ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M12 10v6M9 13h6"/>'),
    play: ic('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>'),
    mais: ic('<path d="M12 5v14M5 12h14"/>'),
    pontos: ic('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    estrela: ic('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>')
  };
  const lerLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + " mi" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(".0", "") + " mil" : String(n || 0);
  const XF = { pv: null, seg: null, modo: "pv", carregando: false, fim: { pv: false, seg: false }, em: 0, el: null, obs: null, ativo: null, video: null, aud: null, urls: new Map(),
    curti: new Map(), letras: new Map(), raf: 0, mudo: false, fixo: null, ultimoToque: 0, visivel: false };
  X.aoTrocarUsuario.push(() => { pararAtual(); XF.pv = null; XF.seg = null; XF.curti = new Map(); XF.fixo = null; if (XF.el) XF.el.querySelector("#xf-feed").innerHTML = ""; });

  /* ---------- dados ---------- */
  const doc2x = d => ({ id: d.id, col: "xflesh", ...d.data() });
  const pontuar = x => {
    const h = (Date.now() - (x.criado || 0)) / 3600e3;
    return ((x.nCurt || 0) * 2 + (x.nComent || 0) * 2 + (x.nComp || 0) * 3 + (SO.seguindo.has(x.dono) ? 6 : 0) + 4) / Math.pow(h + 2, 0.8) + Math.random() * 0.15;
  };
  async function carregar(maisAntigos) {
    if (XF.carregando || !eu()) return;
    const modo = XF.modo, atual = XF[modo] || [];
    if (maisAntigos && XF.fim[modo]) return;
    XF.carregando = true;
    try {
      const antes = maisAntigos && atual.length ? Math.min(...atual.map(x => x.criado || Date.now())) : null;
      let novos = [];
      if (modo === "seg") {
        const seg = [...SO.seguindo].filter(u => !SO.bloqueados.has(u)).slice(0, 150), lotes = [];
        for (let i = 0; i < seg.length; i += 30) lotes.push(seg.slice(i, i + 30));
        const rs = await Promise.all(lotes.map(l => fb.getDocs(fb.query(C("xflesh"), fb.where("dono", "in", l), fb.limit(40))).catch(() => ({ docs: [] }))));
        rs.forEach(s => s.docs.forEach(d => novos.push(doc2x(d))));
        novos.sort((a, b) => (b.criado || 0) - (a.criado || 0));
        if (antes) novos = novos.filter(x => (x.criado || 0) < antes);
        XF.fim.seg = true;
      } else {
        const q = antes ? fb.query(C("xflesh"), fb.where("criado", "<", antes), fb.orderBy("criado", "desc"), fb.limit(30))
          : fb.query(C("xflesh"), fb.orderBy("criado", "desc"), fb.limit(40));
        const s = await fb.getDocs(q);
        novos = s.docs.map(doc2x);
        if (novos.length < 20) XF.fim.pv = true;
        if (!antes) {
          /* os primeiros: mistura novidade e engajamento; os meus recém-publicados ficam em cima */
          const meus = novos.filter(x => x.dono === eu() && Date.now() - (x.criado || 0) < 600e3);
          const resto = novos.filter(x => !meus.includes(x)).sort((a, b) => pontuar(b) - pontuar(a));
          novos = [...meus, ...resto];
        }
      }
      novos = novos.filter(x => !SO.bloqueados.has(x.dono) && !(window.CS_MOD && CS_MOD.esconder("xflesh", x.id, x.dono)));
      const ids = new Set(atual.map(x => x.id));
      XF[modo] = antes ? [...atual, ...novos.filter(x => !ids.has(x.id))] : novos;
      XF.em = Date.now();
    } catch (e) { console.warn("xflesh", e); if (!XF[modo]) XF[modo] = []; }
    XF.carregando = false; desenhar(!maisAntigos);
  }
  const lista = () => XF.fixo ? XF.fixo.lista : (XF[XF.modo] || []);

  /* ---------- painel fixo ---------- */
  function montar() {
    if (XF.el) return XF.el;
    const el = document.createElement("div"); el.id = "xf-app"; el.className = "xf";
    el.innerHTML = `<div class="xf-top"><button class="xf-x" data-s="xf-sair-fixo" aria-label="Fechar" hidden>${I.x}</button>
        <div class="xf-modos"><button data-s="xf-modo" data-v="pv" aria-label="Todos" title="Todos">${I.globo}</button><button data-s="xf-modo" data-v="seg" aria-label="Seguindo" title="Seguindo">${I.amigos}</button></div>
        <button class="xf-live-bt" id="xf-live-bt" data-s="xf-ver-lives" aria-label="Ao vivo agora" hidden><i></i>LIVE</button>
        <span class="xf-esp"></span><h1 class="xf-tit">MyFlash</h1><button class="xf-tbt" data-s="xf-mudo" aria-label="Som" id="xf-mudo">${I.som}</button></div>
      <div class="xf-lives" id="xf-lives"></div>
      <div class="xf-feed" id="xf-feed"></div>
      <button class="xf-criar" data-s="xf-criar" aria-label="Criar MyFlash">${I.mais}</button>`;
    document.body.appendChild(el); XF.el = el;
    XF.obs = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.6) ativar(e.target.dataset.id); });
    }, { root: el.querySelector("#xf-feed"), threshold: [0.6] });
    /* toque duplo curte; toque simples pausa */
    el.addEventListener("click", e => {
      if (e.target.closest("button,a,input,.xf-rail,.xf-info")) return;
      const it = e.target.closest(".xf-it"); if (!it || it.classList.contains("xf-art")) return;
      const agora = Date.now();
      if (agora - XF.ultimoToque < 300) { clearTimeout(XF.tt); XF.ultimoToque = 0; coracaoGrande(it, e); if (!XF.curti.get(it.dataset.id)) curtir(it.dataset.id); return; }
      XF.ultimoToque = agora;
      XF.tt = setTimeout(() => alternarPausa(), 300);
    });
    el.querySelector("#xf-feed").addEventListener("scroll", () => {
      const f = el.querySelector("#xf-feed"); if (!XF.fixo && f.scrollTop + f.clientHeight * 3 > f.scrollHeight) carregar(true);
    }, { passive: true });
    return el;
  }
  function posicionar() {
    const nav = $(".nav"), el = XF.el; if (!el || !nav) return;
    const r = nav.getBoundingClientRect(), lado = r.height > window.innerHeight * 0.6;
    el.style.left = lado ? r.width + "px" : "0px"; el.style.bottom = lado || XF.fixo ? "0px" : r.height + "px";
  }
  window.addEventListener("resize", () => posicionar());

  function itemHtml(x) {
    const p = P(x.dono), meu = x.dono === eu(), on = !!XF.curti.get(x.id), m = x.mus;
    return `<section class="xf-it" data-id="${esc(x.id)}">
      <div class="xf-fundo" ${x.thumb ? `style="background-image:url('${esc(x.thumb)}')"` : ""}></div>
      <div class="xf-midia" id="xfm-${esc(x.id)}">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : ""}</div>
      <div class="xf-pausa">${I.play}</div>
      ${m && m.fonte === "chatmil" ? `<div class="xf-kar" id="xfk-${esc(x.id)}" hidden><span class="a"></span><span class="b"></span></div>` : ""}
      <div class="xf-rail">
        <button class="xf-av" data-s="ver-perfil" data-id="${esc(x.dono)}" aria-label="${esc(p.nome)}">${av(p, 48, x.dono)}${!meu && !SO.seguindo.has(x.dono) ? `<i data-s="xf-seguir" data-id="${esc(x.dono)}" role="button" aria-label="Seguir">${I.mais}</i>` : ""}</button>
        <button class="xf-b ${on ? "on" : ""}" data-s="xf-curtir" data-id="${esc(x.id)}" aria-pressed="${on}" aria-label="Curtir">${I.coracao}<span>${fmt(x.nCurt || 0)}</span></button>
        <button class="xf-b" data-s="xf-coment" data-id="${esc(x.id)}" aria-label="Comentários">${I.coment}<span>${fmt(x.nComent || 0)}</span></button>
        <button class="xf-b" data-s="xf-compart" data-id="${esc(x.id)}" aria-label="Compartilhar">${I.enviar}<span>${fmt(x.nComp || 0)}</span></button>
        ${meu ? `<button class="xf-b" data-s="xf-menu" data-id="${esc(x.id)}" aria-label="Opções">${I.pontos}</button>` : ""}
        ${m ? `<button class="xf-disco" data-s="xf-musica" data-id="${esc(x.id)}" aria-label="Música">${X.capaMusica ? X.capaMusica(m.fonte === "chatmil" ? { id: m.id, titulo: m.titulo, capa: capaDe(m) } : m, "xf-disco-c") : I.nota}</button>` : ""}
      </div>
      <div class="xf-info">
        <button class="xf-nome" data-s="ver-perfil" data-id="${esc(x.dono)}">@${esc(p.usuario || p.nome || "")}</button>
        ${x.legenda ? `<p class="xf-leg">${esc(x.legenda)}</p>` : ""}
        ${m ? `<button class="xf-mus" data-s="xf-musica" data-id="${esc(x.id)}">${I.nota}<span><span>${esc(m.titulo)} · ${esc(m.artista)}</span><span aria-hidden="true">${esc(m.titulo)} · ${esc(m.artista)}</span></span></button>` : x.musica ? `<span class="xf-mus">${I.nota}<span><span>Som original</span></span></span>` : ""}
      </div></section>`;
  }
  const capaDe = m => { const t = X.musicasChatMilCache && X.musicasChatMilCache(m.id); return t && t.capa || ""; };
  /* cartão de artista em destaque (nível 3+), a cada 7 vídeos */
  let destaques = [];
  function cartaoArtista(m, i) {
    return `<section class="xf-it xf-art" data-id="art-${esc(m.id)}-${i}">
      <div class="xf-art-in"><small>${I.estrela} Artista em destaque</small>
        <button class="xf-art-capa" data-s="faixa-abrir" data-id="${esc(m.id)}">${X.capaMusica ? X.capaMusica(m, "xf-art-img") : ""}</button>
        <h2>${esc(m.titulo)}</h2><p>${esc(m.artista)}</p>
        <button class="btn xf-art-bt" data-s="fx-usar-id" data-id="${esc(m.id)}">${I.camera} Criar com esta música</button>
        <button class="cs-link xf-art-ver" data-s="faixa-abrir" data-id="${esc(m.id)}">Ouvir</button></div></section>`;
  }
  /* vazio: quebra-cabeça de uma peça — encaixar a peça (ou tocar nela) abre a câmera para criar o MyFlash */
  const PECA = "M-30 -30H-9a9 9 0 1 1 18 0H30V-9a9 9 0 1 1 0 18V30H-30Z";
  function quebraCabeca() {
    return `<div class="xf-qc" id="xf-qc">
      <svg class="xf-qc-logo" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="xfqg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF3D7F"/><stop offset=".55" stop-color="#B026FF"/><stop offset="1" stop-color="#6D28FF"/></linearGradient></defs>
        <path transform="scale(2)" fill="url(#xfqg)" stroke="url(#xfqg)" stroke-width="4" stroke-linejoin="round" d="M21 22Q21 8 35 8H56A30 30 0 0 1 56 68H41V78L15 92L21 78Z"/>
        <path class="xf-qc-vaga" transform="translate(112 76)" d="${PECA}"/></svg>
      <button class="xf-qc-peca" id="xf-qc-peca" aria-label="Encaixar a peça"><svg viewBox="-42 -42 84 84" style="transform:rotate(${JG.rot || 0}deg);transition:transform .2s"><path d="${PECA}" fill="#fff"/><path d="M0 -15Q2.3 -2.3 15 0Q2.3 2.3 0 15Q-2.3 2.3 -15 0Q-2.3 -2.3 0 -15Z" fill="#B026FF"/></svg></button>
    </div>`;
  }
  function encaixar(qc, peca) {
    const r = qc.getBoundingClientRect(), lg = qc.querySelector(".xf-qc-logo").getBoundingClientRect(), k = lg.width / 200;
    const alvoX = lg.left - r.left + 112 * k, alvoY = lg.top - r.top + 76 * k;
    peca.style.transition = "left .3s ease, top .3s ease, transform .3s ease"; peca.style.left = alvoX + "px"; peca.style.top = alvoY + "px";
    qc.classList.add("ok"); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { }
    setTimeout(() => { const pr = peca.getBoundingClientRect(); festa(pr.left + pr.width / 2, pr.top + pr.height / 2, 18); }, 280);
    venceu(); setTimeout(() => { qc.classList.remove("ok"); peca.style.transition = ""; peca.style.left = ""; peca.style.top = ""; }, 2100);
  }
  document.addEventListener("pointerdown", e => {
    const peca = e.target.closest && e.target.closest("#xf-qc-peca"); if (!peca) return;
    const qc = peca.closest("#xf-qc"), r = qc.getBoundingClientRect(); e.preventDefault();
    const ini = { x: e.clientX, y: e.clientY, t: Date.now() }; let moveu = false;
    peca.setPointerCapture(e.pointerId); peca.style.transition = "none";
    const mover = ev => { if (Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) > 6) moveu = true; peca.style.left = (ev.clientX - r.left) + "px"; peca.style.top = (ev.clientY - r.top) + "px"; };
    const soltar = ev => {
      peca.removeEventListener("pointermove", mover); peca.removeEventListener("pointerup", soltar); peca.removeEventListener("pointercancel", soltar);
      const lg = qc.querySelector(".xf-qc-logo").getBoundingClientRect(), k = lg.width / 200;
      const d = Math.hypot(ev.clientX - (lg.left + 112 * k), ev.clientY - (lg.top + 76 * k)), nv = nivel("qc");
      /* nível 1: um toque encaixa; depois precisa arrastar, com menos folga; do nível 3 em diante a peça vem girada e cada toque gira 90° */
      const tol = Math.max(12, 46 - 6 * (nv - 1));
      if (!moveu) {
        if (nv >= 3) { JG.rot = ((JG.rot || 0) + 90) % 360; const sv = peca.querySelector("svg"); if (sv) sv.style.transform = `rotate(${JG.rot}deg)`; peca.style.left = ""; peca.style.top = ""; return; }
        if (nv === 1) return encaixar(qc, peca);
      } else if (d < tol * k + 6 && !(JG.rot % 360)) return encaixar(qc, peca);
      peca.style.transition = "left .3s ease, top .3s ease"; peca.style.left = ""; peca.style.top = "";
    };
    peca.addEventListener("pointermove", mover); peca.addEventListener("pointerup", soltar); peca.addEventListener("pointercancel", soltar);
  });
  /* ---------- festa de emojis quando acerta ---------- */
  const ALEGRES = ["🎉", "😄", "🥳", "✨", "💜", "⭐", "😍", "🎈", "🙌", "💫"];
  function festa(x, y, n) {
    for (let i = 0; i < (n || 12); i++) {
      const e = document.createElement("i"); e.className = "xf-festa"; e.textContent = ALEGRES[Math.floor(Math.random() * ALEGRES.length)];
      const ang = Math.random() * Math.PI * 2, dist = 70 + Math.random() * 120;
      e.style.left = x + "px"; e.style.top = y + "px";
      e.style.setProperty("--dx", Math.cos(ang) * dist + "px"); e.style.setProperty("--dy", (Math.sin(ang) * dist - 60) + "px");
      e.style.setProperty("--r", (Math.random() * 120 - 60) + "deg"); e.style.fontSize = (18 + Math.random() * 16) + "px";
      document.body.appendChild(e); setTimeout(() => e.remove(), 1300);
    }
    try { navigator.vibrate && navigator.vibrate([20, 40, 20]); } catch (e) { }
  }
  X.festa = festa;
  /* ---------- joguinhos quando ainda não tem vídeo ---------- */
  const JG = { jogo: "qc", cartas: null, viradas: [], pares: 0, bolhas: 0, rot: 0, meta: 4 };
  const EMO_MEM = ["🐶", "🍕", "🚀", "🌈", "🎸", "🍉", "🦄", "⚽", "🌻", "🐙", "🐱", "🍩", "🎨", "🐢", "🍓", "🚲", "🦋", "🎧", "🌵", "🐼", "🍔", "⛵", "🦊", "🎲"];
  /* níveis: cada jogo guarda o seu (neste aparelho) e fica um pouco mais difícil a cada vitória */
  const NIV_K = "cs.xfnivel";
  const nivel = j => { try { return Math.max(1, (JSON.parse(localStorage.getItem(NIV_K) || "{}")[j]) || 1); } catch (e) { return 1; } };
  function subirNivel(j) { try { const o = JSON.parse(localStorage.getItem(NIV_K) || "{}"); o[j] = Math.min(30, (o[j] || 1) + 1); localStorage.setItem(NIV_K, JSON.stringify(o)); } catch (e) { } }
  const paresDoNivel = () => Math.min(10, 3 + nivel("mem"));
  const metaBolhas = () => Math.min(30, 8 + 2 * nivel("bol"));
  const bombas = () => Math.min(4, Math.max(0, nivel("bol") - 2));
  function novasCartas() {
    const n = paresDoNivel();
    /* evita repetir os desenhos da rodada anterior */
    let ult = []; try { ult = JSON.parse(localStorage.getItem("cs.xfmemult") || "[]"); } catch (e) { }
    const mix = l => l.sort(() => Math.random() - 0.5);
    const e = [...mix(EMO_MEM.filter(x => !ult.includes(x))), ...mix(EMO_MEM.filter(x => ult.includes(x)))].slice(0, n);
    try { localStorage.setItem("cs.xfmemult", JSON.stringify(e)); } catch (er) { }
    const l = mix([...e, ...e]);
    JG.cartas = l.map((v, i) => ({ i, v, aberta: false, ok: false })); JG.viradas = []; JG.pares = 0; JG.meta = n;
  }
  function novaRodada() { JG.cartas = null; JG.bolhas = 0; JG.rot = nivel("qc") >= 3 ? [90, 180, 270][Math.floor(Math.random() * 3)] : 0; }
  novaRodada();
  const JOGOS = [["qc", "🧩", "Quebra-cabeça"], ["mem", "🃏", "Memória"], ["bol", "🎈", "Balões"]];
  const jaJogou = () => { try { return localStorage.getItem("cs.xfjogou") === "1"; } catch (e) { return false; } };
  /* acertou tudo: festa, marca que já jogou (os jogos só voltam depois de publicar) e abre a câmera */
  function venceu() {
    subirNivel(JG.jogo); novaRodada();
    try { localStorage.setItem("cs.xfjogou", "1"); } catch (e) { }
    setTimeout(() => { if (X.criarXFlesh) X.criarXFlesh(); setTimeout(repintarJogo, 900); }, 1300);
  }
  function htmlJogo() {
    if (jaJogou()) return `<div class="xf-jg-area xf-jg-so"><button class="xf-jg-cam" data-s="xf-criar-xf" aria-label="Publique um MyFlash para jogar de novo">${I.camera}</button><span class="xf-jg-cad" aria-hidden="true">🎮🔒</span></div>`;
    const k = JOGOS.findIndex(j => j[0] === JG.jogo), prox = JOGOS[(k + 1) % JOGOS.length];
    const troca = `<button class="xf-jg-troca" data-s="xf-jogo" data-v="${prox[0]}" aria-label="Trocar jogo: ${prox[2]}"><span>${prox[1]}</span><i>↻</i></button>`;
    const nv = nivel(JG.jogo), selo = `<span class="xf-jg-nv" aria-label="Nível ${nv}">⭐${nv}</span>`;
    let corpo = "";
    if (JG.jogo === "mem") {
      if (!JG.cartas) novasCartas();
      corpo = `<div class="xf-mem ${JG.cartas.length > 12 ? "xf-mem-g" : ""}">${JG.cartas.map(c => `<button class="xf-carta ${c.aberta || c.ok ? "aberta" : ""} ${c.ok ? "ok" : ""}" data-s="xf-carta" data-v="${c.i}" aria-label="Carta"><span>${c.aberta || c.ok ? c.v : ""}</span></button>`).join("")}</div>
`;
    } else if (JG.jogo === "bol") {
      const nb = nivel("bol"), vel = Math.max(2.2, 5 - 0.35 * (nb - 1)), qb = bombas();
      corpo = `<div class="xf-bol" id="xf-bol">${Array.from({ length: 10 }, (_, i) => `<button class="xf-bolha" data-s="xf-bolha" style="--x:${8 + (i * 9) % 80}%;--d:${(i * 0.7) % 4}s;--t:${(vel + (i % 4) * 0.5).toFixed(2)}s" aria-label="Bolha">${["🎈", "🫧", "🎈", "⭐", "🫧"][i % 5]}</button>`).join("")}${Array.from({ length: qb }, (_, i) => `<button class="xf-bolha xf-bomba" data-s="xf-bomba" style="--x:${15 + (i * 23) % 70}%;--d:${(1.3 + i * 1.1).toFixed(1)}s;--t:${(vel + 0.4).toFixed(2)}s" aria-label="Bomba">💣</button>`).join("")}</div><b class="xf-placar">${JG.bolhas}/${metaBolhas()}</b>`;
    } else corpo = quebraCabeca();
    /* cartão do jogo: em cima o nível e o botão que troca de jogo; embaixo o jogo, centralizado */
    return `<div class="xf-jg"><div class="xf-jg-h">${selo}<span class="xf-jg-nome" aria-hidden="true">${JOGOS[k][1]}</span>${troca}</div><div class="xf-jg-area">${corpo}</div></div>`;
  }
  function repintarJogo() { const v = document.querySelector(".xf-vazio"); if (v) v.innerHTML = htmlJogo(); }
  Object.assign(X.acoes, {
    "xf-jogo": el => { JG.jogo = el.dataset.v; JG.bolhas = 0; JG.viradas = []; repintarJogo(); },
    "xf-mem-novo": () => { novasCartas(); repintarJogo(); },
    "xf-carta": el => {
      const c = JG.cartas && JG.cartas[+el.dataset.v]; if (!c || c.ok || c.aberta || JG.viradas.length >= 2) return;
      c.aberta = true; JG.viradas.push(c); repintarJogo();
      if (JG.viradas.length === 2) {
        const [a, b] = JG.viradas;
        if (a.v === b.v) {
          a.ok = b.ok = true; JG.viradas = []; JG.pares++;
          const fim = JG.pares >= JG.meta;
          const r = el.getBoundingClientRect(); festa(r.left + r.width / 2, r.top + r.height / 2, fim ? 26 : 8);
          setTimeout(repintarJogo, 250); if (fim) venceu();
        } else setTimeout(() => { a.aberta = b.aberta = false; JG.viradas = []; repintarJogo(); }, Math.max(380, 800 - 45 * (nivel("mem") - 1)));
      }
    },
    "xf-bolha": el => {
      const r = el.getBoundingClientRect(); el.classList.add("pop"); el.disabled = true; JG.bolhas++;
      const meta = metaBolhas();
      festa(r.left + r.width / 2, r.top + r.height / 2, JG.bolhas >= meta ? 26 : 5);
      const p = document.querySelector(".xf-placar"); if (p) p.textContent = `${JG.bolhas}/${meta}`;
      /* a bolha volta a subir depois (assim sempre dá para chegar na meta) */
      setTimeout(() => { el.classList.remove("pop"); el.disabled = false; }, 900);
      if (JG.bolhas >= meta) venceu();
    },
    "xf-bomba": el => {
      JG.bolhas = Math.max(0, JG.bolhas - 2); el.classList.add("pop");
      const b = document.getElementById("xf-bol"); if (b) { b.classList.remove("treme"); void b.offsetWidth; b.classList.add("treme"); }
      try { navigator.vibrate && navigator.vibrate(120); } catch (e) { }
      const p = document.querySelector(".xf-placar"); if (p) p.textContent = `${JG.bolhas}/${metaBolhas()}`;
      setTimeout(() => el.classList.remove("pop"), 900);
    }
  });
  /* pausa para jogar no meio do feed (depois do 6º vídeo, ou no fim se houver menos) */
  const POS_JOGO = 6;
  const slideJogo = () => `<section class="xf-it xf-art xf-jogo-it" data-id="art-jogo"><div class="xf-vazio">${htmlJogo()}</div></section>`;
  function desenhar(doTopo) {
    const el = montar(), feed = el.querySelector("#xf-feed"), l = lista();
    el.querySelectorAll("[data-s=xf-modo]").forEach(b => b.setAttribute("aria-pressed", String(!XF.fixo && b.dataset.v === XF.modo)));
    el.querySelector(".xf-modos").hidden = !!XF.fixo; el.querySelector(".xf-x").hidden = !XF.fixo;
    el.querySelector("#xf-mudo").innerHTML = XF.mudo ? I.semSom : I.som;
    el.classList.toggle("fixo", !!XF.fixo);
    if (l == null) { feed.innerHTML = `<div class="xf-vazio"><div class="spin"></div></div>`; return; }
    if (!l.length) {
      pararAtual();
      feed.innerHTML = `<div class="xf-vazio">${htmlJogo()}</div>`; el.classList.add("xf-claro"); document.body.classList.add("cs-xf-claro"); return;
    }
    el.classList.remove("xf-claro"); document.body.classList.remove("cs-xf-claro");
    /* mantém os itens já desenhados (o vídeo não reinicia); só acrescenta os novos */
    const ja = new Map([...feed.querySelectorAll(".xf-it")].map(n => [n.dataset.id, n]));
    const html = [], ordem = [];
    l.forEach((x, i) => {
      if (!XF.fixo && i === POS_JOGO) ordem.push("art-jogo");
      ordem.push(x.id);
      if (!XF.fixo && i > 0 && i % 7 === 0 && destaques.length) { const m = destaques[(i / 7 - 1) % destaques.length]; ordem.splice(ordem.length - 1, 0, "art-" + m.id + "-" + i); }
    });
    if (!XF.fixo && l.length <= POS_JOGO) ordem.push("art-jogo");
    if (doTopo || ordem.length < ja.size || [...ja.keys()].some((k, i) => ordem[i] !== k && !k.startsWith("art-"))) {
      XF.obs.disconnect(); pararAtual();
      feed.innerHTML = l.map((x, i) => (!XF.fixo && i === POS_JOGO ? slideJogo() : "") + (!XF.fixo && i > 0 && i % 7 === 0 && destaques.length ? cartaoArtista(destaques[(i / 7 - 1) % destaques.length], i) : "") + itemHtml(x)).join("")
        + (!XF.fixo && l.length <= POS_JOGO ? slideJogo() : "");
      feed.scrollTop = 0;
      if (XF.fixo && XF.fixo.id) { const n = feed.querySelector(`[data-id="${CSS.escape(XF.fixo.id)}"]`); if (n) feed.scrollTop = n.offsetTop; }
    } else {
      const tem = new Set(ja.keys());
      const frag = l.filter(x => !tem.has(x.id)).map(itemHtml).join("");
      if (frag) feed.insertAdjacentHTML("beforeend", frag);
      /* a pausa para jogar fica depois do 6º vídeo, mesmo quando chegam vídeos novos */
      const g = feed.querySelector('[data-id="art-jogo"]'), vs = [...feed.querySelectorAll(".xf-it:not(.xf-art)")];
      if (g && vs.length > POS_JOGO && vs[POS_JOGO - 1].nextElementSibling !== g) vs[POS_JOGO - 1].after(g);
    }
    feed.querySelectorAll(".xf-it").forEach(n => XF.obs.observe(n));
  }

  /* ---------- tocar o item visível ---------- */
  function pararAtual() {
    cancelAnimationFrame(XF.raf);
    if (XF.video) { try { XF.video.pause(); } catch (e) { } }
    if (XF.aud) { try { XF.aud.pause(); } catch (e) { } XF.aud = null; }
    if (XF.ativo && XF.el) { const n = XF.el.querySelector(`[data-id="${CSS.escape(XF.ativo)}"]`); if (n) n.classList.remove("pausado"); }
    XF.video = null; XF.ativo = null;
  }
  function itemPorId(id) { return lista().find(x => x.id === id) || (XF.fixo && XF.fixo.lista.find(x => x.id === id)); }
  async function ativar(id) {
    if (!XF.visivel || XF.ativo === id) return;
    pararAtual();
    if (id.startsWith("art-")) return;
    const x = itemPorId(id); if (!x) return;
    XF.ativo = id;
    /* ECA Digital: para menores, um ponto de parada a cada 10 vídeos (precisa tocar para continuar) */
    if (SO.eu && SO.eu.menor && !XF.fixo) {
      XF.vistosSessao = (XF.vistosSessao || 0) + 1;
      if (XF.vistosSessao % 10 === 0) {
        setTimeout(() => { pararAtual(); XF.ativo = null; window.abrirSheet(`<div class="sheet-h"><h2>😌 Hora de uma pausa?</h2></div>
          <p class="cs-just">Você já viu ${XF.vistosSessao} vídeos. Que tal descansar um pouco os olhos?</p>
          <button class="btn primary cs-grande" data-s="xf-pausa-sair">Sair do MyFlash</button><button class="btn ghost" data-s="xf-pausa-seguir">Continuar assistindo</button>`); }, 50);
        return;
      }
    }
    const n = XF.el.querySelector(`[data-id="${CSS.escape(id)}"]`), box = n && n.querySelector(".xf-midia");
    verCurtida(x);
    try {
      const blob = await F.baixar("xflesh", x.id, "partes", x.mime || (x.tipo === "video" ? "video/webm" : "image/jpeg"));
      if (XF.ativo !== id || !box) return;
      let u = XF.urls.get(id); if (!u) { u = URL.createObjectURL(blob); XF.urls.set(id, u); limparUrls(); }
      if (x.tipo === "video") {
        let v = box.querySelector("video");
        if (!v) { box.innerHTML = `<video playsinline loop preload="auto" src="${u}"></video>`; v = box.querySelector("video"); }
        XF.video = v; v.muted = XF.mudo || !!x.semSomOriginal; v.volume = x.mus || x.musica ? 0.35 : 1;
        v.currentTime = 0;
        await v.play().catch(e => { if (e && e.name === "NotAllowedError") { XF.mudo = true; v.muted = true; v.play().catch(() => { }); desenharMudo(); } });
      } else if (!box.querySelector("img.full")) box.innerHTML = `<img class="full" src="${u}" alt="">`;
      await tocarMusica(x);
      preCarregar(id);
    } catch (e) { console.warn(e); if (box && XF.ativo === id) box.innerHTML = `<div class="xf-erro">Indisponível</div>`; }
  }
  function limparUrls() { if (XF.urls.size <= 8) return; const [k, u] = XF.urls.entries().next().value; if (k !== XF.ativo) { URL.revokeObjectURL(u); XF.urls.delete(k); const v = XF.el && XF.el.querySelector(`#xfm-${CSS.escape(k)} video`); if (v) v.remove(); } }
  function preCarregar(id) {
    const l = lista(), i = l.findIndex(x => x.id === id), p = l[i + 1];
    if (p) F.baixar("xflesh", p.id, "partes", p.mime || "").catch(() => { });
  }
  async function tocarMusica(x) {
    const id = x.id; let u = null, ini = 0, dur = x.dur || 15;
    try {
      if (x.musica) u = URL.createObjectURL(await F.baixar("xflesh", x.id, "som", x.musicaMime || "audio/webm"));
      else if (x.mus) { u = x.mus.fonte === "chatmil" ? await X.urlMusica({ id: x.mus.id }) : (X.urlLocalMusica ? X.urlLocalMusica(x.mus.url) : x.mus.url); ini = x.mus.inicio || 0; }
    } catch (e) { return; }
    if (!u || XF.ativo !== id) return;
    const a = new Audio(u); XF.aud = a; a.muted = XF.mudo;
    a.addEventListener("loadedmetadata", () => { try { a.currentTime = ini; } catch (e) { } if (XF.ativo === id) a.play().catch(() => { }); }, { once: true });
    a.addEventListener("timeupdate", () => { if (a.currentTime > ini + Math.max(5, dur) + 0.3) { a.currentTime = ini; if (XF.video) XF.video.currentTime = 0; } });
    /* a música repete sempre junto com o vídeo */
    a.addEventListener("ended", () => { if (XF.ativo !== id || XF.aud !== a) return; try { a.currentTime = ini; } catch (e) { } if (!XF.video || !XF.video.paused) a.play().catch(() => { }); });
    const vv = XF.video;
    if (vv) { let ant = vv.currentTime || 0; const sinc = () => { if (XF.aud !== a) return vv.removeEventListener("timeupdate", sinc); if (vv.currentTime + 0.3 < ant) { try { a.currentTime = ini; } catch (e) { } if (!vv.paused) a.play().catch(() => { }); } ant = vv.currentTime; }; vv.addEventListener("timeupdate", sinc); }
    /* karaokê */
    if (x.mus && x.mus.fonte === "chatmil" && X.letraDe) {
      let l = XF.letras.get(x.mus.id); if (!l) { l = await X.letraDe(x.mus.id); XF.letras.set(x.mus.id, l); }
      const box = $(`#xfk-${CSS.escape(id)}`); if (!l.length || !box) return; box.hidden = false;
      const passo = () => {
        if (XF.ativo !== id || XF.aud !== a) return;
        const k = X.karaoke(l, a.currentTime);
        if (k) { box.querySelector(".a").textContent = k.a; box.querySelector(".a").style.setProperty("--f", (k.f * 100).toFixed(1) + "%"); box.querySelector(".b").textContent = k.b; }
        XF.raf = requestAnimationFrame(passo);
      };
      passo();
    }
  }
  function alternarPausa() {
    const n = XF.ativo && XF.el.querySelector(`[data-id="${CSS.escape(XF.ativo)}"]`); if (!n) return;
    const pausar = !n.classList.contains("pausado"); n.classList.toggle("pausado", pausar);
    if (XF.video) pausar ? XF.video.pause() : XF.video.play().catch(() => { });
    if (XF.aud) pausar ? XF.aud.pause() : XF.aud.play().catch(() => { });
  }
  function desenharMudo() { const b = $("#xf-mudo"); if (b) b.innerHTML = XF.mudo ? I.semSom : I.som; }
  function coracaoGrande(it, e) {
    const h = document.createElement("i"); h.className = "xf-boom"; h.innerHTML = I.coracao;
    const r = it.getBoundingClientRect(); h.style.left = (e.clientX - r.left) + "px"; h.style.top = (e.clientY - r.top) + "px";
    it.appendChild(h); setTimeout(() => h.remove(), 800);
    try { navigator.vibrate && navigator.vibrate(18); } catch (er) { }
  }

  /* ---------- mostrar/esconder com a aba ---------- */
  X.tabViews.xflesh = () => `<div class="xf-lugar"></div>`;
  X.depois.push(t => {
    const ver = !!(SO.user && SO.eu && !t && SO.tab === "xflesh" && !document.body.classList.contains("cs-sem-nav") && !document.querySelector(".cs-flc,.cs-flv,#cs-idade-cam"));
    document.body.classList.toggle("cs-xf", ver);
    if (ver) {
      const el = montar(); el.hidden = false; posicionar();
      if (!XF.visivel) {
        XF.visivel = true;
        const vazio = !(XF[XF.modo] || []).length;
        if (!XF.fixo && (XF[XF.modo] == null || Date.now() - XF.em > (vazio ? 20e3 : 600e3))) carregar(false); else desenhar(false);
        if (X.musicasChatMil) X.musicasChatMil("").then(l => { destaques = l.filter(m => m.nivel >= 3).slice(0, 6); }).catch(() => { });
        setTimeout(() => { const f = XF.el.querySelector("#xf-feed"), n = [...f.querySelectorAll(".xf-it")].find(n => Math.abs(n.offsetTop - f.scrollTop) < 40); if (n) ativar(n.dataset.id); }, 60);
      }
    } else if (XF.visivel || (XF.el && !XF.el.hidden)) {
      XF.visivel = false; pararAtual(); if (XF.el) XF.el.hidden = true;
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pararAtual(); else if (XF.visivel) { const f = XF.el.querySelector("#xf-feed"), n = [...f.querySelectorAll(".xf-it")].find(n => Math.abs(n.offsetTop - f.scrollTop) < 40); if (n) ativar(n.dataset.id); } });
  A.fecharXFlesh = () => pararAtual();
  /* tocar de novo na aba MyFlash: volta ao topo e atualiza */
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('[data-st="xflesh"]');
    if (!b || SO.tab !== "xflesh" || !XF.visivel || topo()) return;
    XF.fixo = null; pararAtual(); carregar(false);
  }, true);

  /* ---------- curtir, comentar, compartilhar ---------- */
  function verCurtida(x) {
    if (XF.curti.has(x.id)) return;
    XF.curti.set(x.id, false);
    fb.getDoc(D("xflesh", x.id, "curtidas", eu())).then(s => { if (s.exists()) { XF.curti.set(x.id, true); atualizarItem(x); } }).catch(() => { });
  }
  function atualizarItem(x) {
    const n = XF.el && XF.el.querySelector(`[data-id="${CSS.escape(x.id)}"]`); if (!n) return;
    const on = !!XF.curti.get(x.id), b = n.querySelector("[data-s=xf-curtir]");
    if (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.querySelector("span").textContent = fmt(x.nCurt || 0); }
    const c = n.querySelector("[data-s=xf-coment] span"); if (c) c.textContent = fmt(x.nComent || 0);
    const s = n.querySelector("[data-s=xf-compart] span"); if (s) s.textContent = fmt(x.nComp || 0);
  }
  async function curtir(id) {
    const x = itemPorId(id); if (!x) return;
    const on = !XF.curti.get(id); XF.curti.set(id, on); x.nCurt = Math.max(0, (x.nCurt || 0) + (on ? 1 : -1)); atualizarItem(x);
    if (on) { const b = XF.el.querySelector(`[data-id="${CSS.escape(id)}"] [data-s=xf-curtir]`); if (b) { b.classList.remove("pulo"); void b.offsetWidth; b.classList.add("pulo"); } }
    try {
      const b = fb.writeBatch(A.db);
      if (on) b.set(D("xflesh", id, "curtidas", eu()), { em: TS() }); else b.delete(D("xflesh", id, "curtidas", eu()));
      b.update(D("xflesh", id), { nCurt: fb.increment(on ? 1 : -1) });
      await b.commit();
    } catch (e) { console.warn(e); XF.curti.set(id, !on); x.nCurt = Math.max(0, (x.nCurt || 0) + (on ? -1 : 1)); atualizarItem(x); }
  }
  async function sheetComent(id) {
    const x = itemPorId(id); if (!x) return;
    const jaAberto = !!$("#xf-cl");
    if (!jaAberto) {
      window.abrirSheet(`<div class="xf-cl" id="xf-cl"><div class="spin"></div></div>
      <form class="xf-cf" id="xf-f-com" data-id="${esc(id)}"><input class="in" id="xf-com" maxlength="500" placeholder="Comentar…" autocomplete="off"><button class="btn primary" aria-label="Enviar">${I.enviar}</button></form>`);
      /* comentários por cima da publicação, sem cobrir a imagem: só o texto tem fundo */
      const sc = document.querySelector("#layer .scrim"); if (sc) sc.classList.add("xf-scrim-com");
    }
    try {
      const s = await fb.getDocs(fb.query(C("xflesh", id, "coments"), fb.orderBy("em", "desc"), fb.limit(80)));
      const l = s.docs.map(d => ({ id: d.id, ...A.dadosDe(d) })).filter(c => !SO.bloqueados.has(c.autor) && !(window.CS_MOD && CS_MOD.esconder("comentario", c.id, c.autor)));
      const el = $("#xf-cl"); if (!el) return;
      el.innerHTML = l.length ? l.map(c => { const p = P(c.autor); return `<div class="xf-c">${av(p, 34, c.autor)}<div><b>@${esc(p.usuario || p.nome || "")}</b><p>${esc(c.texto)}</p></div>${c.autor === eu() || x.dono === eu() ? `<button class="cs-ico-bt" data-s="xf-com-apagar" data-id="${esc(id)}" data-v="${esc(c.id)}" aria-label="Apagar">${I.x}</button>` : ""}</div>`; }).join("") : `<p class="muted cs-centro">Seja o primeiro a comentar.</p>`;
    } catch (e) { const el = $("#xf-cl"); if (el) el.innerHTML = `<p class="muted cs-centro">${esc(msgErro(e))}</p>`; }
  }
  document.addEventListener("submit", async e => {
    if (e.target.id !== "xf-f-com") return; e.preventDefault();
    const id = e.target.dataset.id, inp = $("#xf-com"), t0 = (inp.value || "").trim(); if (!t0) return;
    if (ofensivo(t0)) return toast("Comentário não enviado: tem palavras ofensivas.");
    const sg = window.SOC_EXTRAS.seguranca ? window.SOC_EXTRAS.seguranca(t0) : { texto: t0 }; if (sg.bloqueio) return toast(sg.bloqueio);
    const x = itemPorId(id);
    try {
      const b = fb.writeBatch(A.db);
      b.set(fb.doc(C("xflesh", id, "coments")), { autor: eu(), texto: sg.texto.slice(0, 500), em: TS() });
      b.update(D("xflesh", id), { nComent: fb.increment(1) });
      await b.commit(); inp.value = "";
      if (x) { x.nComent = (x.nComent || 0) + 1; atualizarItem(x); }
      sheetComent(id);
    } catch (er) { toast(msgErro(er)); }
  });
  async function contarCompart(id) {
    const x = itemPorId(id), k = "cs.xfc." + eu(), m = lerLS(k, {}); if (m[id]) return;
    try {
      const b = fb.writeBatch(A.db);
      b.set(D("xflesh", id, "compart", eu()), { em: TS() });
      b.update(D("xflesh", id), { nComp: fb.increment(1) });
      await b.commit(); if (x) { x.nComp = (x.nComp || 0) + 1; atualizarItem(x); }
    } catch (e) { }
    m[id] = 1; const ks = Object.keys(m); if (ks.length > 500) delete m[ks[0]]; gravarLS(k, m);
    if (x && x.mus && x.mus.fonte === "chatmil" && X.contarCompartMusica) X.contarCompartMusica(x.mus.id);
  }
  const textoXF = x => `🎬 MyFlash de @${(P(x.dono).usuario || P(x.dono).nome || "")}${x.legenda ? ": " + x.legenda.slice(0, 80) : ""} — no FlashPapo`;

  Object.assign(X.acoes, {
    "xf-modo": el => { if (XF.modo === el.dataset.v) return; XF.modo = el.dataset.v; pararAtual(); if (XF[XF.modo] == null) { desenhar(true); carregar(false); } else desenhar(true); setTimeout(() => { const n = XF.el.querySelector(".xf-it"); if (n) ativar(n.dataset.id); }, 60); },
    "xf-mudo": () => {
      XF.mudo = !XF.mudo;
      if (XF.video) { const x = itemPorId(XF.ativo); XF.video.muted = XF.mudo || !!(x && x.semSomOriginal); if (!XF.mudo) XF.video.play().catch(() => { }); }
      if (XF.aud) { XF.aud.muted = XF.mudo; if (!XF.mudo) XF.aud.play().catch(() => { }); }
      desenharMudo();
    },
    "xf-criar": () => window.abrirSheet(`<div class="sheet-h"><h2>Criar</h2></div><div class="cs-menu">
      <button data-s="xf-criar-xf">${K.xflesh}<span><b>MyFlash</b></span></button>
      <button data-s="xf-criar-fl">${I.camera}<span><b>Flash</b></span></button>
      <button data-s="xf-criar-live">${I.aovivo}<span><b>Ao vivo</b></span></button></div>`),
    "xf-criar-live": () => { window.fecharSheet(); const a = X.acoes["lv-iniciar"]; if (a) a(); },
    "xf-ver-lives": () => {
      const l = (X.aoVivo && X.aoVivo.ativos ? X.aoVivo.ativos() : []);
      if (l.length === 1) { const a = X.acoes["lv-assistir"]; if (a) a({ dataset: { id: l[0].id } }); return; }
      window.abrirSheet(`<div class="sheet-h"><h2>Ao vivo</h2></div><div class="xf-lives-lista">${document.getElementById("xf-lives") ? document.getElementById("xf-lives").innerHTML : ""}</div>`);
    },
    "xf-criar-xf": () => { window.fecharSheet(); if (X.criarXFlesh) X.criarXFlesh(); },
    "xf-criar-fl": () => { window.fecharSheet(); if (X.criarFlash) X.criarFlash(); },
    "xf-curtir": el => curtir(el.dataset.id),
    "xf-coment": el => sheetComent(el.dataset.id),
    "xf-pausa-sair": () => { window.fecharSheet(); SO.tab = "conversas"; A.lembrarTab(); pintar(); },
    "xf-pausa-seguir": () => { window.fecharSheet(); const f = XF.el && XF.el.querySelector("#xf-feed"), n = f && [...f.querySelectorAll(".xf-it")].find(n => Math.abs(n.offsetTop - f.scrollTop) < 40); if (n) ativar(n.dataset.id); },
    "xf-com-apagar": async el => {
      const id = el.dataset.id, x = itemPorId(id);
      try { const b = fb.writeBatch(A.db); b.delete(D("xflesh", id, "coments", el.dataset.v)); b.update(D("xflesh", id), { nComent: fb.increment(-1) }); await b.commit(); if (x) { x.nComent = Math.max(0, (x.nComent || 0) - 1); atualizarItem(x); } sheetComent(id); }
      catch (e) { toast(msgErro(e)); }
    },
    "xf-compart": el => {
      const x = itemPorId(el.dataset.id); if (!x) return;
      window.abrirSheet(`<div class="sheet-h"><h2>Compartilhar</h2></div><div class="cs-menu">
        <button data-s="xf-c-conversa" data-id="${esc(x.id)}">${K.chat}<span><b>Enviar em uma conversa</b></span></button>
        <button data-s="xf-c-fora" data-id="${esc(x.id)}">${K.share}<span><b>Outros apps</b></span></button>
        ${x.dono !== eu() ? `<button class="perigo" data-s="denunciar" data-tipo="xflesh" data-uid="${esc(x.dono)}" data-id="${esc(x.id)}">${K.flag}<span><b>Denunciar</b></span></button>` : ""}</div>`);
    },
    "xf-c-conversa": el => { const x = itemPorId(el.dataset.id); window.fecharSheet(); if (!x) return; contarCompart(x.id); if (X.escolherConversa) X.escolherConversa(textoXF(x)); },
    "xf-c-fora": async el => {
      const x = itemPorId(el.dataset.id); window.fecharSheet(); if (!x) return;
      const t = textoXF(x) + " · https://senoveducacional.github.io/senov-provas/";
      try { if (navigator.share) { await navigator.share({ title: "MyFlash", text: t }); contarCompart(x.id); return; } } catch (e) { return; }
      A.copiar(t); contarCompart(x.id); toast("Copiado.");
    },
    "xf-seguir": async (el, ev) => { if (ev) { ev.stopPropagation(); } const uid = el.dataset.id; if (SO.seguindo.has(uid)) return; await A.seguir(uid); SO.seguindo.add(uid); el.remove(); toast("Seguindo " + (P(uid).nome || "")); },
    "xf-musica": el => {
      const x = itemPorId(el.dataset.id), m = x && x.mus; if (!m) return;
      if (m.fonte === "chatmil") { pararAtual(); return abrirTela({ v: "faixa", id: m.id }); }
      window.abrirSheet(`<div class="sheet-h"><h2>${esc(m.titulo)}</h2></div><p class="muted">${esc(m.artista)}${m.lic ? " · " + esc(m.lic) : ""}</p>
        <button class="btn primary cs-grande" data-s="xf-usar-livre" data-id="${esc(x.id)}">${I.camera} Usar esta música</button>
        ${m.link ? `<button class="btn ghost" data-s="xf-mus-link" data-v="${esc(m.link)}">Créditos</button>` : ""}`);
    },
    "xf-usar-livre": el => { const x = itemPorId(el.dataset.id); window.fecharSheet(); if (x && x.mus && X.criarXFlesh) X.criarXFlesh({ ...x.mus }); },
    "xf-mus-link": el => { window.fecharSheet(); if (A.abrirLink) A.abrirLink(el.dataset.v); },
    "fx-usar-id": el => { if (X.criarXFlesh && X.musicasChatMil) X.musicasChatMil("").then(l => { const m = l.find(z => z.id === el.dataset.id); X.criarXFlesh(m || null); }); },
    "xf-menu": el => {
      const x = itemPorId(el.dataset.id); if (!x || x.dono !== eu()) return;
      window.abrirSheet(`<div class="sheet-h"><h2>Seu MyFlash</h2></div><div class="cs-menu">
        <button class="perigo" data-s="xf-apagar" data-id="${esc(x.id)}">${K.lixo}<span><b>Apagar</b></span></button></div>`);
    },
    "xf-apagar": async el => {
      const id = el.dataset.id; window.fecharSheet(); pararAtual();
      try {
        for (const sub of ["coments", "curtidas", "compart"]) { try { const s = await fb.getDocs(C("xflesh", id, sub)); await Promise.all(s.docs.filter(d => sub !== "coments" || true).map(d => fb.deleteDoc(d.ref).catch(() => { }))); } catch (e) { } }
        await F.apagarTudo("xflesh", id);
        ["pv", "seg"].forEach(k => { if (XF[k]) XF[k] = XF[k].filter(x => x.id !== id); });
        if (XF.fixo) XF.fixo.lista = XF.fixo.lista.filter(x => x.id !== id);
        /* apagou o que publicou: os jogos voltam a ficar trancados até publicar de novo */
        try { localStorage.setItem("cs.xfjogou", "1"); } catch (e) { }
        desenhar(true); toast("Apagado.");
      } catch (e) { toast(msgErro(e)); }
    },
    /* da página da faixa: abre os vídeos dessa música em tela cheia */
    "xf-abrir-lista": el => {
      const l = X.faixaVideos ? X.faixaVideos(el.dataset.v) : []; if (!l.length) return;
      XF.fixo = { lista: l.slice(), id: el.dataset.id };
      const n = SO.pilha.length; SO.tab = "xflesh"; A.lembrarTab && A.lembrarTab();
      XF.visivel = false; if (n) { try { history.go(-n); } catch (e) { SO.pilha = []; pintar(); } } else pintar();
      desenhar(true);
    },
    "xf-sair-fixo": () => { XF.fixo = null; pararAtual(); desenhar(true); XF.visivel = false; pintar(); }
  });
  /* aba MyFlash no perfil: grade 3 colunas com as miniaturas */
  const DOPERFIL = new Map();
  function xfDoPerfil(uid) {
    if (DOPERFIL.has(uid)) return DOPERFIL.get(uid);
    DOPERFIL.set(uid, null);
    fb.getDocs(fb.query(C("xflesh"), fb.where("dono", "==", uid), fb.limit(60))).then(s => { DOPERFIL.set(uid, s.docs.map(doc2x).sort((a, b) => (b.criado || 0) - (a.criado || 0))); pintar(); })
      .catch(() => DOPERFIL.set(uid, []));
    return null;
  }
  X.perfilAbas.push({ k: "xf", n: "MyFlash", i: K.xflesh, view: (uid, meu) => {
    const l = xfDoPerfil(uid);
    if (l == null) return `<div class="cs-carr"><div class="spin"></div></div>`;
    if (!l.length) return `<div class="cs-pf-vazio">${K.xflesh}<span>${meu ? "Nenhum MyFlash ainda" : "Nada por aqui ainda"}</span>${meu ? `<button class="btn primary" data-s="xf-criar">Criar MyFlash</button>` : ""}</div>`;
    return `<div class="xf-grade">${l.map(x => `<button class="xf-gi" data-s="xf-abrir-perfil" data-id="${esc(x.id)}" data-v="${esc(uid)}">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy">` : ""}<small>${I.coracao} ${fmt(x.nCurt || 0)}</small></button>`).join("")}</div>`;
  } });
  X.acoes["xf-abrir-perfil"] = el => {
    const l = DOPERFIL.get(el.dataset.v) || []; if (!l.length) return;
    XF.fixo = { lista: l.slice(), id: el.dataset.id };
    const n = SO.pilha.length; SO.tab = "xflesh"; A.lembrarTab && A.lembrarTab();
    XF.visivel = false; if (n) { try { history.go(-n); } catch (e) { SO.pilha = []; pintar(); } } else pintar();
    desenhar(true);
  };
  /* publicado agora: entra no topo do "Para você" e a aba abre nele */
  X.xfleshPublicado = f => {
    XF.pv = [f, ...(XF.pv || []).filter(x => x.id !== f.id)]; XF.modo = "pv"; XF.fixo = null;
    SO.tab = "xflesh"; A.lembrarTab && A.lembrarTab(); XF.visivel = false; pintar(); desenhar(true);
  };

  const css = document.createElement("style");
  css.textContent = `
.xf{position:fixed;top:0;left:0;right:0;bottom:64px;z-index:25;background:#000;color:#fff}
.xf[hidden]{display:none}
body.cs-xf{background:#000}body.cs-xf .nav{background:#000;border-top-color:#1f1f1f}body.cs-xf .nav button{color:rgba(255,255,255,.72)}
body.cs-xf .nav button[aria-current="page"]{color:#fff}body.cs-xf .nav button[aria-current="page"] .ico{background:rgba(255,255,255,.14)}
body.cs-xf main{visibility:hidden}
.xf-top{position:absolute;top:0;left:0;right:0;z-index:3;display:flex;align-items:center;justify-content:center;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px;background:linear-gradient(rgba(0,0,0,.45),transparent);pointer-events:none}
.xf-top>*{pointer-events:auto}
.xf-modos{display:flex;gap:6px;background:rgba(255,255,255,.14);border-radius:999px;padding:3px}.xf-modos[hidden]{display:none}
.xf-modos button{border:0;background:none;color:rgba(255,255,255,.75);width:38px;height:32px;border-radius:999px;display:grid;place-items:center;cursor:pointer}
.xf-modos button svg{width:20px;height:20px}
.xf-modos button[aria-pressed="true"]{background:#fff;color:#14121F}
.xf-esp{flex:1}
.xf-tit{margin:0 2px 0 6px;color:#fff;pointer-events:none}
.xf.xf-claro{background:var(--bg);color:var(--ink)}
.xf.xf-claro .xf-top{background:none}
.xf.xf-claro .xf-tit,.xf.xf-claro .xf-tbt{color:var(--ink)}
.xf.xf-claro .xf-modos{background:var(--surface-2)}.xf.xf-claro .xf-modos button{color:var(--muted)}.xf.xf-claro .xf-modos button[aria-pressed="true"]{background:var(--primary);color:#fff}
body.cs-xf.cs-xf-claro{background:var(--bg)}body.cs-xf.cs-xf-claro .nav{background:var(--surface);border-top-color:var(--line)}body.cs-xf.cs-xf-claro .nav button{color:var(--muted)}
body.cs-xf.cs-xf-claro .nav button[aria-current="page"]{color:var(--primary)}body.cs-xf.cs-xf-claro .nav button[aria-current="page"] .ico{background:var(--primary-soft)}
.xf-qc{position:relative;width:240px;height:330px;margin:0 auto;touch-action:none}
.xf-festa{position:fixed;z-index:400;pointer-events:none;font-style:normal;transform:translate(-50%,-50%);animation:xfFesta 1.2s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes xfFesta{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}15%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--r)) scale(1.1)}}
.xf-jogos{display:flex;gap:10px;justify-content:center;margin-bottom:6px}
.xf-jogos button{width:46px;height:46px;border-radius:50%;border:1.5px solid rgba(176,38,255,.25);background:rgba(255,255,255,.7);font-size:1.35rem;cursor:pointer;display:grid;place-items:center}
.xf-jogos button[aria-pressed="true"]{background:linear-gradient(135deg,#FF3D7F,#B026FF);border-color:transparent;box-shadow:0 6px 16px rgba(176,38,255,.3)}
.xf-mem{display:grid;grid-template-columns:repeat(4,70px);gap:12px;justify-content:center}
.xf-carta{width:70px;height:92px;border-radius:14px;border:0;cursor:pointer;background:linear-gradient(135deg,#FF3D7F,#B026FF);box-shadow:0 6px 14px rgba(176,38,255,.25);font-size:1.9rem;display:grid;place-items:center;transition:transform .25s}
.xf-carta.aberta{background:#fff;transform:rotateY(0) scale(1.03);box-shadow:0 4px 12px rgba(0,0,0,.12)}.xf-carta.ok{opacity:.55;transform:scale(.94)}
.xf-denovo{margin-top:14px;width:48px;height:48px;border-radius:50%;border:0;background:linear-gradient(135deg,#FF3D7F,#B026FF);color:#fff;font-size:1.4rem;cursor:pointer}
.xf-bol{position:relative;width:100%;height:100%;min-height:280px;margin:0 auto;overflow:hidden;border-radius:24px;background:linear-gradient(180deg,rgba(176,38,255,.08),rgba(255,61,127,.08))}
.xf-bolha{position:absolute;left:var(--x);bottom:-60px;width:52px;height:52px;border:0;background:none;font-size:2.2rem;cursor:pointer;animation:xfSobe var(--t) linear var(--d) infinite}
.xf-bolha.pop{animation:none;opacity:0;transform:scale(1.6);transition:all .2s}
@keyframes xfSobe{0%{transform:translateY(0) translateX(0)}50%{transform:translateY(-220px) translateX(14px)}100%{transform:translateY(-460px) translateX(-10px)}}
.xf-jg-area>.xf-bol{flex:1 1 auto;height:auto}
.xf-placar{position:absolute;top:10px;right:14px;font-size:1.2rem;color:#B026FF;pointer-events:none}
.xf-qc-logo{position:absolute;left:10px;top:0;width:220px;height:220px;filter:drop-shadow(0 10px 24px rgba(176,38,255,.28))}
.xf-qc-vaga{fill:rgba(255,255,255,.88);stroke:#fff;stroke-width:2.5;stroke-dasharray:5 4}
.xf-qc-peca{position:absolute;left:120px;top:282px;width:74px;height:74px;margin:-37px 0 0 -37px;border:0;background:none;padding:0;cursor:grab;touch-action:none;filter:drop-shadow(0 6px 14px rgba(20,18,31,.28));animation:xfQc 1.8s ease-in-out infinite}
.xf-qc-peca svg{width:100%;height:100%}
.xf-qc-peca svg path:first-child{fill:url(#xfqg)}.xf-qc-peca svg path:last-child{fill:#fff}
.xf-qc.ok .xf-qc-peca{animation:none;transform:scale(1.08)}.xf-qc.ok .xf-qc-vaga{opacity:0}
@keyframes xfQc{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.xf-tbt,.xf-x{position:absolute;right:10px;top:calc(6px + env(safe-area-inset-top,0px));width:40px;height:40px;border:0;border-radius:50%;background:rgba(0,0,0,.3);color:#fff;display:grid;place-items:center;cursor:pointer}
.xf-x{left:10px;right:auto}.xf-x[hidden]{display:none}
.xf-tbt svg,.xf-x svg{width:22px;height:22px}
.xf-top .xf-tbt{position:static;width:34px;height:34px;margin-left:6px;background:rgba(0,0,0,.25)}.xf-top .xf-tbt svg{width:19px;height:19px}
.xf.xf-claro .xf-tbt{display:none}
.xf-feed{position:absolute;inset:0;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}
.xf-feed::-webkit-scrollbar{display:none}
.xf-it{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:#000}
.xf-fundo{position:absolute;inset:-20px;background-size:cover;background-position:center;filter:blur(24px) brightness(.45);transform:scale(1.1)}
.xf-midia{position:absolute;inset:0;display:grid;place-items:center}
.xf-midia img,.xf-midia video{width:100%;height:100%;object-fit:contain}
.xf-midia video{position:relative;z-index:1}
.xf-pausa{position:absolute;inset:0;display:none;place-items:center;z-index:2;pointer-events:none}.xf-pausa svg{width:72px;height:72px;opacity:.7}
.xf-it.pausado .xf-pausa{display:grid}
.xf-erro{color:rgba(255,255,255,.7);font-weight:700}
.xf-rail{position:absolute;right:8px;bottom:22px;z-index:3;display:flex;flex-direction:column;align-items:center;gap:16px}
.xf-av{position:relative;border:0;background:none;padding:0;cursor:pointer;margin-bottom:6px}
.xf-av .cs-av{box-shadow:0 0 0 2px #fff}
.xf-av i{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);width:20px;height:20px;border-radius:50%;background:#FF2D55;color:#fff;display:grid;place-items:center}.xf-av i svg{width:13px;height:13px}
.xf-b{border:0;background:none;color:#fff;display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-weight:800;font-size:.78rem;cursor:pointer;padding:0;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.xf-b svg{width:34px;height:34px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.xf-b.on{color:#FF2D55}.xf-b.on svg{fill:currentColor}
.xf-b.pulo svg{animation:xfpulo .35s ease}@keyframes xfpulo{50%{transform:scale(1.3)}}
.xf-disco{width:48px;height:48px;border-radius:50%;border:0;padding:8px;background:repeating-radial-gradient(circle,#111 0 2px,#222 2px 4px);display:grid;place-items:center;animation:fxgira2 5s linear infinite;cursor:pointer}
.xf-disco svg{width:20px;height:20px;color:#fff}
.xf-disco-c{width:100%;height:100%;border-radius:50%;object-fit:cover}
@keyframes fxgira2{to{transform:rotate(360deg)}}
.xf-it.pausado .xf-disco{animation-play-state:paused}
.xf-info{position:absolute;left:12px;right:84px;bottom:18px;z-index:3;display:flex;flex-direction:column;gap:6px;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.xf-nome{border:0;background:none;color:#fff;font:inherit;font-weight:800;font-size:1rem;padding:0;text-align:left;cursor:pointer;align-self:flex-start}
.xf-leg{margin:0;font-size:.92rem;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.xf-mus{display:flex;align-items:center;gap:6px;border:0;background:none;color:#fff;font:inherit;font-size:.86rem;padding:0;cursor:pointer;max-width:100%;overflow:hidden}
.xf-mus svg{width:16px;height:16px;flex:none}
.xf-mus>span{overflow:hidden;white-space:nowrap;flex:1;min-width:0;display:flex}.xf-mus>span>span{flex:none;padding-right:40px;animation:xfmarq 9s linear infinite}
@keyframes xfmarq{from{transform:translateX(0)}to{transform:translateX(-100%)}}
.xf-kar{position:absolute;left:16px;right:84px;top:28%;z-index:3;display:flex;flex-direction:column;gap:6px;text-align:center;pointer-events:none}
.xf-kar[hidden]{display:none}
.xf-kar .a{font-size:1.45rem;font-weight:900;line-height:1.2;background:linear-gradient(90deg,#FDE047 var(--f,0%),#fff var(--f,0%));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 3px rgba(0,0,0,.8))}
.xf-kar .b{font-weight:700;opacity:.7;text-shadow:0 1px 3px #000}
.xf-boom{position:absolute;z-index:4;width:110px;height:110px;margin:-55px 0 0 -55px;color:#FF2D55;pointer-events:none;animation:xfboom .8s ease-out forwards}
.xf-boom svg{width:100%;height:100%;fill:currentColor;filter:drop-shadow(0 4px 10px rgba(0,0,0,.4))}
@keyframes xfboom{0%{transform:scale(.3) rotate(-12deg);opacity:0}25%{transform:scale(1.15) rotate(-6deg);opacity:1}60%{transform:scale(1) rotate(0)}100%{transform:scale(1.4) translateY(-60px);opacity:0}}
.xf-criar{position:absolute;right:14px;bottom:auto;top:calc(54px + env(safe-area-inset-top,0px));z-index:3;width:44px;height:44px;border-radius:14px;border:0;background:linear-gradient(135deg,#25F4EE,#FE2C55);color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.35)}
.xf-criar svg{width:24px;height:24px;stroke-width:3}
.xf.fixo .xf-criar{display:none}
.xf-vazio{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:inherit;text-align:center;padding:calc(112px + env(safe-area-inset-top,0px)) 14px 18px;box-sizing:border-box}
.xf-vazio:has(.spin){justify-content:center;padding-top:20px}
.xf-jg{width:min(100%,400px);flex:1 1 auto;max-height:600px;min-height:0;display:flex;flex-direction:column;gap:10px;padding:12px;box-sizing:border-box;border-radius:28px;background:color-mix(in srgb,var(--surface,#fff) 70%,transparent);border:1px solid rgba(176,38,255,.14);box-shadow:0 14px 40px rgba(176,38,255,.12)}
.xf-jogo-it .xf-jg{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.1);box-shadow:none}
.xf-jg-h{display:flex;align-items:center;gap:8px;flex:none}
.xf-jg-nome{flex:1;font-size:1.6rem;line-height:1;text-align:center}
.xf-jg-area{position:relative;width:100%;flex:1 1 auto;min-height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.xf-jg-area.xf-jg-so{flex:none;min-height:0}
.xf-jg-troca{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 12px 0 10px;border-radius:999px;border:0;background:linear-gradient(135deg,#FF3D7F,#B026FF);color:#fff;font:inherit;font-size:1.2rem;box-shadow:0 6px 16px rgba(176,38,255,.3);cursor:pointer;flex:none;min-width:84px;justify-content:center}
.xf-jg-nv{flex:none;min-width:84px;box-sizing:border-box;text-align:center;font-size:.9rem;font-weight:800;color:#B026FF;background:rgba(176,38,255,.1);border-radius:999px;padding:8px 10px}
.xf-jogo-it .xf-jg-nv{color:#E9B8FF;background:rgba(176,38,255,.22)}
.xf-mem.xf-mem-g{grid-template-columns:repeat(5,52px);gap:8px}.xf-mem.xf-mem-g .xf-carta{width:52px;height:66px;font-size:1.5rem}
.xf-bomba{font-size:2rem}
.xf-bol.treme{animation:xfTreme .35s}
@keyframes xfTreme{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.xf-jg-troca i{font-style:normal;font-size:1.05rem;opacity:.9}
.xf-jg-so{justify-content:center;gap:10px}
.xf-jg-cad{font-size:1.3rem;opacity:.75}
.xf-jogo-it{background:linear-gradient(180deg,#14102a,#1d1130)}
.xf-jogo-it .xf-vazio{height:100%;min-height:0}
.xf-jg-cam{width:92px;height:92px;border-radius:50%;border:0;background:linear-gradient(135deg,#25F4EE,#FE2C55);color:#fff;display:grid;place-items:center;box-shadow:0 10px 28px rgba(254,44,85,.35);cursor:pointer}
.xf-jg-cam svg{width:40px;height:40px}
.xf-live-ic{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#FF3D57,#FF2D95)}.xf-live-ic i{width:9px;height:9px;border-radius:50%;background:#fff}
.xf-lives-lista{display:flex;flex-wrap:wrap;gap:14px;padding:6px 4px 14px}
.xf-live-bt[hidden]{display:none!important}
.xf-vazio>svg{width:56px;height:56px;opacity:.8}
.xf-art{display:grid;place-items:center;background:radial-gradient(120% 80% at 20% 10%,#7C3AED,transparent 60%),radial-gradient(120% 80% at 90% 90%,#EC4899,transparent 55%),#0b0b12}
.xf-art-in{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:20px;max-width:360px}
.xf-art-in small{display:flex;align-items:center;gap:6px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;font-size:.72rem;opacity:.9}.xf-art-in small svg{width:14px;height:14px;fill:#FDE047;color:#FDE047}
.xf-art-capa{border:0;padding:0;background:none;cursor:pointer}
.xf-art-img{width:min(64vw,240px);height:min(64vw,240px);border-radius:22px;object-fit:cover;box-shadow:0 20px 50px rgba(0,0,0,.5)}
.xf-art-in h2{margin:4px 0 0;font-size:1.5rem}.xf-art-in p{margin:0;opacity:.85}
.xf-art-bt{background:#fff!important;color:#111!important;border:0!important;width:100%}.xf-art-bt svg{width:20px;height:20px;vertical-align:-4px;margin-right:6px}
.xf-art-ver{color:#fff!important}
.xf-grade{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin:0 -2px}
.xf-gi{position:relative;aspect-ratio:9/16;border:0;padding:0;background:var(--surface-2);overflow:hidden;cursor:pointer;border-radius:6px}
.xf-gi img{width:100%;height:100%;object-fit:cover}
.xf-gi small{position:absolute;left:6px;bottom:6px;color:#fff;font-weight:800;font-size:.74rem;display:flex;align-items:center;gap:3px;text-shadow:0 1px 3px #000}
.xf-gi small svg{width:13px;height:13px;fill:currentColor}
.xf-cl{display:flex;flex-direction:column;gap:12px;max-height:50vh;overflow:auto}
.xf-c{display:flex;gap:10px;align-items:flex-start}.xf-c>div{flex:1;min-width:0}.xf-c b{font-size:.84rem}.xf-c p{margin:2px 0 0;word-wrap:break-word}
.xf-cf{display:flex;gap:8px}.xf-cf .in{flex:1}.xf-cf .btn svg{width:18px;height:18px}
.scrim.xf-scrim-com{background:transparent!important}
.scrim.xf-scrim-com .sheet{background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,.25) 60%,transparent)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;max-height:58vh;padding-top:14px!important;color:#fff}
.scrim.xf-scrim-com .grab{background:rgba(255,255,255,.7)}
.xf-scrim-com .xf-cl{max-height:42vh;gap:8px;-webkit-mask-image:linear-gradient(to bottom,transparent,#000 28px);mask-image:linear-gradient(to bottom,transparent,#000 28px);padding-top:22px;flex-direction:column-reverse}
.xf-scrim-com .xf-c{align-self:flex-start;max-width:88%;background:rgba(0,0,0,.42);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border-radius:18px;padding:6px 10px 6px 6px;gap:8px;align-items:center}
.xf-scrim-com .xf-c b{color:#fff;opacity:.85;font-size:.78rem}.xf-scrim-com .xf-c p{color:#fff;font-size:.92rem;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.xf-scrim-com .xf-c .cs-ico-bt{color:#fff;width:28px;height:28px;flex:none}
.xf-scrim-com .xf-cl>.muted{color:#fff;text-shadow:0 1px 3px #000;align-self:center}
.xf-scrim-com .xf-cf .in{background:rgba(0,0,0,.45);color:#fff;border-color:rgba(255,255,255,.35)}.xf-scrim-com .xf-cf .in::placeholder{color:rgba(255,255,255,.75)}
@media (min-width:900px){.xf{bottom:0}}
`;
  document.head.appendChild(css);
})();
