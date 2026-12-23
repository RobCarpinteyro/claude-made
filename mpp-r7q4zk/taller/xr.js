// Taller del salón (versión pública): el salón tipo editable, en compu y en Meta Quest (WebXR).
// Sin datos de clientes. Lo armado se guarda solo en este equipo (localStorage).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { createTaller } from './taller.js?v=1798065782';

const $ = id => document.getElementById(id);
const V3 = $('v3'), canvas = $('c3');

const R = new THREE.WebGLRenderer({ canvas, antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.ACESFilmicToneMapping;
R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor');
const S = new THREE.Scene(); S.background = new THREE.Color(0x04070d);
const C = new THREE.PerspectiveCamera(58, 1, .05, 300);
const rig = new THREE.Group(); rig.add(C); S.add(rig);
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

const taller = createTaller({ world, C, O, canvas, label, V3 });
let view;
document.fonts.ready.then(() => { view = taller.enter('publico'); C.position.set(...view.cam); O.target.set(...view.tgt); O.update(); });

// ---------- panel de mano (Quest): traslúcido, con botón señalado iluminado y teclado para medidas ----------
const PW = 1024, PH = 860; let BTN = [], hoverIdx = -1, mode = 'main', pad = null, msg = ''; const thumbs = new Map();
const panel = label(() => {}, PW, PH, .3); panel.material.opacity = .95; panel.material.depthWrite = false;
const T = { w: 'Ancho', h: 'Alto', d: 'Fondo' };
const fmt = v => taller.unit === 100 ? `${Math.round(v * 100)} cm` : `${Math.round(v * 100) / 100} m`;
let carrier = null; // la pieza nueva o la que traes sigue la punta del láser derecho hasta que jalas el gatillo
const carry = () => { const st = ctrls.find(c => c.hand === 'right') || ctrls.find(c => c.hand !== 'left') || ctrls[0]; if (st && taller.xrCarry()) carrier = st; };
const add = type => { const b = document.querySelector(`[data-add="${type}"]`); if (b) { b.click(); carry(); } };
const openPad = (target, k) => { const it = taller.selected; if (target === 'piece' && !it) return; mode = 'pad'; pad = { target, k, buf: '' }; };
function layout() { const r = taller.room, it = taller.selected, L = [];
  const row = (y, items, h = 84) => { const n = items.length, bw = (PW - 64 - (n - 1) * 10) / n; items.forEach(([txt, fn, on], k) => L.push({ x: 32 + k * (bw + 10), y, w: bw, h, txt, fn, on })); };
  if (mode === 'main') {
    L.push({ head: 'Salón', y: 52 }, { head: 'v 5:05 pm', y: 52, small: true, x0: 170 });
    L.push({ x: PW - 32 - 430, y: 14, w: 200, h: 62, txt: '↶ Deshacer', fn: () => { taller.undo(); carrier = null; }, on: false },
      { x: PW - 32 - 210, y: 14, w: 100, h: 62, txt: 'm', fn: () => taller.setUnit(1), on: taller.unit === 1 },
      { x: PW - 32 - 100, y: 14, w: 100, h: 62, txt: 'cm', fn: () => taller.setUnit(100), on: taller.unit === 100 });
    if (r) row(86, ['w', 'd', 'h'].map(k => [`${T[k]} ${fmt(r[k])}`, () => openPad('room', k)]));
    L.push({ head: 'Agregar', y: 222 }, { x: PW - 32 - 300, y: 176, w: 300, h: 56, txt: 'Mesas y capas ›', fn: () => { mode = 'mesas'; } });
    row(240, [['Pantalla', () => add('pantalla')], ['LED', () => add('led')], ['Mampara', () => add('mampara')], ['Módulo', () => add('modulo')]]);
    row(334, [['Tarima', () => add('tarima')], ['Mesa red.', () => add('redonda')], ['Silla', () => add('silla')], ['Luz', () => add('luz')]]);
    const n = taller.multiCount; L.push({ head: n > 1 ? `${n} piezas elegidas` : it ? `Pieza: ${it.type}${taller.grouped ? ' (en grupo)' : ''}` : taller.multiMode ? 'Toca las piezas que quieras juntar' : 'Pieza: apunta a una y jala el gatillo', y: 470 });
    if (it) { row(488, ['w', 'h', 'd'].map(k => [`${T[k]} ${fmt(it[k])}`, () => openPad('piece', k)]));
      row(582, [['Traer aquí', carry], ['Girar', () => $('sRot').click()], ['Duplicar', () => $('sDup').click()], ...(it.type === 'modulo' ? [['Forma', () => $('sForm').click()]] : []), ['Borrar', () => $('sDel').click()]]);
      row(676, [['Dejar caer', () => taller.drop()], ['Elegir varias', () => { taller.multiMode = !taller.multiMode; }, taller.multiMode],
        ...(['mampara', 'modulo'].includes(it.type) ? [['Impresión ›', () => { mode = 'biblio'; }]] : it.type === 'led' ? [['Video ›', () => { mode = 'biblio'; }]] : []),
        ...(n > 1 ? [['Agrupar', () => { taller.group(); taller.multiMode = false; }]] : taller.grouped ? [['Desagrupar', () => taller.ungroup()]] : [])]); }
    else row(488, [['Elegir varias', () => { taller.multiMode = !taller.multiMode; }, taller.multiMode]]);
    L.push({ head: carrier ? 'Apunta al piso o a una mampara y jala el gatillo para soltarla' : 'X oculta o muestra este menú', y: 830, small: true });
  } else if (mode === 'biblio') { const vid = it && it.type === 'led', items = taller.biblio.filter(b => b.kind === (vid ? 'vid' : 'img')).slice(0, 8);
    L.push({ head: vid ? 'Videos para la pantalla LED' : 'Impresiones para la mampara', y: 52 });
    if (!items.length) L.push({ head: 'Aún no hay archivos. Usa «Subir archivo» o la Biblioteca de la página.', y: 130, small: true });
    items.forEach((b, i) => L.push({ x: 32 + (i % 4) * 244, y: 76 + Math.floor(i / 4) * 196, w: 232, h: 184, txt: b.name.slice(0, 16), img: b.thumb, k: b.k, fn: () => { msg = taller.useMedia(b.k) || (vid ? 'Video puesto' : 'Impresión puesta'); } }));
    if (vid) { const v = taller.video; if (v) row(480, [[v.paused ? '▶ Reproducir' : '❚❚ Pausa', () => taller.vidPlay()], [v.muted ? 'Activar sonido' : 'Silenciar', () => taller.vidSound()]]); }
    else row(480, [['Rebase 5 cm', () => taller.setBleed(5), taller.artBleed === 5], ['Rebase 10 cm', () => taller.setBleed(10), taller.artBleed === 10]]);
    row(590, [['Subir archivo (sale de VR)', () => { taller.pickFiles(); R.xr.getSession()?.end(); }]]);
    if (msg) L.push({ head: msg, y: 700, small: true });
    row(716 + 40, [['‹ Volver', () => { mode = 'main'; msg = ''; }], ['↶ Deshacer', () => taller.undo()]], 70);
  } else if (mode === 'mesas') { const m = taller.mesas, M = p => () => taller.setMesas(p), COL = ['#f4f1ea', '#ffffff', '#1d2a44', '#6a3fd0', '#c9a14a', '#b3262e'];
    L.push({ head: `Mesas · ${m.lugares} lugares`, y: 52 });
    row(76, [['− mesa', M({ n: m.n - 1 })], [`${m.n} mesas`, null], ['+ mesa', M({ n: m.n + 1 })]]);
    row(170, [['− silla', M({ s: m.s - 1 })], [`${m.s} sillas c/u`, null], ['+ silla', M({ s: m.s + 1 })]]);
    row(264, [['Redonda', M({ tipo: 'redonda' }), m.tipo === 'redonda'], ['Imperial', M({ tipo: 'mesa' }), m.tipo === 'mesa'], ['Media luna', M({ media: !m.media }), m.media]]);
    row(358, [['Mantel', M({ mantel: !m.mantel }), m.mantel], ['Color mantel', M({ color: COL[(COL.indexOf(m.color) + 1) % COL.length], mantel: true })], [taller.locked ? '🔒 Bloqueadas' : 'Desbloqueadas', () => taller.setLock(!taller.locked), taller.locked]]);
    L.push({ head: 'Capas (apagar solo oculta)', y: 484 }); const cp = taller.capas.map(c => [c.n.replace('Mamparas y estructuras', 'Estructuras').replace('Pantallas y LED', 'Pantallas'), () => taller.setCapa(c.k, !c.on), c.on]);
    row(502, cp.slice(0, 4)); row(596, cp.slice(4));
    row(716, [['‹ Volver', () => { mode = 'main'; }], ['Rescatar piezas', () => taller.rescue()], ['↶ Deshacer', () => taller.undo()]]);
  } else {
    const u = taller.unit === 100 ? 'cm' : 'm';
    L.push({ head: `${T[pad.k]} ${pad.target === 'room' ? 'del salón' : 'de la pieza'}`, y: 52 });
    L.push({ disp: (pad.buf || '…') + ' ' + u, y: 76 });
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', '⌫'];
    keys.forEach((k, i) => { const c = i % 3, rr = Math.floor(i / 3); L.push({ x: 32 + c * 200, y: 190 + rr * 136, w: 190, h: 126, txt: k, big: true,
      fn: () => { pad.buf = k === '⌫' ? pad.buf.slice(0, -1) : (pad.buf + k).slice(0, 7); } }); });
    const side = [['OK', () => { const v = parseFloat(pad.buf); if (isFinite(v) && v > 0) taller.setDim(pad.target, pad.k, v / taller.unit); mode = 'main'; }, true],
      [taller.unit === 100 ? 'Pasar a m' : 'Pasar a cm', () => taller.setUnit(taller.unit === 100 ? 1 : 100)], ['Cancelar', () => { mode = 'main'; }]];
    side.forEach(([txt, fn, on], i) => L.push({ x: 662, y: 190 + i * 182, w: 330, h: 170, txt, fn, on, big: true }));
  }
  return L; }
function drawPanel() { BTN = layout(); panel.userData.redraw((g, w, h) => {
  g.fillStyle = 'rgba(6,18,31,.6)'; g.beginPath(); g.roundRect(0, 0, w, h, 36); g.fill(); g.strokeStyle = 'rgba(94,231,255,.8)'; g.lineWidth = 4; g.stroke();
  BTN.forEach((b, i) => {
    if (b.head) { g.fillStyle = b.small ? 'rgba(207,228,242,.8)' : '#ffd36b'; g.font = b.small ? '400 28px Archivo' : '800 38px Archivo'; g.textAlign = 'left'; g.fillText(b.head, b.x0 || 34, b.y); return; }
    if (b.disp) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(32, b.y, w - 64, 96, 18); g.fill(); g.fillStyle = '#fff'; g.font = '800 60px Archivo'; g.textAlign = 'right'; g.fillText(b.disp, w - 60, b.y + 70); return; }
    if (b.img !== undefined) { const hot = i === hoverIdx; g.fillStyle = 'rgba(18,49,74,.85)'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill();
      let im = thumbs.get(b.k); if (!im && b.img) { im = new Image(); im.onload = () => drawPanel(); im.src = b.img; thumbs.set(b.k, im); }
      if (im && im.complete && im.width) { const k = Math.min((b.w - 12) / im.width, (b.h - 46) / im.height), iw = im.width * k, ih = im.height * k; g.drawImage(im, b.x + (b.w - iw) / 2, b.y + 6 + (b.h - 46 - ih) / 2, iw, ih); }
      g.fillStyle = '#fff'; g.font = '600 24px Archivo'; g.textAlign = 'center'; g.fillText(b.txt, b.x + b.w / 2, b.y + b.h - 12);
      g.strokeStyle = hot ? '#5ee7ff' : 'rgba(160,230,255,.5)'; g.lineWidth = hot ? 6 : 2; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.stroke(); return; }
    const hot = i === hoverIdx; g.fillStyle = hot ? '#5ee7ff' : b.on ? 'rgba(94,231,255,.45)' : 'rgba(18,49,74,.78)';
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fill(); g.strokeStyle = hot ? '#fff' : 'rgba(160,230,255,.6)'; g.lineWidth = hot ? 6 : 2; g.stroke();
    g.fillStyle = hot ? '#04101c' : '#fff'; g.font = (b.big ? '800 46px' : '700 30px') + ' Archivo'; g.textAlign = 'center'; g.fillText(b.txt, b.x + b.w / 2, b.y + b.h / 2 + (b.big ? 16 : 11)); });
  g.textAlign = 'left'; }); }
drawPanel();
const btnAt = uv => { const u = uv.x * PW, v = (1 - uv.y) * PH; return BTN.findIndex(b => b.fn && u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h); };
const buzz = (st, a, ms) => { try { st.gp?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };

// ---------- controles ----------
const ctrls = [], tmpM = new THREE.Matrix4();
const factory = new XRControllerModelFactory();
const dotGeo = new THREE.SphereGeometry(.012, 12, 8);
for (let i = 0; i < 2; i++) {
  const c = R.xr.getController(i), grip = R.xr.getControllerGrip(i);
  grip.add(factory.createControllerModel(grip)); rig.add(c, grip);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: .8 }));
  line.scale.z = 6; c.add(line);
  const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); dot.renderOrder = 20; dot.visible = false; S.add(dot);
  const st = { c, grip, line, dot, rc: new THREE.Raycaster(), hand: '', dragging: false, gp: null, prevX: false };
  c.addEventListener('connected', e => { st.hand = e.data.handedness; st.gp = e.data.gamepad;
    if (st.hand === 'left') { grip.add(panel); panel.position.set(0, .03, -.1); panel.rotation.set(-1.25, 0, 0); line.visible = false; } });
  c.addEventListener('disconnected', () => { st.gp = null; });
  const press = () => { aim(st);
    if (carrier) { taller.xrUp(); carrier = null; buzz(st, .7, 40); drawPanel(); return; }
    const ph = panel.visible && panel.parent ? st.rc.intersectObject(panel, false)[0] : null;
    if (ph) { const k = btnAt(ph.uv); if (k >= 0) { BTN[k].fn(); buzz(st, .7, 40); hoverIdx = -1; drawPanel(); } return; }
    if (taller.xrDown(st.rc)) { st.dragging = true; buzz(st, .5, 30); drawPanel(); } };
  const release = () => { if (st.dragging) { st.dragging = false; taller.xrUp(); drawPanel(); } };
  c.addEventListener('selectstart', press); c.addEventListener('selectend', release);
  c.addEventListener('squeezestart', press); c.addEventListener('squeezeend', release);
  ctrls.push(st);
}
function aim(st) { tmpM.identity().extractRotation(st.c.matrixWorld); st.rc.ray.origin.setFromMatrixPosition(st.c.matrixWorld); st.rc.ray.direction.set(0, 0, -1).applyMatrix4(tmpM); }
// cada cuadro: el láser llega hasta lo que señala, con un punto, y el botón señalado se ilumina
function pointers() { let hov = -1;
  ctrls.forEach(st => { if (!st.line.visible) { st.dot.visible = false; return; } aim(st);
    const ph = panel.visible && panel.parent ? st.rc.intersectObject(panel, false)[0] : null;
    const hit = ph || st.rc.intersectObjects(world.children, true)[0];
    if (hit) { st.dot.position.copy(hit.point); st.dot.visible = true; st.line.scale.z = hit.distance; } else { st.dot.visible = false; st.line.scale.z = 6; }
    if (ph) { const k = btnAt(ph.uv); if (k >= 0) { hov = k; if (k !== hoverIdx) buzz(st, .25, 15); } }
    st.line.material.color.set(ph ? 0xffd36b : 0x5ee7ff); });
  ctrls.forEach(st => { if (st.hand === 'left') { const b = st.gp?.buttons?.[4]?.pressed; if (b && !st.prevX) panel.visible = !panel.visible; st.prevX = !!b; } });
  if (hov !== hoverIdx) { hoverIdx = hov; drawPanel(); } }

