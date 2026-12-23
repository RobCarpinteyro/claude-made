// Taller del salón (versión pública): el salón tipo editable, en compu y en Meta Quest (WebXR).
// Sin datos de clientes. Lo armado se guarda solo en este equipo (localStorage).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { createTaller } from './taller.js';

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

// ---------- panel de mano (Quest): botones que manejan los mismos controles del panel de compu ----------
const PW = 1024, PH = 720, BTN = [];
const ROWS = [
  { t: 'Salón', y: 70 },
  { y: 110, b: [['Ancho −', () => step('tW', -.5)], ['Ancho +', () => step('tW', .5)], ['Fondo −', () => step('tD', -.5)], ['Fondo +', () => step('tD', .5)], ['Alto −', () => step('tH', -.5)], ['Alto +', () => step('tH', .5)]] },
  { t: 'Agregar', y: 260 },
  { y: 300, b: [['Pantalla', () => add('pantalla')], ['LED', () => add('led')], ['Mampara', () => add('mampara')], ['Tarima', () => add('tarima')], ['Mesa red.', () => add('redonda')], ['Silla', () => add('silla')]] },
  { t: 'Pieza', y: 450 },
  { y: 490, b: [['Ancho −', () => step('sW', -.5)], ['Ancho +', () => step('sW', .5)], ['Alto −', () => step('sH', -.5)], ['Alto +', () => step('sH', .5)], ['Girar', () => $('sRot').click()], ['Duplicar', () => $('sDup').click()]] },
  { y: 600, b: [['Borrar pieza', () => $('sDel').click()]] },
];
const step = (id, d) => { const el = $(id); if (!el || (id[0] === 's' && !taller.selected)) return; el.value = Math.max(.5, (parseFloat(el.value) || 0) + d); el.dispatchEvent(new Event('change')); };
const add = type => { const b = document.querySelector(`[data-add="${type}"]`); if (b) b.click(); };
const panel = label(() => {}, PW, PH, .36); panel.material.depthTest = false; panel.renderOrder = 10;
function drawPanel() { panel.userData.redraw((g, w, h) => { BTN.length = 0;
  g.fillStyle = 'rgba(6,18,31,.94)'; g.beginPath(); g.roundRect(0, 0, w, h, 36); g.fill(); g.strokeStyle = '#5ee7ff'; g.lineWidth = 4; g.stroke();
  const r = taller.room, it = taller.selected;
  ROWS.forEach(row => {
    if (row.t) { g.fillStyle = '#ffd36b'; g.font = '800 40px Archivo';
      const extra = row.t === 'Salón' && r ? `  ${r.w} × ${r.d} m, alto ${r.h} m` : row.t === 'Pieza' ? (it ? `  ${it.type} ${it.w} × ${it.h} m` : '  (apunta y jala el gatillo sobre una pieza)') : '';
      g.fillText(row.t, 36, row.y); g.fillStyle = '#cfe4f2'; g.font = '400 32px Archivo'; g.fillText(extra, 36 + g.measureText(row.t).width * 1.25, row.y); }
    if (row.b) { const n = row.b.length, bw = (w - 72 - (n - 1) * 12) / n;
      row.b.forEach(([txt, fn], k) => { const x = 36 + k * (bw + 12), y = row.y, bh = 90; BTN.push({ x, y, w: bw, h: bh, fn, hot: false });
        g.fillStyle = '#12314a'; g.beginPath(); g.roundRect(x, y, bw, bh, 20); g.fill(); g.strokeStyle = 'rgba(160,230,255,.6)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff'; g.font = '700 30px Archivo'; g.textAlign = 'center'; g.fillText(txt, x + bw / 2, y + 56); g.textAlign = 'left'; }); } }); }); }
drawPanel();

// ---------- controles ----------
const ctrls = [], tmpM = new THREE.Matrix4();
const factory = new XRControllerModelFactory();
for (let i = 0; i < 2; i++) {
  const c = R.xr.getController(i), grip = R.xr.getControllerGrip(i);
  grip.add(factory.createControllerModel(grip)); rig.add(c, grip);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0x5ee7ff }));
  line.scale.z = 8; c.add(line);
  const st = { c, grip, line, rc: new THREE.Raycaster(), hand: '', dragging: false, gp: null };
  c.addEventListener('connected', e => { st.hand = e.data.handedness; st.gp = e.data.gamepad; if (st.hand === 'left') { grip.add(panel); panel.position.set(0, .07, -.14); panel.rotation.set(-1.0, 0, 0); } });
  c.addEventListener('disconnected', () => { st.gp = null; });
  const press = () => { aim(st);
    const ph = st.rc.intersectObject(panel, false)[0];
    if (ph && panel.parent) { const u = ph.uv.x * PW, v = (1 - ph.uv.y) * PH; const b = BTN.find(b => u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h); if (b) { b.fn(); drawPanel(); } return; }
    if (taller.xrDown(st.rc)) { st.dragging = true; drawPanel(); } };
  const release = () => { if (st.dragging) { st.dragging = false; taller.xrUp(); drawPanel(); } };
  c.addEventListener('selectstart', press); c.addEventListener('selectend', release);
  c.addEventListener('squeezestart', press); c.addEventListener('squeezeend', release);
  ctrls.push(st);
}
function aim(st) { tmpM.identity().extractRotation(st.c.matrixWorld); st.rc.ray.origin.setFromMatrixPosition(st.c.matrixWorld); st.rc.ray.direction.set(0, 0, -1).applyMatrix4(tmpM); }

// caminar con la palanca izquierda, girar de a 30° con la derecha
let turnReady = true; const fwd = new THREE.Vector3(), side = new THREE.Vector3();
function locomotion(dt) {
  ctrls.forEach(st => { const gp = st.gp; if (!gp || gp.axes.length < 4) return; const ax = gp.axes[2], ay = gp.axes[3];
    if (st.hand === 'left' && Math.hypot(ax, ay) > .15) { R.xr.getCamera().getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, THREE.Object3D.DEFAULT_UP);
      rig.position.addScaledVector(fwd, -ay * 2.2 * dt).addScaledVector(side, ax * 2.2 * dt); }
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
  if (R.xr.isPresenting) { locomotion(dt); ctrls.forEach(st => { if (st.dragging) { aim(st); taller.xrMove(st.rc); } });
    acc += dt; if (acc > .5) { acc = 0; drawPanel(); } }
  else O.update();
  R.render(S, C); });
window.__xr = { taller, drawPanel, BTN, panel };
