/* FlashPapo — chamadas de vídeo e de voz dentro do app (WebRTC, direto entre os aparelhos, sem servidor de mídia).
   Até 6 pessoas por chamada. Para turmas maiores, oferece uma sala do Jitsi Meet.
   A sinalização usa o Firestore: chamadas/{id} e chamadas/{id}/sinais. Depende de social.js. */
(function () {
  "use strict";
  if (!window.SOCIAL || !window.SOCIAL.ext) return;
  const X = window.SOCIAL.ext, A = window.SOCIAL._;
  const { SO, fb, D, C, TS, ic, esc, eu, enviarMsg, toast, msgErro, P, av } = A;
  const $ = s => document.querySelector(s);
  const I = {
    fone2: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>',
    video2: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2" y="5.5" width="13.5" height="13" rx="3.2"/><path d="M17 10.2l4.1-2.6c.4-.3.9 0 .9.5v7.8c0 .5-.5.8-.9.5L17 13.8z"/></svg>',
    saida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
    entrada: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 7 7 17M15 17H7V9"/></svg>',
    video: ic('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>'),
    videoOff: ic('<path d="M16 16v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5 0h3a2 2 0 0 1 2 2v3.3l6-3.3v10"/><path d="M2 2l20 20"/>'),
    fone: ic('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
    desligar: ic('<path d="M10.7 13.3a16 16 0 0 0 3.4 2.4l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8" transform="rotate(135 12 12)"/>'),
    mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    micOff: ic('<path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5 2.2M5 11a7 7 0 0 0 11.4 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M2 2l20 20"/>'),
    minimizar: ic('<path d="M6 9l6 6 6-6"/>'),
    dupla: ic('<rect x="3" y="3" width="18" height="18" rx="4"/><rect x="6.5" y="6.5" width="6" height="8" rx="1.8"/>'),
    virar: ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M9 13a3 3 0 0 1 5-2.2M15 13a3 3 0 0 1-5 2.2"/><path d="M14 9v2h-2M10 17v-2h2"/>'),
    alerta: ic('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/>'),
    ok: ic('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
    sino: ic('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>'),
    addUser: ic('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>'),
    sim: ic('<path d="m5 12 5 5 9-10"/>'),
    nao: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    grupo: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>')
  };
  /* STUN acha o caminho direto; TURN repassa a mídia quando a rede (4G, roteador) bloqueia o direto — sem ele a imagem fica preta.
     Credenciais próprias (Metered, Twilio, Xirsys…) ficam em config/turn {urls:[...], username, credential}; sem elas usa o relé público. */
  const STUN = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }, { urls: "stun:stun.cloudflare.com:3478" }];
  const RELE_PUBLICO = [{ urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turn:openrelay.metered.ca:443?transport=tcp", "turns:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" }];
  let TURN = null;
  async function carregarTurn() {
    if (TURN) return TURN;
    try { const s = await fb.getDoc(D("config", "turn")); const d = s.exists() ? s.data() : null; if (d && d.urls && d.username) TURN = [{ urls: d.urls, username: d.username, credential: d.credential || "" }]; } catch (e) { }
    if (!TURN) TURN = RELE_PUBLICO;
    return TURN;
  }
  const ICE_ = () => [...STUN, ...(TURN || RELE_PUBLICO)];
  X.ice = async () => { await carregarTurn(); return ICE_(); };
  /* som de "chamando" para quem liga (425 Hz: 1 s tocando, 4 s pausa, como no Brasil) */
  function tocarChamando() {
    pararChamando();
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)(); CH.ring = ctx;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination);
      const o = ctx.createOscillator(); o.frequency.value = 425; o.connect(g); o.start();
      const t = ctx.currentTime; for (let i = 0; i < 12; i++) { const b = t + 0.3 + i * 5; g.gain.setValueAtTime(0, b); g.gain.linearRampToValueAtTime(0.09, b + 0.03); g.gain.setValueAtTime(0.09, b + 1); g.gain.linearRampToValueAtTime(0, b + 1.03); }
    } catch (e) { }
  }
  function pararChamando() { if (CH.ring) { try { CH.ring.close(); } catch (e) { } CH.ring = null; } }
  const MAX = 6;
  const mmss = s => { s = Number(s); if (!isFinite(s)) s = 0; s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const CH = { id: null, d: null, local: null, pcs: new Map(), el: null, un: [], tipo: "video", mic: true, cam: true, frente: true, t0: 0, timer: null, feitos: new Set(), fila: Promise.resolve(), seq: 0, chat: null, aviso: null };

  /* ---------- botões no topo da conversa ---------- */
  X.chatBotoes = c => `<button class="cs-ico-bt" data-s="ch-menu" data-id="${esc(c.id)}" aria-label="Chamada de vídeo ou de voz">${I.video}</button>`;
  X.acoes["ch-menu"] = el => {
    const c = SO.chats.find(x => x.id === el.dataset.id); if (!c) return;
    const muitos = (c.membros || []).length > MAX;
    window.abrirSheet(`<div class="sheet-h"><h2>Chamada</h2></div><div class="cs-menu">
      ${muitos ? "" : `<button data-s="ch-iniciar" data-id="${esc(c.id)}" data-v="video">${I.video}<span><b>Chamada de vídeo</b></span></button>
      <button data-s="ch-iniciar" data-id="${esc(c.id)}" data-v="voz">${I.fone}<span><b>Chamada de voz</b></span></button>
      ${c.tipo === "grupo" ? "" : `<button data-s="ch-iniciar" data-id="${esc(c.id)}" data-v="voz" data-u="1">${I.alerta}<span><b>Ligação Urgente</b></span></button>`}`}
      ${c.tipo === "grupo" ? `<button data-s="ch-jitsi" data-id="${esc(c.id)}">${I.grupo}<span><b>Reunião grande</b></span></button>` : ""}
    </div>`);
  };
  X.acoes["ch-iniciar"] = el => { window.fecharSheet(); iniciar(el.dataset.id, el.dataset.v, el.dataset.u === "1"); };
  X.acoes["ch-jitsi"] = async el => {
    window.fecharSheet();
    const sala = "FlashPapo-" + String(el.dataset.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 10) + "-" + Math.random().toString(36).slice(2, 8);
    const ok = await enviarMsg(el.dataset.id, { chamada: sala, prev: "Reunião (Jitsi Meet)" });
    if (ok !== false) abrirJitsi(sala);
  };
  function abrirJitsi(sala) {
    const nome = (SO.eu && SO.eu.nome) || "";
    const u = `https://meet.jit.si/${encodeURIComponent(sala)}#userInfo.displayName=${encodeURIComponent(JSON.stringify(nome))}&config.disableDeepLinking=true`;
    try { window.open(u, "_blank", "noopener"); } catch (e) { location.href = u; }
  }

  /* ---------- mensagem de convite na conversa ---------- */
  X.msgChamada = (m, o) => {
    const cls = `cs-m ${o.meu ? "eu" : ""} ${o.seq ? "seq" : ""}`;
    const voz = m.tipoCh === "voz", rtc = !!m.rtc;
    const urg = /urgente/i.test(m.prev || "");
    const tit = urg ? "Ligação urgente" : rtc ? (voz ? "Chamada de voz" : "Chamada de vídeo") : "Reunião";
    const sent = o.meu ? I.saida : I.entrada;
    return `<div class="${cls}" data-s="msg" data-id="${esc(m.id)}" role="button" tabindex="0"><div class="cs-b cs-cmsg">${o.nome}
      <div class="cs-cmsg-l"><span class="cs-cmsg-ic ${urg ? "urg" : voz ? "voz" : "vid"}">${voz || urg ? I.fone2 : rtc ? I.video2 : I.grupo}</span>
        <span class="cs-cmsg-t"><b>${tit}</b><small>${sent}${o.hr}</small></span>
        <button class="cs-cmsg-bt" data-s="${rtc ? "ch-entrar" : "ch-jitsi-entrar"}" data-v="${esc(m.chamada)}" aria-label="Entrar na chamada">${voz || urg ? I.fone2 : I.video2}</button></div></div></div>`;
  };
  X.acoes["ch-jitsi-entrar"] = el => abrirJitsi(el.dataset.v);
  X.acoes["ch-entrar"] = async el => {
    const cid = el.dataset.v; if (CH.id === cid) return mostrarUI();
    if (CH.id) return toast("Você já está em outra chamada.");
    try {
      const s = await fb.getDoc(D("chamadas", cid)); const d = s.exists() ? s.data() : null;
      if (!d || d.estado === "fim" || !(d.dentro || []).length) return toast("Esta chamada já terminou.");
      atender(cid, d);
    } catch (e) { toast(msgErro(e)); }
  };

  /* ---------- câmera e microfone ---------- */
  async function pegarMidia(tipo, frente) {
    const n = 2;
    const video = tipo === "video" ? { facingMode: frente === false ? "environment" : "user", width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 24 } } : false;
    if (tipo === "video" && typeof NV !== "undefined" && NV && NV.pip) NV.pip({ ligar: true }).catch(() => { });
    /* Android: modo "comunicação" ANTES de abrir o microfone — liga o cancelamento de eco e de ruído do próprio
       celular (sem isso, um lado pode ouvir chiado/eco que o outro não ouve) */
    try { if (typeof NV !== "undefined" && NV) await NV.altoFalante({ ligar: tipo === "video" }); } catch (e) { }
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_LIMPO, video }); melhorarNoite(st); return await semRuido(st); }
    catch (e) {
      if (tipo === "video") { try { const s = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_LIMPO, video: false }); toast("Câmera indisponível: a chamada segue só com voz."); return await semRuido(s); } catch (e2) { } }
      toast("Permita o uso do microfone" + (tipo === "video" ? " e da câmera" : "") + " para fazer chamadas."); return null;
    }
  }

  /* redução de ruído extra (além da do celular), em tempo real: analisa o som em pedacinhos de ~10 ms,
     aprende o ruído de fundo (o "piso" de cada frequência) e abaixa só ele — ventilador, chiado, ronco —
     mesmo enquanto a pessoa fala. Se o áudio do app não puder rodar, segue o microfone normal. */
  const LIMPA = `class Limpa extends AudioWorkletProcessor{constructor(){super();const N=512;this.N=N;this.H=N/2;this.B=N/2+1;
this.win=new Float32Array(N);for(let i=0;i<N;i++)this.win[i]=Math.sqrt(0.5-0.5*Math.cos(2*Math.PI*i/N));
this.inb=new Float32Array(N);this.nin=0;this.outb=new Float32Array(N+128);this.olap=new Float32Array(N);this.fila=new Float32Array(4096);this.qi=0;this.qo=0;this.qn=0;
this.re=new Float32Array(N);this.im=new Float32Array(N);this.P=new Float32Array(this.B);this.Pmin=new Float32Array(this.B);this.g=new Float32Array(this.B).fill(1);this.q=0;
const L=Math.log2(N);this.rev=new Uint16Array(N);for(let i=0;i<N;i++){let r=0;for(let b=0;b<L;b++)r|=((i>>b)&1)<<(L-1-b);this.rev[i]=r}
this.cs=new Float32Array(N/2);this.sn=new Float32Array(N/2);for(let i=0;i<N/2;i++){this.cs[i]=Math.cos(2*Math.PI*i/N);this.sn[i]=Math.sin(2*Math.PI*i/N)}
this.hz=sampleRate/N}
fft(re,im,inv){const N=this.N,rev=this.rev;for(let i=0;i<N;i++){const j=rev[i];if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
for(let len=2;len<=N;len<<=1){const h=len>>1,st=N/len;for(let i=0;i<N;i+=len)for(let k=0;k<h;k++){const c=this.cs[k*st],s=inv?this.sn[k*st]:-this.sn[k*st];const a=i+k,b=a+h;const xr=re[b]*c-im[b]*s,xi=re[b]*s+im[b]*c;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}
if(inv)for(let i=0;i<N;i++){re[i]/=N;im[i]/=N}}
quadro(){const N=this.N,B=this.B,re=this.re,im=this.im;for(let i=0;i<N;i++){re[i]=this.inb[i]*this.win[i];im[i]=0}this.fft(re,im,false);this.q++;
for(let k=0;k<B;k++){const p=re[k]*re[k]+im[k]*im[k];this.P[k]=this.q===1?p:0.75*this.P[k]+0.25*p;
if(this.q<=20)this.Pmin[k]=this.q===1?this.P[k]:Math.min(this.Pmin[k],this.P[k]);else this.Pmin[k]=Math.min(this.P[k],this.Pmin[k]*1.0018+1e-14);
const ru=Math.sqrt(this.Pmin[k]*2.2),m=Math.sqrt(p)+1e-9;let gk=1-1.4*ru/m;gk=gk<0.14?0.14:gk>1?1:gk;if(k*this.hz<75)gk=Math.min(gk,0.12);
const ant=this.g[k];this.g[k]=gk>ant?0.65*gk+0.35*ant:0.35*gk+0.65*ant}
for(let k=0;k<B;k++){const v=Math.max(this.g[k],this.g[k>0?k-1:0],this.g[k<B-1?k+1:B-1]);re[k]*=v;im[k]*=v;if(k>0&&k<N/2){re[N-k]=re[k];im[N-k]=-im[k]}}
this.fft(re,im,true);for(let i=0;i<N;i++)this.olap[i]+=re[i]*this.win[i];
for(let i=0;i<this.H;i++){this.fila[this.qi]=this.olap[i];this.qi=(this.qi+1)&4095;this.qn++}
this.olap.copyWithin(0,this.H);this.olap.fill(0,N-this.H)}
process(ins,outs){const i=ins[0]&&ins[0][0],o=outs[0][0];if(!i){return true}
for(let k=0;k<i.length;k++){this.inb[this.nin++]=i[k];if(this.nin===this.N){this.quadro();this.inb.copyWithin(0,this.H);this.nin=this.N-this.H}}
for(let k=0;k<o.length;k++){if(this.qn>0){o[k]=this.fila[this.qo];this.qo=(this.qo+1)&4095;this.qn--}else o[k]=0}
return true}}registerProcessor("limpa",Limpa);`;
  async function semRuido(st) {
    if (!st || !st.getAudioTracks().length) return st;
    let ac = null;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      try { await ac.resume(); } catch (e) { }
      if (ac.state !== "running" || !ac.audioWorklet) throw 0;
      const url = URL.createObjectURL(new Blob([LIMPA], { type: "application/javascript" }));
      await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const src = ac.createMediaStreamSource(new MediaStream(st.getAudioTracks()));
      const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 90; hp.Q.value = 0.7;
      const pt = new AudioWorkletNode(ac, "limpa", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      const dest = ac.createMediaStreamDestination();
      src.connect(hp); hp.connect(pt); pt.connect(dest);
      const out = new MediaStream([...dest.stream.getAudioTracks(), ...st.getVideoTracks()]);
      out._orig = st; out._ac = ac;
      return out;
    } catch (e) { if (ac) { try { ac.close(); } catch (er) { } } return st; }
  }
  function pararLocal(st) {
    if (!st) return;
    st.getTracks().forEach(t => t.stop());
    if (st._orig) st._orig.getTracks().forEach(t => t.stop());
    if (st._ac) { try { st._ac.close(); } catch (e) { } }
  }
  /* áudio limpo: cancelamento de eco, redução de ruído e ganho automático; a prévia da minha câmera
     usa só o vídeo (sem o meu próprio som, que causava chiado/eco só do meu lado) */
  const AUDIO_LIMPO = { echoCancellation: { ideal: true }, noiseSuppression: { ideal: true }, autoGainControl: { ideal: true }, channelCount: { ideal: 1 } };
  /* noite: exposição, foco e balanço de branco automáticos contínuos (quando a câmera do celular permite) */
  async function melhorarNoite(st) {
    const t = st && st.getVideoTracks()[0]; if (!t || !t.getCapabilities) return;
    try {
      const c = t.getCapabilities(), adv = [];
      ["exposureMode", "whiteBalanceMode", "focusMode"].forEach(k => { if ((c[k] || []).includes("continuous")) adv.push({ [k]: "continuous" }); });
      if (c.exposureCompensation && c.exposureCompensation.max > 0) adv.push({ exposureCompensation: Math.min(c.exposureCompensation.max, (c.exposureCompensation.step || 0.33) * 2) });
      if (adv.length) await t.applyConstraints({ advanced: adv });
    } catch (e) { }
    try { t.contentHint = "motion"; } catch (e) { }
  }
  /* janela flutuante (Android): ao sair do app a chamada vira um quadrinho; economiza bateria baixando os quadros */
  window.SENOV_pip = on => {
    document.body.classList.toggle("cs-pip", !!on);
    const t = CH.local && CH.local.getVideoTracks()[0];
    if (t) t.applyConstraints({ frameRate: { ideal: on ? 12 : 24, max: on ? 15 : 24 } }).catch(() => { });
  };
  const soVideo = st => { try { return st ? new MediaStream(st.getVideoTracks()) : st; } catch (e) { return st; } };
  /* ---------- iniciar, atender, sair ---------- */
  async function iniciar(chatId, tipo, urgente) {
    if (CH.id) return toast("Você já está em uma chamada.");
    const c = SO.chats.find(x => x.id === chatId); if (!c) return;
    const local = await pegarMidia(tipo, true); if (!local) return;
    await carregarTurn();
    try {
      const ref = fb.doc(C("chamadas"));
      const membros = c.membros || [];
      await fb.setDoc(ref, { chatId, de: eu(), membros, tipo, estado: "chamando", dentro: [eu()], tocando: membros.filter(m => m !== eu()), criadoEm: TS(), atualizadoEm: TS(), ...(urgente ? { urgente: true } : {}) });
      enviarMsg(chatId, { chamada: ref.id, rtc: true, tipoCh: tipo, prev: urgente ? "Chamada urgente" : tipo === "voz" ? "Chamada de voz" : "Chamada de vídeo" });
      entrar(ref.id, local, tipo, c); tocarChamando();
      /* ninguém atendeu em 45 s: encerra */
      setTimeout(() => { if (CH.id === ref.id && CH.d && (CH.d.dentro || []).length <= 1) { toast("Ninguém atendeu."); sair(); } }, 45000);
    } catch (e) { console.warn(e); pararLocal(local); toast(msgErro(e)); }
  }
  async function atender(cid, d, auto) {
    fecharEntrada();
    if ((d.dentro || []).length >= MAX) return toast(`A chamada está cheia (máximo de ${MAX} pessoas).`);
    const local = await pegarMidia(d.tipo, true); if (!local) return;
    await carregarTurn();
    try {
      await fb.updateDoc(D("chamadas", cid), { dentro: fb.arrayUnion(eu()), tocando: fb.arrayRemove(eu()), estado: "ativa", atualizadoEm: TS() });
      entrar(cid, local, d.tipo, SO.chats.find(x => x.id === d.chatId));
      if (auto) { if (NV) NV.altoFalante({ ligar: true }).catch(() => { }); toast("Chamada urgente atendida automaticamente."); }
    } catch (e) { console.warn(e); pararLocal(local); toast(msgErro(e)); }
  }
  function entrar(cid, local, tipo, chat) {
    Object.assign(CH, { id: cid, local, tipo, chat, mic: true, cam: local.getVideoTracks().length > 0, frente: true, t0: 0, feitos: new Set(), fila: Promise.resolve(), d: null });
    montarUI();
    CH.un.push(fb.onSnapshot(D("chamadas", cid), s => {
      if (CH.id !== cid) return;
      const d = s.exists() ? s.data() : null;
      if (!d || d.estado === "fim") { toast(CH.d && (CH.d.dentro || []).length > 1 ? "Chamada encerrada." : "Não atendeu."); return sair(true); }
      CH.d = d;
      const dentro = d.dentro || [];
      /* todo mundo saiu e só eu fiquei: encerra também (não fica "Aguardando…" sozinho) */
      if (CH.t0 && dentro.length <= 1) { toast("Chamada encerrada."); return sair(); }
      if (dentro.length > 1 && !CH.t0) CH.t0 = Date.now();
      if (dentro.length > 1) pararChamando();
      for (const uid of [...CH.pcs.keys()]) if (!dentro.includes(uid)) fecharPeer(uid);
      /* para cada par, quem tem o código menor faz a oferta: evita duas ofertas cruzadas */
      dentro.forEach(uid => { if (uid !== eu() && !CH.pcs.has(uid) && eu() < uid) chamarPeer(uid); });
      pintarConvite(d);
      atualizarUI();
    }, e => console.warn(e)));
    CH.un.push(fb.onSnapshot(fb.query(C("chamadas", cid, "sinais"), fb.where("para", "==", eu())), s => {
      if (CH.id !== cid) return;
      s.docs.map(x => ({ ref: x.ref, id: x.id, ...x.data() })).filter(x => !CH.feitos.has(x.id)).sort((a, b) => (a.n || 0) - (b.n || 0)).forEach(sg => {
        CH.feitos.add(sg.id);
        CH.fila = CH.fila.then(() => tratarSinal(sg)).catch(e => console.warn(e));
        fb.deleteDoc(sg.ref).catch(() => { });
      });
    }, e => console.warn(e)));
    CH.timer = setInterval(atualizarTempo, 1000);
  }
  async function sair(remoto) {
    if (!CH.id) return;
    const cid = CH.id, d = CH.d;
    /* desliguei: avisa na hora quem está na chamada (antes de fechar as conexões) */
    if (!remoto) for (const uid of CH.pcs.keys()) sinal(uid, "tchau", {});
    pararChamando(); pararDupla(true);
    CH.un.forEach(f => { try { f(); } catch (e) { } }); CH.un = [];
    [...CH.pcs.keys()].forEach(fecharPeer);
    pararLocal(CH.local);
    clearInterval(CH.timer); CH.timer = null; fecharConvite();
    if (CH.el) CH.el.remove(); CH.el = null; document.body.classList.remove("cs-ch-on");
    Object.assign(CH, { id: null, d: null, local: null, chat: null });
    if (NV) NV.fimChamada().catch(() => { });
    if (NV && NV.pip) NV.pip({ ligar: false }).catch(() => { });
    document.body.classList.remove("cs-pip");
    if (remoto) return;
    try {
      const resto = ((d && d.dentro) || []).filter(x => x !== eu());
      /* sobrou só uma pessoa (ou ninguém): a chamada acaba para todos */
      const fim = resto.length <= 1;
      await fb.updateDoc(D("chamadas", cid), { dentro: fb.arrayRemove(eu()), atualizadoEm: TS(), ...(fim ? { estado: "fim", tocando: [] } : {}) });
    } catch (e) { console.warn(e); }
  }
  X.acoes["ch-sair"] = () => sair();

  /* ---------- conexão com cada pessoa ---------- */
  function sinal(para, t, dados) {
    if (!CH.id) return;
    fb.addDoc(C("chamadas", CH.id, "sinais"), { de: eu(), para, t, d: JSON.stringify(dados), n: Date.now() * 1000 + (++CH.seq % 1000) }).catch(e => console.warn(e));
  }
  /* o lugar do vídeo existe desde o começo, mesmo na chamada de voz: assim dá para ligar a câmera no meio
     da conversa (troca a faixa, sem renegociar) */
  const transVideo = pc => pc.getTransceivers().find(t => (t.receiver && t.receiver.track && t.receiver.track.kind) === "video" && !t.stopped);
  function novoPeer(uid, oferta) {
    const pc = new RTCPeerConnection({ iceServers: ICE_(), bundlePolicy: "max-bundle" });
    const p = { pc, fila: [], stream: null, uid, inicio: Date.now() };
    CH.pcs.set(uid, p);
    CH.local.getTracks().forEach(t => pc.addTrack(t, CH.local));
    if (CH.dupla) { const sd = pc.getSenders().find(x => x.track && x.track.kind === "video"); if (sd) sd.replaceTrack(CH.dupla.out).catch(() => { }); }
    if (oferta && !CH.local.getVideoTracks().length) { try { pc.addTransceiver("video", { direction: "sendrecv", streams: [CH.local] }); } catch (e) { } }
    pc.onicecandidate = e => { if (e.candidate) sinal(uid, "ice", e.candidate.toJSON()); };
    pc.ontrack = e => {
      p.stream = e.streams[0] || new MediaStream([e.track]);
      /* o vídeo do outro chega "mudo" até os primeiros quadros: redesenha quando começar a chegar imagem */
      e.track.onunmute = () => atualizarUI(); e.track.onmute = () => atualizarUI();
      try { e.receiver.jitterBufferTarget = e.track.kind === "audio" ? 40 : 80; } catch (er) { }
      atualizarUI();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") { try { pc.restartIce(); } catch (e) { } avisoConexao(); }
      if (pc.connectionState === "connected") sinal(uid, "cam", { on: !!CH.cam });
      /* a outra pessoa sumiu (app fechado, sem internet): numa chamada a dois, encerra depois de 20 s */
      clearTimeout(p.queda);
      if (["disconnected", "failed", "closed"].includes(pc.connectionState)) p.queda = setTimeout(() => {
        if (CH.pcs.get(uid) !== p || pc.connectionState === "connected") return;
        const outros = ((CH.d && CH.d.dentro) || []).filter(u => u !== eu());
        if (outros.length <= 1) { toast("A ligação caiu."); sair(); }
      }, 10000);
      atualizarUI();
    };
    setTimeout(() => { if (CH.pcs.get(uid) === p && pc.connectionState !== "connected") avisoConexao(); }, 25000);
    return p;
  }
  async function chamarPeer(uid) {
    const p = novoPeer(uid, true);
    const of = await p.pc.createOffer();
    await p.pc.setLocalDescription(of);
    sinal(uid, "offer", { type: of.type, sdp: of.sdp });
  }
  async function esvaziar(p) { while (p.fila.length) { try { await p.pc.addIceCandidate(p.fila.shift()); } catch (e) { } } }
  async function tratarSinal(s) {
    if (!CH.id || !CH.local) return;
    const d = JSON.parse(s.d || "null"); let p = CH.pcs.get(s.de);
    if (s.t === "offer") {
      if (p) fecharPeer(s.de);
      p = novoPeer(s.de);
      await p.pc.setRemoteDescription(d);
      p.pc.getTransceivers().forEach(t => { if (t.receiver && t.receiver.track && t.receiver.track.kind === "video" && t.direction === "recvonly") t.direction = "sendrecv"; });
      const tv = transVideo(p.pc), mv = CH.local.getVideoTracks()[0];
      if (tv && mv && !tv.sender.track) { try { await tv.sender.replaceTrack(mv); } catch (e) { } }
      const an = await p.pc.createAnswer(); await p.pc.setLocalDescription(an);
      sinal(s.de, "answer", { type: an.type, sdp: an.sdp }); await esvaziar(p);
    } else if (s.t === "answer") {
      if (p && p.pc.signalingState === "have-local-offer") { await p.pc.setRemoteDescription(d); await esvaziar(p); }
    } else if (s.t === "tchau") {
      fecharPeer(s.de);
      const outros = ((CH.d && CH.d.dentro) || []).filter(u => u !== eu() && u !== s.de);
      if (!outros.length) { toast("Chamada encerrada."); sair(true); }
    } else if (s.t === "cam" && p) {
      const antes = p.camOn; p.camOn = !!(d && d.on); atualizarUI();
      /* a outra pessoa passou para vídeo: liga o alto-falante para ver e ouvir sem o celular no ouvido */
      if (p.camOn && antes === false && NV) NV.altoFalante({ ligar: true }).catch(() => { });
    } else if (s.t === "ice" && p) {
      if (p.pc.remoteDescription) await p.pc.addIceCandidate(d).catch(() => { }); else p.fila.push(d);
    }
  }
  function fecharPeer(uid) {
    const p = CH.pcs.get(uid); if (!p) return;
    try { p.pc.close(); } catch (e) { }
    CH.pcs.delete(uid);
    const t = CH.el && CH.el.querySelector(`.cs-ch-tile[data-uid="${CSS.escape(uid)}"]`); if (t) t.remove();
  }
  function avisoConexao() {
    if (!CH.el || CH.aviso) return;
    CH.aviso = true;
    const box = CH.el.querySelector("#ch-aviso"); if (!box) return;
    box.innerHTML = `<span>A conexão está difícil. A internet de uma das pessoas pode estar bloqueando a chamada direta.</span>${CH.chat ? `<button class="btn sm" data-s="ch-plano-b">Usar o Jitsi Meet</button>` : ""}`;
    box.hidden = false;
  }
  X.acoes["ch-plano-b"] = async () => { const chat = CH.chat; await sair(); if (chat) X.acoes["ch-jitsi"]({ dataset: { id: chat.id } }); };

  /* ---------- tela da chamada ---------- */
  function nomeChamada() {
    const c = CH.chat; if (!c) return "Chamada";
    return A.tituloChat(c).nome;
  }
  function montarUI() {
    const el = document.createElement("div"); el.className = "cs-ch"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Chamada");
    el.innerHTML = `<div class="cs-ch-top"><button class="cs-ch-min" data-s="ch-min" aria-label="Minimizar e usar o app">${I.minimizar}</button><b>${esc(nomeChamada())}</b><small id="ch-st">Chamando…</small></div>
      <div class="cs-ch-grade" id="ch-grade"></div>
      <video class="cs-ch-eu" id="ch-eu" muted playsinline autoplay ${CH.tipo === "voz" ? "hidden" : ""}></video>
      <div class="cs-ch-aviso" id="ch-aviso" hidden></div>
      <div class="cs-ch-conv" id="ch-conv" hidden></div>
      <div class="cs-ch-ctl">
        <button class="cs-ch-bt" data-s="ch-mic" id="ch-mic" aria-label="Desligar microfone">${I.mic}</button>
        <button class="cs-ch-bt cs-ch-troca" data-s="ch-cam" id="ch-cam" aria-label="${CH.cam ? "Mudar para voz" : "Mudar para vídeo"}">${CH.cam ? I.fone : I.video}</button>
        <button class="cs-ch-bt" data-s="ch-virar" id="ch-virar" aria-label="Trocar câmera" ${CH.cam ? "" : "hidden"}>${I.virar}</button>
        <button class="cs-ch-bt" data-s="ch-dupla" id="ch-dupla" aria-label="Duas câmeras" aria-pressed="false" ${CH.cam ? "" : "hidden"}>${I.dupla}</button>
        <button class="cs-ch-bt" data-s="ch-convidar" id="ch-convidar" aria-label="Chamar mais alguém">${I.addUser}</button>
        <button class="cs-ch-bt fim" data-s="ch-sair" aria-label="Encerrar chamada">${I.desligar}</button></div>`;
    document.body.appendChild(el); CH.el = el; CH.aviso = null; document.body.classList.add("cs-ch-on");
    const v = el.querySelector("#ch-eu"); v.muted = true; v.volume = 0; v.srcObject = soVideo(CH.local); v.hidden = !CH.cam;
    ligarPip(el);
    atualizarUI();
  }
  function mostrarUI() { if (CH.el) CH.el.scrollIntoView(); }
  function atualizarTempo() {
    const st = CH.el && CH.el.querySelector("#ch-st"); if (!st) return;
    const n = ((CH.d && CH.d.dentro) || []).length;
    st.textContent = n <= 1 ? (CH.t0 ? "Aguardando…" : "Chamando…") : mmss((Date.now() - CH.t0) / 1000) + (n > 2 ? ` · ${n} pessoas` : "");
  }
  function atualizarUI() {
    if (!CH.el) return;
    const grade = CH.el.querySelector("#ch-grade"), outros = ((CH.d && CH.d.dentro) || []).filter(u => u !== eu());
    const esperando = CH.d ? (CH.d.membros || []).filter(u => u !== eu() && !outros.includes(u)) : [];
    grade.dataset.n = Math.max(1, outros.length);
    outros.forEach(uid => {
      let t = grade.querySelector(`.cs-ch-tile[data-uid="${CSS.escape(uid)}"]`);
      const p = CH.pcs.get(uid), pr = P(uid);
      if (!t) {
        t = document.createElement("div"); t.className = "cs-ch-tile"; t.dataset.uid = uid;
        t.innerHTML = `<div class="cs-ch-av">${av(pr, 96, uid)}</div><video playsinline autoplay></video><span class="cs-ch-nome">${esc(pr.nome || "")}</span><span class="cs-ch-con">Conectando…</span>`;
        grade.appendChild(t);
      }
      const v = t.querySelector("video");
      if (p && p.stream && v.srcObject !== p.stream) { v.srcObject = p.stream; v.play().catch(() => { }); }
      const temVideo = !!(p && p.stream && p.camOn !== false && (p.camOn === true || v.videoWidth > 0 || p.stream.getVideoTracks().some(x => x.readyState === "live" && !x.muted)));
      if (p && p.stream && !v.dataset.ok) { v.dataset.ok = "1"; v.addEventListener("loadeddata", () => atualizarUI()); v.addEventListener("resize", () => atualizarUI()); }
      t.classList.toggle("so-voz", !temVideo);
      const est = p ? p.pc.connectionState : "new";
      t.querySelector(".cs-ch-con").textContent = est === "connected" ? "" : est === "failed" ? "Sem conexão" : "Conectando…";
      t.querySelector(".cs-ch-nome").textContent = pr.nome || "";
    });
    grade.querySelectorAll(".cs-ch-tile").forEach(t => { if (!outros.includes(t.dataset.uid)) t.remove(); });
    let esp = grade.querySelector(".cs-ch-esp");
    if (!outros.length) {
      if (!esp) { esp = document.createElement("div"); esp.className = "cs-ch-esp"; grade.appendChild(esp); }
      esp.innerHTML = `${CH.chat ? (CH.chat.tipo === "grupo" ? A.avGrupo(CH.chat, 110) : A.tituloChat(CH.chat).av(110)) : ""}<b>${esc(nomeChamada())}</b><span>${esperando.length ? "Chamando…" : "Aguardando…"}</span>`;
    } else if (esp) esp.remove();
    atualizarTempo();
  }
  X.acoes["ch-mic"] = el => {
    CH.mic = !CH.mic; CH.local.getAudioTracks().forEach(t => t.enabled = CH.mic);
    el.innerHTML = CH.mic ? I.mic : I.micOff; el.classList.toggle("off", !CH.mic); el.setAttribute("aria-label", CH.mic ? "Desligar microfone" : "Ligar microfone");
  };
  /* câmera liga/desliga a qualquer momento: passa de voz para vídeo e de vídeo para voz */
  async function ligarCamera(on) {
    if (!CH.local || on === CH.cam) return;
    const velha = CH.local.getVideoTracks()[0];
    if (on) {
      let nt = null;
      try { nt = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: CH.frente ? "user" : "environment", width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 24 } } })).getVideoTracks()[0]; }
      catch (e) { toast("Permita o uso da câmera."); return; }
      CH.local.addTrack(nt); melhorarNoite(new MediaStream([nt]));
      for (const p of CH.pcs.values()) { const tv = transVideo(p.pc); if (tv) { try { if (tv.direction === "recvonly" || tv.direction === "inactive") tv.direction = "sendrecv"; await tv.sender.replaceTrack(nt); } catch (e) { } } }
      if (NV) NV.altoFalante({ ligar: true }).catch(() => { });
      if (NV && NV.pip) NV.pip({ ligar: true }).catch(() => { });
    } else {
      for (const p of CH.pcs.values()) { const tv = transVideo(p.pc); if (tv) { try { await tv.sender.replaceTrack(null); } catch (e) { } } }
      if (velha) { CH.local.removeTrack(velha); velha.stop(); }
    }
    CH.cam = on; CH.tipo = on ? "video" : "voz";
    for (const uid of CH.pcs.keys()) sinal(uid, "cam", { on });
    if (!CH.el) return;
    /* o botão mostra para onde dá para mudar: na voz, o vídeo; no vídeo, a voz */
    const b = CH.el.querySelector("#ch-cam"); if (b) { b.innerHTML = on ? I.fone : I.video; b.setAttribute("aria-label", on ? "Mudar para voz" : "Mudar para vídeo"); }
    toast(on ? "Chamada de vídeo" : "Chamada de voz");
    const vr = CH.el.querySelector("#ch-virar"); if (vr) vr.hidden = !on;
    const du = CH.el.querySelector("#ch-dupla"); if (du) du.hidden = !on;
    const v = CH.el.querySelector("#ch-eu"); if (v) { v.srcObject = null; v.muted = true; v.volume = 0; v.srcObject = soVideo(CH.local); v.hidden = !on; v.style.visibility = ""; }
    atualizarUI();
  }
  X.acoes["ch-cam"] = () => { if (CH.cam) pararDupla(); ligarCamera(!CH.cam); };
  X.acoes["ch-virar"] = async () => {
    if (!CH.local || !CH.local.getVideoTracks().length) return;
    /* com as duas câmeras: troca qual fica grande e qual fica no quadrinho */
    if (CH.dupla) { CH.dupla.inv = !CH.dupla.inv; return; }
    try {
      const novo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: CH.frente ? "environment" : "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 24 } } });
      const nt = novo.getVideoTracks()[0], velha = CH.local.getVideoTracks()[0];
      CH.pcs.forEach(p => { const tv = transVideo(p.pc); if (tv) tv.sender.replaceTrack(nt).catch(() => { }); });
      if (velha) { CH.local.removeTrack(velha); velha.stop(); }
      CH.local.addTrack(nt); nt.enabled = CH.cam; CH.frente = !CH.frente;
      const v = CH.el.querySelector("#ch-eu"); v.srcObject = null; v.muted = true; v.volume = 0; v.srcObject = soVideo(CH.local);
      v.classList.toggle("traseira", !CH.frente);
    } catch (e) { toast("Não foi possível trocar a câmera."); }
  };

  /* ---------- quadrinho da chamada: arrastar para qualquer canto, aumentar/diminuir com dois dedos,
     tocar para trocar (minha imagem grande e a da outra pessoa no quadrinho) ---------- */
  const PIPK = "cs.chPip";
  function lerPip() { try { return Object.assign({ canto: 1, w: 104 }, JSON.parse(localStorage.getItem(PIPK) || "{}")); } catch (e) { return { canto: 1, w: 104 }; } }
  function salvarPip(c) { try { localStorage.setItem(PIPK, JSON.stringify({ canto: c.canto, w: c.w })); } catch (e) { } }
  const pipEl = () => CH.el && (CH.el.classList.contains("cs-ch-trocado") ? CH.el.querySelector("#ch-grade") : CH.el.querySelector("#ch-eu"));
  function limites() {
    const r = CH.el.getBoundingClientRect(), topo = CH.el.querySelector(".cs-ch-top"), ctl = CH.el.querySelector(".cs-ch-ctl");
    return { W: r.width, H: r.height, t: (topo ? topo.getBoundingClientRect().bottom - r.top : 60) + 8, b: (ctl ? r.bottom - ctl.getBoundingClientRect().top : 100) + 8, m: 10 };
  }
  function pintarPip(x, y) {
    const el = pipEl(); if (!el) return;
    const c = CH.pip, L = limites(), w = Math.max(80, Math.min(c.w, L.W * 0.7)), h = Math.round(w * 4 / 3);
    if (x == null) { x = c.canto % 2 ? L.W - w - L.m : L.m; y = c.canto < 2 ? L.t : L.H - h - L.b; }
    x = Math.max(4, Math.min(L.W - w - 4, x)); y = Math.max(4, Math.min(L.H - h - 4, y));
    Object.assign(el.style, { left: x + "px", top: y + "px", right: "auto", width: w + "px", height: h + "px" });
  }
  function limparEstiloPip(el) { if (el) ["left", "top", "right", "width", "height"].forEach(k => el.style[k] = ""); }
  function trocarVisao() {
    if (!CH.el || !CH.cam) return;
    const outros = ((CH.d && CH.d.dentro) || []).filter(u => u !== eu());
    if (outros.length !== 1 && !CH.el.classList.contains("cs-ch-trocado")) return;
    limparEstiloPip(pipEl());
    CH.el.classList.toggle("cs-ch-trocado"); pintarPip();
  }
  function ligarPip(el) {
    CH.pip = lerPip();
    const ptrs = new Map(); let g = null;
    const alvo = e => { if (CH.el.classList.contains("cs-ch-mini")) return null; const p = pipEl(); return p && (e.target === p || p.contains(e.target)) ? "pip" : CH.dupla && CH.el.classList.contains("cs-ch-trocado") && e.target.id === "ch-eu" ? "dupla" : null; };
    el.addEventListener("pointerdown", e => {
      const a = alvo(e); if (!a || e.target.closest("button")) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { e.target.setPointerCapture(e.pointerId); } catch (er) { }
      const p = pipEl(), r = p.getBoundingClientRect(), pr = el.getBoundingClientRect();
      if (ptrs.size === 1) g = { a, x0: e.clientX, y0: e.clientY, t0: Date.now(), px: r.left - pr.left, py: r.top - pr.top, w0: CH.pip.w, d0: 0, mov: false, dp: CH.dupla ? { ...CH.dupla.pos } : null };
      else if (ptrs.size === 2 && g) { const [p1, p2] = [...ptrs.values()]; g.d0 = Math.hypot(p1.x - p2.x, p1.y - p2.y); g.w0 = CH.pip.w; g.dp = CH.dupla ? { ...CH.dupla.pos } : null; g.mov = true; }
    });
    el.addEventListener("pointermove", e => {
      if (!g || !ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size >= 2 && g.d0) {
        const [p1, p2] = [...ptrs.values()], k = Math.hypot(p1.x - p2.x, p1.y - p2.y) / g.d0;
        if (g.a === "dupla" && g.dp) { CH.dupla.pos.w = Math.max(0.2, Math.min(0.6, g.dp.w * k)); return; }
        CH.pip.w = Math.max(80, Math.min(limites().W * 0.7, g.w0 * k)); pintarPip(); return;
      }
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.abs(dx) + Math.abs(dy) > 8) g.mov = true;
      if (!g.mov) return;
      if (g.a === "dupla" && g.dp) {
        /* arrasta o quadrinho de dentro (a outra câmera) */
        const r = e.target.getBoundingClientRect(), s = Math.max(r.width / 480, r.height / 640);
        CH.dupla.pos.x = Math.max(0, Math.min(1 - g.dp.w, g.dp.x + dx / s / 480)); CH.dupla.pos.y = Math.max(0, Math.min(1 - g.dp.w * 480 / 640 * 4 / 3, g.dp.y + dy / s / 640));
        return;
      }
      pintarPip(g.px + dx, g.py + dy);
    });
    const fim = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size || !g) return;
      const gg = g; g = null;
      if (!gg.mov && Date.now() - gg.t0 < 350) { if (gg.a === "pip") trocarVisao(); return; }
      if (gg.a === "dupla") { if (CH.dupla) grudarDupla(); return; }
      /* solta: vai para o canto mais perto */
      const p = pipEl(), r = p.getBoundingClientRect(), pr = el.getBoundingClientRect();
      const cx = r.left - pr.left + r.width / 2, cy = r.top - pr.top + r.height / 2;
      CH.pip.canto = (cx > pr.width / 2 ? 1 : 0) + (cy > pr.height / 2 ? 2 : 0);
      p.style.transition = "left .2s,top .2s"; pintarPip(); setTimeout(() => { p.style.transition = ""; }, 220);
      salvarPip(CH.pip);
    };
    el.addEventListener("pointerup", fim); el.addEventListener("pointercancel", fim);
    if (!ligarPip.r) { ligarPip.r = 1; window.addEventListener("resize", () => { if (CH.el && CH.pip) pintarPip(); }); }
    pintarPip();
  }

  /* ---------- minimizar: a chamada vira uma janelinha e dá para usar o resto do app ---------- */
  function minimizar(on) {
    if (!CH.el) return;
    if (on && CH.el.classList.contains("cs-ch-trocado")) trocarVisao();
    CH.el.classList.toggle("cs-ch-mini", !!on);
    document.body.classList.toggle("cs-ch-on", !on);
    ["left", "top", "right", "bottom"].forEach(k => CH.el.style[k] = "");
    if (!on) pintarPip();
  }
  X.acoes["ch-min"] = () => minimizar(true);
  /* janelinha: tocar volta para a chamada; arrastar muda de lugar */
  document.addEventListener("pointerdown", e => {
    const el = CH.el; if (!el || !el.classList.contains("cs-ch-mini") || !el.contains(e.target)) return;
    const r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let mov = false;
    const mv = ev => {
      if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 8) mov = true;
      if (!mov) return;
      const x = Math.max(4, Math.min(innerWidth - r.width - 4, r.left + ev.clientX - x0)), y = Math.max(4, Math.min(innerHeight - r.height - 4, r.top + ev.clientY - y0));
      Object.assign(el.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
    };
    const up = () => {
      document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
      if (!mov) minimizar(false);
      else { const rr = el.getBoundingClientRect(); el.style.left = (rr.left + rr.width / 2 < innerWidth / 2 ? 10 : innerWidth - rr.width - 10) + "px"; }
    };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
    e.preventDefault();
  }, true);

  /* ---------- duas câmeras ao mesmo tempo na videochamada (quando o celular deixa abrir as duas) ----------
     junta as duas num quadro só (a outra câmera num quadrinho de cantos redondos) e manda esse quadro */
  function grudarDupla() {
    const p = CH.dupla.pos, h = p.w * 480 / 640 * 4 / 3, m = 0.04;
    p.x = p.x + p.w / 2 < 0.5 ? m : 1 - p.w - m; p.y = p.y + h / 2 < 0.5 ? m * 0.75 : 1 - h - m * 0.75;
  }
  function desenharCover(cx, v, x, y, w, h) {
    const vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return;
    const k = Math.max(w / vw, h / vh), sw = w / k, sh = h / k;
    cx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, x, y, w, h);
  }
  async function ligarDupla() {
    const prin = CH.local && CH.local.getVideoTracks()[0]; if (!prin || CH.dupla) return;
    let seg = null;
    try { seg = await navigator.mediaDevices.getUserMedia({ video: { facingMode: CH.frente ? "environment" : "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 24 } } }); }
    catch (e) { toast("Este celular não deixa abrir as duas câmeras ao mesmo tempo."); return; }
    const mk = t => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = new MediaStream([t]); v.play().catch(() => { }); return v; };
    const vPrin = mk(prin), vSeg = mk(seg.getVideoTracks()[0]);
    const cv = document.createElement("canvas"); cv.width = 480; cv.height = 640; const cx = cv.getContext("2d");
    const out = cv.captureStream(24).getVideoTracks()[0];
    const d = CH.dupla = { seg, out, vPrin, vSeg, prin, inv: false, pos: { x: 0.04, y: 0.03, w: 0.34 } };
    d.timer = setInterval(() => {
      /* grande: a de trás; pequena: a da frente (o botão de virar inverte) */
      const tras = CH.frente ? vSeg : vPrin, fr = CH.frente ? vPrin : vSeg;
      const g = d.inv ? fr : tras, pq = d.inv ? tras : fr;
      cx.fillStyle = "#000"; cx.fillRect(0, 0, 480, 640);
      desenharCover(cx, g, 0, 0, 480, 640);
      const w = d.pos.w * 480, h = w * 4 / 3, x = d.pos.x * 480, y = d.pos.y * 640, r = 18;
      cx.save(); cx.beginPath(); cx.roundRect ? cx.roundRect(x - 3, y - 3, w + 6, h + 6, r + 3) : cx.rect(x - 3, y - 3, w + 6, h + 6); cx.fillStyle = "rgba(255,255,255,.9)"; cx.fill();
      cx.beginPath(); cx.roundRect ? cx.roundRect(x, y, w, h, r) : cx.rect(x, y, w, h); cx.clip(); desenharCover(cx, pq, x, y, w, h); cx.restore();
    }, 1000 / 24);
    CH.pcs.forEach(p => { const tv = transVideo(p.pc); if (tv) tv.sender.replaceTrack(out).catch(() => { }); });
    const v = CH.el.querySelector("#ch-eu"); v.srcObject = new MediaStream([out]); v.classList.add("dupla");
    const b = CH.el.querySelector("#ch-dupla"); if (b) { b.classList.add("off"); b.setAttribute("aria-pressed", "true"); }
    /* para mexer no quadrinho de dentro, a minha imagem fica grande */
    if (!CH.el.classList.contains("cs-ch-trocado")) trocarVisao();
  }
  function pararDupla(saindo) {
    const d = CH.dupla; if (!d) return; CH.dupla = null;
    clearInterval(d.timer); d.seg.getTracks().forEach(t => t.stop()); d.out.stop();
    if (saindo || !CH.el) return;
    const prin = CH.local && CH.local.getVideoTracks()[0];
    if (prin) CH.pcs.forEach(p => { const tv = transVideo(p.pc); if (tv) tv.sender.replaceTrack(prin).catch(() => { }); });
    const v = CH.el.querySelector("#ch-eu"); v.srcObject = soVideo(CH.local); v.classList.remove("dupla");
    const b = CH.el.querySelector("#ch-dupla"); if (b) { b.classList.remove("off"); b.setAttribute("aria-pressed", "false"); }
  }
  X.acoes["ch-dupla"] = () => CH.dupla ? pararDupla() : ligarDupla();

  /* ---------- chamar mais alguém (todos que estão na chamada precisam aprovar) ---------- */
  function candidatos() {
    const ja = new Set([...((CH.d && CH.d.membros) || []), ...((CH.d && CH.d.dentro) || [])]);
    const l = new Set();
    SO.chats.forEach(c => { if (c.tipo !== "grupo") (c.membros || []).forEach(u => { if (u !== eu()) l.add(u); }); });
    (SO.seguindo || []).forEach(u => l.add(u));
    return [...l].filter(u => !ja.has(u)).slice(0, 80);
  }
  X.acoes["ch-convidar"] = () => {
    if (!CH.d) return;
    if ((CH.d.dentro || []).length >= MAX) return toast(`Máximo de ${MAX} pessoas.`);
    if (CH.d.convite) return toast("Já tem um convite esperando aprovação.");
    const l = candidatos();
    window.abrirSheet(`<div class="sheet-h"><h2>${I.addUser}</h2></div>
      <div class="cs-lista">${l.length ? l.map(u => { const p = P(u); return `<button class="cs-item" data-s="ch-conv-pedir" data-id="${esc(u)}">${av(p, 44, u)}<span class="cs-item-t"><b>${esc(p.nome || "")}</b><span>@${esc(p.usuario || "")}</span></span></button>`; }).join("") : `<div class="empty">—</div>`}</div>`);
  };
  X.acoes["ch-conv-pedir"] = async el => {
    window.fecharSheet(); if (!CH.id || !CH.d) return;
    const uid = el.dataset.id;
    try { await fb.updateDoc(D("chamadas", CH.id), { convite: { uid, por: eu(), ok: [eu()], nao: false }, atualizadoEm: TS() }); toast("Esperando a outra pessoa aprovar…"); }
    catch (e) { toast(msgErro(e)); }
  };
  X.acoes["ch-conv-sim"] = async () => {
    if (!CH.id || !CH.d || !CH.d.convite) return;
    try { await fb.updateDoc(D("chamadas", CH.id), { "convite.ok": fb.arrayUnion(eu()), atualizadoEm: TS() }); } catch (e) { toast(msgErro(e)); }
  };
  X.acoes["ch-conv-nao"] = async () => {
    if (!CH.id || !CH.d || !CH.d.convite) return;
    try { await fb.updateDoc(D("chamadas", CH.id), { convite: null, atualizadoEm: TS() }); } catch (e) { toast(msgErro(e)); }
  };
  let convVisto = null;
  function fecharConvite() { const b = CH.el && CH.el.querySelector("#ch-conv"); if (b) b.hidden = true; }
  function pintarConvite(d) {
    const box = CH.el && CH.el.querySelector("#ch-conv"); if (!box) return;
    const cv = d.convite, dentro = d.dentro || [];
    const bt = CH.el.querySelector("#ch-convidar"); if (bt) bt.hidden = dentro.length >= MAX;
    if (!cv) { if (convVisto && convVisto.por === eu()) toast("O convite não foi aprovado."); convVisto = null; box.hidden = true; return; }
    convVisto = cv;
    const quem = P(cv.uid), por = P(cv.por), ok = cv.ok || [];
    /* todos que estão na chamada aprovaram: quem pediu faz o convite tocar para a pessoa */
    if (dentro.every(u => ok.includes(u))) {
      box.hidden = true;
      if (cv.por === eu()) {
        convVisto = null;
        fb.updateDoc(D("chamadas", CH.id), { membros: fb.arrayUnion(cv.uid), tocando: fb.arrayUnion(cv.uid), convidadoEm: TS(), convite: null, atualizadoEm: TS() })
          .then(() => toast("Chamando " + (quem.nome || "") + "…")).catch(e => toast(msgErro(e)));
      }
      return;
    }
    box.hidden = false;
    if (ok.includes(eu())) box.innerHTML = `${av(quem, 36, cv.uid)}<span>${esc(quem.nome || "")}</span><small>…</small><button class="cs-ch-bt mini fim" data-s="ch-conv-nao" aria-label="Cancelar convite">${I.nao}</button>`;
    else box.innerHTML = `${av(quem, 36, cv.uid)}<span><b>${esc(por.nome || "")}</b> ${I.addUser} ${esc(quem.nome || "")}</span><button class="cs-ch-bt mini fim" data-s="ch-conv-nao" aria-label="Não aprovar">${I.nao}</button><button class="cs-ch-bt mini ok" data-s="ch-conv-sim" aria-label="Aprovar">${I.sim}</button>`;
  }

  /* ---------- chamada chegando ---------- */
  const RECUSADAS = new Set(); let unEntrada = null;
  const EN = { el: null, id: null, ctx: null, osc: null, timer: null };
  X.aoTrocarUsuario.push(u => {
    if (unEntrada) { unEntrada(); unEntrada = null; } fecharEntrada(); if (CH.id) sair(true);
    if (!u) return;
    unEntrada = fb.onSnapshot(fb.query(C("chamadas"), fb.where("tocando", "array-contains", u.uid)), s => {
      const agora = Date.now();
      const lista = s.docs.map(x => ({ id: x.id, ...x.data({ serverTimestamps: "estimate" }) }))
        .filter(c => c.estado !== "fim" && agora - Math.max(A.ms(c.criadoEm), c.convidadoEm ? A.ms(c.convidadoEm) : 0) < 60000 && !RECUSADAS.has(c.id) && CH.id !== c.id && (c.dentro || []).length);
      if (lista.length && !CH.id) { if (EN.id !== lista[0].id) mostrarEntrada(lista[0]); }
      else if (EN.el && !lista.some(c => c.id === EN.id)) fecharEntrada();
    }, e => console.warn(e));
  });
  function mostrarEntrada(c) {
    fecharEntrada();
    const chat = SO.chats.find(x => x.id === c.chatId), quem = P(c.de);
    const titulo = chat && chat.tipo === "grupo" ? chat.nome : quem.nome;
    const el = document.createElement("div"); el.className = "cs-ch cs-ch-entra"; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-label", "Chamada recebida");
    const auto = !!c.urgente && podeAtenderSozinho(c.de);
    const vid = c.tipo !== "voz";
    el.classList.toggle("urg", !!c.urgente);
    el.innerHTML = `<div class="cs-ch-fundo" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="cs-ch-esp">${c.urgente ? `<i class="cs-ch-urg">LIGAÇÃO URGENTE</i>` : `<i class="cs-ch-tipo">${vid ? I.video : I.fone}${vid ? "Vídeo" : "Voz"}</i>`}
        <div class="cs-ch-ondas"><span></span><span></span><span></span>${av(quem, 132, c.de)}</div>
        <b>${esc(titulo || "")}</b><span>${chat && chat.tipo === "grupo" ? esc(quem.nome) + " está chamando" : "está te chamando"}${auto ? " · atendendo…" : ""}</span></div>
      <div class="cs-ch-ctl"><div class="cs-ch-op"><button class="cs-ch-bt fim" data-s="ch-recusar" aria-label="Recusar">${I.desligar}</button><small>Recusar</small></div>
      <div class="cs-ch-op"><button class="cs-ch-bt ok" data-s="ch-atender" aria-label="Atender">${vid ? I.video : I.fone}</button><small>Atender</small></div></div>`;
    document.body.appendChild(el); Object.assign(EN, { el, id: c.id, d: c });
    /* urgente de quem pode: atende sozinho em instantes, sem ninguém tocar em nada */
    if (auto) { setTimeout(() => { if (EN.id === c.id && !CH.id) atender(c.id, c, true); }, 400); return; }
    tocar();
    EN.timer = setTimeout(fecharEntrada, 45000);
  }
  function tocar() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)(); EN.ctx = ctx;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.frequency.value = 440; o2.frequency.value = 554; o1.connect(g); o2.connect(g); o1.start(); o2.start();
      const t = ctx.currentTime; for (let i = 0; i < 22; i++) { const b = t + i * 2; g.gain.setValueAtTime(0, b); g.gain.linearRampToValueAtTime(0.12, b + 0.05); g.gain.setValueAtTime(0.12, b + 0.8); g.gain.linearRampToValueAtTime(0, b + 0.9); }
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate([600, 400, 600, 400, 600, 400, 600, 400, 600]); } catch (e) { }
  }
  function fecharEntrada() {
    if (EN.el) EN.el.remove(); clearTimeout(EN.timer);
    if (EN.ctx) { try { EN.ctx.close(); } catch (e) { } }
    try { navigator.vibrate && navigator.vibrate(0); } catch (e) { }
    Object.assign(EN, { el: null, id: null, ctx: null, timer: null, d: null });
  }
  X.acoes["ch-atender"] = () => { const d = EN.d, id = EN.id; if (!d) return; atender(id, d); };
  X.acoes["ch-recusar"] = async () => {
    const d = EN.d, id = EN.id; if (!id) return; RECUSADAS.add(id); fecharEntrada();
    try { await fb.updateDoc(D("chamadas", id), { tocando: fb.arrayRemove(eu()), atualizadoEm: TS(), ...((d.membros || []).length <= 2 ? { estado: "fim" } : {}) }); } catch (e) { }
  };

  /* ---------- Android: tocar com o app fechado, atender sozinho (urgente) ---------- */
  const NV = (() => { try { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Nativo && c.Plugins.Nativo.chamadasEstado ? c.Plugins.Nativo : null; } catch (e) { return null; } })();
  const NE = { estado: null };
  const chaveAuto = () => "cs.auto." + eu();
  function cfgAuto() { try { return JSON.parse(localStorage.getItem(chaveAuto()) || "null") || { modo: "seguindo", uids: [] }; } catch (e) { return { modo: "ninguem", uids: [] }; } }
  /* "seguindo" = quem eu sigo + quem já conversa comigo (conversa direta) */
  const contatosDiretos = () => SO.chats.filter(c => c.tipo !== "grupo").flatMap(c => (c.membros || []).filter(u => u !== eu()));
  function listaAuto(c) { c = c || cfgAuto(); return c.modo === "seguindo" ? [...new Set([...(SO.seguindo || []), ...contatosDiretos()])] : c.modo === "escolhidos" ? (c.uids || []) : []; }
  function podeAtenderSozinho(uid) { const c = cfgAuto(); return c.modo !== "ninguem" && listaAuto(c).includes(uid); }
  function salvarAuto(c) {
    try { localStorage.setItem(chaveAuto(), JSON.stringify(c)); } catch (e) { }
    if (NV) NV.autoAtender({ modo: c.modo, uids: listaAuto(c).slice(0, 500) }).catch(() => { });
  }
  async function lerEstado() { if (!NV) return null; try { NE.estado = await NV.chamadasEstado(); } catch (e) { NE.estado = null; } return NE.estado; }
  window.CS_CHAMADAS_LOGIN = (email, senha) => { if (NV) NV.chamadasEntrar({ email, senha }).then(lerEstado).catch(e => console.warn("chamadas", e)); };
  window.CS_CHAMADAS_SAIR = () => { if (NV) NV.chamadasSair().catch(() => { }); NE.estado = null; };
  async function abrirPendente(p) {
    if (!p || !p.cid) return;
    for (let k = 0; k < 300 && !(SO.user && SO.eu); k++) await new Promise(r => setTimeout(r, 150));
    if (!SO.user) return;
    try {
      const s = await fb.getDoc(D("chamadas", p.cid)); const d = s.exists() ? s.data() : null;
      if (!d || d.estado === "fim" || !(d.dentro || []).length) { toast("A chamada já terminou."); if (NV) NV.fimChamada().catch(() => { }); return; }
      if (CH.id === p.cid) return;
      /* "auto" já foi conferido no Android (lista de quem pode): atende direto, mesmo com a lista do app ainda carregando */
      if (p.acao === "atender" || (p.acao === "auto" && d.urgente)) atender(p.cid, d, p.acao === "auto");
      else if (!CH.id) mostrarEntrada({ id: p.cid, ...d });
    } catch (e) { console.warn(e); }
  }
  if (NV) {
    try { NV.addListener("chamada", d => abrirPendente(d)); } catch (e) { }
    X.aoTrocarUsuario.push(u => {
      if (!u) return;
      NV.pendente().then(abrirPendente).catch(() => { });
      lerEstado().then(st => { if (st && st.ativo && st.uid === u.uid) NV.chamadasLigar().catch(() => { }); salvarAuto(cfgAuto()); if (SO.tab === "conversas") A.pintar(); });
    });
    /* quem segue muda: atualiza a lista de "atender sozinho" */
    let ultSeg = "";
    X.depois.push(() => { const k = [...new Set([...(SO.seguindo || []), ...contatosDiretos()])].sort().join(","); if (k !== ultSeg && SO.user) { ultSeg = k; if (cfgAuto().modo === "seguindo") salvarAuto(cfgAuto()); } });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && SO.user) lerEstado().then(() => { const t = A.topo(); if ((t && t.v === "config") || (!t && SO.tab === "conversas")) A.pintar(); }); });
  }
  const ativoNativo = () => !!(NE.estado && NE.estado.ativo && SO.user && NE.estado.uid === SO.user.uid);
  X.avisos.push(() => {
    if (!NV || !SO.user || !NE.estado || ativoNativo()) return "";
    try { if (localStorage.getItem("cs.avisoCh." + eu()) === "nao") return ""; } catch (e) { }
    return `<div class="aviso cs-aviso-mail">${I.sino}<span>Ativar notificações</span><button class="btn sm primary" data-s="chn-ativar">Ativar</button><button class="btn sm ghost" data-s="chn-aviso-nao" aria-label="Agora não">Agora não</button></div>`;
  });
  /* ativo, mas faltam permissões para tocar com a tela bloqueada: libera uma por vez */
  const faltando = () => { const st = NE.estado; if (!st) return null; return !st.notificacoes ? "notificacoes" : !st.telaCheia ? "telaCheia" : !st.sobrepor ? "sobrepor" : !st.bateria ? "bateria" : null; };
  X.avisos.push(() => {
    if (!NV || !SO.user || !ativoNativo() || !faltando()) return "";
    try { if (localStorage.getItem("cs.avisoPerm." + eu()) === faltando()) return ""; } catch (e) { }
    return `<div class="aviso cs-aviso-mail">${I.sino}<span>Liberar notificações</span><button class="btn sm primary" data-s="chn-perm-prox">Liberar</button><button class="btn sm ghost" data-s="chn-perm-nao" aria-label="Agora não">Agora não</button></div>`;
  });
  X.acoes["chn-perm-prox"] = () => { const f = faltando(); if (NV && f) NV.permissao({ tipo: f }).catch(() => { }); };
  X.acoes["chn-perm-nao"] = () => { try { localStorage.setItem("cs.avisoPerm." + eu(), faltando() || ""); } catch (e) { } A.pintar(); };
  X.acoes["chn-aviso-nao"] = () => { try { localStorage.setItem("cs.avisoCh." + eu(), "nao"); } catch (e) { } A.pintar(); };
  X.acoes["chn-ativar"] = () => {
    window.abrirSheet(`<div class="sheet-h"><h2>Ativar notificações</h2></div>
      <form class="stack" id="chn-f"><input class="in" id="chn-senha" type="password" autocomplete="current-password" placeholder="Sua senha do FlashPapo" aria-label="Senha">
      <button class="btn primary cs-grande">Ativar</button></form>`);
    setTimeout(() => { const i = $("#chn-senha"); if (i) i.focus(); }, 100);
  };
  document.addEventListener("submit", async e => {
    if (e.target.id !== "chn-f") return; e.preventDefault();
    const senha = $("#chn-senha").value; if (!senha) return toast("Digite a senha.");
    const b = e.target.querySelector("button"); b.disabled = true; b.textContent = "Ativando…";
    try {
      await NV.chamadasEntrar({ email: SO.user.email, senha }); await lerEstado();
      window.fecharSheet(); toast("Notificações ativadas.");
      const f = faltando(); if (f) setTimeout(() => NV.permissao({ tipo: f }).catch(() => { }), 600);
    } catch (er) { b.disabled = false; b.textContent = "Ativar"; toast(/password|senha|credential|INVALID/i.test(String(er && er.message)) ? "Senha incorreta." : "Não foi possível ativar agora. Verifique a internet."); }
  });
  X.acoes["chn-perm"] = el => { if (NV) NV.permissao({ tipo: el.dataset.v }).catch(() => { }); };
  X.acoes["chn-desligar"] = async () => { if (NV) { await NV.chamadasSair().catch(() => { }); await lerEstado(); A.pintar(); toast("O celular só vai tocar com o app aberto."); } };
  X.acoes["chn-auto"] = el => {
    const c = cfgAuto(); c.modo = el.dataset.v;
    if (c.modo === "escolhidos") {
      const pessoas = A.contatosOrdenados ? A.contatosOrdenados() : [];
      window.abrirSheet(`<div class="sheet-h"><h2>Ligação Urgente</h2></div>
        <div class="cs-mp-ll">${pessoas.map(u => { const p = P(u); return `<label class="cs-aceite"><input type="checkbox" class="chn-pp" value="${esc(u)}" ${(c.uids || []).includes(u) ? "checked" : ""}>${av(p, 32, u)}<span>${esc(p.nome)}</span></label>`; }).join("") || `<p class="small muted">Nenhum contato ainda.</p>`}</div>
        <button class="btn primary" data-s="chn-auto-ok">Salvar</button>`);
      return;
    }
    salvarAuto(c); A.pintar();
  };
  X.acoes["chn-auto-ok"] = () => { const c = cfgAuto(); c.modo = "escolhidos"; c.uids = [...document.querySelectorAll(".chn-pp:checked")].map(x => x.value).slice(0, 300); salvarAuto(c); window.fecharSheet(); A.pintar(); toast(c.uids.length ? `${c.uids.length} pessoa${c.uids.length === 1 ? "" : "s"} podem.` : "Ninguém marcado."); };
  X.configExtra.push(() => {
    const c = cfgAuto(), st = NE.estado, ok = ativoNativo();
    const perm = (v, nome, sub, feito) => `<button data-s="chn-perm" data-v="${v}"><span class="cs-lic ${feito ? "cs-ok" : "cs-pend"}">${feito ? I.ok : I.alerta}</span><span><b>${nome}</b>${feito ? "" : `<small>${sub}</small>`}</span></button>`;
    return `<h2 class="cs-sec" id="cs-ch-cfg">Notificações e chamadas</h2><div class="cs-menu card flat">
      ${NV ? (ok ? `<div class="cs-linha"><span class="cs-lic">${I.ok}</span><span><b>Notificações ativas</b></span></div>
          ${perm("notificacoes", "Notificações", "Toque para permitir", st.notificacoes)}
          ${perm("telaCheia", "Tela cheia", "Toque para permitir", st.telaCheia)}
          ${perm("bateria", "Bateria livre", "Toque para permitir", st.bateria)}
          ${perm("sobrepor", "Sobre outros apps", "Toque para permitir", st.sobrepor)}
          <button data-s="chn-desligar"><span class="cs-lic">${I.desligar}</span><span><b>Desativar</b></span></button>`
        : `<button data-s="chn-ativar"><span class="cs-lic">${I.sino}</span><span><b>Ativar notificações</b></span></button>`)
        : `<div class="cs-linha"><span class="cs-lic">${I.sino}</span><span><b>Notificações no app Android</b></span></div>`}
      <div class="cs-linha"><span class="cs-lic">${I.alerta}</span><span><b>Ligação Urgente</b></span></div>
      <div class="seg cs-ch-seg">${[["ninguem", "Ninguém"], ["seguindo", "Quem eu sigo"], ["escolhidos", "Escolher"]].map(([k, n]) => `<button data-s="chn-auto" data-v="${k}" aria-pressed="${c.modo === k}">${n}${k === "escolhidos" && c.modo === k ? ` (${(c.uids || []).length})` : ""}</button>`).join("")}</div>
    </div>`;
  });

  /* ---------- voltar (Android) ---------- */
  const voltarAnt = window.SENOV_voltar;
  window.SENOV_voltar = function () {
    if (EN.el) { X.acoes["ch-recusar"](); return true; }
    if (CH.el && !CH.el.classList.contains("cs-ch-mini")) { minimizar(true); return true; }
    return voltarAnt ? voltarAnt() : false;
  };
  window.addEventListener("pagehide", () => { if (CH.id) sair(); });

  const css = document.createElement("style");
  css.textContent = `
.cs-cmsg{min-width:232px;padding:10px 10px 10px 12px!important}
.cs-cmsg-l{display:flex;align-items:center;gap:11px}
.cs-cmsg-ic{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:none;color:#fff;background:linear-gradient(135deg,#22C3A6,#2563EB);box-shadow:0 4px 12px rgba(37,99,235,.28)}
.cs-cmsg-ic.vid{background:linear-gradient(135deg,#FF3D7F,#B026FF 60%,#6D28FF);box-shadow:0 4px 12px rgba(176,38,255,.3)}
.cs-cmsg-ic.urg{background:linear-gradient(135deg,#F97316,#E5484D);box-shadow:0 4px 12px rgba(229,72,77,.3)}
.cs-cmsg-ic svg{width:21px;height:21px}
.cs-cmsg-t{display:flex;flex-direction:column;min-width:0;flex:1;gap:2px}
.cs-cmsg-t b{font-size:.95rem;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-cmsg-t small{font-size:.78rem;opacity:.78;display:flex;align-items:center;gap:3px;white-space:nowrap}
.cs-cmsg-t small svg{width:13px;height:13px}
.cs-cmsg-bt{width:38px;height:38px;border-radius:50%;border:0;display:grid;place-items:center;flex:none;background:var(--primary-soft);color:var(--primary);cursor:pointer}
.cs-cmsg-bt svg{width:18px;height:18px}
.cs-m.eu .cs-cmsg-bt{background:rgba(255,255,255,.2);color:#fff}
.cs-cmsg>.cs-h{display:none}
body.cs-ch-on{overflow:hidden}
.cs-ch{position:fixed;inset:0;z-index:105;background:radial-gradient(circle at 50% 20%,#1d2a52,#070a14 70%);color:#fff;display:flex;flex-direction:column}
.cs-ch-top{text-align:center;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 6px;display:flex;flex-direction:column;gap:2px}
.cs-ch-top b{font-size:1.15rem}.cs-ch-top small{opacity:.8;font-variant-numeric:tabular-nums}
.cs-ch-grade{flex:1;min-height:0;display:grid;gap:6px;padding:6px;grid-template-columns:1fr}
.cs-ch-grade[data-n="2"]{grid-template-rows:1fr 1fr}
.cs-ch-grade[data-n="3"],.cs-ch-grade[data-n="4"]{grid-template-columns:1fr 1fr}
.cs-ch-grade[data-n="5"],.cs-ch-grade[data-n="6"]{grid-template-columns:1fr 1fr;grid-auto-rows:1fr}
.cs-ch-tile{position:relative;border-radius:18px;overflow:hidden;background:#111a30;min-height:0}
.cs-ch-tile video{width:100%;height:100%;object-fit:cover;display:block}
.cs-ch-tile.so-voz video{position:absolute;width:1px;height:1px;opacity:0}
.cs-ch-av{position:absolute;inset:0;display:none;place-items:center}
.cs-ch-tile.so-voz .cs-ch-av{display:grid}
.cs-ch-nome{position:absolute;left:10px;bottom:10px;background:rgba(0,0,0,.45);padding:3px 10px;border-radius:99px;font-weight:700;font-size:.9rem}
.cs-ch-con{position:absolute;right:10px;top:10px;font-size:.8rem;opacity:.85}
.cs-ch-con:empty{display:none}
.cs-ch-esp{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:20px}
.cs-ch-esp b{font-size:1.4rem}.cs-ch-esp span{opacity:.8}
.cs-ch-grade .cs-ch-esp{grid-column:1/-1}
.cs-ch-eu{position:absolute;right:12px;top:calc(70px + env(safe-area-inset-top,0px));width:96px;height:132px;object-fit:cover;border-radius:18px;border:2px solid rgba(255,255,255,.7);background:#000;transform:scaleX(-1);z-index:3;touch-action:none;box-shadow:0 8px 24px rgba(0,0,0,.35);cursor:grab}
.cs-ch-eu.traseira,.cs-ch-eu.dupla{transform:none}
.cs-ch-top,.cs-ch-ctl,.cs-ch-aviso,.cs-ch-conv{position:relative;z-index:4}
.cs-ch-min{position:absolute;left:10px;top:calc(8px + env(safe-area-inset-top,0px));width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;display:grid;place-items:center;cursor:pointer}.cs-ch-min svg{width:24px;height:24px}
.cs-ch.cs-ch-mini{inset:auto;right:12px;bottom:calc(84px + var(--sab,0px));width:116px;height:164px;border-radius:22px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,.45);touch-action:none;cursor:pointer;z-index:140}
.cs-ch-mini .cs-ch-ctl,.cs-ch-mini .cs-ch-aviso,.cs-ch-mini .cs-ch-conv,.cs-ch-mini .cs-ch-eu,.cs-ch-mini .cs-ch-min,.cs-ch-mini .cs-ch-top b,.cs-ch-mini .cs-ch-nome,.cs-ch-mini .cs-ch-con{display:none!important}
.cs-ch-mini .cs-ch-top{position:absolute;left:0;right:0;bottom:0;padding:6px;z-index:5;background:linear-gradient(transparent,rgba(0,0,0,.6))}
.cs-ch-mini .cs-ch-grade{padding:0;gap:1px;pointer-events:none}.cs-ch-mini .cs-ch-tile{border-radius:0}
.cs-ch-mini .cs-ch-esp{padding:4px;gap:4px}.cs-ch-mini .cs-ch-esp b,.cs-ch-mini .cs-ch-esp span{display:none}.cs-ch-mini .cs-ch-esp .cs-av{transform:scale(.6)}
.cs-ch-mini .cs-ch-av .cs-av{transform:scale(.6)}
body.cs-pip .cs-ch.cs-ch-mini{inset:0!important;width:auto;height:auto;border-radius:0}
.cs-ch-trocado .cs-ch-eu{left:0!important;top:0!important;width:100%!important;height:100%!important;border-radius:0;border:0;box-shadow:none;z-index:0;cursor:default}
.cs-ch-trocado .cs-ch-grade{position:absolute;z-index:3;padding:0;border-radius:18px;overflow:hidden;border:2px solid rgba(255,255,255,.7);box-shadow:0 8px 24px rgba(0,0,0,.35);touch-action:none;flex:none}
.cs-ch-trocado .cs-ch-grade .cs-ch-tile{border-radius:0}.cs-ch-trocado .cs-ch-nome,.cs-ch-trocado .cs-ch-con{display:none}
.cs-ch-trocado .cs-ch-top{background:linear-gradient(rgba(0,0,0,.45),transparent)}.cs-ch-trocado .cs-ch-ctl{margin-top:auto;background:linear-gradient(transparent,rgba(0,0,0,.45))}
.cs-ch-aviso{margin:0 12px 6px;background:rgba(255,255,255,.12);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;font-size:.9rem}
.cs-ch-aviso .btn{align-self:flex-start}
.cs-ch-ctl{display:flex;justify-content:center;gap:clamp(8px,3vw,16px);padding:14px 10px calc(22px + var(--sab,0px))}
.cs-ch-ctl .cs-ch-bt[hidden]{display:none}
.cs-ch-conv{display:flex;align-items:center;gap:10px;margin:0 12px 8px;padding:8px 10px;border-radius:18px;background:rgba(255,255,255,.14);font-size:.92rem}
.cs-ch-conv[hidden]{display:none}
.cs-ch-conv>span{flex:1;min-width:0;display:flex;align-items:center;gap:4px;flex-wrap:wrap}.cs-ch-conv>span svg{width:16px;height:16px}
.cs-ch-conv small{opacity:.7}
.cs-ch-bt.mini{width:40px;height:40px;animation:none}.cs-ch-bt.mini svg{width:20px;height:20px}
.cs-ch-bt{width:clamp(50px,14vw,60px);height:clamp(50px,14vw,60px);border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;display:grid;place-items:center;cursor:pointer}
.cs-ch-bt svg{width:28px;height:28px}
.cs-ch-bt.off{background:#fff;color:#111}
.cs-ch-bt.fim{background:#E5484D}
.cs-ch-bt.ok{background:#22A06B;animation:csToque 1.2s infinite}
.cs-ch-entra .cs-ch-ctl{gap:70px;padding-bottom:calc(50px + var(--sab,0px))}
.cs-ch-entra .cs-ch-bt{width:72px;height:72px}
@keyframes csToque{50%{transform:scale(1.08)}}
body.cs-pip .cs-ch-top,body.cs-pip .cs-ch-ctl,body.cs-pip .cs-ch-aviso,body.cs-pip .cs-ch-nome,body.cs-pip .cs-ch-con{display:none!important}
body.cs-pip .cs-ch-grade{padding:0;gap:2px}body.cs-pip .cs-ch-tile{border-radius:0}
body.cs-pip .cs-ch-eu{width:28%!important;height:auto!important;aspect-ratio:3/4;top:6px!important;left:auto!important;right:6px!important;border-width:1px}
/* chamada recebendo: degradê vivo, ondas em volta da foto, botões de vidro */
.cs-ch-entra{background:#0b0716;overflow:hidden}
.cs-ch-fundo{position:absolute;inset:0;overflow:hidden;z-index:0}
.cs-ch-fundo i{position:absolute;width:70vmax;height:70vmax;border-radius:50%;filter:blur(60px);opacity:.75;animation:chBolha 9s ease-in-out infinite alternate}
.cs-ch-fundo i:nth-child(1){background:#FF3D7F;left:-25vmax;top:-20vmax}
.cs-ch-fundo i:nth-child(2){background:#7C3AED;right:-30vmax;top:10vmax;animation-delay:-3s}
.cs-ch-fundo i:nth-child(3){background:#2447C6;left:-10vmax;bottom:-35vmax;animation-delay:-6s}
.cs-ch-entra.urg .cs-ch-fundo i:nth-child(1){background:#E5484D}.cs-ch-entra.urg .cs-ch-fundo i:nth-child(3){background:#F97316}
@keyframes chBolha{to{transform:translate(8vmax,6vmax) scale(1.15)}}
.cs-ch-entra .cs-ch-esp,.cs-ch-entra .cs-ch-ctl{position:relative;z-index:1}
.cs-ch-entra .cs-ch-esp b{font-size:1.9rem;font-weight:800;letter-spacing:-.01em;margin-top:18px}
.cs-ch-tipo{font-style:normal;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.14);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:6px 14px;border-radius:999px;font-weight:700;font-size:.85rem}
.cs-ch-tipo svg{width:16px;height:16px}
.cs-ch-ondas{position:relative;display:grid;place-items:center;margin-top:26px}
.cs-ch-ondas .cs-av{position:relative;z-index:1;box-shadow:0 0 0 4px rgba(255,255,255,.85),0 20px 50px rgba(0,0,0,.45)}
.cs-ch-ondas span{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(255,255,255,.55);animation:chOnda 2.4s ease-out infinite}
.cs-ch-ondas span:nth-child(2){animation-delay:.8s}.cs-ch-ondas span:nth-child(3){animation-delay:1.6s}
@keyframes chOnda{0%{transform:scale(1);opacity:.8}100%{transform:scale(2.1);opacity:0}}
.cs-ch-op{display:flex;flex-direction:column;align-items:center;gap:8px}.cs-ch-op small{font-weight:700;opacity:.9}
.cs-ch-entra .cs-ch-bt{width:76px;height:76px;box-shadow:0 12px 30px rgba(0,0,0,.35)}
.cs-ch-entra .cs-ch-bt.ok{background:linear-gradient(135deg,#22C55E,#15803D)}
.cs-ch-entra .cs-ch-bt.fim{background:linear-gradient(135deg,#F43F5E,#BE123C)}
.cs-ch-urg{font-style:normal;background:#E5484D;color:#fff;font-weight:800;letter-spacing:.08em;padding:4px 14px;border-radius:999px;font-size:.8rem}
.cs-ch-seg{margin:4px 10px 10px}
.cs-lic.cs-ok{background:#DCFCE7;color:#15803D}.cs-lic.cs-pend{background:#FEF3C7;color:#B45309}
`;
  document.head.appendChild(css);
})();
