/* FlashPapo — leis brasileiras no app:
   - Avisos oficiais (alertas, segurança, mudanças nos termos, novidades), enviados pela administração,
     com notificação no celular (ChamadasService) e central de avisos;
   - Termos de Uso versionados, com aceite registrado (LGPD) e resumo do que mudou;
   - ECA Digital (Lei 15.211/2025, "Lei Felca"; Decreto 12.880/2026):
       · conta de 13 a 15 anos vinculada a um responsável (adulto com maioridade confirmada);
       · painel de supervisão do responsável (tempo de uso, limite diário, descanso, contatos adultos,
         mensagens só de quem segue, localização, lives) — sem acesso ao conteúdo das conversas;
       · pausas para menores;
   - Moderação: denúncias, remoção, aviso ao autor (motivo, decisão humana/automática) e recurso;
   - Baixar meus dados (LGPD, portabilidade).
   Depende de social.js. */
(function () {
  "use strict";
  if (!window.SOCIAL || !window.SOCIAL.ext) return;
  const X = window.SOCIAL.ext, A = window.SOCIAL._;
  const { SO, fb, D, C, TS, K, ic, esc, P, av, eu, pintar, abrirTela, toast, msgErro } = A;
  const $ = s => document.querySelector(s);

  /* ---------- versão dos termos (mudou: aumenta a data e atualiza MUDANCAS e termos.html) ---------- */
  const TERMOS_VERSAO = "2026-12-09.2";
  const MUDANCAS = [
    "Moderação automática: com várias denúncias, o conteúdo fica oculto e a conta pode ficar 72 horas sem publicar, até a revisão da equipe. Banimento é sempre decidido por uma pessoa.",
    "Denúncias falsas são proibidas: quem denuncia de má-fé perde o peso das denúncias e pode ser suspenso.",
    "Contas de 13 a 15 anos passam a ser vinculadas a um responsável, que ganha um painel de supervisão (ECA Digital, Lei 15.211/2025).",
    "Menores de 18 anos têm pausas, configurações mais protetivas e a localização nunca é mostrada a outras pessoas.",
    "Denúncias: crimes graves e conteúdo contra crianças têm prioridade. Quem tiver conteúdo removido recebe o motivo e pode recorrer.",
    "O FlashPapo passa a enviar avisos oficiais sobre segurança e mudanças nos termos.",
    "Mais clareza sobre os seus dados (LGPD): o que coletamos, com quem compartilhamos, e como baixar ou excluir."
  ];
  const PADRAO_SUP = { limiteMin: 180, descanso: true, soSeguindo: true, semLocal: true, lives: false, bloq: [] };
  const LIMITES = [0, 30, 60, 90, 120, 180, 240];
  const SITE = "https://senoveducacional.github.io/senov-provas/";

  const I = {
    sino: ic('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
    alerta: ic('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    escudo: ic('<path d="M12 3 5 6v5c0 4.4 3 8.4 7 10 4-1.6 7-5.6 7-10V6z"/><path d="m9 12 2 2 4-4"/>'),
    doc: ic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
    estrela: ic('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    familia: ic('<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M2.5 20c.8-3.6 3-5.5 5.5-5.5s4.7 1.9 5.5 5.5M13.5 20c.5-2.6 1.9-4 3.5-4s3 1.4 3.5 4"/>'),
    relogio: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    lua: ic('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    baixar: ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    martelo: ic('<path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>'),
    compartilhar: ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>')
  };
  const ICONE = { alerta: I.alerta, seguranca: I.escudo, termos: I.doc, novidade: I.estrela, conta: I.martelo };
  const ROTULO = { alerta: "Alerta", seguranca: "Segurança", termos: "Termos de Uso", novidade: "Novidade", conta: "Sua conta" };

  const L = { uid: null, avisos: null, conta: [], termos: undefined, vinc: undefined, resp: [], sup: null, admin: false, un: [], uso: null, ultAdultos: "" };
  const lerLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const ms = t => !t ? 0 : t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : +new Date(t) || 0;
  const dataBR = t => { const d = new Date(ms(t) || Date.now()); return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }); };
  const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const textoRico = t => esc(t || "").replace(/(https:\/\/[^\s<]+)/g, '<a href="#" data-s="link" data-v="$1">$1</a>').replace(/\n/g, "<br>");
  const lidosK = () => "cs.avLidos." + L.uid, mostradosK = () => "cs.avMostrados." + L.uid;
  const lidos = () => new Set(lerLS(lidosK(), []));
  function marcarLido(id) { const s = lidos(); if (s.has(id)) return; s.add(id); gravarLS(lidosK(), [...s].slice(-300)); }

  /* ---------- quem é quem ---------- */
  const passou16 = () => { const v = SO.eu && SO.eu.vira16; return !!v && ms(v) <= Date.now(); };
  const precisaSup = () => !!(SO.eu && SO.eu.sup === true && !passou16());
  const vincAtivo = () => !!(L.vinc && L.vinc.estado === "ativo");
  const supAtiva = () => precisaSup() && vincAtivo();
  const S = () => Object.assign({}, PADRAO_SUP, L.sup || {});
  const publicoOk = a => {
    const p = a.publico || "todos", menor = !!(SO.eu && SO.eu.menor);
    return p === "todos" || (p === "menores" && menor) || (p === "adultos" && !menor) || (p === "responsaveis" && L.resp.some(v => v.estado === "ativo"));
  };
  const avisosVisiveis = () => (L.avisos || []).filter(publicoOk);
  const todos = () => [...avisosVisiveis().map(a => ({ ...a, k: "o" })), ...L.conta.map(a => ({ ...a, k: "c", tipo: "conta" }))].sort((a, b) => ms(b.em) - ms(a.em));
  const naoLidos = () => { if (!L.uid) return 0; const s = lidos(); return todos().filter(a => !s.has(a.k + a.id)).length; };

  /* ---------- ouvir ---------- */
  function parar() { L.un.forEach(f => { try { f(); } catch (e) { } }); L.un = []; }
  X.aoTrocarUsuario.push(() => { parar(); Object.assign(L, { uid: null, avisos: null, conta: [], termos: undefined, vinc: undefined, resp: [], sup: null, admin: false, uso: null, ultAdultos: "" }); });
  function iniciar() {
    const uid = eu(); if (!uid || !SO.eu || L.uid === uid) return;
    L.uid = uid;
    const ok = f => (s) => { try { f(s); } catch (e) { console.warn(e); } pintar(); };
    L.un.push(fb.onSnapshot(fb.query(C("avisos"), fb.orderBy("em", "desc"), fb.limit(30)), ok(s => { L.avisos = s.docs.map(d => ({ id: d.id, ...d.data() })); mostrarImportante(); }), e => console.warn("avisos", e)));
    L.un.push(fb.onSnapshot(fb.query(C("users", uid, "avisosConta"), fb.orderBy("em", "desc"), fb.limit(20)), ok(s => { L.conta = s.docs.map(d => ({ id: d.id, ...d.data() })); }), e => console.warn("avisosConta", e)));
    L.un.push(fb.onSnapshot(D("vinculos", uid), ok(s => { L.vinc = s.exists() ? s.data() : null; ligarSup(); }), () => { L.vinc = null; pintar(); }));
    L.un.push(fb.onSnapshot(fb.query(C("vinculos"), fb.where("responsavel", "==", uid)), ok(s => { L.resp = s.docs.map(d => ({ id: d.id, ...d.data() })); }), e => console.warn("resp", e)));
    fb.getDoc(D("users", uid, "privado", "termos")).then(s => { L.termos = s.exists() ? s.data() : null; pintar(); }).catch(() => { L.termos = null; pintar(); });
    fb.getDoc(D("admins", uid)).then(s => { L.admin = s.exists(); }).catch(() => { });
  }
  let unSup = null;
  function ligarSup() {
    if (!precisaSup() || !vincAtivo()) { if (unSup) { unSup(); unSup = null; L.sup = null; } return; }
    if (unSup) return;
    unSup = fb.onSnapshot(D("supervisao", L.uid), s => { L.sup = s.exists() ? s.data() : {}; aplicarSup(); pintar(); }, () => { L.sup = {}; });
    L.un.push(() => { if (unSup) unSup(); unSup = null; });
    fb.getDoc(D("uso", L.uid)).then(s => { L.uso = s.exists() ? s.data() : {}; }).catch(() => { L.uso = {}; });
  }
  X.depois.push(() => {
    if (!SO.user || !SO.eu) return;
    iniciar();
    /* fez 16 anos: a supervisão obrigatória termina */
    if (SO.eu.sup === true && passou16()) { SO.eu.sup = false; fb.updateDoc(D("users", eu()), { sup: false }).catch(e => console.warn(e)); }
    if (supAtiva()) atualizarAdultos();
  });

  /* ---------- Termos ---------- */
  let termosHtml = null;
  async function textoTermos() {
    if (termosHtml) return termosHtml;
    try { const t = await (await fetch("termos.html", { cache: "no-cache" })).text(); const m = /<main[^>]*>([\s\S]*?)<\/main>/i.exec(t); if (m) termosHtml = m[1]; }
    catch (e) { }
    if (!termosHtml) try { const t = await (await fetch(SITE + "termos.html")).text(); const m = /<main[^>]*>([\s\S]*?)<\/main>/i.exec(t); if (m) termosHtml = m[1]; } catch (e) { }
    return termosHtml || `<p>Não deu para abrir os termos agora. Veja em <a href="#" data-s="link" data-v="${SITE}termos.html">${SITE}termos.html</a>.</p>`;
  }
  async function verTermos() {
    window.abrirSheet(`<div class="sheet-h"><h2>Termos de Uso e Privacidade</h2></div><div class="lg-termos"><div class="spin"></div></div><button class="btn primary" data-s="fechar">Fechar</button>`);
    const h = await textoTermos(); const el = $(".lg-termos"); if (el) el.innerHTML = h.replace(/<h1>[\s\S]*?<\/h1>/, "").replace(/<a href="(https:[^"]+)"/g, '<a href="#" data-s="link" data-v="$1"').replace(/<a href="mailto:[^"]+"/g, "<a");
  }
  async function registrarAceite(origem) {
    const d = { versao: TERMOS_VERSAO, em: TS(), origem: origem || "app" };
    await fb.setDoc(D("users", eu(), "privado", "termos"), d);
    L.termos = d;
  }
  const precisaAceite = () => L.termos !== undefined && (!L.termos || String(L.termos.versao || "") < TERMOS_VERSAO);

  /* ---------- portões (telas que aparecem antes do app) ---------- */
  const sairBt = `<button class="cs-link lg-sair" data-s="sair">Sair da conta</button>`;
  function portaoTermos() {
    return `<div class="cs-pag lg-portao"><div class="lg-ic">${I.doc}</div><h1>Atualizamos os Termos de Uso</h1>
      <p class="cs-just">Para continuar, leia o que mudou:</p>
      <ul class="cs-ul lg-mud">${MUDANCAS.map(m => `<li>${esc(m)}</li>`).join("")}</ul>
      <button class="btn ghost" data-s="lg-ler-termos">${I.doc} Ler os termos completos</button>
      <button class="btn primary cs-grande" data-s="lg-aceitar">Li e concordo</button>
      <button class="cs-link" data-s="lg-nao-aceito">Não concordo</button></div>`;
  }
  function portaoNasc() {
    return `<div class="cs-pag lg-portao"><div class="lg-ic">${I.escudo}</div><h1>Confirme a sua idade</h1>
      <p class="cs-just">A lei brasileira (ECA Digital) pede proteções diferentes para cada idade. Informe a sua data de nascimento uma vez.</p>
      <form class="stack" id="lg-f-nasc"><label class="f" for="lg-nasc">Data de nascimento<input class="in" id="lg-nasc" type="date" max="${hoje()}" required></label>
      <button class="btn primary cs-grande">Confirmar</button></form>${sairBt}</div>`;
  }
  function portaoVinculo() {
    if (L.vinc === undefined) return `<div class="cs-pag lg-portao"><div class="spin"></div></div>`;
    const v = L.vinc, pend = v && v.estado === "pendente", recus = v && v.estado === "recusado", r = v ? P(v.responsavel) : null;
    return `<div class="cs-pag lg-portao"><div class="lg-ic">${I.familia}</div><h1>Vincule o seu responsável</h1>
      <p class="cs-just">Para usar o FlashPapo com 13, 14 ou 15 anos, a lei (ECA Digital) pede que a sua conta seja ligada à conta de um responsável: pai, mãe ou responsável legal. Ele não lê as suas conversas. Ele pode ver o seu tempo de uso e ajudar a manter a sua conta segura.</p>
      ${pend ? `<div class="card flat lg-pend">${av(r, 44, v.responsavel)}<span><b>Aguardando ${esc(r.nome || "o responsável")}</b><small>@${esc(r.usuario || "")} precisa aceitar no FlashPapo dele</small></span></div>` : ""}
      ${recus ? `<p class="aviso">O pedido foi recusado. Peça para outro responsável.</p>` : ""}
      <form class="stack" id="lg-f-vinc"><label class="f" for="lg-resp">${pend ? "Trocar de responsável" : "@usuário do responsável no FlashPapo"}
        <span class="cs-arroba"><span>@</span><input class="in" id="lg-resp" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="usuario"></span></label>
      <button class="btn primary cs-grande">${pend ? "Enviar para este" : "Enviar pedido"}</button></form>
      <button class="btn ghost" data-s="lg-convidar">${I.compartilhar} Convidar o responsável para o FlashPapo</button>${sairBt}</div>`;
  }
  function portaoTempo(motivo) {
    const descanso = motivo === "descanso";
    return `<div class="cs-pag lg-portao"><div class="lg-ic">${descanso ? I.lua : I.relogio}</div><h1>${descanso ? "Hora de descansar" : "O tempo de hoje acabou"}</h1>
      <p class="cs-just">${descanso ? "Entre 22h e 6h o FlashPapo fica pausado (combinado com o seu responsável). Chamadas continuam chegando." : `Você usou o FlashPapo por ${minutosHoje()} minutos hoje, o limite combinado com o seu responsável. Amanhã tem mais! Chamadas continuam chegando.`}</p>
      ${sairBt}</div>`;
  }
  const antesPortao = X.portao;
  X.portao = () => {
    if (!SO.eu) return antesPortao ? antesPortao() : "";
    if (precisaAceite()) return portaoTermos();
    if (SO.eu.menor === true && !SO.eu.idadeOk && !SO.eu.sup) return portaoNasc();
    if (precisaSup() && !vincAtivo()) return portaoVinculo();
    if (supAtiva()) {
      const s = S(), h = new Date().getHours();
      if (s.descanso !== false && (h >= 22 || h < 6)) return portaoTempo("descanso");
      if (s.limiteMin > 0 && minutosHoje() >= s.limiteMin) return portaoTempo("limite");
    }
    return antesPortao ? antesPortao() : "";
  };

  /* ---------- tempo de uso (13 a 15 anos) e pausas (menores de 18) ---------- */
  const USO = { local: lerLS("cs.usoMin", {}), pend: 0, cont: 0, pausaEm: 0 };
  function minutosHoje() { const d = hoje(), srv = (L.uso && L.uso.dias && L.uso.dias[d]) || 0; return Math.max(srv, (USO.local[L.uid + ":" + d] || 0)); }
  setInterval(() => {
    if (document.hidden || !SO.user || !SO.eu || !L.uid) { USO.cont = 0; return; }
    if (SO.eu.menor) {
      USO.cont++;
      /* a cada 45 minutos seguidos: sugestão de pausa */
      if (USO.cont >= 45 && Date.now() - USO.pausaEm > 40 * 60000 && !document.querySelector("#layer .sheet")) {
        USO.cont = 0; USO.pausaEm = Date.now();
        window.abrirSheet(`<div class="sheet-h"><h2>😌 Que tal uma pausa?</h2></div><p class="cs-just">Você está no FlashPapo há 45 minutos seguidos. Levante, beba água, descanse os olhos.</p><button class="btn primary cs-grande" data-s="fechar">Ok</button>`);
      }
    }
    if (!supAtiva()) return;
    const k = L.uid + ":" + hoje(), antes = minutosHoje();
    USO.local[k] = (USO.local[k] || 0) + 1; gravarLS("cs.usoMin", Object.fromEntries(Object.entries(USO.local).slice(-20)));
    USO.pend++;
    if (USO.pend >= 5) { const n = USO.pend; USO.pend = 0; fb.setDoc(D("uso", L.uid), { dias: { [hoje()]: fb.increment(n) }, em: TS() }, { merge: true }).catch(e => { USO.pend += n; console.warn(e); }); }
    const lim = S().limiteMin;
    if (lim > 0 && antes < lim && minutosHoje() >= lim) pintar();
    if (lim > 0 && minutosHoje() === lim - 5) toast("Faltam 5 minutos do seu tempo de hoje.");
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !USO.pend || !supAtiva()) return;
    const n = USO.pend; USO.pend = 0;
    fb.setDoc(D("uso", L.uid), { dias: { [hoje()]: fb.increment(n) }, em: TS() }, { merge: true }).catch(() => { USO.pend += n; });
  });

  /* contatos adultos (só nome e @, sem o conteúdo das conversas) para o responsável */
  let tAdultos = 0;
  function atualizarAdultos() {
    if (Date.now() - tAdultos < 120000) return;
    const m = new Map();
    (SO.chats || []).forEach(c => (c.membros || []).forEach(u => { if (u !== eu() && u !== (L.vinc && L.vinc.responsavel)) { const p = P(u); if (p && p.nome && p.menor !== true) m.set(u, { uid: u, nome: String(p.nome || "").slice(0, 60), usuario: String(p.usuario || "").slice(0, 40), grupo: c.tipo === "grupo" }); } }));
    const l = [...m.values()].slice(0, 60), j = JSON.stringify(l);
    if (j === L.ultAdultos) return;
    tAdultos = Date.now(); L.ultAdultos = j;
    fb.setDoc(D("uso", eu()), { adultos: l, adultosEm: TS() }, { merge: true }).catch(e => console.warn(e));
  }
  /* aplica o que o responsável escolheu */
  function aplicarSup() {
    if (!supAtiva()) return;
    const s = S();
    if (s.soSeguindo !== false && SO.eu.privMsg !== "seguindo") { SO.eu.privMsg = "seguindo"; fb.updateDoc(D("users", eu()), { privMsg: "seguindo" }).catch(() => { }); }
    const antes = new Set(lerLS("cs.supBloq." + L.uid, [])), agora = new Set(s.bloq || []);
    agora.forEach(u => { if (!SO.bloqueados.has(u)) { SO.bloqueados.add(u); fb.setDoc(D("users", eu(), "bloqueados", u), { em: TS(), sup: true }).catch(() => { }); } });
    antes.forEach(u => { if (!agora.has(u)) { SO.bloqueados.delete(u); fb.deleteDoc(D("users", eu(), "bloqueados", u)).catch(() => { }); } });
    gravarLS("cs.supBloq." + L.uid, [...agora]);
  }
  /* transmissão ao vivo: para 13 a 15 anos, só com o responsável permitindo */
  const lvOrig = X.acoes["lv-iniciar"];
  if (lvOrig) X.acoes["lv-iniciar"] = (...a) => { if (supAtiva() && !S().lives) return toast("Transmissões ao vivo dependem da permissão do seu responsável."); return lvOrig(...a); };
  window.CS_SUP = { ativa: supAtiva, permite: k => !supAtiva() || (k === "lives" ? !!S().lives : k === "local" ? !S().semLocal : true) };

  /* ---------- responsável: pedidos e painel ---------- */
  const pendentesResp = () => L.resp.filter(v => v.estado === "pendente");
  const ativosResp = () => L.resp.filter(v => v.estado === "ativo");
  X.avisos.push(() => {
    const p = pendentesResp()[0];
    const banner = p ? `<div class="aviso lg-av">${I.familia}<span><b>@${esc(p.usuarioMenor || "")}</b> pediu para você ser o responsável no FlashPapo.</span><button class="btn sm primary" data-s="lg-resp-ver" data-id="${esc(p.id)}">Ver</button></div>` : "";
    const c = L.conta.find(a => !lidos().has("c" + a.id));
    return banner + (c ? `<div class="aviso lg-av">${I.martelo}<span>${esc(c.titulo || "Aviso sobre a sua conta")}</span><button class="btn sm" data-s="lg-av-abrir" data-k="c" data-id="${esc(c.id)}">Ver</button></div>` : "");
  });
  function sheetPedido(id) {
    const v = L.resp.find(x => x.id === id); if (!v) return;
    const adulto = window.CS_IDADE && CS_IDADE.liberado();
    window.abrirSheet(`<div class="sheet-h"><h2>${I.familia} Ser responsável</h2></div>
      <div class="lg-pend">${av(P(v.menor), 48, v.menor)}<span><b>${esc(v.nomeMenor || P(v.menor).nome || "")}</b><small>@${esc(v.usuarioMenor || "")}</small></span></div>
      <p class="cs-just">Pela lei (ECA Digital), contas de 13 a 15 anos precisam de um responsável. Você vai poder:</p>
      <ul class="cs-ul"><li>ver o tempo de uso e definir um limite por dia;</li>
        <li>ligar o horário de descanso (22h às 6h);</li>
        <li>ver com quais adultos ele conversa e bloquear contatos;</li>
        <li>controlar mensagens, localização e transmissões ao vivo.</li></ul>
      <p class="small muted">Você não vê o conteúdo das conversas.</p>
      ${adulto ? `<label class="cs-aceite" for="lg-sou"><input type="checkbox" id="lg-sou"><span>Sou pai, mãe ou responsável legal desta pessoa.</span></label>
        <button class="btn primary cs-grande" data-s="lg-resp-aceitar" data-id="${esc(id)}">Aceitar</button>`
        : `<p class="aviso">Antes, confirme a sua maioridade (leva 1 minuto, feito no seu celular).</p><button class="btn primary cs-grande" data-s="lg-confirmar-maior">Confirmar maioridade</button>`}
      <button class="btn ghost" data-s="lg-resp-recusar" data-id="${esc(id)}">Recusar</button>`);
  }
  /* painel de supervisão */
  const PN = { menor: null, uso: null, un: null };
  X.views.supervisao = () => {
    const l = ativosResp();
    if (!PN.menor && l.length) PN.menor = l[0].id;
    const v = l.find(x => x.id === PN.menor);
    const topo = `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Supervisão da família</b></header>`;
    if (!v) return topo + `<div class="cs-pag"><div class="cs-pf-vazio">${I.familia}<span>Nenhuma conta vinculada a você.</span></div></div>`;
    if (!PN.un || PN.un.id !== v.id) {
      if (PN.un) PN.un.f();
      PN.uso = null; PN.sup = null;
      const f1 = fb.onSnapshot(D("uso", v.id), s => { PN.uso = s.exists() ? s.data() : {}; pintar(); }, () => { PN.uso = {}; });
      const f2 = fb.onSnapshot(D("supervisao", v.id), s => { PN.sup = s.exists() ? s.data() : null; pintar(); }, () => { });
      PN.un = { id: v.id, f: () => { f1(); f2(); } };
    }
    const s = Object.assign({}, PADRAO_SUP, PN.sup || {}), u = PN.uso || {}, dias = u.dias || {};
    const sem = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); return [k, dias[k] || 0, "DSTQQSS"[d.getDay()]]; });
    const max = Math.max(60, ...sem.map(x => x[1])), hh = m => m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : "") : m + " min";
    const sw = (k, t, sub, on) => `<button class="cs-linha cs-lsw" data-s="lg-sup-sw" data-k="${k}" data-v="${on ? "0" : "1"}" role="switch" aria-checked="${on}"><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span><i class="cs-swv" aria-hidden="true"></i></button>`;
    return topo + `<div class="cs-pag stack">
      ${l.length > 1 ? `<div class="seg">${l.map(x => `<button data-s="lg-sup-menor" data-id="${esc(x.id)}" aria-pressed="${x.id === v.id}">${esc((x.nomeMenor || "").split(" ")[0])}</button>`).join("")}</div>` : ""}
      <div class="card flat lg-pend">${av(P(v.id), 52, v.id)}<span><b>${esc(v.nomeMenor || P(v.id).nome || "")}</b><small>@${esc(v.usuarioMenor || "")} · vinculado desde ${dataBR(v.aceitoEm)}</small></span></div>
      <h2 class="cs-sec">Tempo de uso</h2>
      <div class="card flat"><div class="lg-hoje"><b>${hh(sem[6][1])}</b><small>hoje${s.limiteMin ? " · limite " + hh(s.limiteMin) : ""}</small></div>
        <div class="lg-barras">${sem.map(([k, m, d]) => `<div><i style="height:${Math.round(m / max * 100)}%"></i><small>${d}</small></div>`).join("")}</div></div>
      <div class="cs-menu card flat"><div class="cs-linha"><span><b>Limite por dia</b></span></div>
        <div class="lg-limites">${LIMITES.map(m => `<button data-s="lg-sup-lim" data-v="${m}" aria-pressed="${s.limiteMin === m}">${m ? hh(m) : "Sem limite"}</button>`).join("")}</div>
        ${sw("descanso", "Horário de descanso", "Sem uso entre 22h e 6h", s.descanso !== false)}</div>
      <h2 class="cs-sec">Segurança</h2>
      <div class="cs-menu card flat">
        ${sw("soSeguindo", "Mensagens só de quem segue", "Recomendado", s.soSeguindo !== false)}
        ${sw("semLocal", "Localização desligada", "Ninguém vê onde está", s.semLocal !== false)}
        ${sw("lives", "Pode fazer transmissões ao vivo", "", !!s.lives)}</div>
      <h2 class="cs-sec">Adultos com quem conversa</h2>
      <div class="cs-menu card flat">${(u.adultos || []).length ? u.adultos.map(a => { const b = (s.bloq || []).includes(a.uid);
        return `<div class="cs-linha lg-adulto">${av(P(a.uid), 36, a.uid)}<span><b>${esc(a.nome)}</b><small>@${esc(a.usuario)}${a.grupo ? " · em grupo" : ""}</small></span><button class="btn sm ${b ? "" : "perigo"}" data-s="lg-sup-bloq" data-id="${esc(a.uid)}" data-v="${b ? "0" : "1"}">${b ? "Desbloquear" : "Bloquear"}</button></div>`; }).join("")
        : `<p class="small muted" style="padding:10px 14px">Nenhum adulto nas conversas${u.adultosEm ? "" : " (aparece quando o app dele for aberto)"}.</p>`}</div>
      <p class="small muted cs-just">Você não vê o conteúdo das conversas. Se suspeitar de algo grave, use Denunciar no perfil da pessoa ou procure a SaferNet, o Disque 100 ou a polícia.</p>
      <button class="btn ghost cs-perigo" data-s="lg-sup-desfazer" data-id="${esc(v.id)}">Desfazer o vínculo</button></div>`;
  };
  async function mudarSup(id, patch) {
    try { await fb.setDoc(D("supervisao", id), { ...patch, em: TS() }, { merge: true }); }
    catch (e) { toast(msgErro(e)); }
  }

  /* ---------- avisos oficiais ---------- */
  function abrirAviso(k, id) {
    const a = k === "c" ? L.conta.find(x => x.id === id) : (L.avisos || []).find(x => x.id === id); if (!a) return;
    marcarLido(k + id);
    const tipo = k === "c" ? "conta" : a.tipo;
    let extra = "";
    if (k === "c") {
      extra = `<p class="small muted">Decisão ${a.decisao === "automatica" ? "automática" : "tomada por uma pessoa da equipe"} em ${dataBR(a.em)}.</p>
        ${a.recurso !== false ? (a.recorreu ? `<p class="aviso">Recurso enviado. Você vai receber a resposta aqui.</p>` : `<button class="btn primary cs-grande" data-s="lg-recorrer" data-id="${esc(id)}">Discordo, quero recorrer</button>`) : ""}`;
      if (!a.lido) fb.updateDoc(D("users", eu(), "avisosConta", id), { lido: true }).catch(() => { });
    } else if (tipo === "termos") {
      extra = `<button class="btn primary cs-grande" data-s="lg-ler-termos">${I.doc} Ler os termos completos</button>
        ${a.versao && a.versao > TERMOS_VERSAO ? `<p class="aviso">Atualize o FlashPapo para ver a versão nova dos termos.</p>` : ""}`;
    }
    window.abrirSheet(`<div class="sheet-h"><h2><span class="lg-tag lg-t-${tipo}">${ICONE[tipo] || I.sino} ${ROTULO[tipo] || "Aviso"}</span></h2></div>
      <h3 class="lg-tit">${esc(a.titulo || (k === "c" ? "Aviso sobre a sua conta" : ""))}</h3>
      ${a.motivo ? `<p><b>Motivo:</b> ${esc(a.motivo)}</p>` : ""}
      <div class="cs-just lg-texto">${textoRico(a.texto)}</div><p class="small muted">FlashPapo · ${dataBR(a.em)}</p>
      ${extra}<p class="small muted">Avisos oficiais do FlashPapo nunca pedem senha, código ou pagamento.</p>
      <button class="btn ghost" data-s="fechar">Fechar</button>`);
    pintar();
  }
  /* aviso importante ainda não visto: abre sozinho uma vez */
  function mostrarImportante() {
    if (X.portao() || document.querySelector("#layer .sheet")) return;
    const vistos = new Set(lerLS(mostradosK(), []));
    const a = avisosVisiveis().find(x => x.importante && !vistos.has(x.id) && !lidos().has("o" + x.id) && Date.now() - ms(x.em) < 30 * 864e5);
    if (!a) return;
    vistos.add(a.id); gravarLS(mostradosK(), [...vistos].slice(-100));
    setTimeout(() => abrirAviso("o", a.id), 800);
  }
  X.views.avisos = () => {
    const l = todos(), s = lidos();
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Avisos do FlashPapo</b></header>
      <div class="cs-pag">${l.length ? `<div class="cs-menu card flat lg-lista">${l.map(a => { const t = a.k === "c" ? "conta" : a.tipo, nl = !s.has(a.k + a.id);
        return `<button data-s="lg-av-abrir" data-k="${a.k}" data-id="${esc(a.id)}" class="${nl ? "lg-novo" : ""}"><span class="lg-ico lg-t-${t}">${ICONE[t] || I.sino}</span><span><b>${esc(a.titulo || "Aviso sobre a sua conta")}</b><small>${ROTULO[t] || ""} · ${dataBR(a.em)}</small></span>${nl ? `<i class="lg-ponto"></i>` : K.dir}</button>`; }).join("")}</div>`
        : `<div class="cs-pf-vazio">${I.sino}<span>Nenhum aviso por enquanto.</span></div>`}
        <p class="small muted cs-just" style="margin-top:14px">Aqui chegam os avisos oficiais: segurança, mudanças nos termos e novidades. Avisos oficiais nunca pedem senha, código ou pagamento.</p></div>`;
  };
  X.notificacoes.push({ n: () => naoLidos() + pendentesResp().length });
  { const antes = X.tabViews.notif;
    X.tabViews.notif = () => {
      const base = antes ? antes() : `<div class="cs-cab"><h1>Notificações</h1></div>`;
      const s = lidos(), l = todos().filter(a => !s.has(a.k + a.id)).slice(0, 5), p = pendentesResp();
      if (!l.length && !p.length) return base;
      const sec = `<div class="cs-menu card flat lg-lista">${p.map(v => `<button data-s="lg-resp-ver" data-id="${esc(v.id)}"><span class="lg-ico lg-t-seguranca">${I.familia}</span><span><b>@${esc(v.usuarioMenor || "")} pediu um responsável</b><small>Toque para ver</small></span>${K.dir}</button>`).join("")}
        ${l.map(a => { const t = a.k === "c" ? "conta" : a.tipo; return `<button data-s="lg-av-abrir" data-k="${a.k}" data-id="${esc(a.id)}" class="lg-novo"><span class="lg-ico lg-t-${t}">${ICONE[t] || I.sino}</span><span><b>${esc(a.titulo || "Aviso sobre a sua conta")}</b><small>${ROTULO[t] || ""} · ${dataBR(a.em)}</small></span><i class="lg-ponto"></i></button>`; }).join("")}</div>`;
      return base.replace(/(<div class="cs-cab">[\s\S]*?<\/div>)/, "$1" + sec);
    }; }

  /* ---------- configurações ---------- */
  X.configPriv.push(() => {
    const n = naoLidos(), r = L.resp.length;
    return `<button class="cs-linha" data-s="lg-ver-avisos" style="display:flex;align-items:center;gap:12px;width:100%"><span class="cs-lic">${I.sino}</span><span style="flex:1;text-align:left"><b>Avisos do FlashPapo</b></span>${n ? `<span class="pill d1">${n}</span>` : K.dir}</button>
      ${r ? `<button class="cs-linha" data-s="lg-ver-sup" style="display:flex;align-items:center;gap:12px;width:100%"><span class="cs-lic">${I.familia}</span><span style="flex:1;text-align:left"><b>Supervisão da família</b></span>${pendentesResp().length ? `<span class="pill d1">${pendentesResp().length}</span>` : K.dir}</button>` : ""}
      ${supAtiva() ? `<div class="cs-linha" style="display:flex;align-items:center;gap:12px"><span class="cs-lic">${I.familia}</span><span style="flex:1"><b>Conta supervisionada</b><small>Responsável: ${esc(P(L.vinc.responsavel).nome || "")} · hoje ${minutosHoje()} min${S().limiteMin ? " de " + S().limiteMin : ""}</small></span></div>` : ""}
      <button class="cs-linha" data-s="lg-dados" style="display:flex;align-items:center;gap:12px;width:100%"><span class="cs-lic">${I.baixar}</span><span style="flex:1;text-align:left"><b>Baixar meus dados</b><small>LGPD: cópia dos seus dados</small></span>${K.dir}</button>`;
  });
  X.configExtra.push(() => !L.admin ? "" : `<h2 class="cs-sec">Administração</h2>
    <div class="cs-menu card flat"><button data-s="lg-adm-aviso"><span class="cs-lic">${I.sino}</span><span><b>Enviar aviso oficial</b><small>Alerta, segurança, termos ou novidade</small></span>${K.dir}</button>
      <button data-s="lg-adm-mod"><span class="cs-lic">${I.martelo}</span><span><b>Moderação</b><small>Denúncias e recursos</small></span>${K.dir}</button></div>`);
  function sheetNovoAviso() {
    window.abrirSheet(`<div class="sheet-h"><h2>${I.sino} Aviso oficial</h2></div>
      <form class="stack" id="lg-f-aviso">
        <label class="f" for="lg-av-tipo">Tipo<select class="in" id="lg-av-tipo"><option value="alerta">Alerta</option><option value="seguranca">Segurança</option><option value="termos">Mudança nos Termos de Uso</option><option value="novidade">Novidade</option></select></label>
        <label class="f" for="lg-av-pub">Para quem<select class="in" id="lg-av-pub"><option value="todos">Todos</option><option value="menores">Menores de 18</option><option value="adultos">Maiores de 18</option><option value="responsaveis">Responsáveis</option></select></label>
        <label class="f" for="lg-av-tit">Título<input class="in" id="lg-av-tit" maxlength="120" required></label>
        <label class="f" for="lg-av-tx">Texto<textarea class="in" id="lg-av-tx" rows="6" maxlength="5000" required></textarea></label>
        <label class="cs-aceite" for="lg-av-imp"><input type="checkbox" id="lg-av-imp" checked><span>Importante: notificar no celular e abrir sozinho uma vez</span></label>
        <button class="btn primary cs-grande">Enviar</button></form>`);
  }

  /* ---------- moderação (administração) ---------- */
  const MOD = { den: null, rec: null };
  async function carregarMod() {
    try {
      const [d, r] = await Promise.all([fb.getDocs(fb.query(C("denuncias"), fb.orderBy("em", "desc"), fb.limit(150))), fb.getDocs(fb.query(C("recursos"), fb.orderBy("em", "desc"), fb.limit(60)))]);
      MOD.den = d.docs.map(x => ({ id: x.id, ...x.data() })).filter(x => x.estado !== "resolvida").sort((a, b) => (b.criancas ? 2 : b.grave ? 1 : 0) - (a.criancas ? 2 : a.grave ? 1 : 0) || ms(b.em) - ms(a.em));
      MOD.rec = r.docs.map(x => ({ id: x.id, ...x.data() })).filter(x => x.estado !== "respondido");
    } catch (e) { toast(msgErro(e)); MOD.den = MOD.den || []; MOD.rec = MOD.rec || []; }
    pintar();
  }
  const removivel = d => ["publicacao", "comentario"].includes(d.tipo);
  X.views.moderacao = () => {
    if (MOD.den == null) { carregarMod(); return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Moderação</b></header><div class="cs-pag"><div class="spin"></div></div>`; }
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Moderação</b><button class="cs-ico-bt" data-s="lg-mod-atualizar" aria-label="Atualizar" style="margin-left:auto">↻</button></header>
      <div class="cs-pag stack">
      ${MOD.rec.length ? `<h2 class="cs-sec">Recursos (${MOD.rec.length})</h2>${MOD.rec.map(r => `<div class="card flat lg-den"><b>${esc(P(r.autor).nome || "")}</b> <small>@${esc(P(r.autor).usuario || "")} · ${dataBR(r.em)}</small><p>${esc(r.texto || "")}</p>
        <div class="row"><button class="btn sm" data-s="lg-rec-resp" data-id="${esc(r.id)}" data-v="manter">Manter a decisão</button><button class="btn sm primary" data-s="lg-rec-resp" data-id="${esc(r.id)}" data-v="reverter">Dar razão</button></div></div>`).join("")}` : ""}
      <h2 class="cs-sec">Denúncias abertas (${MOD.den.length})</h2>
      ${MOD.den.length ? MOD.den.map(d => { const al = d.alvo ? P(d.alvo) : null;
        return `<div class="card flat lg-den ${d.criancas ? "lg-urg" : d.grave ? "lg-grave" : ""}">
          <div><span class="pill ${d.grave ? "d1" : ""}">${esc(d.motivo || "")}</span> <small>${esc(d.tipo || "")} · ${dataBR(d.em)}</small></div>
          ${al ? `<button class="cs-link" data-s="ver-perfil" data-id="${esc(d.alvo)}">Denunciado: ${esc(al.nome || "")} @${esc(al.usuario || "")}</button>` : ""}
          ${d.detalhes ? `<p><b>Detalhes:</b> ${esc(d.detalhes)}</p>` : ""}${d.conteudo ? `<p class="lg-cont">${esc(d.conteudo)}</p>` : ""}
          ${d.criancas ? `<p class="aviso">Crianças em risco: preserve as provas, remova e comunique às autoridades (SaferNet/Polícia Federal).</p><button class="btn sm" data-s="link" data-v="https://new.safernet.org.br/denuncie">Abrir SaferNet</button>` : ""}
          <div class="row lg-acoes">${d.tipo === "publicacao" ? `<button class="btn sm" data-s="lg-mod-ver" data-id="${esc(d.id)}">Ver</button>` : ""}
            ${removivel(d) ? `<button class="btn sm perigo" data-s="lg-mod-remover" data-id="${esc(d.id)}">Remover e avisar</button>` : ""}
            ${d.alvo ? `<button class="btn sm" data-s="lg-mod-avisar" data-id="${esc(d.id)}">Só avisar</button>` : ""}
            <button class="btn sm ghost" data-s="lg-mod-arquivar" data-id="${esc(d.id)}">Arquivar</button></div></div>`; }).join("")
        : `<div class="cs-pf-vazio">${I.escudo}<span>Nenhuma denúncia aberta.</span></div>`}
      <p class="small muted cs-just">Mensagens privadas não são removidas pela moderação (sigilo das comunicações; só com ordem judicial). Crimes graves e conteúdo contra crianças: remover assim que confirmado.</p></div>`;
  };
  function sheetAvisar(id, remover) {
    const d = (MOD.den || []).find(x => x.id === id); if (!d) return;
    window.abrirSheet(`<div class="sheet-h"><h2>${remover ? "Remover e avisar o autor" : "Avisar o autor"}</h2></div>
      <form class="stack" id="lg-f-mod" data-id="${esc(id)}" data-rem="${remover ? 1 : 0}">
        <label class="f" for="lg-mod-mot">Motivo<input class="in" id="lg-mod-mot" maxlength="300" value="${esc(d.motivo || "")}"></label>
        <label class="f" for="lg-mod-tx">Mensagem ao autor<textarea class="in" id="lg-mod-tx" rows="4" maxlength="2000">${remover ? "Removemos o seu conteúdo porque ele não segue as Regras da Comunidade do FlashPapo." : "O seu conteúdo foi denunciado e analisado. Ele está perto de não seguir as Regras da Comunidade do FlashPapo."}</textarea></label>
        <button class="btn primary cs-grande">${remover ? "Remover e avisar" : "Enviar aviso"}</button></form>`);
  }
  async function moderar(id, remover, motivo, texto) {
    const d = (MOD.den || []).find(x => x.id === id); if (!d) return;
    try {
      let prova = null;
      if (remover && d.tipo === "publicacao") {
        for (const col of ["posts", "postsPriv"]) {
          const s = await fb.getDoc(D(col, d.id)).catch(() => null);
          if (s && s.exists()) { const x = s.data(); prova = { col, autor: x.autor || "", texto: String(x.texto || "").slice(0, 3000), imgs: (x.imgs || []).map(i => i.id) }; await fb.deleteDoc(D(col, d.id)); break; }
        }
      } else if (remover && d.tipo === "comentario" && d.post) {
        for (const col of ["posts", "postsPriv"]) {
          const s = await fb.getDoc(D(col, d.post, "comentarios", d.id)).catch(() => null);
          if (s && s.exists()) { const x = s.data(); prova = { col, autor: x.autor || "", texto: String(x.texto || "").slice(0, 3000) }; await fb.deleteDoc(D(col, d.post, "comentarios", d.id)); break; }
        }
      }
      if (d.alvo) await fb.addDoc(C("users", d.alvo, "avisosConta"), { titulo: remover ? "Removemos um conteúdo seu" : "Aviso sobre um conteúdo seu", motivo: motivo.slice(0, 300), texto: texto.slice(0, 2000), tipo: d.tipo || "", decisao: "humana", recurso: true, em: TS() });
      await fb.updateDoc(D("denuncias", id), { estado: "resolvida", acao: remover ? "removido" : "avisado", resolvidoEm: TS(), por: eu(), ...(prova ? { prova } : {}) });
      MOD.den = MOD.den.filter(x => x.id !== id); window.fecharSheet(); toast(remover ? "Removido e autor avisado." : "Autor avisado."); pintar();
    } catch (e) { toast(msgErro(e)); }
  }

  /* ---------- baixar meus dados (LGPD) ---------- */
  async function baixarDados() {
    toast("Juntando os seus dados…");
    const uid = eu(), out = { geradoEm: new Date().toISOString(), aviso: "Cópia dos seus dados no FlashPapo (LGPD, art. 18). Mensagens protegidas ficam cifradas e não entram aqui.", perfil: SO.eu };
    const pega = async (nome, q) => { try { const s = await fb.getDocs(q); out[nome] = s.docs.map(d => { const x = d.data(); Object.keys(x).forEach(k => { if (x[k] && x[k].toDate) x[k] = x[k].toDate().toISOString(); if (x[k] && x[k].toUint8Array) x[k] = "[arquivo]"; }); return { id: d.id, ...x }; }); } catch (e) { out[nome] = "indisponível"; } };
    await Promise.all([
      pega("anotacoes", C("users", uid, "notas")),
      pega("seguindo", C("users", uid, "seguindo")),
      pega("bloqueados", C("users", uid, "bloqueados")),
      pega("publicacoes", fb.query(C("posts"), fb.where("autor", "==", uid), fb.limit(500))),
      pega("myflash", fb.query(C("xflesh"), fb.where("dono", "==", uid), fb.limit(500))),
      pega("avisosDaConta", C("users", uid, "avisosConta"))
    ]);
    out.termosAceitos = L.termos || null; out.vinculo = L.vinc || null;
    const blob = new Blob([JSON.stringify(out, (k, v) => v && v.toDate ? v.toDate().toISOString() : v, 2)], { type: "application/json" });
    const M = X.midia; if (M && M.NAT && M.NAT.salvar) return M.NAT.salvar(blob, "meus-dados-flashpapo.json", "application/json");
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "meus-dados-flashpapo.json"; a.click();
  }

  /* ---------- ações ---------- */
  Object.assign(X.acoes, {
    "lg-ler-termos": () => verTermos(),
    "lg-aceitar": async el => { el.disabled = true; try { await registrarAceite("atualizacao"); toast("Obrigado!"); pintar(); } catch (e) { el.disabled = false; toast(msgErro(e)); } },
    "lg-nao-aceito": () => window.abrirSheet(`<div class="sheet-h"><h2>Você não concordou</h2></div>
      <p class="cs-just">Sem aceitar os termos, não dá para continuar usando o FlashPapo. Você pode baixar uma cópia dos seus dados e excluir a conta, ou sair e decidir depois.</p>
      <div class="cs-menu"><button data-s="lg-dados">${I.baixar}<span><b>Baixar meus dados</b></span></button><button class="perigo" data-s="excluir">${K.lixo || I.alerta}<span><b>Excluir minha conta</b></span></button><button data-s="sair">${K.sair || ""}<span><b>Sair da conta</b></span></button></div>`),
    "lg-dados": () => { window.fecharSheet(); baixarDados().catch(e => toast(msgErro(e))); },
    "lg-ver-avisos": () => abrirTela({ v: "avisos" }),
    "lg-ver-sup": () => { if (pendentesResp().length) return sheetPedido(pendentesResp()[0].id); abrirTela({ v: "supervisao" }); },
    "lg-av-abrir": el => abrirAviso(el.dataset.k, el.dataset.id),
    "lg-recorrer": el => window.abrirSheet(`<div class="sheet-h"><h2>Recorrer da decisão</h2></div>
      <form class="stack" id="lg-f-rec" data-id="${esc(el.dataset.id)}"><textarea class="in" id="lg-rec-tx" rows="4" maxlength="1000" placeholder="Explique por que o seu conteúdo segue as regras" required></textarea>
      <button class="btn primary cs-grande">Enviar recurso</button></form>`),
    "lg-convidar": async () => {
      const t = `Oi! Para eu usar o FlashPapo, preciso que você seja meu responsável. Baixe o app em ${SITE} e aceite o pedido de @${(SO.eu && SO.eu.usuario) || ""}.`;
      try { if (navigator.share) { await navigator.share({ title: "FlashPapo", text: t }); return; } } catch (e) { return; }
      A.copiar(t); toast("Convite copiado. Envie para o seu responsável.");
    },
    "lg-resp-ver": el => sheetPedido(el.dataset.id),
    "lg-confirmar-maior": () => { window.fecharSheet(); if (window.CS_IDADE) CS_IDADE.verificar(); },
    "lg-resp-aceitar": async el => {
      if (!($("#lg-sou") || {}).checked) return toast("Confirme que você é o responsável legal.");
      const id = el.dataset.id; el.disabled = true;
      try {
        await fb.updateDoc(D("vinculos", id), { estado: "ativo", aceitoEm: TS(), nomeResp: String((SO.eu && SO.eu.nome) || "").slice(0, 60) });
        await fb.setDoc(D("supervisao", id), { ...PADRAO_SUP, em: TS() }, { merge: true });
        window.fecharSheet(); toast("Pronto! Você é o responsável."); PN.menor = id; abrirTela({ v: "supervisao" });
      } catch (e) { el.disabled = false; toast(e && e.code === "permission-denied" ? "Confirme a sua maioridade antes de aceitar." : msgErro(e)); }
    },
    "lg-resp-recusar": async el => { try { await fb.updateDoc(D("vinculos", el.dataset.id), { estado: "recusado", recusadoEm: TS() }); window.fecharSheet(); toast("Pedido recusado."); } catch (e) { toast(msgErro(e)); } },
    "lg-sup-menor": el => { PN.menor = el.dataset.id; pintar(); },
    "lg-sup-sw": el => { const k = el.dataset.k, on = el.dataset.v === "1"; const st = Object.assign({}, PADRAO_SUP, PN.sup || {}); PN.sup = { ...st, [k]: on }; pintar(); mudarSup(PN.menor, { [k]: on }); },
    "lg-sup-lim": el => { const m = +el.dataset.v; PN.sup = { ...Object.assign({}, PADRAO_SUP, PN.sup || {}), limiteMin: m }; pintar(); mudarSup(PN.menor, { limiteMin: m }); },
    "lg-sup-bloq": el => { const st = Object.assign({}, PADRAO_SUP, PN.sup || {}), set = new Set(st.bloq || []); if (el.dataset.v === "1") set.add(el.dataset.id); else set.delete(el.dataset.id); const bloq = [...set]; PN.sup = { ...st, bloq }; pintar(); mudarSup(PN.menor, { bloq }); },
    "lg-sup-desfazer": el => window.abrirSheet(`<div class="sheet-h"><h2>Desfazer o vínculo?</h2></div><p class="cs-just">Até fazer 16 anos, a conta dele fica bloqueada até que um responsável aceite um novo pedido.</p>
      <button class="btn perigo cs-grande" data-s="lg-sup-desfazer-ok" data-id="${esc(el.dataset.id)}">Desfazer</button><button class="btn ghost" data-s="fechar">Cancelar</button>`),
    "lg-sup-desfazer-ok": async el => { try { await fb.deleteDoc(D("vinculos", el.dataset.id)); window.fecharSheet(); PN.menor = null; toast("Vínculo desfeito."); A.voltar ? A.voltar() : pintar(); } catch (e) { toast(msgErro(e)); } },
    "lg-adm-aviso": () => sheetNovoAviso(),
    "lg-adm-mod": () => { MOD.den = null; abrirTela({ v: "moderacao" }); },
    "lg-mod-atualizar": () => { MOD.den = null; pintar(); },
    "lg-mod-ver": el => { const d = MOD.den.find(x => x.id === el.dataset.id); if (d) abrirTela({ v: "post", id: d.id }); },
    "lg-mod-remover": el => sheetAvisar(el.dataset.id, true),
    "lg-mod-avisar": el => sheetAvisar(el.dataset.id, false),
    "lg-mod-arquivar": async el => { try { await fb.updateDoc(D("denuncias", el.dataset.id), { estado: "resolvida", acao: "arquivada", resolvidoEm: TS(), por: eu() }); MOD.den = MOD.den.filter(x => x.id !== el.dataset.id); pintar(); } catch (e) { toast(msgErro(e)); } },
    "lg-rec-resp": async el => {
      const r = MOD.rec.find(x => x.id === el.dataset.id); if (!r) return;
      const rev = el.dataset.v === "reverter";
      try {
        await fb.addDoc(C("users", r.autor, "avisosConta"), { titulo: "Resposta ao seu recurso", motivo: rev ? "Recurso aceito" : "Decisão mantida", texto: rev ? "Analisamos o seu recurso e você tem razão. Pode publicar o conteúdo de novo." : "Analisamos o seu recurso e a decisão foi mantida, porque o conteúdo não segue as Regras da Comunidade.", decisao: "humana", recurso: false, em: TS() });
        await fb.updateDoc(D("recursos", r.id), { estado: "respondido", resultado: rev ? "aceito" : "mantido", respondidoEm: TS() });
        MOD.rec = MOD.rec.filter(x => x.id !== r.id); toast("Resposta enviada."); pintar();
      } catch (e) { toast(msgErro(e)); }
    }
  });
  document.addEventListener("submit", async e => {
    const f = e.target; if (!/^lg-f-/.test(f.id || "")) return; e.preventDefault();
    const bt = f.querySelector("button"); if (bt) bt.disabled = true;
    const fim = () => { if (bt) bt.disabled = false; };
    try {
      if (f.id === "lg-f-nasc") {
        const v = ($("#lg-nasc") || {}).value || "", id = A.idadeDe(v);
        if (id == null) throw { msg: "Informe a data de nascimento." };
        if (id < 13) throw { msg: "O FlashPapo é para maiores de 13 anos." };
        const [a, m, d] = v.split("-").map(Number), up = { idadeOk: true, menor: id < 18, aniver: v.slice(5) };
        if (id < 16) Object.assign(up, { sup: true, vira16: fb.Timestamp.fromDate(new Date(a + 16, m - 1, d)) });
        await fb.updateDoc(D("users", eu()), up); Object.assign(SO.eu, up); pintar();
      }
      if (f.id === "lg-f-vinc") {
        const u = (($("#lg-resp") || {}).value || "").trim().toLowerCase().replace(/^@/, "");
        if (!u) throw { msg: "Digite o @usuário do responsável." };
        const s = await fb.getDoc(D("usernames", u)); if (!s.exists()) throw { msg: "Não achamos @" + u + ". Ele precisa criar uma conta no FlashPapo." };
        const ruid = s.data().uid; if (ruid === eu()) throw { msg: "O responsável precisa ser outra pessoa." };
        const r = await fb.getDoc(D("users", ruid)); if (r.exists() && r.data().menor) throw { msg: "O responsável precisa ser maior de 18 anos." };
        await fb.setDoc(D("vinculos", eu()), { menor: eu(), responsavel: ruid, estado: "pendente", em: TS(), nomeMenor: String(SO.eu.nome || "").slice(0, 60), usuarioMenor: String(SO.eu.usuario || "").slice(0, 40) });
        toast("Pedido enviado. Avise o seu responsável!");
      }
      if (f.id === "lg-f-aviso") {
        const tipo = $("#lg-av-tipo").value, titulo = $("#lg-av-tit").value.trim(), texto = $("#lg-av-tx").value.trim();
        if (!titulo || !texto) throw { msg: "Escreva o título e o texto." };
        await fb.addDoc(C("avisos"), { tipo, publico: $("#lg-av-pub").value, titulo: titulo.slice(0, 120), texto: texto.slice(0, 5000), importante: !!$("#lg-av-imp").checked, em: TS(), por: eu(), ...(tipo === "termos" ? { versao: TERMOS_VERSAO } : {}) });
        window.fecharSheet(); toast("Aviso enviado.");
      }
      if (f.id === "lg-f-rec") {
        const tx = ($("#lg-rec-tx") || {}).value.trim(); if (!tx) throw { msg: "Escreva o seu recurso." };
        await fb.addDoc(C("recursos"), { autor: eu(), aviso: f.dataset.id, texto: tx.slice(0, 1000), estado: "novo", em: TS() });
        await fb.updateDoc(D("users", eu(), "avisosConta", f.dataset.id), { recorreu: true }).catch(() => { });
        window.fecharSheet(); toast("Recurso enviado. A resposta chega em Avisos do FlashPapo.");
      }
      if (f.id === "lg-f-mod") await moderar(f.dataset.id, f.dataset.rem === "1", $("#lg-mod-mot").value.trim(), $("#lg-mod-tx").value.trim());
    } catch (er) { toast(er && er.msg ? er.msg : msgErro(er)); }
    fim();
  });

  /* tocar na notificação do celular */
  function abrirNotificacao(tipo, id) {
    if (tipo === "vinculo") { if (L.resp.find(v => v.id === id)) sheetPedido(id); else abrirTela({ v: "supervisao" }); return; }
    if ((L.avisos || []).find(a => a.id === id)) abrirAviso("o", id); else abrirTela({ v: "avisos" });
  }
  window.CS_LEGAL = { versao: TERMOS_VERSAO, registrarAceite, verTermos, abrirNotificacao, supAtiva };

  const css = document.createElement("style");
  css.textContent = `.lg-portao{display:flex;flex-direction:column;gap:12px;padding-top:calc(30px + env(safe-area-inset-top,0px));max-width:520px;margin:0 auto}
