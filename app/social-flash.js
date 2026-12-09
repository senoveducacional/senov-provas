/* FlashPapo — Flash: foto ou vídeo de até 30 segundos que fica 24 horas (como o “status”).
   - câmera própria com efeitos leves (suavizar pele, iluminar, tom de pele) ou foto/vídeo da galeria;
   - música da galeria ou som do celular;
   - quem vê: todos, só quem eu sigo ou pessoas escolhidas;
   - Destaques: até 5 fotos ou vídeos que ficam no perfil.
   Nada fica “ouvindo” o servidor: os Flashes são buscados quando o Mural abre (poupa bateria e internet).
   O mesmo criador (câmera, edição, música) publica no MyFlash (destino "xflesh", até 60 s, não vence). */
(function () {
  "use strict";
  if (!window.SOCIAL || !window.SOCIAL.ext || !window.SOCIAL.ext.midia) return;
  const X = window.SOCIAL.ext, A = window.SOCIAL._, M = X.midia;
  const { SO, fb, D, C, TS, ic, esc, eu, pintar, toast, msgErro, P, av, ofensivo, enviarMsg } = A;
  const $ = s => document.querySelector(s);
  const I = Object.assign({}, M.I, {
    flash: ic('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    virar: ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M9 13a3 3 0 0 1 5-2.2M15 13a3 3 0 0 1-5 2.2"/><path d="M14 9v2h-2M10 17v-2h2"/>'),
    varinha: ic('<path d="m15 4 5 5L9 20H4v-5z"/><path d="M14 5l5 5"/><path d="M4 4l1.5 1.5M8 2v2M2 8h2"/>'),
    musica: ic('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
    estrela: ic('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    pessoas: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>'),
    som: ic('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    semSom: ic('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    infinito: ic('<path d="M7.5 8.5C4 8.5 3 11 3 12s1 3.5 4.5 3.5S12 12 12 12s1-3.5 4.5-3.5S21 11 21 12s-1 3.5-4.5 3.5S12 12 12 12"/>'),
    lento: ic('<circle cx="12" cy="13" r="8"/><path d="M12 13 8.5 10.5M12 5V3M9 3h6"/>'),
    rapido: ic('<path d="M3 6l8 6-8 6zM12 6l8 6-8 6z"/>'),
    foco: ic('<circle cx="12" cy="12" r="3"/><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/>'),
    pele: ic('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'),
    sol: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    lapis: ic('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    emoji: ic('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'),
    coracao: ic('<path d="M12 20s-7.5-4.6-9.3-9.2A5 5 0 0 1 12 6a5 5 0 0 1 9.3 4.8C19.5 15.4 12 20 12 20z"/>')
  });
  const DIA = 24 * 3600e3, MAXDEST = 5, MAXDUR = 30, PARTE = 700 * 1024;
  const lerLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const mmss = M.mmss;
  const haQuanto = t => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `há ${m} min` : `há ${Math.round(m / 60)} h`; };

  /* ================= Guardar e buscar (em partes de 700 KB) ================= */
  async function subirPartes(col, id, sub, blob, onProg) {
    const buf = new Uint8Array(await blob.arrayBuffer()), n = Math.max(1, Math.ceil(buf.length / PARTE)); let prox = 0, feitos = 0;
    const um = async () => { while (prox < n) { const i = prox++; await fb.setDoc(D(col, id, sub, String(i).padStart(4, "0")), { d: fb.Bytes.fromUint8Array(buf.subarray(i * PARTE, (i + 1) * PARTE)) }); feitos++; if (onProg) onProg(feitos / n); } };
    await Promise.all([um(), um(), um()]); return n;
  }
  const BL = new Map();
  function baixar(col, id, sub, tipo) {
    const k = col + "/" + id + "/" + sub; if (BL.has(k)) return BL.get(k);
    const p = fb.getDocs(C(col, id, sub)).then(s => { if (!s.docs.length) throw { code: "not-found" }; return new Blob(s.docs.slice().sort((a, b) => a.id.localeCompare(b.id)).map(d => d.data().d.toUint8Array()), { type: tipo }); });
    BL.set(k, p); p.catch(() => BL.delete(k));
    if (BL.size > 24) { const k0 = BL.keys().next().value; BL.delete(k0); }
    return p;
  }
  async function apagarTudo(col, id) {
    for (const sub of ["partes", "som", "vistos"]) { try { const s = await fb.getDocs(C(col, id, sub)); await Promise.all(s.docs.map(d => fb.deleteDoc(d.ref))); } catch (e) { } }
    try { await fb.deleteDoc(D(col, id)); } catch (e) { }
  }

  /* ================= Lista de Flashes (Conversas e perfis) ================= */
  const FL = { porUid: new Map(), meus: [], carregando: false, ultimo: 0, vistos: new Set(), dest: new Map() };
  X.aoTrocarUsuario.push(u => { FL.porUid = new Map(); FL.meus = []; FL.ultimo = 0; FL.dest = new Map(); FL.vistos = new Set(u ? lerLS("cs.flv." + u.uid, []) : []); });
  const ativo = f => (f.expira || 0) > Date.now();
  async function carregarFlashes(forcar) {
    const nSeg = (SO.seguindo || new Set()).size;
    if (FL.nSeg !== nSeg) { FL.nSeg = nSeg; forcar = true; }
    if (!eu() || FL.carregando || (!forcar && Date.now() - FL.ultimo < 120000)) return;
    FL.carregando = true;
    try {
      const seg = [...(SO.seguindo || [])].filter(u => !SO.bloqueados.has(u)), lotes = [];
      for (let i = 0; i < seg.length && i < 300; i += 30) lotes.push(seg.slice(i, i + 30));
      const res = await Promise.all([
        fb.getDocs(fb.query(C("flashes"), fb.where("dono", "==", eu()))),
        fb.getDocs(fb.query(C("flashesPriv"), fb.where("dono", "==", eu()))),
        fb.getDocs(fb.query(C("flashesPriv"), fb.where("para", "array-contains", eu()))),
        ...lotes.map(l => fb.getDocs(fb.query(C("flashes"), fb.where("dono", "in", l))))
      ].map(p => p.catch(e => { console.warn(e); return { docs: [] }; })));
      const todos = [];
      res.forEach((s, i) => s.docs.forEach(d => todos.push({ id: d.id, col: i === 1 || i === 2 ? "flashesPriv" : "flashes", ...d.data() })));
      const vistosIds = new Set(); const unicos = todos.filter(f => !vistosIds.has(f.col + f.id) && vistosIds.add(f.col + f.id));
      /* os meus que venceram: apaga para liberar espaço */
      unicos.filter(f => f.dono === eu() && !ativo(f)).forEach(f => apagarTudo(f.col, f.id));
      const vivos = unicos.filter(f => ativo(f) && !SO.bloqueados.has(f.dono) && !(window.CS_MOD && CS_MOD.esconder("flash", f.id, f.dono))).sort((a, b) => (a.criado || 0) - (b.criado || 0));
      FL.meus = vivos.filter(f => f.dono === eu());
      FL.porUid = new Map();
      vivos.filter(f => f.dono !== eu()).forEach(f => { if (!FL.porUid.has(f.dono)) FL.porUid.set(f.dono, []); FL.porUid.get(f.dono).push(f); });
      FL.ultimo = Date.now();
    } finally { FL.carregando = false; pintar(); }
  }
  const todosVistos = lista => lista.every(f => FL.vistos.has(f.id));
  function marcarVisto(f) {
    if (FL.vistos.has(f.id) || f.dono === eu()) return;
    FL.vistos.add(f.id); gravarLS("cs.flv." + eu(), [...FL.vistos].slice(-400));
    fb.setDoc(D(f.col, f.id, "vistos", eu()), { em: TS() }).catch(() => { });
  }
  const anel = (uid, html, tam) => {
    const l = uid === eu() ? FL.meus : FL.porUid.get(uid);
    if (!l || !l.length) return html;
    return `<button class="cs-fl-anel ${todosVistos(l) ? "visto" : ""}" data-s="fl-ver" data-id="${esc(uid)}" aria-label="Ver Flash" style="--t:${tam || 96}px">${html}</button>`;
  };
  X.perfilAv = (uid, html) => anel(uid, html, 96);

  /* cartões dos Flashes no topo do Mural */
  const cartoesFlash = () => {
    carregarFlashes(false);
    const pessoas = [...FL.porUid.entries()].sort((a, b) => (todosVistos(a[1]) - todosVistos(b[1])) || (b[1][b[1].length - 1].criado - a[1][a[1].length - 1].criado));
    const meu = SO.eu || {};
    /* cartões retangulares como os status do WhatsApp: miniatura meio transparente e a foto do perfil no meio */
    const fundo = l => { const f = l.find(x => !FL.vistos.has(x.id)) || l[l.length - 1]; return f && f.thumb && /^data:image\//.test(f.thumb) ? ` style="background-image:url('${esc(f.thumb)}')"` : ""; };
    const cartao = (s, uid, l, nome, p, extra) => `<button class="cs-fl-card ${l.length && !todosVistos(l) ? "novo" : ""} ${l.length ? "" : "vazio"}" data-s="${s}" ${uid ? `data-id="${esc(uid)}"` : ""} role="listitem" aria-label="${esc(nome)}">
        <span class="cs-fl-bg"${l.length ? fundo(l) : ""}></span><span class="cs-fl-av">${av(p, 60, uid || eu())}${extra || ""}</span><span class="cs-fl-nm">${esc(nome)}</span></button>`;
    return `<div class="cs-fl-faixa cs-fl-cards" role="list" aria-label="Flashes">
      ${cartao("fl-meu", null, FL.meus, FL.meus.length ? "Seu Flash" : "Criar Flash", meu, FL.meus.length ? "" : `<i class="cs-fl-mais">${I.mais}</i>`)}
      ${pessoas.map(([uid, l]) => { const p = P(uid); return cartao("fl-ver", uid, l, (p.nome || "").split(" ")[0], p); }).join("")}
    </div>`;
  };
  X.muralTopo.unshift(cartoesFlash);
  /* ===== Notificações (no lugar do Mural): Flashes novos; a aba some quando não há nada ===== */
  const novosFlash = () => [...FL.porUid.entries()].filter(([u, l]) => !todosVistos(l));
  X.notificacoes.push({ n: () => novosFlash().length });
  X.depois.push(() => { if (eu()) carregarFlashes(false); });
  X.tabViews.notif = () => {
    const l = novosFlash();
    return `<div class="cs-cab"><h1>Notificações</h1>${l.length ? `<button class="cs-link" data-s="notif-limpar">Limpar tudo</button>` : ""}</div>
      ${cartoesFlash()}
      ${l.length ? `<div class="cs-menu card flat cs-notif">${l.map(([u, fs]) => { const p = P(u), f = fs[fs.length - 1];
        return `<button data-s="fl-ver" data-id="${esc(u)}">${av(p, 44, u)}<span><b>${esc(p.nome)}</b><small>Flash novo · ${haQuanto(f.criado || Date.now())}</small></span>${f.thumb ? `<img class="cs-flm-t" src="${f.thumb}" alt="">` : ""}</button>`; }).join("")}</div>`
        : `<div class="cs-pf-vazio">${I.flash}<span>Tudo em dia</span></div>`}`;
  };
  X.acoes["notif-limpar"] = () => {
    novosFlash().forEach(([u, l]) => l.forEach(f => FL.vistos.add(f.id)));
    gravarLS("cs.flv." + eu(), [...FL.vistos].slice(-400)); pintar();
  };
  X.acoes["fl-meu"] = () => {
    if (!FL.meus.length) return abrirCriador("flash");
    window.abrirSheet(`<div class="sheet-h"><h2>Seu Flash</h2></div><div class="cs-menu">
      <button data-s="fl-ver" data-id="${esc(eu())}">${I.olho}<span><b>Ver meus Flashes</b><small>${FL.meus.length} ativo${FL.meus.length > 1 ? "s" : ""} · somem 24 h depois</small></span></button>
      <button data-s="fl-novo">${I.camera}<span><b>Novo Flash</b></span></button>
      ${FL.meus.map((f, i) => `<button data-s="fl-apagar-um" data-v="${i}">${f.thumb ? `<img class="cs-flm-t" src="${f.thumb}" alt="">` : I.flash}<span><b>Apagar Flash ${i + 1}</b><small>${haQuanto(f.criado || Date.now())}${f.legenda ? " · " + esc(f.legenda.slice(0, 40)) : ""}</small></span><i class="cs-flm-lixo">${I.lixo}</i></button>`).join("")}</div>`);
  };
  X.acoes["fl-apagar-um"] = el => {
    const f = FL.meus[+el.dataset.v]; if (!f) return;
    window.abrirSheet(`<div class="sheet-h"><h2>Apagar este Flash?</h2></div>${f.thumb ? `<img class="cs-flm-big" src="${f.thumb}" alt="">` : ""}
      <button class="btn perigo cs-grande" data-s="fl-apagar-um-ok" data-id="${esc(f.id)}">${I.lixo} Apagar</button><button class="btn ghost" data-s="fechar">Cancelar</button>`);
  };
  X.acoes["fl-apagar-um-ok"] = async el => {
    const f = FL.meus.find(x => x.id === el.dataset.id); window.fecharSheet(); if (!f) return;
    try { await apagarTudo(f.col, f.id); FL.meus = FL.meus.filter(x => x.id !== f.id); toast("Flash apagado."); pintar(); }
    catch (e) { toast(msgErro(e)); }
  };
  X.acoes["fl-novo"] = () => { window.fecharSheet(); abrirCriador("flash"); };
  X.acoes["fl-ver"] = el => {
    window.fecharSheet(); const uid = el.dataset.id;
    const lista = uid === eu() ? FL.meus : FL.porUid.get(uid); if (!lista || !lista.length) return;
    const ordem = uid === eu() ? [eu()] : [...FL.porUid.keys()];
    const i0 = lista.findIndex(f => !FL.vistos.has(f.id));
    abrirVisor({ grupos: ordem.map(u => ({ uid: u, itens: u === eu() ? FL.meus : FL.porUid.get(u) })), g: Math.max(0, ordem.indexOf(uid)), i: uid === eu() ? 0 : Math.max(0, i0), tipo: "flash" });
  };

  /* ================= Destaques no perfil ================= */
  function carregarDest(uid) {
    if (FL.dest.has(uid)) return FL.dest.get(uid);
    FL.dest.set(uid, null);
    fb.getDocs(fb.query(C("destaques"), fb.where("dono", "==", uid))).then(s => {
      FL.dest.set(uid, s.docs.map(d => ({ id: d.id, col: "destaques", ...d.data() })).sort((a, b) => (a.criado || 0) - (b.criado || 0))); pintar();
    }).catch(e => { console.warn(e); FL.dest.set(uid, []); });
    return null;
  }
  X.perfilExtra = (uid, meu) => {
    const l = carregarDest(uid);
    if (!meu && (!l || !l.length)) return "";
    return `<section class="cs-dest"><h2 class="cs-sec">${I.estrela} Destaques ${meu ? `<small class="muted">${(l || []).length}/${MAXDEST}</small>` : ""}${meu && l && l.length ? `<button class="cs-dest-ed" data-s="dest-gerenciar">Editar</button>` : ""}</h2>
      <div class="cs-dest-l">
        ${(l || []).map((d, i) => `<button class="cs-dest-it" data-s="dest-ver" data-id="${esc(uid)}" data-v="${i}" aria-label="Ver destaque ${i + 1}">${d.thumb ? `<img src="${d.thumb}" alt="">` : `<span>${d.tipo === "video" ? I.play : I.img}</span>`}${d.tipo === "video" ? `<i>${I.play}</i>` : ""}</button>`).join("")}
        ${meu && (l || []).length < MAXDEST ? `<button class="cs-dest-it novo" data-s="dest-novo" aria-label="Adicionar destaque">${I.mais}<small>Adicionar</small></button>` : ""}
        ${l == null ? `<span class="spin sm"></span>` : ""}
      </div></section>`;
  };
  X.acoes["dest-ver"] = el => { const l = FL.dest.get(el.dataset.id) || []; if (l.length) abrirVisor({ grupos: [{ uid: el.dataset.id, itens: l }], g: 0, i: +el.dataset.v || 0, tipo: "destaque" }); };
  X.acoes["dest-novo"] = () => {
    const l = FL.dest.get(eu()) || [];
    if (l.length >= MAXDEST) return toast(`Você já tem ${MAXDEST} destaques. Remova um para adicionar outro.`);
    if (FL.meus.length) return window.abrirSheet(`<div class="sheet-h"><h2>Novo destaque</h2></div><div class="cs-menu">
      <button data-s="dest-criar">${I.camera}<span><b>Foto ou vídeo novo</b></span></button>
      <button data-s="fl-ver" data-id="${esc(eu())}">${I.flash}<span><b>Destacar um dos meus Flashes</b></span></button></div>`);
    abrirCriador("destaque");
  };
  /* apagar destaques direto pelo perfil */
  X.acoes["dest-gerenciar"] = () => {
    const l = FL.dest.get(eu()) || [];
    if (!l.length) return toast("Você ainda não tem destaques.");
    window.abrirSheet(`<div class="sheet-h"><h2>Seus destaques</h2></div><div class="cs-menu">
      ${l.map((d, i) => `<button data-s="dest-apagar" data-id="${esc(d.id)}">${d.thumb ? `<img class="cs-flm-t" src="${d.thumb}" alt="">` : I.estrela}<span><b>Destaque ${i + 1}</b><small>${d.tipo === "video" ? "Vídeo" : "Foto"}${d.legenda ? " · " + esc(d.legenda.slice(0, 40)) : ""}</small></span><i class="cs-flm-lixo">${I.lixo}</i></button>`).join("")}</div>`);
  };
  X.acoes["dest-apagar"] = el => {
    const d = (FL.dest.get(eu()) || []).find(x => x.id === el.dataset.id); if (!d) return;
    window.abrirSheet(`<div class="sheet-h"><h2>Apagar este destaque?</h2></div>${d.thumb ? `<img class="cs-flm-big" src="${d.thumb}" alt="">` : ""}
      <button class="btn perigo cs-grande" data-s="dest-apagar-ok" data-id="${esc(d.id)}">${I.lixo} Apagar</button><button class="btn ghost" data-s="fechar">Cancelar</button>`);
  };
  X.acoes["dest-apagar-ok"] = async el => {
    const id = el.dataset.id; window.fecharSheet();
    try {
      await apagarTudo("destaques", id);
      const ainda = await fb.getDoc(D("destaques", id)).then(x => x.exists()).catch(() => false);
      if (ainda) throw new Error("não apagou");
      FL.dest.set(eu(), (FL.dest.get(eu()) || []).filter(x => x.id !== id)); toast("Destaque apagado."); pintar();
    } catch (e) { console.warn(e); toast("Não foi possível apagar agora. Tente de novo."); }
  };
  X.acoes["dest-criar"] = () => { window.fecharSheet(); abrirCriador("destaque"); };

  /* ================= Visualizador de Flashes e Destaques ================= */
  const VW = { el: null, s: null, t0: 0, pausa: false, dur: 6, gasto: 0, raf: 0, midia: null, aud: null, urls: [] };
  function abrirVisor(estado) {
    fecharVisorFl();
    const el = document.createElement("div"); el.className = "cs-flv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", estado.tipo === "destaque" ? "Destaques" : "Flash");
    document.body.appendChild(el); VW.el = el; VW.s = estado; document.body.classList.add("cs-vis-on");
    let x0 = 0, y0 = 0, tq = 0, segurou = null;
    el.addEventListener("pointerdown", e => { if (e.target.closest("button,input,textarea,.cs-flv-pe")) return; x0 = e.clientX; y0 = e.clientY; tq = Date.now(); segurou = setTimeout(() => pausar(true), 220); });
    el.addEventListener("pointerup", e => {
      if (e.target.closest("button,input,textarea,.cs-flv-pe")) return;
      clearTimeout(segurou); const longo = Date.now() - tq > 220; if (VW.pausa && longo) { pausar(false); return; }
      const dy = e.clientY - y0; if (dy > 90) return fecharVisorFl();
      if (!longo) navegar(e.clientX < el.clientWidth * 0.33 ? -1 : 1);
    });
    mostrarItem();
  }
  function itemAtual() { const s = VW.s, g = s && s.grupos[s.g]; return g && g.itens[s.i]; }
  function limparMidia() {
    cancelAnimationFrame(VW.raf);
    if (VW.midia && VW.midia.pause) { VW.midia.pause(); VW.midia.removeAttribute("src"); }
    if (VW.aud) { VW.aud.pause(); VW.aud.removeAttribute("src"); }
    VW.urls.forEach(u => URL.revokeObjectURL(u)); VW.urls = []; VW.midia = null; VW.aud = null;
  }
  async function mostrarItem() {
    limparMidia();
    const s = VW.s, g = s.grupos[s.g], f = itemAtual(); if (!f) return fecharVisorFl();
    const meu = g.uid === eu(), p = P(g.uid);
    if (window.CS_SEGURO) window.CS_SEGURO("flash", f.col === "flashesPriv");
    VW.dur = f.tipo === "video" ? (f.dur || 10) : (f.dur || 6); VW.gasto = 0; VW.pausa = false;
    VW.el.innerHTML = `<div class="cs-flv-barras">${g.itens.map((_, i) => `<i><b style="width:${i < s.i ? 100 : 0}%"></b></i>`).join("")}</div>
      <div class="cs-flv-top">${av(p, 38, g.uid)}<span><b>${esc(meu ? "Você" : p.nome || "")}</b><small>${s.tipo === "destaque" ? "Destaque" : haQuanto(f.criado || Date.now())}${f.col === "flashesPriv" ? " · para algumas pessoas" : ""}</small></span>
        ${f.musica || f.mus ? `<button class="cs-vbt" data-s="flv-som" aria-label="Som">${lerLS("cs.flsom", true) ? I.som : I.semSom}</button>` : ""}
        <button class="cs-vbt" data-s="flv-fechar" aria-label="Fechar">${I.fechar}</button></div>
      <div class="cs-flv-palco"><div class="spin"></div></div>
      ${f.legenda ? `<p class="cs-flv-leg">${esc(f.legenda)}</p>` : ""}
      <div class="cs-flv-pe">${meu ? `${s.tipo === "flash" ? `<button class="cs-flv-bt" data-s="flv-vistos">${I.olho}<span id="flv-nv"></span><span class="cs-flv-nc" id="flv-nc" hidden>${I.coracao}<b></b></span></button><button class="cs-flv-bt" data-s="flv-destacar" aria-label="Destacar">${I.estrela}</button><button class="cs-flv-bt" data-s="flv-editar" aria-label="Editar">${I.lapis}</button>` : ""}
          <button class="cs-flv-bt" data-s="flv-apagar" aria-label="${s.tipo === "destaque" ? "Remover" : "Apagar"}">${I.lixo}</button>`
        : s.tipo === "flash" ? `<button class="cs-flv-bt cs-flv-cur ${curtiLocal(f.id) ? "on" : ""}" data-s="flv-curtir" aria-pressed="${curtiLocal(f.id)}" aria-label="Curtir">${I.coracao}</button><button class="cs-flv-bt cs-flv-emo ${emoLocal(f.id) ? "on" : ""}" data-s="flv-emo" aria-label="Reagir">${emoLocal(f.id) || I.emoji}</button><input class="in cs-flv-resp" id="flv-resp" maxlength="500" placeholder="Responder a ${esc((p.nome || "").split(" ")[0])}…" aria-label="Responder"><button class="cs-flv-bt env" data-s="flv-responder" aria-label="Enviar resposta">${I.enviar}</button>` : `<button class="cs-flv-bt cs-flv-emo ${emoLocal(f.id) ? "on" : ""}" data-s="flv-emo" aria-label="Reagir">${emoLocal(f.id) || I.emoji}</button><input class="in cs-flv-resp" id="flv-resp" maxlength="500" placeholder="Responder a ${esc((p.nome || "").split(" ")[0])}…" aria-label="Responder"><button class="cs-flv-bt env" data-s="flv-responder" aria-label="Enviar resposta">${I.enviar}</button>`}</div>`;
    if (meu && s.tipo === "flash") fb.getDocs(C(f.col, f.id, "vistos")).then(q => {
      if (itemAtual() !== f) return;
      const e = $("#flv-nv"), c = $("#flv-nc"), n = q.docs.filter(d => d.data().curtiu).length, em = q.docs.map(d => d.data().emo).filter(Boolean);
      if (e) e.textContent = `${q.size}`;
      if (c && (n || em.length)) { c.hidden = false; c.innerHTML = (n ? `${I.coracao}<b>${n}</b>` : "") + (em.length ? `<i class="cs-flv-emos">${[...new Set(em)].slice(0, 3).join("")}</i><b>${em.length}</b>` : ""); }
    }).catch(() => { });
    const meuItem = f;
    try {
      const blob = await baixar(f.col, f.id, "partes", f.mime || (f.tipo === "video" ? "video/webm" : "image/jpeg"));
      if (itemAtual() !== meuItem || !VW.el) return;
      const u = URL.createObjectURL(blob); VW.urls.push(u);
      const palco = VW.el.querySelector(".cs-flv-palco");
      if (f.tipo === "video") {
        palco.innerHTML = `<video playsinline preload="auto" src="${u}"></video>`; VW.midia = palco.querySelector("video");
        VW.midia.volume = f.musica ? 0.35 : 1; VW.midia.muted = f.semSomOriginal || false;
        await new Promise(r => { VW.midia.onloadedmetadata = r; VW.midia.onerror = r; setTimeout(r, 4000); });
        if (isFinite(VW.midia.duration) && VW.midia.duration > 0) VW.dur = Math.min(MAXDUR, VW.midia.duration);
        VW.midia.play().catch(() => { });
      } else palco.innerHTML = `<img src="${u}" alt="">`;
      if (f.musica) {
        try {
          const mb = await baixar(f.col, f.id, "som", f.musicaMime || "audio/webm"); if (itemAtual() !== meuItem) return;
          const mu = URL.createObjectURL(mb); VW.urls.push(mu); VW.aud = new Audio(mu); VW.aud.muted = !lerLS("cs.flsom", true); VW.aud.play().catch(() => { });
        } catch (e) { }
      } else if (f.mus) {
        try {
          const u = f.mus.fonte === "chatmil" ? await X.urlMusica({ id: f.mus.id }) : (X.urlLocalMusica ? X.urlLocalMusica(f.mus.url) : f.mus.url); if (itemAtual() !== meuItem || !u) return;
          if (VW.midia && f.tipo === "video") VW.midia.volume = 0.35;
          const a = new Audio(u); VW.aud = a; a.muted = !lerLS("cs.flsom", true);
          a.addEventListener("loadedmetadata", () => { try { a.currentTime = f.mus.inicio || 0; } catch (e) { } a.play().catch(() => { }); }, { once: true });
        } catch (e) { }
      }
      if (s.tipo === "flash") marcarVisto(f);
      VW.t0 = performance.now(); tique();
      preCarregar();
    } catch (e) {
      console.warn(e); const palco = VW.el && VW.el.querySelector(".cs-flv-palco");
      if (palco) palco.innerHTML = `<div class="cs-ap-erro"><b>${e && e.code === "not-found" ? "Este Flash não está mais disponível." : "Não foi possível carregar."}</b></div>`;
      VW.t0 = performance.now(); VW.dur = 3; tique();
    }
  }
  function preCarregar() {
    const s = VW.s, g = s.grupos[s.g], prox = g.itens[s.i + 1] || (s.grupos[s.g + 1] && s.grupos[s.g + 1].itens[0]);
    if (prox) baixar(prox.col, prox.id, "partes", prox.mime || "").catch(() => { });
  }
  function tique() {
    cancelAnimationFrame(VW.raf);
    const passo = () => {
      if (!VW.el) return;
      const agora = performance.now();
      if (!VW.pausa) { VW.gasto += (agora - VW.t0) / 1000; }
      VW.t0 = agora;
      const p = Math.min(1, VW.gasto / VW.dur), b = VW.el.querySelectorAll(".cs-flv-barras b")[VW.s.i]; if (b) b.style.width = (p * 100) + "%";
      if (p >= 1) return navegar(1);
      VW.raf = requestAnimationFrame(passo);
    };
    VW.raf = requestAnimationFrame(passo);
  }
  function pausar(sim) {
    VW.pausa = sim; if (VW.midia && VW.midia.play) sim ? VW.midia.pause() : VW.midia.play().catch(() => { });
    if (VW.aud) sim ? VW.aud.pause() : VW.aud.play().catch(() => { });
    if (VW.el) VW.el.classList.toggle("pausado", sim);
  }
  function navegar(d) {
    const s = VW.s; if (!s) return;
    const g = s.grupos[s.g];
    if (d > 0) { if (s.i < g.itens.length - 1) s.i++; else if (s.g < s.grupos.length - 1) { s.g++; s.i = 0; } else return fecharVisorFl(); }
    else { if (s.i > 0) s.i--; else if (s.g > 0) { s.g--; s.i = s.grupos[s.g].itens.length - 1; } else { VW.gasto = 0; return; } }
    mostrarItem();
  }
  function fecharVisorFl() {
    limparMidia(); if (VW.el) VW.el.remove(); VW.el = null; VW.s = null;
    if (window.CS_SEGURO) window.CS_SEGURO("flash", false);
    if (!document.querySelector(".cs-vis")) document.body.classList.remove("cs-vis-on");
    pintar();
  }
  X.acoes["flv-fechar"] = fecharVisorFl;
  X.acoes["flv-som"] = el => { const on = !lerLS("cs.flsom", true); gravarLS("cs.flsom", on); if (VW.aud) VW.aud.muted = !on; el.innerHTML = on ? I.som : I.semSom; };
  document.addEventListener("focusin", e => { if (e.target.id === "flv-resp") pausar(true); });
  document.addEventListener("keydown", e => {
    if (!VW.el) return;
    if (e.target.id === "flv-resp") { if (e.key === "Enter") { e.preventDefault(); X.acoes["flv-responder"](); } return; }
    if (e.key === "Escape") fecharVisorFl(); if (e.key === "ArrowRight") navegar(1); if (e.key === "ArrowLeft") navegar(-1);
  });
  X.acoes["flv-responder"] = async (el, ev, textoPronto) => {
    const inp = $("#flv-resp"), t = textoPronto || (inp ? inp.value.trim() : ""), f = itemAtual(); if (!t || !f) return;
    if (ofensivo(t)) return toast("Mensagem não enviada: tem palavras ofensivas ou preconceituosas.");
    const id = [eu(), f.dono].sort().join("_");
    try {
      if (!SO.chats.some(c => c.id === id)) {
        const s = await fb.getDoc(D("chats", id)).catch(() => null);
        if (!s || !s.exists()) await fb.setDoc(D("chats", id), { tipo: "direto", membros: [eu(), f.dono].sort(), criadoPor: eu(), criadoEm: TS(), atualizadoEm: TS(), ultima: null });
        await new Promise(r => setTimeout(r, 400));
      }
      if (!SO.chats.some(c => c.id === id)) SO.chats.push({ id, tipo: "direto", membros: [eu(), f.dono].sort() });
      const ok = await enviarMsg(id, { texto: "↩ Flash: " + t });
      if (ok !== false) { if (!textoPronto && inp) { inp.value = ""; inp.blur(); toast("Resposta enviada."); } pausar(false); }
    } catch (e) { toast("Não foi possível responder: a pessoa pode aceitar mensagens só de quem ela segue."); }
  };
  /* curtir (quem vê); o dono vê quem curtiu e quem visualizou */
  const curtiLocal = id => !!(lerLS("cs.flc." + eu(), {})[id]);
  X.acoes["flv-curtir"] = async el => {
    const f = itemAtual(); if (!f || f.dono === eu()) return;
    const m = lerLS("cs.flc." + eu(), {}), on = !m[f.id];
    if (on) m[f.id] = Date.now(); else delete m[f.id];
    const ks = Object.keys(m); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(k => delete m[k]);
    gravarLS("cs.flc." + eu(), m);
    el.classList.toggle("on", on); el.setAttribute("aria-pressed", String(on));
    if (on) { el.classList.remove("pulo"); void el.offsetWidth; el.classList.add("pulo"); try { navigator.vibrate && navigator.vibrate(18); } catch (e) { } }
    try { await fb.setDoc(D(f.col, f.id, "vistos", eu()), { em: TS(), curtiu: on }, { merge: true }); }
    catch (e) { console.warn(e); toast("Não foi possível curtir agora."); }
  };
  X.acoes["flv-vistos"] = async () => {
    const f = itemAtual(); if (!f) return; pausar(true);
    try {
      const s = await fb.getDocs(C(f.col, f.id, "vistos"));
      const l = s.docs.map(d => ({ u: d.id, ...d.data() })).sort((a, b) => ((b.curtiu || b.emo) ? 1 : 0) - ((a.curtiu || a.emo) ? 1 : 0) || A.ms(b.em) - A.ms(a.em));
      const nc = l.filter(x => x.curtiu).length, ne = l.filter(x => x.emo).length;
      await Promise.all(l.slice(0, 80).map(x => SO.perfis[x.u] ? null : fb.getDoc(D("users", x.u)).then(d => { if (d.exists()) SO.perfis[x.u] = A.pub(x.u, d.data()); }).catch(() => { })));
      window.abrirSheet(`<div class="sheet-h"><h2>${I.olho} ${l.length}${nc ? ` <span class="cs-flv-nc on">${I.coracao}<b>${nc}</b></span>` : ""}${ne ? ` <span class="cs-flv-nc on">${I.emoji}<b>${ne}</b></span>` : ""}</h2></div>
        ${l.length ? `<div class="cs-menu">${l.map(x => { const p = P(x.u); return `<button data-s="ver-perfil" data-id="${esc(x.u)}">${av(p, 40, x.u)}<span><b>${esc(p.nome)}</b><small>${x.em ? haQuanto(A.ms(x.em)) : ""}</small></span>${x.emo ? `<i class="cs-flv-emo-i">${esc(x.emo)}</i>` : ""}${x.curtiu ? `<i class="cs-flv-cur-i">${I.coracao}</i>` : ""}</button>`; }).join("")}</div>` : `<p class="muted cs-flv-ninguem">${I.olho} 0</p>`}`);
    } catch (e) { toast(msgErro(e)); }
  };
  /* reagir com emoji (quem vê); o dono vê quem mandou */
  const EMOS = ["😍", "😂", "😮", "😢", "🔥", "👏"];
  const emoLocal = id => (lerLS("cs.fle." + eu(), {})[id] || "");
  X.acoes["flv-emo"] = el => {
    const pe = el.closest(".cs-flv-pe"); if (!pe) return;
    const ja = VW.el.querySelector(".cs-flv-emos-bar"); if (ja) { ja.remove(); pausar(false); return; }
    pausar(true);
    pe.insertAdjacentHTML("beforebegin", `<div class="cs-flv-emos-bar">${EMOS.map(e => `<button data-s="flv-emo-ok" data-v="${e}" class="${emoLocal((itemAtual() || {}).id) === e ? "on" : ""}">${e}</button>`).join("")}</div>`);
  };
  X.acoes["flv-emo-ok"] = async el => {
    const f = itemAtual(); if (!f || f.dono === eu()) return;
    const m = lerLS("cs.fle." + eu(), {}), v = m[f.id] === el.dataset.v ? "" : el.dataset.v;
    if (v) m[f.id] = v; else delete m[f.id];
    const ks = Object.keys(m); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(k => delete m[k]);
    gravarLS("cs.fle." + eu(), m);
    const bar = VW.el.querySelector(".cs-flv-emos-bar"); if (bar) bar.remove();
    const b = VW.el.querySelector("[data-s=flv-emo]"); if (b) { b.innerHTML = v || I.emoji; b.classList.toggle("on", !!v); }
    if (v) { const voa = document.createElement("div"); voa.className = "cs-flv-voa"; voa.textContent = v; VW.el.appendChild(voa); setTimeout(() => voa.remove(), 1200); try { navigator.vibrate && navigator.vibrate(15); } catch (e) { } }
    pausar(false);
    if (VW.s && VW.s.tipo !== "flash") { if (v) X.acoes["flv-responder"](null, null, v); return; }
    try { await fb.setDoc(D(f.col, f.id, "vistos", eu()), { em: TS(), emo: v || null }, { merge: true }); } catch (e) { console.warn(e); }
  };
  /* editar a legenda depois de postar (só o dono) */
  X.acoes["flv-editar"] = () => {
    const f = itemAtual(); if (!f) return; pausar(true);
    window.abrirSheet(`<div class="sheet-h"><h2>Editar</h2></div><textarea class="in" id="flv-ed-leg" maxlength="200" rows="3" placeholder="Legenda">${esc(f.legenda || "")}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn" data-s="fechar" style="flex:1">Cancelar</button><button class="btn primary" data-s="flv-editar-ok" style="flex:1">Salvar</button></div>`);
    setTimeout(() => { const t = $("#flv-ed-leg"); if (t) t.focus(); }, 80);
  };
  X.acoes["flv-editar-ok"] = async () => {
    const f = itemAtual(), t = $("#flv-ed-leg"); if (!f || !t) return;
    const leg = t.value.trim().slice(0, 200);
    if (leg && ofensivo(leg)) return toast("Tem palavras não permitidas.");
    try { await fb.updateDoc(D(f.col, f.id), { legenda: leg }); f.legenda = leg; window.fecharSheet(); mostrarItem(); toast("Salvo."); }
    catch (e) { console.warn(e); toast(msgErro(e)); }
  };
  X.acoes["flv-apagar"] = async () => {
    const f = itemAtual(), s = VW.s; if (!f) return; pausar(true);
    window.abrirSheet(`<div class="sheet-h"><h2>${s.tipo === "destaque" ? "Remover este destaque?" : "Apagar este Flash?"}</h2></div>
      <div class="row"><button class="btn" data-s="fechar" style="flex:1">Cancelar</button><button class="btn cs-perigo-f" data-s="flv-apagar-ok" style="flex:1">${s.tipo === "destaque" ? "Remover" : "Apagar"}</button></div>`);
  };
  X.acoes["flv-apagar-ok"] = async () => {
    window.fecharSheet(); const f = itemAtual(), s = VW.s; if (!f) return;
    await apagarTudo(f.col, f.id);
    if (s.tipo === "destaque") FL.dest.set(eu(), (FL.dest.get(eu()) || []).filter(x => x.id !== f.id)); else FL.meus = FL.meus.filter(x => x.id !== f.id);
    const g = s.grupos[s.g]; g.itens = g.itens.filter(x => x.id !== f.id);
    toast(s.tipo === "destaque" ? "Destaque removido." : "Flash apagado.");
    if (!g.itens.length) return fecharVisorFl(); s.i = Math.min(s.i, g.itens.length - 1); mostrarItem();
  };
  X.acoes["flv-destacar"] = async () => {
    const f = itemAtual(); if (!f) return; pausar(true);
    const l = FL.dest.get(eu()) || (await fb.getDocs(fb.query(C("destaques"), fb.where("dono", "==", eu()))).then(s => s.docs.map(d => ({ id: d.id, ...d.data() }))).catch(() => []));
    if (l.length >= MAXDEST) return toast(`Você já tem ${MAXDEST} destaques. Remova um no seu perfil.`);
    if (l.some(d => d.origem === f.id)) return toast("Este Flash já está nos destaques.");
    const barra = M.barraEnvio("destaque");
    try {
      const midia = await baixar(f.col, f.id, "partes", f.mime), som = f.musica ? await baixar(f.col, f.id, "som", f.musicaMime).catch(() => null) : null;
      await gravar("destaques", { midia, mime: f.mime, tipo: f.tipo, dur: f.dur, legenda: f.legenda || "", thumb: f.thumb || null, som, somMime: f.musicaMime, semSomOriginal: !!f.semSomOriginal, origem: f.id }, barra);
      FL.dest.delete(eu()); toast("Adicionado aos Destaques do seu perfil.");
    } catch (e) { console.warn(e); toast(msgErro(e)); }
    barra(null); pausar(false);
  };

  /* ================= Criar Flash: câmera, efeitos, música, quem vê ================= */
  const TONS = [["natural", "Natural", ""], ["quente", "Quente", "sepia(.16) saturate(1.12)"], ["rosado", "Rosado", "hue-rotate(-6deg) saturate(1.16)"],
    ["bronze", "Bronze", "sepia(.28) saturate(1.28) contrast(1.04)"], ["frio", "Frio", "hue-rotate(8deg) saturate(.92) brightness(1.02)"], ["pb", "P&B", "grayscale(1) contrast(1.08)"]];
  const maxDur = () => CR.destino === "xflesh" ? 60 : MAXDUR;
  const nomeDestino = () => ({ flash: "Novo Flash", destaque: "Novo destaque", xflesh: "Novo MyFlash" })[CR.destino] || "Novo Flash";
  const CR = { el: null, destino: "flash", stream: null, frente: true, modo: "foto", ef: lerLS("cs.flef", { suave: 0.35, luz: 0.2, tom: "natural" }),
    gravando: null, partes: [], tGrav: 0, timer: null, raf: 0, fonte: null, fonteTipo: null, blob: null, musica: null, legenda: "", publico: null, para: [], somOriginal: true, cv: null };
  function filtroDe(ef, extra) {
    const luz = ef.luz ? `brightness(${(1 + ef.luz * 0.22).toFixed(3)}) contrast(${(1 - ef.luz * 0.06).toFixed(3)})` : "";
    const tom = (TONS.find(t => t[0] === ef.tom) || TONS[0])[2];
    return [extra || "", luz, tom].join(" ").trim() || "none";
  }
  function dims(src) { return src.videoWidth ? [src.videoWidth, src.videoHeight] : [src.naturalWidth || src.width, src.naturalHeight || src.height]; }
  function cobrir(cx, src, W, H, espelho) {
    const [w, h] = dims(src); if (!w || !h) return;
    const k = Math.max(W / w, H / h), dw = w * k, dh = h * k;
    cx.save(); if (espelho) { cx.translate(W, 0); cx.scale(-1, 1); }
    cx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); cx.restore();
  }
  /* efeitos leves: “suavizar pele” mistura uma cópia desfocada clareando só as partes mais escuras (marcas, rugas) */
  function comEfeito(cx, W, H, src, ef, espelho) {
    if (ef.foco) {
      const m = Math.min(W, H);
      cx.filter = filtroDe(ef, `blur(${Math.max(4, m / 60).toFixed(1)}px)`); cobrir(cx, src, W, H, espelho);
      cx.save(); cx.beginPath(); cx.ellipse(ef.foco.x * W, ef.foco.y * H, m * 0.3, m * 0.38, 0, 0, Math.PI * 2); cx.clip();
    }
    cx.filter = filtroDe(ef); cobrir(cx, src, W, H, espelho);
    if (ef.suave > 0.01) {
      const r = Math.max(1.5, Math.min(W, H) / 160) * (0.6 + ef.suave);
      cx.globalCompositeOperation = "lighten"; cx.globalAlpha = Math.min(0.75, ef.suave * 0.7);
      cx.filter = filtroDe(ef, `blur(${r.toFixed(1)}px)`); cobrir(cx, src, W, H, espelho);
      cx.globalCompositeOperation = "source-over"; cx.globalAlpha = ef.suave * 0.22; cobrir(cx, src, W, H, espelho);
      cx.globalAlpha = 1;
    }
    if (ef.foco) cx.restore();
    cx.filter = "none";
  }
  function abrirCriador(destino, musica) {
    fecharCriador();
    Object.assign(CR, { destino, modo: destino === "xflesh" ? "video" : "foto", musicaInicial: musica || null, fonte: null, fonteTipo: null, blob: null, musica: null, legenda: "", somOriginal: true, vfx: "", dirV: 1, publico: destino === "flash" ? ((SO.eu && SO.eu.privFlash) || "todos") : null, para: [] });
    CR.ef.foco = null;
    const el = document.createElement("div"); el.className = "cs-flc"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", nomeDestino());
    document.body.appendChild(el); CR.el = el; document.body.classList.add("cs-vis-on");
    /* no Android: abre direto a câmera do aparelho (CameraX, com modos, zoom, HDR…); a do navegador fica de reserva */
    if (X.temCameraNativa) { el.innerHTML = `<div class="cs-flc-sem"><div class="spin"></div></div>`; cameraDoCelular(true); }
    else telaCamera();
  }
  function fecharCriador() {
    pararCamera(); cancelAnimationFrame(CR.raf); clearInterval(CR.timer);
    if (CR.fonteUrl) URL.revokeObjectURL(CR.fonteUrl); CR.fonteUrl = null;
    if (CR.prevAud) { CR.prevAud.pause(); CR.prevAud = null; }
    if (CR.el) CR.el.remove(); CR.el = null;
    if (!document.querySelector(".cs-vis,.cs-flv")) document.body.classList.remove("cs-vis-on");
  }
  /* endereço da música para a câmera do aparelho tocar enquanto grava */
  async function musicaParaCamera() {
    const mu = CR.musica || (CR.musicaInicial && { lib: CR.musicaInicial, inicio: CR.musicaInicial.inicio || 0 });
    if (!mu) return {};
    try {
      let uri;
      const local = mu.lib && X.musicaPadrao && X.musicaPadrao(mu.lib.url);
      if (mu.lib && !local && mu.lib.fonte !== "chatmil" && /^https:\/\//.test(mu.lib.url || "")) uri = mu.lib.url;
      else {
        const b = mu.lib ? await (await fetch(local ? X.urlLocalMusica(mu.lib.url) : await X.urlMusica(mu.lib))).blob() : mu.arq;
        if (!b || !M.paraCache) return {};
        uri = await M.paraCache(b, "musica." + ((b.type || "").includes("mp4") ? "m4a" : (b.type || "").includes("ogg") ? "ogg" : "mp3"));
      }
      const nome = mu.lib ? mu.lib.titulo + " · " + mu.lib.artista : (mu.nome || "Música");
      return { musica: uri, musicaNome: nome.slice(0, 60), musicaInicio: Math.round(mu.inicio || 0) };
    } catch (e) { console.warn("música na câmera", e); return {}; }
  }
  async function cameraDoCelular(primeira) {
    pararCamera(); cancelAnimationFrame(CR.raf);
    const extra = await musicaParaCamera();
    const n = await X.midia_nativa("camera", { modo: CR.modo === "video" ? "video" : "foto", frente: false, maxSeg: maxDur(), comMusica: !!X.escolherMusica, ...extra });
    if (!CR.el) return;
    if (n === null) return telaCamera();                       /* sem câmera do aparelho: usa a do navegador */
    /* "Adicionar som" na câmera: escolhe a música e volta para a câmera com ela */
    if (n && n.acao === "musica") {
      if (n.modo) CR.modo = n.modo;
      const m = await X.escolherMusica({ titulo: "Música", trecho: CR.destino === "xflesh" ? 60 : 30 });
      if (!CR.el) return;
      if (m) { CR.musicaInicial = null; usarMusicaLib(m); }
      return cameraDoCelular(false);
    }
    if (n && n.length && n.musica) { CR.musicaInicial = null; CR.somOriginal = false; }
    /* cancelou: volta para a edição (se já tinha foto/vídeo) ou fecha — nunca troca para a câmera do navegador */
    if (!n.length) { if (!primeira && CR.fonte && CR.fonteTipo !== "camera") return telaEditar(); return fecharCriador(); }
    const f = n[0];
    /* a câmera do aparelho já aplica os efeitos (Effects, Loop, Square): a edição não repete o painel de efeitos */
    if ((f.type || "").startsWith("video/")) { const info = await M.miniVideo(f).catch(() => null); usarVideo(f, info ? info.dur : 0, true); }
    else usarFoto(f, true);
  }
  X.acoes["flc-celular"] = () => { if (!CR.gravando) cameraDoCelular(false); };
  function pararCamera() { if (CR.stream) CR.stream.getTracks().forEach(t => t.stop()); CR.stream = null; if (CR.gravando) { try { CR.gravando.stop(); } catch (e) { } CR.gravando = null; } }
  function painelEfeitos() {
    return `<div class="cs-flc-ef">
      <div class="cs-flc-tons">${TONS.map(([k, n, f]) => `<button data-s="flc-tom" data-v="${k}" aria-pressed="${CR.ef.tom === k}" aria-label="${esc(n)}" title="${esc(n)}"><i style="filter:${f || "none"}"></i></button>`).join("")}</div>
      <label title="Suavizar pele">${I.pele}<input type="range" id="flc-suave" min="0" max="100" value="${Math.round(CR.ef.suave * 100)}" aria-label="Suavizar pele"></label>
      <label title="Iluminar rosto">${I.sol}<input type="range" id="flc-luz" min="0" max="100" value="${Math.round(CR.ef.luz * 100)}" aria-label="Iluminar rosto"></label></div>`;
  }
  /* efeitos de vídeo e foco (só ícones) */
  function painelVfx() {
    return CR.fonteTipo && CR.fonteTipo !== "camera" ? `<div class="cs-flc-vfx">
        <button data-s="flc-foco" aria-pressed="${!!CR.ef.foco}" aria-label="Foco" title="Foco">${I.foco}</button>
        ${CR.fonteTipo === "video" ? [["cont", "Contínuo", I.infinito], ["lento", "Câmera lenta", I.lento], ["rapido", "Acelerado", I.rapido]].map(([k, n, ic_]) => `<button data-s="flc-vfx" data-v="${k}" aria-pressed="${CR.vfx === k}" aria-label="${n}" title="${n}">${ic_}</button>`).join("") : ""}
      </div>` : "";
  }
  async function telaCamera() {
    const el = CR.el; if (!el) return; el.classList.remove("cs-flc-edit");
    el.innerHTML = `<div class="cs-flc-top"><button class="cs-vbt" data-s="flc-fechar" aria-label="Fechar">${I.fechar}</button><b>${nomeDestino()}</b>
        ${X.temCameraNativa ? `<button class="cs-vbt" data-s="flc-celular" aria-label="Câmera do celular (HD)"><b style="font-size:.78rem">HD</b></button>` : ""}<button class="cs-vbt" data-s="flc-virar" aria-label="Trocar câmera">${I.virar}</button></div>
      <div class="cs-flc-palco"><canvas id="flc-cv"></canvas><div class="cs-flc-sem" id="flc-sem" hidden><b>Câmera indisponível</b><span>Escolha uma foto ou vídeo da galeria.</span></div><span class="cs-flc-rec" id="flc-rec" hidden></span></div>
      ${painelEfeitos()}
      <div class="cs-flc-baixo">
        <button class="cs-flc-gal" data-s="flc-galeria" aria-label="Escolher da galeria">${I.img}<small>Galeria</small></button>
        <button class="cs-flc-disp ${CR.modo}" data-s="flc-disparar" id="flc-disp" aria-label="${CR.modo === "foto" ? "Tirar foto" : "Gravar vídeo"}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="aro"/><circle cx="50" cy="50" r="46" class="prog" id="flc-prog"/></svg><i></i></button>
        <div class="seg cs-flc-modo"><button data-s="flc-modo" data-v="foto" aria-pressed="${CR.modo === "foto"}">Foto</button><button data-s="flc-modo" data-v="video" aria-pressed="${CR.modo === "video"}">Vídeo</button></div>
      </div>`;
    CR.cv = el.querySelector("#flc-cv");
    try {
      if (!CR.stream) CR.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: CR.frente ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      try { CR.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: CR.frente ? "user" : "environment" }, audio: false }); } catch (e2) { CR.stream = null; }
    }
    if (!CR.el) { pararCamera(); return; }
    if (!CR.stream) { el.querySelector("#flc-sem").hidden = false; return; }
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = new MediaStream(CR.stream.getVideoTracks()); await v.play().catch(() => { });
    CR.fonte = v; CR.fonteTipo = "camera";
    const desenhar = () => {
      if (!CR.el || CR.fonte !== v) return;
      const [w, h] = dims(v);
      if (w) {
        const cv = CR.cv, alvoH = Math.min(1280, Math.max(w, h)), W = Math.round(alvoH * 9 / 16 / 2) * 2, H = alvoH;
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        comEfeito(cv.getContext("2d"), W, H, v, CR.ef, CR.frente);
      }
      CR.raf = requestAnimationFrame(desenhar);
    };
    desenhar();
  }
  X.acoes["flc-fechar"] = () => { if (CR.gravando) return; fecharCriador(); };
  X.acoes["flc-virar"] = async () => { if (CR.gravando) return; CR.frente = !CR.frente; pararCamera(); telaCamera(); };
  X.acoes["flc-modo"] = el => {
    if (CR.gravando) return; CR.modo = el.dataset.v;
    el.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === el)));
    const d = $("#flc-disp"); if (d) { d.className = "cs-flc-disp " + CR.modo; d.setAttribute("aria-label", CR.modo === "foto" ? "Tirar foto" : "Gravar vídeo"); }
  };
  X.acoes["flc-foco"] = el => { CR.ef.foco = CR.ef.foco ? null : { x: 0.5, y: 0.42 }; el.setAttribute("aria-pressed", String(!!CR.ef.foco)); redesenharPrevia(); };
  X.acoes["flc-vfx"] = el => { CR.vfx = CR.vfx === el.dataset.v ? "" : el.dataset.v; CR.dirV = 1; document.querySelectorAll("[data-s=flc-vfx]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === CR.vfx))); if (CR.fonte && CR.fonteTipo === "video") { CR.fonte.currentTime = CR.inicioVideo || 0; CR.fonte.play().catch(() => { }); } };
  /* tocar na prévia escolhe o ponto de foco */
  document.addEventListener("click", e => {
    const cv = e.target && e.target.id === "flc-cv" ? e.target : null; if (!cv || !CR.ef.foco) return;
    const r = cv.getBoundingClientRect(), cobre = getComputedStyle(cv).objectFit === "cover";
    const k = cobre ? Math.max(r.width / cv.width, r.height / cv.height) : Math.min(r.width / cv.width, r.height / cv.height), dw = cv.width * k, dh = cv.height * k;
    const ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
    CR.ef.foco = { x: Math.min(1, Math.max(0, (e.clientX - ox) / dw)), y: Math.min(1, Math.max(0, (e.clientY - oy) / dh)) }; redesenharPrevia();
  });
  X.acoes["flc-tom"] = el => { CR.ef.tom = el.dataset.v; gravarLS("cs.flef", CR.ef); el.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === el))); redesenharPrevia(); };
  document.addEventListener("input", e => {
    if (e.target.id === "flc-suave") { CR.ef.suave = e.target.value / 100; gravarLS("cs.flef", CR.ef); redesenharPrevia(); }
    if (e.target.id === "flc-luz") { CR.ef.luz = e.target.value / 100; gravarLS("cs.flef", CR.ef); redesenharPrevia(); }
    if (e.target.id === "flc-mus-ini" && CR.musica) { CR.musica.inicio = +e.target.value; const t = $("#flc-mus-t"); if (t) t.textContent = "começa em " + mmss(CR.musica.inicio); if (CR.prevAud) { CR.prevAud.currentTime = CR.musica.inicio; } }
    if (e.target.id === "flc-leg") CR.legenda = e.target.value;
  });
  X.acoes["flc-disparar"] = async () => {
    if (!CR.fonte || CR.fonteTipo !== "camera") return toast("Câmera indisponível. Use a galeria.");
    if (CR.modo === "foto") {
      const b = await new Promise(r => CR.cv.toBlob(r, "image/jpeg", 0.88));
      CR.fotoPronta = true; usarFoto(b, true); return;
    }
    if (CR.gravando) { CR.gravando.stop(); return; }
    /* vídeo: grava o quadro já com os efeitos + o som do microfone */
    const faixas = [...CR.cv.captureStream(30).getVideoTracks(), ...CR.stream.getAudioTracks()];
    const mime = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(t => MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(new MediaStream(faixas), { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 1200000, audioBitsPerSecond: 64000 });
    CR.partes = []; rec.ondataavailable = e => { if (e.data && e.data.size) CR.partes.push(e.data); };
    rec.onstop = () => {
      clearInterval(CR.timer); CR.gravando = null;
      const dur = (Date.now() - CR.tGrav) / 1000, b = new Blob(CR.partes, { type: (mime || "video/webm").split(";")[0] });
      if (dur < 1) return toast("Vídeo muito curto."); usarVideo(b, Math.min(maxDur(), dur), true);
    };
    CR.gravando = rec; CR.tGrav = Date.now(); rec.start(500);
    const d = $("#flc-disp"); d.classList.add("gravando"); const rc = $("#flc-rec"); rc.hidden = false;
    const prog = $("#flc-prog"), L = 2 * Math.PI * 46; prog.style.strokeDasharray = L;
    CR.timer = setInterval(() => {
      const t = (Date.now() - CR.tGrav) / 1000; rc.textContent = "● " + mmss(t) + " / " + mmss(maxDur()); prog.style.strokeDashoffset = L * (1 - t / maxDur());
      if (t >= maxDur()) rec.stop();
    }, 200);
  };
  X.acoes["flc-galeria"] = async () => {
    if (CR.gravando) return;
    const [f] = await M.escolher("image/*,video/*", false); if (!f || !CR.el) return;
    if (f.type.startsWith("video/")) {
      const info = await M.miniVideo(f).catch(() => null);
      usarVideo(f, info ? info.dur : 0, false);
    } else usarFoto(f, false);
  };
  /* ---------- edição ---------- */
  async function usarFoto(blob, jaComEfeito) {
    pararCamera(); cancelAnimationFrame(CR.raf);
    const url = URL.createObjectURL(blob); const img = await M.carregarImg(url);
    if (CR.fonteUrl) URL.revokeObjectURL(CR.fonteUrl); CR.fonteUrl = url;
    Object.assign(CR, { fonte: img, fonteTipo: "foto", jaComEfeito, blob, dur: 6 });
    telaEditar();
  }
  async function usarVideo(blob, dur, jaComEfeito) {
    pararCamera(); cancelAnimationFrame(CR.raf);
    const url = URL.createObjectURL(blob), v = document.createElement("video"); v.src = url; v.playsInline = true; v.loop = true; v.muted = false; v.preload = "auto";
    if (CR.fonteUrl) URL.revokeObjectURL(CR.fonteUrl); CR.fonteUrl = url;
    await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 6000); });
    let d = isFinite(v.duration) && v.duration > 0 ? v.duration : dur;
    Object.assign(CR, { fonte: v, fonteTipo: "video", jaComEfeito, blob, dur: Math.min(maxDur(), d || maxDur()), durTotal: d || 0, inicioVideo: 0 });
    telaEditar();
  }
  function textoPublico() {
    return { todos: "Todos", seguindo: "Só quem eu sigo", escolher: `${CR.para.length} pessoa${CR.para.length === 1 ? "" : "s"} escolhida${CR.para.length === 1 ? "" : "s"}` }[CR.publico] || "Todos";
  }
  function telaEditar() {
    const el = CR.el; if (!el) return;
    if (CR.musicaInicial && !CR.musica) { usarMusicaLib(CR.musicaInicial); CR.musicaInicial = null; }
    const video = CR.fonteTipo === "video", longo = video && CR.durTotal > maxDur() + 0.5;
    el.innerHTML = `<div class="cs-flc-top"><button class="cs-vbt" data-s="flc-refazer" aria-label="Voltar para a câmera">${I.ant}</button><b>${video ? "Vídeo" : "Foto"}</b>
        <button class="cs-vbt" data-s="flc-fechar" aria-label="Fechar">${I.fechar}</button></div>
      <div class="cs-flc-palco"><canvas id="flc-cv"></canvas>
        <div class="cs-flc-sobre">
          <button class="cs-flc-mpill ${CR.musica ? "on" : ""}" data-s="flc-musica">${CR.musica && CR.musica.lib && X.capaMusica ? X.capaMusica(CR.musica.lib, "cs-flc-capa") : I.musica}<span>${CR.musica ? esc(CR.musica.nome) : "Adicionar música"}</span>${CR.musica ? `<i data-s="flc-mus-tirar" role="button" aria-label="Tirar música">${I.fechar}</i>` : ""}</button>
          ${video ? `<button class="cs-flc-som ${CR.somOriginal ? "" : "off"}" data-s="flc-somorig" aria-label="Som do vídeo ${CR.somOriginal ? "ligado" : "desligado"}">${CR.somOriginal ? I.som : I.semSom}</button>` : ""}
        </div></div>
      ${painelVfx()}<div class="cs-flc-baixoed">${CR.jaComEfeito ? "" : painelEfeitos()}
      <div class="cs-flc-ed">
        ${CR.musica ? `<label class="cs-flc-linha cs-flc-mini">${I.musica}<span><small id="flc-mus-t">começa em ${mmss(CR.musica.inicio)}</small></span><input type="range" id="flc-mus-ini" min="0" max="${Math.max(0, Math.floor((CR.musica.dur || 0) - CR.dur))}" value="${CR.musica.inicio}" aria-label="Início da música"></label>` : ""}
        ${longo ? `<label class="cs-flc-linha">${I.tela}<span>Trecho de ${maxDur()} s · começa em <b id="flc-vini-t">0:00</b></span><input type="range" id="flc-vini" min="0" max="${Math.floor(CR.durTotal - maxDur())}" value="0"></label>` : ""}
        <input class="in" id="flc-leg" maxlength="200" placeholder="Legenda" value="${esc(CR.legenda)}">
        ${CR.destino === "flash" ? `<button class="cs-flc-linha" data-s="flc-publico">${I.pessoas}<span>Quem vê: <b>${esc(textoPublico())}</b></span>${I.prox}</button>` : ""}
        <button class="btn primary cs-grande" data-s="flc-publicar">${CR.destino === "flash" ? `${I.flash} Publicar Flash` : CR.destino === "xflesh" ? `${I.play} Publicar no MyFlash` : `${I.estrela} Salvar nos Destaques`}</button>
      </div></div>`;
    el.classList.add("cs-flc-edit");
    CR.cv = el.querySelector("#flc-cv");
    const src = CR.fonte, [w, h] = dims(src), k = Math.min(1, 1280 / Math.max(w, h));
    CR.cv.width = Math.round(w * k / 2) * 2 || 2; CR.cv.height = Math.round(h * k / 2) * 2 || 2;
    if (video) {
      src.currentTime = CR.inicioVideo || 0; src.play().catch(() => { });
      const loop = () => {
        if (!CR.el || CR.fonte !== src) return;
        const ini = CR.inicioVideo || 0, fimP = ini + (CR.vfx === "cont" ? Math.min(3, CR.dur) : CR.dur);
        const vel = CR.vfx === "lento" ? 0.5 : CR.vfx === "rapido" ? 2 : 1; if (src.playbackRate !== vel) src.playbackRate = vel;
        if (CR.vfx === "cont") {
          if (CR.dirV < 0) { const t = src.currentTime - 1 / 30; if (t <= ini) { CR.dirV = 1; src.currentTime = ini; src.play().catch(() => { }); } else if (!src.seeking) src.currentTime = t; }
          else if (src.currentTime >= fimP) { CR.dirV = -1; src.pause(); }
        } else if (src.currentTime > fimP) { src.currentTime = ini; if (src.paused) src.play().catch(() => { }); }
        desenharPrevia(); CR.raf = requestAnimationFrame(loop);
      };
      loop();
    } else desenharPrevia();
    if (CR.musica) tocarPreviaMusica();
  }
  function desenharPrevia() {
    if (!CR.cv || !CR.fonte || CR.fonteTipo === "camera") return;
    const cx = CR.cv.getContext("2d");
    if (CR.jaComEfeito) { if (CR.ef.foco) comEfeito(cx, CR.cv.width, CR.cv.height, CR.fonte, { tom: "natural", suave: 0, luz: 0, foco: CR.ef.foco }, false); else { cx.filter = "none"; cobrir(cx, CR.fonte, CR.cv.width, CR.cv.height, false); } }
    else comEfeito(cx, CR.cv.width, CR.cv.height, CR.fonte, CR.ef, false);
  }
  function redesenharPrevia() { if (CR.fonteTipo === "foto") desenharPrevia(); }
  document.addEventListener("input", e => {
    if (e.target.id === "flc-vini" && CR.fonteTipo === "video") { CR.inicioVideo = +e.target.value; CR.fonte.currentTime = CR.inicioVideo; const t = $("#flc-vini-t"); if (t) t.textContent = mmss(CR.inicioVideo); }
  });
  X.acoes["flc-refazer"] = () => {
    if (CR.prevAud) { CR.prevAud.pause(); CR.prevAud = null; } if (CR.fonte && CR.fonte.pause) CR.fonte.pause();
    if (X.temCameraNativa) return cameraDoCelular(false);   /* uma câmera só: a do aparelho */
    CR.fonte = null; telaCamera();
  };
  X.acoes["flc-somorig"] = () => { CR.somOriginal = !CR.somOriginal; if (CR.fonte) CR.fonte.muted = !CR.somOriginal; telaEditar(); };
  X.acoes["flc-musica"] = async (el, ev) => {
    if (ev && ev.target.closest("[data-s='flc-mus-tirar']")) return X.acoes["flc-mus-tirar"]();
    if (X.escolherMusica) return window.abrirSheet(`<div class="sheet-h"><h2>Música</h2></div><div class="cs-menu">
      <button data-s="flc-mus-lib">${I.musica}<span><b>Biblioteca</b></span></button><button data-s="flc-mus-cel">${I.som}<span><b>Do celular</b></span></button></div>`);
    X.acoes["flc-mus-cel"]();
  };
  X.acoes["flc-mus-lib"] = async () => {
    window.fecharSheet(); if (CR.prevAud) CR.prevAud.pause(); if (CR.fonte && CR.fonte.pause && CR.fonteTipo === "video") CR.fonte.pause();
    const m = await X.escolherMusica({ titulo: "Música", trecho: Math.round(CR.dur || 15) });
    if (!CR.el) return; if (!m) { telaEditar(); return; }
    usarMusicaLib(m); telaEditar();
  };
  function usarMusicaLib(m) { CR.musica = m.arq ? { arq: m.arq, nome: m.titulo, dur: m.dur || 0, inicio: m.inicio || 0 } : { lib: m, nome: m.titulo + " · " + m.artista, dur: m.dur || 0, inicio: m.inicio || 0 }; }
  X.acoes["flc-mus-cel"] = async () => {
    window.fecharSheet();
    const [f] = await M.escolher("audio/*,video/*", false); if (!f || !CR.el) return;
    const u = URL.createObjectURL(f), a = new Audio(u);
    await new Promise(r => { a.onloadedmetadata = r; a.onerror = r; setTimeout(r, 5000); });
    URL.revokeObjectURL(u);
    if (!isFinite(a.duration) || !a.duration) return toast("Não foi possível usar este arquivo de som.");
    CR.musica = { arq: f, nome: (f.name || "Música").replace(/\.\w+$/, "").slice(0, 60), dur: a.duration, inicio: a.duration > 60 ? Math.floor(a.duration * 0.3) : 0 };
    telaEditar();
  };
  X.acoes["flc-mus-tirar"] = () => { if (CR.prevAud) { CR.prevAud.pause(); CR.prevAud = null; } CR.musica = null; telaEditar(); };
  async function urlLib(m) { return m.fonte === "chatmil" ? X.urlMusica(m) : m.url; }
  async function tocarPreviaMusica() {
    if (CR.prevAud) CR.prevAud.pause();
    const mu = CR.musica; let u;
    try { u = mu.lib ? await urlLib(mu.lib) : URL.createObjectURL(mu.arq); } catch (e) { return; }
    if (CR.musica !== mu || !CR.el) return;
    const a = new Audio(u); CR.prevAud = a; a.volume = 0.8;
    a.addEventListener("loadedmetadata", () => { try { a.currentTime = mu.inicio; } catch (e) { } }, { once: true });
    a.ontimeupdate = () => { if (CR.musica === mu && a.currentTime > mu.inicio + CR.dur) a.currentTime = mu.inicio; };
    a.play().catch(() => { });
    if (CR.fonte && CR.fonteTipo === "video") CR.fonte.volume = 0.35;
  }
  X.acoes["flc-publico"] = () => {
    const modo = CR.publico === "escolher" ? "escolher" : CR.publico === "seguindo" ? "seguindo" : "todos";
    const pessoas = pessoasParaEscolher();
    window.abrirSheet(`<div class="sheet-h"><h2>Quem vê</h2></div>
      <div class="seg cs-flc-seg" role="radiogroup">${[["todos", "Todos"], ["seguindo", "Quem eu sigo"], ["escolher", "Escolher"]].map(([k, n]) => `<button type="button" data-s="flc-pub-modo" data-v="${k}" aria-pressed="${modo === k}">${n}</button>`).join("")}</div>
      <div class="cs-flc-pessoas" id="flc-pessoas" ${modo === "escolher" ? "" : "hidden"}>${pessoas.map(u => { const p = P(u); return `<label class="cs-flc-p"><input type="checkbox" class="flc-pp" value="${esc(u)}" ${CR.para.includes(u) ? "checked" : ""}>${av(p, 40, u)}<span>${esc(p.nome)}</span><i>${I.check}</i></label>`; }).join("") || `<p class="small muted cs-centro">Ninguém ainda.</p>`}</div>
      <button class="btn primary cs-grande" data-s="flc-pub-ok">Pronto</button>`);
  };
  X.acoes["flc-pub-modo"] = el => {
    el.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === el)));
    const l = document.getElementById("flc-pessoas"); if (l) l.hidden = el.dataset.v !== "escolher";
  };
  X.acoes["flc-pub-ok"] = () => {
    const b = document.querySelector(".cs-flc-seg [aria-pressed=true]"), modo = b ? b.dataset.v : "todos";
    if (modo === "escolher") {
      const l = [...document.querySelectorAll(".flc-pp:checked")].map(i => i.value);
      if (!l.length) return toast("Marque pelo menos uma pessoa.");
      CR.publico = "escolher"; CR.para = l;
    } else { CR.publico = modo; CR.para = []; }
    window.fecharSheet(); telaEditar();
  };
  function pessoasParaEscolher() {
    const s = new Set(SO.seguindo || []);
    SO.chats.forEach(c => { if (c.tipo === "direto") (c.membros || []).forEach(m => { if (m !== eu()) s.add(m); }); });
    return [...s].filter(u => !SO.bloqueados.has(u)).slice(0, 200);
  }
  X.acoes["flc-pub"] = el => { CR.publico = el.dataset.v; CR.para = []; window.fecharSheet(); telaEditar(); };
  X.acoes["flc-pub-escolher"] = () => {
    const l = [...document.querySelectorAll(".flc-pp:checked")].map(i => i.value);
    if (!l.length) return toast("Marque pelo menos uma pessoa.");
    CR.publico = "escolher"; CR.para = l; window.fecharSheet(); telaEditar();
  };
  /* recorta a música no trecho escolhido (grava em tempo real, leve: ~60 kbps) */
  async function cortarMusica(arq, inicio, dur, onProg) {
    const u = URL.createObjectURL(arq), a = new Audio(u); a.preload = "auto";
    const ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination();
    try {
      await new Promise(r => { a.onloadedmetadata = r; a.onerror = r; });
      ac.createMediaElementSource(a).connect(dest); await ac.resume().catch(() => { });
      a.currentTime = inicio; await new Promise(r => { a.onseeked = r; setTimeout(r, 2000); });
      const mime = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
      const rec = new MediaRecorder(dest.stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 64000 }), partes = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
      const fim = new Promise(r => rec.onstop = r);
      rec.start(500); await a.play();
      const t0 = Date.now();
      await new Promise(r => { const iv = setInterval(() => { const t = (Date.now() - t0) / 1000; if (onProg) onProg(t / dur); if (t >= dur || a.ended) { clearInterval(iv); r(); } }, 200); });
      a.pause(); rec.stop(); await fim;
      return { blob: new Blob(partes, { type: (mime || "audio/webm").split(";")[0] }), mime: (mime || "audio/webm").split(";")[0] };
    } finally { try { ac.close(); } catch (e) { } URL.revokeObjectURL(u); }
  }
  async function miniatura(fonte) { const cv = document.createElement("canvas"), [w, h] = dims(fonte), k = 200 / Math.max(w, h); cv.width = Math.round(w * k) || 1; cv.height = Math.round(h * k) || 1; cv.getContext("2d").drawImage(fonte, 0, 0, cv.width, cv.height); const u = cv.toDataURL("image/jpeg", 0.55); cv.width = cv.height = 0; return u; }
  async function gravar(col, o, barra) {
    const ref = fb.doc(C(col)), agora = Date.now();
    const doc = { dono: eu(), tipo: o.tipo, mime: o.mime, dur: Math.round(o.dur || 0), legenda: o.legenda || "", thumb: o.thumb || null, musica: !!o.som, musicaMime: o.som ? (o.somMime || o.som.type) : null,
      semSomOriginal: !!o.semSomOriginal, tamanho: o.midia.size, partes: Math.max(1, Math.ceil(o.midia.size / PARTE)), criado: agora, criadoEm: TS(), ...(o.origem ? { origem: o.origem } : {}) };
    if (col !== "destaques" && col !== "xflesh") doc.expira = agora + DIA;
    if (o.mus) doc.mus = o.mus;
    if (o.extra) Object.assign(doc, o.extra);
    if (col === "flashesPriv") doc.para = o.para;
    await fb.setDoc(ref, doc);
    await subirPartes(col, ref.id, "partes", o.midia, f => barra && barra(f * (o.som ? 0.85 : 1)));
    if (o.som) await subirPartes(col, ref.id, "som", o.som, f => barra && barra(0.85 + f * 0.15));
    return { id: ref.id, col, ...doc };
  }
  X.acoes["flc-publicar"] = async () => {
    if (!CR.fonte || CR.publicando) return;
    const leg = ($("#flc-leg") || {}).value || ""; if (leg && ofensivo(leg)) return toast("A legenda tem palavras não permitidas.");
    { const sg = window.SOC_EXTRAS.seguranca ? window.SOC_EXTRAS.seguranca(leg) : { texto: leg }; if (sg.bloqueio) return toast(sg.bloqueio); CR.legenda = sg.texto; }
    CR.publicando = true;
    if (CR.prevAud) { CR.prevAud.pause(); }
    const video = CR.fonteTipo === "video";
    if (video) CR.fonte.pause();
    /* o que precisa da tela (miniatura e a foto) sai agora; o resto (preparar o vídeo e enviar) continua
       em segundo plano, com a barrinha embaixo — a pessoa já pode usar o app */
    let thumb = null, fotoPronta = null;
    try {
      thumb = await miniatura(CR.fonte);
      if (!video) {
        const cv = document.createElement("canvas"), [w, h] = dims(CR.fonte), k = Math.min(1, 1440 / Math.max(w, h)); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        const cx = cv.getContext("2d"); if (CR.jaComEfeito && !CR.ef.foco) cx.drawImage(CR.fonte, 0, 0, cv.width, cv.height); else comEfeito(cx, cv.width, cv.height, CR.fonte, CR.jaComEfeito ? { tom: "natural", suave: 0, luz: 0, foco: CR.ef.foco } : CR.ef, false);
        fotoPronta = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.85)); cv.width = cv.height = 0;
      }
    } catch (e) { console.warn(e); CR.publicando = false; toast(msgErro(e)); if (video && CR.fonte) CR.fonte.play().catch(() => { }); return; }
    const CRp = { ...CR, ef: { ...(CR.ef || {}) }, para: [...(CR.para || [])] };
    CR.publicando = false; fecharCriador(); pintar();
    await publicarFundo(CRp, leg, video, thumb, fotoPronta);
  };
  async function publicarFundo(CR, leg, video, thumb, fotoPronta) {
    const maxDur = () => CR.destino === "xflesh" ? 60 : MAXDUR;
    const barra = M.barraEnvio(CR.destino === "flash" ? "Flash" : CR.destino === "xflesh" ? "MyFlash" : "destaque");
    const fase = t => { if (barra.texto) barra.texto(t); };
    toast("Publicando… pode continuar usando o app.");
    try {
      let midia, mime, dur = CR.dur;
      if (!video) {
        midia = fotoPronta; mime = "image/jpeg";
        dur = CR.musica ? Math.min(maxDur(), 15) : 6;
      } else {
        const precisa = !CR.jaComEfeito || !!CR.vfx || !!CR.ef.foco || CR.durTotal > maxDur() + 0.5 || CR.blob.size > 12e6;
        const vel = CR.vfx === "lento" ? 0.5 : CR.vfx === "rapido" ? 2 : 1, cont = CR.vfx === "cont";
        if (precisa) {
          fase("Preparando o vídeo…");
          const durFonte = cont ? Math.min(3, CR.dur) : Math.min(CR.dur, maxDur() * vel);
          midia = await M.recodificar(CR.blob, { maxLado: 960, bps: 1100000, inicio: CR.inicioVideo || 0, dur: durFonte, somOriginal: !cont && CR.somOriginal !== false, vel, continuo: cont,
            efeito: CR.jaComEfeito && !CR.ef.foco ? null : (cx, W, H, v) => comEfeito(cx, W, H, v, CR.jaComEfeito ? { tom: "natural", suave: 0, luz: 0, foco: CR.ef.foco } : CR.ef, false), onProg: f => barra(f * 0.5) });
        } else midia = CR.blob;
        mime = midia.type || "video/webm";
        dur = Math.min(maxDur(), cont ? Math.min(3, CR.dur) * 2 : CR.dur / vel);
      }
      let som = null, somMime = null, mus = null;
      if (CR.musica && CR.musica.lib) {
        const m = CR.musica.lib;
        mus = { id: String(m.id).slice(0, 60), fonte: m.fonte === "chatmil" ? "chatmil" : "openverse", titulo: String(m.titulo || "").slice(0, 120), artista: String(m.artista || "").slice(0, 100), inicio: Math.max(0, Math.round(CR.musica.inicio || 0)), dur: Math.round(m.dur || 0),
          ...(m.fonte !== "chatmil" && /^https:\/\//.test(m.url || "") ? { url: m.url, lic: String(m.lic || "").slice(0, 40), link: String(m.link || "").slice(0, 300) } : {}),
          ...(m.capa && /^https:\/\//.test(m.capa) && m.capa.length <= 600 ? { capa: m.capa } : {}) };
        if (!video) dur = Math.min(maxDur(), 15);
      } else if (CR.musica) { fase("Preparando a música…"); const r = await cortarMusica(CR.musica.arq, CR.musica.inicio, dur, f => barra(0.5 + f * 0.2)); som = r.blob; somMime = r.mime; }
      fase(CR.destino === "flash" ? "Publicando o Flash…" : CR.destino === "xflesh" ? "Publicando…" : "Salvando o destaque…");
      if (CR.destino === "xflesh") {
        const f = await gravar("xflesh", { midia, mime, tipo: video ? "video" : "foto", dur, legenda: String(CR.legenda || leg).trim(), thumb, som, somMime, semSomOriginal: video && !CR.somOriginal, mus, extra: { nCurt: 0, nComent: 0, nComp: 0 } }, f => barra(0.7 + f * 0.3));
        if (mus && mus.fonte === "chatmil" && X.usoMusica) X.usoMusica(f.id, mus.id);
        if (X.xfleshPublicado) X.xfleshPublicado(f);
        toast("Publicado no MyFlash!");
      } else if (CR.destino === "destaque") {
        await gravar("destaques", { midia, mime, tipo: video ? "video" : "foto", dur, legenda: String(CR.legenda || leg).trim(), thumb, som, somMime, semSomOriginal: video && !CR.somOriginal, mus }, f => barra(0.7 + f * 0.3));
        FL.dest.delete(eu()); toast("Salvo nos Destaques do seu perfil.");
      } else {
        const priv = CR.publico !== "todos";
        const para = CR.publico === "seguindo" ? [...(SO.seguindo || [])].slice(0, 400) : CR.publico === "escolher" ? CR.para : null;
        if (priv && (!para || !para.length)) throw { msg: CR.publico === "seguindo" ? "Você ainda não segue ninguém. Escolha “Todos” ou marque pessoas." : "Escolha quem vai ver." };
        const f = await gravar(priv ? "flashesPriv" : "flashes", { midia, mime, tipo: video ? "video" : "foto", dur, legenda: String(CR.legenda || leg).trim(), thumb, som, somMime, semSomOriginal: video && !CR.somOriginal, para, mus }, f => barra(0.7 + f * 0.3));
        FL.meus.push(f); toast("Flash publicado! Fica 24 horas.");
      }
      try { localStorage.removeItem("cs.xfjogou"); } catch (e) { }
      barra(null); pintar();
    } catch (e) { console.warn(e); barra(null); toast("Não foi publicado: " + (e && e.msg || msgErro(e))); }
  }

  /* ================= Configurações: quem vê meus Flashes ================= */
  X.configPriv.push(p => `<div class="cs-linha"><span class="cs-lic">${I.flash}</span><span><b>Quem vê meus Flashes</b>
    <span class="seg cs-seg-mini"><button data-s="priv-flash" data-v="todos" aria-pressed="${(p.privFlash || "todos") === "todos"}">Todos</button><button data-s="priv-flash" data-v="seguindo" aria-pressed="${p.privFlash === "seguindo"}">Só quem eu sigo</button></span></span></div>`);
  X.acoes["priv-flash"] = async el => { try { await fb.updateDoc(D("users", eu()), { privFlash: el.dataset.v }); } catch (e) { toast(msgErro(e)); } };

  X.flash = { baixar, apagarTudo, abrirCriador, subirPartes, abrirVisor };
  X.criarXFlesh = m => abrirCriador("xflesh", m || null);
  X.criarFlash = () => abrirCriador("flash");

  /* ================= Voltar (Android) ================= */
  const voltarAnt = window.SENOV_voltar;
  window.SENOV_voltar = function () {
    if (CR.el) { if (!CR.gravando && !CR.publicando) fecharCriador(); return true; }
    if (VW.el) { fecharVisorFl(); return true; }
    return voltarAnt ? voltarAnt() : false;
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden && VW.el) pausar(true); });

  const css = document.createElement("style");
  css.textContent = `
.cs-fl-faixa{display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;padding:4px 2px 10px;margin:0 -2px}
.cs-fl-faixa::-webkit-scrollbar{display:none}
.cs-fl-it{border:0;background:none;display:flex;flex-direction:column;align-items:center;gap:5px;font:inherit;font-size:.8rem;font-weight:600;color:var(--ink);cursor:pointer;flex:none;width:70px;padding:0}
.cs-fl-it>span:last-child{max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-fl-anel{--t:58px;display:grid;place-items:center;padding:3px;border-radius:50%;border:0;cursor:pointer;background:conic-gradient(from 200deg,#FFC83D,#FF5C8A,#7C5CFF,#2447C6,#FFC83D);width:calc(var(--t) + 8px);height:calc(var(--t) + 8px)}
.cs-fl-anel.visto{background:var(--line)}
.cs-fl-cards{gap:8px;padding:4px 14px 10px}
.cs-fl-card{position:relative;flex:none;width:94px;height:146px;border-radius:16px;overflow:hidden;border:0;padding:0;cursor:pointer;background:linear-gradient(160deg,#7C3AED,#DB2777 60%,#F97316);box-shadow:0 1px 3px rgba(0,0,0,.18)}
.cs-fl-card.vazio{background:var(--surface-2)}
.cs-fl-bg{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.55}
.cs-fl-card::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.05) 40%,rgba(0,0,0,.62));z-index:1}
.cs-fl-card.vazio::before{background:none}
.cs-fl-card.novo::after{content:"";position:absolute;inset:0;border-radius:16px;padding:3px;background:conic-gradient(from 200deg,#FFC83D,#FF5C8A,#7C5CFF,#2447C6,#FFC83D);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;z-index:3}
.cs-fl-av{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:2;border-radius:50%;box-shadow:0 0 0 3px rgba(255,255,255,.95);display:grid}
.cs-fl-card:not(.novo):not(.vazio) .cs-fl-av{box-shadow:0 0 0 3px rgba(255,255,255,.55)}
.cs-fl-mais{position:absolute;right:-4px;bottom:-4px;width:22px;height:22px;border-radius:50%;background:var(--primary);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 2px var(--surface-2)}.cs-fl-mais svg{width:14px;height:14px}
.cs-fl-nm{position:absolute;left:6px;right:6px;bottom:8px;z-index:2;color:#fff;font-size:.78rem;font-weight:700;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.5)}
.cs-fl-card.vazio .cs-fl-nm{color:var(--ink);text-shadow:none}
.cs-fl-anel>.cs-av{box-shadow:0 0 0 2.5px var(--bg)}
.cs-perfil-av .cs-fl-anel{margin:0 auto}
.cs-fl-novo{position:relative;display:grid;place-items:center;width:66px;height:66px}
.cs-fl-novo i{position:absolute;right:0;bottom:0;width:24px;height:24px;border-radius:50%;background:var(--primary);color:var(--primary-ink);display:grid;place-items:center;box-shadow:0 0 0 2.5px var(--bg)}
.cs-fl-novo i svg{width:16px;height:16px}
.cs-dest h2{display:flex;align-items:center;gap:6px}.cs-dest h2 svg{width:20px;height:20px;color:#E0A11B}
.cs-dest-ed{margin-left:auto;border:0;background:var(--surface-2);color:var(--primary);font-weight:700;font-size:.85rem;padding:6px 14px;border-radius:999px;cursor:pointer}
.cs-dest-l{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding-bottom:4px;align-items:center}
.cs-dest-it{flex:none;width:68px;height:68px;border-radius:50%;border:0;padding:0;overflow:hidden;position:relative;background:var(--surface-2);cursor:pointer;display:grid;place-items:center;color:var(--muted)}
.cs-dest-it img{width:100%;height:100%;object-fit:cover}
.cs-dest-it>span svg,.cs-dest-it.novo svg{width:28px;height:28px}
.cs-dest-it>i{position:absolute;right:6px;bottom:6px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.5);color:#fff;display:grid;place-items:center}
.cs-dest-it>i svg{width:12px;height:12px}
.cs-dest-it.novo{border:2px dashed var(--line);background:none;display:flex;flex-direction:column;gap:0;font-weight:700;font-size:0}
.cs-dest-it.novo small{display:none}
.cs-dest-it:not(.novo){box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--line)}
.cs-dest h2.cs-sec{margin-bottom:8px}
.cs-flv{position:fixed;inset:0;z-index:92;background:#000;color:#fff;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none}
.cs-flv-barras{display:flex;gap:4px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 4px}
.cs-flv-barras i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden}
.cs-flv-barras b{display:block;height:100%;background:#fff}
.cs-flv-top{display:flex;align-items:center;gap:10px;padding:4px 8px 6px 12px;z-index:2}
.cs-flv-top>span:not(.cs-av){flex:1;display:flex;flex-direction:column;min-width:0}.cs-flv-top>.cs-av{flex:none}.cs-flv-top small{opacity:.8}
.cs-flv-palco{flex:1;min-height:0;display:grid;place-items:center;position:relative;overflow:hidden}
.cs-flv-palco img,.cs-flv-palco video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
.cs-flv-leg{position:absolute;left:12px;right:12px;bottom:calc(84px + var(--sab,0px));text-align:center;font-size:1.05rem;font-weight:600;text-shadow:0 1px 4px #000;margin:0;pointer-events:none}
.cs-flv-pe{position:relative;z-index:3;flex:none;display:flex;align-items:center;gap:8px;padding:10px 10px calc(12px + var(--sab,0px));margin-bottom:var(--kb,0px)}
.cs-flv-resp{flex:1;background:rgba(255,255,255,.12)!important;color:#fff!important;border-color:rgba(255,255,255,.3)!important;border-radius:24px!important}
.cs-flv-resp::placeholder{color:rgba(255,255,255,.75)}
.cs-flv-bt span{white-space:nowrap}
.cs-flm-t{width:40px;height:40px;border-radius:10px;object-fit:cover;flex:none}
.cs-flm-lixo{margin-left:auto;color:var(--danger)}
.cs-flm-big{max-height:42vh;border-radius:16px;align-self:center;object-fit:contain}
.cs-flv-cur{padding:10px 12px;flex:none}.cs-flv-cur svg{width:24px;height:24px}
.cs-flv-cur.on{color:#ff3b6b;background:rgba(255,59,107,.18)}.cs-flv-cur.on svg{fill:currentColor}
.cs-flv-cur.pulo svg{animation:flpulo .35s ease}
@keyframes flpulo{50%{transform:scale(1.35)}}
.cs-flv-nc{display:inline-flex;align-items:center;gap:3px;margin-left:8px;color:#ff3b6b}.cs-flv-nc svg{width:16px;height:16px;fill:currentColor}
.cs-flv-emo{padding:8px 11px;flex:none;font-size:1.3rem;line-height:1}.cs-flv-emo svg{width:24px;height:24px}.cs-flv-emo.on{background:rgba(255,255,255,.24)}
.cs-flv-emos-bar{display:flex;justify-content:center;gap:6px;padding:6px 10px;margin:0 10px;border-radius:99px;background:rgba(20,20,28,.55);backdrop-filter:blur(14px);animation:flsobe .18s ease}
.cs-flv-emos-bar button{border:0;background:none;font-size:1.75rem;line-height:1;padding:6px;border-radius:50%;cursor:pointer;transition:transform .12s}.cs-flv-emos-bar button:active{transform:scale(1.25)}.cs-flv-emos-bar button.on{background:rgba(255,255,255,.22)}
.cs-flv-voa{position:absolute;left:50%;bottom:22%;font-size:4.5rem;transform:translateX(-50%);pointer-events:none;animation:flvoa 1.15s ease-out forwards;z-index:5}
@keyframes flvoa{0%{opacity:0;transform:translate(-50%,30px) scale(.5)}25%{opacity:1;transform:translate(-50%,0) scale(1.15)}100%{opacity:0;transform:translate(-50%,-160px) scale(1)}}
@keyframes flsobe{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.cs-flv-emos{font-style:normal;letter-spacing:-3px;margin-right:2px}.cs-flv-emo-i{font-style:normal;font-size:1.3rem;margin-left:auto}.cs-flv-emo-i+.cs-flv-cur-i{margin-left:6px}
.cs-flv-ninguem{display:flex;align-items:center;gap:6px;justify-content:center}.cs-flv-ninguem svg{width:18px;height:18px}
.cs-flv-cur-i{color:#ff3b6b;margin-left:auto}.cs-flv-cur-i svg{width:20px;height:20px;fill:currentColor}
.cs-flv-bt{border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:99px;display:flex;align-items:center;gap:6px;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer;min-height:46px}
.cs-flv-bt svg{width:20px;height:20px}
.cs-flv-bt.env{width:48px;justify-content:center;padding:0;background:var(--primary);color:var(--primary-ink)}
.cs-flv.pausado .cs-flv-barras,.cs-flv.pausado .cs-flv-top{opacity:.4}
.cs-flc{position:fixed;inset:0;z-index:92;background:#000;color:#fff;display:flex;flex-direction:column;overflow-y:auto}
.cs-flc-top{display:flex;align-items:center;gap:8px;padding:calc(6px + env(safe-area-inset-top,0px)) 8px 6px}
.cs-flc-top b{flex:1;text-align:center}
.cs-flc-palco{flex:1 1 auto;min-height:34vh;display:grid;place-items:center;position:relative;padding:0 8px;overflow:hidden}
.cs-flc-palco canvas{max-width:100%;max-height:min(58vh,100%);width:auto;height:auto;border-radius:16px;background:#111;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}
.cs-flc-sobre{position:absolute;top:10px;left:14px;right:14px;z-index:3;display:flex;align-items:center;justify-content:center;gap:8px;pointer-events:none}
.cs-flc-sobre>*{pointer-events:auto}
.cs-flc-mpill{display:inline-flex;align-items:center;gap:8px;max-width:72%;border:0;border-radius:999px;padding:8px 14px;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;font:inherit;font-weight:700;font-size:.92rem;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}
.cs-flc-mpill svg{width:18px;height:18px;flex:none}.cs-flc-mpill span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cs-flc-mpill.on{background:rgba(255,200,61,.92);color:#111}
.cs-flc-mpill i{display:grid;place-items:center;margin-left:2px}.cs-flc-mpill i svg{width:15px;height:15px}.cs-flc-mpill .cs-flc-capa{width:22px;height:22px;border-radius:6px;flex:none}
.cs-flc-som{position:absolute;right:0;width:40px;height:40px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:grid;place-items:center;cursor:pointer}.cs-flc-som svg{width:20px;height:20px}.cs-flc-som.off{color:#FCA5A5}
.cs-flc-mini{padding:6px 12px!important}
/* edição em tela cheia: a prévia ocupa tudo e os controles ficam por cima */
.cs-flc.cs-flc-edit{overflow:hidden}
.cs-flc-edit .cs-flc-palco{position:absolute;inset:0;padding:0;min-height:0;display:block}
.cs-flc-edit .cs-flc-palco canvas{position:absolute;inset:0;top:0;left:0;transform:none;width:100%;height:100%;max-width:none;max-height:none;object-fit:cover;border-radius:0;background:#000}
.cs-flc-edit .cs-flc-top{position:absolute;top:0;left:0;right:0;z-index:6;background:linear-gradient(rgba(0,0,0,.55),transparent)}
.cs-flc-edit .cs-flc-sobre{top:calc(62px + env(safe-area-inset-top,0px))}
.cs-flc-edit .cs-flc-vfx{position:absolute;right:10px;top:34%;z-index:6;flex-direction:column;padding:0;gap:10px}
.cs-flc-edit .cs-flc-vfx button{background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-color:rgba(255,255,255,.2)}
.cs-flc-edit .cs-flc-vfx button[aria-pressed="true"]{background:#FFC83D}
.cs-flc-baixoed{display:flex;flex-direction:column}
.cs-flc-edit .cs-flc-baixoed{position:absolute;left:0;right:0;bottom:0;z-index:6;max-height:64vh;overflow-y:auto;padding-top:44px;background:linear-gradient(transparent,rgba(0,0,0,.62) 34%,rgba(0,0,0,.82))}
.cs-flc-edit .cs-flc-ed{gap:8px;padding-top:8px}
.cs-flc-edit .cs-flc-ed .in,.cs-flc-edit .cs-flc-linha{background:rgba(255,255,255,.14);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.cs-flc-sem{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:20px}
.cs-flc-rec{position:absolute;top:12px;left:50%;transform:translateX(-50%);background:#E5484D;padding:4px 12px;border-radius:99px;font-weight:800;font-variant-numeric:tabular-nums}
.cs-flc-ef{display:flex;flex-direction:column;gap:6px;padding:8px 14px 0}
.cs-flc-ef label{display:flex;align-items:center;gap:10px;font-size:.85rem;font-weight:600}
.cs-flc-ef input{flex:1;accent-color:#FFC83D}
.cs-flc-tons{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.cs-flc-tons button{flex:none;width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:none;padding:3px;cursor:pointer}
.cs-flc-tons button i{display:block;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#FFE0C2 0 18%,transparent 19%),linear-gradient(135deg,#F59E9E,#F7D08A 45%,#7CC6E8)}
.cs-flc-tons button[aria-pressed="true"]{border-color:#FFC83D;box-shadow:0 0 0 2px rgba(255,200,61,.35)}
.cs-flc-vfx{display:flex;gap:8px;justify-content:center;padding:8px 14px 0}
.cs-flc-vfx button{width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;display:grid;place-items:center;cursor:pointer}.cs-flc-vfx svg{width:20px;height:20px}
.cs-flc-vfx button[aria-pressed="true"]{background:#FFC83D;color:#111;border-color:#FFC83D}
.cs-flc-ef label svg{width:20px;height:20px;flex:none;opacity:.9}
.cs-flc-baixo{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:14px 16px calc(16px + var(--sab,0px))}
.cs-flc-gal{justify-self:start;border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:14px;width:62px;height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;font:inherit}
.cs-flc-gal svg{width:24px;height:24px}.cs-flc-gal small{font-size:.7rem}
.cs-flc-disp{width:84px;height:84px;border:0;background:none;position:relative;cursor:pointer;padding:0}
.cs-flc-disp svg{position:absolute;inset:0;transform:rotate(-90deg)}
.cs-flc-disp .aro{fill:none;stroke:#fff;stroke-width:6}
.cs-flc-disp .prog{fill:none;stroke:#E5484D;stroke-width:6;stroke-dasharray:0 999}
.cs-flc-disp i{position:absolute;inset:12px;border-radius:50%;background:#fff;transition:all .2s}
.cs-flc-disp.video i{background:#E5484D}
.cs-flc-disp.gravando i{inset:26px;border-radius:8px}
.cs-flc-modo{justify-self:end}
.cs-flc-modo button{color:#fff}
.cs-flc-ed{display:flex;flex-direction:column;gap:10px;padding:12px 14px calc(16px + var(--sab,0px))}
.cs-flc-linha{display:flex;align-items:center;gap:10px;border:0;background:rgba(255,255,255,.1);color:#fff;border-radius:14px;padding:12px;font:inherit;text-align:left;cursor:pointer;width:100%}
.cs-flc-linha>span{flex:1;min-width:0}.cs-flc-linha svg{width:22px;height:22px;flex:none}
.cs-flc-linha i{display:grid;place-items:center}
label.cs-flc-linha{flex-wrap:wrap}label.cs-flc-linha input{width:100%;accent-color:#FFC83D}
#flc-mus-ini{accent-color:#FFC83D}
.cs-flc-ed .in{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)}
.cs-flc-seg{display:flex;margin:4px 0 14px}
.cs-flc-mus.on{background:linear-gradient(90deg,rgba(236,72,153,.28),rgba(139,92,246,.28))}
.cs-flc-capa{width:40px;height:40px;border-radius:10px;object-fit:cover;flex:none}.cs-flc-seg button{flex:1}
.cs-flc-pessoas{display:flex;flex-direction:column;gap:2px;max-height:44vh;overflow:auto;margin-bottom:12px}
.cs-flc-pessoas[hidden]{display:none}
.cs-flc-p{display:flex;align-items:center;gap:12px;padding:8px 6px;border-radius:14px;cursor:pointer}
.cs-flc-p span{flex:1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-flc-p input{position:absolute;opacity:0;pointer-events:none}
.cs-flc-p i{width:26px;height:26px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;color:transparent;flex:none}
.cs-flc-p i svg{width:16px;height:16px}
.cs-flc-p:has(input:checked) i{background:var(--primary);border-color:var(--primary);color:#fff}
.cs-flc-p:has(input:checked){background:var(--surface-2)}
`;
  css.textContent += `
.cs-fl-cards{gap:14px;padding:2px 2px 6px}
.cs-fl-card{position:relative;flex:none;width:70px;height:auto;border:0;padding:0;background:none!important;box-shadow:none;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;overflow:visible;border-radius:0}
.cs-fl-card::before,.cs-fl-card::after,.cs-fl-card.novo::after{display:none}
.cs-fl-bg{display:none}
.cs-fl-av{position:relative;left:auto;top:auto;transform:none;padding:3px;border-radius:50%;background:var(--line);box-shadow:none!important}
.cs-fl-card.novo .cs-fl-av{background:conic-gradient(from 200deg,#FF3D7F,#B026FF,#6D28FF,#FF3D7F)}
.cs-fl-card.vazio .cs-fl-av{background:none}
.cs-fl-av>.cs-av{box-shadow:0 0 0 2.5px var(--bg)}
.cs-fl-nm{position:static;color:var(--ink)!important;text-shadow:none!important;font-size:.74rem;font-weight:600;max-width:70px}
.cs-fl-mais{right:-2px;bottom:-2px;box-shadow:0 0 0 2.5px var(--bg)}
`;
  document.head.appendChild(css);
})();

