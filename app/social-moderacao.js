/* FlashPapo — moderação automática, com proteção contra denúncias falsas.
   Sem servidor: as regras do Firestore conferem cada soma (firestore.rules › "Moderação automática").
   - Cada pessoa denuncia o mesmo alvo uma vez. A denúncia soma o PESO de quem denunciou:
       0 se a conta tem menos de 7 dias ou histórico de denúncias falsas; 1 normal; x2 com maioridade confirmada por selfie.
   - Conteúdo com 3 pontos: fica oculto até a revisão (decisão automática, com recurso).
   - Conta com 6 pontos: restrição automática de 72 h para publicar e comentar (12 pontos: 7 dias).
   - Banimento (30 dias ou definitivo): só uma pessoa da administração.
   - A administração confirma ou desfaz; quem denunciou falso perde confiança (3 falsas = peso 0).
   Depende de social.js e social-legal.js. */
(function () {
  "use strict";
  if (!window.SOCIAL || !window.SOCIAL.ext) return;
  const X = window.SOCIAL.ext, A = window.SOCIAL._;
  const { SO, fb, D, C, TS, K, ic, esc, P, av, eu, pintar, abrirTela, toast, msgErro } = A;
  const LIM_CONTA = 6, LIM_CONTEUDO = 3;
  const I = {
    balanca: ic('<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>'),
    trava: ic('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    olhoX: ic('<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.2 6.3C4.1 7.7 2.6 9.8 2 12c1 2.5 5 7 10 7 1.6 0 3.1-.4 4.4-1.1"/>')
  };
  const ms = t => !t ? 0 : t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : +new Date(t) || 0;
  const dataHora = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const M = { uid: null, contas: new Map(), ocultos: new Map(), un: [], eu: null, admin: false };

  /* ---------- estado de cada conta / conteúdo ---------- */
  const fimRestricao = m => {
    if (!m) return 0;
    if (m.banido) return Infinity;
    const b = ms(m.banidoAte), a = m.autoEm ? ms(m.autoEm) + ((m.nivel || 1) >= 2 ? 168 : 72) * 3600e3 : 0;
    return Math.max(b, a);
  };
  const restrito = uid => { const m = M.contas.get(uid); return !!m && fimRestricao(m) > Date.now(); };
  const cidDe = (tipo, id, post) => (tipo === "comentario" && post ? "comentario_" + post + "_" + id : tipo + "_" + id).replace(/\//g, "_").slice(0, 300);
  const oculto = (tipo, id) => { const o = M.ocultos.get(cidDe(tipo, id)) || [...M.ocultos.values()].find(x => x.tipo === tipo && x.id === id); return !!(o && (o.nivel || 0) >= 1); };
  /* o próprio autor continua vendo o que é seu (com o aviso de que está em análise) */
  function esconder(tipo, id, autor) { if (autor && autor === eu()) return false; return oculto(tipo, id) || (!!autor && restrito(autor)); }

  /* ---------- ouvir ---------- */
  function parar() { M.un.forEach(f => { try { f(); } catch (e) { } }); M.un = []; }
  X.aoTrocarUsuario.push(() => { parar(); Object.assign(M, { uid: null, eu: null, admin: false }); M.contas.clear(); M.ocultos.clear(); });
  function iniciar() {
    const uid = eu(); if (!uid || !SO.eu || M.uid === uid) return;
    M.uid = uid;
    /* data de criação da conta, pelo relógio do servidor (para o peso das denúncias) */
    fb.getDoc(D("contas", uid)).then(s => { if (!s.exists()) return fb.setDoc(D("contas", uid), { em: TS() }); }).catch(() => { });
    M.un.push(fb.onSnapshot(fb.query(C("moderacao"), fb.where("nivel", ">=", 1), fb.limit(400)), s => {
      M.contas.clear(); s.docs.forEach(d => M.contas.set(d.id, d.data())); pintar();
    }, e => console.warn("moderacao", e)));
    M.un.push(fb.onSnapshot(fb.query(C("ocultar"), fb.where("nivel", ">=", 1), fb.limit(400)), s => {
      M.ocultos.clear(); s.docs.forEach(d => { const x = d.data(), p = d.id.split("_"); M.ocultos.set(d.id, { ...x, cid: d.id, tipo: x.tipo || p[0], id: p[p.length - 1] }); }); pintar();
    }, e => console.warn("ocultar", e)));
    M.un.push(fb.onSnapshot(D("moderacao", uid), s => { M.eu = s.exists() ? s.data() : null; pintar(); }, () => { }));
    fb.getDoc(D("admins", uid)).then(s => { M.admin = s.exists(); }).catch(() => { });
  }
  X.depois.push(() => { if (SO.user && SO.eu) iniciar(); });

  /* ---------- denunciar: soma os pontos (o Firestore confere tudo) ---------- */
  async function meuPeso() {
    const uid = eu();
    const [c, f, i] = await Promise.all([fb.getDoc(D("contas", uid)), fb.getDoc(D("confianca", uid)), fb.getDoc(D("idade", uid))].map(p => p.catch(() => null)));
    const em = c && c.exists() ? ms(c.data().em) : 0;
    if (!em || Date.now() - em < 7 * 864e5) return 0;
    const base = f && f.exists() ? (f.data().peso ?? 1) : 1;
    const verif = !!(i && i.exists() && i.data().ok === true);
    return verif ? base * 2 : base;
  }
  async function somar(colecao, docId, limite, extra, motivo, peso) {
    const ref = D(colecao, docId), den = D(colecao, docId, "denunciantes", eu());
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const [s, j] = await Promise.all([fb.getDoc(ref), fb.getDoc(den).catch(() => null)]);
      if (j && j.exists()) return "ja";
      const a = s.exists() ? s.data() : {}, antes = a.pontos || 0, nivel = a.nivel || 0, novo = antes + peso;
      const passou = antes < (nivel + 1) * limite && novo >= (nivel + 1) * limite;
      /* mantém o que a administração gravou; uma denúncia nova volta a conta para a fila de revisão */
      const dados = { ...a, ...extra, pontos: novo, nivel: passou ? nivel + 1 : nivel, autoEm: passou ? TS() : (a.autoEm || null), em: a.em || TS() };
      if (colecao === "moderacao") dados.revisado = false;
      const b = fb.writeBatch(A.db);
      b.set(den, { peso, em: TS(), motivo: String(motivo || "").slice(0, 120) });
      b.set(ref, dados);
      try { await b.commit(); return passou ? "passou" : "ok"; }
      catch (e) { if (tentativa === 2) throw e; await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); }
    }
  }
  async function pontuar(d, motivo) {
    if (!d || !d.uid || d.uid === eu()) return;
    const peso = await meuPeso();
    await somar("moderacao", d.uid, LIM_CONTA, {}, motivo, peso);
    if (["publicacao", "comentario", "xflesh", "flash", "live"].includes(d.tipo) && d.id)
      await somar("ocultar", cidDe(d.tipo, d.id, d.post), LIM_CONTEUDO, { autor: d.uid, tipo: d.tipo }, motivo, peso);
  }

  /* ---------- quem foi restringido: aviso, e portão se banido ---------- */
  const minhaRestricao = () => { const m = M.eu; return m && fimRestricao(m) > Date.now() ? m : null; };
  X.avisos.push(() => {
    const m = minhaRestricao(), meus = [...M.ocultos.values()].filter(o => o.autor === eu());
    let h = "";
    if (m && !m.banido) h += `<div class="aviso lg-av">${I.trava}<span><b>Conta com restrição até ${dataHora(fimRestricao(m))}.</b> Por causa de denúncias, você não pode publicar nem comentar por enquanto (decisão automática, que a equipe vai revisar).</span><button class="btn sm" data-s="md-recorrer" data-v="conta">Recorrer</button></div>`;
    if (meus.length) h += `<div class="aviso lg-av">${I.olhoX}<span>${meus.length === 1 ? "Um conteúdo seu foi ocultado" : meus.length + " conteúdos seus foram ocultados"} por denúncias até a revisão (decisão automática).</span><button class="btn sm" data-s="md-recorrer" data-v="${esc(meus[0].cid)}">Recorrer</button></div>`;
    return h;
  });
  const antesPortao = X.portao;
  X.portao = () => {
    const m = minhaRestricao();
    if (m && (m.banido || ms(m.banidoAte) > Date.now())) {
      return `<div class="cs-pag lg-portao"><div class="lg-ic">${I.trava}</div><h1>Conta suspensa</h1>
        <p class="cs-just">${m.banido ? "A sua conta foi suspensa por violar as Regras da Comunidade do FlashPapo." : `A sua conta está suspensa até ${dataHora(ms(m.banidoAte))} por violar as Regras da Comunidade.`} A decisão foi tomada por uma pessoa da equipe, depois de analisar as denúncias.</p>
        <button class="btn primary cs-grande" data-s="md-recorrer" data-v="conta">Recorrer da decisão</button>
        <button class="btn ghost" data-s="termos">Ler as Regras da Comunidade</button>
        <button class="cs-link lg-sair" data-s="sair">Sair da conta</button></div>`;
    }
    return antesPortao ? antesPortao() : "";
  };

  /* ---------- administração: contas e conteúdos com pontos ---------- */
  const PN = { contas: null, conteudos: null };
  async function carregar() {
    try {
      const [a, b] = await Promise.all([
        fb.getDocs(fb.query(C("moderacao"), fb.where("pontos", ">=", 1), fb.limit(200))),
        fb.getDocs(fb.query(C("ocultar"), fb.where("pontos", ">=", 1), fb.limit(200)))]);
      PN.contas = a.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !x.revisado).sort((x, y) => (y.nivel || 0) - (x.nivel || 0) || (y.pontos || 0) - (x.pontos || 0));
      PN.conteudos = b.docs.map(d => { const p = d.id.split("_"); return { cid: d.id, tipo: d.data().tipo || p[0], id: p[p.length - 1], post: p.length > 2 ? p[1] : null, ...d.data() }; })
        .sort((x, y) => (y.nivel || 0) - (x.nivel || 0) || (y.pontos || 0) - (x.pontos || 0));
    } catch (e) { toast(msgErro(e)); PN.contas = PN.contas || []; PN.conteudos = PN.conteudos || []; }
    pintar();
  }
  X.configExtra.push(() => !M.admin ? "" : `<div class="cs-menu card flat"><button data-s="md-painel"><span class="cs-lic">${I.balanca}</span><span><b>Moderação automática</b><small>Pontos, restrições e denúncias falsas</small></span>${K.dir}</button></div>`);
  X.views.modauto = () => {
    const topo = `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Moderação automática</b><button class="cs-ico-bt" data-s="md-atualizar" aria-label="Atualizar" style="margin-left:auto">↻</button></header>`;
    if (PN.contas == null) { carregar(); return topo + `<div class="cs-pag"><div class="spin"></div></div>`; }
    const linhaConta = c => { const p = P(c.id), fim = fimRestricao(c);
      return `<div class="card flat lg-den ${c.banido ? "lg-urg" : fim > Date.now() ? "lg-grave" : ""}">
        <div class="lg-pend" style="padding:0">${av(p, 40, c.id)}<span><b>${esc(p.nome || "")}</b><small>@${esc(p.usuario || "")} · ${c.pontos || 0} pontos${c.nivel ? ` · ${c.nivel}ª restrição` : ""}${c.banido ? " · banida" : fim > Date.now() ? " · restrita até " + dataHora(fim) : ""}</small></span></div>
        <div class="row lg-acoes"><button class="btn sm" data-s="ver-perfil" data-id="${esc(c.id)}">Ver perfil</button>
          <button class="btn sm" data-s="md-quem" data-col="moderacao" data-id="${esc(c.id)}">Quem denunciou</button>
          <button class="btn sm primary" data-s="md-conta" data-v="confirmar" data-id="${esc(c.id)}">Denúncias certas</button>
          <button class="btn sm" data-s="md-conta" data-v="falsas" data-id="${esc(c.id)}">Denúncias falsas</button>
          <button class="btn sm perigo" data-s="md-banir" data-id="${esc(c.id)}">Banir</button></div></div>`; };
    const linhaConteudo = o => { const p = P(o.autor);
      return `<div class="card flat lg-den ${(o.nivel || 0) >= 1 ? "lg-grave" : ""}">
        <div><span class="pill">${esc(o.tipo)}</span> <small>${o.pontos || 0} pontos${(o.nivel || 0) >= 1 ? " · oculto" : ""} · autor: ${esc(p.nome || "")} @${esc(p.usuario || "")}</small></div>
        <div class="row lg-acoes">${o.tipo === "publicacao" ? `<button class="btn sm" data-s="md-ver" data-id="${esc(o.id)}">Ver</button>` : ""}
          <button class="btn sm" data-s="md-quem" data-col="ocultar" data-id="${esc(o.cid)}">Quem denunciou</button>
          <button class="btn sm perigo" data-s="md-cont" data-v="remover" data-id="${esc(o.cid)}">Remover (certas)</button>
          <button class="btn sm" data-s="md-cont" data-v="restaurar" data-id="${esc(o.cid)}">Restaurar (falsas)</button></div></div>`; };
    return topo + `<div class="cs-pag stack">
      <p class="small muted cs-just">Restrições e ocultações automáticas valem até a sua revisão. Banir é sempre uma decisão sua. Marcar “denúncias falsas” tira a confiança de quem denunciou: com 3 falsas, as denúncias da pessoa deixam de contar.</p>
      <h2 class="cs-sec">Contas (${PN.contas.length})</h2>${PN.contas.length ? PN.contas.map(linhaConta).join("") : `<p class="small muted">Nenhuma.</p>`}
      <h2 class="cs-sec">Conteúdos (${PN.conteudos.length})</h2>${PN.conteudos.length ? PN.conteudos.map(linhaConteudo).join("") : `<p class="small muted">Nenhum.</p>`}</div>`;
  };
  async function denunciantes(col, id) { const s = await fb.getDocs(C(col, id, "denunciantes")); return s.docs.map(d => ({ uid: d.id, ...d.data() })); }
  /* confiança de quem denunciou: certas sobem, falsas descem (3 falsas = peso 0) */
  async function ajustarConfianca(lista, certas) {
    for (const d of lista) {
      try {
        const r = D("confianca", d.uid), s = await fb.getDoc(r), c = s.exists() ? s.data() : { peso: 1, certas: 0, falsas: 0 };
        const n = { certas: (c.certas || 0) + (certas ? 1 : 0), falsas: (c.falsas || 0) + (certas ? 0 : 1), em: TS() };
        n.peso = n.falsas >= 3 ? 0 : n.falsas >= 1 && n.certas < n.falsas ? 1 : Math.min(2, 1 + Math.floor(n.certas / 5));
        await fb.setDoc(r, n, { merge: true });
        if (!certas && n.falsas >= 2) await fb.addDoc(C("users", d.uid, "avisosConta"), { titulo: "Cuidado com denúncias falsas", motivo: "Denúncias sem fundamento",
          texto: n.falsas >= 3 ? "Várias denúncias suas não tinham fundamento. Por isso, as suas próximas denúncias vão ser analisadas sem somar pontos automáticos. Denuncie só o que realmente viola as regras." : "Uma denúncia sua foi analisada e não tinha fundamento. Denúncias falsas atrapalham quem precisa de ajuda e podem levar à perda da confiança nas suas denúncias.",
          decisao: "humana", recurso: false, em: TS() });
      } catch (e) { console.warn(e); }
    }
  }
  async function limpar(col, id, lista) { const b = fb.writeBatch(A.db); lista.forEach(d => b.delete(D(col, id, "denunciantes", d.uid))); b.delete(D(col, id)); await b.commit(); }

  Object.assign(X.acoes, {
    "md-painel": () => { PN.contas = null; abrirTela({ v: "modauto" }); },
    "md-atualizar": () => { PN.contas = null; pintar(); },
    "md-ver": el => abrirTela({ v: "post", id: el.dataset.id }),
    "md-quem": async el => {
      try {
        const l = await denunciantes(el.dataset.col, el.dataset.id);
        window.abrirSheet(`<div class="sheet-h"><h2>Quem denunciou</h2></div><div class="cs-menu">${l.map(d => { const p = P(d.uid); return `<button data-s="ver-perfil" data-id="${esc(d.uid)}">${av(p, 36, d.uid)}<span><b>${esc(p.nome || "")}</b><small>@${esc(p.usuario || "")} · peso ${d.peso} · ${esc(d.motivo || "")}</small></span></button>`; }).join("") || `<p class="small muted">Ninguém.</p>`}</div>`);
      } catch (e) { toast(msgErro(e)); }
    },
    "md-conta": async el => {
      const id = el.dataset.id, certas = el.dataset.v === "confirmar", c = (PN.contas || []).find(x => x.id === id); if (!c) return;
      el.disabled = true;
      try {
        const l = await denunciantes("moderacao", id);
        await ajustarConfianca(l, certas);
        if (certas) {
          await fb.setDoc(D("moderacao", id), { revisado: true }, { merge: true }).catch(() => { });
          await fb.addDoc(C("users", id, "avisosConta"), { titulo: "Restrição mantida", motivo: "Violação das Regras da Comunidade", texto: "Analisamos as denúncias e elas estavam certas. Respeite as Regras da Comunidade para evitar a suspensão da conta.", decisao: "humana", recurso: true, em: TS() });
        } else {
          await limpar("moderacao", id, l);
          await fb.addDoc(C("users", id, "avisosConta"), { titulo: "Restrição retirada", motivo: "Denúncias sem fundamento", texto: "Analisamos as denúncias contra a sua conta e elas não tinham fundamento. A restrição foi retirada. Desculpe o transtorno.", decisao: "humana", recurso: false, em: TS() });
        }
        PN.contas = PN.contas.filter(x => x.id !== id); toast(certas ? "Confirmado." : "Liberado e denunciantes avisados."); pintar();
      } catch (e) { el.disabled = false; toast(msgErro(e)); }
    },
    "md-banir": el => window.abrirSheet(`<div class="sheet-h"><h2>Banir a conta</h2></div><p class="cs-just">A pessoa recebe o motivo e pode recorrer. Use só depois de analisar as denúncias.</p>
      <label class="f" for="md-mot">Motivo<input class="in" id="md-mot" maxlength="300" placeholder="Ex.: assédio repetido"></label>
      <div class="cs-menu"><button data-s="md-banir-ok" data-id="${esc(el.dataset.id)}" data-v="30">${I.trava}<span><b>Suspender por 30 dias</b></span></button>
      <button class="perigo" data-s="md-banir-ok" data-id="${esc(el.dataset.id)}" data-v="sempre">${I.trava}<span><b>Banir definitivamente</b></span></button></div>`),
    "md-banir-ok": async el => {
      const id = el.dataset.id, sempre = el.dataset.v === "sempre", mot = ((document.querySelector("#md-mot") || {}).value || "").trim() || "Violação das Regras da Comunidade";
      try {
        await fb.setDoc(D("moderacao", id), sempre ? { banido: true } : { banidoAte: fb.Timestamp.fromDate(new Date(Date.now() + 30 * 864e5)) }, { merge: true });
        await ajustarConfianca(await denunciantes("moderacao", id), true);
        await fb.addDoc(C("users", id, "avisosConta"), { titulo: sempre ? "Conta banida" : "Conta suspensa por 30 dias", motivo: mot.slice(0, 300), texto: "Depois de analisar as denúncias, a equipe decidiu suspender a sua conta. Se você discorda, use o botão abaixo para recorrer.", decisao: "humana", recurso: true, em: TS() });
        window.fecharSheet(); PN.contas = null; toast(sempre ? "Conta banida." : "Conta suspensa por 30 dias."); pintar();
      } catch (e) { toast(msgErro(e)); }
    },
    "md-cont": async el => {
      const o = (PN.conteudos || []).find(x => x.cid === el.dataset.id); if (!o) return;
      const remover = el.dataset.v === "remover"; el.disabled = true;
      try {
        const l = await denunciantes("ocultar", o.cid);
        await ajustarConfianca(l, remover);
        if (remover) {
          const caminhos = o.tipo === "publicacao" ? [["posts", o.id], ["postsPriv", o.id]] : o.tipo === "comentario" && o.post ? [["posts", o.post, "comentarios", o.id], ["postsPriv", o.post, "comentarios", o.id], ["xflesh", o.post, "coments", o.id]]
            : o.tipo === "xflesh" ? [["xflesh", o.id]] : o.tipo === "flash" ? [["flashes", o.id], ["flashesPriv", o.id]] : o.tipo === "live" ? [["lives", o.id]] : [];
          for (const c of caminhos) await fb.deleteDoc(D(...c)).catch(() => { });
          if (o.autor) await fb.addDoc(C("users", o.autor, "avisosConta"), { titulo: "Removemos um conteúdo seu", motivo: "Violação das Regras da Comunidade", texto: "O conteúdo foi denunciado e a equipe confirmou que ele não segue as Regras da Comunidade.", decisao: "humana", recurso: true, em: TS() });
        } else if (o.autor) await fb.addDoc(C("users", o.autor, "avisosConta"), { titulo: "Conteúdo liberado", motivo: "Denúncias sem fundamento", texto: "Um conteúdo seu tinha sido ocultado por denúncias. A equipe analisou e ele voltou a aparecer.", decisao: "humana", recurso: false, em: TS() });
        await limpar("ocultar", o.cid, l);
        PN.conteudos = PN.conteudos.filter(x => x.cid !== o.cid); toast(remover ? "Removido." : "Restaurado."); pintar();
      } catch (e) { el.disabled = false; toast(msgErro(e)); }
    },
    "md-recorrer": el => window.abrirSheet(`<div class="sheet-h"><h2>Recorrer</h2></div>
      <p class="cs-just">Explique por que a decisão está errada. Uma pessoa da equipe vai analisar.</p>
      <form class="stack" id="md-f-rec" data-v="${esc(el.dataset.v)}"><textarea class="in" id="md-rec-tx" rows="4" maxlength="1000" required></textarea><button class="btn primary cs-grande">Enviar recurso</button></form>`)
  });
  document.addEventListener("submit", async e => {
    if (e.target.id !== "md-f-rec") return; e.preventDefault();
    const tx = ((document.querySelector("#md-rec-tx") || {}).value || "").trim(); if (!tx) return toast("Escreva o recurso.");
    try { await fb.addDoc(C("recursos"), { autor: eu(), aviso: "auto:" + e.target.dataset.v, texto: tx.slice(0, 1000), estado: "novo", em: TS() }); window.fecharSheet(); toast("Recurso enviado. A resposta chega em Avisos do FlashPapo."); }
    catch (er) { toast(msgErro(er)); }
  });

  window.CS_MOD = { esconder, restrito, oculto, pontuar };
})();