.lg-portao h1{font-size:1.45rem;margin:0;text-align:center}.lg-ic{align-self:center;width:72px;height:72px;border-radius:24px;display:grid;place-items:center;background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary)}.lg-ic svg{width:38px;height:38px}
.lg-mud li{margin:6px 0}.lg-sair{align-self:center;margin-top:6px}
.lg-pend{display:flex;align-items:center;gap:12px;padding:12px}.lg-pend span{display:flex;flex-direction:column;min-width:0}.lg-pend small{color:var(--muted)}
.lg-av{display:flex;align-items:center;gap:10px}.lg-av>svg{width:22px;height:22px;flex:none;color:var(--primary)}.lg-av span{flex:1}
.lg-termos{max-height:60vh;overflow:auto;font-size:.95rem}.lg-termos h2{font-size:1.05rem;margin:18px 0 6px;color:var(--primary)}.lg-termos h3{font-size:.98rem;margin:12px 0 4px}.lg-termos p,.lg-termos li{text-align:justify}
.lg-tag{display:inline-flex;align-items:center;gap:6px;font-size:.95rem}.lg-tag svg{width:20px;height:20px}.lg-tit{margin:0 0 6px;font-size:1.15rem}.lg-texto{line-height:1.55}
.lg-ico{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none;background:var(--surface-2);color:var(--primary)}.lg-ico svg{width:20px;height:20px}
.lg-t-alerta{color:#E5484D}.lg-ico.lg-t-alerta{background:rgba(229,72,77,.12)}.lg-t-seguranca{color:#1F9D55}.lg-ico.lg-t-seguranca{background:rgba(31,157,85,.12)}
.lg-t-termos{color:#2447C6}.lg-ico.lg-t-termos{background:rgba(36,71,198,.12)}.lg-t-conta{color:#C2410C}.lg-ico.lg-t-conta{background:rgba(194,65,12,.12)}
.lg-lista button.lg-novo b{font-weight:800}.lg-ponto{width:10px;height:10px;border-radius:50%;background:var(--primary);flex:none}
.lg-hoje{display:flex;align-items:baseline;gap:8px;padding:12px 14px 0}.lg-hoje b{font-size:1.6rem}.lg-hoje small{color:var(--muted)}
.lg-barras{display:flex;gap:8px;align-items:flex-end;height:110px;padding:10px 14px 12px}.lg-barras div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}
.lg-barras i{width:100%;max-width:26px;min-height:3px;border-radius:6px;background:var(--primary)}.lg-barras small{font-size:.72rem;color:var(--muted)}
.lg-limites{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 12px}.lg-limites button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 12px;font:inherit;font-size:.86rem;cursor:pointer}
.lg-limites button[aria-pressed=true]{background:var(--primary);border-color:var(--primary);color:#fff}
.lg-adulto{display:flex;align-items:center;gap:10px}.lg-adulto>span{flex:1;min-width:0;display:flex;flex-direction:column}.lg-adulto small{color:var(--muted)}
.lg-den{display:flex;flex-direction:column;gap:6px;padding:12px}.lg-den p{margin:0}.lg-den.lg-grave{border-left:4px solid #F59E0B}.lg-den.lg-urg{border-left:4px solid #E5484D}
.lg-cont{background:var(--surface-2);border-radius:10px;padding:8px;font-size:.9rem;white-space:pre-wrap}.lg-acoes{flex-wrap:wrap;gap:6px}
.sheet-h h2 .lg-tag svg{margin:0}`;
  document.head.appendChild(css);
})();
