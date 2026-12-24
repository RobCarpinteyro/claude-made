// Taller del salón (versión pública): el salón tipo editable, en compu y en Meta Quest (WebXR).
// Sin datos de clientes. Lo armado se guarda solo en este equipo (localStorage).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { createTaller } from './taller.js?v=1798125411';

const $ = id => document.getElementById(id);
const V3 = $('v3'), canvas = $('c3');

const R = new THREE.WebGLRenderer({ canvas, antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.ACESFilmicToneMapping;
R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor');
const S = new THREE.Scene(); S.background = new THREE.Color(0x04070d);
const C = new THREE.PerspectiveCamera(58, 1, .05, 300);
const rig = new THREE.Group(); rig.add(C); S.add(rig);
const VER = '24 dic 9:45 am'; { const e = document.getElementById('ver'); if (e) e.textContent = 'versión ' + VER; }
const O = new OrbitControls(C, canvas); O.enableDamping = true; O.dampingFactor = .08; O.enablePan = false;
S.add(new THREE.HemisphereLight(0xcfe8ff, 0x0a1020, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(6, 12, 8); S.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ color: 0x0b1622, roughness: .8 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; S.add(ground);
const world = new THREE.Group(); S.add(world);

function label(draw, w, h, pxW) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pxW, pxW * h / w), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.userData.redraw = fn => { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; }; return m; }

const taller = createTaller({ world, C, O, canvas, label, V3, R });
let view;
document.fonts.ready.then(() => { view = taller.enter('publico'); C.position.set(...view.cam); O.target.set(...view.tgt); O.update(); });

// ---------- panel de mano (Quest): traslúcido, con botón señalado iluminado y teclado para medidas ----------
const PW = 1024, PH = 860; let movPaso = .5, multiZ = false, recent = [], BTN = [], hoverIdx = -1, mode = 'main', pad = null, msg = '', bk = 'img', lastLuz = '#7fd8ff'; const thumbs = new Map();
// ventana flotante: te sigue a donde volteas, la mueves jalando la barra de arriba, la fijas en un lugar o la cierras (A o X la vuelve a abrir)
let win = (() => { try { return JSON.parse(localStorage.getItem('mpp_taller_win3')) || null; } catch { return null; } })() || { dist: .5, h: -.2, yaw: 0, k: .8, follow: true };
win.dist = Math.min(.9, Math.max(.35, win.dist || .5)); if (Math.abs(win.h) > .5) win.h = -.2;
const saveWin = () => localStorage.setItem('mpp_taller_win3', JSON.stringify(win));
const panel = label(() => {}, PW, PH, .6); panel.material.opacity = .95; panel.material.depthWrite = false; panel.renderOrder = 30; panel.material.depthTest = false; panel.visible = false; rig.add(panel);
// barra de arriba: jalar para mover, botón de fijar o seguir, y cerrar
const BW = 1024, BH = 96, bar = label(() => {}, BW, BH, .6); bar.position.set(0, .6 * PH / PW / 2 + .6 * BH / BW / 2 + .008, 0); bar.renderOrder = 31; bar.material.depthTest = false; panel.add(bar);
function drawBar(hov) { bar.userData.redraw(g => { const r = (x, y, w, h, rr) => { g.beginPath(); g.roundRect(x, y, w, h, rr); };
  g.fillStyle = 'rgba(14,22,32,.92)'; r(0, 0, BW, BH, 30); g.fill(); g.strokeStyle = 'rgba(94,231,255,.5)'; g.lineWidth = 3; g.stroke();
  [['mover', 0, 640, '⠿  Jala aquí para mover'], ['fijar', 650, 230, win.follow ? 'Me sigue' : 'Fija'], ['cerrar', 890, 134, '✕']].forEach(([k, x, w, t]) => {
    g.fillStyle = hov === k ? 'rgba(255,211,107,.35)' : k === 'fijar' && !win.follow ? 'rgba(94,231,255,.3)' : 'rgba(255,255,255,.06)'; r(x + 8, 10, w - 16, BH - 20, 24); g.fill();
    g.fillStyle = '#fff'; g.font = '700 40px Archivo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, BH / 2 + 2); }); }); }
const barAt = uv => { const x = uv.x * BW; return x < 640 ? 'mover' : x < 880 ? 'fijar' : 'cerrar'; };
const head = new THREE.Vector3(), hdir = new THREE.Vector3(), tgt = new THREE.Vector3(), tmpV = new THREE.Vector3();
// C es hija del rig: three le copia la pose local de la cabeza (getCamera() perdía la posición del rig)
function headInRig() { head.copy(C.position); hdir.set(0, 0, -1).applyQuaternion(C.quaternion); hdir.y = 0; if (hdir.lengthSq() < 1e-6) hdir.set(0, 0, -1); hdir.normalize(); }
function winTarget(out) { const a = Math.atan2(hdir.x, hdir.z) + win.yaw; return out.set(head.x + Math.sin(a) * win.dist, head.y + win.h, head.z + Math.cos(a) * win.dist); }
function faceHead() { panel.scale.setScalar(win.k); const hw = rig.localToWorld(head.clone()); panel.lookAt(hw); }
let following = false, grab = null;
let openFrames = 0;
function winFrame(dt) { if (openFrames > 0) { openFrames--; headInRig(); if (head.lengthSq() > 0) { winTarget(panel.position); faceHead(); panel.visible = true; if (openFrames === 0) drawPanel(); } return; } if (!panel.visible) return; headInRig();
  if (grab) { aim(grab.st); const p = grab.st.rc.ray.at(grab.d, tmpV); rig.worldToLocal(p); panel.position.copy(p).sub(grab.off); faceHead(); return; }
  if (!win.follow) { if (panel.position.distanceTo(head) > 1.5) winOpen(); else faceHead(); return; }
  winTarget(tgt); const off = tmpV.copy(panel.position).sub(head); off.y = 0; const a = Math.atan2(off.x, off.z), b = Math.atan2(hdir.x, hdir.z) + win.yaw; let da = Math.abs(a - b) % (2 * Math.PI); if (da > Math.PI) da = 2 * Math.PI - da;
  if (da > .5 || Math.abs(off.length() - win.dist) > .25 || Math.abs(panel.position.y - tgt.y) > .3) following = true;
  if (following) { panel.position.lerp(tgt, Math.min(1, dt * 4)); if (panel.position.distanceTo(tgt) < .03) following = false; } faceHead(); }
function winOpen() { headInRig(); winTarget(panel.position); faceHead(); panel.visible = true; drawPanel(); }
function winDrop() { headInRig(); const off = tmpV.copy(panel.position).sub(head); win.h = Math.round(off.y * 100) / 100; off.y = 0; win.dist = Math.max(.35, Math.min(3, off.length())); win.yaw = Math.atan2(off.x, off.z) - Math.atan2(hdir.x, hdir.z); saveWin(); }
const adjWin = (k, v) => () => { if (k === 'k') win.k = Math.max(.6, Math.min(2.2, Math.round((win.k + v) * 10) / 10)); else win[k] = Math.round((win[k] + v) * 100) / 100; if (k === 'dist') win.dist = Math.max(.35, Math.min(3, win.dist)); saveWin(); winOpen(); };

const T = { w: 'Ancho', h: 'Alto', d: 'Fondo' };
const fmt = v => taller.unit === 100 ? `${Math.round(v * 100)} cm` : `${Math.round(v * 100) / 100} m`;
let carrier = null; // la pieza nueva o la que traes sigue la punta del láser derecho hasta que jalas el gatillo
const carry = () => { const st = ctrls.find(c => c.hand === 'right') || ctrls.find(c => c.hand !== 'left') || ctrls[0]; if (st && taller.xrCarry()) carrier = st; };
const add = type => { const b = document.querySelector(`[data-add="${type}"]`); if (b) { b.click(); carry(); } };
const openPad = (target, k) => { const it = taller.selected; if (target === 'piece' && !it) return; mode = 'pad'; pad = { target, k, buf: '' }; };
function layout() { const r = taller.room, it = taller.selected, L = [];
  const row = (y, items, h = 84) => { const n = items.length, bw = (PW - 64 - (n - 1) * 10) / n; items.forEach(([txt, fn, on, sw], k) => L.push({ x: 32 + k * (bw + 10), y, w: bw, h, txt, fn, on, sw })); };
  if (mode === 'main') {
    L.push({ x: 232, y: 82, w: 210, h: 56, txt: 'Ventana ›', fn: () => { mode = 'menu'; }, on: false }, { x: 452, y: 82, w: 222, h: 56, txt: 'Moverte ›', fn: () => { mode = 'mover'; }, on: false });
    L.push({ x: PW - 32 - 430, y: 14, w: 200, h: 62, txt: '↶ Deshacer', fn: () => { taller.undo(); carrier = null; }, on: false },
      { x: PW - 32 - 210, y: 14, w: 100, h: 62, txt: 'm', fn: () => taller.setUnit(1), on: taller.unit === 1 },
      { x: PW - 32 - 100, y: 14, w: 100, h: 62, txt: 'cm', fn: () => taller.setUnit(100), on: taller.unit === 100 });
    // datos del salón: chiquitos arriba; se editan tocándolos
    if (r) [['w', '↔'], ['d', '↕'], ['h', '⇡']].forEach(([k, s], i) => L.push({ x: 32 + i * 176, y: 14, w: 168, h: 62, txt: `${s} ${fmt(r[k])}`, sm: true, fn: () => openPad('room', k), on: false }));
    L.push({ head: 'Agregar', y: 128 }, { x: PW - 32 - 300, y: 82, w: 300, h: 56, txt: 'Mesas y capas ›', fn: () => { mode = 'mesas'; } });
    row(146, [['Pantalla', () => add('pantalla')], ['LED', () => add('led')], ['Mampara', () => add('mampara')], ['Módulo', () => add('modulo')], ['Truss', () => add('truss')], ['Personas ›', () => { mode = 'pers'; }]]);
    row(240, [['Tarima', () => add('tarima')], ['Mesa red.', () => add('redonda')], ['Silla', () => add('silla')], ['Vacío', () => add('vacio')], ['Luces ›', () => { mode = 'luces'; }], ['Agentes secretos ›', () => { mode = 'escAg'; }]]);
    const n = taller.multiCount; L.push({ head: n > 1 ? `${n} piezas elegidas` : it ? `Pieza: ${it.type === 'vacio' ? 'espacio vacío (acceso)' : it.type}${taller.grouped ? ' (en grupo)' : ''}` : taller.multiMode ? 'Toca las piezas que quieras juntar' : 'Pieza: apunta a una y jala el gatillo', y: 376 });
    if (it) { if (['hombre', 'mujer', 'polar', 'polarM'].includes(it.type)) row(394, [[`Estatura ${fmt(it.h)}`, () => openPad('piece', 'h')]]); else if (it.type === 'truss') { const k = it.eje === 'y' ? 'h' : 'w'; row(394, [[`Largo ${fmt(it[k])}`, () => openPad('piece', k)], [`Inclinar ${it.tz || 0}°`, () => { mode = 'pad'; pad = { target: 'tang', k: 'tz', n: 'Inclinar el truss', buf: '' }; }], [`Rodar ${it.tx || 0}°`, () => { mode = 'pad'; pad = { target: 'tang', k: 'tx', n: 'Rodar el truss sobre su eje', buf: '' }; }]]); } else row(394, ['w', 'h', 'd'].map(k => [`${T[k]} ${fmt(it[k])}`, () => openPad('piece', k)]));
      row(488, [['Traer aquí', carry], ['Girar', () => $('sRot').click()], ['Duplicar', () => { msg = taller.dupSel() || ''; }], ['Alinear ›', () => { mode = 'al'; msg = ''; }], ...(it.type === 'modulo' ? [['Forma', () => $('sForm').click()]] : []), ['Borrar', () => $('sDel').click()]]);
      row(582, [['Dejar caer', () => taller.drop()], ['Elegir varias', () => { taller.multiMode = !taller.multiMode; }, taller.multiMode],
        ...(['luz', 'barra', 'direccional', 'seguidor', 'cabeza'].includes(it.type) ? [['🎨 Color ›', () => { mode = 'color'; }], ['Luz ›', () => { mode = 'luzp'; }]] : []),
        ...(it.type === 'tarima' ? [['Tarima ›', () => { mode = 'forro'; }]] : []), ...(it.type === 'truss' ? [[it.eje === 'y' ? 'Acostar' : 'Parar', () => taller.trussFlip()]] : []), ...(['hombre', 'mujer'].includes(it.type) ? [[it.pose === 'sentada' ? 'Pararla' : 'Sentarla', () => taller.personaPose()]] : []),
        ...(['mampara', 'muro', 'modulo', 'pantalla', 'redonda', 'mesa'].includes(it.type) ? [['Color ›', () => { mode = 'color'; }]] : []),
        ...(it.type === 'modulo' ? [['Escenario ›', () => { mode = 'esc'; }]] : it.type === 'mampara' ? [['Impresión ›', () => { mode = 'biblio'; }]] : it.type === 'led' || it.type === 'pantalla' ? [['Video ›', () => { mode = 'biblio'; }], [it.apag ? '⏻ Encender' : '⏻ Apagar', () => taller.pwr(), !it.apag]] : []),
        ...(n > 1 ? [['Agrupar', () => { taller.group(); taller.multiMode = false; }]] : taller.grouped ? [['Desagrupar', () => taller.ungroup()]] : [])]);
      const lc = taller.lockedCount; row(668, [[n > 1 ? `🔒 Bloquear las ${n}` : '🔒 Bloquear (ya no se elige)', () => { const k = taller.lockSel(); msg = k ? `Bloqueé ${k} ${k === 1 ? 'pieza' : 'piezas'}` : ''; }], ...(lc ? [[`🔓 Desbloquear todo (${lc})`, () => { taller.unlockAll(); msg = ''; }]] : [])], 54); }
    else { const lc = taller.lockedCount; row(394, [['Elegir varias', () => { taller.multiMode = !taller.multiMode; }, taller.multiMode], ...(lc ? [[`🔓 Desbloquear todo (${lc})`, () => { taller.unlockAll(); msg = ''; }]] : [])]); }
    L.push({ head: carrier ? 'Apunta al piso o a una mampara y jala el gatillo para soltarla' : msg && it ? msg : 'Salón: toca sus medidas arriba para cambiarlas · X oculta el menú · v ' + VER, y: it ? 846 - 94 + 60 : 830 - 94 + 60, small: true });
  } else if (mode === 'biblio') { const vid = it && (it.type === 'led' || it.type === 'pantalla' || (it.type === 'modulo' && bk === 'vid')), items = taller.biblio.filter(b => b.kind === (vid ? 'vid' : 'img')).slice(0, 8);
    L.push({ head: vid ? (it.type === 'modulo' ? 'Video para las zonas de proyección' : 'Videos para la pantalla') : (it && it.type === 'modulo' ? 'Impresión de la tela' : 'Impresiones para la mampara'), y: 52 });
    if (!items.length) L.push({ head: 'Aún no hay archivos. Usa «Subir archivo» o la Biblioteca de la página.', y: 130, small: true });
    items.forEach((b, i) => L.push({ x: 32 + (i % 4) * 244, y: 76 + Math.floor(i / 4) * 196, w: 232, h: 184, txt: b.name.slice(0, 16), img: b.thumb, k: b.k, fn: () => { msg = taller.useMedia(b.k) || (vid ? 'Video puesto' : 'Impresión puesta'); } }));
    if (vid && it.type !== 'modulo') { const v = taller.video; if (v) row(474, [[v.paused ? '▶ Reproducir' : '❚❚ Pausa', () => taller.vidPlay()], [v.muted ? 'Activar sonido' : 'Silenciar', () => taller.vidSound()]], 74);
      row(560, [[it.apag ? '⏻ Encender' : '⏻ Apagar', () => taller.pwr(), !it.apag], ['Apagar todas', () => taller.pwrAll(false)], ['Prender todas', () => taller.pwrAll(true)], ['Ajustar a video', () => { msg = taller.fitVid() || 'Pantalla ajustada al video'; }]], 76); }
    else if (!vid) row(480, [['Rebase 5 cm', () => taller.setBleed(5), taller.artBleed === 5], ['Rebase 10 cm', () => taller.setBleed(10), taller.artBleed === 10]]);
    row(vid && it.type !== 'modulo' ? 646 : 590, [['Subir archivo (sale de VR)', () => { taller.pickFiles(); R.xr.getSession()?.end(); }]]);
    if (msg) L.push({ head: msg, y: 700, small: true });
    row(716 + 40, [['‹ Volver', () => { mode = it && it.type === 'modulo' ? 'esc' : 'main'; msg = ''; }], ['↶ Deshacer', () => taller.undo()]], 70);
  } else if (mode === 'esc') { const e = taller.escenario; if (!e) { mode = 'main'; return layout(); } const LUZ = ['#7fd8ff', '#ff6fb5', '#ffd36b', '#9b7bff', '#ffffff'];
    L.push({ head: e.tira ? `Escenario Polar · tira de ${e.tira} módulos` : 'Escenario Polar · módulo suelto', y: 52 });
    row(76, [['Impresión ›', () => { bk = 'img'; mode = 'biblio'; }], ['Video zonas ›', () => { bk = 'vid'; mode = 'biblio'; }], e.tira ? ['Separar tira', () => taller.separar()] : ['Unir en tira', () => { msg = taller.unirTira() || 'Tira armada'; taller.multiMode = false; }]]);
    row(170, [['Impresión', () => taller.modToggle('offImp'), e.imp], ['Proyección', () => taller.modToggle('offPro'), e.pro], ['Luz trasera', () => taller.modToggle('offLuz'), e.luz], ['Color luz', () => { lastLuz = LUZ[(LUZ.indexOf(lastLuz) + 1) % LUZ.length]; taller.luzColor(lastLuz); }]]);
    L.push({ head: e.zonas ? `Zona ${e.z + 1} de ${e.zonas}` : 'Sin zonas de proyección', y: 300 });
    row(318, [['＋ Zona', () => taller.addZona()], ...(e.zonas ? [['Zona siguiente', () => taller.nextZona()], ['Quitar zona', () => taller.quitarZona()]] : [])]);
    if (e.zona) row(412, [['x', 'Izq.'], ['y', 'Piso'], ['w', 'Ancho'], ['h', 'Alto']].map(([k, n]) => [`${n} ${fmt(e.zona[k])}`, () => { mode = 'pad'; pad = { target: 'zona', k, n, buf: '' }; }]));
    row(500, [['Guías', () => taller.modToggle('offGuia'), e.guia], ['Estructura', () => taller.modToggle('verEst'), e.est], ['Sin proy.', () => taller.modToggle('noProy'), !e.proy], ['1 proy.', () => taller.setNProy(1), e.proy && e.nProy === 1], ].concat(e.vert && e.nProy !== 2 ? [] : [['2 proy.', () => taller.setNProy(2), e.proy && e.nProy === 2]], [['Vertical', () => taller.setVert(), e.vert]]), 70);
    if (e.vents.length) row(578, e.vents.map((y, i) => [`${e.vents.length > 1 ? (i ? 'Imagen arriba' : 'Imagen abajo') : 'Imagen'}: piso ${fmt(y)}`, () => { mode = 'pad'; pad = { target: 'vent', k: i, n: e.vents.length > 1 ? (i ? 'Imagen de arriba' : 'Imagen de abajo') : 'Imagen', buf: '' }; }]).concat(e.vert ? [] : [[e.abajo ? 'Desde abajo' : 'Desde arriba', () => taller.setDesde(), true]]), 62);
    if (msg) L.push({ head: msg, y: 664, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; msg = ''; }], ['Elegir varias', () => { taller.multiMode = !taller.multiMode; mode = 'main'; }, taller.multiMode], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'al') { const n = taller.multiCount, A = m => () => { msg = taller.alinear(m) || 'Listo'; };
    L.push({ head: n > 1 ? `Alinear ${n} piezas` : 'Alinear', y: 52 });
    if (n > 1) { L.push({ head: 'Con la base (verde, la primera que elegiste)', y: 84, small: true });
      row(100, [['Izquierda', A('izq')], ['Centro', A('cen')], ['Derecha', A('der')], ['Frente', A('frente')], ['Fondo', A('fondo')]], 84);
      row(194, [['Arriba', A('arriba')], ['Abajo', A('abajo')], ['Pegar a su izq.', A('pIzq')], ['Pegar a su der.', A('pDer')]], 84);
      row(288, [['Cambiar base', () => { taller.cambiarBase(); msg = ''; }], ['Repartir parejo', A('rep')]], 84);
      row(392, [['Centrar en la pared', A('sala')], ['Pegar a la pared', A('pegar')]], 84); }
    else { row(76, [['Centrar en la pared', A('sala')], ['Pegar a la pared', A('pegar')]], 110);
      L.push({ head: 'Para alinear con una base: «Elegir varias» y toca primero la que no se mueve.', y: 230, small: true }); }
    if (msg) L.push({ head: msg, y: 560, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; msg = ''; }], ['Elegir varias', () => { taller.multiMode = !taller.multiMode; }, taller.multiMode], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'luces') { const amb = taller.amb, ad = t => () => { add(t); mode = 'main'; };
    L.push({ head: 'Agregar luz', y: 52 });
    row(76, [['Wash cenital', ad('luz')], ['Barra LED pared', ad('barra')], ['Direccional', ad('direccional')]], 100);
    row(186, [['Seguidor', ad('seguidor')], ['Cabeza móvil', ad('cabeza')]], 100);
    L.push({ head: 'Ambiente del salón', y: 340 }); L.push({ x: PW - 32 - 300, y: 300, w: 300, h: 62, txt: 'Luz de sala por zonas ›', fn: () => { mode = 'sala'; }, on: false });
    row(360, [['Trabajo', () => taller.setAmb('trabajo'), amb === 'trabajo'], ['Evento', () => taller.setAmb('evento'), amb === 'evento'], ['Show', () => taller.setAmb('show'), amb === 'show']], 100);
    L.push({ head: 'Calidad de imagen', y: 500 }); const q = taller.calidad;
    row(520, [['Alta: brillo y sombras', () => taller.setCalidad('alta'), q !== 'ligera'], ['Ligera (más fluida)', () => taller.setCalidad('ligera'), q === 'ligera']], 90);
    L.push({ head: 'La barra LED va en el piso junto a la pared; gírala para que bañe la pared.', y: 650, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'luzp') { if (!it) { mode = 'main'; return layout(); } const P2 = taller.LPAL, col = it.col, cam = it.modo === 'cambio', S2 = p => () => taller.setLuz(p), D = { luz: [30, 0], barra: [0, 0], direccional: [22, 20], seguidor: [9, 30], cabeza: [6, 15] }[it.type] || [20, 0];
    const ang = it.ang ?? D[0], tilt = it.tilt ?? D[1], li = it.lint ?? 100;
    L.push({ head: 'Luz · color', y: 52 });
    row(70, P2.map(c => ['', S2({ col: c, modo: 'fijo' }), !cam && col === c, c]), 76);
    row(160, [['Color fijo', S2({ modo: 'fijo' }), !cam], ['Cambia de color', S2({ modo: 'cambio' }), cam], ['🎨 Más colores ›', () => { mode = 'color'; }]]);
    if (it.type !== 'barra') { row(268, [['− inclinar', S2({ tilt: Math.max(-80, tilt - 10) })], [`Inclinación ${tilt}°`, null], ['+ inclinar', S2({ tilt: Math.min(80, tilt + 10) })]]);
      row(362, [['− abrir', S2({ ang: Math.max(3, ang - 4) })], [`Apertura ${ang}°`, null], ['+ abrir', S2({ ang: Math.min(70, ang + 4) })]]); }
    row(456, [['− intensidad', S2({ lint: Math.max(10, li - 20) })], [`Intensidad ${li}%`, null], ['+ intensidad', S2({ lint: Math.min(200, li + 20) })]]);
    if (it.type !== 'barra') row(552, it.colg ? [[it.colg === 'abajo' ? 'Que mire hacia arriba' : 'Que mire hacia abajo', () => { msg = taller.colgarLuz(); }], ['Bajar al piso', () => { msg = taller.colgarLuz('piso'); }]] : [['Colgar en el truss más cercano', () => { msg = taller.colgarLuz('abajo'); }]], 70);
    L.push({ head: msg || 'Aro amarillo: la gira de lado. Aro morado: la inclina.', y: 650, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'forro') { if (!it) { mode = 'main'; return layout(); } const cub = it.cubierta || 'alfombra', fal = it.falda || 'telaN', F = taller.forros, S3 = (k, v) => () => taller.setEsc(k, v);
    const ALF = ['#1d2a44', '#141518', '#5a5e66', '#7a1520', '#2f6fd6', '#6a3fd0', '#2e8b57', '#c9a14a', '#b3262e', '#e9e9ec'];
    const e = it.esc || 'ambos', ep = it.escPos || 'atras';
    L.push({ head: 'Escaleras', y: 48 });
    row(62, [['A los dos lados', S3('esc', 'ambos'), e === 'ambos'], ['Solo izquierda', S3('esc', 'izq'), e === 'izq'], ['Solo derecha', S3('esc', 'der'), e === 'der'], ['Sin escaleras', S3('esc', 'no'), e === 'no']], 70);
    row(140, [['Atrás', S3('escPos', 'atras'), ep === 'atras'], ['Al centro', S3('escPos', 'centro'), ep === 'centro'], ['Al frente', S3('escPos', 'frente'), ep === 'frente']], 70);
    L.push({ head: (taller.escTxt || '').replace(/^Escaleras: /, '').replace(' de desarrollo', ''), y: 240, small: true });
    L.push({ head: 'Cubierta', y: 280 });
    row(294, [['Alfombra', S3('cubierta', 'alfombra'), cub === 'alfombra'], ['Charol negro mate', S3('cubierta', 'charolNM'), cub === 'charolNM'], ['Charol negro brillo', S3('cubierta', 'charolNB'), cub === 'charolNB']], 70);
    row(372, [['Charol blanco mate', S3('cubierta', 'charolBM'), cub === 'charolBM'], ['Charol blanco brillo', S3('cubierta', 'charolBB'), cub === 'charolBB']], 70);
    if (cub === 'alfombra') row(452, ALF.map(c => ['', S3('alf', c), (it.alf || '#1d2a44') === c, c]), 54);
    L.push({ head: 'Faldón', y: 540 });
    row(554, F.fal.slice(0, 3).map(f => [f.n.replace('Faldón de ', ''), S3('falda', f.k), fal === f.k]), 70);
    row(632, F.fal.slice(3).map(f => [f.n.replace(' (arte)', ''), S3('falda', f.k), fal === f.k]), 70);
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mesas') { const m = taller.mesas, SV = { ninguno: 'Sin servicio', banquete: 'Banquete', trabajo: 'Trabajo' };
    // sección Mesas: cada botón lleva a su subsección
    L.push({ head: `Mesas · ${m.n} mesas · ${m.lugares} lugares`, y: 52 });
    row(76, [[`Acomodo ›  ${m.tipo === 'escuela' ? 'Escuela' : 'Redondas'}`, () => { mode = 'mAco'; }], [`Servicio ›  ${SV[m.serv || 'ninguno']}`, () => { mode = 'mServ'; }]], 100);
    row(196, [[`Mantel ›  ${m.mantel ? 'sí' : 'no'}`, () => { mode = 'mMan'; }], ['Sillas ›', () => { mode = 'sillas'; }]], 100);
    row(316, [['Capas ›', () => { mode = 'mCap'; }], [taller.locked ? '🔒 Bloqueadas' : 'Desbloqueadas', () => taller.setLock(!taller.locked), taller.locked]], 100);
    row(410, [['Mover todo el montaje ›', () => { mode = 'mMov'; }]]);
    L.push({ head: 'Con la mano: pellizca una silla o un aro para moverlo', y: 520, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['Rescatar', () => taller.rescue()], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'escAg') { const E = [['tres', 'Tres pantallas'], ['agentes', 'Sobre tu escenario'], ['boveda', 'La bóveda'], ['laser', 'Túnel láser'], ['expediente', 'Expediente clasificado'], ['flotante', 'Pantalla flotante']];
    L.push({ head: 'Agregar › Escenario de agentes secretos', y: 52 });
    E.forEach(([k, n], i) => row(96 + i * 96, [[n, () => { msg = taller.escenografia(k); }]], 80));
    if (msg) L.push({ head: msg.slice(0, 90), y: 600, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mMov') { const P = movPaso, go = (a, c) => () => { msg = taller.moverMesas(a * P, c * P); };
    L.push({ head: 'Mesas › Mover todo el montaje', y: 52 }); L.push({ head: 'Se mueven juntas las mesas, sillas y lo de encima, aunque estén bloqueadas', y: 600, small: true });
    row(96, [['10 cm', () => { movPaso = .1; }, P === .1], ['50 cm', () => { movPaso = .5; }, P === .5], ['1 m', () => { movPaso = 1; }, P === 1]]);
    row(216, [['▲ Atrás (lejos del escenario)', go(0, 1)]], 90);
    row(326, [['◀ Izquierda', go(-1, 0)], ['Derecha ▶', go(1, 0)]], 90);
    row(436, [['▼ Adelante (hacia el escenario)', go(0, -1)]], 90);
    if (msg) L.push({ head: msg, y: 560, small: true });
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mAco') { const m = taller.mesas, M = p => () => taller.setMesas(p), esc = m.tipo === 'escuela';
    L.push({ head: 'Mesas › Acomodo', y: 52 });
    row(76, [['Redondas (banquete)', M({ tipo: 'redonda' }), !esc], ['Escuela (medios tablones)', M({ tipo: 'escuela' }), esc]], 90);
    row(196, [['− mesa', M({ n: m.n - 1 })], [`${m.n} mesas`, null], ['+ mesa', M({ n: m.n + 1 })]]);
    row(290, [['− silla', M({ s: m.s - 1 })], [`${m.s} sillas c/u`, null], ['+ silla', M({ s: m.s + 1 })]]);
    if (!esc) row(384, [['Media luna (todas viendo al frente)', M({ media: !m.media }), m.media]]);
    L.push({ head: esc ? 'Tablones de 2.44 × 0.45 m, sillas de un lado viendo al escenario' : 'Redondas de 1.80 m', y: 500, small: true });
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mServ') { const m = taller.mesas, M = p => () => taller.setMesas(p), v = m.serv || 'ninguno';
    L.push({ head: 'Mesas › Servicio', y: 52 });
    row(76, [['Sin servicio', M({ serv: 'ninguno' }), v === 'ninguno']], 90);
    row(180, [['Banquete: bajo plato, plato, cubiertos, copa, vaso y pan', M({ serv: 'banquete' }), v === 'banquete']], 90);
    row(284, [['Trabajo: libreta, pluma y vaso de agua', M({ serv: 'trabajo' }), v === 'trabajo']], 90);
    L.push({ head: 'Todo va a escala, un lugar por silla, para ver el espacio real', y: 420, small: true });
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mMan') { const m = taller.mesas, M = p => () => taller.setMesas(p), PAL = ['#ffffff', '#f4f1ea', '#c9c3b6', '#1b1b1f', '#1d2a44', '#2f6fd6', '#6a3fd0', '#b3262e', '#c9a14a', '#2e8b57'];
    L.push({ head: 'Mesas › Mantel', y: 52 });
    row(76, [['Con mantel', M({ mantel: true }), m.mantel], ['Sin mantel', M({ mantel: false }), !m.mantel]], 90);
    L.push({ head: 'Color', y: 210, small: true }); row(222, PAL.map(c => ['', M({ color: c, mantel: true }), m.mantel && m.color === c, c]), 80);
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'pers') { L.push({ head: 'Personas a escala (holograma)', y: 52 });
    row(80, [['Hombre 1.75 m', () => { add('hombre'); mode = 'main'; }], ['Mujer 1.65 m', () => { add('mujer'); mode = 'main'; }], ['Hombre 3D', () => { add('polar'); mode = 'main'; }], ['Mujer 3D', () => { add('polarM'); mode = 'main'; }]], 120);
    L.push({ head: 'Elige una y cambia su estatura, o siéntala.', y: 250, small: true });
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'mCap') { L.push({ head: 'Mesas › Capas (apagar solo oculta)', y: 52 });
    const cp = taller.capas.map(c => [c.n.replace('Mamparas y estructuras', 'Estructuras').replace('Pantallas y LED', 'Pantallas'), () => taller.setCapa(c.k, !c.on), c.on]);
    row(76, cp.slice(0, 4), 90); row(186, cp.slice(4), 90);
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else if (mode === 'color') { const cur = taller.color || '#f4f1ea', pick = c => () => { taller.setColor(c); recent = [c, ...recent.filter(x => x !== c)].slice(0, 12); };
    const hsl = (h, s, l) => { const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
    const toHsl = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s2 = 0;
      if (d) { s2 = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; } return [h, s2, l]; };
    L.push({ head: `Color · ${cur}`, y: 52 }); L.push({ x: 820, y: 18, w: 172, h: 50, txt: '', sw: cur });
    const H = [0, 15, 30, 45, 60, 90, 130, 170, 195, 215, 240, 270, 300, 330], LS = [.88, .74, .6, .46, .33, .2];
    LS.forEach((l, r) => row(78 + r * 74, H.map(h => { const c = hsl(h, l > .8 ? .7 : .78, l); return ['', pick(c), c === cur, c]; }), 66));
    row(78 + 6 * 74, [1, .93, .85, .75, .62, .5, .4, .3, .22, .15, .09, .05, .02, 0].map(v => { const c = hsl(0, 0, v); return ['', pick(c), c === cur, c]; }), 66);
    const [h0, s0, l0] = toHsl(cur), adj = (dh, ds, dl) => pick(hsl((h0 + dh + 360) % 360, Math.max(0, Math.min(1, s0 + ds)), Math.max(0, Math.min(1, l0 + dl))));
    row(604, [['Aclarar', adj(0, 0, .07)], ['Oscurecer', adj(0, 0, -.07)], ['Avivar', adj(0, .12, 0)], ['Apagar', adj(0, -.12, 0)], ['◀ Tono', adj(-8, 0, 0)], ['Tono ▶', adj(8, 0, 0)]], 70);
    if (recent.length) { L.push({ head: 'Recientes', y: 702, small: true }); const bw = (PW - 64 - 11 * 10) / 12; recent.forEach((c, k) => L.push({ x: 32 + k * (bw + 10), y: 712, w: bw, h: 50, txt: '', fn: pick(c), on: c === cur, sw: c })); }
    row(772, [['‹ Volver', () => { mode = 'main'; }], ['↶ Deshacer', () => taller.undo()]], 70);
  } else if (mode === 'mover') { L.push({ head: 'Cómo moverte', y: 52 });
    [['Caminar', 'palanca IZQUIERDA (hacia donde la empujes)'], ['Girar 30°', 'palanca DERECHA a los lados'], ['Saltar lejos', 'palanca DERECHA adelante, apunta al piso y suelta'],
     ['Jalarte', 'aprieta el GRIP (botón del costado) en el aire'], ['', 'y jala la mano hacia ti, como una cuerda'], ['Menú', 'X o A lo trae enfrente; otra vez lo cierra'], ['Agarrar pieza', 'apunta y jala el GATILLO'], ['Con la mano', 'acércala a la pieza y pellizca (o GRIP)'], ['Sin controles', 'apunta al piso y pellizca: te pasas ahí'], ['Sentarte', 'apunta a una silla y pellizca o jala el gatillo'], ['', 'con manos: botón ☰ Menú en tu muñeca izquierda']].forEach(([a, b], k) => {
      if (a) L.push({ head: a, y: 104 + k * 56, x0: 34 }); L.push({ head: b, y: 104 + k * 56, small: true, x0: 300 }); });
    row(720, [['‹ Volver', () => { mode = 'main'; }], ['Volver a la entrada', () => { const r = taller.room; rig.position.set(0, 0, r.d / 2 - 1.5); rig.rotation.set(0, 0, 0); win.yaw = 0; setTimeout(winOpen, 50); }]], 90);
  } else if (mode === 'menu') { L.push({ head: 'Acomodar esta ventana', y: 52 });
    row(76, [['Más chica', adjWin('k', -.1)], [`Tamaño ${Math.round(win.k * 100)}%`, null], ['Más grande', adjWin('k', .1)]], 100);
    row(190, [['Más cerca', adjWin('dist', -.1)], [`${Math.round(win.dist * 100)} cm`, null], ['Más lejos', adjWin('dist', .1)]], 100);
    row(304, [['Más abajo', adjWin('h', -.06)], ['Más arriba', adjWin('h', .06)]], 100);
    row(418, [[win.follow ? 'Me sigue · fijarla aquí' : 'Fija · que me siga', () => { win.follow = !win.follow; saveWin(); if (win.follow) winOpen(); }, !win.follow], ['Traer al frente', () => { win.yaw = 0; saveWin(); winOpen(); }]], 100);
    row(532, [['Restablecer', () => { win = { dist: .5, h: -.2, yaw: 0, k: .8, follow: true }; saveWin(); winOpen(); }]], 100);
    L.push({ head: 'Jala la barra de arriba con el gatillo para moverla;', y: 650, small: true }, { head: 'mientras la jalas, la palanca derecha la acerca o aleja.', y: 690, small: true });
    L.push({ head: 'A o X la trae frente a ti; si ya está enfrente, la cierra.', y: 730, small: true });
    row(760, [['‹ Volver', () => { mode = 'main'; }]], 70);
  } else if (mode === 'sala') { const Z = taller.sala, sel = new Set(taller.zsel), f = Z[[...sel][0] ?? 0], S = p => () => taller.setSala(null, p);
    const kc = K => { const t = K / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305.04; } else { r = 329.7 * Math.pow(t - 60, -.1332); g = 288.12 * Math.pow(t - 60, -.0755); b = 255; } return [r, g, b].map(v => Math.max(0, Math.min(255, v))); };
    L.push({ head: 'Luz de sala · escenario al frente', y: 48 });
    Z.forEach((z, i) => { const r = Math.floor(i / 3), c = i % 3, lv = z.on ? .3 + .7 * z.dim / 100 : .12, [R, G, B] = kc(z.k).map(v => Math.round(v * lv));
      L.push({ x: 32 + c * 214, y: 62 + r * 112, w: 204, h: 102, txt: '', sw: `rgb(${R},${G},${B})`, on: sel.has(i), fn: () => { const n = new Set(sel); if (multiZ) { n.has(i) ? n.delete(i) : n.add(i); } else { n.clear(); n.add(i); } taller.zsel = [...n]; } });
      L.push({ head: z.on ? `${z.dim}% · ${z.k}K` : 'apagada', y: 62 + r * 112 + 92, small: true, x0: 44 + c * 214, col: z.on && z.dim > 45 ? '#10161e' : '#e8f0f6' }); });
    const rx = 690, rw = PW - 32 - rx; [['Frente', [0, 1, 2]], ['Centro', [3, 4, 5]], ['Atrás', [6, 7, 8]]].forEach(([n, ids], k) => L.push({ x: rx, y: 62 + k * 112, w: rw, h: 102, txt: n, fn: () => { taller.zsel = ids; }, on: ids.every(i => sel.has(i)) && sel.size === 3 }));
    row(406, [['Todas', () => { taller.zsel = [0, 1, 2, 3, 4, 5, 6, 7, 8]; }, sel.size === 9], ['Elegir varias', () => { multiZ = !multiZ; }, multiZ], ['Encender', S({ on: true }), f.on], ['Apagar', S({ on: false }), !f.on]], 76);
    row(494, [['Dimmer −', S({ ddim: -10 })], [`${f.on ? f.dim + '%' : 'apagada'}`, null], ['Dimmer +', S({ ddim: 10 })]], 76);
    row(582, [['Más cálida', S({ dk: -400 })], [`${f.k} K`, null], ['Más fría', S({ dk: 400 })]], 76);
    row(670, [['Trabajo', () => taller.setAmb('trabajo'), taller.amb === 'trabajo'], ['Evento', () => taller.setAmb('evento'), taller.amb === 'evento'], ['Show', () => taller.setAmb('show'), taller.amb === 'show']], 70);
    row(756, [['‹ Luces', () => { mode = 'luces'; }], ['↶ Deshacer', () => taller.undo()]], 70);
  } else if (mode === 'sillas') { const m = taller.mesas, M = p => () => taller.setMesas(p), est = m.silla || 'tapizada', PAL = ['#ffffff', '#f4f1ea', '#c9c3b6', '#1b1b1f', '#1d2a44', '#2f6fd6', '#6a3fd0', '#b3262e', '#c9a14a', '#2e8b57'];
    L.push({ head: 'Sillas · estilo', y: 52 });
    row(76, [['Tapizada', M({ silla: 'tapizada' }), est === 'tapizada'], ['Tiffany dorada', M({ silla: 'tiffany' }), est === 'tiffany'], ['Acrílico', M({ silla: 'ghost' }), est === 'ghost']]);
    row(170, [['Madera cross-back', M({ silla: 'crossback' }), est === 'crossback'], ['Plegable blanca', M({ silla: 'plegable' }), est === 'plegable']]);
    row(264, [['Funda', M({ funda: !m.funda }), !!m.funda], ['Igual al mantel', M({ fcol: null, funda: true }), !!m.funda && !m.fcol]]);
    L.push({ head: est === 'tiffany' || est === 'ghost' ? 'Esta silla va sin funda' : 'Color de la funda', y: 386, small: true });
    row(398, PAL.map(c => ['', M({ fcol: c, funda: true }), !!m.funda && (m.fcol || m.color) === c, c]), 70);
    row(716, [['‹ Mesas', () => { mode = 'mesas'; }], ['↶ Deshacer', () => taller.undo()]]);
  } else {
    const ang = pad.target === 'tang', u = ang ? '°' : taller.unit === 100 ? 'cm' : 'm';
    L.push({ head: ang ? `${pad.n} (grados; «−» para el otro lado)` : pad.target === 'vent' ? `${pad.n}: altura de su base desde el piso` : pad.target === 'zona' ? `${pad.n} · zona de proyección` : `${T[pad.k]} ${pad.target === 'room' ? 'del salón' : 'de la pieza'}`, y: 52 });
    L.push({ disp: (pad.buf || '…') + ' ' + u, y: 76 });
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', ang ? '−' : '.', '0', '⌫'];
    keys.forEach((k, i) => { const c = i % 3, rr = Math.floor(i / 3); L.push({ x: 32 + c * 200, y: 190 + rr * 136, w: 190, h: 126, txt: k, big: true,
      fn: () => { pad.buf = k === '⌫' ? pad.buf.slice(0, -1) : k === '−' ? (pad.buf.startsWith('-') ? pad.buf.slice(1) : '-' + pad.buf) : (pad.buf + k).slice(0, 7); } }); });
    const side = [['OK', () => { const v = parseFloat(pad.buf); if (ang) { if (isFinite(v)) taller.setTrussAng(pad.k, v); } else if (isFinite(v) && (v > 0 || pad.target === 'zona')) { if (pad.target === 'vent') taller.setVent(pad.k, v / taller.unit); else if (pad.target === 'zona') taller.setZona(pad.k, v / taller.unit); else taller.setDim(pad.target, pad.k, v / taller.unit); } mode = pad.target === 'zona' || pad.target === 'vent' ? 'esc' : 'main'; }, true],
      ang ? ['0°', () => { taller.setTrussAng(pad.k, 0); mode = 'main'; }] : [taller.unit === 100 ? 'Pasar a m' : 'Pasar a cm', () => taller.setUnit(taller.unit === 100 ? 1 : 100)], ['Cancelar', () => { mode = pad.target === 'zona' || pad.target === 'vent' ? 'esc' : 'main'; }]];
    side.forEach(([txt, fn, on], i) => L.push({ x: 662, y: 190 + i * 182, w: 330, h: 170, txt, fn, on, big: true }));
  }
  return L; }
function drawPanel() { BTN = layout(); panel.userData.redraw((g, w, h) => {
  g.fillStyle = 'rgba(6,18,31,.6)'; g.beginPath(); g.roundRect(0, 0, w, h, 36); g.fill(); g.strokeStyle = 'rgba(94,231,255,.8)'; g.lineWidth = 4; g.stroke();
  BTN.forEach((b, i) => {
    if (b.head) { g.fillStyle = b.col || (b.small ? 'rgba(207,228,242,.8)' : '#ffd36b'); g.font = b.small ? '400 28px Archivo' : '800 38px Archivo'; g.textAlign = 'left'; g.fillText(b.head, b.x0 || 34, b.y); return; }
    if (b.disp) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(32, b.y, w - 64, 96, 18); g.fill(); g.fillStyle = '#fff'; g.font = '800 60px Archivo'; g.textAlign = 'right'; g.fillText(b.disp, w - 60, b.y + 70); return; }
    if (b.img !== undefined) { const hot = i === hoverIdx; g.fillStyle = 'rgba(18,49,74,.85)'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill();
      let im = thumbs.get(b.k); if (!im && b.img) { im = new Image(); im.onload = () => drawPanel(); im.src = b.img; thumbs.set(b.k, im); }
      if (im && im.complete && im.width) { const k = Math.min((b.w - 12) / im.width, (b.h - 46) / im.height), iw = im.width * k, ih = im.height * k; g.drawImage(im, b.x + (b.w - iw) / 2, b.y + 6 + (b.h - 46 - ih) / 2, iw, ih); }
      g.fillStyle = '#fff'; g.font = '600 24px Archivo'; g.textAlign = 'center'; g.fillText(b.txt, b.x + b.w / 2, b.y + b.h - 12);
      g.strokeStyle = hot ? '#5ee7ff' : 'rgba(160,230,255,.5)'; g.lineWidth = hot ? 6 : 2; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.stroke(); return; }
    if (b.sw) { const hot = i === hoverIdx; g.fillStyle = b.sw; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fill(); g.strokeStyle = hot ? '#5ee7ff' : b.on ? '#ffd36b' : 'rgba(255,255,255,.5)'; g.lineWidth = hot || b.on ? 8 : 2; g.stroke();
      if (b.on) { g.fillStyle = /^#(f|e|d|c)/i.test(b.sw) ? '#04101c' : '#fff'; g.font = '800 40px Archivo'; g.textAlign = 'center'; g.fillText('✓', b.x + b.w / 2, b.y + b.h / 2 + 14); } return; }
    const hot = i === hoverIdx; g.fillStyle = hot ? '#5ee7ff' : b.on ? 'rgba(94,231,255,.45)' : 'rgba(18,49,74,.78)';
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fill(); g.strokeStyle = hot ? '#fff' : 'rgba(160,230,255,.6)'; g.lineWidth = hot ? 6 : 2; g.stroke();
    g.fillStyle = hot ? '#04101c' : '#fff'; g.font = (b.big ? '800 46px' : b.sm ? '600 26px' : '700 30px') + ' Archivo'; g.textAlign = 'center'; g.fillText(b.txt, b.x + b.w / 2, b.y + b.h / 2 + (b.big ? 16 : b.sm ? 9 : 11)); });
  g.textAlign = 'left'; }); }
drawPanel();
const btnAt = uv => { const u = uv.x * PW, v = (1 - uv.y) * PH; return BTN.findIndex(b => b.fn && u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h); };
const buzz = (st, a, ms) => { try { st.gp?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };

// ---------- controles ----------
const ctrls = [], tmpM = new THREE.Matrix4();
const factory = new XRControllerModelFactory(), handFactory = new XRHandModelFactory();
// con manos (sin controles): botoncito «Menú» en la muñeca izquierda para volver a abrir la ventana
const menuBtn = label(g => { g.fillStyle = 'rgba(14,22,32,.92)'; g.beginPath(); g.roundRect(0, 0, 256, 96, 40); g.fill(); g.strokeStyle = '#5ee7ff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = '800 46px Archivo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('☰ Menú', 128, 50); }, 256, 96, .09);
menuBtn.material.depthTest = false; menuBtn.renderOrder = 32; menuBtn.visible = false;
const dotGeo = new THREE.SphereGeometry(.012, 12, 8);
// láser visible de lejos (Roberto): haz sólido que engorda hacia la punta, con alma blanca para contraste
const beamGeo = (r0, r1) => { const g = new THREE.CylinderGeometry(r1, r0, 1, 10, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.5); return g; };
function makeBeam() { const m = new THREE.Mesh(beamGeo(.0016, .0055), new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: .6, depthWrite: false }));
  const core = new THREE.Mesh(beamGeo(.0006, .002), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthWrite: false })); m.add(core);
  m.raycast = () => {}; core.raycast = () => {}; m.renderOrder = 19; core.renderOrder = 19; return m; }
const pieceOf = o => { for (; o; o = o.parent) if (o.userData && o.userData.piece != null) return o.userData.piece; return null; };
// punto de agarre: entre la punta del índice y la del pulgar (manos) o el centro del control
const gpA = new THREE.Vector3(), gpB = new THREE.Vector3();
const gpQ = new THREE.Quaternion();
function grabPoint(st, out) { const j = st.isHand && st.hnd.joints, a = j && j['index-finger-tip'], b = j && j['thumb-tip'], wr = j && j['wrist'];
  if (a && b) { a.getWorldPosition(gpA); b.getWorldPosition(gpB); (wr || st.hnd).getWorldQuaternion(gpQ); return out.copy(gpA).add(gpB).multiplyScalar(.5); } st.grip.getWorldQuaternion(gpQ); return st.grip.getWorldPosition(out); }
function handGrab(st) { const r = taller.xrGrabAt?.(grabPoint(st, new THREE.Vector3()), gpQ.clone()); if (!r) return false; if (r === 'locked') { buzz(st, .9, 80); return true; } st.handGrab = true; buzz(st, .6, 40); return true; }
for (let i = 0; i < 2; i++) {
  const c = R.xr.getController(i), grip = R.xr.getControllerGrip(i);
  grip.add(factory.createControllerModel(grip)); rig.add(c, grip);
  const hnd = R.xr.getHand(i); hnd.add(handFactory.createHandModel(hnd, 'mesh')); rig.add(hnd);
  const line = makeBeam();
  line.scale.z = 6; c.add(line);
  const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); dot.renderOrder = 20; dot.visible = false; S.add(dot);
  const st = { c, grip, hnd, line, dot, rc: new THREE.Raycaster(), hand: '', dragging: false, gp: null, prevX: false };
  c.addEventListener('connected', e => { st.hand = e.data.handedness; st.gp = e.data.gamepad; st.isHand = !!e.data.hand;
    if (st.isHand && st.hand === 'left') { grip.add(menuBtn); menuBtn.position.set(0, .05, .02); menuBtn.rotation.set(-Math.PI / 2, 0, 0); } });
  c.addEventListener('disconnected', () => { st.gp = null; });
  const press = () => { aim(st);
    if (carrier) { taller.xrUp(); carrier = null; buzz(st, .7, 40); drawPanel(); return; }
    const bh = panel.visible ? st.rc.intersectObject(bar, false)[0] : null;
    if (bh) { const k = barAt(bh.uv); buzz(st, .7, 40); if (k === 'cerrar') panel.visible = false; else if (k === 'fijar') { win.follow = !win.follow; saveWin(); drawBar(); drawPanel(); }
      else { panel.updateMatrixWorld(); const cw = rig.worldToLocal(bh.point.clone()); grab = { st, d: bh.distance, off: cw.sub(panel.position) }; } return; }
    const ph = panel.visible && panel.parent ? st.rc.intersectObject(panel, false)[0] : null;
    if (ph) { const k = btnAt(ph.uv); if (k >= 0) { BTN[k].fn(); buzz(st, .7, 40); hoverIdx = -1; drawPanel(); } return; }
    if (taller.xrDown(st.rc)) { st.dragging = true; buzz(st, .5, 30); drawPanel(); } };
  const release = () => { if (grab && grab.st === st) { grab = null; winDrop(); drawPanel(); return; } if (st.dragging) { st.dragging = false; taller.xrUp(); drawPanel(); } };
  // con manos: pellizcar en el vacío y jalar = avanzar; un pellizco corto en el vacío quita la selección
  c.addEventListener('selectstart', () => { aim(st);
    if (menuBtn.visible && menuBtn.parent && st.rc.intersectObject(menuBtn, false)[0]) { win.yaw = 0; winOpen(); return; }
    const onUi = panel.visible && (st.rc.intersectObject(bar, false)[0] || st.rc.intersectObject(panel, false)[0]);
    if (!carrier && !onUi && st.isHand && handGrab(st)) return; // pellizco junto a una pieza: la agarras como si fuera física
    if (!carrier && !onUi) { const seat = taller.xrSeat(st.rc); if (seat) { sitAt(seat); buzz(st, .6, 40); return; } // apuntar a una silla y pellizcar o jalar el gatillo: te sientas
      if (st.isHand && st.tpTarget) { st.pendTp = st.tpTarget.clone(); return; } } // con manos: pellizco en el piso = te pasas ahí al soltar
    press(); });
  c.addEventListener('selectend', () => { if (st.handGrab) { st.handGrab = false; taller.xrUp(); buzz(st, .4, 30); drawPanel(); return; } if (st.pendTp) { teleportTo(st.pendTp.x, st.pendTp.z, null, null); st.pendTp = null; buzz(st, .6, 40); taller.xrDown(st.rc); taller.xrUp(); return; } release(); });
  // grip en el vacío: agarras el salón y te jalas con la mano para avanzar (como trepar por el aire)
  c.addEventListener('squeezestart', () => { aim(st); const onUi = panel.visible && (st.rc.intersectObject(bar, false)[0] || st.rc.intersectObject(panel, false)[0]);
    if (!carrier && !onUi && handGrab(st)) return; // grip junto a una pieza: la agarras con la mano
    if (!carrier && !onUi && !taller.xrHit?.(st.rc)) { st.wgrab = st.c.position.clone(); buzz(st, .3, 20); return; } press(); });
  c.addEventListener('squeezeend', () => { if (st.handGrab) { st.handGrab = false; taller.xrUp(); buzz(st, .4, 30); drawPanel(); return; } if (st.wgrab) { st.wgrab = null; return; } release(); });
  ctrls.push(st);
}
function aim(st) { tmpM.identity().extractRotation(st.c.matrixWorld); st.rc.ray.origin.setFromMatrixPosition(st.c.matrixWorld); st.rc.ray.direction.set(0, 0, -1).applyMatrix4(tmpM); }
// cada cuadro: el láser llega hasta lo que señala, con un punto, y el botón señalado se ilumina
function pointers() { let hov = -1;
  ctrls.forEach(st => { if (!st.line.visible) { st.dot.visible = false; return; } aim(st);
    const bh = panel.visible ? st.rc.intersectObject(bar, false)[0] : null; if (bh) { const k = barAt(bh.uv); if (k !== barHov) { barHov = k; drawBar(k); buzz(st, .25, 15); } } 
    const ph = bh || (panel.visible && panel.parent ? st.rc.intersectObject(panel, false)[0] : null);
    const hit = ph || st.rc.intersectObjects(world.children, true)[0];
    const d = hit ? hit.distance : 6, k = Math.min(3, 1 + d / 4); st.line.scale.set(k, k, d); if (hit) { st.dot.position.copy(hit.point); st.dot.scale.setScalar(Math.max(1, d * .5)); st.dot.visible = true; st.dot.material.color.set(ph ? 0xffd36b : pieceOf(hit.object) != null ? 0x7dff9a : 0xffffff); } else st.dot.visible = false;
    if (ph && !bh) { const k = btnAt(ph.uv); if (k >= 0) { hov = k; if (k !== hoverIdx) buzz(st, .25, 15); } }
    st.line.material.color.set(ph ? 0xffd36b : 0x5ee7ff); });
  if (barHov && !ctrls.some(st => st.line.visible && panel.visible && (aim(st), st.rc.intersectObject(bar, false)[0]))) { barHov = null; drawBar(); }
  ctrls.forEach(st => { const b = st.gp?.buttons?.[4]?.pressed; if (b && !st.prevX) { if (!panel.visible) { win.yaw = 0; winOpen(); } else { headInRig(); winTarget(tgt); const atFront = Math.abs(win.yaw) < .05 && panel.position.distanceTo(tmpV.set(tgt.x, tgt.y, tgt.z)) < .15; if (atFront) panel.visible = false; else { win.yaw = 0; saveWin(); winOpen(); } } } st.prevX = !!b; });
  if (hov !== hoverIdx) { hoverIdx = hov; drawPanel(); } }

// caminar con la palanca izquierda, girar de a 30° con la derecha
let barHov = null, turnReady = true;
// teletransporte: empuja la palanca derecha hacia adelante, apunta al piso y suelta la palanca
const tpRing = new THREE.Mesh(new THREE.RingGeometry(.22, .3, 40), new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: .85, depthTest: false })); tpRing.rotation.x = -Math.PI / 2; tpRing.renderOrder = 25; tpRing.visible = false; S.add(tpRing);
const floorPl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tpHit = new THREE.Vector3(), pullD = new THREE.Vector3();
// moverte como en los salones del Quest: apuntas al piso (círculo) o a una silla (te sientas viendo hacia su mesa)
const hwTmp = new THREE.Vector3(), dTmp = new THREE.Vector3();
function teleportTo(x, z, eye, yaw) { const cam = C; cam.getWorldPosition(hwTmp);
  if (yaw != null) { cam.getWorldDirection(dTmp); const hy = Math.atan2(-dTmp.x, -dTmp.z), rot = yaw - hy; const off = rig.position.clone().sub(hwTmp).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rot); rig.position.copy(hwTmp).add(off); rig.rotation.y += rot; }
  rig.position.x += x - hwTmp.x; rig.position.z += z - hwTmp.z; rig.position.y = eye != null ? rig.position.y + eye - hwTmp.y : 0; rig.updateMatrixWorld(); setTimeout(() => { if (panel.visible) winOpen(); }, 60); }
function sitAt(seat) { teleportTo(seat.x, seat.z, 1.15, seat.ang + Math.PI); }
const seatRing = new THREE.Mesh(new THREE.RingGeometry(.28, .36, 40), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .9, depthTest: false })); seatRing.rotation.x = -Math.PI / 2; seatRing.renderOrder = 25; seatRing.visible = false; S.add(seatRing);
const handRing = tpRing.clone(); handRing.visible = false; S.add(handRing);
function handMove() { menuBtn.visible = !panel.visible && !!menuBtn.parent; seatRing.visible = false; handRing.visible = false;
  ctrls.forEach(st => { st.tpTarget = null; if (!st.line.visible || carrier || st.dragging) return; aim(st);
    if (panel.visible && (st.rc.intersectObject(bar, false)[0] || st.rc.intersectObject(panel, false)[0])) return;
    const seat = taller.xrSeat(st.rc); if (seat) { seatRing.position.set(seat.x, .03, seat.z); seatRing.visible = true; return; }
    if (st.isHand && st.rc.ray.intersectPlane(floorPl, tpHit) && tpHit.distanceTo(st.rc.ray.origin) < 20 && taller.xrFloor(st.rc) > tpHit.distanceTo(st.rc.ray.origin)) { const r = taller.room;
      if (Math.abs(tpHit.x) < r.w / 2 - .2 && Math.abs(tpHit.z) < r.d / 2 - .2) { handRing.position.set(tpHit.x, .02, tpHit.z); handRing.visible = true; st.tpTarget = tpHit.clone(); } } }); ctrls.forEach(st => { if (!st.wgrab) return; pullD.copy(st.c.position).sub(st.wgrab); pullD.y = 0; pullD.applyAxisAngle(THREE.Object3D.DEFAULT_UP, rig.rotation.y).multiplyScalar(1.6); rig.position.sub(pullD); rig.updateMatrixWorld(); st.wgrab.copy(st.c.position); });
  const st = ctrls.find(c => c.hand === 'right'); const gp = st?.gp; if (!gp || gp.axes.length < 4) return; const ay = gp.axes[3];
  const busy = carrier || grab || ctrls.some(c => c.dragging);
  if (!busy && ay < -.6) { aim(st); if (st.rc.ray.intersectPlane(floorPl, tpHit) && tpHit.distanceTo(st.rc.ray.origin) < 25) { const r = taller.room; tpHit.x = Math.max(-r.w / 2 + .3, Math.min(r.w / 2 - .3, tpHit.x)); tpHit.z = Math.max(-r.d / 2 + .3, Math.min(r.d / 2 - .3, tpHit.z)); tpRing.position.set(tpHit.x, .02, tpHit.z); tpRing.visible = true; } else tpRing.visible = false; st.tp = true; }
  else if (st.tp && ay > -.3) { st.tp = false; if (tpRing.visible) { const cam = C, hw = new THREE.Vector3(); cam.getWorldPosition(hw); rig.position.x += tpRing.position.x - hw.x; rig.position.z += tpRing.position.z - hw.z; rig.position.y = 0; buzz(st, .6, 40); setTimeout(() => { if (panel.visible) winOpen(); }, 60); } tpRing.visible = false; } } const fwd = new THREE.Vector3(), side = new THREE.Vector3();
function locomotion(dt) {
  ctrls.forEach(st => { const gp = st.gp; if (!gp || gp.axes.length < 4) return; const ax = gp.axes[2], ay = gp.axes[3];
    if (st.hand === 'left' && Math.hypot(ax, ay) > .15) { C.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, THREE.Object3D.DEFAULT_UP);
      rig.position.addScaledVector(fwd, -ay * 2.2 * dt).addScaledVector(side, ax * 2.2 * dt); }
    if (st.hand === 'right' && grab && Math.abs(ay) > .2) grab.d = Math.max(.3, Math.min(3.5, grab.d - ay * 1.5 * dt));
    else if (st.hand === 'right' && (carrier || ctrls.some(c => c.dragging)) && Math.abs(ay) > .2) taller.xrPush(-ay * 4 * dt); // palanca derecha: acerca o aleja lo que traes
    if (st.hand === 'right') { if (Math.abs(ax) > .7 && turnReady) { rig.rotation.y -= Math.sign(ax) * Math.PI / 6; turnReady = false; } else if (Math.abs(ax) < .3) turnReady = true; } });
}

// ---------- entrar en VR ----------
const vrBtn = $('vr');
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) return; vrBtn.hidden = false;
  vrBtn.onclick = async () => { try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    await R.xr.setSession(s); } catch (e) { $('err').textContent = 'No se pudo entrar en VR: ' + e.message; } }; });
R.xr.addEventListener('sessionstart', () => { O.enabled = false; const r = taller.room; rig.position.set(0, 0, r.d / 2 - 1.5); rig.rotation.set(0, 0, 0); drawBar(); openFrames = 45; });
R.xr.addEventListener('sessionend', () => { panel.visible = false; grab = null; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); O.enabled = true; if (view) { C.position.set(...view.cam); O.target.set(...view.tgt); } });

// ---------- bucle ----------
function size() { const w = V3.clientWidth, h = V3.clientHeight; R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const clock = new THREE.Clock(); let acc = 0;
R.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), .05); taller.propsStep?.(dt);
  if (R.xr.isPresenting) { locomotion(dt); handMove(); winFrame(dt); pointers(); ctrls.forEach(st => { if (st.handGrab) taller.xrHandMove(grabPoint(st, new THREE.Vector3()), gpQ.clone()); else if (st.dragging || st === carrier) { aim(st); taller.xrMove(st.rc); } });
    acc += dt; if (acc > .5) { acc = 0; drawPanel(); } }
  else O.update();
  R.render(S, C); });
window.__xr = { C, O, bar, drawBar, winOpen, winFrame, win: () => win, taller, drawPanel, R, S, get BTN() { return BTN; }, panel, setMode: m => { mode = m; pad = { target: "room", k: "w", buf: "15.4" }; } };
