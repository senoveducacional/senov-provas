/* FlashPapo — rede social para todos: cadastro, perfil, conversas, grupos, mural e configurações.
   Usa o Firebase (login por e-mail e banco em tempo real). Só entra em ação quando
   app/firebase-config.js tem a configuração do projeto; sem ela, o app funciona como antes. */
(function () {
  "use strict";
  const CFG = window.CHATMIL_FIREBASE;
  if (!CFG || !CFG.apiKey || !window.FB || !window.SOC_EXTRAS) { window.SOCIAL = null; return; }
  const fb = window.FB;
  const { F: FIGS, PACOTES, figurinha, ofensivo } = window.SOC_EXTRAS;
  /* CPF/RG escondidos e links perigosos bloqueados antes de enviar */
  const seguranca = window.SOC_EXTRAS.seguranca || (t => ({ texto: t, bloqueio: "", docs: 0 }));
  function seguro(t) { const r = seguranca(t); if (r.bloqueio) { toast(r.bloqueio); return null; } if (r.docs) toast("Por segurança, números de documentos foram escondidos."); return r.texto; }

  /* ================= Firebase ================= */
  const app = fb.initializeApp(CFG);
  let auth;
  try { auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] }); }
  catch (e) { auth = fb.initializeAuth(app, { persistence: fb.browserLocalPersistence }); }
  auth.languageCode = "pt-BR";
  /* cache no aparelho: conversas e perfil aparecem na hora, mesmo antes da internet responder */
  let db;
  try { db = fb.persistentLocalCache ? fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager ? fb.persistentMultipleTabManager() : undefined }) }) : fb.initializeFirestore(app, {}); }
  catch (e) { console.warn("cache", e); db = fb.initializeFirestore(app, {}); }
  if (CFG.emulador) { fb.connectAuthEmulator(auth, "http://" + CFG.emulador + ":9099", { disableWarnings: true }); fb.connectFirestoreEmulator(db, CFG.emulador, 8080); }
  const D = (...p) => fb.doc(db, ...p);
  const C = (...p) => fb.collection(db, ...p);
  const TS = fb.serverTimestamp;

  /* ================= Ícones ================= */
  const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const K = {
    back: ic('<path d="M15 18l-6-6 6-6"/>'),
    busca: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    gear: ic('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
    grupo: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
    smile: ic('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>'),
    clip: ic('<path d="m21.4 11.6-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
    video: ic('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>'),
    live: ic('<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 16.2a6 6 0 0 0 0-8.4M5 5a10 10 0 0 0 0 14M19 19a10 10 0 0 0 0-14"/>'),
    play: ic('<path d="M8 5v14l11-7z" fill="currentColor"/>'),
    foto: ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    baixar: ic('<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>'),
    estrela: ic('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    traduzir: ic('<path d="M4 5h9M8.5 3v2M6 5c.6 3 2.6 5.6 5.5 7M11 5c-.8 3.6-3.4 6.6-7 8.2"/><path d="m13 21 4-9 4 9M14.4 18h5.2"/>'),
    resp: ic('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>'),
    maisV: ic('<circle cx="12" cy="5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="19" r="1.3" fill="currentColor"/>'),
    mais: ic('<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>'),
    heart: ic('<path d="M12 20s-7-4.4-9-9.1C1.6 7.3 4 4 7.4 4c2 0 3.6 1.1 4.6 2.7C13 5.1 14.6 4 16.6 4 20 4 22.4 7.3 21 10.9 19 15.6 12 20 12 20z"/>'),
    coment: ic('<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 20.5l1.6-5A8.5 8.5 0 1 1 21 11.5z"/>'),
    camera: ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
    lock: ic('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    shield: ic('<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    mail: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    sair: ic('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>'),
    olho: ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    olhoX: ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>'),
    addUser: ic('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>'),
    copiar: ic('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
    share: ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
    flag: ic('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    ban: ic('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
    selo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 1.8 3 .1 1 2.8 2.4 1.9-.9 2.9.9 2.9-2.4 1.9-1 2.8-3 .1L12 22l-2.4-1.8-3-.1-1-2.8-2.4-1.9.9-2.9-.9-2.9 2.4-1.9 1-2.8 3-.1z" fill="currentColor"/><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lua: ic('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
    texto: ic('<path d="M4 18 9 6l5 12M5.8 14h6.4M15 18l3-7 3 7M16 16h4"/>'),
    chave: ic('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>'),
    codigo: ic('<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>'),
    dir: ic('<path d="m9 6 6 6-6 6"/>'),
    mural: ic('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h10M7 17h6"/>'),
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    chat: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    prova: ic('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>'),
    enviar: ic('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),
    mais2: ic('<path d="M12 5v14M5 12h14"/>'),
    fixa: ic('<path d="M9 4h6l-1 6 4 4H6l4-4z"/><path d="M12 14v7"/>'),
    arq: ic('<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>'),
    qr: ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
    banco: ic('<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'),
    novaProva: ic('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 12v6M9 15h6"/>'),
    musica: ic('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    loja: ic('<path d="M4 7h16l-1.5 12.5a2 2 0 0 1-2 1.5h-9a2 2 0 0 1-2-1.5z"/><path d="M8.5 7a3.5 3.5 0 0 1 7 0"/>'),
    lixo: ic('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
    repost: ic('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
    proibido: ic('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
    info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>'),
    varinha: ic('<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M12.2 6.2 11 5M3 21l9-9"/>'),
    escola: ic('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>'),
    predio: ic('<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'),
    megafone: ic('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>'),
    check: ic('<path d="M20 6 9 17l-5-5"/>'),
    pen: ic('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    sino: ic('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),
    cafe: ic('<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"/>'),
    grade: ic('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
    xflesh: ic('<rect x="5" y="2.5" width="14" height="19" rx="4"/><path d="M10.2 8.8v6.4l5.2-3.2z" fill="currentColor"/>'),
    conexoes: ic('<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"/>'),
    nota: ic('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>')
  };  /* ===== Marca FlashPapo: um "P" que é balão de conversa (Papo), com o rabinho embaixo e um brilho vazado (Flash) ===== */
  const LOGO_SIMB = cor => `<path fill-rule="evenodd" fill="COR" stroke="COR" stroke-width="4" stroke-linejoin="round" d="M21 22Q21 8 35 8H56A30 30 0 0 1 56 68H41V78L15 92L21 78ZM56 20Q59 35 74 38Q59 41 56 56Q53 41 38 38Q53 35 56 20Z"/>`.split("COR").join(cor);
  const LOGO_NOME = "M4.1 46.0V0.0H15.7V46.0ZM13.3 28.8V19.0H36.1V28.8ZM13.3 9.8V0.0H37.1V9.8Z M41.0 46.0V-1.3H52.3V46.0Z M70.7 46.6Q66.3 46.6 62.9 44.5Q59.5 42.4 57.5 38.6Q55.6 34.9 55.6 30.2Q55.6 25.4 57.5 21.6Q59.5 17.8 62.9 15.7Q66.3 13.6 70.7 13.6Q73.7 13.6 76.2 14.7Q78.7 15.8 80.3 17.7Q81.8 19.7 82.2 22.1V38.1Q81.8 40.6 80.3 42.5Q78.7 44.4 76.2 45.5Q73.7 46.6 70.7 46.6ZM73.1 36.6Q75.9 36.6 77.7 34.8Q79.4 33.0 79.4 30.1Q79.4 28.2 78.6 26.8Q77.8 25.4 76.4 24.5Q75.0 23.7 73.2 23.7Q71.4 23.7 70.0 24.5Q68.6 25.4 67.8 26.8Q67.0 28.3 67.0 30.1Q67.0 32.0 67.8 33.4Q68.5 34.9 70.0 35.7Q71.4 36.6 73.1 36.6ZM78.9 46.0V37.5L80.5 29.7L78.9 22.1V14.3H90.0V46.0Z M107.3 46.9Q104.4 46.9 101.6 46.1Q98.8 45.4 96.3 44.0Q93.9 42.7 92.2 40.9L98.4 34.6Q99.9 36.3 102.1 37.2Q104.3 38.1 106.7 38.1Q108.2 38.1 108.9 37.7Q109.7 37.3 109.7 36.6Q109.7 35.6 108.6 35.0Q107.5 34.5 105.8 34.0Q104.1 33.6 102.2 33.0Q100.3 32.4 98.6 31.3Q96.8 30.3 95.7 28.4Q94.7 26.5 94.7 23.6Q94.7 20.6 96.3 18.3Q98.0 16.0 101.0 14.6Q104.0 13.3 108.0 13.3Q112.1 13.3 115.8 14.7Q119.5 16.1 121.7 18.9L115.5 25.2Q113.9 23.4 112.1 22.7Q110.2 22.1 108.6 22.1Q107.1 22.1 106.5 22.5Q105.8 22.9 105.8 23.6Q105.8 24.5 106.9 25.0Q108.0 25.5 109.7 25.9Q111.4 26.3 113.3 27.0Q115.1 27.6 116.8 28.8Q118.5 29.9 119.6 31.8Q120.7 33.7 120.7 36.7Q120.7 41.4 117.1 44.2Q113.4 46.9 107.3 46.9Z M145.0 46.0V28.1Q145.0 25.9 143.7 24.6Q142.4 23.4 140.4 23.4Q139.0 23.4 138.0 23.9Q136.9 24.5 136.3 25.6Q135.7 26.6 135.7 28.1L131.3 26.0Q131.3 22.2 132.9 19.4Q134.5 16.7 137.3 15.1Q140.1 13.6 143.8 13.6Q147.6 13.6 150.4 15.1Q153.2 16.7 154.8 19.3Q156.3 22.0 156.3 25.5V46.0ZM124.4 46.0V-1.3H135.7V46.0Z M170.9 29.5V20.9H180.0Q181.6 20.9 183.0 20.2Q184.4 19.5 185.3 18.2Q186.1 16.8 186.1 14.8Q186.1 12.8 185.3 11.4Q184.4 10.0 183.0 9.3Q181.6 8.6 180.0 8.6H170.9V0.0H182.0Q186.4 0.0 189.9 1.8Q193.5 3.6 195.6 6.8Q197.7 10.1 197.7 14.8Q197.7 19.3 195.6 22.7Q193.5 26.0 189.9 27.8Q186.4 29.5 182.0 29.5ZM161.7 46.0V0.0H173.3V46.0Z M214.3 46.6Q209.8 46.6 206.4 44.5Q203.0 42.4 201.0 38.6Q199.1 34.9 199.1 30.2Q199.1 25.4 201.0 21.6Q203.0 17.8 206.4 15.7Q209.8 13.6 214.3 13.6Q217.2 13.6 219.7 14.7Q222.2 15.8 223.8 17.7Q225.4 19.7 225.7 22.1V38.1Q225.4 40.6 223.8 42.5Q222.2 44.4 219.7 45.5Q217.2 46.6 214.3 46.6ZM216.7 36.6Q219.4 36.6 221.2 34.8Q222.9 33.0 222.9 30.1Q222.9 28.2 222.1 26.8Q221.3 25.4 219.9 24.5Q218.5 23.7 216.7 23.7Q214.9 23.7 213.5 24.5Q212.1 25.4 211.3 26.8Q210.5 28.3 210.5 30.1Q210.5 32.0 211.3 33.4Q212.1 34.9 213.5 35.7Q214.9 36.6 216.7 36.6ZM222.4 46.0V37.5L224.1 29.7L222.4 22.1V14.3H233.5V46.0Z M257.6 46.6Q254.6 46.6 252.0 45.5Q249.4 44.4 247.7 42.5Q246.0 40.6 245.6 38.1V22.6Q246.0 20.1 247.8 18.1Q249.5 16.0 252.0 14.8Q254.6 13.6 257.6 13.6Q262.3 13.6 265.8 15.7Q269.3 17.8 271.2 21.6Q273.2 25.4 273.2 30.2Q273.2 34.9 271.2 38.6Q269.3 42.4 265.8 44.5Q262.3 46.6 257.6 46.6ZM238.8 59.4V14.3H250.1V22.3L248.2 29.9L249.8 37.6V59.4ZM255.5 36.6Q257.4 36.6 258.8 35.7Q260.2 34.9 261.0 33.4Q261.8 32.0 261.8 30.1Q261.8 28.2 261.0 26.8Q260.2 25.4 258.8 24.5Q257.4 23.7 255.6 23.7Q253.8 23.7 252.4 24.5Q251.0 25.3 250.2 26.8Q249.4 28.2 249.4 30.1Q249.4 32.0 250.2 33.4Q251.0 34.9 252.4 35.7Q253.8 36.6 255.5 36.6Z M292.1 46.7Q287.0 46.7 283.0 44.5Q279.0 42.4 276.7 38.6Q274.4 34.8 274.4 30.0Q274.4 25.3 276.7 21.6Q279.0 17.8 283.0 15.7Q287.0 13.5 292.1 13.5Q297.1 13.5 301.1 15.7Q305.1 17.8 307.5 21.6Q309.8 25.3 309.8 30.0Q309.8 34.8 307.5 38.6Q305.2 42.4 301.2 44.5Q297.2 46.7 292.1 46.7ZM292.1 36.7Q294.0 36.7 295.4 35.8Q296.8 35.0 297.5 33.5Q298.3 32.1 298.3 30.1Q298.3 28.2 297.5 26.7Q296.7 25.2 295.3 24.4Q294.0 23.6 292.1 23.6Q290.3 23.6 288.8 24.5Q287.4 25.3 286.6 26.8Q285.9 28.2 285.9 30.2Q285.9 32.1 286.6 33.5Q287.4 35.0 288.8 35.8Q290.3 36.7 292.1 36.7Z";
  const GRAD_LOGO = `<defs><linearGradient id="cmlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF3D7F"/><stop offset=".55" stop-color="#B026FF"/><stop offset="1" stop-color="#6D28FF"/></linearGradient></defs>`;
  /* simbolo(cor): só o símbolo; marca(): símbolo em degradê + nome na cor do texto */
  const logoSimbolo = (cor, cls) => `<svg class="${cls || "cs-lg-s"}" viewBox="0 0 100 100" aria-hidden="true">${cor === "grad" ? GRAD_LOGO : ""}${LOGO_SIMB(cor === "grad" ? "url(#cmlg)" : cor || "currentColor")}</svg>`;
  const logoNome = cls => `<svg class="${cls || "cs-lg"}" viewBox="0 -2 314 63" role="img" aria-label="FlashPapo"><path fill="currentColor" d="${LOGO_NOME}"/></svg>`;
  const logoMarca = cls => `<svg class="${cls || "cs-lg"}" viewBox="0 0 428 100" role="img" aria-label="FlashPapo">${GRAD_LOGO}${LOGO_SIMB("url(#cmlg)")}<path transform="translate(112,27)" fill="currentColor" d="${LOGO_NOME}"/></svg>`;


  /* Extensões (social-mais.js): telas, abas, ações e tipos de mensagem extras */
  const EXT = { views: {}, tabViews: {}, acoes: {}, tabs: [], provasSub: [], perfilCanto: [], perfilAbas: [], notificacoes: [], msg: null, chatBotoes: null, composerBotoes: null, composerFim: null,
    conversasTopo: null, depois: [], avisos: [], muralTopo: [], muralSeg: [], muralFiltro: [], muralCab: [], compositorBotoes: [], compositorPainel: [], compositorAbrir: [], postDados: [], postMeta: [], perfilExtra: null, perfilAv: null, configPriv: [], configExtra: [], aoTrocarUsuario: [], portao: null, postCorpo: [], fotosExtra: [], conversasFixos: [] };

  /* ================= Estado ================= */
  const SO = {
    tab: "xflesh", pilha: [], carregando: true, user: null, eu: null, euCarregado: false,
    tela: "boas-vindas", erro: "", ocupado: false,
    chats: [], leituras: {}, perfis: {}, buscando: {}, seguindo: new Set(), bloqueados: new Set(),
    posts: [], feed: "todos", msgs: {}, brutas: {}, coments: {}, rascunho: {}, figAberta: false, pacote: 0,
    busca: "", resultados: null, novos: null, filtroChats: "", contagens: {},
    cad: { nome: "", email: "", senha: "", usuario: "", escola: "", disciplinas: [], foto: null, ok: null, verSenha: false },
    un: {}
  };
  try { const t = localStorage.getItem("cs.tab"); if (["xflesh", "notif", "conversas", "provas", "conexoes", "perfil"].includes(t)) SO.tab = t; } catch (e) { }
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const eu = () => SO.user && SO.user.uid;
  const toast = m => window.toast ? window.toast(m) : alert(m);
  /* o Android mostra um botão cinza de "play" antes do vídeo carregar: troca por uma imagem transparente */
  try {
    const VAZIO = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    const semPoster = r => { (r.tagName === "VIDEO" ? [r] : r.querySelectorAll ? r.querySelectorAll("video:not([poster])") : []).forEach(v => { if (!v.getAttribute("poster")) v.setAttribute("poster", VAZIO); }); };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) semPoster(n); }))).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { }
  /* no app Android o conteúdo já termina acima dos botões do celular: sem espaço extra embaixo */
  try { const c = window.Capacitor; if (c && c.isNativePlatform && c.isNativePlatform() && c.getPlatform && c.getPlatform() === "android") document.documentElement.classList.add("cs-sem-sab"); } catch (e) { }
  const lerLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const lembrarTab = () => { try { localStorage.setItem("cs.tab", SO.tab); } catch (e) { } };
  const ms = t => !t ? Date.now() : t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : +new Date(t);
  const dadosDe = s => s.data({ serverTimestamps: "estimate" });
  const semAc = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const inst = u => !!(u && u.emailVerified && /\.(gov|edu)\.br$/i.test(u.email || ""));
  const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  function horaCurta(t) {
    const d = new Date(ms(t)), h = new Date(), ontem = new Date(h); ontem.setDate(h.getDate() - 1);
    if (d.toDateString() === h.toDateString()) return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === ontem.toDateString()) return "Ontem";
    if (h - d < 6 * 864e5) return DIAS[d.getDay()];
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  }
  function tempoPost(t) {
    const s = (Date.now() - ms(t)) / 1000;
    if (s < 60) return "agora"; if (s < 3600) return Math.floor(s / 60) + " min"; if (s < 86400) return Math.floor(s / 3600) + " h";
    if (s < 7 * 86400) return Math.floor(s / 86400) + " d"; return new Date(ms(t)).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  }
  function diaSep(t) {
    const d = new Date(ms(t)), h = new Date(), ontem = new Date(h); ontem.setDate(h.getDate() - 1);
    if (d.toDateString() === h.toDateString()) return "Hoje";
    if (d.toDateString() === ontem.toDateString()) return "Ontem";
    return d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  }
  const ERROS = {
    "auth/email-already-in-use": "Este e-mail já tem conta. Toque em “Já tenho conta” para entrar.",
    "auth/invalid-email": "Confira o e-mail: parece que falta alguma parte.",
    "auth/weak-password": "Use uma senha com pelo menos 8 caracteres.",
    "auth/missing-password": "Digite a sua senha.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/wrong-password": "Senha incorreta.",
    "auth/user-not-found": "Não encontramos conta com este e-mail.",
    "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos e tente de novo.",
    "auth/network-request-failed": "Sem internet. Verifique a conexão e tente de novo.",
    "auth/requires-recent-login": "Por segurança, entre de novo e repita a ação.",
    "permission-denied": "Você não tem permissão para fazer isso.",
    "unavailable": "Sem conexão com o servidor. Tente de novo em instantes."
  };
  const msgErro = e => ERROS[e && e.code] || "Não deu certo. Tente de novo.";
  const CORES = ["#2447C6", "#7C5CFF", "#E11D48", "#EA580C", "#15803D", "#0E7490", "#B45309", "#9333EA"];
  const corDe = s => { let h = 0; for (const c of String(s || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return CORES[h % CORES.length]; };
  const iniciais = n => String(n || "?").trim().split(/[\s._]+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
  function av(p, tam, uid) {
    tam = tam || 48;
    const st = `width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.38)}px`;
    if (p && p.foto) return `<span class="cs-av" style="${st}"><img src="${esc(p.foto)}" alt=""></span>`;
    return `<span class="cs-av" style="${st};background:${corDe(uid || (p && p.usuario))}">${esc(iniciais(p && p.nome))}</span>`;
  }
  function avGrupo(g, tam) {
    tam = tam || 48;
    const st = `width:${tam}px;height:${tam}px`;
    if (g && g.foto) return `<span class="cs-av" style="${st}"><img src="${esc(g.foto)}" alt=""></span>`;
    return `<span class="cs-av grp" style="${st};background:${corDe(g && g.id)}">${K.grupo}</span>`;
  }
  const seloHtml = p => p && p.inst ? `<span class="cs-selo" title="E-mail institucional confirmado">${K.selo}</span>` : "";

  /* Perfis de outras pessoas (guardados em memória enquanto o app está aberto) */
  /* Para os outros, o professor aparece pelo nome de usuário (o nome completo fica só no próprio perfil) */
  const pub = (uid, d) => ({ uid, ...d, nomeReal: d.nome, nome: d.usuario || d.nome });
  function P(uid) {
    if (!uid) return { nome: "?" };
    if (uid === eu() && SO.eu) return SO.eu;
    if (SO.perfis[uid]) return SO.perfis[uid];
    if (!SO.buscando[uid]) {
      SO.buscando[uid] = true;
      fb.getDoc(D("users", uid)).then(s => {
        SO.perfis[uid] = s.exists() ? pub(uid, s.data()) : { uid, nome: "Conta removida", usuario: "", removido: true }; pintar();
        /* foto só para quem a pessoa segue: o servidor decide se pode ver */
        if (s.exists() && s.data().fotoPriv && !s.data().foto) fb.getDoc(D("fotos", uid)).then(f => { if (f.exists() && SO.perfis[uid]) { SO.perfis[uid].foto = f.data().foto; pintar(); } }).catch(() => { });
      })
        .catch(() => { SO.buscando[uid] = false; });
    }
    return { uid, nome: "…", usuario: "", carregando: true };
  }

  /* ================= Tela protegida contra captura (só no app Android) =================
     Fica ligada enquanto houver um motivo: conversa individual, Flash para pessoas escolhidas, visualização única. */
  const SEG = { k: new Set(), on: false };
  function seguroTela(chave, ligar) {
    if (ligar) SEG.k.add(chave); else SEG.k.delete(chave);
    const q = SEG.k.size > 0; if (q === SEG.on) return; SEG.on = q;
    try { const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nativo; if (N && N.seguro) N.seguro({ ligar: q }).catch(() => { }); } catch (e) { }
  }
  window.CS_SEGURO = seguroTela;

  /* links clicáveis e prévia de vídeos do YouTube nas mensagens */
  function textoComLinks(t) {
    return String(t || "").split(/(https?:\/\/[^\s<>"']+)/g).map((p, i) => i % 2
      ? `<a class="cs-lk" href="${esc(p)}" data-s="link" data-v="${esc(p)}" rel="noopener">${esc(p.length > 64 ? p.slice(0, 61) + "…" : p)}</a>` : esc(p)).join("");
  }
  const ytId = t => { const m = String(t || "").match(/(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ""; };
  function previaYT(t) {
    const id = ytId(t); if (!id) return "";
    return `<button class="cs-yt" data-s="yt-ver" data-v="${id}" aria-label="Assistir vídeo"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy"><span class="cs-yt-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>`;
  }
  function abrirLink(u) {
    if (!/^https?:\/\//i.test(u || "")) return;
    try { const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nativo; if (N && N.link) { N.link({ url: u }).catch(() => window.open(u, "_blank", "noopener")); return; } } catch (e) { }
    try { window.open(u, "_blank", "noopener"); } catch (e) { location.href = u; }
  }
  window.CS_ABRIR_LINK = abrirLink;

  /* ================= Pintura ================= */
  let pintarPend = false;
  function pintar() {
    if (pintarPend) return; pintarPend = true;
    /* requestAnimationFrame para quando a tela está escondida; o setTimeout garante a atualização mesmo assim */
    const fazer = () => { if (!pintarPend) return; pintarPend = false; if (typeof window.render === "function") window.render(); else { pintarPend = true; setTimeout(fazer, 60); } };
    requestAnimationFrame(fazer); setTimeout(fazer, 120);
  }
  function abrirTela(t) { SO.pilha.push(t); SO.figAberta = false; try { history.pushState({ cs: SO.pilha.length }, ""); } catch (e) { } pintar(); window.scrollTo(0, 0); }
  function voltar() { if (SO.pilha.length) { try { history.back(); } catch (e) { SO.pilha.pop(); pintar(); } } }
  window.addEventListener("popstate", ev => {
    const n = (ev.state && ev.state.cs) || 0;
    if (SO.pilha.length > n) { SO.pilha.length = n; SO.figAberta = false; pintar(); }
  });
  const topo = () => SO.pilha[SO.pilha.length - 1];

  /* ================= Sessão e dados em tempo real ================= */
  const ouvintes = [];
  function pararTudo() { while (ouvintes.length) { try { ouvintes.pop()(); } catch (e) { } } Object.values(SO.un).forEach(f => { try { f(); } catch (e) { } }); SO.un = {}; }
  let ultimoAviso = Date.now();
  fb.onAuthStateChanged(auth, async u => {
    pararTudo();
    const trocou = (SO.user && SO.user.uid) !== (u && u.uid);
    SO.user = u; SO.pres = SO.pres || {}; SO.eu = null; SO.euCarregado = false; SO.fotoPropria = undefined; SO.chats = []; SO.posts = []; SO.pilha = [];
    if (trocou) {
      SO.perfis = {}; SO.buscando = {}; SO.msgs = {}; SO.brutas = {}; SO.coments = {}; SO.rascunho = {}; SO.contagens = {}; SO.novos = null; SO.leituras = {};
      if (u) { SO.tab = "xflesh"; lembrarTab(); }
      try { if (typeof CHAT !== "undefined") { CHAT.msgs = []; CHAT.d = {}; CHAT.perg = null; CHAT.espera = null; } } catch (e) { }
    }
    SO.carregando = false;
    EXT.aoTrocarUsuario.forEach(f => { try { f(u); } catch (e) { console.warn(e); } });
    if (!u) { SO.tela = SO.tela === "entrar" ? "entrar" : "boas-vindas"; pintar(); return; }
    pintar();
    ouvintes.push(fb.onSnapshot(D("users", u.uid), s => {
      const tinha = !!SO.eu;
      SO.eu = s.exists() ? { uid: u.uid, ...s.data() } : null; SO.euCarregado = true;
      if (SO.eu && !tinha) iniciarPresenca();
      syncNSeg();
      if (SO.eu && SO.eu.fotoPriv) {
        if (SO.fotoPropria !== undefined) SO.eu.foto = SO.fotoPropria;
        else { SO.fotoPropria = null; fb.getDoc(D("fotos", u.uid)).then(f => { SO.fotoPropria = f.exists() ? f.data().foto : null; if (SO.eu) SO.eu.foto = SO.fotoPropria; pintar(); }).catch(() => { }); }
      }
      if (SO.eu && typeof S !== "undefined" && S.perfil) {
        /* o nome do professor no cabeçalho das provas acompanha o perfil (a menos que tenha sido digitado outro) */
        if (!S.perfil.professor || S.perfil.professor === SO.nomeAuto) { S.perfil.professor = SO.eu.nome; SO.nomeAuto = SO.eu.nome; }
        if (!S.perfil.escola && SO.eu.escola) S.perfil.escola = SO.eu.escola;
      }
      if (SO.eu && inst(SO.user) && !SO.eu.inst) fb.updateDoc(D("users", u.uid), { inst: true }).catch(() => { });
      pintar(); verConvite();
    }, e => { console.warn(e); SO.euCarregado = true; pintar(); }));
    ouvintes.push(fb.onSnapshot(fb.query(C("chats"), fb.where("membros", "array-contains", u.uid)), snap => {
      const antes = new Map(SO.chats.map(c => [c.id, ms(c.atualizadoEm)]));
      SO.chats = snap.docs.map(d => ({ id: d.id, ...dadosDe(d) })).sort((a, b) => ms(b.atualizadoEm) - ms(a.atualizadoEm));
      SO.chats.forEach(c => {
        const t = topo(); const aberto = t && t.v === "chat" && t.id === c.id;
        if (c.ultima && c.ultima.autor !== u.uid && ms(c.atualizadoEm) > Math.max(antes.get(c.id) || 0, ultimoAviso) && !aberto && antes.size) {
          const nome = c.tipo === "grupo" ? c.nome : P(c.ultima.autor).nome;
          toast("Nova mensagem de " + nome); try { navigator.vibrate && navigator.vibrate(40); } catch (e) { }
        }
      });
      ultimoAviso = Date.now();
      pintar();
    }, e => console.warn(e)));
    ouvintes.push(fb.onSnapshot(C("users", u.uid, "leituras"), snap => { SO.leituras = {}; snap.docs.forEach(d => SO.leituras[d.id] = ms(dadosDe(d).em)); pintar(); }));
    ouvintes.push(fb.onSnapshot(C("users", u.uid, "seguindo"), snap => {
      SO.seguindo = new Set(snap.docs.map(d => d.id));
      SO.segOculto = new Set(snap.docs.filter(d => d.data().oculto).map(d => d.id));
      /* número público de "seguindo" (sem os seguidos em segredo) */
      if (!(snap.metadata && snap.metadata.hasPendingWrites)) { SO.segPronto = true; syncNSeg(); }
      pintar();
    }));
    ouvintes.push(fb.onSnapshot(C("users", u.uid, "bloqueados"), snap => { SO.bloqueados = new Set(snap.docs.map(d => d.id)); pintar(); }));
    {
      /* mural: públicas + "só para algumas pessoas" (as que me incluem e as minhas) */
      const PB = { pub: [], pa: [], meu: [] };
      SO.postsExtra = {};
      const juntar = () => { const m = new Map(); [...PB.pub, ...PB.pa, ...PB.meu, ...Object.values(SO.postsExtra).flat()].forEach(p => m.set(p.col + ":" + p.id, p)); SO.posts = [...m.values()].sort((a, b) => ms(b.em) - ms(a.em)); pintar(); };
      const ouvir = (q, k, col) => ouvintes.push(fb.onSnapshot(q, snap => { PB[k] = snap.docs.map(d => ({ id: d.id, col, ...dadosDe(d) })); juntar(); }, e => console.warn(e)));
      SO.juntarPosts = juntar;
      ouvir(fb.query(C("posts"), fb.orderBy("em", "desc"), fb.limit(120)), "pub", "posts");
      ouvir(fb.query(C("postsPriv"), fb.where("para", "array-contains", u.uid), fb.limit(60)), "pa", "postsPriv");
      ouvir(fb.query(C("postsPriv"), fb.where("autor", "==", u.uid), fb.limit(60)), "meu", "postsPriv");
    }
  });
  function syncNSeg() {
    if (!SO.eu || !SO.segPronto || !SO.segOculto) return;
    const n = SO.seguindo.size - SO.segOculto.size;
    if (SO.eu.nSeguindo !== n) fb.updateDoc(D("users", eu()), { nSeguindo: n }).catch(() => { });
  }
  function naoLidas(c) { return c.ultima && c.ultima.autor !== eu() && ms(c.atualizadoEm) > (SO.leituras[c.id] || 0); }
  const ultLeitura = {};
  function marcarLida(id) {
    if (!eu()) return;
    const c = SO.chats.find(x => x.id === id), alvo = c ? ms(c.atualizadoEm) : Date.now();
    if ((SO.leituras[id] || 0) >= alvo || (ultLeitura[id] || 0) >= alvo) return;
    ultLeitura[id] = alvo;
    fb.setDoc(D("users", eu(), "leituras", id), { em: TS() }).catch(() => { });
    if (c && SO.eu && SO.eu.privLeitura !== false) fb.updateDoc(D("chats", id), { ["lidos." + eu()]: TS() }).catch(() => { });
  }
  /* ✓ enviada · ✓✓ azul = vista (em grupo, quando todos viram) */
  const TIQUE1 = '<svg class="cs-tq" viewBox="0 0 16 11" aria-label="Enviada"><path d="M1.5 6l3.5 3.5L14.5 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TIQUE2 = '<svg class="cs-tq lido" viewBox="0 0 20 11" aria-label="Vista"><path d="M1.5 6l3.5 3.5L14.5 1M8.5 8.6l1 .9L19 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const RELOGIO = '<svg class="cs-tq" viewBox="0 0 12 12" aria-label="Enviando"><circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 3.4V6l1.8 1.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  function tique(c, m) {
    if (m.autor !== eu()) return "";
    if (!m.em) return RELOGIO;
    if (!SO.eu || SO.eu.privLeitura === false) return TIQUE1;
    const outros = (c.membros || []).filter(u => u !== eu()), lidos = c.lidos || {}, t = ms(m.em);
    return outros.length && outros.every(u => lidos[u] && ms(lidos[u]) >= t) ? TIQUE2 : TIQUE1;
  }
  /* ---- online e visto por último (presenca/{uid}: atualiza a cada minuto com o app aberto) ---- */
  let presT = null;
  function marcarPresenca(on) {
    if (!eu() || !SO.eu || SO.eu.privOnline === false) return;
    fb.setDoc(D("presenca", eu()), { em: TS(), on: !!on }).catch(() => { });
  }
  function iniciarPresenca() {
    clearInterval(presT); marcarPresenca(document.visibilityState === "visible");
    presT = setInterval(() => { if (document.visibilityState === "visible") marcarPresenca(true); }, 60000);
  }
  document.addEventListener("visibilitychange", () => marcarPresenca(document.visibilityState === "visible"));
  window.addEventListener("pagehide", () => marcarPresenca(false));
  function ouvirPresenca(uid) {
    if (!uid || SO.un["p:" + uid]) return;
    SO.un["p:" + uid] = fb.onSnapshot(D("presenca", uid), s => { SO.pres[uid] = s.exists() ? dadosDe(s) : null; const t = topo(); if (t && t.v === "chat") pintarCabecalho(); }, () => { });
  }
  function textoPresenca(uid) {
    if (SO.eu && SO.eu.privOnline === false) return "";
    const pr = SO.pres[uid]; if (!pr || !pr.em) return "";
    const t = ms(pr.em), agora = Date.now();
    if (pr.on && agora - t < 150000) return "online";
    const d = new Date(t), hoje = new Date(), ontem = new Date(Date.now() - 864e5);
    const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === hoje.toDateString()) return "visto por último hoje às " + h;
    if (d.toDateString() === ontem.toDateString()) return "visto por último ontem às " + h;
    return "visto por último em " + d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " às " + h;
  }
  function pintarCabecalho() {
    const t = topo(), el = $("#cs-chat-sub"); if (!t || t.v !== "chat" || !el) return;
    const c = SO.chats.find(x => x.id === t.id); if (!c || c.tipo === "grupo") return;
    const ti = tituloChat(c), pr = textoPresenca(ti.outro);
    el.textContent = pr || ti.sub; el.classList.toggle("on", pr === "online");
  }
  setInterval(pintarCabecalho, 30000);
  function ouvirMsgs(id) {
    if (SO.un["m:" + id]) return;
    SO.un["m:" + id] = fb.onSnapshot(fb.query(C("chats", id, "msgs"), fb.orderBy("em"), fb.limitToLast(200)), snap => {
      const l = snap.docs.map(d => ({ id: d.id, ...dadosDe(d) }));
      SO.brutas[id] = l;
      const repintar = () => { if (SO.brutas[id] !== l) return; SO.msgs[id] = window.CS_E2E ? CS_E2E.abrirLista(l) : l; const t = topo(); if (t && t.v === "chat" && t.id === id) pintarMsgs(); };
      SO.msgs[id] = window.CS_E2E ? CS_E2E.abrirLista(l, repintar) : l;
      const t = topo(); if (t && t.v === "chat" && t.id === id) { marcarLida(id); pintarMsgs(); }
    }, e => { console.warn(e); SO.msgs[id] = SO.msgs[id] || []; pintarMsgs(); });
  }
  /* depois de digitar o PIN (ou criar chaves), reabre as mensagens já carregadas */
  function reabrirMsgs() {
    Object.keys(SO.brutas).forEach(id => {
      const l = SO.brutas[id], f = () => { if (SO.brutas[id] !== l) return; SO.msgs[id] = CS_E2E.abrirLista(l); const t = topo(); if (t && t.v === "chat" && t.id === id) pintarMsgs(); };
      SO.msgs[id] = CS_E2E.abrirLista(l, f);
    });
    pintar();
  }
  const colP = id => ((SO.posts.find(x => x.id === id) || {}).col) || "posts";
  function ouvirComents(id) {
    if (SO.un["c:" + id]) return;
    SO.un["c:" + id] = fb.onSnapshot(fb.query(C(colP(id), id, "comentarios"), fb.orderBy("em")), snap => {
      SO.coments[id] = snap.docs.map(d => ({ id: d.id, ...dadosDe(d) })); pintar();
    });
  }

  /* ================= Convite por link (?g=CODIGO) ================= */
  let conviteUrl = null;
  try { const g = new URLSearchParams(location.search).get("g"); if (g) conviteUrl = g.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); } catch (e) { }
  function verConvite() { if (conviteUrl && SO.eu) { const c = conviteUrl; conviteUrl = null; sheetEntrarCodigo(c); } }

  /* ================= Cadastro e entrada ================= */
  const USU_RE = /^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9]$/;
  const RESERVADOS = ["admin", "administrador", "senov", "chatmil", "flashpapo", "chatsenov", "suporte", "oficial", "moderacao", "moderador", "sistema", "ajuda"];
  function limparUsuario(t) { return semAc(t).replace(/^@/, "").replace(/\s+/g, ".").replace(/[^a-z0-9._]/g, "").slice(0, 20); }
  function problemaUsuario(u) {
    if (u.length < 3) return "Use pelo menos 3 caracteres.";
    if (!USU_RE.test(u) || /\.\.|__|\._|_\./.test(u)) return "Use letras, números, ponto ou _. Não comece nem termine com ponto.";
    if (RESERVADOS.includes(u) || ofensivo(u.replace(/[._]/g, " "))) return "Este nome de usuário não é permitido.";
    return "";
  }
  function sugestoes(nome) {
    const w = semAc(nome).replace(/[^a-z\s]/g, "").split(/\s+/).filter(p => p.length > 1 && !["de", "da", "do", "dos", "das", "e"].includes(p));
    if (!w.length) return [];
    const a = w[0], b = w[w.length - 1], n = String(Math.floor(Math.random() * 90) + 10);
    return [...new Set([w.length > 1 ? `${a}.${b}` : a, `prof.${a}`, w.length > 1 ? `${a}_${b}` : `${a}_prof`, `${a}${n}`])].filter(s => !problemaUsuario(s)).slice(0, 4);
  }
  let checarT = null;
  function checarUsuario() {
    const u = SO.cad.usuario; SO.cad.ok = null;
    const p = problemaUsuario(u); if (p) { SO.cad.ok = { livre: false, msg: p }; atualizarChecagem(); return; }
    SO.cad.ok = { carregando: true }; atualizarChecagem();
    clearTimeout(checarT);
    checarT = setTimeout(() => fb.getDoc(D("usernames", u)).then(s => {
      if (SO.cad.usuario !== u) return;
      const meu = s.exists() && s.data().uid === eu();
      SO.cad.ok = !s.exists() || meu ? { livre: true, msg: meu ? "Este é o seu @usuário" : "Disponível" } : { livre: false, msg: "Já está em uso. Tente outro." };
      atualizarChecagem();
    }).catch(() => { SO.cad.ok = null; atualizarChecagem(); }), 350);
  }
  function atualizarChecagem() {
    const el = $("#cs-usu-ok"); if (!el) return;
    const o = SO.cad.ok;
    el.className = "cs-ok " + (!o ? "" : o.carregando ? "" : o.livre ? "sim" : "nao");
    el.textContent = !o ? "" : o.carregando ? "Verificando…" : (o.livre ? "✓ " : "✗ ") + o.msg;
  }
  async function processarFoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const lado = Math.min(img.naturalWidth, img.naturalHeight), T = 320;
      const cv = document.createElement("canvas"); cv.width = cv.height = T;
      const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high";
      cx.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, T, T);
      let q = 0.84, out = cv.toDataURL("image/jpeg", q);
      while (out.length > 90000 && q > 0.4) { q -= 0.1; out = cv.toDataURL("image/jpeg", q); }
      return out;
    } finally { URL.revokeObjectURL(url); }
  }
  async function criarConta() {
    const c = SO.cad;
    c.nome = ($("#cs-nome") || {}).value?.trim() ?? c.nome; c.email = ($("#cs-email") || {}).value?.trim() ?? c.email; c.senha = ($("#cs-senha") || {}).value ?? c.senha;
    const aceite = $("#cs-aceite") && $("#cs-aceite").checked;
    if (c.nome.length < 3) return erro("Digite o seu nome.");
    if (ofensivo(c.nome)) return erro("O nome tem palavras não permitidas.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return erro("Confira o e-mail.");
    if (c.senha.length < 8) return erro("A senha precisa ter pelo menos 8 caracteres.");
    if (!aceite) return erro("Para continuar, aceite os termos.");
    ocupar("Criando…");
    try {
      const r = await fb.createUserWithEmailAndPassword(auth, c.email, c.senha);
      if (window.CS_CHAMADAS_LOGIN) window.CS_CHAMADAS_LOGIN(c.email, c.senha);
      c.senha = "";
      fb.updateProfile(r.user, { displayName: c.nome }).catch(() => { });
      fb.sendEmailVerification(r.user).catch(() => { });
      if (!c.usuario) { c.usuario = sugestoes(c.nome)[0] || ""; }
    } catch (e) { return erro(msgErro(e)); }
    if (c.usuario) setTimeout(checarUsuario, 50);
  }
  function erro(m) {
    SO.erro = m; SO.ocupado = false;
    const el = $("#cs-erro");
    if (el) { el.innerHTML = erroIn(); botao(false); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } else pintar();
    return false;
  }
  async function entrar() {
    const email = $("#cs-email").value.trim(), senha = $("#cs-senha").value;
    if (!email || !senha) return erro("Digite o e-mail e a senha.");
    ocupar("Entrando…");
    try { await fb.signInWithEmailAndPassword(auth, email, senha); SO.erro = ""; if (window.CS_CHAMADAS_LOGIN) window.CS_CHAMADAS_LOGIN(email, senha); }
    catch (e) { erro(msgErro(e)); }
  }
  async function esqueci() {
    const email = ($("#cs-email") || {}).value?.trim();
    if (!email) return erro("Digite o seu e-mail acima e toque de novo em “Esqueci minha senha”.");
    try { await fb.sendPasswordResetEmail(auth, email); SO.erro = ""; toast("Enviamos um link para criar nova senha. Veja o seu e-mail."); }
    catch (e) { erro(msgErro(e)); }
  }
  function idadeDe(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return null;
    const h = new Date(), a = +m[1], me = +m[2], d = +m[3]; if (a < 1900 || a > h.getFullYear()) return null;
    return h.getFullYear() - a - ((h.getMonth() + 1 < me || (h.getMonth() + 1 === me && h.getDate() < d)) ? 1 : 0);
  }
  async function salvarPerfil(novo) {
    /* novo = {nome, usuario, escola, disciplinas, bio, foto}; cria ou atualiza, trocando o @usuário se mudou */
    const uid = eu(), antigo = SO.eu, u = novo.usuario;
    const p = problemaUsuario(u); if (p) throw { msg: p };
    for (const campo of ["nome", "bio", "escola"]) if (novo[campo] && ofensivo(novo[campo])) throw { msg: "Há palavras não permitidas no perfil." };
    const dados = {
      nome: novo.nome.trim().slice(0, 60), usuario: u, nomeBusca: semAc(novo.nome).trim(), escola: (novo.escola || "").trim().slice(0, 100),
      disciplinas: (novo.disciplinas || []).slice(0, 8), bio: (novo.bio || "").trim().slice(0, 300), foto: novo.foto || null,
      privMsg: (antigo && antigo.privMsg) || "todos", inst: inst(SO.user), atualizadoEm: TS()
    };
    if (!antigo) dados.criadoEm = TS();
    if (novo.nasc) {
      const id = idadeDe(novo.nasc);
      if (id != null) {
        dados.aniver = novo.nasc.slice(5); dados.menor = id < 18; dados.idadeOk = true; if (!antigo && id < 18) dados.privMsg = "seguindo";
        /* ECA Digital: até 15 anos a conta fica vinculada a um responsável (supervisão), até completar 16 */
        if (id < 16) { const [a, m, d] = novo.nasc.split("-").map(Number); dados.sup = true; dados.vira16 = fb.Timestamp.fromDate(new Date(a + 16, m - 1, d)); }
      }
    }
    if (dados.inst) await SO.user.getIdToken(true).catch(() => { });
    const b = fb.writeBatch(db);
    const pf = (antigo && antigo.privFoto) || "todos";
    if (pf !== "todos") { b.set(D("fotos", uid), { foto: dados.foto, priv: pf }); dados.fotoPriv = !!dados.foto; SO.fotoPropria = dados.foto; dados.foto = null; }
    if (!antigo || antigo.usuario !== u) {
      b.set(D("usernames", u), { uid });
      if (antigo && antigo.usuario) b.delete(D("usernames", antigo.usuario));
    }
    b.set(D("users", uid), dados, { merge: true });
    try { await b.commit(); }
    catch (e) { if (e.code === "permission-denied") throw { msg: "Este @usuário acabou de ser usado por outra pessoa. Escolha outro." }; throw { msg: msgErro(e) }; }
  }
  async function concluirPerfil() {
    const c = SO.cad;
    c.nome = $("#cs-nome").value.trim(); c.usuario = limparUsuario($("#cs-usu").value); c.nasc = ($("#cs-nasc") || {}).value || c.nasc || "";
    if (c.nome.length < 3) return erro("Digite o seu nome.");
    const id = idadeDe(c.nasc);
    if (id == null) return erro("Informe a data de nascimento.");
    if (id < 13) return erro("O FlashPapo é para maiores de 13 anos.");
    ocupar("Salvando…");
    try {
      await salvarPerfil(c);
      /* aceite dos termos (marcado no cadastro) fica registrado com a versão */
      if (window.CS_LEGAL) await CS_LEGAL.registrarAceite("cadastro").catch(() => { });
      SO.tab = "xflesh"; lembrarTab(); toast("Bem-vindo(a) ao FlashPapo!"); pintar();
    }
    catch (e) { erro(e.msg || msgErro(e)); }
  }

  /* ---------- telas de entrada ---------- */
  function campoSenha(id, rotulo, auto) {
    return `<label class="f" for="${id}">${rotulo}<span class="cs-senha"><input class="in" id="${id}" type="${SO.cad.verSenha ? "text" : "password"}" autocomplete="${auto}" minlength="8">
      <button type="button" class="cs-olho" data-s="ver-senha" aria-label="${SO.cad.verSenha ? "Esconder senha" : "Mostrar senha"}">${SO.cad.verSenha ? K.olhoX : K.olho}</button></span></label>`;
  }
  const erroIn = () => SO.erro ? `<div class="notice bad" role="alert">${K.info}<span>${esc(SO.erro)}</span></div>` : "";
  const erroHtml = () => `<div id="cs-erro">${erroIn()}</div>`;
  /* Mostra o estado do botão principal sem redesenhar o formulário (não apaga o que foi digitado) */
  function botao(on, txt) {
    const b = document.querySelector("#main form .cs-grande:not([type=button])"); if (!b) return;
    if (on) { if (!b.dataset.t) b.dataset.t = b.textContent; b.disabled = true; b.textContent = txt || "Aguarde…"; }
    else if (b.dataset.t) { b.disabled = false; b.textContent = b.dataset.t; delete b.dataset.t; }
  }
  function ocupar(txt) { SO.erro = ""; const el = $("#cs-erro"); if (el) el.innerHTML = ""; botao(true, txt); }
  function vBoasVindas() {
    return `<section class="cs-auth cs-bv">
      <div class="cs-logo cs-logo-bv">${logoSimbolo("#fff")}</div>
      <h1 class="cs-bv-marca">${logoNome("cs-lg cs-lg-bv")}</h1>
      <p class="cs-lema">Vídeos, amigos e conversas.</p>
      <div class="cs-auth-bt">
        <button class="btn primary cs-grande" data-s="ir" data-v="criar">Criar minha conta</button>
        <button class="btn cs-grande" data-s="ir" data-v="entrar">Já tenho conta</button>
      </div>
    </section>`;
  }
  function vCriar() {
    const c = SO.cad;
    return `<section class="cs-auth">
      <button class="cs-voltar-t" data-s="ir" data-v="boas-vindas" aria-label="Voltar">${K.back}</button>
      <div class="cs-passos"><i class="on"></i><i></i></div>
      <h1>Criar conta</h1><p class="muted">Passo 1 de 2 · Seus dados de acesso</p>
      <form class="stack" id="cs-f-criar" novalidate>
        <label class="f" for="cs-nome">Seu nome<input class="in" id="cs-nome" autocomplete="name" value="${esc(c.nome)}" placeholder="Ex.: Maria da Silva"></label>
        <label class="f" for="cs-email">E-mail<input class="in" id="cs-email" type="email" inputmode="email" autocomplete="email" value="${esc(c.email)}" placeholder="seuemail@exemplo.com"></label>
        ${campoSenha("cs-senha", "Crie uma senha (mínimo 8 caracteres)", "new-password")}
        <label class="cs-aceite" for="cs-aceite"><input type="checkbox" id="cs-aceite"><span>Aceito os <button type="button" class="cs-link" data-s="termos">termos de uso e a política de privacidade</button>.</span></label>
        ${erroHtml()}
        <button class="btn primary cs-grande">Continuar</button>
      </form>
      <p class="small muted cs-centro">Já tem conta? <button class="cs-link" data-s="ir" data-v="entrar">Entrar</button></p>
    </section>`;
  }
  function vEntrar() {
    return `<section class="cs-auth">
      <button class="cs-voltar-t" data-s="ir" data-v="boas-vindas" aria-label="Voltar">${K.back}</button>
      <div class="cs-logo sm">${logoSimbolo("#fff")}</div>
      <h1>Entrar</h1><p class="muted">Use o e-mail e a senha da sua conta.</p>
      <form class="stack" id="cs-f-entrar" novalidate>
        <label class="f" for="cs-email">E-mail<input class="in" id="cs-email" type="email" inputmode="email" autocomplete="email" value="${esc(SO.cad.email)}"></label>
        ${campoSenha("cs-senha", "Senha", "current-password")}
        ${erroHtml()}
        <button class="btn primary cs-grande">Entrar</button>
        <button type="button" class="btn ghost" data-s="esqueci">Esqueci minha senha</button>
      </form>
      <p class="small muted cs-centro">Ainda não tem conta? <button class="cs-link" data-s="ir" data-v="criar">Criar conta</button></p>
    </section>`;
  }
  const INTERESSES = ["🎵 Música", "⚽ Esportes", "📚 Leitura", "🎮 Jogos", "✈️ Viagens", "🎬 Filmes", "🎨 Arte", "💻 Tecnologia", "🍳 Culinária", "🌿 Natureza", "🙏 Fé", "👗 Moda", "📸 Fotografia", "💼 Negócios", "🎓 Educação", "🐾 Pets"];
  function chipsDisciplinas(sel, alvo) {
    const base = INTERESSES.concat(ehProf() && typeof DISCIPLINAS !== "undefined" ? DISCIPLINAS : []);
    const lista = base.concat(sel.filter(d => !base.includes(d)));
    return `<div class="chips">${lista.map(d => `<button type="button" class="chip" data-s="disc" data-alvo="${alvo}" data-v="${esc(d)}" aria-pressed="${sel.includes(d)}">${esc(d)}</button>`).join("")}</div>`;
  }
  function campoFoto(foto, nome) {
    return `<div class="cs-foto-campo">
      <label class="cs-foto-bt" for="cs-foto-in" aria-label="Escolher foto">${foto ? `<img src="${esc(foto)}" alt="Sua foto">` : `<span class="cs-foto-vazia" style="background:${corDe(nome)}">${esc(iniciais(nome))}</span>`}<span class="cs-foto-cam">${K.camera}</span></label>
      <input type="file" id="cs-foto-in" accept="image/*" hidden>
      <div class="stack" style="gap:6px"><b>Foto do perfil</b><span class="small muted">Ajuda os amigos a reconhecer você.</span>
      ${foto ? `<button type="button" class="btn ghost sm" data-s="foto-tirar" style="align-self:flex-start">Remover foto</button>` : ""}</div>
    </div>`;
  }
  function vPerfilInicial() {
    const c = SO.cad; if (!c.nome && SO.user) c.nome = SO.user.displayName || "";
    const sug = sugestoes(c.nome);
    return `<section class="cs-auth">
      <div class="cs-passos"><i class="on"></i><i class="on"></i></div>
      <h1>Seu perfil</h1><p class="muted">Passo 2 de 2</p>
      <form class="stack" id="cs-f-perfil" novalidate>
        ${campoFoto(c.foto, c.nome)}
        <label class="f" for="cs-nome">Nome<input class="in" id="cs-nome" value="${esc(c.nome)}"></label>
        <label class="f" for="cs-nasc">Data de nascimento<input class="in" id="cs-nasc" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(c.nasc || "")}"></label>
        <label class="f" for="cs-usu">Nome de usuário<span class="cs-arroba"><span>@</span><input class="in" id="cs-usu" autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(c.usuario)}" placeholder="seu.nome"></span></label>
        <span id="cs-usu-ok" class="cs-ok" aria-live="polite"></span>
        ${sug.length ? `<div class="chips cs-sug">${sug.map(s => `<button type="button" class="chip" data-s="sug" data-v="${s}">@${s}</button>`).join("")}</div>` : ""}
        ${erroHtml()}
        <button class="btn primary cs-grande">Concluir</button>
        <button type="button" class="btn ghost" data-s="sair">Sair</button>
      </form>
    </section>`;
  }

  /* ================= Conversas ================= */
  function tituloChat(c) {
    if (c.tipo === "grupo") return { nome: c.nome, sub: `${(c.membros || []).length} ${c.membros && c.membros.length === 1 ? "membro" : "membros"}`, av: t => avGrupo(c, t), p: null };
    const outro = (c.membros || []).find(m => m !== eu()) || eu(); const p = P(outro);
    return { nome: p.nome, sub: p.escola || "", av: t => av(p, t, outro), p, outro, selo: seloHtml(p) };
  }
  function prevUltima(c) {
    let u = c.ultima; if (!u) return c.tipo === "grupo" ? "Grupo criado" : "Diga olá 👋";
    if (u.e2e && window.CS_E2E) u = { ...u, ...CS_E2E.previa(c) };
    const quem = u.autor === eu() ? "Você: " : c.tipo === "grupo" ? (P(u.autor).nome || "").split(" ")[0] + ": " : "";
    return quem + (u.fig ? "Figurinha" : u.texto || "");
  }
  function vConversas() {
    const f = semAc(SO.filtroChats);
    const cv = cvPref();
    const visivel = c => (c.tipo === "grupo" || c.ultima || (topo() && topo().id === c.id)) && (!cv.del[c.id] || ms(c.atualizadoEm) > cv.del[c.id] || (topo() && topo().id === c.id));
    const todas = SO.chats.filter(c => visivel(c) && (!f || semAc(tituloChat(c).nome).includes(f)));
    const arquivadas = todas.filter(c => cv.arq.includes(c.id));
    if (SO.verArq && !arquivadas.length && !f) SO.verArq = false;
    const verArq = !!SO.verArq && !f;
    const lista = f ? todas : verArq ? arquivadas : todas.filter(c => !cv.arq.includes(c.id));
    const assist = !verArq && ehProf() && (!f || "assistente de provas".includes(f));
    return `<div class="cs-cab"><div class="cs-marca"><h1 class="cs-tit">FlashPapo</h1></div><div class="row" style="gap:6px">
        <button class="cs-ico-bt" data-s="novo" aria-label="Contatos e grupos">${K.maisV}</button></div></div>
      ${avisoEmail()}${EXT.avisos.map(f => { try { return f() || ""; } catch (e) { return ""; } }).join("")}
      <label class="cs-busca">${K.busca}<input id="cs-filtro" placeholder="Buscar conversa ou pessoa" value="${esc(SO.filtroChats)}" aria-label="Buscar conversa ou pessoa"></label>
      ${!f && EXT.conversasTopo ? EXT.conversasTopo() : ""}
      ${verArq ? `<div class="cs-arq-h"><button class="cs-ico-bt" data-s="cv-sair-arq" aria-label="Voltar">${K.back}</button><b>Arquivadas</b></div>`
        : !f && arquivadas.length ? `<button class="cs-item cs-arq-l" data-s="cv-ver-arq"><span class="cs-av cs-arq-ic" style="width:52px;height:52px">${K.arq}</span><span class="cs-item-t"><b>Arquivadas</b><span>${arquivadas.length} conversa${arquivadas.length > 1 ? "s" : ""}</span></span><span class="cs-item-m">${arquivadas.some(naoLidas) ? '<i class="cs-dot" aria-label="Não lidas"></i>' : ""}</span></button>` : ""}
      <div class="cs-lista" role="list">
        ${(() => {
          /* tudo na mesma lista, pela última atividade: conversas, Assistente de provas e Anotações (nada fixo no topo) */
          const itens = lista.map(c => { const t = tituloChat(c), nl = naoLidas(c);
            const fx = cv.fix.indexOf(c.id);
            return { em: ms(c.atualizadoEm), fx, html: `<button class="cs-item ${nl ? "nl" : ""} ${fx >= 0 ? "fix" : ""}" data-s="abrir-chat" data-id="${esc(c.id)}" role="listitem">${t.av(52)}
            <span class="cs-item-t"><b>${esc(t.nome)}${t.selo || ""}</b><span>${esc(prevUltima(c))}</span></span>
            <span class="cs-item-m"><small>${horaCurta(c.atualizadoEm)}</small>${fx >= 0 ? `<i class="cs-fixa" aria-label="Em destaque">${K.fixa}</i>` : ""}${nl ? '<i class="cs-dot" aria-label="Não lida"></i>' : ""}</span></button>` }; });
          if (assist) { const emA = +lerLS("cs.assist.em." + eu(), 0) || 0;
            itens.push({ em: emA || 1, html: `<button class="cs-item" data-s="assistente" role="listitem"><span class="cs-av bot" style="width:52px;height:52px">${K.varinha}</span>
              <span class="cs-item-t"><b>Assistente de provas</b><span>Monte uma prova em poucos toques</span></span>${emA ? `<span class="cs-item-m"><small>${horaCurta(emA)}</small></span>` : ""}</button>` }); }
          EXT.conversasFixos.forEach(fn => { try { const r = fn(f); if (!r) return; itens.push(typeof r === "string" ? { em: 1, html: r } : { em: r.em || 1, html: r.html || "" }); } catch (e) { } });
          /* Destaque primeiro (na ordem em que foram destacadas), depois pela última atividade */
          const pf = x => (x.fx != null && x.fx >= 0 ? x.fx : 1e9);
          return itens.sort((x, y) => pf(x) - pf(y) || y.em - x.em).map(x => x.html).join("");
        })()}
      </div>
      ${f ? `<h2 class="cs-sec">Pessoas</h2><div id="cs-res">${htmlResultados("ver-perfil")}</div>` : ""}
      ${!lista.length && !f && !verArq ? `<div class="empty"><b>Nenhuma conversa</b><button class="btn primary" data-s="buscar-pessoas">Contatos</button></div>` : ""}
      <button class="cs-fab" data-s="novo" aria-label="Nova conversa ou grupo">${K.mais2}</button>`;
  }
  function sheetNovo() {
    window.abrirSheet(`<div class="sheet-h"><h2>Contatos e grupos</h2></div>
      <div class="cs-menu">
        <button data-s="buscar-pessoas">${K.user}<span><b>Contatos</b></span></button>
        <button data-s="novo-grupo">${K.grupo}<span><b>Novo grupo</b></span></button>
        <button data-s="entrar-codigo">${K.codigo}<span><b>Entrar com código</b></span></button>
      </div>`);
  }
  async function abrirDireto(uid) {
    const id = await garantirDireto(uid); if (!id) return;
    window.fecharSheet(); abrirChat(id);
  }
  /* garante que a conversa com a pessoa existe; devolve o id (ou null) */
  async function garantirDireto(uid) {
    if (!uid || uid === eu()) return null;
    if (SO.bloqueados.has(uid)) { toast("Você bloqueou esta pessoa. Desbloqueie em Configurações."); return null; }
    const id = [eu(), uid].sort().join("_");
    if (!SO.chats.some(c => c.id === id)) {
      /* conversa que ainda não existe: a leitura é negada ou volta vazia; então cria */
      const s = await fb.getDoc(D("chats", id)).catch(() => null);
      if (!s || !s.exists()) {
        try {
          const m = [eu(), uid].sort();
          await fb.setDoc(D("chats", id), { tipo: "direto", membros: m, criadoPor: eu(), criadoEm: TS(), atualizadoEm: TS(), ultima: null });
        } catch (e2) { toast(e2 && e2.code === "unavailable" ? msgErro(e2) : "Não é possível mandar mensagem para esta pessoa agora. Ela pode aceitar mensagens só de quem ela segue."); return null; }
      }
      /* espera a conversa chegar na lista (até 4 s) */
      for (let k = 0; k < 40 && !SO.chats.some(c => c.id === id); k++) await new Promise(r => setTimeout(r, 100));
    }
    return id;
  }
  function abrirChat(id) { try { const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nativo; if (N && N.limparAviso) N.limparAviso({ id }).catch(() => { }); } catch (e) { } contarConversa(id); ouvirMsgs(id); { const c = SO.chats.find(x => x.id === id); if (c && c.tipo !== "grupo") ouvirPresenca((c.membros || []).find(m => m !== eu())); } marcarLida(id); abrirTela({ v: "chat", id }); setTimeout(() => window.scrollTo(0, document.documentElement.scrollHeight), 60); }

  function vChat(id) {
    const c = SO.chats.find(x => x.id === id);
    if (!c) return `<div class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Conversa</b></div><div class="empty"><b>Conversa indisponível</b><span>Você não participa mais desta conversa.</span></div>`;
    const t = tituloChat(c), g = c.tipo === "grupo", admin = g && (c.admins || []).includes(eu());
    const bloq = !g && SO.bloqueados.has(t.outro);
    const podeEscrever = !bloq && (!g || !c.soAdmins || admin);
    if (!g) ouvirPresenca(t.outro);
    return `<header class="cs-chat-h">
        <button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button>
        <button class="cs-chat-quem" data-s="${g ? "info-grupo" : "ver-perfil"}" data-id="${esc(g ? c.id : t.outro)}">${t.av(36)}<span><b>${esc(t.nome)}${t.selo || ""}</b><small id="cs-chat-sub" class="${!g && textoPresenca(t.outro) === "online" ? "on" : ""}">${esc((!g && textoPresenca(t.outro)) || t.sub)}</small></span></button>
        ${EXT.chatBotoes ? EXT.chatBotoes(c) : ""}<button class="cs-ico-bt" data-s="${g ? "info-grupo" : "menu-pessoa"}" data-id="${esc(g ? c.id : t.outro)}" aria-label="Opções">${K.mais}</button>
      </header>
      ${window.CS_E2E ? (() => { const fa = CS_E2E.faltam(); const sem = fa && fa.chat === c.id ? fa.uids.filter(u => u !== eu()) : [];
        return sem.length ? `<button class="cs-e2e-chat" data-s="e2e-info">🔓 ${esc(sem.map(u => P(u).nome).join(", "))} ainda não ativou a criptografia (precisa atualizar o app)</button>`
          : CS_E2E.pronto() ? `<button class="cs-e2e-chat" data-s="${g ? "e2e-info" : "e2e-codigo"}" data-id="${esc(g ? "" : t.outro)}">${K.lock} Mensagens criptografadas</button>` : ""; })() : ""}
      ${(() => { const fm = fixadaDe(c.id), m = fm && (SO.msgs[c.id] || []).find(x => x.id === fm); return m && !m.apagada ? `<button class="cs-fixm" data-s="resp-ir" data-v="${esc(m.id)}">${K.fixa}<span>${esc(prevMsg(m).slice(0, 120))}</span></button>` : ""; })()}
      ${window.CS_FUNDO ? CS_FUNDO.html(c.id) : ""}<div class="cs-msgs" id="cs-msgs">${htmlMsgs(c)}</div>
      ${podeEscrever ? `${SO.figAberta ? (EXT.painelEmoji ? EXT.painelEmoji() : painelFig("fig-msg")) : ""}
      ${SO.resp && SO.resp[id] ? barraResp(SO.resp[id]) : ""}
      <form class="cs-compor ${EXT.composerFim && !(SO.rascunho[id] || "").trim() ? "vazio" : ""}" id="cs-f-msg" data-id="${esc(id)}">
        <button type="button" class="cs-ico-bt ${SO.figAberta ? "on" : ""}" data-s="fig-toggle" aria-label="Emojis" aria-pressed="${SO.figAberta}">${K.smile}</button>${EXT.composerBotoes ? EXT.composerBotoes(c) : ""}
        <textarea id="cs-txt" class="in" rows="1" maxlength="2000" placeholder="Mensagem" aria-label="Mensagem" enterkeyhint="send">${esc(SO.rascunho[id] || "")}</textarea>
        ${EXT.composerFim ? EXT.composerFim(c) : ""}<button class="btn primary cs-env" aria-label="Enviar">${K.enviar}</button>
      </form>` : `<div class="cs-compor cs-aviso-comp">${bloq ? `Bloqueado. <button class="cs-link" data-s="desbloquear" data-id="${esc(t.outro)}">Desbloquear</button>` : "Só administradores enviam mensagens neste grupo."}</div>`}`;
  }
  function htmlMsgs(c) {
    const ocultas = ocultasDe();
    const exc = excluidaEm(c.id);
    const lista = (SO.msgs[c.id] || []).filter(m => !SO.bloqueados.has(m.autor) && !ocultas.has(c.id + "/" + m.id) && (!exc || !m.em || ms(m.em) > exc));
    if (!SO.msgs[c.id]) return `<div class="cs-carr"><div class="spin"></div></div>`;
    if (!lista.length) return `<div class="cs-vazio-chat">${figurinha(c.tipo === "grupo" ? "parabens" : "bomdia", 110)}<p>${c.tipo === "grupo" ? "Grupo criado. Dê as boas-vindas!" : "Mande a primeira mensagem ou uma figurinha."}</p></div>`;
    let h = "", dia = "", ant = null;
    lista.forEach(m => {
      const d = diaSep(m.em); if (d !== dia) { h += `${dia ? "</div>" : ""}<div class="cs-dia-g"><div class="cs-dia"><span>${esc(d)}</span></div>`; dia = d; ant = null; }
      const ini = h.length;
      try {
      const meu = m.autor === eu(), seq = ant && ant.autor === m.autor && ms(m.em) - ms(ant.em) < 5 * 60e3;
      const nome = c.tipo === "grupo" && !meu && !seq ? `<b class="cs-autor" style="color:${corDe(m.autor)}">${esc(P(m.autor).nome)}</b>` : "";
      const hr = (m.em ? new Date(ms(m.em)).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "") + tique(c, m);
      if (m.apagada) { h += `<div class="cs-m ${meu ? "eu" : ""} ${seq ? "seq" : ""}" data-s="msg" data-id="${esc(m.id)}" role="button" tabindex="0"><div class="cs-b cs-tb cs-apagada">${nome}<span class="cs-tx">${K.proibido}${m.por && m.por !== m.autor ? "Mensagem apagada pelo administrador" : meu ? "Você apagou este FlashPapo" : "Mensagem apagada"}</span><span class="cs-h">${hr.replace(/<svg[\s\S]*$/, "")}</span></div></div>`; ant = m; return; }
      if (m.cifrada) { h += `<div class="cs-m ${meu ? "eu" : ""} ${seq ? "seq" : ""}" data-id="${esc(m.id)}"><div class="cs-b cs-tb cs-trancada">${nome}<span class="cs-tx">${m.cifrada === "pin" ? "🔒 Digite seu PIN para abrir" : m.cifrada === "abrindo" ? "🔒 Abrindo…" : "🔒 Mensagem protegida que este celular não consegue abrir"}</span><span class="cs-h">${hr}</span></div></div>`; ant = m; return; }
      if (EXT.msg && (m.arquivo || m.chamada || m.audio || m.unica)) { h += EXT.msg(m, { meu, seq, nome, hr, chat: c }); ant = m; return; }
      if (EXT.msgExtra && (m.local || m.figImg)) { h += EXT.msgExtra(m, { meu, seq, nome, hr, chat: c }); ant = m; return; }
      if (m.fig) h += `<div class="cs-m ${meu ? "eu" : ""} ${seq ? "seq" : ""}" data-s="msg" data-id="${esc(m.id)}" role="button" tabindex="0">${nome}<div class="cs-fig" data-s="fig-ver" data-v="${esc(m.id)}">${figurinha(m.fig, 128)}<span class="cs-h">${hr}</span></div></div>`;
      else if (EXT.emojiGrande && EXT.emojiGrande(m.texto)) h += `<div class="cs-m ${meu ? "eu" : ""} ${seq ? "seq" : ""}" data-s="msg" data-id="${esc(m.id)}" role="button" tabindex="0"><div class="cs-b cs-tb cs-emo-msg">${nome}<span class="cs-tx">${[...new Intl.Segmenter("pt", { granularity: "grapheme" }).segment(m.texto.trim())].map(x => x.segment.trim() ? EXT.emojiAnimado(x.segment) : "").join("")}</span><span class="cs-h">${hr}</span></div></div>`;
      else h += `<div class="cs-m ${meu ? "eu" : ""} ${seq ? "seq" : ""}" data-s="msg" data-id="${esc(m.id)}" role="button" tabindex="0"><div class="cs-b cs-tb ${m.link ? "cs-com-lk" : ""}">${nome}${m.link && window.CS_LINK ? CS_LINK.card(m.link) : ""}${(() => { const t = m.link && window.CS_LINK && CS_LINK.card(m.link) ? CS_LINK.semUrl(m.texto, m.link) : m.texto; return t ? `<span class="cs-tx">${textoComLinks(t)}</span>` : `<span class="cs-tx"></span>`; })()}${previaYT(m.texto)}<span class="cs-h">${hr}</span></div></div>`;
      ant = m;
      } finally { if (m.resp && !m.apagada) h = h.slice(0, ini) + comResposta(h.slice(ini), m.resp);
        if (!m.apagada && h.length > ini) {
          let pd = h.slice(ini);
          if (marcadas().has(c.id + "/" + m.id)) pd = pd.replace('class="cs-m ', 'class="cs-m cs-marcada ');
          const tr = SO.trad && SO.trad[m.id];
          if (tr) { const k = pd.lastIndexOf('<span class="cs-h">'); if (k > 0) pd = pd.slice(0, k) + `<span class="cs-trad">${tr.t ? `<small>${K.traduzir}${esc(tr.nome)}</small>${esc(tr.t)}` : `<small>${K.traduzir}Traduzindo…</small>`}<button type="button" data-s="trad-x" data-v="${esc(m.id)}" aria-label="Tirar tradução">${K.x}</button></span>` + pd.slice(k); }
          h = h.slice(0, ini) + pd;
        } }
    });
    return h + (dia ? "</div>" : "");
  }
  /* ===== Responder: puxar a mensagem para o lado ===== */
  function prevMsg(m) {
    if (!m) return ""; if (m.apagada) return "Mensagem apagada";
    if (m.texto) return m.texto; if (m.fig || m.figImg) return "Figurinha"; if (m.local) return m.local.sos ? "🆘 SOS" : "📍 Localização";
    if (m.audio) return "🎤 Áudio"; if (m.unica) return "Visualização única"; if (m.chamada) return "Chamada";
    if (m.arquivo) { const t = m.arquivo.tipo || ""; return /^image\//.test(t) ? "📷 Foto" : /^video\//.test(t) ? "🎬 Vídeo" : /^audio\//.test(t) ? "🎤 Áudio" : "📄 " + (m.arquivo.nome || "Arquivo"); }
    return "Mensagem";
  }
  function barraResp(r) {
    return `<div class="cs-resp-bar" id="cs-resp-bar"><div class="cs-resp-q"><b>${esc(r.autor === eu() ? "Você" : P(r.autor).nome || "")}</b><span>${esc(r.t || "")}</span></div><button type="button" class="cs-ico-bt" data-s="resp-x" aria-label="Cancelar resposta">${K.x}</button></div>`;
  }
  function comResposta(html, r) {
    const q = `<button type="button" class="cs-resp-q cs-resp-in" data-s="resp-ir" data-v="${esc(r.id || "")}"><b>${esc(r.autor === eu() ? "Você" : P(r.autor).nome || "")}</b><span>${esc(r.t || "")}</span></button>`;
    const i = html.indexOf('class="cs-b'); if (i >= 0) { const j = html.indexOf(">", i); return html.slice(0, j + 1) + q + html.slice(j + 1); }
    const k = html.indexOf('<div class="cs-fig'); if (k >= 0) return html.slice(0, k) + `<div class="cs-resp-solta">${q}</div>` + html.slice(k);
    return html;
  }
  function responder(chatId, msgId) {
    const m = (SO.msgs[chatId] || []).find(x => x.id === msgId); if (!m || m.apagada || m.cifrada) return;
    SO.resp = SO.resp || {}; SO.resp[chatId] = { id: m.id, autor: m.autor, t: prevMsg(m).slice(0, 90) };
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) { }
    pintar(); setTimeout(() => { const t = $("#cs-txt"); if (t) t.focus(); }, 80);
  }
  { let m0 = null, x0 = 0, y0 = 0, dx = 0, ativo = false;
    document.addEventListener("touchstart", e => {
      const b = e.target.closest && e.target.closest("#cs-msgs .cs-m[data-id]");
      if (!b || e.touches.length !== 1 || e.target.closest("input,textarea,video,[data-s=au-seek],.cs-aud-onda")) { m0 = null; return; }
      m0 = b; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; ativo = false;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!m0) return; const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
      if (!ativo) { if (Math.abs(ddy) > 12 && Math.abs(ddy) > Math.abs(ddx)) { m0 = null; return; } if (Math.abs(ddx) > 14) ativo = true; }
      if (ativo) { dx = Math.max(-80, Math.min(80, ddx)); m0.style.transform = `translateX(${dx}px)`; m0.classList.add("cs-arrasta"); m0.classList.toggle("cs-arrasta-ok", Math.abs(dx) > 55); }
    }, { passive: true });
    const fim = () => { if (!m0) return; const b = m0; m0 = null; b.style.transform = ""; b.classList.remove("cs-arrasta", "cs-arrasta-ok"); const t = topo(); if (ativo && Math.abs(dx) > 55 && t && t.v === "chat") responder(t.id, b.dataset.id); };
    document.addEventListener("touchend", fim, { passive: true }); document.addEventListener("touchcancel", fim, { passive: true });
  }
  /* ao tocar no campo de escrever, o painel de emojis desce (o teclado aparece e dá para ver o texto) */
  document.addEventListener("focusin", e => {
    if (!e.target || e.target.id !== "cs-txt" || !SO.figAberta) return;
    SO.figAberta = false; document.body.classList.remove("cs-com-emo");
    const p = document.querySelector(".cs-emop, .cs-figp"); if (p) p.remove();
    const b = document.querySelector("[data-s=fig-toggle]"); if (b) { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); }
  });
  function pintarMsgs() {
    const t = topo(); const el = $("#cs-msgs"); if (!t || t.v !== "chat" || !el) return;
    const c = SO.chats.find(x => x.id === t.id); if (!c) return pintar();
    const perto = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
    const l = SO.msgs[c.id] || [], ul = l[l.length - 1], minha = ul && ul.autor === eu() && (!ul.em || Date.now() - ms(ul.em) < 8000);
    el.innerHTML = htmlMsgs(c);
    if (perto || minha) window.scrollTo(0, document.documentElement.scrollHeight);
    chuvaDeEmojis(c.id, l);
  }
  /* emoções nas conversas: quando um manda um emoji e o outro responde com o mesmo, sobem vários na tela */
  const SO_chuva = new Set();
  const soEmojis = t => { const x = String(t || "").trim(); if (!x || x.length > 24) return null; try { const g = [...new Intl.Segmenter("pt", { granularity: "grapheme" }).segment(x)].map(y => y.segment).filter(y => y.trim()); return g.length && g.every(y => /\p{Extended_Pictographic}/u.test(y)) ? g : null; } catch (e) { return null; } };
  function chuvaDeEmojis(chatId, l) {
    const ul = l[l.length - 1]; if (!ul || ul.apagada || SO_chuva.has(ul.id)) return;
    if (ul.em && Date.now() - ms(ul.em) > 15000) { SO_chuva.add(ul.id); return; }
    const a = soEmojis(ul.texto); if (!a) return;
    const ant = [...l].reverse().find(x => x.id !== ul.id && !x.apagada && x.autor !== ul.autor);
    const b = ant && soEmojis(ant.texto); SO_chuva.add(ul.id);
    const comum = b ? a.find(e => b.includes(e)) : null;
    chuva(comum || a[0], comum ? 26 : 8);
  }
  function chuva(e, n) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement("i"); d.className = "cs-chuva"; d.textContent = e;
      d.style.left = (4 + Math.random() * 88) + "vw"; d.style.fontSize = (22 + Math.random() * 26) + "px";
      d.style.animationDelay = (Math.random() * (n > 10 ? 1.4 : 0.5)) + "s"; d.style.setProperty("--x", (Math.random() * 60 - 30) + "px");
      document.body.appendChild(d); setTimeout(() => d.remove(), 4200);
    }
    try { navigator.vibrate && navigator.vibrate(n > 10 ? [25, 60, 25] : 15); } catch (x) { }
  }
  /* Todas as figurinhas numa só grade; as usadas por último aparecem primeiro */
  const figRecentes = () => { try { return (JSON.parse(localStorage.getItem("cs.figrec") || "[]")).filter(id => FIGS[id]); } catch (e) { return []; } };
  function usarFig(id) { try { localStorage.setItem("cs.figrec", JSON.stringify([id, ...figRecentes().filter(x => x !== id)].slice(0, 8))); } catch (e) { } }
  function painelFig(acao) {
    const rec = figRecentes(), todas = [...rec, ...PACOTES[0].ids.filter(id => !rec.includes(id))];
    return `<div class="cs-figp" role="dialog" aria-label="Figurinhas">
      <div class="cs-figgrid">${todas.map(id => `<button type="button" data-s="${acao}" data-v="${id}" aria-label="${esc(FIGS[id].nome)}">${figurinha(id, 72)}</button>`).join("")}</div></div>`;
  }
  /* frequência de conversa (neste aparelho): quem mais conversa comigo aparece primeiro */
  function freq() { try { return JSON.parse(localStorage.getItem("cs.freq." + eu()) || "{}") || {}; } catch (e) { return {}; } }
  function contarConversa(id) { try { const f = freq(); f[id] = (f[id] || 0) + 1; localStorage.setItem("cs.freq." + eu(), JSON.stringify(f)); } catch (e) { } }
  function contatosOrdenados() {
    const fr = freq(), vistos = new Set(), out = [];
    SO.chats.filter(c => c.tipo !== "grupo").map(c => ({ c, uid: (c.membros || []).find(m => m !== eu()) }))
      .filter(x => x.uid && !SO.bloqueados.has(x.uid))
      .sort((a, b) => ((fr[b.c.id] || 0) - (fr[a.c.id] || 0)) || (ms(b.c.atualizadoEm) - ms(a.c.atualizadoEm)))
      .forEach(x => { if (!vistos.has(x.uid)) { vistos.add(x.uid); out.push(x.uid); } });
    [...(SO.seguindo || [])].forEach(u => { if (!vistos.has(u) && !SO.bloqueados.has(u) && u !== eu()) { vistos.add(u); out.push(u); } });
    return out;
  }
  async function enviarMsg(id, conteudo) {
    const c = SO.chats.find(x => x.id === id); if (!c) return;
    contarConversa(id);
    if (conteudo.texto != null) {
      const t = conteudo.texto.trim(); if (!t) return;
      if (ofensivo(t)) { toast("Mensagem não enviada: tem palavras ofensivas ou preconceituosas."); return false; }
      const ts = seguro(t); if (ts == null) return false;
      conteudo = { texto: ts.slice(0, 2000), ...(conteudo.link && conteudo.link.u ? { link: conteudo.link } : {}) };
    }
    const prev = conteudo.prev || ""; delete conteudo.prev;
    const rsp = SO.resp && SO.resp[id];
    if (rsp && !conteudo.chamada && !conteudo.resp) { conteudo.resp = rsp; delete SO.resp[id]; const bar = document.getElementById("cs-resp-bar"); if (bar) bar.remove(); }
    const flagUlt = conteudo.chamada ? { ch: 1 } : conteudo.local && conteudo.local.sos ? { sos: 1 } : {};
    const ult = { texto: conteudo.texto ? conteudo.texto.slice(0, 120) : prev.slice(0, 120), fig: conteudo.fig || null };
    /* criptografia de ponta a ponta: tranca a mensagem para cada participante */
    let sel = null;
    if (window.CS_E2E) { CS_E2E.anexarChaves(conteudo); try { sel = await CS_E2E.selar(c, conteudo, ult); } catch (e) { console.warn("e2e", e); sel = null; } }
    const b = fb.writeBatch(db);
    if (sel) {
      b.set(fb.doc(C("chats", id, "msgs")), { autor: eu(), em: TS(), ...sel.msg });
      b.update(D("chats", id), { ultima: { autor: eu(), ...sel.ultima, ...flagUlt }, atualizadoEm: TS() });
    } else {
      b.set(fb.doc(C("chats", id, "msgs")), { autor: eu(), em: TS(), ...conteudo });
      b.update(D("chats", id), { ultima: { autor: eu(), ...ult, ...flagUlt }, atualizadoEm: TS() });
    }
    try { await b.commit(); return true; } catch (e) { toast(msgErro(e)); return false; }
  }
  /* "apagar para mim": some só neste aparelho */
  function ocultasDe() { const k = "cs.ocultas." + eu(); if (!SO.ocultas || SO.ocultas.k !== k) { let a = []; try { a = JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { } SO.ocultas = { k, s: new Set(a) }; } return SO.ocultas.s; }
  /* ===== Conversas: Destaque (fixa no topo), Arquivar e Excluir (só para mim).
     Guardado em users/{uid}/privado/conversas (só a própria pessoa lê) + cópia no aparelho. ===== */
  function cvPref() {
    const uid = eu();
    if (!SO.cv || SO.cv.uid !== uid) {
      let d = {}; try { d = JSON.parse(localStorage.getItem("cs.cv." + uid) || "{}"); } catch (e) { }
      SO.cv = { uid, fix: d.fix || [], arq: d.arq || [], del: d.del || {} };
      if (uid) setTimeout(async () => { try { const x = await fb.getDoc(D("users", uid, "privado", "conversas")); if (x.exists() && SO.cv && SO.cv.uid === uid) { const v = x.data(); SO.cv.fix = v.fix || []; SO.cv.arq = v.arq || []; SO.cv.del = v.del || {}; cvLocal(); pintar(); } } catch (e) { } }, 0);
    }
    return SO.cv;
  }
  function cvLocal() { try { const c = SO.cv; localStorage.setItem("cs.cv." + c.uid, JSON.stringify({ fix: c.fix, arq: c.arq, del: c.del })); } catch (e) { } }
  async function cvSalvar() { cvLocal(); const c = SO.cv; try { await fb.setDoc(D("users", c.uid, "privado", "conversas"), { fix: c.fix.slice(0, 50), arq: c.arq.slice(0, 500), del: c.del }); } catch (e) { console.warn(e); } }
  const excluidaEm = id => +(cvPref().del[id] || 0);
  function sheetConversa(id) {
    const c = SO.chats.find(x => x.id === id); if (!c) return;
    const cv = cvPref(), t = tituloChat(c), fx = cv.fix.includes(id), aq = cv.arq.includes(id);
    window.abrirSheet(`<div class="sheet-h"><h2>${esc(t.nome)}</h2></div><div class="cs-menu">
      <button data-s="cv-fixar" data-id="${esc(id)}">${K.fixa}<span><b>${fx ? "Tirar do Destaque" : "Destaque"}</b></span></button>
      <button data-s="cv-arquivar" data-id="${esc(id)}">${K.arq}<span><b>${aq ? "Desarquivar" : "Arquivar"}</b></span></button>
      <button class="perigo" data-s="cv-excluir" data-id="${esc(id)}">${K.lixo}<span><b>Excluir conversa</b></span></button></div>`);
  }
  function ocultar(chatId, msgId) { const s = ocultasDe(); s.add(chatId + "/" + msgId); try { localStorage.setItem(SO.ocultas.k, JSON.stringify([...s].slice(-3000))); } catch (e) { } }
  function sheetMsg(chatId, msgId) {
    const m = (SO.msgs[chatId] || []).find(x => x.id === msgId); if (!m) return;
    const meu = m.autor === eu(), c = SO.chats.find(x => x.id === chatId);
    const adminGrupo = c && c.tipo === "grupo" && (c.admins || []).includes(eu());
    const paraTodos = !m.apagada && !m.cifrada && (meu || adminGrupo);
    window.abrirSheet(`<div class="sheet-h"><h2>Mensagem</h2></div><div class="cs-menu">
      ${!m.apagada && !m.cifrada ? `<button data-s="msg-resp" data-chat="${esc(chatId)}" data-id="${esc(msgId)}">${K.resp}<span><b>Responder</b></span></button>` : ""}
      ${m.figImg && !m.apagada && window.CS_FIG && !CS_FIG.lista().some(f => f.src === m.figImg) ? `<button data-s="fig-salvar" data-v="${esc(msgId)}">${K.baixar}<span><b>Salvar figurinha</b></span></button>` : ""}
      ${m.texto && !m.apagada ? `<button data-s="copiar" data-v="${esc(m.texto)}">${K.copiar}<span><b>Copiar texto</b></span></button>` : ""}
      ${paraTodos ? `<button data-s="apagar-msg" data-chat="${esc(chatId)}" data-id="${esc(msgId)}" class="perigo">${K.lixo}<span><b>Apagar para todos</b>${!meu ? "<small>Como administrador do grupo</small>" : ""}</span></button>` : ""}
      <button data-s="apagar-mim" data-chat="${esc(chatId)}" data-id="${esc(msgId)}">${K.lixo}<span><b>Apagar para mim</b></span></button>
      ${meu || m.apagada ? "" : `<button data-s="denunciar" data-tipo="mensagem" data-uid="${esc(m.autor)}" data-chat="${esc(chatId)}" data-id="${esc(msgId)}">${K.flag}<span><b>Denunciar</b></span></button>
           <button data-s="ver-perfil" data-id="${esc(m.autor)}">${K.user}<span><b>Ver perfil de ${esc(P(m.autor).nome)}</b></span></button>`}
    </div>`);
  }

  /* ---------- Grupos ---------- */
  const novoCodigo = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  const GRUPO_CAT = [["edu", "🎓", "Educação", ["Turma", "Sala dos professores", "Grupo de estudos", "Pais e escola"]],
    ["rel", "❤️", "Relacionamento", ["Nós dois", "Casais", "Encontros"]],
    ["trab", "💼", "Trabalho", ["Equipe", "Projeto", "Plantão", "Avisos"]],
    ["emp", "🏢", "Empresarial", ["Clientes", "Vendas", "Diretoria", "Fornecedores"]],
    ["fam", "🏠", "Família", ["Família", "Primos", "Pais e filhos", "Casa"]],
    ["ami", "🎉", "Amigos", ["Amigos", "Rolê", "Viagem", "Turma antiga"]],
    ["esp", "⚽", "Esportes", ["Futebol", "Corrida", "Academia", "Pelada"]],
    ["fe", "🙏", "Fé", ["Oração", "Célula", "Coral", "Louvor"]],
    ["com", "🏘️", "Comunidade", ["Bairro", "Condomínio", "Voluntários", "Vizinhos"]],
    ["laz", "🎮", "Lazer", ["Jogos", "Leitura", "Música", "Filmes"]]];
  const catGrupo = k => GRUPO_CAT.find(c => c[0] === k);
  function vNovoGrupo() {
    const g = SO.ng || (SO.ng = { nome: "", descricao: "", foto: null, membros: [], cat: "" });
    const cg = catGrupo(g.cat);
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Novo grupo</b></header>
      <form class="stack cs-pag" id="cs-f-grupo" novalidate>
        <div class="cs-foto-campo"><label class="cs-foto-bt" for="cs-foto-in">${g.foto ? `<img src="${esc(g.foto)}" alt="">` : `<span class="cs-foto-vazia" style="background:var(--primary)">${K.grupo}</span>`}<span class="cs-foto-cam">${K.camera}</span></label>
          <input type="file" id="cs-foto-in" accept="image/*" hidden><div class="stack" style="gap:4px"><b>Foto do grupo</b><span class="small muted">Opcional</span></div></div>
        <label class="f" for="cs-g-nome">Nome do grupo<input class="in" id="cs-g-nome" maxlength="60" value="${esc(g.nome)}" placeholder="${cg ? "Ex.: " + esc(cg[3][0]) : "Nome do grupo"}"></label>
        <div class="cs-gcat" role="group" aria-label="Tipo de grupo">${GRUPO_CAT.map(([k, e, n]) => `<button type="button" data-s="g-cat" data-v="${k}" aria-pressed="${g.cat === k}"><i>${e}</i><span>${n}</span></button>`).join("")}</div>
        ${cg ? `<div class="chips">${cg[3].map(n => `<button type="button" class="chip" data-s="g-sug" data-v="${esc(n)}">${esc(n)}</button>`).join("")}</div>` : ""}
        <label class="f" for="cs-g-desc"><span>Descrição <small class="muted">(opcional)</small></span><textarea class="in" id="cs-g-desc" maxlength="300" rows="2" placeholder="Para que serve o grupo">${esc(g.descricao)}</textarea></label>
        <div class="f"><span>Participantes</span>
          <div class="chips">${g.membros.map(u => `<button type="button" class="chip cs-chip-p" data-s="g-tirar" data-v="${esc(u)}" aria-label="Tirar ${esc(P(u).nome)}">${av(P(u), 22, u)} ${esc(P(u).nome.split(" ")[0])} ✕</button>`).join("")}</div>
          <label class="cs-busca">${K.busca}<input id="cs-g-busca" placeholder="Adicionar pelo nome ou @usuário" autocomplete="off" value="${esc(SO.busca)}"></label>
          <div id="cs-res">${htmlResultados("g-add")}</div>
          <span class="small muted">Você também pode convidar depois, pelo código do grupo.</span></div>
        ${erroHtml()}
        <button class="btn primary cs-grande">Criar grupo</button>
      </form>`;
  }
  async function criarGrupo() {
    const g = SO.ng; g.nome = $("#cs-g-nome").value.trim(); g.descricao = $("#cs-g-desc").value.trim();
    if (g.nome.length < 3) return erro("Dê um nome ao grupo.");
    if (ofensivo(g.nome + " " + g.descricao)) return erro("O nome ou a descrição têm palavras não permitidas.");
    ocupar("Criando…");
    const ref = fb.doc(C("chats")), codigo = novoCodigo();
    const b = fb.writeBatch(db);
    b.set(ref, { tipo: "grupo", nome: g.nome, descricao: g.descricao, foto: g.foto || null, membros: [eu(), ...g.membros.filter(u => u !== eu())], admins: [eu()],
      criadoPor: eu(), criadoEm: TS(), atualizadoEm: TS(), codigo, soAdmins: false, ultima: null, ...(g.cat ? { cat: g.cat } : {}) });
    b.set(D("convites", codigo), { chatId: ref.id, nome: g.nome });
    try { await b.commit(); SO.ng = null; SO.busca = ""; SO.resultados = null; SO.ocupado = false; SO.pilha.pop(); try { history.replaceState({ cs: SO.pilha.length }, ""); } catch (e) { } abrirChat(ref.id); toast("Grupo criado!"); }
    catch (e) { erro(msgErro(e)); }
  }
  function vInfoGrupo(id) {
    const c = SO.chats.find(x => x.id === id);
    if (!c) return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Grupo</b></header><div class="empty"><b>Você não participa deste grupo.</b></div>`;
    const admin = (c.admins || []).includes(eu());
    const mem = (c.membros || []).slice().sort((a, b) => ((c.admins || []).includes(b) - (c.admins || []).includes(a)) || P(a).nome.localeCompare(P(b).nome, "pt-BR"));
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Dados do grupo</b></header>
      <div class="cs-pag stack">
        <div class="cs-ghead">${avGrupo(c, 96)}<h1>${esc(c.nome)}</h1><span class="muted">${catGrupo(c.cat) ? catGrupo(c.cat)[1] + " " + catGrupo(c.cat)[2] : "Grupo"} · ${mem.length} ${mem.length === 1 ? "membro" : "membros"}</span>${c.descricao ? `<p class="cs-just">${esc(c.descricao)}</p>` : ""}</div>
        <div class="card cs-codigo"><div><span class="small muted">Código de convite</span><b>${esc(c.codigo || "—")}</b></div>
          <div class="row"><button class="btn sm" data-s="copiar" data-v="${esc(c.codigo)}">${K.copiar} Copiar</button><button class="btn primary sm" data-s="compartilhar-grupo" data-id="${esc(c.id)}">${K.share} Convidar</button></div></div>
        ${admin ? `<div class="cs-menu card flat">
          <button data-s="editar-grupo" data-id="${esc(c.id)}">${K.pen}<span><b>Editar nome, foto e descrição</b></span>${K.dir}</button>
          <button data-s="add-membro" data-id="${esc(c.id)}">${K.addUser}<span><b>Adicionar participantes</b></span>${K.dir}</button>
          <label class="cs-linha-sw" for="cs-soadm">${K.megafone}<span><b>Só administradores enviam</b></span><input type="checkbox" class="cs-sw" id="cs-soadm" data-id="${esc(c.id)}" ${c.soAdmins ? "checked" : ""}></label>
          <button data-s="novo-codigo" data-id="${esc(c.id)}">${K.codigo}<span><b>Gerar novo código</b></span></button>
        </div>` : ""}
        <h2 class="cs-sec">Participantes</h2>
        <div class="cs-lista">${mem.map(u => { const p = P(u); return `<button class="cs-item" data-s="membro" data-chat="${esc(c.id)}" data-id="${esc(u)}">${av(p, 44, u)}<span class="cs-item-t"><b>${esc(u === eu() ? "Você" : p.nome)}${seloHtml(p)}</b><span>${esc(p.escola || "")}</span></span>${(c.admins || []).includes(u) ? '<span class="pill">Admin</span>' : ""}</button>`; }).join("")}</div>
        <button class="btn cs-perigo" data-s="sair-grupo" data-id="${esc(c.id)}">${K.sair} Sair do grupo</button>
      </div>`;
  }
  async function compartilharGrupo(c) {
    const url = location.origin + location.pathname.replace(/index\.html$/, "") + "?g=" + c.codigo;
    const texto = `Entre no grupo “${c.nome}” no FlashPapo. Código: ${c.codigo}`;
    const web = /^https?:/.test(location.origin) && !/localhost/.test(location.host);
    try { if (navigator.share) { await navigator.share({ title: "FlashPapo", text: texto, url: web ? url : undefined }); return; } } catch (e) { if (e.name === "AbortError") return; }
    copiar(texto + (web ? " " + url : ""));
  }
  function copiar(t) { try { navigator.clipboard.writeText(t).then(() => toast("Copiado!"), () => toast(t)); } catch (e) { toast(t); } }
  function sheetEntrarCodigo(pre) {
    window.abrirSheet(`<div class="sheet-h"><h2>Entrar em um grupo</h2></div>
      <form class="stack" id="cs-f-codigo"><label class="f" for="cs-cod">Código de convite<input class="in cs-cod-in" id="cs-cod" maxlength="6" autocapitalize="characters" autocomplete="off" value="${esc(pre || "")}" placeholder="Ex.: K7M2QX"></label>
      <div id="cs-cod-res"></div><button class="btn primary cs-grande">Procurar grupo</button></form>`);
    if (pre) setTimeout(() => { const f = $("#cs-f-codigo"); if (f) f.requestSubmit(); }, 50);
  }
  async function procurarCodigo() {
    const cod = $("#cs-cod").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const out = $("#cs-cod-res"); if (cod.length !== 6) { out.innerHTML = `<p class="small" style="color:var(--danger)">O código tem 6 letras e números.</p>`; return; }
    out.innerHTML = `<p class="small muted">Procurando…</p>`;
    try {
      const s = await fb.getDoc(D("convites", cod));
      if (!s.exists()) { out.innerHTML = `<p class="small" style="color:var(--danger)">Nenhum grupo com este código. Confira as letras.</p>`; return; }
      const { chatId, nome } = s.data();
      if (SO.chats.some(c => c.id === chatId)) { window.fecharSheet(); abrirChat(chatId); return; }
      out.innerHTML = `<div class="card flat row"><span class="cs-av grp" style="width:44px;height:44px;background:${corDe(chatId)}">${K.grupo}</span><b style="flex:1">${esc(nome)}</b><button type="button" class="btn primary" data-s="entrar-grupo" data-id="${esc(chatId)}" data-v="${cod}">Entrar</button></div>`;
    } catch (e) { out.innerHTML = `<p class="small" style="color:var(--danger)">${esc(msgErro(e))}</p>`; }
  }
  async function entrarGrupo(chatId, cod) {
    try {
      await fb.updateDoc(D("chats", chatId), { membros: fb.arrayUnion(eu()), entrouCom: cod, atualizadoEm: TS() });
      window.fecharSheet(); toast("Você entrou no grupo!");
      const esperar = () => SO.chats.some(c => c.id === chatId) ? abrirChat(chatId) : setTimeout(esperar, 200); esperar();
    } catch (e) { toast(msgErro(e)); }
  }
  async function sairGrupo(c) {
    const admins = (c.admins || []).filter(a => a !== eu()), membros = (c.membros || []).filter(m => m !== eu());
    const eraAdmin = (c.admins || []).includes(eu());
    try {
      if (eraAdmin) await fb.updateDoc(D("chats", c.id), { membros, admins: admins.length ? admins : membros.slice(0, 1), atualizadoEm: TS() });
      else await fb.updateDoc(D("chats", c.id), { membros: fb.arrayRemove(eu()), atualizadoEm: TS() });
      SO.pilha = []; try { history.go(-(history.state && history.state.cs || 0)); } catch (e) { } toast("Você saiu do grupo."); pintar();
    } catch (e) { toast(msgErro(e)); }
  }
  /* Confirmação clara antes de ações que não dá para desfazer */
  function pedirConfirmacao(titulo, texto, botao, el) {
    const attrs = Object.entries(el.dataset).map(([k, v]) => `data-${k.replace(/[A-Z]/g, m => "-" + m.toLowerCase())}="${esc(v)}"`).join(" ");
    window.abrirSheet(`<div class="sheet-h"><h2>${esc(titulo)}</h2></div>
      <div class="row"><button class="btn" data-s="fechar" style="flex:1">Cancelar</button><button class="btn cs-perigo-f" ${attrs} data-ok="1" style="flex:1">${esc(botao)}</button></div>`);
  }

  /* ================= Mural ================= */
  /* Confirmar o e-mail é opcional (nada fica bloqueado). Só lembra quem tem e-mail institucional, que ganha o selo. */
  function avisoEmail() {
    if (!SO.user || SO.user.emailVerified || !/\.(gov|edu)\.br$/i.test(SO.user.email || "")) return "";
    try { if (localStorage.getItem("cs.avisoMail") === "nao") return ""; } catch (e) { }
    return `<div class="aviso cs-aviso-mail">${K.mail}<span>Confirme o e-mail institucional para ganhar o selo. É opcional.</span><button class="btn sm" data-s="email">Ver</button><button class="btn sm ghost" data-s="aviso-mail-nao" aria-label="Não mostrar de novo">Fechar</button></div>`;
  }
  /* ---------- Recompartilhar: a publicação original aparece dentro da nova ---------- */
  SO.origCache = SO.origCache || {};
  function postOrig(id) {
    const ach = SO.posts.find(x => x.id === id && !x.repost); if (ach) return ach;
    if (id in SO.origCache) return SO.origCache[id];
    SO.origCache[id] = undefined;
    fb.getDoc(D("posts", id)).then(d => { SO.origCache[id] = d.exists() ? { id, col: "posts", ...dadosDe(d) } : null; pintar(); }).catch(() => { SO.origCache[id] = null; pintar(); });
    return undefined;
  }
  const podeRecomp = p => (!p.col || p.col === "posts") && !p.para && !p.aoVivo;
  function htmlRepost(p, completo) {
    const a = P(p.autor), meu = p.autor === eu(), curti = (p.curtidas || []).includes(eu()), n = (p.curtidas || []).length;
    const o = postOrig(p.repost.id);
    return `<article class="card cs-post cs-repost">
      <div class="cs-repost-h"><button class="cs-quem" data-s="ver-perfil" data-id="${esc(p.autor)}">${av(a, 32, p.autor)}<span><span class="cs-rp-l"><b>${esc(meu ? "Você" : a.nome)}${seloHtml(a)}</b> recompartilhou</span><small>${tempoPost(p.em)}${EXT.postMeta.map(f => { try { return f(p) || ""; } catch (e) { return ""; } }).join("")}</small></span></button>
        <button class="cs-ico-bt" data-s="menu-post" data-id="${esc(p.id)}" aria-label="Opções da publicação">${K.mais}</button></div>
      ${p.texto ? `<div class="cs-post-tx">${esc(p.texto)}</div>` : ""}
      ${o === undefined ? `<div class="cs-post-emb cs-carr"><div class="spin"></div></div>` : o === null ? `<div class="cs-post-emb cs-repost-x">${K.proibido}<span>Esta publicação não está mais disponível.</span></div>` : `<div class="cs-post-emb">${htmlPost(o, completo, true)}</div>`}
      <div class="cs-post-a">
        <button class="cs-acao ${curti ? "on" : ""}" data-s="curtir" data-id="${esc(p.id)}" aria-pressed="${curti}" aria-label="Curtir">${K.heart}<span>${n || ""}</span></button>
        <button class="cs-acao" data-s="abrir-post" data-id="${esc(p.id)}" aria-label="Comentários">${K.coment}<span>${p.nComent || ""}</span></button>
        ${o ? `<button class="cs-acao" data-s="recompartilhar" data-id="${esc(o.id)}" aria-label="Recompartilhar">${K.repost}<span>${o.nRepost || ""}</span></button>` : ""}
      </div></article>`;
  }
  function sheetRecomp(id) {
    const o = postOrig(id); if (!o) return toast("Publicação indisponível.");
    if (SO.posts.some(x => x.repost && x.repost.id === id && x.autor === eu())) return toast("Você já recompartilhou esta publicação.");
    window.abrirSheet(`<div class="sheet-h"><h2>${K.repost} Recompartilhar</h2></div>
      <form class="stack" id="cs-f-recomp" data-id="${esc(id)}"><textarea class="in" id="cs-recomp-tx" maxlength="1000" rows="2" placeholder="Diga algo sobre isso (opcional)"></textarea>
      <button type="submit" class="btn primary cs-grande" id="cs-recomp-ok">Recompartilhar agora</button></form>
      <div class="cs-post-emb cs-recomp-prev">${htmlPost(o, false, true)}</div>`);
  }
  async function recompartilhar(id, texto) {
    const o = postOrig(id); if (!o) throw { msg: "Publicação indisponível." };
    if (ofensivo(texto)) throw { msg: "Não enviado: tem palavras ofensivas ou preconceituosas." };
    { const r = seguranca(texto || ""); if (r.bloqueio) throw { msg: r.bloqueio }; texto = r.texto; }
    const extraP = Object.assign({}, ...EXT.postDados.map(f => { try { return f(null) || {}; } catch (e) { return {}; } }));
    const ref = fb.doc(C("posts"));
    await fb.setDoc(ref, { ...extraP, autor: eu(), texto: String(texto || "").slice(0, 1000), fig: null, em: TS(), curtidas: [], nComent: 0, repost: { id: o.id, autor: o.autor } });
    fb.updateDoc(D("posts", o.id), { nRepost: fb.increment(1) }).catch(e => console.warn(e));
  }
  document.addEventListener("submit", async e => {
    const f = e.target; if (f.id !== "cs-f-recomp") return; e.preventDefault();
    const bt = $("#cs-recomp-ok"); if (!bt || bt.disabled) return; bt.disabled = true;
    try { await recompartilhar(f.dataset.id, ($("#cs-recomp-tx") || {}).value || ""); window.fecharSheet(); toast("Recompartilhado!"); pintar(); }
    catch (er) { bt.disabled = false; toast(er && er.msg ? er.msg : msgErro(er)); }
  });
  function htmlPost(p, completo, embutido) {
    if (p.repost && !embutido) return htmlRepost(p, completo);
    const a = P(p.autor), meu = p.autor === eu(), curti = (p.curtidas || []).includes(eu()), n = (p.curtidas || []).length;
    const texto = esc(p.texto || "");
    const longo = !completo && (p.texto || "").length > 420;
    return `<${embutido ? "div" : "article"} class="${embutido ? "cs-post cs-post-in" : "card cs-post"}">
      <div class="cs-post-h"><button class="cs-quem" data-s="ver-perfil" data-id="${esc(p.autor)}">${av(a, 44, p.autor)}<span><b>${esc(meu ? ((SO.eu && SO.eu.usuario) || a.nome) : a.nome)}${seloHtml(a)}</b><small>${tempoPost(p.em)}${EXT.postMeta.map(f => { try { return f(p) || ""; } catch (e) { return ""; } }).join("")}${p.para ? ` · ${K.lock} ${meu ? `para ${p.para.length} pessoa${p.para.length === 1 ? "" : "s"}` : "só para algumas pessoas"}` : ""}</small></span></button>
        ${embutido ? "" : `<button class="cs-ico-bt" data-s="menu-post" data-id="${esc(p.id)}" aria-label="Opções da publicação">${K.mais}</button>`}</div>
      ${p.texto ? `<div class="cs-post-tx ${longo ? "corte" : ""}">${texto}</div>${longo ? `<button class="cs-link" data-s="abrir-post" data-id="${esc(p.id)}">Ler tudo</button>` : ""}` : ""}
      ${p.fig ? `<div class="cs-post-fig">${figurinha(p.fig, 140)}</div>` : ""}
      ${htmlFotosPost(p)}${htmlArqPost(p)}${EXT.postCorpo.map(f => { try { return f(p) || ""; } catch (e) { return ""; } }).join("")}
      ${embutido ? `</div>` : `<div class="cs-post-a">
        <button class="cs-acao ${curti ? "on" : ""}" data-s="curtir" data-id="${esc(p.id)}" aria-pressed="${curti}" aria-label="Curtir">${K.heart}<span>${n || ""}</span></button>
        <button class="cs-acao" data-s="abrir-post" data-id="${esc(p.id)}" aria-label="Comentários">${K.coment}<span>${p.nComent || ""}</span></button>
        ${podeRecomp(p) ? `<button class="cs-acao" data-s="recompartilhar" data-id="${esc(p.id)}" aria-label="Recompartilhar">${K.repost}<span>${p.nRepost || ""}</span></button>` : ""}
        ${meu ? "" : `<button class="cs-acao" data-s="abrir-direto" data-id="${esc(p.autor)}" aria-label="Mandar mensagem">${K.chat}</button>`}
      </div></article>`}`;
  }
  function postsVisiveis() {
    return SO.posts.filter(p => !SO.bloqueados.has(p.autor) && !(window.CS_MOD && CS_MOD.esconder("publicacao", p.id, p.autor)) && (SO.feed !== "seguindo" || p.autor === eu() || SO.seguindo.has(p.autor))
      && EXT.muralFiltro.every(f => { try { return f(p, SO.feed) !== false; } catch (e) { return true; } }));
  }
  function vMural() {
    const lista = postsVisiveis(), eup = SO.eu || {}, h = l => l.map(f => { try { return f() || ""; } catch (e) { console.warn(e); return ""; } }).join("");
    const segs = [["todos", "Todos"], ...EXT.muralSeg, ["seguindo", "Seguindo"]];
    if (!segs.some(x => x[0] === SO.feed)) SO.feed = "todos";
    return `<div class="cs-cab"><h1>Mural</h1>${h(EXT.muralCab)}<button class="cs-ico-bt" data-s="amigos" aria-label="Amigos">${K.busca}</button></div>
      ${avisoEmail()}
      ${h(EXT.muralTopo)}
      <button class="card cs-novo-post" data-s="novo-post">${av(eup, 40, eu())}<span>Nova publicação</span><i class="cs-np-foto" data-s="novo-post-foto" role="button" aria-label="Foto: câmera ou galeria">${K.foto}</i></button>
      <div class="seg cs-seg cs-tabs-l">${segs.map(([k, n]) => `<button data-s="feed" data-v="${k}" aria-pressed="${SO.feed === k}">${n}</button>`).join("")}</div>
      ${lista.length ? `<div class="stack">${lista.map(p => htmlPost(p)).join("")}</div>` :
        `<div class="empty">${figurinha("eureca", 96)}<b>Nada por aqui</b>
        <button class="btn primary" data-s="${SO.feed === "seguindo" ? "buscar-pessoas" : "novo-post"}">${SO.feed === "seguindo" ? "Encontrar colegas" : "Publicar"}</button></div>`}
      <button class="cs-fab" data-s="novo-post" aria-label="Nova publicação">${K.mais2}</button>`;
  }
  function sheetNovoPost() {
    const volta = SO.postVolta; SO.postVolta = null;
    SO.postFig = null; if (!volta) (SO.postFotos || []).forEach(f => URL.revokeObjectURL(f.url)); SO.postFotos = volta ? volta.fotos : []; SO.postPub = "todos"; SO.postArq = volta ? volta.arq : null; SO.postLive = false;
    EXT.compositorAbrir.forEach(f => { try { f(); } catch (e) { } });
    window.abrirSheet(`<div class="sheet-h"><h2>Nova publicação</h2></div>
      <form class="stack" id="cs-f-post"><textarea class="in" id="cs-post-tx" maxlength="3000" rows="4" placeholder="Escreva para os colegas…">${esc(SO.rascunhoPost || "")}</textarea>
      <div class="cs-pc-fotos" id="cs-pc-fotos"></div>
      <div id="cs-pc-arq"></div>
      <div class="cs-pc-bar">
        <button type="button" class="btn sm" data-s="mp-fotos">${K.foto}<span>Foto</span></button>
        <button type="button" class="btn sm" data-s="mp-vid">${K.video}<span>Vídeo</span></button>
        <button type="button" class="btn sm" data-s="mp-pub" id="cs-mp-pub">${K.grupo}<span>Todos</span></button>
        ${EXT.compositorBotoes.map(f => { try { return f() || ""; } catch (e) { return ""; } }).join("")}
      </div>
      ${EXT.compositorPainel.map(f => { try { return f() || ""; } catch (e) { return ""; } }).join("")}
      <div class="cs-mp-vid" id="cs-mp-foto" hidden>
        <button type="button" class="btn sm" data-s="mp-fotos" data-v="galeria">${K.foto}<span>Da galeria</span></button>
        <button type="button" class="btn sm" data-s="mp-fotos" data-v="camera">${K.camera || K.foto}<span>Câmera</span></button>
      </div>
      <div class="cs-mp-vid" id="cs-mp-vid" hidden>
        <button type="button" class="btn sm" data-s="mp-video">${K.foto}<span>Da galeria</span></button>
        <button type="button" class="btn sm" data-s="mp-gravar">${K.video}<span>Gravar agora</span></button>
        <button type="button" class="btn sm" data-s="mp-live">${K.live}<span>Ao vivo</span></button>
      </div>
      <div class="cs-mp-pessoas" id="cs-mp-pessoas" hidden>
        <div class="seg"><button type="button" data-s="mp-pubv" data-v="todos" aria-pressed="true">Todos</button><button type="button" data-s="mp-pubv" data-v="escolher" aria-pressed="false">Só pessoas marcadas</button></div>
        <div id="cs-mp-lista" hidden>
          <input class="in" id="cs-mp-filtro" placeholder="Buscar pelo nome" aria-label="Buscar pessoa">
          <button type="button" class="cs-link" data-s="mp-seguidos">Marcar todos que eu sigo</button>
          <div class="cs-mp-ll">${contatosOrdenados().map(u => { const p = P(u); return `<label class="cs-aceite" data-n="${esc(semAc(p.nome || ""))}"><input type="checkbox" class="cs-mp-pp" value="${esc(u)}">${av(p, 32, u)}<span>${esc(p.nome)}</span></label>`; }).join("") || `<p class="small muted">Ninguém ainda.</p>`}</div>
        </div>
      </div>
      <div class="cs-pc-prog" id="cs-pc-prog" hidden><i></i></div>
      <button class="btn primary cs-grande" id="cs-pc-ok">Publicar</button></form>`);
    if (volta) { pintarFotosCompositor(); try { pintarArqCompositor(); } catch (e) { } }
  }
  function pintarFotosCompositor() {
    const el = $("#cs-pc-fotos"); if (!el) return;
    el.innerHTML = (SO.postFotos || []).map((f, i) => `<span class="cs-pc-f"><img src="${f.url}" alt=""><button type="button" data-s="mp-tirar" data-v="${i}" aria-label="Tirar foto">${K.x}</button></span>`).join("")
      + EXT.fotosExtra.map(f => { try { return f() || ""; } catch (e) { return ""; } }).join("");
  }
  function marcadosPost() { return [...document.querySelectorAll(".cs-mp-pp:checked")].map(x => x.value).slice(0, 400); }
  async function publicar() {
    const t0 = $("#cs-post-tx").value.trim(), fotos = SO.postFotos || [];
    const t = seguro(t0); if (t == null) return;
    const arqP = SO.postArq, live = SO.postLive;
    if (!t && !fotos.length && !arqP && !live) return toast("Escreva algo ou escolha uma foto ou vídeo.");
    if (ofensivo(t)) return toast("Publicação não enviada: tem palavras ofensivas ou preconceituosas.");
    const para = SO.postPub === "escolher" ? marcadosPost() : null;
    if (para && !para.length) return toast("Marque quem vai ver a publicação.");
    const ok = $("#cs-pc-ok");
    if (ok.disabled) return; ok.disabled = true;
    /* o que depende da janela de publicar (música escolhida etc.) é lido agora; depois a janela fecha
       e o envio continua em segundo plano, com a barrinha embaixo — dá para usar o app enquanto isso */
    const extraP = Object.assign({}, ...EXT.postDados.map(f => { try { return f(para) || {}; } catch (e) { return {}; } }));
    SO.postFotos = []; SO.postArq = null; SO.postLive = false;
    window.fecharSheet(); SO.feed = "todos"; if (SO.tab !== "mural") { SO.tab = "mural"; lembrarTab(); } pintar();
    const M = EXT.midia, barra = M && M.barraEnvio ? M.barraEnvio("publicação") : () => { };
    const fase = x => { if (barra.texto) barra.texto(x); };
    if (fotos.length || arqP) toast("Publicando… pode continuar usando o app.");
    const col = para ? "postsPriv" : "posts", ref = fb.doc(C(col)), criados = [], imgs = []; let criadosArq = null;
    try {
      await SO.user.getIdToken(true).catch(() => { });
      barra(0.02);
      for (let i = 0; i < fotos.length; i++) {
        const r = await fotos[i].prep; const iid = ref.id + "_" + i;
        fase(`Enviando foto ${i + 1} de ${fotos.length}…`);
        const base = { dono: eu(), em: TS(), ...(para ? { para } : {}) };
        await fb.setDoc(D("postImgs", iid + "m"), { ...base, d: fb.Bytes.fromUint8Array(new Uint8Array(await r.m.arrayBuffer())) }); criados.push(iid + "m");
        if (r.f) { await fb.setDoc(D("postImgs", iid + "f"), { ...base, d: fb.Bytes.fromUint8Array(new Uint8Array(await r.f.arrayBuffer())) }); criados.push(iid + "f"); }
        MI_guardar(iid + "m", r.m); if (r.f) MI.cheia.set(iid + "f", r.f);
        imgs.push({ id: iid, w: r.w, h: r.h, t: r.t, f: !!r.f });
        barra((i + 1) / (fotos.length + (arqP ? 1 : 0) + 0.2));
      }
      let arq = null;
      if (arqP) {
        fase("Enviando arquivo…");
        const r = await arqP.prep;
        const aid = await M.subir(null, r.blob, { nome: r.nome, tipo: r.tipo, extra: para ? { para } : {} }, f => barra((fotos.length + f) / (fotos.length + 1.2)), "postArqs");
        criadosArq = aid; M.guardar("postArqs:" + aid, r.blob);
        arq = { id: aid, nome: r.nome, tipo: r.tipo, tamanho: r.blob.size, ...r.extra };
      }
      const aoVivo = live ? "FlashPapo-AoVivo-" + eu().slice(0, 6) + "-" + Math.random().toString(36).slice(2, 8) : null;
      /* link no texto: vai com a miniatura (só quando a publicação não tem fotos) */
      fase("Publicando…");
      if (!imgs.length && !arq && window.CS_LINK) { const lk = await CS_LINK.paraTexto(t, 3500).catch(() => null); if (lk) extraP.link = lk; }
      await fb.setDoc(ref, { ...extraP, autor: eu(), texto: t.slice(0, 3000), fig: null, em: TS(), curtidas: [], nComent: 0, ...(imgs.length ? { imgs } : {}), ...(para ? { para } : {}), ...(arq ? { arq } : {}), ...(aoVivo ? { aoVivo } : {}) });
      if (aoVivo) abrirAoVivo(aoVivo);
      fotos.forEach(f => URL.revokeObjectURL(f.url));
      SO.rascunhoPost = ""; barra(null); toast(para ? `Publicado só para ${para.length} pessoa${para.length === 1 ? "" : "s"}.` : "Publicado!"); pintar();
    } catch (e) {
      criados.forEach(id => fb.deleteDoc(D("postImgs", id)).catch(() => { })); if (criadosArq && EXT.midia) EXT.midia.apagarArquivo(criadosArq, "postArqs");
      barra(null);
      /* não perde nada: as fotos e o texto voltam para a janela de publicar */
      SO.postVolta = { fotos, arq: arqP }; SO.rascunhoPost = t0;
      toast("Não foi publicado: " + (e && e.msg ? e.msg : msgErro(e)) + " Abra “Publicar” para tentar de novo.");
    }
  }

  /* ================= Fotos do mural: leves no celular e nítidas =================
     Cada foto vai em 2 tamanhos: "m" (até 1280 px, ~150 KB) aparece no mural;
     "f" (até 2560 px) só baixa quando a pessoa abre a foto. Uma prévia borrada
     de poucos bytes vai junto da publicação e aparece na hora. */
  const MI = { m: new Map(), cheia: new Map(), pend: new Map(), obs: null, el: null };
  function MI_guardar(id, blob) {
    if (MI.m.has(id)) return MI.m.get(id);
    const u = URL.createObjectURL(blob); MI.m.set(id, u);
    while (MI.m.size > 48) { const [k, x] = MI.m.entries().next().value; MI.m.delete(k); setTimeout(() => URL.revokeObjectURL(x), 4000); }
    return u;
  }
  async function abrirImagem(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { } }
    const url = URL.createObjectURL(file);
    try { return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const dimDe = img => [img.naturalWidth || img.width, img.naturalHeight || img.height];
  function blobDe(cv, tipo, q) { return new Promise(r => { try { cv.toBlob(b => r(b), tipo, q); } catch (e) { r(null); } }); }
  async function reduzir(img, lado, q, max) {
    const [w0, h0] = dimDe(img), k = Math.min(1, lado / Math.max(w0, h0));
    const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k));
    const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    let tipo = "image/webp", b = await blobDe(cv, tipo, q);
    if (!b || b.type !== "image/webp") { tipo = "image/jpeg"; b = await blobDe(cv, tipo, q); }
    while (b && b.size > max && q > 0.42) { q -= 0.08; b = await blobDe(cv, tipo, q); }
    if (!b || b.size > max) { cv.width = Math.round(cv.width * 0.75); cv.height = Math.round(cv.height * 0.75); cx.drawImage(img, 0, 0, cv.width, cv.height); b = await blobDe(cv, "image/jpeg", 0.7); }
    if (!b) throw { msg: "Não foi possível preparar esta foto." };
    return { b, w: cv.width, h: cv.height };
  }
  async function prepararFotoPost(file) {
    const img = await abrirImagem(file); const [w, h] = dimDe(img);
    if (!w || !h) throw { msg: "Esta imagem não pôde ser lida." };
    const m = await reduzir(img, 1280, 0.82, 300000);
    const f = Math.max(w, h) > 1400 ? await reduzir(img, 2560, 0.86, 740000) : null;
    const tc = document.createElement("canvas"), k = 24 / Math.max(w, h); tc.width = Math.max(2, Math.round(w * k)); tc.height = Math.max(2, Math.round(h * k));
    tc.getContext("2d").drawImage(img, 0, 0, tc.width, tc.height);
    try { img.close && img.close(); } catch (e) { }
    return { m: m.b, f: f ? f.b : null, w: m.w, h: m.h, t: tc.toDataURL("image/jpeg", 0.5) };
  }
  /* arquivo (PDF, vídeo, slides…) e ao vivo no mural */
  function htmlArqPost(p) {
    let h = "";
    if (p.aoVivo) {
      const fresco = Date.now() - ms(p.em) < 3 * 3600e3;
      h += `<div class="cs-live ${fresco ? "on" : ""}"><span class="cs-live-tag">${fresco ? "AO VIVO" : "Transmissão encerrada"}</span>${fresco ? `<button class="btn sm primary" data-s="mp-assistir" data-v="${esc(p.aoVivo)}">${p.autor === eu() ? "Abrir" : "Assistir"}</button>` : ""}</div>`;
    }
    const a = p.arq; if (!a || !EXT.midia) return h;
    const g = EXT.midia.genero(a), capa = a.thumb && /^data:image\/(jpeg|png|webp);base64,/.test(a.thumb);
    if (g === "video") return h + `<button class="cs-parq-v" data-s="mp-abrir" data-post="${esc(p.id)}" ${capa ? `style="background-image:url(${a.thumb})"` : ""} aria-label="Assistir vídeo"><span class="cs-yt-play">${K.play}</span>${a.dur ? `<i>${Math.floor(a.dur / 60)}:${String(Math.round(a.dur % 60)).padStart(2, "0")}</i>` : ""}</button>`;
    const ext = (String(a.nome || "").split(".").pop() || "").slice(0, 4).toUpperCase();
    return h + `<button class="cs-arq cs-parq ${capa ? "cs-arq-capa" : ""}" data-s="mp-abrir" data-post="${esc(p.id)}">${capa ? `<span class="cs-capa ${g === "slides" || (a.tw > a.th) ? "larga" : "folha"}"><img src="${a.thumb}" alt="" loading="lazy"></span>` : ""}
      <span class="cs-arq-row"><span class="cs-arq-ic" style="--c:${EXT.midia.COR[g]}">${K.clip}<b>${esc(ext)}</b></span><span class="cs-arq-t"><b>${esc(a.nome)}</b><small>${EXT.midia.ROTULO[g]}${a.paginas ? " · " + a.paginas + " pág." : ""}</small></span></span></button>`;
  }
  function abrirAoVivo(sala) {
    const nome = (SO.eu && (SO.eu.usuario || SO.eu.nome)) || "";
    const u = `https://meet.jit.si/${encodeURIComponent(sala)}#userInfo.displayName=${encodeURIComponent(JSON.stringify(nome))}&config.disableDeepLinking=true`;
    abrirLink(u);
  }
  function pintarArqCompositor() {
    const el = $("#cs-pc-arq"); if (!el) return;
    const a = SO.postArq, live = SO.postLive;
    el.innerHTML = (a ? `<div class="cs-pc-a">${K.clip}<span>${esc(a.nome)}</span><button type="button" data-s="mp-arq-tirar" aria-label="Tirar">${K.x}</button></div>` : "")
      + (live ? `<div class="cs-pc-a cs-pc-live">${K.live}<span>Ao vivo ao publicar</span><button type="button" data-s="mp-live" aria-label="Tirar">${K.x}</button></div>` : "");
  }
  const tinyOk = t => typeof t === "string" && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length < 4000;
  function htmlFotosPost(p) {
    const l = (p.imgs || []).slice(0, 6); if (!l.length) return "";
    const n = Math.min(l.length, 4), ar = l.length === 1 ? Math.max(0.65, Math.min(1.9, (l[0].w || 1) / (l[0].h || 1))) : 0;
    return `<div class="cs-pfotos n${n}" ${ar ? `style="--ar:${ar.toFixed(3)}"` : ""}>${l.slice(0, 4).map((m, i) => {
      const u = MI.m.get(m.id + "m");
      return `<button class="cs-pf ${u ? "ok" : ""}" data-s="mf-ver" data-post="${esc(p.id)}" data-v="${i}" data-img="${esc(m.id)}" ${tinyOk(m.t) ? `style="background-image:url(${m.t})"` : ""} aria-label="Abrir foto ${i + 1} de ${l.length}">${u ? `<img src="${u}" alt="" decoding="async">` : ""}${i === 3 && l.length > 4 ? `<i class="cs-pf-mais">+${l.length - 4}</i>` : ""}</button>`;
    }).join("")}</div>`;
  }
  async function baixarFotoPost(id0, col) {
    col = col || "postImgs"; const id = col === "postImgs" ? id0 : col + ":" + id0;
    if (MI.m.has(id)) return MI.m.get(id);
    if (MI.pend.has(id)) return MI.pend.get(id);
    const pr = fb.getDoc(D(col, id0)).then(d => {
      if (!d.exists()) return null; const x = d.data().d; if (!x) return null;
      const u8 = x.toUint8Array(); const tipo = u8[0] === 0x52 && u8[8] === 0x57 ? "image/webp" : "image/jpeg";
      return MI_guardar(id, new Blob([u8], { type: tipo }));
    }).catch(e => { console.warn(e); return null; }).finally(() => MI.pend.delete(id));
    MI.pend.set(id, pr); return pr;
  }
  function observarFotos() {
    const els = document.querySelectorAll(".cs-pf:not(.ok):not(.vig)"); if (!els.length) return;
    const carregar = async b => {
      const u = await baixarFotoPost(b.dataset.img + "m", b.dataset.col); if (!u || !b.isConnected) return;
      const img = new Image(); img.decoding = "async"; img.alt = ""; img.onload = () => { b.prepend(img); b.classList.add("ok"); }; img.src = u;
    };
    if (!("IntersectionObserver" in window)) { els.forEach(b => { b.classList.add("vig"); carregar(b); }); return; }
    if (!MI.obs) MI.obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { MI.obs.unobserve(e.target); carregar(e.target); } }), { rootMargin: "700px 0px" });
    els.forEach(b => { b.classList.add("vig"); MI.obs.observe(b); });
  }
  function apagarFotosPost(p) {
    if (p && p.arq && EXT.midia) EXT.midia.apagarArquivo(p.arq.id, "postArqs");
    if (!p || !p.imgs) return;
    p.imgs.forEach(m => { fb.deleteDoc(D("postImgs", m.id + "m")).catch(() => { }); if (m.f) fb.deleteDoc(D("postImgs", m.id + "f")).catch(() => { }); });
  }
  /* visualizador: arrastar para os lados troca de foto; dois toques ampliam */
  function fecharFotos() { if (!MI.el) return; MI.el.remove(); MI.el = null; document.body.classList.remove("cs-vis-on"); }
  async function verFotosPost(pid, i0) {
    const p = SO.posts.find(x => x.id === pid); if (!p || !p.imgs || !p.imgs.length) return;
    verFotos(p.imgs, i0, "postImgs");
  }
  async function verFotos(l, i0, col) {
    if (!l || !l.length) return;
    fecharFotos(); col = col || "postImgs"; const ck = id => col === "postImgs" ? id : col + ":" + id; let i = Math.max(0, Math.min(l.length - 1, i0 | 0)), z = 1, tx = 0, ty = 0;
    const el = document.createElement("div"); el.className = "cs-mfv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Fotos da publicação");
    el.innerHTML = `<div class="cs-mfv-top"><button class="cs-vbt" data-s="mf-fechar" aria-label="Fechar">${K.x}</button><b id="mfv-n"></b><button class="cs-vbt" data-s="mf-salvar" aria-label="Salvar foto">${K.baixar}</button></div>
      <div class="cs-mfv-palco" id="mfv-palco"><img id="mfv-img" alt="" draggable="false"></div>
      ${l.length > 1 ? `<div class="cs-mfv-pts">${l.map((_, k) => `<i data-k="${k}"></i>`).join("")}</div>` : ""}`;
    document.body.appendChild(el); document.body.classList.add("cs-vis-on"); MI.el = el;
    const img = el.querySelector("#mfv-img"), palco = el.querySelector("#mfv-palco");
    const aplicar = () => { img.style.transform = `translate(${tx}px,${ty}px) scale(${z})`; };
    const mostrar = async () => {
      z = 1; tx = ty = 0; aplicar(); const m = l[i], meu = i;
      el.querySelector("#mfv-n").textContent = l.length > 1 ? `${i + 1} de ${l.length}` : "";
      el.querySelectorAll(".cs-mfv-pts i").forEach((x, k) => x.classList.toggle("on", k === i));
      img.src = tinyOk(m.t) ? m.t : ""; img.classList.add("bor");
      const um = await baixarFotoPost(m.id + "m", col); if (meu !== i || !MI.el) return; if (um) { img.src = um; img.classList.remove("bor"); }
      if (m.f) {
        let b = MI.cheia.get(ck(m.id + "f"));
        if (!b) { try { const d = await fb.getDoc(D(col, m.id + "f")); if (d.exists()) { const u8 = d.data().d.toUint8Array(); b = new Blob([u8], { type: u8[0] === 0x52 && u8[8] === 0x57 ? "image/webp" : "image/jpeg" }); MI.cheia.set(ck(m.id + "f"), b); while (MI.cheia.size > 4) MI.cheia.delete(MI.cheia.keys().next().value); } } catch (e) { } }
        if (b && meu === i && MI.el) { const u = URL.createObjectURL(b); const pre = new Image(); pre.onload = () => { if (meu === i && MI.el) { const ant = img.src; img.src = u; img.dataset.cheia = u; } else URL.revokeObjectURL(u); }; pre.src = u; }
      }
    };
    MI.salvar = async () => { const m = l[i]; let b = MI.cheia.get(ck(m.id + "f")); if (!b) { const u = await baixarFotoPost(m.id + "m", col); if (u) b = await (await fetch(u)).blob(); } if (!b) return; const nome = "flashpapo-foto-" + (i + 1) + (b.type === "image/webp" ? ".webp" : ".jpg"); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); toast("Foto salva."); };
    let x0 = 0, y0 = 0, ult = 0, arr = false, px = 0, py = 0;
    palco.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; px = tx; py = ty; arr = true; });
    palco.addEventListener("pointermove", e => { if (!arr || z === 1) return; tx = px + (e.clientX - x0); ty = py + (e.clientY - y0); aplicar(); });
    palco.addEventListener("pointerup", e => {
      arr = false; const dx = e.clientX - x0, dy = e.clientY - y0, agora = Date.now();
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
        if (agora - ult < 300) { if (z === 1) { const r = palco.getBoundingClientRect(); z = 2.5; tx = (r.width / 2 - (e.clientX - r.left)) * 1.5; ty = (r.height / 2 - (e.clientY - r.top)) * 1.5; } else { z = 1; tx = ty = 0; } aplicar(); ult = 0; } else ult = agora;
        return;
      }
      if (z === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { const n = i + (dx < 0 ? 1 : -1); if (n >= 0 && n < l.length) { i = n; mostrar(); } }
      else if (z === 1 && dy > 110) fecharFotos();
    });
    mostrar();
  }

  function vPost(id) {
    const p = SO.posts.find(x => x.id === id);
    const cs = (SO.coments[id] || []).filter(c => !SO.bloqueados.has(c.autor) && !(window.CS_MOD && CS_MOD.esconder("comentario", c.id, c.autor)));
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Publicação</b></header>
      <div class="cs-pag stack">${p ? htmlPost(p, true) : `<div class="empty"><b>Esta publicação foi apagada.</b></div>`}
      ${p ? `<h2 class="cs-sec">Comentários</h2>
      ${cs.length ? `<div class="stack">${cs.map(c => { const a = P(c.autor); const pode = c.autor === eu() || p.autor === eu();
        return `<div class="cs-com">${av(a, 36, c.autor)}<div class="cs-com-b"><b>${esc(a.nome)}${seloHtml(a)} <small class="muted">${tempoPost(c.em)}</small></b><span>${esc(c.texto)}</span></div>
          ${pode ? `<button class="cs-ico-bt sm" data-s="apagar-com" data-post="${esc(id)}" data-id="${esc(c.id)}" aria-label="Apagar comentário">${K.lixo}</button>` : `<button class="cs-ico-bt sm" data-s="denunciar" data-tipo="comentario" data-uid="${esc(c.autor)}" data-post="${esc(id)}" data-id="${esc(c.id)}" aria-label="Denunciar comentário">${K.flag}</button>`}</div>`; }).join("")}</div>`
        : `<p class="muted small">Seja o primeiro a comentar.</p>`}` : ""}</div>
      ${p ? `<form class="cs-compor" id="cs-f-com" data-id="${esc(id)}"><textarea id="cs-com-tx" class="in" rows="1" maxlength="1000" placeholder="Escreva um comentário" aria-label="Comentário">${esc(SO.rascunho["c:" + id] || "")}</textarea><button class="btn primary cs-env" aria-label="Enviar">${K.enviar}</button></form>` : ""}`;
  }
  async function comentar(id) {
    const el = $("#cs-com-tx"), t = el.value.trim(); if (!t) return;
    if (ofensivo(t)) return toast("Comentário não enviado: tem palavras ofensivas ou preconceituosas.");
    const ts = seguro(t); if (ts == null) return;
    const b = fb.writeBatch(db);
    b.set(fb.doc(C(colP(id), id, "comentarios")), { autor: eu(), texto: ts.slice(0, 1000), em: TS() });
    b.update(D(colP(id), id), { nComent: fb.increment(1) });
    try { await b.commit(); SO.rascunho["c:" + id] = ""; el.value = ""; } catch (e) { toast(msgErro(e)); }
  }

  /* ================= Pessoas e perfil ================= */
  let buscaT = null;
  function buscarPessoas(q) {
    SO.busca = q; clearTimeout(buscaT);
    const t = semAc(q).replace(/^@/, "").trim();
    if (!t) { SO.resultados = null; atualizarResultados(); return; }
    buscaT = setTimeout(async () => {
      try {
        const [a, b] = await Promise.all([
          fb.getDocs(fb.query(C("users"), fb.orderBy("usuario"), fb.startAt(t), fb.endAt(t + ""), fb.limit(12))),
          fb.getDocs(fb.query(C("users"), fb.orderBy("nomeBusca"), fb.startAt(t), fb.endAt(t + ""), fb.limit(12)))]);
        const m = new Map(); [...a.docs, ...b.docs].forEach(d => { if (d.id !== eu()) { const pp = pub(d.id, d.data()); m.set(d.id, pp); SO.perfis[d.id] = pp; } });
        if (SO.busca === q) { SO.resultados = [...m.values()]; atualizarResultados(); }
      } catch (e) { console.warn(e); }
    }, 300);
  }
  function htmlResultados(acao) {
    if (SO.resultados == null) {
      if (acao !== "ver-perfil") return "";
      const ordem = EXT.pessoaOrdem || (() => 0);
      const meus = [...SO.seguindo].filter(u => !SO.bloqueados.has(u)).map(u => ({ uid: u, ...P(u) })).sort((a, b) => ordem(a.uid) - ordem(b.uid));
      const vistos = new Set(meus.map(p => p.uid));
      const extra = (EXT.descobrir ? EXT.descobrir() : []).map(u => ({ uid: u, ...P(u) }));
      const novos = [...extra, ...(SO.novos || [])].filter(p => p.uid !== eu() && !SO.seguindo.has(p.uid) && !SO.bloqueados.has(p.uid) && !vistos.has(p.uid) && vistos.add(p.uid));
      return (meus.length ? `<h2 class="cs-sec">Seguindo</h2><div class="cs-lista">${meus.map(p => itemPessoa(p, acao)).join("")}</div>`
        : `<p class="small muted">Ninguém ainda.</p>`)
        + (novos.length ? `<h2 class="cs-sec">Descobrir</h2><div class="cs-lista">${novos.map(p => itemPessoa(p, acao)).join("")}</div>` : "");
    }
    if (!SO.resultados.length) return `<p class="small muted" style="padding:8px 2px">Ninguém encontrado. Confira a grafia do nome ou do @usuário.</p>`;
    return `<div class="cs-lista">${SO.resultados.filter(p => !SO.bloqueados.has(p.uid)).map(p => itemPessoa(p, acao)).join("")}</div>`;
  }
  function itemPessoa(p, acao) {
    const seg = SO.seguindo.has(p.uid);
    return `<div class="cs-item"><button type="button" class="cs-quem" data-s="${acao}" data-id="${esc(p.uid)}">${av(p, 46, p.uid)}<span class="cs-item-t"><b>${esc(p.nome)}${seloHtml(p)}</b><span>${esc((EXT.pessoaSub && EXT.pessoaSub(p.uid, p)) || p.escola || (p.usuario ? "@" + p.usuario : ""))}</span></span></button>
      ${acao === "ver-perfil" ? `<button type="button" class="cs-ico-bt" data-s="abrir-direto" data-id="${esc(p.uid)}" aria-label="Mandar mensagem para ${esc(p.nome)}">${K.chat}</button><button type="button" class="btn sm ${seg ? "" : "primary"}" data-s="seguir" data-id="${esc(p.uid)}">${seg ? "Seguindo" : "Seguir"}</button>` : `<button type="button" class="btn sm primary" data-s="${acao}" data-id="${esc(p.uid)}">Adicionar</button>`}</div>`;
  }
  function atualizarResultados() { const el = $("#cs-res"); if (el) { const t = topo(); el.innerHTML = htmlResultados(t && t.v === "novo-grupo" ? "g-add" : t && t.v === "add-membro" ? "m-add" : "ver-perfil"); } }
  function vBuscar() {
    if (!SO.novos) { SO.novos = []; fb.getDocs(fb.query(C("users"), fb.orderBy("criadoEm", "desc"), fb.limit(15))).then(s => { SO.novos = s.docs.map(d => pub(d.id, d.data())); SO.novos.forEach(p => SO.perfis[p.uid] = p); atualizarResultados(); }).catch(() => { }); }
    const tt = topo();
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>${tt && tt.titulo ? esc(tt.titulo) : "Contatos"}</b></header>
      <div class="cs-pag stack"><label class="cs-busca grande">${K.busca}<input id="cs-p-busca" placeholder="Nome ou @usuário" autocomplete="off" autocapitalize="none" value="${esc(SO.busca)}" aria-label="Buscar pessoas"></label>
      <div id="cs-res">${htmlResultados("ver-perfil")}</div></div>`;
  }
  function vAddMembro(id) {
    const c = SO.chats.find(x => x.id === id);
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Adicionar a ${esc(c ? c.nome : "grupo")}</b></header>
      <div class="cs-pag stack"><label class="cs-busca grande">${K.busca}<input id="cs-p-busca" placeholder="Nome ou @usuário" autocomplete="off" autocapitalize="none" value="${esc(SO.busca)}"></label>
      <div id="cs-res">${htmlResultados("m-add")}</div></div>`;
  }
  async function seguir(uid, oculto) {
    const b = fb.writeBatch(db);
    if (SO.seguindo.has(uid)) { b.delete(D("users", eu(), "seguindo", uid)); b.delete(D("users", uid, "seguidores", eu())); }
    else if (oculto) b.set(D("users", eu(), "seguindo", uid), { em: TS(), oculto: true });
    else { b.set(D("users", eu(), "seguindo", uid), { em: TS() }); b.set(D("users", uid, "seguidores", eu()), { em: TS() }); }
    try { await b.commit(); delete SO.contagens[uid]; delete SO.contagens[eu()]; } catch (e) { toast(msgErro(e)); }
  }
  function contar(uid) {
    if (SO.contagens[uid]) return SO.contagens[uid];
    SO.contagens[uid] = { posts: "…", seguidores: "…" };
    Promise.all([
      fb.getCountFromServer(fb.query(C("posts"), fb.where("autor", "==", uid))).then(a => a.data().count, () => "–"),
      fb.getCountFromServer(C("users", uid, "seguidores")).then(b => b.data().count, () => null)
    ]).then(([a, b]) => { SO.contagens[uid] = { posts: a, seguidores: b }; pintar(); });
    return SO.contagens[uid];
  }
  /* seguidores / seguindo que aparecem no perfil (respeitando "esconder") */
  function numerosRede(uid, p, n) {
    const meu = uid === eu(), oculto = !meu && p.privRede;
    return {
      seguidores: oculto || n.seguidores === null ? K.lock : n.seguidores,
      seguindo: meu ? SO.seguindo.size : oculto || p.nSeguindo == null ? K.lock : p.nSeguindo
    };
  }
  function vPerfil(uid, aba) {
    const meu = uid === eu(), p = meu ? (SO.eu || {}) : P(uid), n = contar(uid), seg = SO.seguindo.has(uid);
    const posts = SO.posts.filter(x => x.autor === uid);
    const r = numerosRede(uid, p, n), usu = p.usuario || "";
    const pfAba = (EXT.perfilAbas.length && SO.pfAba && SO.pfAba[uid]) || "posts";
    const abas = [["posts", K.grade, "Publicações"], ...EXT.perfilAbas.map(x => [x.k, x.i, x.n])];
    const corpoAba = pfAba !== "posts" && EXT.perfilAbas.find(x => x.k === pfAba);
    return `${aba ? `<div class="cs-cab"><h1 class="cs-pf-usu">${usu ? "@" + esc(usu) : "Perfil"}</h1><button class="cs-ico-bt" data-s="config" aria-label="Configurações">${K.gear}</button></div>`
      : `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>${usu ? "@" + esc(usu) : esc(p.nome)}</b>${meu ? "" : `<button class="cs-ico-bt" data-s="menu-pessoa" data-id="${esc(uid)}" aria-label="Opções">${K.mais}</button>`}</header>`}
      <div class="${aba ? "" : "cs-pag "}stack cs-pf-pag">
      <section class="cs-pfl">
        <div class="cs-pf-top">
          <div class="cs-pf-av">${(() => { const h = av(p, 88, uid), r = EXT.perfilAv ? EXT.perfilAv(uid, h) : h; return r === h && p.foto ? `<button class="cs-pf-fotobt" data-s="pf-foto" data-id="${esc(uid)}" aria-label="Ver foto">${h}</button>` : r; })()}</div>
          <div class="cs-pf-lado">
            <h2 title="${esc(p.nomeReal || p.nome)}"><span class="cs-pf-nm">${esc(p.nomeReal || p.nome)}</span>${seloHtml(p)}</h2>
            <div class="cs-pf-linha"><span class="cs-pf-cont" title="Publicações" aria-label="${n.posts} publicações">${K.grade}<b>${n.posts}</b></span>
            ${meu ? `<button class="cs-pf-qr" data-s="perfil-qr" aria-label="QR code do perfil">${K.qr}</button>` : ""}</div>
          </div>
        </div>
        <div class="cs-pf-info">
          ${p.inst ? `<span class="cs-pf-tag">${K.check} E-mail institucional</span>` : ""}
          ${p.escola ? `<span class="cs-pf-esc">${p.prof && p.prof.inep ? K.escola : K.predio} ${esc(p.escola)}</span>` : ""}
          ${(p.disciplinas || []).length ? `<div class="cs-pf-int">${p.disciplinas.slice(0, 8).map(d => `<span>${esc(d)}</span>`).join("")}</div>` : ""}
          ${p.bio ? `<p class="cs-bio">${esc(p.bio)}</p>` : ""}
        </div>
        ${meu ? ""
          : p.removido ? "" : `<div class="cs-pf-bts"><button class="btn ${seg ? "" : "primary"}" data-s="seguir" data-id="${esc(uid)}">${seg ? ((SO.segOculto || new Set()).has(uid) ? K.lock + " Em segredo" : "Seguindo") : "Seguir"}</button><button class="btn" data-s="abrir-direto" data-id="${esc(uid)}">Mensagem</button></div>`}
        ${meu && aba ? perfilCanto() : ""}
      </section>
      ${EXT.perfilExtra ? EXT.perfilExtra(uid, meu) : ""}
      ${meu && aba ? avisoEmail() : ""}
      <div class="cs-pf-abas" role="tablist">${abas.map(([k, i, nm]) => `<button role="tab" data-s="pf-aba" data-id="${esc(uid)}" data-v="${k}" aria-selected="${pfAba === k}" aria-label="${nm}">${i}</button>`).join("")}</div>
      ${corpoAba ? corpoAba.view(uid, meu) : posts.length ? posts.map(x => htmlPost(x)).join("") : `<div class="cs-pf-vazio">${K.grade}<span>${meu ? "Nenhuma publicação ainda" : "Nada por aqui ainda"}</span></div>`}
      </div>`;
  }
  /* cantinho do perfil: Professor (libera Provas), +18 (libera Conexões) e extras (Central do Artista) */
  function perfilCanto() {
    const ad = ehAdulto(), menor = !!(SO.eu && SO.eu.menor);
    return `<div class="cs-canto">
      ${EXT.perfilCanto.map(f => { try { return f() || ""; } catch (e) { return ""; } }).join("")}
      <button class="cs-canto-b ${ehProf() ? "on" : ""}" data-s="sou-prof">${K.escola}<span>${ehProf() ? "Prof(a)" : "Sou prof(a)"}</span></button>
      ${menor ? "" : `<button class="cs-canto-b ${ad && ehSolteiro() ? "on" : ""}" data-s="adulto">${ad ? K.conexoes : K.shield}<span>${ad ? "Conexões" : "+18"}</span></button>`}</div>`;
  }
  function sheetProf() {
    const pr = (SO.eu && SO.eu.prof) || {};
    window.abrirSheet(`<div class="sheet-h"><h2>Professor(a)</h2></div>
      <form class="stack" id="cs-f-prof" novalidate>
        <label class="f" for="cs-inep">Código INEP da escola<input class="in" id="cs-inep" inputmode="numeric" maxlength="8" autocomplete="off" value="${esc(pr.inep || "")}" placeholder="8 números"></label>
        <label class="f" for="cs-pescola">Escola<input class="in" id="cs-pescola" maxlength="100" value="${esc(pr.escola || (SO.eu && SO.eu.escola) || "")}"></label>
        <button class="btn primary cs-grande">Liberar Provas</button>
        ${pr.inep ? `<button type="button" class="btn" data-s="ir-escola">${K.escola} Escola e IA</button><button type="button" class="btn ghost" data-s="prof-tirar">Remover</button>` : ""}</form>`);
  }
  async function salvarProf() {
    const inep = (($("#cs-inep") || {}).value || "").replace(/\D/g, ""), escola = (($("#cs-pescola") || {}).value || "").trim();
    if (inep.length !== 8) return toast("O código INEP tem 8 números.");
    if (escola.length < 3) return toast("Digite o nome da escola.");
    if (ofensivo(escola)) return toast("Há palavras não permitidas.");
    try {
      await fb.updateDoc(D("users", eu()), { prof: { inep, escola: escola.slice(0, 100), em: Date.now() }, escola: escola.slice(0, 100) });
      if (SO.eu) Object.assign(SO.eu, { prof: { inep, escola }, escola });
      window.fecharSheet(); SO.tab = "provas"; lembrarTab(); pintar(); window.scrollTo(0, 0);
    } catch (e) { toast(msgErro(e)); }
  }
  function sheetPessoa(uid) {
    const p = P(uid), bloq = SO.bloqueados.has(uid);
    window.abrirSheet(`<div class="sheet-h"><h2>${esc(p.nome)}</h2></div><div class="cs-menu">
      <button data-s="ver-perfil" data-id="${esc(uid)}">${K.user}<span><b>Ver perfil</b></span></button>
      ${window.CS_E2E ? `<button data-s="e2e-codigo" data-id="${esc(uid)}">${K.lock}<span><b>Código de segurança</b></span></button>` : ""}
      ${bloq ? "" : SO.seguindo.has(uid) ? `<button data-s="seguir" data-id="${esc(uid)}">${K.addUser}<span><b>Deixar de seguir</b></span></button>`
        : `<button data-s="seguir-oculto" data-id="${esc(uid)}">${K.lock}<span><b>Seguir em segredo</b></span></button>`}
      ${window.CS_FUNDO && cvPref().fix.includes([eu(), uid].sort().join("_")) ? `<button data-s="fundo-cfg" data-id="${esc([eu(), uid].sort().join("_"))}">${K.foto}<span><b>Papel de parede</b></span></button>` : ""}
      <button data-s="${bloq ? "desbloquear" : "bloquear"}" data-id="${esc(uid)}" class="${bloq ? "" : "perigo"}">${K.ban}<span><b>${bloq ? "Desbloquear" : "Bloquear"}</b></span></button>
      <button data-s="denunciar" data-tipo="perfil" data-uid="${esc(uid)}" data-id="${esc(uid)}">${K.flag}<span><b>Denunciar perfil</b></span></button>
    </div>`);
  }
  async function bloquear(uid, sim) {
    const b = fb.writeBatch(db);
    if (sim) { b.set(D("users", eu(), "bloqueados", uid), { em: TS() }); b.delete(D("users", eu(), "seguindo", uid)); b.delete(D("users", uid, "seguidores", eu())); }
    else b.delete(D("users", eu(), "bloqueados", uid));
    try { await b.commit(); window.fecharSheet(); toast(sim ? "Pessoa bloqueada." : "Pessoa desbloqueada."); } catch (e) { toast(msgErro(e)); }
  }
  /* motivos: os graves (ECA Digital e lista do STF) vêm primeiro e têm prioridade na moderação */
  const MOTIVOS = ["Exploração, abuso ou aliciamento de criança ou adolescente", "Incentivo a suicídio ou automutilação", "Discriminação ou discurso de ódio",
    "Violência contra a mulher, ameaça ou assédio", "Terrorismo ou ataque à democracia", "Tráfico de pessoas, drogas ou armas",
    "Golpe, spam ou perfil falso", "Conteúdo impróprio ou nudez", "Linguagem ofensiva", "Dados pessoais expostos", "Outro motivo"];
  const MOTIVO_GRAVE = 5, MOTIVO_OUTRO = MOTIVOS.length - 1;
  function sheetDenuncia(d) {
    SO.den = d;
    window.abrirSheet(`<div class="sheet-h"><h2>Denunciar</h2></div>
      <form class="stack" id="cs-f-den">${MOTIVOS.map((m, i) => `<label class="cs-radio"><input type="radio" name="motivo" value="${i}" ${i === MOTIVO_OUTRO ? "checked" : ""}><span>${m}</span></label>`).join("")}
      <textarea class="in" id="cs-den-tx" rows="2" maxlength="500" placeholder="Detalhes (opcional)"></textarea>
      <button class="btn primary cs-grande">Enviar denúncia</button></form>`);
  }
  async function enviarDenuncia() {
    const i = +(document.querySelector('input[name="motivo"]:checked') || { value: MOTIVO_OUTRO }).value;
    const d = SO.den || {};
    try {
      const mm = d.tipo === "mensagem" && d.chat ? (SO.msgs[d.chat] || []).find(x => x.id === d.id) : null;
      const conteudo = mm ? (mm.texto || (mm.arquivo && "[arquivo] " + mm.arquivo.nome) || (mm.fig && "[figurinha]") || "").slice(0, 2000) : "";
      await fb.addDoc(C("denuncias"), { autor: eu(), tipo: d.tipo || "", alvo: d.uid || "", id: d.id || "", chat: d.chat || "", post: d.post || "", motivo: MOTIVOS[i], grave: i <= MOTIVO_GRAVE, criancas: i === 0, estado: "nova", detalhes: $("#cs-den-tx").value.trim().slice(0, 500), ...(conteudo ? { conteudo } : {}), em: TS() });
      /* soma os pontos (com o peso de quem denunciou) para a moderação automática */
      if (window.CS_MOD) CS_MOD.pontuar(d, MOTIVOS[i]).catch(e => console.warn("pontos", e));
      window.fecharSheet(); toast("Denúncia enviada. Obrigado por ajudar a manter o FlashPapo seguro.");
      /* crianças em risco: além do FlashPapo, os canais oficiais */
      if (i === 0) window.abrirSheet(`<div class="sheet-h"><h2>Denúncia recebida</h2></div>
        <p class="cs-just">O conteúdo será analisado com prioridade e, se confirmado, removido e comunicado às autoridades. Você também pode denunciar diretamente:</p>
        <div class="cs-menu"><button data-s="link" data-v="https://new.safernet.org.br/denuncie">${K.shield}<span><b>SaferNet Brasil</b><small>Denúncia anônima de crimes contra crianças na internet</small></span></button>
        <button data-s="fechar">${K.info}<span><b>Disque 100</b><small>Direitos Humanos, 24 horas, gratuito</small></span></button>
        <button data-s="fechar">${K.info}<span><b>Polícia (190)</b><small>Em caso de perigo imediato</small></span></button></div>`);
    } catch (e) { toast(msgErro(e)); }
  }

  /* ================= Editar perfil ================= */
  function vEditar() {
    const e = SO.ed || (SO.ed = { ...SO.eu, disciplinas: [...((SO.eu || {}).disciplinas || [])] });
    if (SO.cad.usuario !== e.usuario && !SO.edIni) { SO.cad.usuario = e.usuario; SO.edIni = true; }
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Editar perfil</b></header>
      <form class="cs-pag stack" id="cs-f-editar" novalidate>
        ${campoFoto(e.foto, e.nome)}
        <label class="f" for="cs-nome"><span>Nome completo</span><input class="in" id="cs-nome" maxlength="60" value="${esc(e.nome)}"></label>
        <label class="f" for="cs-usu">Nome de usuário<span class="cs-arroba"><span>@</span><input class="in" id="cs-usu" autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(SO.cad.usuario)}"></span></label>
        <span id="cs-usu-ok" class="cs-ok" aria-live="polite"></span>
        <label class="f" for="cs-escola">Onde estuda ou trabalha<input class="in" id="cs-escola" maxlength="100" value="${esc(e.escola || "")}"></label>
        <div class="f"><span>Interesses</span>${chipsDisciplinas(e.disciplinas, "ed")}</div>
        <label class="f" for="cs-bio"><span>Sobre você</span><textarea class="in" id="cs-bio" maxlength="300" rows="3" placeholder="Conte um pouco sobre você">${esc(e.bio || "")}</textarea></label>
        ${ehAdulto() && !(SO.eu && SO.eu.menor) ? `<div class="f"><span>Relacionamento</span>
          <div class="cs-seg" role="group" aria-label="Relacionamento">${[["solteiro", "Solteiro(a)"], ["relacionamento", "Num relacionamento"]].map(([v, t]) => `<button type="button" data-s="ed-relac" data-v="${v}" aria-pressed="${(SO.eu && SO.eu.relac) === v}">${t}</button>`).join("")}</div>
          <button type="button" class="cs-link" data-s="pt-ajustes">Interesses e localização das Conexões</button></div>` : ""}
        ${erroHtml()}
        <button class="btn primary cs-grande">Salvar</button>
      </form>`;
  }
  async function salvarEdicao() {
    const e = SO.ed; e.nome = $("#cs-nome").value.trim(); e.usuario = limparUsuario($("#cs-usu").value); e.escola = $("#cs-escola").value; e.bio = $("#cs-bio").value;
    if (e.nome.length < 3) return erro("Digite o seu nome.");
    ocupar("Salvando…");
    try { await salvarPerfil(e); SO.ocupado = false; SO.ed = null; SO.edIni = false; delete SO.contagens[eu()]; toast("Perfil atualizado."); voltar(); }
    catch (x) { erro(x.msg || msgErro(x)); }
  }
  function vEditarGrupo(id) {
    const c = SO.chats.find(x => x.id === id); if (!c) return vInfoGrupo(id);
    const g = SO.eg && SO.eg.id === id ? SO.eg : (SO.eg = { id, nome: c.nome, descricao: c.descricao || "", foto: c.foto || null });
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Editar grupo</b></header>
      <form class="cs-pag stack" id="cs-f-egrupo" novalidate>
        <div class="cs-foto-campo"><label class="cs-foto-bt" for="cs-foto-in">${g.foto ? `<img src="${esc(g.foto)}" alt="">` : `<span class="cs-foto-vazia" style="background:var(--primary)">${K.grupo}</span>`}<span class="cs-foto-cam">${K.camera}</span></label>
          <input type="file" id="cs-foto-in" accept="image/*" hidden><div class="stack" style="gap:6px"><b>Foto do grupo</b>${g.foto ? `<button type="button" class="btn ghost sm" data-s="foto-tirar" style="align-self:flex-start">Remover foto</button>` : ""}</div></div>
        <label class="f" for="cs-g-nome">Nome do grupo<input class="in" id="cs-g-nome" maxlength="60" value="${esc(g.nome)}"></label>
        <label class="f" for="cs-g-desc">Descrição<textarea class="in" id="cs-g-desc" maxlength="300" rows="3">${esc(g.descricao)}</textarea></label>
        ${erroHtml()}<button class="btn primary cs-grande">Salvar</button></form>`;
  }
  async function salvarGrupo() {
    const g = SO.eg; g.nome = $("#cs-g-nome").value.trim(); g.descricao = $("#cs-g-desc").value.trim();
    if (g.nome.length < 3) return erro("Dê um nome ao grupo.");
    if (ofensivo(g.nome + " " + g.descricao)) return erro("O nome ou a descrição têm palavras não permitidas.");
    const c = SO.chats.find(x => x.id === g.id);
    const b = fb.writeBatch(db);
    b.update(D("chats", g.id), { nome: g.nome, descricao: g.descricao, foto: g.foto || null, atualizadoEm: TS() });
    if (c && c.codigo) b.set(D("convites", c.codigo), { chatId: g.id, nome: g.nome });
    try { await b.commit(); SO.eg = null; SO.erro = ""; toast("Grupo atualizado."); voltar(); } catch (e) { erro(msgErro(e)); }
  }

  /* ================= Configurações ================= */
  function tema() { try { return localStorage.getItem("cs.tema") || "auto"; } catch (e) { return "auto"; } }
  function aplicarTema(t) {
    const r = document.documentElement;
    if (t === "claro") r.dataset.theme = "light"; else if (t === "escuro") r.dataset.theme = "dark"; else delete r.dataset.theme;
    try { localStorage.setItem("cs.tema", t); } catch (e) { }
    barrasDoSistema();
  }
  /* hora, bateria e notificações sempre visíveis: ícones escuros no tema claro e claros no escuro */
  function barrasDoSistema() {
    try {
      const t = tema(), mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
      const escuro = t === "escuro" || (t === "auto" && !!(mq && mq.matches));
      const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nativo;
      if (N && N.barras) setTimeout(() => {
        let fundo = null; try { const m = (getComputedStyle(document.body).backgroundColor || "").match(/\d+(\.\d+)?/g); if (m && m.length >= 3 && (m.length < 4 || +m[3] > 0)) fundo = "#" + m.slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, "0")).join(""); } catch (e) { }
        N.barras({ escuro, ...(fundo ? { fundo } : {}) }).catch(() => { });
      }, 60);
    } catch (e) { }
  }
  aplicarTema(tema());
  try { const mq = window.matchMedia("(prefers-color-scheme: dark)"); (mq.addEventListener ? mq.addEventListener("change", barrasDoSistema) : mq.addListener(barrasDoSistema)); } catch (e) { }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(barrasDoSistema, 300); });
  setTimeout(barrasDoSistema, 1500);
  function vConfig() {
    const u = SO.user, p = SO.eu || {}, z = typeof ZOOM !== "undefined" ? ZOOM : 1, tm = tema();
    const linSw = (s, icone, t, on) => `<button class="cs-linha cs-lsw" data-s="${s}" data-v="${on ? "nao" : "sim"}" role="switch" aria-checked="${on}"><span class="cs-lic">${icone}</span><span><b>${t}</b></span><i class="cs-swv" aria-hidden="true"></i></button>`;
    const lin = (s, icone, t, sub, extra) => `<button data-s="${s}">${`<span class="cs-lic">${icone}</span>`}<span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span>${extra == null ? K.dir : extra}</button>`;
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Configurações</b></header>
      <div class="cs-pag stack cs-cfg">
        <button class="card cs-conta" data-s="conta-menu">${av(p, 56, eu())}<span><b>${esc(p.nome)}</b><small>@${esc(p.usuario)}</small></span>${K.dir}</button>
        <h2 class="cs-sec">Privacidade e segurança</h2>
        <div class="cs-menu card flat">
          <div class="cs-linha"><span class="cs-lic">${K.lock}</span><span><b>Quem pode me mandar mensagem</b>
            <span class="seg cs-seg-mini"><button data-s="priv" data-v="todos" aria-pressed="${(p.privMsg || "todos") === "todos"}">Todos</button><button data-s="priv" data-v="seguindo" aria-pressed="${p.privMsg === "seguindo"}">Só quem eu sigo</button></span></span></div>
          ${linSw("priv-on", K.olho, "Mostrar quando estou online", p.privOnline !== false)}
          ${linSw("priv-lido", K.check, "Confirmação de leitura", p.privLeitura !== false)}
          <div class="cs-linha"><span class="cs-lic">${K.user}</span><span><b>Quem vê minha foto de perfil</b>
            <span class="seg cs-seg-mini">${[["todos", "Todos"], ["seguidores", "Seguidores"], ["ninguem", "Ninguém"]].map(([v, t]) => `<button data-s="priv-foto" data-v="${v}" aria-pressed="${((p.privFoto === "seguindo" ? "seguidores" : p.privFoto) || "todos") === v}">${t}</button>`).join("")}</span></span></div>
          ${EXT.configPriv.map(f => f(p)).join("")}
          ${lin("bloqueados", K.ban, "Pessoas bloqueadas", SO.bloqueados.size ? SO.bloqueados.size + (SO.bloqueados.size === 1 ? " pessoa" : " pessoas") : "Nenhuma")}
          ${lin("dicas", K.shield, "Dicas de segurança", "")}
        </div>
        <h2 class="cs-sec">Aparência</h2>
        <div class="cs-aparencia" role="radiogroup" aria-label="Tema">${[["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([v, t]) => `<button data-s="tema" data-v="${v}" aria-pressed="${tm === v}" role="radio" aria-checked="${tm === v}"><i class="ap-${v}"><b></b><b></b><b></b></i><span>${t}</span></button>`).join("")}</div>
        <div class="cs-menu card flat">
          <div class="cs-linha"><span class="cs-lic">${K.texto}</span><span><b>Tamanho do texto</b>
            <span class="seg cs-seg-mini">${[[1, "Normal"], [1.1, "Grande"], [1.2, "Maior"]].map(([v, t]) => `<button data-a="zoom" data-v="${v}" aria-pressed="${z === v}">${t}</button>`).join("")}</span></span></div>
        </div>
        <h2 class="cs-sec">Provas</h2>
        <div class="cs-menu card flat">${lin("dados-escola", K.escola, "Dados da escola", "")}</div>
        ${EXT.configExtra.map(f => f()).join("")}
        <h2 class="cs-sec">Sobre</h2>
        <div class="cs-menu card flat">${lin("termos", K.info, "Termos de uso e privacidade", "")}${lin("conta-mais", K.gear, "Gerenciar conta", "")}</div>
        <button class="btn cs-grande cs-sair-bt" data-s="sair">${K.sair} Sair da conta</button>
      </div>`;
  }
  function sheetEmail(titulo) {
    const u = SO.user;
    window.abrirSheet(`<div class="sheet-h"><h2>${u.emailVerified ? "E-mail confirmado" : "Confirme o seu e-mail"}</h2></div>
      ${titulo ? `<p>${esc(titulo)}</p>` : ""}
      <p class="cs-just">${u.emailVerified ? `<b>${esc(u.email)}</b> confirmado.` : `O link vai para <b>${esc(u.email)}</b>. Veja também em <b>Spam</b> ou <b>Promoções</b>.`}</p>
      ${u.emailVerified ? "" : `<div class="stack"><button class="btn primary cs-grande" data-s="ja-confirmei">Já confirmei</button><button class="btn" data-s="reenviar">Enviar o link de novo</button></div>`}`);
  }
  function sheetSenha() {
    window.abrirSheet(`<div class="sheet-h"><h2>Alterar senha</h2></div>
      <form class="stack" id="cs-f-senha">
        <label class="f" for="cs-s-atual">Senha atual<input class="in" id="cs-s-atual" type="password" autocomplete="current-password"></label>
        <label class="f" for="cs-s-nova">Nova senha (mínimo 8 caracteres)<input class="in" id="cs-s-nova" type="password" autocomplete="new-password" minlength="8"></label>
        <label class="f" for="cs-s-conf">Repita a nova senha<input class="in" id="cs-s-conf" type="password" autocomplete="new-password"></label>
        <div id="cs-s-erro"></div><button class="btn primary cs-grande">Salvar nova senha</button></form>`);
  }
  async function trocarSenha() {
    const a = $("#cs-s-atual").value, n = $("#cs-s-nova").value, c = $("#cs-s-conf").value, out = $("#cs-s-erro");
    const falha = m => out.innerHTML = `<div class="notice bad">${K.info}<span>${esc(m)}</span></div>`;
    if (n.length < 8) return falha("A nova senha precisa ter pelo menos 8 caracteres.");
    if (n !== c) return falha("As duas senhas novas não são iguais.");
    try { await fb.reauthenticateWithCredential(SO.user, fb.EmailAuthProvider.credential(SO.user.email, a)); await fb.updatePassword(SO.user, n); window.fecharSheet(); toast("Senha alterada."); }
    catch (e) { falha(msgErro(e)); }
  }
  function vBloqueados() {
    const l = [...SO.bloqueados];
    return `<header class="cs-chat-h"><button class="cs-ico-bt" data-s="voltar" aria-label="Voltar">${K.back}</button><b>Pessoas bloqueadas</b></header>
      <div class="cs-pag stack">${l.length ? `<div class="cs-lista">${l.map(u => { const p = P(u); return `<div class="cs-item">${av(p, 44, u)}<span class="cs-item-t"><b>${esc(p.nome)}</b><span>${esc(p.escola || "")}</span></span><button class="btn sm" data-s="desbloquear" data-id="${esc(u)}">Desbloquear</button></div>`; }).join("")}</div>`
        : `<div class="empty"><b>Ninguém bloqueado</b><span>Quando você bloqueia alguém, a pessoa não consegue mais mandar mensagens para você.</span></div>`}</div>`;
  }
  const TXT_DICAS = `<ul class="cs-ul"><li>Nunca informe a sua senha a ninguém. A equipe do FlashPapo não pede senha.</li>
    <li>Desconfie de links e pedidos de dinheiro, mesmo de colegas. Confirme por outro meio.</li>
    <li>Não publique dados pessoais de estudantes (nomes completos, fotos, laudos, notas).</li>
    <li>Use <b>Denunciar</b> para mensagens ofensivas, assédio ou golpes, e <b>Bloquear</b> para parar de receber mensagens de alguém.</li>
    <li>Em “Quem pode me mandar mensagem”, escolha “Só quem eu sigo” para mais privacidade.</li></ul>`;
  const TXT_TERMOS = `<p class="cs-just">O FlashPapo é uma rede social brasileira para todas as idades a partir de 13 anos. Ao usar, você concorda em:</p>
    <ul class="cs-ul"><li>Tratar as pessoas com respeito. Xingamentos e qualquer forma de preconceito (racismo, LGBTfobia, capacitismo, machismo, xenofobia, intolerância religiosa) são proibidos e bloqueados automaticamente.</li>
    <li>Não publicar dados pessoais de outras pessoas, conteúdo impróprio, golpes, apostas ou links falsos (são bloqueados antes do envio).</li>
    <li>Publicar no MyFlash, no Mural e na Central do Artista só o que é seu ou o que você tem direito de usar.</li>
    <li>Contas com várias denúncias são suspensas automaticamente e podem pedir revisão ao Suporte.</li></ul>
    <p class="cs-just"><b>Menores de 18 anos.</b> Contas de 13 a 17 anos ficam protegidas: só recebem mensagens de quem seguem e não acessam Conexões. De 13 a 15 anos, a conta é vinculada a um responsável (ECA Digital). Conexões exige confirmação de maioridade, feita no próprio celular.</p>
    <p class="cs-just"><b>Privacidade.</b> O FlashPapo segue a <b>Lei Geral de Proteção de Dados</b> (LGPD, Lei 13.709/2018), o <b>Marco Civil da Internet</b> (Lei 12.965/2014), o <b>Estatuto da Criança e do Adolescente</b> (ECA, Lei 8.069/1990) e o <b>ECA Digital</b> (Lei 15.211/2025). Pela LGPD, você pode pedir informações, correção e exclusão dos seus dados, e excluir a sua conta a qualquer momento em Configurações.</p>
    <p class="cs-just"><b>Professores.</b> Recursos de provas e aulas ficam disponíveis para quem informa o código INEP da escola; as questões seguem o termo de compartilhamento próprio.</p>`;
  function sheetExcluir() {
    window.abrirSheet(`<div class="sheet-h"><h2>Excluir conta</h2></div>
      <p class="cs-just">Isso apaga o seu perfil, as suas publicações e tira você dos grupos. <b>Não dá para desfazer.</b> As mensagens que você já enviou em conversas continuam visíveis para os outros participantes.</p>
      <form class="stack" id="cs-f-excluir"><label class="f" for="cs-x-senha">Digite a sua senha para confirmar<input class="in" id="cs-x-senha" type="password" autocomplete="current-password"></label>
      <div id="cs-x-erro"></div><button class="btn cs-perigo-f cs-grande">Excluir minha conta</button></form>`);
  }
  async function excluirConta() {
    const out = $("#cs-x-erro"); const falha = m => out.innerHTML = `<div class="notice bad">${K.info}<span>${esc(m)}</span></div>`;
    const u = SO.user, uid = u.uid;
    try { await fb.reauthenticateWithCredential(u, fb.EmailAuthProvider.credential(u.email, $("#cs-x-senha").value)); }
    catch (e) { return falha(msgErro(e)); }
    out.innerHTML = `<p class="small muted">Excluindo…</p>`;
    try {
      const posts = await fb.getDocs(fb.query(C("posts"), fb.where("autor", "==", uid)));
      const postsP = await fb.getDocs(fb.query(C("postsPriv"), fb.where("autor", "==", uid))).catch(() => ({ docs: [] }));
      const seg = await fb.getDocs(C("users", uid, "seguindo"));
      const ops = [];
      for (const d of [...posts.docs, ...postsP.docs]) { const ar = d.data().arq; if (ar && EXT.midia) await EXT.midia.apagarArquivo(ar.id, "postArqs").catch(() => { }); }
      [...posts.docs, ...postsP.docs].forEach(d => { ops.push(b => b.delete(d.ref)); (d.data().imgs || []).forEach(m => { ops.push(b => b.delete(D("postImgs", m.id + "m"))); if (m.f) ops.push(b => b.delete(D("postImgs", m.id + "f"))); }); });
      seg.docs.forEach(d => { ops.push(b => b.delete(d.ref)); ops.push(b => b.delete(D("users", d.id, "seguidores", uid))); });
      for (const sub of ["leituras", "bloqueados"]) (await fb.getDocs(C("users", uid, sub))).docs.forEach(d => ops.push(b => b.delete(d.ref)));
      for (let i = 0; i < ops.length; i += 400) { const b = fb.writeBatch(db); ops.slice(i, i + 400).forEach(f => f(b)); await b.commit(); }
      for (const c of SO.chats.filter(c => c.tipo === "grupo")) {
        const adm = (c.admins || []).includes(uid), mem = (c.membros || []).filter(m => m !== uid), ad = (c.admins || []).filter(a => a !== uid);
        await fb.updateDoc(D("chats", c.id), adm ? { membros: mem, admins: ad.length ? ad : mem.slice(0, 1), atualizadoEm: TS() } : { membros: fb.arrayRemove(uid), atualizadoEm: TS() }).catch(() => { });
      }
      const b = fb.writeBatch(db);
      if (SO.eu && SO.eu.usuario) b.delete(D("usernames", SO.eu.usuario));
      b.delete(D("users", uid)); await b.commit();
      if (window.CS_CHAMADAS_SAIR) window.CS_CHAMADAS_SAIR();
      await fb.deleteUser(u);
      window.fecharSheet(); SO.tela = "boas-vindas"; toast("Sua conta foi excluída.");
    } catch (e) { falha(msgErro(e)); }
  }

  /* ================= Montagem da tela ================= */
  function vProvas() {
    const sub = [["inicio", "Assistente", K.varinha], ["banco", "Banco de questões", K.banco], ["prova", "Nova prova", K.novaProva]];
    const icX = { recursos: K.musica, vitrine: K.loja };
    const extra = EXT.provasSub, ativo = SO.provSub && extra.find(x => x.k === SO.provSub);
    const v = ativo ? ativo.view() : S.tab === "banco" ? vBanco() : S.tab === "prova" ? vProva() : S.tab === "escola" ? vEscola() : vConversa();
    return `<div class="cs-cab"><h1>Ensino</h1></div><div class="cs-sub-ic" role="tablist">${sub.map(([k, n, i]) => `<button data-tab="${k}" data-s="prov-sub" data-v="" aria-pressed="${!ativo && S.tab === k}" aria-label="${n}" title="${n}">${i}</button>`).join("")}${extra.map(x => `<button data-s="prov-sub" data-v="${x.k}" aria-pressed="${!!ativo && ativo.k === x.k}" aria-label="${esc(x.n)}" title="${esc(x.n)}">${icX[x.k] || K.mais}</button>`).join("")}</div>${v}`;
  }
  function vTela(t) {
    switch (t.v) {
      case "chat": return vChat(t.id);
      case "grupo": return vInfoGrupo(t.id);
      case "novo-grupo": return vNovoGrupo();
      case "editar-grupo": return vEditarGrupo(t.id);
      case "add-membro": return vAddMembro(t.id);
      case "perfil": return vPerfil(t.id, false);
      case "buscar": return vBuscar();
      case "post": return vPost(t.id);
      case "config": return vConfig();
      case "editar": return vEditar();
      case "bloqueados": return vBloqueados();
    }
    return EXT.views[t.v] ? EXT.views[t.v](t) : "";
  }
  const splash = () => `<div class="cs-splash"><div class="stack" style="align-items:center"><div class="cs-logo">${logoSimbolo("#fff")}</div><div class="spin"></div></div></div>`;
  function renderSocial() {
    const ae = document.activeElement, fid = ae && ae.id;
    let sel = null; try { if (fid && ae.selectionStart != null) sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) { }
    const t = topo(), perto = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
    let html, full = false, semNav = false, gate = "";
    if (SO.carregando) { html = splash(); semNav = true; }
    else if (!SO.user) { semNav = true; html = SO.tela === "criar" ? vCriar() : SO.tela === "entrar" ? vEntrar() : vBoasVindas(); }
    else if (!SO.euCarregado) { html = splash(); semNav = true; }
    else if (!SO.eu) { semNav = true; html = vPerfilInicial(); }
    else if (EXT.portao && (gate = EXT.portao())) { semNav = true; html = gate; }
    else if (t) { full = true; html = vTela(t); }
    else { abaValida(); html = EXT.tabViews[SO.tab] ? EXT.tabViews[SO.tab]() : SO.tab === "mural" ? vMural() : SO.tab === "provas" ? vProvas() : SO.tab === "perfil" ? vPerfil(eu(), true) : SO.tab === "conversas" ? vConversas() : vMural(); }
    const b = document.body;
    b.classList.add("cs-on");
    b.classList.toggle("cs-sem-nav", semNav || full);
    b.classList.toggle("cs-chatbg", !!(full && t && t.v === "chat"));
    b.classList.toggle("cs-com-compor", !!(full && t && (t.v === "chat" || t.v === "post" || t.v === "notas")));
    const nl = SO.chats.filter(naoLidas).length;
    const tabs = abas(nl);
    b.classList.toggle("cs-5abas", tabs.length > 4); b.classList.toggle("cs-6abas", tabs.length > 5); b.style.setProperty("--nabas", tabs.length);
    $("#nav").innerHTML = semNav || full ? "" : tabs.map(([k, n, i, c]) => `<button data-st="${k}" aria-label="${n}" title="${n}" ${SO.tab === k ? 'aria-current="page"' : ""}><span class="ico">${i}${c ? `<i class="cs-badge">${c > 99 ? "99+" : c}</i>` : ""}</span></button>`).join("");
    $("#who").innerHTML = "";
    /* telas de entrar/criar conta: o que já foi digitado não se perde se a tela for redesenhada */
    const digitado = !SO.user ? [...$("#main").querySelectorAll("input[id],textarea[id]")].filter(i => i.type !== "file").map(i => [i.id, i.type, i.type === "checkbox" ? i.checked : i.value]) : null;
    $("#main").innerHTML = html;
    if (digitado) digitado.forEach(([id, tp, v]) => { const n = document.getElementById(id); if (!n || n.type !== tp) return; if (tp === "checkbox") n.checked = v; else if (!n.value && v) n.value = v; });
    if (fid) { const el = document.getElementById(fid); if (el && el !== document.body) { try { el.focus({ preventScroll: true }); if (sel) el.setSelectionRange(sel[0], sel[1]); } catch (e) { } } }
    document.querySelectorAll("#cs-txt,#cs-com-tx").forEach(autosize);
    if ($("#cs-usu-ok")) atualizarChecagem();
    if (t && t.v === "chat" && perto) window.scrollTo(0, document.documentElement.scrollHeight);
    { const cAt = full && t && t.v === "chat" && SO.chats.find(c => c.id === t.id); seguroTela("chat", !!(cAt && cAt.tipo !== "grupo")); }
    observarFotos();
    EXT.depois.forEach(f => { try { f(t); } catch (e) { console.warn(e); } });
    try { document.title = nl ? `(${nl}) FlashPapo` : "FlashPapo"; } catch (e) { }
    return true;
  }
  /* abas: MyFlash · Mural · Conversas · Perfil; Provas (professor) e Conexões (+18 verificado) aparecem quando liberadas */
  const ehProf = () => !!(SO.eu && SO.eu.prof && SO.eu.prof.inep);
  const ehAdulto = () => !!(window.CS_IDADE && window.CS_IDADE.liberado());
  const ehSolteiro = () => !!(SO.eu && SO.eu.relac === "solteiro");
  const contarNotif = () => EXT.notificacoes.reduce((t, f) => { try { return t + (f.n() || 0); } catch (e) { return t; } }, 0);
  const adultoIndefinido = () => !!(window.CS_IDADE && window.CS_IDADE.estado().doc === undefined);
  function abas(nl) {
    const nn = contarNotif();
    const l = [["xflesh", "MyFlash", K.xflesh, 0]];
    if (nn || SO.tab === "notif") l.push(["notif", "Notificações", K.sino, nn]);
    l.push(["conversas", "Conversas", K.chat, nl || 0]);
    if (ehProf()) l.push(["provas", "Ensino", K.prova, 0]);
    if (ehAdulto() && ehSolteiro()) l.push(["conexoes", "Conexões", K.conexoes, 0]);
    l.push(["perfil", "Perfil", K.user, 0]);
    EXT.tabs.filter(x => !x.se || x.se()).forEach(x => l.splice(Math.min(x.pos, l.length - 1), 0, [x.k, x.n, x.i, 0]));
    return l;
  }
  function abaValida() {
    /* professores abrem o app nas Conversas */
    if (!SO.abaInicial && SO.eu) { SO.abaInicial = true; if (ehProf() && SO.tab !== "conversas") { SO.tab = "conversas"; lembrarTab(); } }
    if (SO.tab === "conexoes" && adultoIndefinido()) return;
    if (!abas().some(x => x[0] === SO.tab)) { SO.tab = ehProf() ? "conversas" : "xflesh"; lembrarTab(); }
  }
  function autosize(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 2, 140) + "px"; }
  function limparPilha() { const n = SO.pilha.length; SO.pilha = []; if (n) { try { history.go(-n); } catch (e) { } } }
  function ctxFoto() { const t = topo(); return t && t.v === "editar" ? SO.ed : t && t.v === "novo-grupo" ? SO.ng : t && t.v === "editar-grupo" ? SO.eg : SO.cad; }
  const chatAtual = () => { const t = topo(); return t && SO.chats.find(c => c.id === t.id); };

  /* ================= Toque num aviso do celular: abre a conversa ou o perfil ================= */
  { const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nativo;
    let ultAv = "";
    const abrirAviso = d => {
      if (!d || !d.id || !SO.user) return; const k = d.tipo + ":" + d.id; if (k === ultAv) return; ultAv = k; setTimeout(() => { ultAv = ""; }, 5000);
      window.fecharSheet();
      if (d.tipo === "chat") { limparPilha(); SO.tab = "conversas"; lembrarTab(); pintar(); setTimeout(() => abrirChat(d.id), 350); }
      else if (d.tipo === "perfil") { setTimeout(() => abrirTela({ v: "perfil", id: d.id }), 200); }
      else if (d.tipo === "sos" && window.CS_SOS) { CS_SOS.link(d.id); }
      else if (d.tipo === "partilha") { setTimeout(() => sheetPartilha(d.id), 300); }
      else if ((d.tipo === "oficial" || d.tipo === "vinculo") && window.CS_LEGAL) { setTimeout(() => CS_LEGAL.abrirNotificacao(d.tipo, d.id), 300); }
    };
    if (N && N.aviso) { try { N.addListener("aviso", abrirAviso); } catch (e) { } EXT.aoTrocarUsuario.push(u => { if (u) setTimeout(() => N.aviso().then(abrirAviso).catch(() => { }), 1800); }); }
  }
  /* ================= Compartilhado de outro app (link, texto): escolher a conversa ================= */
  function sheetPartilha(texto) {
    texto = String(texto || "").slice(0, 2000); if (!texto) return;
    SO.partilha = texto;
    const l = SO.chats.filter(c => c.ultima || c.tipo === "grupo").sort((a, b) => ms(b.atualizadoEm) - ms(a.atualizadoEm)).slice(0, 40);
    const fora = !!((window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Share) || navigator.share);
    window.abrirSheet(`<div class="sheet-h"><h2>Enviar para</h2>${fora ? `<button class="cs-ico-bt" data-s="part-fora" aria-label="Outros apps">${K.share}</button>` : ""}</div><p class="cs-part-tx">${esc(texto.slice(0, 160))}</p>
      <div class="cs-lista">${l.map(c => { const t = tituloChat(c); return `<button class="cs-item" data-s="part-env" data-id="${esc(c.id)}">${t.av(40)}<span class="cs-item-t"><b>${esc(t.nome)}</b></span></button>`; }).join("") || `<p class="small muted">Nenhuma conversa ainda.</p>`}</div>`);
  }
  /* ================= Puxar para o lado troca de aba ================= */
  { let x0 = 0, y0 = 0, t0 = 0, alvo = null;
    document.addEventListener("touchstart", e => { if (e.touches.length !== 1) { alvo = null; return; } const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); alvo = e.target; }, { passive: true });
    document.addEventListener("touchend", e => {
      const a = alvo; alvo = null; if (!a || !a.closest) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (x0 < 22 || x0 > window.innerWidth - 22) return; /* bordas: gesto de voltar do Android */
      if (!SO.user || !SO.eu || topo() || document.querySelector("#layer .scrim") || document.body.classList.contains("cs-com-emo")) return;
      if (a.closest("input,textarea,select,video,.xf-qc,.cs-emop,.chips,.seg,.cs-seg,.cs-aparencia,.cs-mus-cats,[data-noswipe],.cs-ch-entra,.cs-ch-tela")) return;
      for (let n = a; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return; }
      const l = abas().map(x => x[0]), i = l.indexOf(SO.tab); if (i < 0) return;
      const j = i + (dx < 0 ? 1 : -1); if (j < 0 || j >= l.length) return;
      SO.tab = l[j]; lembrarTab();
      document.body.classList.remove("cs-desl-e", "cs-desl-d"); void document.body.offsetWidth; document.body.classList.add(dx < 0 ? "cs-desl-e" : "cs-desl-d");
      setTimeout(() => document.body.classList.remove("cs-desl-e", "cs-desl-d"), 400);
      pintar(); window.scrollTo(0, 0);
    }, { passive: true });
  }
  /* ================= Segurar a conversa na lista abre: Destaque, Arquivar, Excluir ================= */
  { let cvT = null, cvXY = null, cvFez = false;
    document.addEventListener("pointerdown", e => {
      const it = e.target.closest && e.target.closest(".cs-item[data-s=abrir-chat]"); if (!it) return;
      cvFez = false; cvXY = [e.clientX, e.clientY]; clearTimeout(cvT);
      cvT = setTimeout(() => { cvT = null; cvFez = true; try { navigator.vibrate && navigator.vibrate(25); } catch (x) { } sheetConversa(it.dataset.id); }, 480);
    });
    document.addEventListener("pointermove", e => { if (cvT && cvXY && Math.hypot(e.clientX - cvXY[0], e.clientY - cvXY[1]) > 10) { clearTimeout(cvT); cvT = null; } });
    ["pointerup", "pointercancel"].forEach(n => document.addEventListener(n, () => { clearTimeout(cvT); cvT = null; }, true));
    window.addEventListener("scroll", () => { clearTimeout(cvT); cvT = null; }, true);
    document.addEventListener("click", e => { if (cvFez) { cvFez = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener("contextmenu", e => { const it = e.target.closest && e.target.closest(".cs-item[data-s=abrir-chat]"); if (it) { e.preventDefault(); clearTimeout(cvT); cvT = null; sheetConversa(it.dataset.id); } });
  }
  /* ================= Foto de perfil em tamanho grande (perfil, cabeçalho da conversa e lista de conversas) ================= */
  function fotoGrande(src, nome) {
    if (!src || document.querySelector(".cs-foto-gr")) return;
    const o = document.createElement("div"); o.className = "cs-foto-gr"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Foto");
    o.innerHTML = `<figure><img src="${esc(src)}" alt="">${nome ? `<figcaption>${esc(nome)}</figcaption>` : ""}</figure>`;
    const fechar = () => { o.classList.add("sai"); setTimeout(() => o.remove(), 160); window.removeEventListener("popstate", fechar); };
    o.addEventListener("click", fechar);
    window.addEventListener("popstate", fechar);
    document.body.appendChild(o);
  }
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest(".cs-av"); if (!a || a.closest(".cs-fl-anel")) return;
    const zona = a.closest(".cs-chat-quem, .cs-item, .cs-pf-av, .cs-m, .cs-pessoa, .cs-autor");
    const im = a.querySelector("img"); if (!zona || !im || !im.getAttribute("src")) return;
    e.stopPropagation(); e.preventDefault();
    const nomeEl = zona.querySelector("b"); fotoGrande(im.getAttribute("src"), nomeEl ? nomeEl.textContent.trim() : "");
  }, true);

  /* ================= Barra flutuante de ações (só ícones) ================= */
  const marcadas = () => { if (!SO.marc || SO.marc.uid !== eu()) SO.marc = { uid: eu(), s: new Set(lerLS("cs.marc." + eu(), [])) }; return SO.marc.s; };
  const fixadaDe = chatId => (lerLS("cs.fixm." + eu(), {}) || {})[chatId] || "";
  const FB = { el: null };
  function fecharBarra() { if (FB.el) { FB.el.remove(); FB.el = null; } document.querySelectorAll(".cs-sel-on").forEach(x => x.classList.remove("cs-sel-on")); }
  function barraFlutuante(alvo, itens) {
    fecharBarra();
    const b = document.createElement("div"); b.className = "cs-fbar"; b.setAttribute("role", "toolbar");
    b.innerHTML = itens.filter(Boolean).map(i => `<button type="button" data-s="${i.s}" ${Object.entries(i.d || {}).map(([k, x]) => `data-${k}="${esc(x)}"`).join(" ")} aria-label="${esc(i.t)}" title="${esc(i.t)}" class="${i.perigo ? "perigo" : ""}">${i.ic}</button>`).join("");
    document.body.appendChild(b); FB.el = b; if (alvo) alvo.classList.add("cs-sel-on");
    const r = alvo ? alvo.getBoundingClientRect() : { top: innerHeight / 2, bottom: innerHeight / 2, left: 0, width: innerWidth }, w = b.offsetWidth, hh = b.offsetHeight;
    let top = r.top - hh - 8; if (top < 76) top = Math.min(innerHeight - hh - 96, r.bottom + 8);
    b.style.top = Math.max(8, top) + "px"; b.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    try { navigator.vibrate && navigator.vibrate(18); } catch (e) { }
  }
  document.addEventListener("pointerdown", e => { if (FB.el && !(e.target.closest && e.target.closest(".cs-fbar"))) fecharBarra(); }, true);
  window.addEventListener("scroll", e => { if (FB.el && !(e.target && e.target.closest && e.target.closest(".cs-fbar"))) fecharBarra(); }, true);
  function barraMsg(chatId, msgId, el) {
    const m = (SO.msgs[chatId] || []).find(x => x.id === msgId); if (!m) return;
    const ok = !m.apagada && !m.cifrada, d = { chat: chatId, id: msgId };
    barraFlutuante(el, [
      ok && { s: "fb-resp", t: "Responder", ic: K.resp, d },
      ok && m.texto && { s: "fb-copiar", t: "Copiar", ic: K.copiar, d },
      ok && m.texto && { s: "fb-trad", t: "Traduzir", ic: K.traduzir, d },
      ok && (m.texto || m.link) && { s: "fb-part", t: "Compartilhar", ic: K.share, d },
      ok && { s: "fb-fixar", t: fixadaDe(chatId) === msgId ? "Desafixar" : "Fixar", ic: K.fixa, d },
      ok && { s: "fb-marcar", t: marcadas().has(chatId + "/" + msgId) ? "Desmarcar" : "Marcar", ic: K.estrela, d },
      { s: "fb-apagar", t: "Apagar", ic: K.lixo, d, perigo: true },
      { s: "fb-mais", t: "Mais", ic: K.mais, d }
    ]);
  }
  /* tradução: 1) a do próprio celular/navegador (sem internet), 2) a IA grátis (Gemini) se tiver chave, 3) serviço público de tradução */
  async function traduzir(texto, alvo) {
    texto = String(texto || "").slice(0, 2000);
    try {
      if (self.Translator && self.LanguageDetector) {
        const det = await LanguageDetector.create(), r = (await det.detect(texto))[0], de = r && r.detectedLanguage;
        if (de && de !== alvo && de !== "und") { const disp = await Translator.availability({ sourceLanguage: de, targetLanguage: alvo }); if (disp && disp !== "unavailable") { const t = await Translator.create({ sourceLanguage: de, targetLanguage: alvo }); return await t.translate(texto); } }
      }
    } catch (e) { }
    const nomes = { en: "inglês", es: "espanhol", pt: "português do Brasil" };
    let chave = ""; try { chave = (JSON.parse(localStorage.getItem("senov.ia") || "null") || {}).gemini || window.CS_IA_GEMINI || ""; } catch (e) { }
    if (chave) {
      try {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(chave), { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: `Traduza para ${nomes[alvo]}. Responda só com a tradução, sem comentários.\n\n${texto}` }] }], generationConfig: { temperature: 0 } }) });
        if (r.ok) { const j = await r.json(), t = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || "").join("").trim(); if (t) return t; }
      } catch (e) { }
    }
    const r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + alvo + "&dt=t&q=" + encodeURIComponent(texto));
    if (!r.ok) throw new Error("trad " + r.status);
    const j = await r.json(); const t = (j[0] || []).map(x => x[0] || "").join("").trim(); if (!t) throw new Error("vazio"); return t;
  }

  /* ================= Segurar a mensagem abre o menu (como no WhatsApp) ================= */
  { let lpT = null, lpXY = null, lpFez = false;
    document.addEventListener("pointerdown", e => {
      const m = e.target.closest && e.target.closest(".cs-m[data-s=msg]");
      if (!m || e.target.closest("button,a,audio,video,input,textarea,[data-s]:not(.cs-m)")) return;
      lpFez = false; lpXY = [e.clientX, e.clientY]; clearTimeout(lpT);
      lpT = setTimeout(() => { lpT = null; lpFez = true; try { navigator.vibrate && navigator.vibrate(25); } catch (x) { } const t = topo(); if (t && t.v === "chat") barraMsg(t.id, m.dataset.id, m); }, 450);
    });
    document.addEventListener("pointermove", e => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 10) { clearTimeout(lpT); lpT = null; } });
    ["pointerup", "pointercancel"].forEach(n => document.addEventListener(n, () => { clearTimeout(lpT); lpT = null; }, true));
    window.addEventListener("scroll", () => { clearTimeout(lpT); lpT = null; }, true);
    document.addEventListener("click", e => { if (lpFez) { lpFez = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest(".cs-m")) e.preventDefault(); });
  }

  /* ================= Eventos ================= */
  document.addEventListener("click", async ev => {
    const st = ev.target.closest("[data-st]");
    if (st) { SO.tab = st.dataset.st; lembrarTab(); pintar(); window.scrollTo(0, 0); return; }
    const el = ev.target.closest("[data-s]"); if (!el) return;
    const s = el.dataset.s, id = el.dataset.id, v = el.dataset.v, ok = el.dataset.ok === "1";
    switch (s) {
      case "ir": SO.tela = v; SO.erro = ""; pintar(); window.scrollTo(0, 0); break;
      case "ver-senha": { const inp = el.parentElement.querySelector("input"); const ver = inp.type === "password"; inp.type = ver ? "text" : "password"; SO.cad.verSenha = ver; el.innerHTML = ver ? K.olhoX : K.olho; el.setAttribute("aria-label", ver ? "Esconder senha" : "Mostrar senha"); break; }
      case "termos": if (window.CS_LEGAL) CS_LEGAL.verTermos(); else window.abrirSheet(`<div class="sheet-h"><h2>Termos de uso e privacidade</h2></div>${TXT_TERMOS}<button class="btn primary" data-s="fechar">Ok</button>`); break;
      case "dicas": window.abrirSheet(`<div class="sheet-h"><h2>Dicas de segurança</h2></div>${TXT_DICAS}<button class="btn primary" data-s="fechar">Ok</button>`); break;
      case "fechar": window.fecharSheet(); break;
      case "link": ev.preventDefault(); abrirLink(v); break;
      case "esqueci": esqueci(); break;
      case "sair": window.fecharSheet(); limparPilha(); SO.tela = "entrar"; SO.cad = { nome: "", email: SO.user ? SO.user.email : "", senha: "", usuario: "", escola: "", disciplinas: [], foto: null, ok: null, verSenha: false }; if (window.CS_CHAMADAS_SAIR) window.CS_CHAMADAS_SAIR(); await fb.signOut(auth); break;
      case "sug": { const i = $("#cs-usu"); if (i) i.value = v; SO.cad.usuario = v; checarUsuario(); break; }
      case "disc": { const alvo = el.dataset.alvo === "ed" ? SO.ed : SO.cad; const l = alvo.disciplinas; const k = l.indexOf(v); if (k >= 0) l.splice(k, 1); else if (l.length < 8) l.push(v); el.setAttribute("aria-pressed", String(l.includes(v))); break; }
      case "foto-tirar": ctxFoto().foto = null; pintar(); break;
      case "assistente": gravarLS("cs.assist.em." + eu(), Date.now()); SO.tab = "provas"; S.tab = "inicio"; lembrarTab(); pintar(); window.scrollTo(0, 0); break;
      case "abrir-chat": abrirChat(id); break;
      case "part-env": { const tx = SO.partilha || ""; SO.partilha = ""; window.fecharSheet(); limparPilha(); SO.tab = "conversas"; lembrarTab(); SO.rascunho[id] = tx; pintar(); setTimeout(() => { abrirChat(id); setTimeout(() => { const t = $("#cs-txt"); if (t) { t.value = tx; autosize(t); t.focus(); const f = t.closest("form"); if (f) f.classList.remove("vazio"); } }, 400); }, 200); break; }
      case "part-fora": { const tx = SO.partilha || ""; window.fecharSheet(); const Sh = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Share;
        (Sh ? Sh.share({ text: tx }) : navigator.share({ text: tx })).catch(() => { }); break; }
      case "msg-resp": window.fecharSheet(); responder(el.dataset.chat, el.dataset.id); break;
      case "pf-foto": { const pp = P(el.dataset.id); if (pp.foto) fotoGrande(pp.foto, pp.nome); break; }
      case "resp-x": { const t = topo(); if (t && SO.resp) delete SO.resp[t.id]; const b = $("#cs-resp-bar"); if (b) b.remove(); break; }
      case "resp-ir": { const alvo = document.querySelector(`#cs-msgs .cs-m[data-id="${CSS.escape(v || "")}"]`); if (alvo) { alvo.scrollIntoView({ block: "center", behavior: "smooth" }); alvo.classList.add("cs-pisca"); setTimeout(() => alvo.classList.remove("cs-pisca"), 1300); } break; }
      case "cv-ver-arq": SO.verArq = true; pintar(); window.scrollTo(0, 0); break;
      case "cv-sair-arq": SO.verArq = false; pintar(); break;
      case "cv-fixar": { const cv = cvPref(); window.fecharSheet();
        if (cv.fix.includes(id)) { cv.fix = cv.fix.filter(x => x !== id); toast("Saiu do Destaque."); }
        else { if (cv.fix.length >= 5) { toast("Até 5 conversas em Destaque. Tire uma antes."); break; } cv.fix = [...cv.fix, id]; cv.arq = cv.arq.filter(x => x !== id); toast("Em destaque."); }
        pintar(); cvSalvar(); break; }
      case "cv-arquivar": { const cv = cvPref(); window.fecharSheet();
        if (cv.arq.includes(id)) { cv.arq = cv.arq.filter(x => x !== id); toast("Conversa desarquivada."); }
        else { cv.arq = [...cv.arq, id]; cv.fix = cv.fix.filter(x => x !== id); toast("Conversa arquivada."); }
        pintar(); cvSalvar(); break; }
      case "cv-excluir": { const c = SO.chats.find(x => x.id === id); if (!c) break;
        window.abrirSheet(`<div class="sheet-h"><h2>Excluir conversa?</h2></div><div class="row"><button class="btn" data-s="fechar" style="flex:1">Cancelar</button><button class="btn cs-perigo-f" data-s="cv-excluir-ok" data-id="${esc(id)}" style="flex:1">Excluir</button></div>`); break; }
      case "cv-excluir-ok": { const cv = cvPref(); const c = SO.chats.find(x => x.id === id);
        cv.del = { ...cv.del, [id]: c ? ms(c.atualizadoEm) : Date.now() }; /* hora do servidor: não esconde mensagem nova se o relógio do celular estiver adiantado */ cv.fix = cv.fix.filter(x => x !== id); cv.arq = cv.arq.filter(x => x !== id);
        window.fecharSheet(); if (topo() && topo().id === id) voltar(); pintar(); toast("Conversa excluída."); cvSalvar(); break; }
      case "fechar-sheet": window.fecharSheet(); break;
      case "voltar": voltar(); break;
      case "novo": sheetNovo(); break;
      case "buscar-pessoas": window.fecharSheet(); SO.busca = ""; SO.resultados = null; abrirTela({ v: "buscar" }); break;
      case "amigos": window.fecharSheet(); SO.busca = ""; SO.resultados = null; abrirTela({ v: "buscar", titulo: "Amigos" }); break;
      case "sou-prof": sheetProf(); break;
      case "relac": try { await fb.updateDoc(D("users", eu()), { relac: v }); if (SO.eu) SO.eu.relac = v; window.fecharSheet(); if (v === "solteiro") { SO.tab = "conexoes"; lembrarTab(); } pintar(); } catch (e) { toast(msgErro(e)); } break;
      case "pf-aba": SO.pfAba = { ...(SO.pfAba || {}), [el.dataset.id]: el.dataset.v }; pintar(); break;
      case "perfil-qr": {
        const u = (SO.eu && SO.eu.usuario) || "", link = `https://senoveducacional.github.io/senov-provas/?u=${encodeURIComponent(u)}`;
        window.abrirSheet(`<div class="cs-qr-box"><img src="https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=10&data=${encodeURIComponent(link)}" width="220" height="220" alt="QR code do perfil"><b>@${esc(u)}</b></div>
          <div class="row"><button class="btn primary" data-s="compartilhar-perfil" style="flex:1">${K.share} Compartilhar</button></div>`); break;
      }
      case "compartilhar-perfil": {
        const u = (SO.eu && SO.eu.usuario) || "", t = `Me siga no FlashPapo: @${u} · https://senoveducacional.github.io/senov-provas/?u=${encodeURIComponent(u)}`;
        try { if (navigator.share) { await navigator.share({ title: "FlashPapo", text: t }); break; } } catch (e) { break; }
        copiar(t); toast("Copiado."); break;
      }
      case "ed-relac": try { if (!["solteiro", "relacionamento"].includes(v)) break; await fb.updateDoc(D("users", eu()), { relac: v }); if (SO.eu) SO.eu.relac = v; if (SO.ed) SO.ed.relac = v; toast("Salvo."); pintar(); } catch (e) { toast(msgErro(e)); } break;
      case "prof-tirar": try { await fb.updateDoc(D("users", eu()), { prof: null }); if (SO.eu) SO.eu.prof = null; window.fecharSheet(); pintar(); } catch (e) { toast(msgErro(e)); } break;
      case "adulto":
        if (SO.eu && SO.eu.menor) { toast("Disponível a partir dos 18 anos."); break; }
        if (ehAdulto()) {
          if (!ehSolteiro()) { window.abrirSheet(`<div class="sheet-h"><h2>Conexões</h2></div><div class="cs-menu"><button data-s="relac" data-v="solteiro">${K.cafe}<span><b>Estou solteiro(a)</b></span></button><button data-s="relac" data-v="relacionamento">${K.lock}<span><b>Estou num relacionamento</b></span></button></div>`); break; }
          SO.tab = "conexoes"; lembrarTab(); pintar(); window.scrollTo(0, 0); break;
        }
        if (window.CS_IDADE && window.CS_IDADE.verificar) window.CS_IDADE.verificar(); else toast("Tente de novo em instantes.");
        break;
      case "novo-grupo": window.fecharSheet(); SO.ng = null; SO.busca = ""; SO.resultados = null; SO.erro = ""; abrirTela({ v: "novo-grupo" }); break;
      case "entrar-codigo": sheetEntrarCodigo(); break;
      case "entrar-grupo": entrarGrupo(id, v); break;
      case "info-grupo": abrirTela({ v: "grupo", id }); break;
      case "ver-perfil": window.fecharSheet(); abrirTela({ v: "perfil", id }); break;
      case "menu-pessoa": sheetPessoa(id); break;
      case "abrir-direto": window.fecharSheet(); abrirDireto(id); break;
      case "fig-toggle": SO.figAberta = !SO.figAberta; if (SO.figAberta && document.activeElement && document.activeElement.id === "cs-txt") document.activeElement.blur(); document.body.classList.toggle("cs-com-emo", SO.figAberta); pintar(); if (SO.figAberta) setTimeout(() => window.scrollTo(0, document.documentElement.scrollHeight), 30); break;
      case "pacote": { SO.pacote = +v; const p = el.closest(".cs-figp"); if (p) p.outerHTML = painelFig(p.closest("#layer") ? "fig-post" : "fig-msg"); break; }
      case "fig-msg": { usarFig(v); const t = topo(); SO.figAberta = false; document.body.classList.remove("cs-com-emo"); pintar(); if (t) enviarMsg(t.id, { fig: v }); break; }
      case "fig-post": { usarFig(v); SO.postFig = v; const o = $("#cs-post-figsel"); if (o) o.innerHTML = `<div class="cs-figsel">${figurinha(v, 96)}<button type="button" class="btn ghost sm" data-s="fig-post-tirar">Tirar figurinha</button></div>`; const d = el.closest("details"); if (d) d.open = false; break; }
      case "fig-post-tirar": SO.postFig = null; $("#cs-post-figsel").innerHTML = ""; break;
      case "msg": { const t = topo(); if (t && !matchMedia("(pointer:coarse)").matches) barraMsg(t.id, id, el); break; }
      case "fb-resp": fecharBarra(); responder(el.dataset.chat, el.dataset.id); break;
      case "fb-copiar": { const m = (SO.msgs[el.dataset.chat] || []).find(x => x.id === el.dataset.id); fecharBarra(); if (m && m.texto) copiar(m.texto); break; }
      case "fb-part": { const m = (SO.msgs[el.dataset.chat] || []).find(x => x.id === el.dataset.id); fecharBarra(); if (m) sheetPartilha(m.texto || (m.link && m.link.u) || ""); break; }
      case "fb-mais": fecharBarra(); sheetMsg(el.dataset.chat, el.dataset.id); break;
      case "fb-fixar": { const k = "cs.fixm." + eu(), o = lerLS(k, {}); if (o[el.dataset.chat] === el.dataset.id) delete o[el.dataset.chat]; else o[el.dataset.chat] = el.dataset.id; gravarLS(k, o); fecharBarra(); pintar(); break; }
      case "fb-marcar": { const s2 = marcadas(), ch = el.dataset.chat + "/" + el.dataset.id; s2.has(ch) ? s2.delete(ch) : s2.add(ch); gravarLS("cs.marc." + eu(), [...s2].slice(-500)); fecharBarra(); pintar(); break; }
      case "fb-apagar": { const m = (SO.msgs[el.dataset.chat] || []).find(x => x.id === el.dataset.id); fecharBarra(); if (!m) break;
        const c = SO.chats.find(x => x.id === el.dataset.chat), todos = !m.apagada && !m.cifrada && (m.autor === eu() || (c && c.tipo === "grupo" && (c.admins || []).includes(eu())));
        window.abrirSheet(`<div class="sheet-h"><h2>Apagar?</h2></div><div class="row">${todos ? `<button class="btn cs-perigo-f" data-s="apagar-msg" data-chat="${esc(el.dataset.chat)}" data-id="${esc(m.id)}" style="flex:1">Para todos</button>` : ""}<button class="btn" data-s="apagar-mim" data-chat="${esc(el.dataset.chat)}" data-id="${esc(m.id)}" style="flex:1">Para mim</button></div>`); break; }
      case "fb-trad": { const b = FB.el; if (!b) break; b.classList.add("cs-fbar-tr"); b.innerHTML = [["en", "English"], ["es", "Español"], ["pt", "Português"]].map(([l, n]) => `<button type="button" data-s="fb-trad-ok" data-l="${l}" data-chat="${esc(el.dataset.chat)}" data-id="${esc(el.dataset.id)}">${n}</button>`).join(""); break; }
      case "fb-trad-ok": { const m = (SO.msgs[el.dataset.chat] || []).find(x => x.id === el.dataset.id); fecharBarra(); if (!m || !m.texto) break;
        const nomes = { en: "Inglês", es: "Espanhol", pt: "Português" }; SO.trad = SO.trad || {}; SO.trad[m.id] = { nome: nomes[el.dataset.l] }; pintar();
        traduzir(m.texto, el.dataset.l).then(t => { SO.trad[m.id] = { nome: nomes[el.dataset.l], t }; pintar(); }, e => { delete SO.trad[m.id]; pintar(); toast("Não deu para traduzir agora."); }); break; }
      case "trad-x": if (SO.trad) delete SO.trad[v]; pintar(); break;
      case "copiar": copiar(v); window.fecharSheet(); break;
      case "apagar-msg": {
        if (!ok) return pedirConfirmacao("Apagar mensagem?", "A mensagem será apagada para todos da conversa.", "Apagar", el);
        const chat = el.dataset.chat, lista = SO.msgs[chat] || [], ult = lista[lista.length - 1];
        const m = lista.find(x => x.id === id), bruta = ((SO.brutas[chat] || []).find(x => x.id === id)) || m || {};
        try {
          /* fica "Mensagem apagada" para todos; o conteúdo (texto, cifra, arquivo) sai do servidor */
          const mud = { apagada: true, por: eu() };
          Object.keys(bruta).forEach(k => { if (!["id", "autor", "em", "apagada", "por"].includes(k)) mud[k] = fb.deleteField(); });
          await fb.updateDoc(D("chats", chat, "msgs", id), mud);
          const arqId = m && ((m.arquivo && m.arquivo.id) || (m.audio && m.audio.id) || (m.unica && m.unica.id));
          if (arqId && m.autor === eu() && EXT.midia) EXT.midia.apagarArquivo(arqId).catch(() => { });
          if (ult && ult.id === id) await fb.updateDoc(D("chats", chat), { ultima: { autor: eu(), texto: "Mensagem apagada", fig: null } }).catch(() => { });
          window.fecharSheet(); toast("Apagado.");
        } catch (e) { toast(msgErro(e)); }
        break;
      }
      case "apagar-mim": ocultar(el.dataset.chat, id); window.fecharSheet(); pintarMsgs(); toast("Mensagem apagada para você."); break;
      case "denunciar": window.fecharSheet(); sheetDenuncia({ tipo: el.dataset.tipo, uid: el.dataset.uid, id, chat: el.dataset.chat, post: el.dataset.post }); break;
      case "g-cat": { if (!SO.ng) break; const i = $("#cs-g-nome"), d = $("#cs-g-desc"); if (i) SO.ng.nome = i.value; if (d) SO.ng.descricao = d.value; SO.ng.cat = SO.ng.cat === v ? "" : v; pintar(); break; }
      case "g-sug": { const i = $("#cs-g-nome"); if (i) i.value = v; if (SO.ng) SO.ng.nome = v; break; }
      case "g-add": if (SO.ng && !SO.ng.membros.includes(id)) SO.ng.membros.push(id); SO.busca = ""; SO.resultados = null; pintar(); break;
      case "g-tirar": if (SO.ng) SO.ng.membros = SO.ng.membros.filter(u => u !== v); pintar(); break;
      case "m-add": { const t = topo(); if (!t) break; try { await fb.updateDoc(D("chats", t.id), { membros: fb.arrayUnion(id), atualizadoEm: TS() }); toast(P(id).nome + " foi adicionado(a)."); } catch (e) { toast(msgErro(e)); } break; }
      case "membro": {
        const c = SO.chats.find(x => x.id === el.dataset.chat); if (!c) break;
        const souAdm = (c.admins || []).includes(eu()), ehAdm = (c.admins || []).includes(id), p = P(id);
        if (id === eu()) { abrirTela({ v: "perfil", id }); break; }
        window.abrirSheet(`<div class="sheet-h"><h2>${esc(p.nome)}</h2></div><div class="cs-menu">
          <button data-s="ver-perfil" data-id="${esc(id)}">${K.user}<span><b>Ver perfil</b></span></button>
          <button data-s="abrir-direto" data-id="${esc(id)}">${K.chat}<span><b>Mandar mensagem</b></span></button>
          ${souAdm ? `<button data-s="${ehAdm ? "tirar-admin" : "dar-admin"}" data-chat="${esc(c.id)}" data-id="${esc(id)}">${K.shield}<span><b>${ehAdm ? "Deixar de ser administrador" : "Tornar administrador"}</b></span></button>
          <button class="perigo" data-s="remover-membro" data-chat="${esc(c.id)}" data-id="${esc(id)}">${K.sair}<span><b>Remover do grupo</b></span></button>` : ""}</div>`);
        break;
      }
      case "dar-admin": case "tirar-admin": case "remover-membro": {
        if (s === "remover-membro" && !ok) return pedirConfirmacao("Remover do grupo?", `${esc(P(id).nome)} deixará de participar do grupo.`, "Remover", el);
        const ref = D("chats", el.dataset.chat);
        const up = s === "dar-admin" ? { admins: fb.arrayUnion(id) } : s === "tirar-admin" ? { admins: fb.arrayRemove(id) } : { membros: fb.arrayRemove(id), admins: fb.arrayRemove(id) };
        try { await fb.updateDoc(ref, { ...up, atualizadoEm: TS() }); window.fecharSheet(); } catch (e) { toast(msgErro(e)); }
        break;
      }
      case "editar-grupo": SO.eg = null; SO.erro = ""; abrirTela({ v: "editar-grupo", id }); break;
      case "add-membro": SO.busca = ""; SO.resultados = null; abrirTela({ v: "add-membro", id }); break;
      case "novo-codigo": {
        const c = SO.chats.find(x => x.id === id); if (!c) break;
        if (!ok) return pedirConfirmacao("Gerar novo código?", "O código atual deixa de funcionar. Quem já está no grupo continua.", "Gerar novo", el);
        const cod = novoCodigo(), b = fb.writeBatch(db);
        b.update(D("chats", id), { codigo: cod, atualizadoEm: TS() }); b.set(D("convites", cod), { chatId: id, nome: c.nome });
        if (c.codigo) b.delete(D("convites", c.codigo));
        try { await b.commit(); window.fecharSheet(); toast("Novo código: " + cod); } catch (e) { toast(msgErro(e)); }
        break;
      }
      case "compartilhar-grupo": { const c = SO.chats.find(x => x.id === id); if (c) compartilharGrupo(c); break; }
      case "sair-grupo": {
        const c = SO.chats.find(x => x.id === id); if (!c) break;
        if (!ok) return pedirConfirmacao("Sair do grupo?", "Você deixará de receber as mensagens deste grupo. Para voltar, vai precisar do código de convite.", "Sair do grupo", el);
        window.fecharSheet(); sairGrupo(c); break;
      }
      case "feed": SO.feed = v; pintar(); break;
      case "novo-post": sheetNovoPost(); break;
      /* atalho do ícone de imagem: câmera ou galeria, já dentro da nova publicação */
      case "novo-post-foto":
        if (EXT.temCameraNativa) { window.abrirSheet(`<div class="sheet-h"><h2>Foto</h2></div><div class="cs-menu cs-np-op"><button data-s="np-foto" data-v="camera">${K.camera || K.foto}<span><b>Câmera</b></span></button><button data-s="np-foto" data-v="galeria">${K.foto}<span><b>Galeria</b></span></button></div>`); break; }
        sheetNovoPost(); { const b = $("#layer [data-s=mp-fotos]"); if (b) b.click(); } break;
      case "np-foto": { sheetNovoPost(); const b = $(`#layer [data-s=mp-fotos][data-v=${v === "camera" ? "camera" : "galeria"}]`); if (b) b.click(); break; }
      case "mp-fotos": {
        /* no Android: escolher entre a galeria e a câmera do celular */
        if (EXT.temCameraNativa && !el.dataset.v) { const d = $("#cs-mp-foto"); if (d) { d.hidden = !d.hidden; break; } }
        const juntar = lista => {
          const fs = [...(lista || [])].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif)$/i.test(f.name));
          const vagas = 6 - (SO.postFotos || []).length; if (fs.length > vagas) toast("Até 6 fotos por publicação.");
          fs.slice(0, Math.max(0, vagas)).forEach(f => { const prep = prepararFotoPost(f); prep.catch(() => { }); SO.postFotos.push({ url: URL.createObjectURL(f), prep }); });
          pintarFotosCompositor(); const d = $("#cs-mp-foto"); if (d) d.hidden = true;
        };
        if (el.dataset.v === "camera") { const n = await EXT.midia_nativa("camera", { modo: "foto" }); if (n) { juntar(n); break; } }
        const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
        inp.onchange = () => juntar(inp.files);
        inp.click(); break;
      }
      case "mp-vid": { const d = $("#cs-mp-vid"); if (d) d.hidden = !d.hidden; break; }
      case "mp-arq": case "mp-gravar": case "mp-video": {
        if (!EXT.midia) break;
        const usar = f => {
          if (!f) return;
          if (f.size > 20 * 1048576) return toast("Máximo 20 MB.");
          const prep = EXT.midia.prepararArquivo(f); prep.catch(() => { });
          SO.postArq = { nome: f.name || "video.webm", prep }; pintarArqCompositor(); pintarFotosCompositor();
        };
        /* no app Android: câmera própria (CameraX) e vídeo já comprimido no aparelho */
        if (s === "mp-gravar" && EXT.midia_nativa) { const n = await EXT.midia_nativa("camera", { modo: "video", frente: true }); if (n) { usar(n[0]); break; } }
        const inp = document.createElement("input"); inp.type = "file";
        inp.accept = s === "mp-arq" ? "application/pdf,video/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods" : "video/*";
        if (s === "mp-gravar") inp.setAttribute("capture", "user");
        inp.onchange = () => { const f = (inp.files || [])[0]; if (f && s === "mp-video" && !/^video\//.test(f.type) && !/\.(mp4|webm|mov|3gp|mkv)$/i.test(f.name)) return toast("Escolha um vídeo."); usar(f); const d = $("#cs-mp-vid"); if (d) d.hidden = true; };
        inp.click(); break;
      }
      case "mp-arq-tirar": SO.postArq = null; pintarArqCompositor(); break;
      case "mp-live": SO.postLive = !SO.postLive; pintarArqCompositor(); break;
      case "mp-assistir": abrirAoVivo(v); break;
      case "mp-abrir": { const p = SO.posts.find(x => x.id === el.dataset.post); if (p && p.arq && EXT.midia) EXT.midia.abrirArquivo({ ...p.arq, col: "postArqs" }); break; }
      case "mp-tirar": { const k = +v, f = (SO.postFotos || [])[k]; if (f) { URL.revokeObjectURL(f.url); SO.postFotos.splice(k, 1); pintarFotosCompositor(); } break; }
      case "mp-fig": { const d = $("#cs-mp-figs"); if (d) d.hidden = !d.hidden; break; }
      case "mp-pub": { const d = $("#cs-mp-pessoas"); if (d) d.hidden = !d.hidden; break; }
      case "mp-pubv": {
        SO.postPub = v; document.querySelectorAll('[data-s="mp-pubv"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
        const l = $("#cs-mp-lista"); if (l) l.hidden = v !== "escolher";
        const b = $("#cs-mp-pub"); if (b) b.lastElementChild.textContent = v === "escolher" ? "Pessoas marcadas" : "Todos";
        break;
      }
      case "mp-seguidos": document.querySelectorAll(".cs-mp-pp").forEach(c => { if (SO.seguindo.has(c.value)) c.checked = true; }); break;
      case "mf-ver": verFotosPost(el.dataset.post, +v); break;
      case "mf-fechar": fecharFotos(); break;
      case "mf-salvar": if (MI.salvar) MI.salvar().catch(() => toast("Não foi possível salvar.")); break;
      case "curtir": {
        const p = SO.posts.find(x => x.id === id); if (!p) break;
        const on = (p.curtidas || []).includes(eu());
        fb.updateDoc(D(colP(id), id), { curtidas: on ? fb.arrayRemove(eu()) : fb.arrayUnion(eu()) }).catch(e => toast(msgErro(e)));
        break;
      }
      case "abrir-post": ouvirComents(id); abrirTela({ v: "post", id }); break;
      case "recompartilhar": sheetRecomp(id); break;
      case "menu-post": {
        const p = SO.posts.find(x => x.id === id); if (!p) break;
        window.abrirSheet(`<div class="sheet-h"><h2>Publicação</h2></div><div class="cs-menu">
          ${p.texto ? `<button data-s="copiar" data-v="${esc(p.texto)}">${K.copiar}<span><b>Copiar texto</b></span></button>` : ""}
          ${p.autor === eu() ? `<button class="perigo" data-s="apagar-post" data-id="${esc(id)}">${K.lixo}<span><b>Apagar publicação</b></span></button>`
            : `<button data-s="ver-perfil" data-id="${esc(p.autor)}">${K.user}<span><b>Ver perfil</b></span></button>
               <button data-s="denunciar" data-tipo="publicacao" data-uid="${esc(p.autor)}" data-id="${esc(id)}">${K.flag}<span><b>Denunciar</b></span></button>
               <button class="perigo" data-s="bloquear" data-id="${esc(p.autor)}">${K.ban}<span><b>Bloquear ${esc(P(p.autor).nome)}</b></span></button>`}</div>`);
        break;
      }
      case "apagar-post": {
        if (!ok) return pedirConfirmacao("Apagar publicação?", "A publicação e as curtidas serão apagadas.", "Apagar", el);
        try { const pp = SO.posts.find(x => x.id === id); await fb.deleteDoc(D(colP(id), id)); apagarFotosPost(pp);
          if (pp && pp.repost) fb.updateDoc(D("posts", pp.repost.id), { nRepost: fb.increment(-1) }).catch(() => { }); window.fecharSheet(); delete SO.contagens[eu()]; const t = topo(); if (t && t.v === "post") voltar(); toast("Publicação apagada."); } catch (e) { toast(msgErro(e)); }
        break;
      }
      case "apagar-com": {
        const cp = colP(el.dataset.post), b = fb.writeBatch(db); b.delete(D(cp, el.dataset.post, "comentarios", id)); b.update(D(cp, el.dataset.post), { nComent: fb.increment(-1) });
        try { await b.commit(); } catch (e) { toast(msgErro(e)); } break;
      }
      case "seguir": seguir(id); break;
      case "seguir-oculto": window.fecharSheet(); await seguir(id, true); toast("Seguindo em segredo: a pessoa não fica sabendo."); break;
      case "bloquear":
        if (!ok) return pedirConfirmacao("Bloquear " + P(id).nome + "?", "A pessoa não poderá mais mandar mensagens para você, e você deixará de ver as publicações e mensagens dela. Ela não é avisada.", "Bloquear", el);
        bloquear(id, true); break;
      case "desbloquear": bloquear(id, false); break;
      case "config": abrirTela({ v: "config" }); break;
      case "editar-perfil": SO.ed = null; SO.edIni = false; SO.erro = ""; abrirTela({ v: "editar" }); setTimeout(checarUsuario, 60); break;
      case "email": sheetEmail(); break;
      case "priv-foto": {
        const foto = (SO.eu && SO.eu.foto) || null, b = fb.writeBatch(db);
        if (v === "todos") { b.update(D("users", eu()), { foto, fotoPriv: false, privFoto: "todos" }); b.delete(D("fotos", eu())); }
        else { b.set(D("fotos", eu()), { foto, priv: v }); b.update(D("users", eu()), { foto: null, fotoPriv: !!foto, privFoto: v }); }
        SO.fotoPropria = foto;
        try { await b.commit(); toast(v === "todos" ? "Todos podem ver sua foto." : v === "seguidores" ? "Só seus seguidores veem sua foto." : "Ninguém vê sua foto."); } catch (e) { toast(msgErro(e)); }
        break;
      }
      case "aviso-mail-nao": try { localStorage.setItem("cs.avisoMail", "nao"); } catch (e) { } pintar(); break;
      case "reenviar": try { await fb.sendEmailVerification(SO.user); toast("Link enviado de novo. Veja o seu e-mail."); } catch (e) { toast(msgErro(e)); } break;
      case "ja-confirmei":
        try {
          await fb.reload(SO.user); await SO.user.getIdToken(true);
          if (SO.user.emailVerified) { window.fecharSheet(); toast("E-mail confirmado!"); if (SO.eu && inst(SO.user)) fb.updateDoc(D("users", eu()), { inst: true }).catch(() => { }); pintar(); }
          else toast("Ainda não confirmado. Toque no link que enviamos para o seu e-mail.");
        } catch (e) { toast(msgErro(e)); }
        break;
      case "senha": sheetSenha(); break;
      case "priv-on": try { const on = v === "sim"; if (!on) await fb.deleteDoc(D("presenca", eu())).catch(() => { }); await fb.updateDoc(D("users", eu()), { privOnline: on }); if (on) setTimeout(iniciarPresenca, 300); toast("Salvo."); } catch (e) { toast(msgErro(e)); } break;
      case "priv-lido": try { await fb.updateDoc(D("users", eu()), { privLeitura: v === "sim" }); toast("Salvo."); } catch (e) { toast(msgErro(e)); } break;
      case "priv-rede": try { await fb.updateDoc(D("users", eu()), { privRede: v === "nao" }); toast(v === "nao" ? "Seus seguidores e quem você segue ficaram escondidos." : "Seguidores e quem você segue aparecem no perfil."); } catch (e) { toast(msgErro(e)); } break;
      case "priv": try { await fb.updateDoc(D("users", eu()), { privMsg: v }); toast("Salvo."); } catch (e) { toast(msgErro(e)); } break;
      case "bloqueados": abrirTela({ v: "bloqueados" }); break;
      case "tema": aplicarTema(v); pintar(); break;
      case "dados-escola": limparPilha(); SO.tab = "provas"; S.tab = "escola"; lembrarTab(); pintar(); break;
      case "excluir": sheetExcluir(); break;
      case "conta-menu": window.abrirSheet(`<div class="cs-menu">
          <button data-s="editar-perfil-sh">${K.user}<span><b>Editar perfil</b></span></button>
          <button data-s="email">${K.mail}<span><b>E-mail</b></span></button>
          <button data-s="senha">${K.chave}<span><b>Alterar senha</b></span></button></div>`); break;
      case "editar-perfil-sh": window.fecharSheet(); SO.ed = null; SO.edIni = false; SO.erro = ""; abrirTela({ v: "editar" }); setTimeout(checarUsuario, 60); break;
      case "conta-mais": window.abrirSheet(`<div class="sheet-h"><h2>Gerenciar conta</h2></div><div class="cs-menu"><button class="perigo" data-s="excluir">${K.lixo}<span><b>Excluir minha conta</b></span></button></div>`); break;
      case "prov-sub": SO.provSub = v || null; pintar(); break;
      case "ir-escola": window.fecharSheet(); SO.provSub = null; try { S.tab = "escola"; localStorage.setItem("senov.tab", "escola"); } catch (e) { } SO.tab = "provas"; lembrarTab(); pintar(); window.scrollTo(0, 0); break;
      default: if (EXT.acoes[s]) EXT.acoes[s](el, ev);
    }
  });
  document.addEventListener("submit", ev => {
    const f = ev.target; if (!f.id || !f.id.startsWith("cs-f-")) return;
    ev.preventDefault();
    switch (f.id) {
      case "cs-f-criar": criarConta(); break;
      case "cs-f-entrar": entrar(); break;
      case "cs-f-perfil": concluirPerfil(); break;
      case "cs-f-prof": salvarProf(); break;
      case "cs-f-editar": salvarEdicao(); break;
      case "cs-f-grupo": criarGrupo(); break;
      case "cs-f-egrupo": salvarGrupo(); break;
      case "cs-f-codigo": procurarCodigo(); break;
      case "cs-f-post": publicar(); break;
      case "cs-f-com": comentar(f.dataset.id); break;
      case "cs-f-senha": trocarSenha(); break;
      case "cs-f-den": enviarDenuncia(); break;
      case "cs-f-excluir": excluirConta(); break;
      case "cs-f-msg": {
        const id = f.dataset.id, ta = $("#cs-txt"), t = ta.value; if (!t.trim()) return;
        ta.value = ""; SO.rascunho[id] = ""; autosize(ta); ta.focus(); if (EXT.composerFim) f.classList.add("vazio");
        (window.CS_LINK ? CS_LINK.paraMensagem(t).catch(() => null) : Promise.resolve(null))
          .then(lk => enviarMsg(id, { texto: t, ...(lk ? { link: lk } : {}) })).then(r => { if (r === false && !ta.value) { ta.value = t; SO.rascunho[id] = t; autosize(ta); } });
        break;
      }
    }
  });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && (ev.target.id === "cs-txt" || ev.target.id === "cs-com-tx")) { ev.preventDefault(); ev.target.form.requestSubmit(); }
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches('[role="button"][data-s]')) { ev.preventDefault(); ev.target.click(); }
  });
  document.addEventListener("input", ev => {
    const el = ev.target, id = el.id; if (!id || !id.startsWith("cs-")) return;
    const t = topo(), ctx = t && t.v === "editar" ? SO.ed : SO.cad;
    switch (id) {
      case "cs-filtro": SO.filtroChats = el.value; buscarPessoas(el.value); pintar(); break;
      case "cs-p-busca": case "cs-g-busca": buscarPessoas(el.value); break;
      case "cs-usu": { const l = limparUsuario(el.value); if (l !== el.value) el.value = l; SO.cad.usuario = l; checarUsuario(); break; }
      case "cs-nome": if (ctx) ctx.nome = el.value; break;
      case "cs-email": SO.cad.email = el.value; break;
      case "cs-escola": if (ctx) ctx.escola = el.value; break;
      case "cs-bio": if (SO.ed) SO.ed.bio = el.value; break;
      case "cs-g-nome": { const g = t && t.v === "editar-grupo" ? SO.eg : SO.ng; if (g) g.nome = el.value; break; }
      case "cs-g-desc": { const g = t && t.v === "editar-grupo" ? SO.eg : SO.ng; if (g) g.descricao = el.value; break; }
      case "cs-txt": if (t) SO.rascunho[t.id] = el.value; autosize(el); if (EXT.composerFim && el.form) el.form.classList.toggle("vazio", !el.value.trim()); break;
      case "cs-com-tx": if (t) SO.rascunho["c:" + t.id] = el.value; autosize(el); break;
      case "cs-cod": el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); break;
    }
  });
  document.addEventListener("input", ev => {
    if (ev.target.id === "cs-mp-filtro") { const q = semAc(ev.target.value); document.querySelectorAll(".cs-mp-ll label").forEach(l => { l.hidden = !!q && !l.dataset.n.includes(q); }); }
  });
  document.addEventListener("change", async ev => {
    const el = ev.target;
    if (el.id === "cs-foto-in" && el.files && el.files[0]) {
      try { const f = await processarFoto(el.files[0]); const c = ctxFoto(); if (c) c.foto = f; pintar(); }
      catch (e) { toast("Não foi possível usar esta imagem. Tente outra foto."); }
    }
    if (el.id === "cs-soadm") { try { await fb.updateDoc(D("chats", el.dataset.id), { soAdmins: el.checked, atualizadoEm: TS() }); } catch (e) { el.checked = !el.checked; toast(msgErro(e)); } }
  });
  const voltarOrig = window.SENOV_voltar;
  window.SENOV_voltar = function () {
    if (MI.el) { fecharFotos(); return true; }
    if ($("#layer") && $("#layer").innerHTML) { window.fecharSheet(); return true; }
    if (SO.pilha.length) { voltar(); return true; }
    if (SO.user && SO.eu && SO.tab !== "xflesh") { SO.tab = "xflesh"; lembrarTab(); pintar(); return true; }
    if (!SO.user && SO.tela !== "boas-vindas") { SO.tela = "boas-vindas"; pintar(); return true; }
    return false;
  };
  void voltarOrig;

  /* ================= Estilos ================= */
  const css = document.createElement("style");
  css.textContent = `
body.cs-on .topbar{display:none}
html:has(> body.cs-on){padding-top:0}
body.cs-on main{padding-top:calc(6px + env(safe-area-inset-top,0px))}
body.cs-sem-nav .nav{display:none}
body.cs-sem-nav .app{padding-left:0}
body.cs-sem-nav main{padding-bottom:calc(72px + var(--sab,0px))}
body.cs-com-compor main{padding-bottom:calc(96px + var(--sab,0px) + var(--kb,0px))}
body.cs-chatbg{background-image:radial-gradient(color-mix(in srgb,var(--primary) 11%,transparent) 1.2px,transparent 1.3px);background-size:22px 22px}
.cs-cab{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}
.cs-cab h1,.xf-tit,h1.cs-pf-usu{font-family:var(--display)!important;font-size:1.15rem!important;font-weight:700!important;letter-spacing:-.01em!important;line-height:1.2!important;margin:0;text-transform:none}
.cs-marca{display:flex;align-items:center;gap:10px}.cs-marca h1{margin:0}
.cs-lg{height:30px;width:auto;color:var(--ink);display:block}.cs-marca .cs-lg{height:17px}
body.cs-on .nav button{min-height:56px;padding:8px 2px}body.cs-on .nav .ico{padding:6px 16px}body.cs-on .nav button svg{width:26px;height:26px}
.cs-aparencia{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.cs-aparencia button{border:2px solid transparent;background:var(--surface);border-radius:18px;padding:10px 8px 8px;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;font:inherit;font-weight:700;color:var(--ink);box-shadow:0 1px 2px rgba(15,20,40,.06)}
.cs-aparencia button[aria-pressed="true"]{border-color:var(--primary)}
.cs-aparencia i{width:100%;aspect-ratio:1.25;border-radius:12px;display:flex;flex-direction:column;gap:5px;padding:9px;box-sizing:border-box;overflow:hidden}
.cs-aparencia i b{display:block;height:8px;border-radius:4px}.cs-aparencia i b:first-child{width:55%}.cs-aparencia i b:nth-child(2){width:85%}.cs-aparencia i b:last-child{width:70%}
.ap-claro{background:#F2F4F9;border:1px solid #D8DEEA}.ap-claro b{background:#C9D1E3}
.ap-escuro{background:#0C1120}.ap-escuro b{background:#2A3554}
.ap-auto{background:linear-gradient(135deg,#F2F4F9 50%,#0C1120 50%);border:1px solid #D8DEEA}.ap-auto b{background:linear-gradient(90deg,#C9D1E3 50%,#2A3554 50%)}
/* ---------- Perfil (contemporâneo) ---------- */
.cs-pf-usu{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.cs-pf-pag{gap:16px}
.cs-pfl{display:flex;flex-direction:column;gap:12px;padding:4px 2px 0}
.cs-cfg{gap:4px!important}
.cs-cfg .cs-menu.card{padding:2px 0;border-radius:16px}
.cs-cfg .cs-menu>button,.cs-cfg .cs-menu>.cs-linha,.cs-cfg .cs-menu>label{min-height:50px!important;padding:6px 12px!important;gap:14px!important;border-radius:0!important;font-size:.98rem}
.cs-cfg .cs-menu>*+*{border-top:1px solid color-mix(in srgb,var(--line) 70%,transparent)}
.cs-cfg .cs-menu b,.cs-cfg .cs-linha>span>b{font-weight:500!important}
.cs-cfg .cs-lic{width:32px!important;height:32px!important;border-radius:9px!important}.cs-cfg .cs-lic svg{width:18px!important;height:18px!important}
.cs-cfg .cs-sec{margin:14px 6px 4px!important;font-size:.74rem!important}
.cs-cfg .cs-conta{padding:10px 12px}.cs-cfg .cs-conta b{font-weight:600}
.cs-cfg .cs-menu .pill{flex:0 0 auto!important;width:auto!important;padding:3px 10px;font-size:.78rem}
.cs-part-tx{margin:0 4px;padding:8px 10px;border-radius:10px;background:var(--surface-2);font-size:.85rem;word-break:break-word;max-height:4.5em;overflow:hidden}
.cs-m{transition:transform .18s ease}.cs-m.cs-arrasta{transition:none}
.cs-m.cs-arrasta-ok::before{content:"↩";position:absolute;align-self:center;font-size:1.1rem;opacity:.7;margin-left:-26px}
.cs-pisca .cs-b,.cs-pisca .cs-fig{animation:csPisca 1.2s ease}@keyframes csPisca{0%,100%{filter:none}30%{filter:brightness(.82)}}
.cs-resp-bar{display:flex;align-items:center;gap:8px;margin:0 8px -2px;padding:8px 6px 8px 12px;background:var(--surface);border:1px solid var(--line);border-bottom:0;border-radius:14px 14px 0 0;position:relative;z-index:3}
.cs-resp-bar .cs-resp-q{flex:1}
.cs-resp-q{display:flex;flex-direction:column;gap:1px;min-width:0;text-align:left;border:0;border-left:3px solid var(--primary);background:color-mix(in srgb,var(--primary) 9%,transparent);border-radius:8px;padding:5px 9px;font:inherit;color:inherit;cursor:pointer;width:100%}
.cs-resp-q b{font-size:.78rem;color:var(--primary)}.cs-resp-q span{font-size:.82rem;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-m.eu .cs-resp-in{background:rgba(255,255,255,.16);border-left-color:#fff}.cs-m.eu .cs-resp-in b{color:#fff}
.cs-resp-in{margin-bottom:6px}.cs-resp-solta{max-width:220px;margin-bottom:4px}
.scrim{background:rgba(8,12,24,.26)!important}
.scrim .sheet{background:color-mix(in srgb,var(--surface) 86%,transparent)!important;-webkit-backdrop-filter:blur(20px) saturate(1.4);backdrop-filter:blur(20px) saturate(1.4);gap:6px!important;padding:6px 12px calc(12px + var(--sab,0px))!important;max-width:560px;box-shadow:0 -10px 30px rgba(0,0,0,.14)}
.scrim .sheet-h{position:sticky;top:-6px;z-index:3;background:color-mix(in srgb,var(--surface) 97%,transparent)!important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);margin:0 -12px!important;padding:10px 16px 8px!important;box-shadow:0 1px 0 color-mix(in srgb,var(--line) 70%,transparent)}
.scrim .sheet-h h2{font-size:1rem;font-weight:700}
.scrim .sheet .cs-menu>button{min-height:44px;padding:7px 8px;font-size:.95rem;border-radius:10px;gap:12px}
.scrim .sheet .cs-menu>button>svg:first-child{width:20px;height:20px}
.cs-lsw{cursor:pointer!important}.cs-lsw>span:nth-child(2){flex:1;min-width:0}
.cs-swv{width:52px;height:32px;border-radius:99px;background:var(--line);position:relative;flex:none;transition:background .2s}
.cs-swv::before{content:"";position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}
.cs-lsw[aria-checked=true] .cs-swv{background:var(--primary)}.cs-lsw[aria-checked=true] .cs-swv::before{transform:translateX(20px)}
.cs-cfg .cs-sec{margin:18px 4px 6px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700}
.cs-cfg .cs-aparencia{margin-bottom:8px}
.cs-sair-bt{margin-top:18px}
body.cs-desl-e #main>*{animation:csDeslE .28s ease-out}body.cs-desl-d #main>*{animation:csDeslD .28s ease-out}
@keyframes csDeslE{from{opacity:.25}to{opacity:1}}
@keyframes csDeslD{from{opacity:.25}to{opacity:1}}
.toast{background:var(--surface)!important;color:var(--ink)!important;border:1px solid var(--line);border-radius:999px!important;padding:11px 18px 11px 14px!important;font-weight:600!important;font-size:.92rem;display:flex;align-items:center;gap:10px;box-shadow:0 12px 32px rgba(20,18,31,.18),0 2px 6px rgba(20,18,31,.08)!important;width:max-content;line-height:1.3}
.toast::before{content:"";width:9px;height:9px;border-radius:50%;flex:none;background:linear-gradient(135deg,#FF3D7F,#B026FF 55%,#6D28FF)}
.cs-fixa{display:inline-flex;color:var(--primary)}.cs-fixa svg{width:15px;height:15px}.cs-item .cs-av.cs-arq-ic{display:grid;place-items:center;background:var(--primary-soft)!important;color:var(--primary);border-radius:50%;flex:none}.cs-item .cs-arq-ic svg{width:24px;height:24px}.cs-arq-h{display:flex;align-items:center;gap:8px;margin:2px 0 4px}.cs-arq-h b{font-size:1.1rem}.cs-item{-webkit-touch-callout:none;user-select:none}
.cs-seg{display:flex;gap:6px;flex-wrap:wrap}.cs-seg button{flex:1;min-width:120px;padding:10px 12px;border-radius:999px;border:1.5px solid var(--line);background:transparent;color:inherit;font:inherit;font-weight:600}.cs-seg button[aria-pressed=true]{border-color:var(--primary);background:var(--primary-soft);color:var(--primary)}
.cs-pf-top{display:flex;align-items:center;gap:16px}
.cs-pf-lado{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.cs-pf-lado h2{margin:0;font-size:1.02rem;font-weight:700;display:flex;align-items:flex-start;gap:5px;line-height:1.3;letter-spacing:-.005em}
.cs-pf-nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;min-width:0}
.cs-pf-lado h2>:not(.cs-pf-nm){flex:none;margin-top:2px}
.cs-pf-linha{display:flex;align-items:center;justify-content:space-between;gap:10px}
.cs-pf-cont{display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:.92rem}.cs-pf-cont svg{width:16px;height:16px}.cs-pf-cont b{color:var(--ink);font-variant-numeric:tabular-nums}
.cs-pf-qr{width:38px;height:38px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink);display:grid;place-items:center;flex:none;cursor:pointer}.cs-pf-qr svg{width:21px;height:21px}
.cs-qr-box{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0}.cs-qr-box img{border-radius:16px;background:#fff;padding:8px}
.cs-fbar{position:fixed;z-index:260;display:flex;gap:2px;padding:5px;border-radius:999px;background:color-mix(in srgb,var(--surface) 92%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);box-shadow:0 10px 30px rgba(0,0,0,.18),0 0 0 1px color-mix(in srgb,var(--line) 60%,transparent);animation:csFbar .14s ease}
.cs-fbar button{width:40px;height:40px;border:0;border-radius:50%;background:none;color:var(--ink);display:grid;place-items:center;cursor:pointer;padding:0}.cs-fbar button svg{width:20px;height:20px}
.cs-fbar button:active{background:color-mix(in srgb,var(--primary) 14%,transparent)}.cs-fbar button.perigo{color:#DC2626}
.cs-fbar.cs-fbar-tr button{width:auto;border-radius:999px;padding:0 13px;font:inherit;font-size:.86rem;font-weight:600}
@keyframes csFbar{from{opacity:0;transform:translateY(4px) scale(.96)}to{opacity:1;transform:none}}
.cs-sel-on .cs-b,.cs-sel-on.cs-nt{box-shadow:0 0 0 2px var(--primary)!important}
.cs-marcada .cs-h::before{content:"★";color:#F5A524;margin-right:3px;font-size:.8em}
.cs-trad{display:block;margin-top:5px;padding:5px 26px 5px 8px;border-radius:9px;background:color-mix(in srgb,currentColor 8%,transparent);font-size:.92rem;position:relative;white-space:pre-wrap}
.cs-trad small{display:flex;align-items:center;gap:4px;opacity:.7;font-size:.72rem;margin-bottom:1px}.cs-trad small svg{width:12px;height:12px}
.cs-trad button{position:absolute;right:2px;top:2px;border:0;background:none;color:inherit;opacity:.55;padding:3px;cursor:pointer}.cs-trad button svg{width:13px;height:13px}
.cs-fixm{display:flex;align-items:center;gap:8px;width:calc(100% + 32px);margin:0 -16px;position:sticky;top:calc(54px + env(safe-area-inset-top,0px));-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:0;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--surface) 94%,transparent);color:var(--ink);padding:7px 14px;font:inherit;font-size:.86rem;text-align:left;cursor:pointer;z-index:21}
.cs-fixm svg{width:16px;height:16px;color:var(--primary);flex:none}.cs-fixm span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-chuva{position:fixed;bottom:-50px;z-index:270;pointer-events:none;font-style:normal;animation:csChuva 2.6s cubic-bezier(.25,.6,.3,1) forwards;opacity:0}
@keyframes csChuva{0%{opacity:0;transform:translate(0,0) scale(.6)}12%{opacity:1}100%{opacity:0;transform:translate(var(--x),-92vh) scale(1.15) rotate(12deg)}}
.cs-pf-av{flex:none}.cs-pf-fotobt{border:0;padding:0;background:none;border-radius:50%;cursor:zoom-in;display:block}
.cs-foto-gr{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.86);display:grid;place-items:center;animation:csFotoIn .18s ease;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.cs-foto-gr figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:12px}.cs-foto-gr figcaption{color:#fff;font-weight:600;font-size:1rem;max-width:86vw;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-foto-gr img{width:min(86vw,420px);height:min(86vw,420px);object-fit:cover;border-radius:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);animation:csFotoZ .2s ease}
.cs-foto-gr.sai{opacity:0;transition:opacity .16s}
@keyframes csFotoIn{from{opacity:0}to{opacity:1}}@keyframes csFotoZ{from{transform:scale(.6)}to{transform:none}}.cs-pf-av .cs-fl-anel{margin:0}
.cs-pf-nums{flex:1;display:grid;grid-template-columns:repeat(3,1fr);text-align:center}
.cs-pf-nums>div{display:flex;flex-direction:column;align-items:center;gap:3px}
.cs-pf-nums b{font-family:var(--display);font-size:1.35rem;line-height:1.1;font-variant-numeric:tabular-nums;display:flex;align-items:center}
.cs-pf-nums b svg{width:18px;height:18px;opacity:.6}
.cs-pf-nums i{color:var(--muted);display:grid}.cs-pf-nums i svg{width:17px;height:17px}
.cs-pf-info{display:flex;flex-direction:column;gap:4px;min-width:0}
.cs-pf-info h2{margin:0;font-size:1.08rem;font-weight:800;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.cs-pf-info .cs-selo{width:18px;height:18px}
.cs-pf-tag,.cs-pf-esc{display:inline-flex;align-items:center;gap:5px;font-size:.84rem;color:var(--muted)}
.cs-pf-tag svg,.cs-pf-esc svg{width:15px;height:15px}
.cs-gcat{display:flex;flex-wrap:wrap;gap:6px}
.cs-gcat button{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:99px;border:1px solid var(--line,#ddd);background:var(--card,transparent);color:inherit;font:inherit;font-size:.8rem}
.cs-gcat button i{font-style:normal;font-size:1rem;line-height:1}
.cs-gcat button[aria-pressed="true"]{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 14%,transparent);font-weight:700}
.cs-pf-int{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}
.cs-pf-int span{font-size:.76rem;padding:3px 9px;border-radius:99px;background:color-mix(in srgb,var(--primary) 10%,transparent);color:var(--ink,inherit)}
.cs-pf-info .cs-bio{margin:2px 0 0;text-align:left;white-space:pre-wrap;line-height:1.4}
.cs-pf-bts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cs-pf-bts .btn{min-height:40px;padding:0 10px;font-size:.92rem;border-radius:12px;background:var(--surface-2);border-color:transparent;color:var(--ink)}
.cs-pf-bts .btn.primary{background:var(--primary);color:var(--primary-ink,#fff)}
.cs-pfl .cs-canto{justify-content:flex-start;margin-top:0}
.cs-pf-abas{display:flex;border-bottom:1px solid var(--line);margin:0 -2px}
.cs-pf-abas button{flex:1;border:0;background:none;color:var(--muted);padding:12px 0 10px;display:grid;place-items:center;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.cs-pf-abas button svg{width:22px;height:22px}
.cs-pf-abas button[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--ink)}
.cs-pf-vazio{display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--muted);padding:36px 0}.cs-pf-vazio svg{width:34px;height:34px;opacity:.6}
/* ---------- Mural mais limpo ---------- */
.cs-seg.cs-tabs-l{display:flex;gap:24px;background:none;border-radius:0;padding:0;border-bottom:1px solid var(--line);box-shadow:none}
.cs-seg.cs-tabs-l button{flex:none;background:none!important;box-shadow:none!important;border-radius:0;padding:10px 2px;min-height:0;color:var(--muted);font-weight:700;border-bottom:2.5px solid transparent;margin-bottom:-1px}
.cs-seg.cs-tabs-l button[aria-pressed="true"]{color:var(--ink);border-bottom-color:var(--primary)}
.cs-post.card{border:0;box-shadow:0 1px 2px rgba(15,20,40,.06),0 6px 18px rgba(15,20,40,.04);border-radius:20px}
.cs-post-a{border-top:0;padding-top:0;margin:0 -6px}
.cs-novo-post.card{border:0;box-shadow:0 1px 2px rgba(15,20,40,.06);border-radius:18px;padding:10px 12px}
.cs-novo-post>span:not(.cs-av){background:var(--surface-2);border-radius:999px;padding:10px 16px;font-size:.95rem}.cs-lg-bv{height:34px;margin:8px auto 0}
.cs-logo-bv{width:112px;height:112px;border-radius:34px}.cs-logo-bv svg{width:76px;height:76px}.cs-bv-marca{line-height:0;margin:6px 0 0}
@media (max-width:899px){body.cs-on #nav{grid-template-columns:repeat(var(--nabas,4),1fr);max-width:680px}}
body.cs-6abas .nav button{font-size:.62rem;padding-inline:0;letter-spacing:-.01em}body.cs-6abas .nav .ico{padding:3px 8px}
.cs-canto{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:12px}
.cs-canto-b{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:999px;padding:5px 11px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer}
.cs-canto-b svg{width:15px;height:15px}.cs-canto-b.on{color:var(--primary);border-color:color-mix(in srgb,var(--primary) 40%,var(--line))}
.cs-ico-bt{width:46px;height:46px;border-radius:50%;border:0;background:transparent;display:grid;place-items:center;cursor:pointer;color:var(--ink);flex:none;padding:0}
.cs-ico-bt:hover{background:var(--surface-2)}
.cs-ico-bt svg{width:24px;height:24px}
.cs-ico-bt.on{color:var(--primary);background:var(--primary-soft)}
.cs-ico-bt.sm{width:38px;height:38px}.cs-ico-bt.sm svg{width:18px;height:18px}
.cs-busca{display:flex;align-items:center;gap:10px;background:var(--surface-2);border-radius:14px;padding:0 14px;min-height:50px;color:var(--muted);border:1px solid transparent}
.cs-busca:focus-within{border-color:var(--primary);background:var(--surface)}
.cs-busca svg{width:20px;height:20px;flex:none}
.cs-busca input{flex:1;min-width:0;border:0;background:transparent;min-height:48px;outline:none;font-size:1.02rem;color:var(--ink)}
.cs-busca.grande{min-height:56px}
.cs-lista{display:flex;flex-direction:column;gap:2px}
.cs-item{display:flex;align-items:center;gap:14px;padding:10px 8px;border:0;background:none;text-align:left;width:100%;border-radius:16px;cursor:pointer;color:inherit;min-height:74px}
button.cs-item:hover{background:var(--surface-2)}
.cs-item .cs-quem{flex:1}
.cs-item-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.cs-item-t b{font-size:1.05rem;display:flex;align-items:center;gap:6px;min-width:0}
.cs-item-t b,.cs-item-t>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-item-t>span{color:var(--muted);font-size:.94rem;display:block}
.cs-item.nl .cs-item-t>span{color:var(--ink);font-weight:700}
.cs-item-m{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex:none;align-self:flex-start;padding-top:6px}
.cs-item-m small{color:var(--muted);font-size:.8rem}
.cs-item.nl .cs-item-m small{color:var(--primary);font-weight:700}
.cs-dot{width:12px;height:12px;border-radius:50%;background:var(--primary)}
.cs-av{border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-weight:700;font-family:var(--display);overflow:hidden;flex:none;letter-spacing:.02em;line-height:1}
.cs-av img{width:100%;height:100%;object-fit:cover;display:block}
.cs-av.grp svg{width:52%;height:52%}
.cs-av.bot{background:linear-gradient(135deg,var(--primary),#7C5CFF)}
.cs-av.bot svg{width:26px;height:26px}
.cs-selo{display:inline-flex;color:#1D9BF0;width:17px;height:17px;flex:none}
.cs-selo svg{width:100%;height:100%}
.nav .ico{position:relative}
.cs-badge{position:absolute;top:-3px;right:4px;min-width:20px;height:20px;border-radius:99px;background:var(--danger);color:#fff;font-size:.7rem;font-style:normal;display:grid;place-items:center;padding:0 5px;font-weight:800;border:2px solid var(--surface)}
.cs-fab{position:fixed;right:18px;bottom:calc(84px + var(--sab,0px));width:62px;height:62px;border-radius:20px;border:0;background:var(--primary);color:var(--primary-ink);display:grid;place-items:center;box-shadow:0 12px 26px color-mix(in srgb,var(--primary) 40%,transparent);cursor:pointer;z-index:26}
.cs-fab svg{width:28px;height:28px}
@media (min-width:900px){.cs-fab{bottom:28px;right:28px}}
.cs-menu{display:flex;flex-direction:column}
.cs-menu>button,.cs-menu>.cs-linha,.cs-menu>label{display:flex;align-items:center;gap:14px;padding:12px 10px;border:0;background:none;text-align:left;width:100%;cursor:pointer;color:inherit;border-radius:12px;min-height:62px;font-size:1rem}
.cs-menu>.cs-linha{cursor:default}
.cs-menu>button:hover{background:var(--surface-2)}
.cs-menu>*>span:not(.cs-lic):not(.cs-av){flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.cs-menu small{color:var(--muted);font-size:.86rem;font-weight:400}
.cs-menu>label>svg:first-child{width:24px;height:24px;color:var(--primary);flex:none}
.cs-menu>button>svg:first-child{width:24px;height:24px;color:var(--primary);flex:none}
.cs-menu>button>svg:last-child:not(:first-child){width:20px;height:20px;color:var(--muted);flex:none}
.cs-menu .perigo,.cs-menu .perigo svg{color:var(--danger)!important}
.card.flat.cs-menu{padding:4px}
.cs-lic{width:42px;height:42px;border-radius:13px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;flex:none}
.cs-lic svg{width:22px;height:22px}
.cs-sec{font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-family:var(--body);font-weight:700;margin-top:8px}
.cs-seg-mini{margin-top:8px;display:flex;flex-wrap:nowrap}
.cs-seg-mini button{font-size:.86rem;min-height:40px;padding:0 6px}
.cs-sub{margin-top:-6px}
.cs-sub-ic{display:flex;gap:6px;margin:-4px 0 6px;padding:4px;background:var(--surface-2);border-radius:16px}
.cs-sub-ic button{flex:1;height:42px;border:0;border-radius:12px;background:none;color:var(--muted);display:grid;place-items:center;cursor:pointer}
.cs-sub-ic button svg{width:22px;height:22px}
.cs-sub-ic button[aria-pressed="true"]{background:var(--surface);color:var(--primary);box-shadow:0 1px 4px rgba(20,18,31,.1)}
.cs-atalhos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.cs-atalhos button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px;border-radius:16px;border:1px solid var(--line);background:var(--surface);cursor:pointer;color:var(--ink);font-weight:700;font-size:.86rem;min-height:76px;text-align:center}
.cs-atalhos button svg{width:24px;height:24px;color:var(--primary)}
.cs-atalhos button:hover{background:var(--primary-soft)}
.cs-chat-h{position:sticky;top:0;z-index:22;display:flex;align-items:center;gap:4px;margin:calc(-6px - env(safe-area-inset-top,0px)) -16px 0;padding:calc(2px + env(safe-area-inset-top,0px)) 4px 2px;background:color-mix(in srgb,var(--surface) 94%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line);min-height:54px}
.cs-chat-h>b{flex:1;font-family:var(--display);font-size:1.18rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:4px}
.cs-chat-quem{flex:1;display:flex;align-items:center;gap:10px;border:0;background:none;text-align:left;cursor:pointer;min-width:0;color:inherit;padding:0}
.cs-chat-quem>span:not(.cs-av){display:flex;flex-direction:column;min-width:0}
.cs-chat-quem b{font-size:.98rem;line-height:1.2;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-chat-quem b .cs-selo{vertical-align:-2px;margin-left:4px}
.cs-chat-quem small{line-height:1.2}
.cs-chat-quem small{color:var(--muted);font-size:.78rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-msgs{display:flex;flex-direction:column;justify-content:flex-end;padding:10px 0 12px;min-height:calc(100vh - 170px)}
.cs-dia-g{display:flex;flex-direction:column}
.cs-dia{text-align:center;margin:14px 0 6px;position:sticky;top:calc(58px + env(safe-area-inset-top,0px));z-index:3;pointer-events:none}
.cs-dia span{display:inline-block;background:var(--surface);border:1px solid var(--line);padding:4px 12px;border-radius:99px;font-size:.78rem;color:var(--muted);font-weight:700;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.cs-dia span::first-letter{text-transform:uppercase}
.cs-m{display:flex;flex-direction:column;align-items:flex-start;max-width:84%;margin-top:8px;cursor:pointer;align-self:flex-start}
.cs-m.seq{margin-top:2px}
.cs-m.eu{align-self:flex-end;align-items:flex-end}
.cs-b{background:var(--surface);border-radius:4px 18px 18px 18px;padding:7px 12px 6px;box-shadow:0 1px 1.5px rgba(0,0,0,.1);display:flex;flex-direction:column;min-width:84px}
.cs-m.seq .cs-b{border-radius:18px}
.cs-b.cs-tb{display:block;min-width:0}.cs-b.cs-tb>.cs-autor{display:block}.cs-b.cs-tb .cs-tx{display:inline}
.cs-b.cs-tb>.cs-h{float:right;margin:7px -3px -5px 10px;line-height:1.3;white-space:nowrap}
.cs-b.cs-tb::after{content:"";display:block;clear:both}
.cs-m.eu .cs-b{background:var(--primary);color:var(--primary-ink);border-radius:18px 4px 18px 18px}
.cs-m.eu.seq .cs-b{border-radius:18px}
.cs-tx{white-space:pre-wrap;overflow-wrap:anywhere;font-size:1.03rem;line-height:1.42}
.cs-tq{width:15px;height:10px;margin-left:3px;vertical-align:-1px;opacity:.85}
.cs-tq.lido{width:18px;color:#34B7F1;opacity:1}
.cs-m.eu .cs-tq.lido{color:#7DD8FF}
#cs-chat-sub.on{color:#16A34A;font-weight:700}
.cs-h{align-self:flex-end;font-size:.7rem;opacity:.72;margin-top:1px;font-variant-numeric:tabular-nums}
.cs-autor{font-size:.83rem;margin-bottom:1px}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .cs-autor{filter:brightness(1.8) saturate(.85)}}
:root[data-theme="dark"] .cs-autor{filter:brightness(1.8) saturate(.85)}
.cs-fig{display:flex;flex-direction:column;align-items:inherit}
.cs-fig .cs-h{background:color-mix(in srgb,var(--surface) 88%,transparent);padding:1px 8px;border-radius:99px;color:var(--ink);opacity:1;margin-top:-6px}
.cs-m>.cs-autor{padding-left:6px}
.cs-compor{position:fixed;left:0;right:0;bottom:var(--kb,0px);z-index:25;display:flex;align-items:flex-end;gap:6px;padding:8px 10px calc(8px + var(--sab,0px));background:color-mix(in srgb,var(--bg) 94%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-top:1px solid var(--line)}
.cs-compor .in{flex:1;border-radius:24px;min-height:50px;max-height:140px;resize:none;padding:13px 16px;line-height:1.35;font-size:1.03rem}
.cs-env{width:50px;min-height:50px;height:50px;border-radius:50%;padding:0;flex:none}
.cs-env svg{width:22px;height:22px}
.cs-compor .cs-ico-bt{height:50px;width:50px}
.cs-aviso-comp{justify-content:center;align-items:center;color:var(--muted);font-size:.94rem;min-height:64px;gap:6px}
.cs-figp{position:fixed;left:0;right:0;bottom:calc(66px + var(--sab,0px));z-index:24;background:var(--surface);border-top:1px solid var(--line);padding:12px;max-height:48vh;overflow:auto;box-shadow:0 -10px 26px rgba(0,0,0,.1);border-radius:20px 20px 0 0}
.cs-figp .chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.cs-figp .chips .chip{flex:none}
#layer .cs-figp{position:static;box-shadow:none;border:0;padding:8px 0 0;max-height:none;border-radius:0}
.cs-figgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:4px}
.cs-figgrid button{border:0;background:none;border-radius:16px;padding:4px;cursor:pointer;display:grid;place-items:center}
.cs-figgrid button:hover,.cs-figgrid button:focus-visible{background:var(--surface-2)}
.fig{display:block;overflow:visible}
.cs-vazio-chat{margin:auto;text-align:center;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:10px;padding:30px;font-weight:700}
.cs-carr{display:grid;place-items:center;padding:60px}
.cs-pag{padding-top:16px}
.cs-post{display:flex;flex-direction:column;gap:10px;padding:14px 14px 8px}
.cs-post-h{display:flex;align-items:center;gap:6px}
.cs-quem{flex:1;display:flex;align-items:center;gap:12px;border:0;background:none;text-align:left;cursor:pointer;min-width:0;color:inherit;padding:0}
.cs-quem>span:not(.cs-av){display:flex;flex-direction:column;min-width:0}
.cs-quem b{display:block;font-size:.98rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-quem b .cs-selo{vertical-align:-2px;margin-left:4px}
.cs-quem small{color:var(--muted);font-size:.84rem}
.cs-post-tx{white-space:pre-wrap;overflow-wrap:anywhere;font-size:1.04rem;line-height:1.55;text-align:justify;hyphens:auto}
.cs-post-tx.corte{max-height:11em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 65%,transparent);mask-image:linear-gradient(#000 65%,transparent)}
.cs-post .cs-link{align-self:flex-start}
.cs-post-fig{display:flex;justify-content:center;padding:4px 0}
.cs-post-a{display:flex;gap:4px;border-top:1px solid var(--line);padding-top:6px}
.cs-acao{display:inline-flex;align-items:center;gap:6px;border:0;background:none;padding:8px 14px;border-radius:99px;cursor:pointer;color:var(--muted);font-weight:700;min-height:44px;font-size:.95rem}
.cs-acao svg{width:22px;height:22px}
.cs-acao:hover{background:var(--surface-2)}
.cs-acao.on{color:#E11D48}
.cs-acao.on svg{fill:#E11D48}
.cs-novo-post{display:flex;align-items:center;gap:12px;text-align:left;cursor:pointer;color:var(--muted);font-size:1rem;width:100%;padding:12px 14px}
.cs-lk{color:inherit;text-decoration:underline;word-break:break-all}
.cs-yt{position:relative;display:block;width:100%;max-width:300px;aspect-ratio:16/9;border:0;padding:0;margin:6px 0 2px;border-radius:10px;overflow:hidden;background:#000;cursor:pointer}
.cs-yt img{width:100%;height:100%;object-fit:cover;display:block}
.cs-yt-play{position:absolute;inset:0;margin:auto;width:54px;height:38px;border-radius:12px;background:rgba(220,38,38,.92);color:#fff;display:grid;place-items:center}
.cs-yt-play svg{width:22px;height:22px}
.cs-cfg .cs-menu small:not(.ver){display:none}
.cs-cfg .cs-menu>button,.cs-cfg .cs-menu>label,.cs-cfg .cs-menu>.cs-linha{min-height:52px;padding:8px 10px}
.cs-cfg .cs-menu b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.cs-on .btn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-novo-post>span:not(.cs-av){flex:1}.cs-novo-post>svg,.cs-np-foto svg{width:24px;height:24px;color:var(--primary);flex:none}
.cs-np-foto{display:grid;place-items:center;width:44px;height:44px;margin:-8px -6px -8px 0;border-radius:50%;flex:none}.cs-np-foto:active{background:var(--surface-2)}
.cs-pc-bar{display:flex;gap:6px;flex-wrap:wrap}.cs-pc-bar .btn{gap:6px}.cs-pc-bar .btn svg{width:18px;height:18px}
.cs-pc-fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}.cs-pc-fotos:empty{display:none}
.cs-pc-f{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--surface-2)}
.cs-pc-f img{width:100%;height:100%;object-fit:cover;display:block}
.cs-pc-f button{position:absolute;top:4px;right:4px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}
.cs-pc-f button svg{width:14px;height:14px}
.cs-mp-pessoas{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:14px;padding:10px}
.cs-mp-ll{display:flex;flex-direction:column;gap:2px;max-height:260px;overflow:auto}
.cs-mp-ll .cs-aceite{display:flex;align-items:center;gap:10px;padding:6px 4px}
.cs-pc-prog{height:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.cs-pc-prog i{display:block;height:100%;width:0;background:var(--primary);transition:width .3s}
.cs-post-h small svg{width:12px;height:12px;vertical-align:-1px}
.cs-pc-a{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--line);border-radius:12px;margin-bottom:6px}
.cs-pc-a svg{width:18px;height:18px;color:var(--primary);flex:none}.cs-pc-a span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-pc-a button{border:0;background:none;color:var(--muted);cursor:pointer;padding:2px;display:grid}.cs-pc-a button svg{color:var(--muted)}
.cs-pc-live svg{color:#E5484D}
.cs-live{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:var(--surface-2);margin:8px 0 2px}
.cs-live-tag{font-weight:800;font-size:.78rem;letter-spacing:.06em;color:var(--muted)}
.cs-live.on .cs-live-tag{color:#fff;background:#E5484D;padding:3px 10px;border-radius:999px;animation:csPulso 1.6s infinite}
@keyframes csPulso{50%{opacity:.6}}
.cs-parq{margin:8px 0 2px}
.cs-parq-v{position:relative;display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:14px;margin:8px 0 2px;background:#111 center/cover no-repeat;cursor:pointer}
.cs-parq-v i{position:absolute;right:8px;bottom:8px;background:rgba(0,0,0,.75);color:#fff;font-style:normal;font-size:.76rem;font-weight:700;padding:1px 7px;border-radius:6px}
.cs-pfotos{display:grid;gap:3px;border-radius:14px;overflow:hidden;margin:8px 0 2px}
.cs-pfotos.n1{grid-template-columns:1fr}.cs-pfotos.n1 .cs-pf{aspect-ratio:var(--ar,1.33);max-height:72vh}
.cs-pfotos.n2{grid-template-columns:1fr 1fr}.cs-pfotos.n2 .cs-pf{aspect-ratio:.82}
.cs-pfotos.n3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;aspect-ratio:1.4}.cs-pfotos.n3 .cs-pf:first-child{grid-row:1/3}
.cs-pfotos.n4{grid-template-columns:1fr 1fr}.cs-pfotos.n4 .cs-pf{aspect-ratio:1.2}
.cs-pf{position:relative;border:0;padding:0;margin:0;cursor:pointer;overflow:hidden;background:var(--surface-2) center/cover no-repeat;min-height:0;width:100%;display:block}
.cs-pf::before{content:"";position:absolute;inset:0;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:opacity .35s}
.cs-pf.ok::before{opacity:0}
.cs-pf img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:csfade .35s ease}
@keyframes csfade{from{opacity:0}to{opacity:1}}
.cs-pf-mais{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.45);color:#fff;font-style:normal;font-weight:800;font-size:1.6rem;z-index:1}
.cs-mfv{position:fixed;inset:0;z-index:300;background:#000;display:flex;flex-direction:column;touch-action:none;user-select:none}
.cs-mfv-top{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 8px;color:#fff;z-index:2}
.cs-mfv-top b{flex:1;text-align:center;font-size:.95rem}
.cs-mfv .cs-vbt{width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;display:grid;place-items:center;cursor:pointer}
.cs-mfv .cs-vbt svg{width:22px;height:22px}
.cs-mfv-palco{flex:1;display:grid;place-items:center;overflow:hidden}
.cs-mfv-palco img{max-width:100%;max-height:100%;object-fit:contain;transition:transform .2s ease,filter .3s;will-change:transform}
.cs-mfv-palco img.bor{filter:blur(14px)}
.cs-mfv-pts{display:flex;justify-content:center;gap:6px;padding:10px 0 calc(14px + var(--sab,0px))}
.cs-mfv-pts i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.35)}.cs-mfv-pts i.on{background:#fff}

.cs-seg button{flex:1}
.cs-com{display:flex;gap:10px;align-items:flex-start}
.cs-com-b{flex:1;min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:4px 16px 16px 16px;padding:8px 12px;display:flex;flex-direction:column;gap:2px}
.cs-com-b b{display:flex;align-items:center;gap:5px;font-size:.92rem;flex-wrap:wrap}
.cs-com-b span{white-space:pre-wrap;overflow-wrap:anywhere}
.cs-perfil{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:0 16px 18px;overflow:hidden}
.cs-nums b svg{width:20px;height:20px;opacity:.7}
.cs-perfil-capa{height:104px;margin:0 -16px;align-self:stretch;background:radial-gradient(circle at 18% 30%,rgba(255,255,255,.22) 0 22px,transparent 23px),radial-gradient(circle at 82% 70%,rgba(255,255,255,.16) 0 34px,transparent 35px),linear-gradient(120deg,var(--c),color-mix(in srgb,var(--c) 40%,#7C5CFF))}
.cs-perfil-av{margin-top:-52px}
.cs-perfil-av .cs-av{border:4px solid var(--surface);box-sizing:content-box}
.cs-perfil h1{font-size:1.5rem;display:flex;align-items:center;gap:6px;justify-content:center;flex-wrap:wrap}
.cs-perfil .cs-selo{width:22px;height:22px}
.cs-perfil .pill svg{width:14px;height:14px}
.cs-escola{display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:.94rem}
.cs-escola svg{width:18px;height:18px}
.cs-bio{max-width:52ch;line-height:1.5}
.cs-nums{display:grid;grid-template-columns:repeat(3,1fr);width:100%;max-width:400px;margin-top:8px;border-top:1px solid var(--line);padding-top:12px}
.cs-nums b{display:block;font-family:var(--display);font-size:1.35rem;font-variant-numeric:tabular-nums}
.cs-nums span{font-size:.8rem;color:var(--muted)}
.cs-perfil-bt{justify-content:center;margin-top:8px;width:100%;flex-wrap:nowrap}
.cs-perfil-bt .btn{flex:1;max-width:230px}
.cs-perfil-bt .btn svg,.cs-codigo .btn svg,.empty .btn svg,.cs-auth .btn svg,.cs-pag>.btn svg{width:20px;height:20px}
.cs-centro-chips{justify-content:center}
.cs-conta{display:flex;align-items:center;gap:14px;text-align:left;cursor:pointer;width:100%}
.cs-conta>span:not(.cs-av){flex:1;display:flex;flex-direction:column;min-width:0}
.cs-conta b{font-size:1.1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-conta small{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-menu>button>span>b,.cs-menu>.cs-linha>span>b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.cs-menu>button>span{min-width:0}
.cs-conta>svg{width:20px;height:20px;color:var(--muted)}
.cs-ghead{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.cs-ghead p{max-width:52ch}
.cs-codigo{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.cs-codigo b{display:block;font-family:var(--display);font-size:1.7rem;letter-spacing:.2em}
.cs-sw{appearance:none;-webkit-appearance:none;width:52px;height:32px;background:var(--line);border-radius:99px;position:relative;cursor:pointer;flex:none;transition:background .2s;margin:0}
.cs-sw::before{content:"";position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}
.cs-sw:checked{background:var(--primary)}
.cs-sw:checked::before{transform:translateX(20px)}
.cs-perigo,.btn.cs-perigo{color:var(--danger)}
.cs-perigo-f{background:var(--danger);color:#fff;border-color:transparent}
.cs-chip-p{display:inline-flex;align-items:center;gap:6px;padding:4px 12px 4px 4px}
.cs-auth{max-width:440px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.cs-auth h1{font-size:2.1rem}
.cs-auth .in{min-height:56px;font-size:1.06rem}
.cs-auth label.f,.cs-pag label.f{font-size:.98rem}
.cs-grande{min-height:58px;font-size:1.1rem;border-radius:16px;width:100%}
.cs-bv{align-items:center;text-align:center;justify-content:center;min-height:calc(100vh - 80px);gap:16px}
.cs-logo{width:88px;height:88px;border-radius:28px;background:linear-gradient(135deg,#FF3D7F,#B026FF 55%,#6D28FF);color:#fff;display:grid;place-items:center;box-shadow:0 18px 40px color-mix(in srgb,var(--primary) 35%,transparent);flex:none}
.cs-logo svg{width:58px;height:58px}
.cs-logo.sm{width:60px;height:60px;border-radius:19px}
.cs-logo.sm svg{width:38px;height:38px}
.cs-lema{font-size:1.15rem;color:var(--muted);max-width:28ch;line-height:1.45}
.cs-auth-bt{display:flex;flex-direction:column;gap:10px;width:100%;margin-top:8px}
.cs-figs{position:relative;height:118px;width:270px}
.cs-figs span{position:absolute;animation:cs-flutua 5s ease-in-out infinite}
.cs-figs .f1{left:0;top:14px;rotate:-10deg}.cs-figs .f2{left:94px;top:0;animation-delay:-1.6s}.cs-figs .f3{right:0;top:20px;rotate:9deg;animation-delay:-3.2s}
@keyframes cs-flutua{0%,100%{translate:0 0}50%{translate:0 -8px}}
.cs-voltar-t{align-self:flex-start;width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:var(--surface);display:grid;place-items:center;cursor:pointer;color:var(--ink);padding:0}
.cs-voltar-t svg{width:22px;height:22px}
.cs-passos{display:flex;gap:6px;max-width:160px}
.cs-passos i{height:6px;flex:1;border-radius:99px;background:var(--line)}
.cs-passos i.on{background:var(--primary)}
.cs-senha{position:relative;display:block}
.cs-senha .in{padding-right:56px}
.cs-olho{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:48px;height:48px;border:0;background:none;cursor:pointer;color:var(--muted);display:grid;place-items:center;padding:0}
.cs-olho svg{width:22px;height:22px}
.cs-aceite{display:flex;gap:12px;align-items:flex-start;font-size:.97rem;line-height:1.45;cursor:pointer}
.cs-aceite input{width:24px;height:24px;flex:none;margin-top:1px;accent-color:var(--primary)}
.cs-link{border:0;background:none;padding:0;color:var(--primary);font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:3px;font-size:inherit;text-align:inherit}
.cs-centro{text-align:center}
.cs-arroba{display:flex;align-items:center;position:relative}
.cs-arroba>span{position:absolute;left:14px;color:var(--muted);font-weight:700;font-size:1.06rem;pointer-events:none}
.cs-arroba .in{padding-left:34px}
.cs-ok{font-size:.92rem;font-weight:700;min-height:1.3em;margin-top:-6px;color:var(--muted)}
.cs-ok.sim{color:var(--ok)}.cs-ok.nao{color:var(--danger)}
.cs-foto-campo{display:flex;align-items:center;gap:16px}
.cs-foto-bt{position:relative;width:96px;height:96px;border-radius:50%;cursor:pointer;flex:none;display:block}
.cs-foto-bt img,.cs-foto-vazia{width:96px;height:96px;border-radius:50%;object-fit:cover;display:grid;place-items:center;color:#fff;font-family:var(--display);font-size:2rem;font-weight:800}
.cs-foto-vazia svg{width:44px;height:44px}
.cs-foto-cam{position:absolute;right:-2px;bottom:-2px;width:38px;height:38px;border-radius:50%;background:var(--primary);color:#fff;display:grid;place-items:center;border:3px solid var(--bg)}
.cs-foto-cam svg{width:18px;height:18px}
.cs-radio{display:flex;gap:12px;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:14px;cursor:pointer;min-height:52px}
.cs-radio input{width:22px;height:22px;accent-color:var(--primary);flex:none;margin:0}
.cs-radio:has(input:checked){border-color:var(--primary);background:var(--primary-soft)}
.cs-det summary{cursor:pointer;display:flex;align-items:center;gap:8px;font-weight:700;color:var(--primary);list-style:none;min-height:46px}
.cs-det summary::-webkit-details-marker{display:none}
.cs-det summary svg{width:22px;height:22px}
.cs-figsel{display:flex;align-items:center;gap:12px}
.cs-ul{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px;text-align:justify;hyphens:auto}
.cs-just{text-align:justify;hyphens:auto}
.cs-aviso-mail .btn{min-height:34px}
.cs-splash{min-height:70vh;display:grid;place-items:center}
.cs-repost-h{display:flex;align-items:center;gap:8px}.cs-repost-h .cs-quem{flex:1;min-width:0}
.cs-repost-h .cs-quem span{font-size:.92rem}.cs-repost-h small{display:block}
.cs-repost-h .cs-rp-l{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}.cs-repost-h .cs-rp-l b{display:inline;color:var(--text,inherit)}
.cs-post-emb{border:1px solid var(--line);border-radius:14px;padding:10px;margin-top:8px}
.cs-post-emb .cs-post-in{display:flex;flex-direction:column;gap:8px}
.cs-repost-x{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:.9rem}.cs-repost-x svg{width:18px;height:18px}
.cs-recomp-prev{max-height:40vh;overflow:auto}
.sheet-h h2 svg{width:22px;height:22px;vertical-align:-3px}
.cs-mp-vid{display:flex;gap:8px;flex-wrap:wrap}
.cs-m{-webkit-touch-callout:none}
.cs-b.cs-apagada .cs-tx{font-style:italic;color:var(--muted);display:inline-flex;align-items:center;gap:6px}
.cs-b.cs-apagada .cs-tx svg{width:15px;height:15px;flex:none}
.cs-m.eu .cs-b.cs-apagada .cs-tx{color:inherit;opacity:.85}
.cs-cod-in{font-family:var(--display);font-size:1.5rem!important;letter-spacing:.3em;text-transform:uppercase;text-align:center}
.cs-sug{margin-top:-4px}
.empty .fig{margin-bottom:-4px}
`;
  document.head.appendChild(css);

  window.SOCIAL = { render: renderSocial, ext: EXT,
    _: { responder, prevMsg, sheetPartilha, barraFlutuante, fecharBarra, barraMsg, traduzir, SO, fb, db, D, C, TS, K, ic, esc, P, av, avGrupo, eu, pintar, abrirTela, voltar, topo, enviarMsg, ofensivo, toast, figurinha, msgErro, semAc, corDe, copiar, tituloChat, horaCurta, tempoPost, pintarMsgs, ms, dadosDe, abrirChat, abrirDireto, seloHtml, processarFoto, contatosOrdenados, contarConversa, garantirDireto, seguroTela, reduzir, abrirImagem, abrirLink, ytId, prepararFotoPost, baixarFotoPost, verFotos, MI_guardar, tinyOk, itemPessoa, seguir, pub, reabrirMsgs, ehProf, ehAdulto, lembrarTab, idadeDe } };
})();