// caminar con la palanca izquierda, girar de a 30° con la derecha
let turnReady = true; const fwd = new THREE.Vector3(), side = new THREE.Vector3();
function locomotion(dt) {
  ctrls.forEach(st => { const gp = st.gp; if (!gp || gp.axes.length < 4) return; const ax = gp.axes[2], ay = gp.axes[3];
    if (st.hand === 'left' && Math.hypot(ax, ay) > .15) { R.xr.getCamera().getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, THREE.Object3D.DEFAULT_UP);
      rig.position.addScaledVector(fwd, -ay * 2.2 * dt).addScaledVector(side, ax * 2.2 * dt); }
    if (st.hand === 'right' && (carrier || ctrls.some(c => c.dragging)) && Math.abs(ay) > .2) taller.xrPush(-ay * 4 * dt); // palanca derecha: acerca o aleja lo que traes
    if (st.hand === 'right') { if (Math.abs(ax) > .7 && turnReady) { rig.rotation.y -= Math.sign(ax) * Math.PI / 6; turnReady = false; } else if (Math.abs(ax) < .3) turnReady = true; } });
}

// ---------- entrar en VR ----------
const vrBtn = $('vr');
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) return; vrBtn.hidden = false;
  vrBtn.onclick = async () => { try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await R.xr.setSession(s); } catch (e) { $('err').textContent = 'No se pudo entrar en VR: ' + e.message; } }; });
R.xr.addEventListener('sessionstart', () => { O.enabled = false; const r = taller.room; rig.position.set(0, 0, r.d / 2 - 1.5); rig.rotation.set(0, 0, 0); drawPanel(); });
R.xr.addEventListener('sessionend', () => { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); O.enabled = true; if (view) { C.position.set(...view.cam); O.target.set(...view.tgt); } });

// ---------- bucle ----------
function size() { const w = V3.clientWidth, h = V3.clientHeight; R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const clock = new THREE.Clock(); let acc = 0;
R.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), .05);
  if (R.xr.isPresenting) { locomotion(dt); pointers(); ctrls.forEach(st => { if (st.dragging || st === carrier) { aim(st); taller.xrMove(st.rc); } });
    acc += dt; if (acc > .5) { acc = 0; drawPanel(); } }
  else O.update();
  R.render(S, C); });
window.__xr = { taller, drawPanel, get BTN() { return BTN; }, panel, setMode: m => { mode = m; pad = { target: "room", k: "w", buf: "15.4" }; } };
