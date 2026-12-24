// Taller de construcción: el salón de un proyecto a escala real (1 unidad = 1 metro).
// Rápido como bloques (tomas, pones, se acomoda a la cuadrícula) y exacto como CAD (medidas en metros, cotas).
// Lo armado se guarda solo en este dispositivo (localStorage).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SNAP = .25, RS = v => Math.round(v / SNAP) * SNAP, m1 = v => (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
const CATALOG = {
  pantalla: { n: 'Pantalla retroproyección', w: 6, h: 3.4, d: .05, lift: 1 },
  tarima: { n: 'Tarima', w: 6, h: .6, d: 3 },
  mesa: { n: 'Mesa', w: 1.8, h: .75, d: .6 },
  redonda: { n: 'Mesa redonda', w: 1.8, h: .75, d: 1.8 },
  silla: { n: 'Silla', w: .5, h: .9, d: .5 },
  muro: { n: 'Muro', w: 3, h: 3, d: .2 },
  telon: { n: 'Telón (cortina con riel)', w: 6, h: 4, d: .25 },
  mampara: { n: 'Mampara', w: 3, h: 2.4, d: .1 },
  led: { n: 'Pantalla LED', w: 3, h: 2, d: .1, mod: .5 },
  modulo: { n: 'Módulo de tela', w: 2.4, h: 3, d: .5 },
  hombre: { n: 'Persona hombre 1.75', w: .5, h: 1.75, d: .3, oculto: true },
  polar: { n: 'Hombre 1.75 (dummy)', w: .57, h: 1.75, d: .31 },
  polarM: { n: 'Mujer 1.65 (dummy)', w: .48, h: 1.65, d: .27 },
  mujer: { n: 'Persona mujer 1.65', w: .46, h: 1.65, d: .3, oculto: true },
  truss: { n: 'Truss 20 × 20', w: 3, h: .2, d: .2 },
  corcho: { n: 'Corcho de investigación', w: 2, h: 1.4, d: .05 },
  equipo: { n: 'Pared de equipo (agentes)', w: 2, h: 1.6, d: .3 },
  vacio: { n: 'Espacio vacío', w: 2, h: 2.4, d: 2 },
  luz: { n: 'Wash', w: .4, h: .4, d: .4, luzK: 1 },
  barra: { n: 'Barra LED (baña pared)', w: 1, h: .08, d: .1, luzK: 1 },
  direccional: { n: 'Luz direccional', w: .3, h: .45, d: .3, luzK: 1 },
  seguidor: { n: 'Seguidor', w: .35, h: .6, d: .35, luzK: 1 },
  cabeza: { n: 'Cabeza móvil', w: .4, h: .5, d: .4, luzK: 1 },
};
// módulo LED apagado: oscuro y translúcido, con los pixeles y la junta del gabinete
const ledTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(14,17,24,.62)'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(90,110,140,.35)'; for (let y = 2; y < 128; y += 4) for (let x = 2; x < 128; x += 4) g.fillRect(x, y, 1.4, 1.4);
  g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
// retícula de módulos LED (solo las juntas, transparente) para ponerla encima del video
const ledGrid = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
// corcho de investigación: fotos, notas, recortes y mapa unidos con hilos rojos (todo inventado, sin datos reales)
const corchoTex = (() => { let t = null; return () => { if (t) return t; const W = 1024, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#a8794a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '70,40,15' : '215,170,110'},${.12 + rnd() * .2})`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3); }
  g.strokeStyle = '#3a2614'; g.lineWidth = 22; g.strokeRect(11, 11, W - 22, H - 22);
  const items = [], card = (x, y, w, h, kind, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    if (kind === 'foto') { g.fillStyle = '#f4f1ea'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; g.fillStyle = '#2b2f36'; g.fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 34);
      g.fillStyle = '#c9ccd2'; g.beginPath(); g.arc(0, -h / 2 + 8 + (h - 34) * .42, (w - 16) * .2, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -h / 2 + 8 + (h - 34) * 1.02, (w - 16) * .38, (h - 34) * .36, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#222'; g.font = '700 15px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('SUJETO ' + 'ABCDEFG'[items.length % 7], 0, h / 2 - 9); }
    else if (kind === 'nota') { g.fillStyle = ['#ffe873', '#ffd0e0', '#bfe9ff'][items.length % 3]; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(40,40,60,.75)'; g.lineWidth = 2;
      for (let l = 0; l < 4; l++) { g.beginPath(); g.moveTo(-w / 2 + 10, -h / 2 + 22 + l * 16); g.lineTo(w / 2 - 10 - rnd() * 30, -h / 2 + 22 + l * 16); g.stroke(); } }
    else if (kind === 'doc') { g.fillStyle = '#f7f5ef'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; g.fillStyle = '#c4161c'; g.font = '800 22px Archivo, sans-serif'; g.textAlign = 'center';
      g.save(); g.rotate(-.18); g.strokeStyle = '#c4161c'; g.lineWidth = 3; g.strokeRect(-w * .38, -h * .2, w * .76, 34); g.fillText('CLASIFICADO', 0, -h * .2 + 25); g.restore();
      g.fillStyle = 'rgba(30,30,30,.55)'; for (let l = 0; l < 7; l++) g.fillRect(-w / 2 + 14, h * .05 + l * 13, (w - 28) * (.5 + rnd() * .5), 5); }
    else { g.fillStyle = '#dfe6dc'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; g.strokeStyle = '#7fa38a'; g.lineWidth = 2;
      for (let l = 0; l < 7; l++) { g.beginPath(); g.moveTo(-w / 2, -h / 2 + rnd() * h); g.bezierCurveTo(-w / 4, -h / 2 + rnd() * h, w / 4, -h / 2 + rnd() * h, w / 2, -h / 2 + rnd() * h); g.stroke(); }
      g.fillStyle = '#c4161c'; for (let l = 0; l < 3; l++) { g.beginPath(); g.arc(-w / 3 + rnd() * w * .66, -h / 3 + rnd() * h * .66, 7, 0, 7); g.fill(); } }
    g.restore(); items.push([x, y - h / 2 + 12]); };
  card(512, 360, 300, 200, 'mapa', .02);
  [[150, 150, 'foto'], [330, 120, 'nota'], [720, 130, 'foto'], [880, 170, 'doc'], [140, 420, 'doc'], [300, 590, 'foto'], [560, 610, 'nota'], [760, 560, 'foto'], [900, 420, 'nota'], [520, 110, 'nota']]
    .forEach(([x, y, k]) => card(x, y, k === 'foto' ? 130 : k === 'doc' ? 170 : 110, k === 'foto' ? 160 : k === 'doc' ? 210 : 100, k, (rnd() - .5) * .25));
  g.strokeStyle = '#d0101a'; g.lineWidth = 3; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 4;
  [[0, 1], [0, 3], [0, 6], [0, 8], [1, 2], [2, 4], [3, 9], [5, 7], [6, 10], [7, 9], [4, 5], [8, 10]].forEach(([a, b]) => { const A = items[a], B = items[b]; if (!A || !B) return; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 18, ...B); g.stroke(); });
  g.shadowBlur = 0; items.forEach(([x, y]) => { g.fillStyle = '#e8141e'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - 2, y - 2, 3, 0, 7); g.fill(); });
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; })();
// pantallitas del equipo: radar y señales en verde
const monTex = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#031208'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#3dff8a'; g.lineWidth = 2; [20, 40, 60].forEach(r => { g.beginPath(); g.arc(70, 80, r, 0, 7); g.stroke(); });
  g.beginPath(); g.moveTo(70, 80); g.lineTo(125, 50); g.stroke(); g.beginPath(); for (let x = 140; x < 250; x += 4) g.lineTo(x, 60 + Math.sin(x * .2) * 18 * Math.sin(x * .03)); g.stroke();
  g.fillStyle = '#3dff8a'; g.font = '700 14px monospace'; g.fillText('SEÑAL 03', 150, 120); g.fillText('ENLACE OK', 150, 140);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
const CUBIERTAS = { alfombra: ['Alfombra (elige color)', null], charolNM: ['Charol negro mate', '#141518'], charolNB: ['Charol negro brillante', '#07080a'], charolBM: ['Charol blanco mate', '#eceef0'], charolBB: ['Charol blanco brillante', '#f7f8fa'] };
const FALDAS = { telaN: ['Faldón de tela negra', '#121318'], telaB: ['Faldón de tela blanca', '#e9e9ec'], mdf: ['MDF pintado', null], vinil: ['Vinil impreso (arte)', '#2b2f38'], espejo: ['Espejo / acrílico', '#9fb4c6'] };
// estructura de plástico del gabinete (se ve por detrás del frente translúcido)
const ledBack = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#3b414c'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118);
  g.lineWidth = 6; g.beginPath(); g.moveTo(64, 5); g.lineTo(64, 123); g.moveTo(5, 64); g.lineTo(123, 64); g.moveTo(5, 5); g.lineTo(123, 123); g.moveTo(123, 5); g.lineTo(5, 123); g.stroke();
  g.fillStyle = '#5a6270'; [[30, 30], [98, 30], [30, 98], [98, 98]].forEach(([x, y]) => { g.fillRect(x - 9, y - 6, 18, 12); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const DEFAULT_ROOM = { w: 15.4, h: 6.8, d: 14.47, name: 'salón tipo, medidas editables' };
// Montaje de arranque: escenario con pantalla y 9 mesas redondas en media luna (65 lugares), mirando al escenario.
function starter(room) { const it = [], id = () => Math.random().toString(36).slice(2, 9), zb = -room.d / 2;
  it.push({ id: id(), type: 'pantalla', w: 8, h: 3.6, d: .05, rot: 0, x: 0, z: zb + .4, y: 1.2 });
  it.push({ id: id(), type: 'tarima', w: 8, h: .6, d: 3, rot: 0, x: 0, z: zb + 2.1, y: 0 });
  let k = 0;
  [-4.6, 0, 4.6].forEach(x => [-1.3, 2.1, 5.3].forEach(z => { const n = k++ < 2 ? 8 : 7;
    const tid = id(); it.push({ id: tid, type: 'redonda', w: 1.8, h: .75, d: 1.8, rot: 0, x, z, y: 0 });
    for (let c = 0; c < n; c++) { const a = -1.4 + 2.8 * c / (n - 1);
      it.push({ id: id(), t: tid, type: 'silla', w: .5, h: .9, d: .5, rot: 0, ang: a + Math.PI, free: true, x: x + Math.sin(a) * 1.25, z: z + Math.cos(a) * 1.25, y: 0 }); } }));
  return it; }

const POLAR_LOGO = 'data:image/png;base64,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';
export function createTaller(ctx) {
  const { world, C, O, canvas, label, V3 } = ctx;
  let key, st, room, sel = null, drag = null, handles = [], roomGroup = null, active = false;
  const pieces = new Map(); // id -> group
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), floorPl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();

  // ---------- panel ----------
  const P = document.createElement('div'); P.className = 'tp'; P.innerHTML = `
    <div class="unit"><span>Medidas en</span><button data-u="1">metros</button><button data-u="100">centímetros</button></div>
    <h5>Salón <small id="tpEj"></small></h5>
    <div class="dims"><label>Ancho<input id="tW" type="number" step="0.5" min="2" max="80" inputmode="decimal"></label>
      <label>Alto<input id="tH" type="number" step="0.5" min="2" max="20" inputmode="decimal"></label>
      <label>Fondo<input id="tD" type="number" step="0.5" min="2" max="80" inputmode="decimal"></label></div>
    <p class="tip">Las medidas del salón se cambian con los números de arriba.</p>
    <h5>Biblioteca <small id="bCnt"></small></h5>
    <label class="file">Cargar impresiones y videos<input id="bF" type="file" accept="image/jpeg,image/png,image/webp,video/*" multiple></label>
    <p class="tip">Lo que cargues aquí lo puedes poner en mamparas y pantallas LED desde dentro del Quest.</p><div class="cat" id="bList"></div><p class="tip" id="bMsg">Para usar un video: elige primero una pantalla o mampara y luego toca el video.</p>
    <h5>Agregar</h5><div class="cat">${Object.entries(CATALOG).filter(([k, c]) => k !== 'mesa' && !c.luzK && !c.oculto).map(([k, c]) => `<button data-add="${k}">${c.n.replace(' retroproyección', '')}</button>`).join('')}</div>
    <div class="cat"><span class="tip" style="margin:0 6px 0 0">Agentes secretos</span>${Object.entries({ agentes: 'Sobre tu escenario (corcho y equipo)', boveda: 'La bóveda', laser: 'Túnel láser', expediente: 'Expediente', flotante: 'Pantalla flotante' }).map(([k, n]) => `<button data-escn="${k}">${n}</button>`).join('')}</div><p class="tip" id="escMsg"></p>
    <h5>Luces</h5><div class="cat">${Object.entries(CATALOG).filter(([, c]) => c.luzK).map(([k, c]) => `<button data-add="${k}">${c.n}</button>`).join('')}</div>
    <div class="cat"><span class="tip" style="margin:0 6px 0 0">Ambiente</span><button data-amb="trabajo">Trabajo</button><button data-amb="evento">Evento</button><button data-amb="show">Show</button></div>
    <label class="tip" style="margin:6px 0 2px">Luz de sala por zonas · el frente es el lado del escenario (Shift para elegir varias)</label>
    <div class="cat"><button data-zr="0">Frente</button><button data-zr="1">Centro</button><button data-zr="2">Atrás</button><button data-zr="all">Todas</button></div>
    <div id="salaG" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:4px 0"></div>
    <div class="cat"><label class="chk"><input id="salaOn" type="checkbox">Encendida</label></div>
    <label class="tip">Dimmer</label><input id="salaDim" type="range" min="0" max="100" step="5" style="width:100%">
    <label class="tip">Temperatura: cálida ← → fría</label><input id="salaK" type="range" min="2700" max="6500" step="100" style="width:100%"><div class="tip" id="salaTxt"></div>
    <div class="cat"><span class="tip" style="margin:0 6px 0 0">Calidad</span><button data-cal="alta">Alta: brillo y sombras</button><button data-cal="ligera">Ligera</button></div>
    <h5>Mesas <small id="mTot"></small></h5>
    <div class="dims"><label>Mesas<input id="mN" type="number" min="1" max="80" step="1" inputmode="numeric"></label><label>Sillas c/u<input id="mS" type="number" min="1" max="14" step="1" inputmode="numeric"></label>
      <label>Acomodo<select id="mT"><option value="redonda">Redondas (banquete)</option><option value="escuela">Escuela (medios tablones)</option></select></label>
      <label>Servicio<select id="mSv"><option value="ninguno">Sin servicio</option><option value="banquete">Banquete: platos, cubiertos y copas</option><option value="trabajo">Trabajo: libreta, pluma y vaso</option></select></label></div>
    <div class="cat"><label class="chk"><input id="mM" type="checkbox">Media luna</label><label class="chk"><input id="mC" type="checkbox">Mantel</label><label class="chk"><input id="mL" type="checkbox">Bloqueadas</label><input id="mCol" type="color" title="Color del mantel"></div>
    <label class="tip" style="margin:6px 0 2px">Sillas</label><div class="cat"><select id="mSi"><option value="tapizada">Tapizada (banquete)</option><option value="tiffany">Tiffany dorada</option><option value="ghost">Acrílico transparente</option><option value="crossback">Madera cross-back</option><option value="plegable">Plegable blanca</option></select>
      <label class="chk"><input id="mF" type="checkbox">Funda</label><input id="mFc" type="color" title="Color de la funda"><label class="chk"><input id="mFm" type="checkbox">Igual al mantel</label></div>
    <div class="tip" id="mFt"></div>
    <label class="tip" style="margin:6px 0 2px">Mover todo el montaje (aunque esté bloqueado)</label><div class="cat"><button data-mv="0,1">Atrás</button><button data-mv="0,-1">Adelante</button><button data-mv="-1,0">Izquierda</button><button data-mv="1,0">Derecha</button><label>Metros<input id="mDist" type="number" min="0.05" max="20" step="0.05" value="0.5" inputmode="decimal" style="width:64px"></label></div>
    <p class="tip" id="mMsg">Al cambiar mesas, sillas o tipo se vuelven a acomodar frente al escenario.</p>
    <h5>Capas</h5><div class="cat" id="tCapas"></div>
    <div id="tSel" hidden><h5 id="tSelN"></h5>
      <div class="dims"><label>Ancho<input id="sW" type="number" step="0.05" min="0.1" inputmode="decimal"></label>
        <label>Alto<input id="sH" type="number" step="0.05" min="0.05" inputmode="decimal"></label>
        <label>Fondo<input id="sD" type="number" step="0.05" min="0.05" inputmode="decimal"></label></div>
      <label class="col">Color<input id="sC" type="color"></label>
      <div id="tArt" hidden><h5>Arte de la mampara</h5>
        <label class="file">Elegir JPG o PNG<input id="aF" type="file" accept="image/jpeg,image/png,image/webp"></label>
        <div class="cat" style="align-items:center"><span style="font-size:12px;color:#b9d6ea">Rebase</span><button data-bl="5">5 cm</button><button data-bl="10">10 cm</button>
          <input id="aB" type="number" step="1" min="0" max="50" style="width:70px" inputmode="decimal"><span style="font-size:12px;color:#b9d6ea">cm</span></div>
        <p class="tip" id="aMsg"></p><button id="aX" class="ghost" hidden>Quitar arte</button></div>
      <div id="tVid" hidden><h5>Video de la pantalla</h5><div class="cat"><button id="vOn">⏻ Apagar pantalla</button><button id="vAllOff" class="ghost">Apagar todas</button><button id="vAllOn" class="ghost">Encender todas</button></div><div class="cat"><button id="vDemo">▶ Intro Polar (animación)</button></div>
        <label class="file">Elegir video (MP4 o MOV)<input id="vF" type="file" accept="video/*"></label>
        <div class="cat"><button id="vP">Pausa</button><button id="vS">Sonido</button><button id="vFit">Pantalla a la medida del video</button><button id="vX" class="ghost" hidden>Quitar video</button></div><p class="tip" id="vMsg"></p></div>
      <div id="tLuz" hidden><h5>Luz</h5><div class="cat"><button data-lm="fijo">Color fijo</button><button data-lm="cambio">Cambia de color</button><input id="lCol" type="color" title="Color"></div>
        <div class="cat" id="lPal"></div>
        <div class="dims"><label>Inclinación °<input id="lTilt" type="number" step="5" min="0" max="80"></label><label>Apertura °<input id="lAng" type="number" step="5" min="5" max="70"></label><label>Intensidad %<input id="lInt" type="number" step="10" min="10" max="200"></label></div>
        <div class="cat" id="lTr"><button id="lHang">Colgar en truss</button><button id="lDir">Mira hacia arriba</button><button id="lFloor">Bajar al piso</button></div>
        <p class="tip" id="lMsg">Gira la luz con el aro para apuntarla. La inclinación la baja hacia el frente.</p></div>
      <div id="tTar" hidden><h5>Escaleras del templete</h5><div class="cat"><button data-esc="ambos">Ambos lados</button><button data-esc="izq">Izquierda</button><button data-esc="der">Derecha</button><button data-esc="no" class="ghost">Sin escaleras</button></div>
        <div class="cat"><button data-ep="atras">Atrás</button><button data-ep="centro">Al centro</button><button data-ep="frente">Al frente</button></div><p class="tip" id="tarMsg"></p>
        <h5>Forro del templete</h5><label class="col">Cubierta<select id="tCub">${Object.entries(CUBIERTAS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="col" id="tAlfL">Color de alfombra<input id="tAlf" type="color"></label><label class="col">Faldón<select id="tFal">${Object.entries(FALDAS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="file" id="tFalArt" hidden>Elegir arte del faldón (JPG)<input id="tFalF" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
      <div class="cat" id="sFormB" hidden><button id="sForm">Forma: plano</button><span class="tip" style="margin:0">Tela hasta 3.20 m de alto; volúmenes de piso a techo.</span></div>
      <div id="tMod" hidden><h5>Escenario Polar</h5>
        <div class="cat"><button id="eTira">Unir en tira</button><button id="eSep" class="ghost">Separar de la tira</button></div>
        <div class="cat"><button id="eGuia">Guías de costillas</button><button id="eEst">Ver estructura</button><button id="eProy">Proyector</button><button id="eP1">1 proyector</button><button id="eP2">2 proyectores</button><button id="eVt">Vertical (1.50 × 2.40)</button><button id="eAb">Desde abajo</button></div><div class="cat" id="eVents"><label class="tip" style="margin:0">Base de la imagen (desde el piso):</label><input id="eV0" type="number" step="0.05" style="width:70px"><input id="eV1" type="number" step="0.05" style="width:70px"></div><div class="cat"><button id="eImp">Impresión</button><button id="ePro">Proyección</button><button id="eLuz">Luz trasera</button><input id="eLC" type="color" title="Color de la luz trasera"></div>
        <h5 style="margin-top:6px">Zonas de proyección</h5><div class="cat" id="eZL"></div>
        <div class="dims" id="eZD"><label>Desde la izq.<input id="zX" type="number" step="0.05" inputmode="decimal"></label><label>Desde el piso<input id="zY" type="number" step="0.05" inputmode="decimal"></label>
          <label>Ancho<input id="zW" type="number" step="0.05" inputmode="decimal"></label><label>Alto<input id="zH" type="number" step="0.05" inputmode="decimal"></label></div>
        <div class="cat"><button id="eZA">＋ Zona</button><button id="eZX" class="ghost">Quitar zona</button></div>
        <label class="file">Video para las zonas (MP4 o MOV)<input id="eV" type="file" accept="video/*"></label>
        <p class="tip" id="eMsg"></p></div>
      <div class="cat"><button id="sLk" title="La pieza ya no se puede elegir ni mover" style="background:#ffd36b;color:#1a1200;font-weight:700">🔒 Bloquear</button><button id="sRot">Girar 90°</button><button id="sDup">Duplicar</button><button id="sDel">Borrar</button><button id="sTr" hidden>Parar / acostar</button><button id="sPose" hidden>Sentar / parar</button></div><div class="dims" id="sTrA" hidden><label>Inclinar °<input id="sTz" type="number" step="15"></label><label>Rodar °<input id="sTx" type="number" step="15"></label></div><p class="tip" id="sLkMsg">Bloquear deja la pieza fija: ya no se elige ni se mueve. «Desbloquear todo» (abajo) la suelta.</p>
      <div class="cat"><button data-al="sala">Centrar en la pared</button><button data-al="pegar">Pegar a la pared</button><button data-al="izq">Base: izquierda</button><button data-al="der">Base: derecha</button><button data-al="cen">Base: centro</button><button data-al="frente">Base: frente</button><button data-al="fondo">Base: fondo</button><button data-al="arriba">Base: arriba</button><button data-al="abajo">Base: abajo</button><button data-al="pIzq">Pegar a su izquierda</button><button data-al="pDer">Pegar a su derecha</button><button id="aBase">Cambiar base</button><button data-al="x">Alinear centros ↔</button><button data-al="z">Alinear centros ↕</button><button data-al="rep">Repartir parejo</button></div>
      <div class="cat"><button id="sDrop">Dejar caer</button><button id="sUndo">Deshacer</button><button id="sGrp" hidden>Agrupar</button><button id="sUng" hidden>Desagrupar</button></div></div>
    <p class="tip">Arrastra una pieza para moverla; se acomoda cada 25 cm y se sube sola a una tarima. Flechas: roja de lado, azul al fondo, verde para subir o bajar; el aro amarillo la gira. Shift + clic suma piezas para agruparlas. Se guarda en este equipo.</p>
    <div class="cat"><button id="tUndo" class="ghost">Deshacer</button><button id="tRes" class="ghost">Rescatar piezas</button><button id="tUnlk" class="ghost">Desbloquear todo</button><button id="tStart" class="ghost">Montaje de arranque</button><button id="tClear" class="ghost">Vaciar salón</button></div>`;
  // pestañas como en el menú del Quest: Salón, Agregar, Pieza, Luces, Mesas y Capas; al elegir una pieza se abre «Pieza»
  { const TABS = [['salon', 'Salón'], ['agregar', 'Agregar'], ['pieza', 'Pieza'], ['luces', 'Luces'], ['mesas', 'Mesas'], ['capas', 'Capas']]; let tab = 'salon';
    [...P.children].forEach(el => { const h = el.tagName === 'H5' ? el.textContent.trim() : '';
      if (el.classList.contains('unit')) tab = 'salon'; else if (h === 'Agregar') tab = 'agregar'; else if (h === 'Luces' || el.querySelector?.('[data-amb]')) tab = 'luces';
      else if (h.startsWith('Mesas')) tab = 'mesas'; else if (h === 'Capas') tab = 'capas'; else if (el.id === 'tSel') tab = 'pieza'; else if (tab === 'pieza') tab = 'todas';
      el.dataset.tab = tab; });
    const bar = document.createElement('div'); bar.className = 'tabs'; bar.innerHTML = TABS.map(([k, n]) => `<button data-tab-b="${k}">${n}</button>`).join(''); P.prepend(bar);
    // medidas del salón: chiquitas arriba, siempre a la mano y editables (casi no cambian)
    { const dims = P.querySelector('.dims'), mini = document.createElement('div'); mini.className = 'mini'; mini.innerHTML = '<span>Salón</span>'; dims.dataset.tab = 'todas'; mini.append(dims); bar.prepend(mini); }
    const none = document.createElement('p'); none.className = 'tip'; none.dataset.tab = 'pieza'; none.textContent = 'Toca una pieza en el salón (Shift + clic para sumar varias) y aquí salen sus medidas, color, arte, video, luz, escaleras, alinear, agrupar y dejar caer.'; const tSelEl = P.querySelector('#tSel'); tSelEl.before(none);
    const show = k => { P.dataset.cur = k; bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tabB === k)); P.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('tabOff', !(el.dataset.tab === k || el.dataset.tab === 'todas'))); none.hidden = !tSelEl.hidden; P.scrollTop = 0; };
    bar.addEventListener('click', e => { const b = e.target.closest('[data-tab-b]'); if (b) show(b.dataset.tabB); });
    new MutationObserver(() => { if (!tSelEl.hidden && P.dataset.cur !== 'pieza') show('pieza'); none.hidden = !tSelEl.hidden; }).observe(tSelEl, { attributes: true, attributeFilter: ['hidden'] });
    show('salon'); }
  P.hidden = true; V3.appendChild(P);
  const css = document.createElement('style'); css.textContent = `
    #v3 .tp .tabs{position:sticky;top:-14px;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:-6px -6px 10px;padding:8px 6px;background:rgba(6,18,31,.97);border-bottom:1px solid rgba(160,230,255,.3)}#v3 .tp .tabs button{min-height:36px;padding:0 4px;font-size:13px}#v3 .tp .tabs button.on{background:#5ee7ff;color:#04101c}#v3 .tp .tabOff{display:none!important}
    #v3 .tp{position:absolute;right:16px;top:72px;width:320px;max-height:calc(100% - 150px);overflow:auto;background:rgba(6,18,31,.9);border:1px solid rgba(160,230,255,.45);border-radius:14px;padding:14px 16px}
    #v3 .tp h5{margin:6px 0 8px;font:800 16px Archivo}#v3 .tp h5 small{font:400 12px Archivo;color:#b9d6ea}
    #v3 .tp .dims{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#v3 .tp .tabs .mini{grid-column:1/-1;display:flex;align-items:center;gap:6px;margin-bottom:2px}#v3 .tp .tabs .mini>span{font-size:11px;font-weight:700;color:#ffd36b}#v3 .tp .tabs .mini .dims{flex:1;gap:4px}#v3 .tp .tabs .mini label{display:flex;align-items:center;gap:3px;font-size:10px;margin:0}#v3 .tp .tabs .mini input{min-height:0;height:24px;padding:0 4px;font-size:12px;width:100%}
    #v3 .tp label{display:flex;flex-direction:column;font-size:12px;color:#b9d6ea;gap:3px}
    #v3 .tp input{width:100%;min-height:40px;border-radius:8px;border:1px solid rgba(160,230,255,.5);background:#04101c;color:#fff;font:700 16px Archivo;padding:0 8px}
    #v3 .tp .cat{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}#v3 .tp [hidden]{display:none!important}#v3 .tp .cat button{min-height:40px;padding:0 12px;font-size:13px}
    #v3 .tp label.col{flex-direction:row;align-items:center;gap:10px;margin:8px 0}#v3 .tp input[type=color]{width:56px;min-height:36px;padding:2px}
    #v3 .tp label.file{display:block;text-align:center;padding:10px;border:1px dashed rgba(160,230,255,.6);border-radius:10px;cursor:pointer;margin:4px 0;font-size:13px;color:#fff}#v3 .tp label.file input{display:none}
    #v3 .tp select{width:100%;min-height:40px;border-radius:8px;border:1px solid rgba(160,230,255,.5);background:#04101c;color:#fff;font:700 14px Archivo;padding:0 4px}
    #v3 .tp label.chk{flex-direction:row;align-items:center;gap:6px;font-size:13px;color:#fff}#v3 .tp label.chk input{width:18px;min-height:18px}
    #v3 .tp #tCapas button.off{opacity:.45;text-decoration:line-through}
    #v3 .tp .unit{display:flex;gap:6px;align-items:center;font-size:12px;color:#b9d6ea;margin-bottom:4px}#v3 .tp .unit button{min-height:32px;padding:0 10px;font-size:12px}#v3 .tp .unit button.on{background:#5ee7ff;color:#04101c}
    #v3 .tp .tip{font-size:12px;color:#9fc3d8;margin:6px 0 10px}#v3 .tp .ghost{min-height:36px;font-size:12px;opacity:.8}
    @media(max-width:700px){#v3 .tp{left:12px;right:12px;width:auto;top:auto;bottom:12px;max-height:42%}}`;
  document.head.appendChild(css);
  const $ = id => P.querySelector('#' + id);
  // unidad de las medidas: metros o centímetros (se guarda en el equipo)
  let U = 1; try { U = +localStorage.getItem('mpp-taller-unidad') || 1; } catch {}
  const fu = v => U === 100 ? `${Math.round(v * 100)} cm` : `${m1(v)} m`;
  const sh = v => U === 100 ? Math.round(v * 100) : Math.round(v * 100) / 100;
  function setUnit(u) { U = u; try { localStorage.setItem('mpp-taller-unidad', u); } catch {}
    P.querySelectorAll('[data-u]').forEach(b => b.classList.toggle('on', +b.dataset.u === U));
    ['tW', 'tH', 'tD', 'sW', 'sH', 'sD'].forEach(id => { const el = $(id); el.step = U === 100 ? (id[0] === 't' ? 10 : 5) : (id[0] === 't' ? .5 : .05); });
    if (room) drawRoom(); if (st && cur()) outline(); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b) setUnit(+b.dataset.u); });

  // ---------- guardar ----------
  // deshacer: cada cambio guardado deja una foto del estado anterior (hasta 60 pasos)
  let hist = [], snap = null;
  const save = () => { try { vacColors(); } catch {} const j = JSON.stringify(st); if (snap && j !== snap) { hist.push(snap); if (hist.length > 60) hist.shift(); } snap = j; try { localStorage.setItem(key, j); } catch {} };
  function undo() { if (!hist.length || !active) return false; const prev = hist.pop(); drag = null;
    pieces.forEach(g => world.remove(g)); pieces.clear(); lucesReales = 0; st = JSON.parse(prev); room = st.room; snap = prev; sel = null; multi = [];
    drawRoom(); st.items.forEach(place); outline(); setUnit(U); drawMesas(); drawCapas(); try { localStorage.setItem(key, prev); } catch {} return true; }
  const aDummy = o => { if (o.type === 'hombre' || o.type === 'mujer') { const c = o.type === 'hombre' ? { type: 'polar', w: .57, d: .31 } : { type: 'polarM', w: .48, d: .27 }; Object.assign(o, c); delete o.pose; } return o; };
  const load = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.room && Array.isArray(v.items)) { v.items.forEach(aDummy); return v; } } catch {} return null; };

  // ---------- salón ----------
  const wallM = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: .16, roughness: .3, metalness: .1, side: THREE.DoubleSide, depthWrite: false });
  let alfS = null; const alfombraSalon = () => alfS || (alfS = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#2a2230'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,240,220'},${Math.random() * .06})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    g.strokeStyle = 'rgba(201,161,74,.2)'; g.lineWidth = 4; for (let k = 0; k < 4; k++) { const x = (k % 2) * 256 + 128, y = Math.floor(k / 2) * 256 + 128; g.beginPath(); for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; g.ellipse(x + Math.cos(t) * 54, y + Math.sin(t) * 54, 40, 16, t, 0, Math.PI * 2); } g.stroke(); g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })());
  // ---------- calidad: reflejos (entorno), sombras de una luz principal y brillo ----------
  let envTex = null, prevEnv, keyL = null; const Rr = ctx.R || null;
  function setCalidad(q) { if (st) st.cal = q; const scene = (() => { let r = world; while (r.parent) r = r.parent; return r; })(), alta = q !== 'ligera';
    if (Rr && alta && !envTex) { const pm = new THREE.PMREMGenerator(Rr); envTex = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); }
    if (prevEnv === undefined) prevEnv = scene.environment; scene.environment = alta && envTex ? envTex : prevEnv; if ('environmentIntensity' in scene) { scene.environmentIntensity = alta ? .55 : 1; scene.userData.envBase = scene.environmentIntensity; }
    if (Rr) { Rr.shadowMap.enabled = alta; Rr.shadowMap.type = THREE.PCFSoftShadowMap; }
    if (!keyL) { keyL = new THREE.DirectionalLight(0xfff4e6, 1.5); keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); keyL.shadow.bias = -.0004; keyL.shadow.normalBias = .02; world.add(keyL, keyL.target); }
    const r = Math.max(room.w, room.d) * .65; keyL.position.set(-room.w * .45, room.h + 3, room.d * .55); Object.assign(keyL.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: room.h + 30 }); keyL.shadow.camera.updateProjectionMatrix(); keyL.visible = alta; if (st && salaObjs.length) applySala(true);
    world.traverse(o => { if (o.isMesh && !(o.material?.blending === THREE.AdditiveBlending) && !o.material?.transparent) { o.castShadow = alta && !o.userData.noShadow; o.receiveShadow = alta; } if (o.material) [].concat(o.material).forEach(x => { x.needsUpdate = true; }); });
    P.querySelectorAll('[data-cal]').forEach(b => b.classList.toggle('on', b.dataset.cal === (alta ? 'alta' : 'ligera'))); }
  function sombras(g) { if (!keyL?.visible) return; g.traverse(o => { if (o.isMesh && o.material?.blending !== THREE.AdditiveBlending && !o.material?.transparent) { o.castShadow = true; o.receiveShadow = true; } }); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-cal]'); if (b) { setCalidad(b.dataset.cal); save(); } });
  function drawRoom() {
    if (roomGroup) { world.remove(roomGroup); roomGroup.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== wallM) { o.material.map?.dispose(); o.material.dispose(); } }); }
    handles = []; const { w, h, d } = room; const g = roomGroup = new THREE.Group(); world.add(g);
    const ft = alfombraSalon().clone(); ft.needsUpdate = true; ft.repeat.set(w / 2, d / 2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: ft, roughness: .95 })); fl.receiveShadow = true;
    fl.rotation.x = -Math.PI / 2; fl.position.y = .005; g.add(fl);
    const pts = []; for (let x = -w / 2; x <= w / 2 + 1e-6; x += 1) pts.push(x, .01, -d / 2, x, .01, d / 2);
    for (let z = -d / 2; z <= d / 2 + 1e-6; z += 1) pts.push(-w / 2, .01, z, w / 2, .01, z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3f7ea6, transparent: true, opacity: .55 })));
    const t = .15;
    [[w, h, t, 0, h / 2, -d / 2 - t / 2], [t, h, d, -w / 2 - t / 2, h / 2, 0], [t, h, d, w / 2 + t / 2, h / 2, 0]].forEach(([a, b, c, x, y, z]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), wallM); m.position.set(x, y, z); g.add(m); });
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: 0x5ee7ff }));
    box.position.y = h / 2; g.add(box);
    const cota = (text, x, y, z, ry = 0, rx = 0) => { const l = label((c, W, H) => { c.textAlign = 'center'; c.fillStyle = 'rgba(4,14,26,.8)'; c.beginPath(); c.roundRect(0, 0, W, H, 18); c.fill();
      c.fillStyle = '#ffd36b'; c.font = '800 58px Archivo'; c.fillText(text, W / 2, 70); }, 420, 100, 2.4); l.position.set(x, y, z); l.rotation.set(rx, ry, 0); l.material.side = THREE.DoubleSide; g.add(l); };
    cota(`Ancho ${fu(w)}`, 0, .02, d / 2 + .9, 0, -Math.PI / 2);
    cota(`Fondo ${fu(d)}`, w / 2 + .9, .02, 0, Math.PI / 2, -Math.PI / 2);
    cota(`Alto ${fu(h)}`, -w / 2, h + .5, -d / 2);
    // sin esferas para jalar: el tamaño del salón se cambia solo con los números de arriba
    $('tW').value = sh(w); $('tH').value = sh(h); $('tD').value = sh(d); drawSala(g);
  }

  // ---------- piezas ----------
  const mat = (c, e = 0, ei = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: .45, metalness: .2, emissive: e, emissiveIntensity: ei });
  // ---------- arte de mamparas: el frente muestra la medida visible y el rebase da la vuelta por los cantos ----------
  const artImgs = new Map(); // id -> HTMLImageElement
  const artKey = id => 'mpp-art-' + id; const artId = it => it.tira ? 'tira-' + it.tira : it.id;
  const getArt = it => { if (!it.art) return null; const aid = artId(it); let im = artImgs.get(aid); if (im) return im.complete ? im : null;
    let src = null; try { src = localStorage.getItem(artKey(aid)); } catch {} if (!src) return null;
    im = new Image(); im.onload = () => { st.items.filter(o => artId(o) === aid).forEach(place); const c = cur(); if (c && artId(c) === aid) { artInfo(c); modInfo(c); } }; im.src = src; artImgs.set(aid, im); return null; };
  const fitInfo = (it, im) => { const b = (it.bleed ?? 5) / 100, W = it.w + 2 * b, H = it.h + 2 * b, a = im.naturalWidth / im.naturalHeight, t = W / H;
    return { b, W, H, a, t, off: Math.abs(a / t - 1) }; };
  function artMats(it) { const im = getArt(it), back = mat(0x9aa3ad), plain = mat(0xf2f4f7);
    if (!im) return [plain, plain, plain, plain, plain, back];
    const { b, W, H, a, t } = fitInfo(it, im), e = Math.min(b, it.d);
    // si la proporción no cuadra, se recorta al centro (no se estira)
    const kx = a > t ? t / a : 1, ky = a < t ? a / t : 1;
    const tex = (u0, ur, v0, vr) => { const x = new THREE.Texture(im); x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true;
      x.repeat.set(ur * kx, vr * ky); x.offset.set(.5 + (u0 - .5) * kx, .5 + (v0 - .5) * ky); return new THREE.MeshStandardMaterial({ map: x, roughness: .6 }); };
    return [tex((b + it.w) / W, e / W, b / H, it.h / H), tex((b - e) / W, e / W, b / H, it.h / H),
      tex(b / W, it.w / W, (b + it.h) / H, e / H), tex(b / W, it.w / W, (b - e) / H, e / H), tex(b / W, it.w / W, b / H, it.h / H), back]; }
  // ---------- video en la pantalla LED: el archivo se guarda en este equipo (IndexedDB); si no se puede, dura mientras esté abierta la página ----------
  const memMedia = new Map();
  const idb = (() => { let p; const db = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('mpp-taller-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
    const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction('v', mode), q = fn(t.objectStore('v')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    return { put: (k, v) => { memMedia.set(k, v); return tx('readwrite', s => s.put(v, k)).catch(() => {}); }, get: k => memMedia.has(k) ? Promise.resolve(memMedia.get(k)) : tx('readonly', s => s.get(k)).catch(() => null) }; })();
  const vids = new Map(); // id del video -> { video, tex }
  // ---------- animación de prueba hecha con código: barras de color, cuenta regresiva de cine y logo de Polar (12 s, en ciclo) ----------
  const DEMO = 'demo:polar', DEMO_ITEM = { k: DEMO, name: 'Intro Polar', kind: 'vid', thumb: '' };
  function demoVideo() { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d'), logo = new Image(); logo.src = POLAR_LOGO;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; let t = 0, last = performance.now(); const clones = new Set();
    tex.clone = function () { const k = THREE.CanvasTexture.prototype.clone.call(this); clones.add(k); k.addEventListener('dispose', () => clones.delete(k)); return k; };
    const video = { videoWidth: 960, videoHeight: 540, duration: 12, paused: false, muted: true, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } };
    const W = 960, H = 540, ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    const bars = () => { const top = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'], bw = W / 7;
      top.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * bw, 0, bw + 1, H * .67); });
      ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * bw, H * .67, bw + 1, H * .08); });
      ['#00214c', '#ffffff', '#32006a', '#131313', '#090909', '#131313', '#1d1d1d'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * W / 7, H * .75, W / 7 + 1, H * .25); });
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(W / 2 - 230, H * .34, 460, 70); g.fillStyle = '#fff'; g.font = '700 34px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('POLAR MULTIMEDIA · PRUEBA', W / 2, H * .34 + 47); };
    const leader = (u) => { const n = 5 - Math.floor(u), f = u % 1; g.fillStyle = '#9a9a96'; g.fillRect(0, 0, W, H);
      g.save(); g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 600, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.closePath(); g.fillStyle = '#6b6b67'; g.fill(); g.restore();
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
      g.strokeStyle = '#f2f2ee'; g.lineWidth = 7; [190, 160].forEach(r => { g.beginPath(); g.arc(W / 2, H / 2, r, 0, Math.PI * 2); g.stroke(); });
      g.fillStyle = '#111'; g.font = '900 250px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, W / 2, H / 2 + 12); g.textBaseline = 'alphabetic';
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .25})`; g.fillRect(Math.random() * W, 0, 1 + Math.random() * 2, H); }
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .5})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      const vg = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .65); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); };
    const intro = (u) => { g.fillStyle = '#04070d'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) { const y = H * (.2 + i * .15) + Math.sin(u * 1.4 + i) * 18, gr = g.createLinearGradient(0, y - 60, 0, y + 60); const cs = ['76,214,214', '226,0,122', '76,214,214', '120,90,255', '76,214,214'][i];
        gr.addColorStop(0, `rgba(${cs},0)`); gr.addColorStop(.5, `rgba(${cs},${.12 * ease(u / 1.2)})`); gr.addColorStop(1, `rgba(${cs},0)`); g.fillStyle = gr; g.fillRect(0, y - 60, W, 120); }
      if (logo.complete && logo.naturalWidth) { const a = ease(u / 1.1), sc = .86 + .14 * ease(u / 1.6), lw = W * .62 * sc, lh = lw * logo.naturalHeight / logo.naturalWidth;
        g.globalAlpha = a; g.drawImage(logo, (W - lw) / 2, (H - lh) / 2 - 20, lw, lh); g.globalAlpha = 1;
        const sx = (u - 1.2) / 1.4; if (sx > 0 && sx < 1) { g.save(); g.globalCompositeOperation = 'lighter'; const x = -200 + sx * (W + 400), sh = g.createLinearGradient(x - 80, 0, x + 80, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.35)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect((W - lw) / 2, (H - lh) / 2 - 20, lw, lh); g.restore(); } }
      if (u > 3.4) { g.fillStyle = `rgba(0,0,0,${ease((u - 3.4) / .6)})`; g.fillRect(0, 0, W, H); } };
    const frame = () => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; if (video.paused) return; t = (t + dt) % 12;
      if (t < 2.5) bars(); else if (t < 7.5) leader(t - 2.5); else if (t < 7.75) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } else intro(t - 7.75); tex.needsUpdate = true; clones.forEach(k => { k.needsUpdate = true; }); };
    frame(); setInterval(frame, 33); return { video, tex }; }
  const DEMO2 = 'demo:mando', DEMO2_ITEM = { k: DEMO2, name: 'Centro de mando', kind: 'vid', thumb: '' };
  // animación genérica de «centro de mando»: radar, mapa de puntos, huella y datos que corren (sin marcas)
  function mandoVideo() { const W = 960, H = 540, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const clones = new Set(); tex.clone = function () { const k = THREE.CanvasTexture.prototype.clone.call(this); clones.add(k); k.addEventListener('dispose', () => clones.delete(k)); return k; };
    const video = { videoWidth: W, videoHeight: H, duration: 20, paused: false, muted: true, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } };
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, blobs = Array.from({ length: 9 }, () => [rnd() * .8 + .1, rnd() * .6 + .2, rnd() * .12 + .05]);
    const dots = []; for (let y = 0; y < 30; y++) for (let x = 0; x < 64; x++) { const u = x / 64, v = y / 30; if (blobs.some(([bx, by, r]) => (u - bx) ** 2 / 1.6 + (v - by) ** 2 < r * r)) dots.push([u, v]); }
    const pins = [3, 41, 77, 120, 160, 199].map(i => dots[i % dots.length]), hex = Array.from({ length: 40 }, () => Array.from({ length: 6 }, () => Math.floor(rnd() * 65536).toString(16).padStart(4, '0').toUpperCase()).join(' '));
    let t = 0, last = performance.now();
    const frame = () => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; if (video.paused) return; t += dt;
      g.fillStyle = '#03070d'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(94,231,255,.07)'; g.lineWidth = 1; for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const mx = 250, my = 70, mw = 460, mh = 300; g.fillStyle = 'rgba(94,231,255,.55)'; dots.forEach(([u, v]) => g.fillRect(mx + u * mw, my + v * mh, 3, 3));
      pins.forEach(([u, v], i) => { const k = (t * .8 + i * .37) % 1, px = mx + u * mw, py = my + v * mh; g.strokeStyle = `rgba(255,60,70,${1 - k})`; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 4 + k * 22, 0, 7); g.stroke(); g.fillStyle = '#ff3c46'; g.fillRect(px - 2, py - 2, 5, 5); });
      const [tu, tv] = pins[Math.floor(t / 2.5) % pins.length], tx = mx + tu * mw, ty = my + tv * mh; g.strokeStyle = '#ffd36b'; g.lineWidth = 2; g.strokeRect(tx - 18, ty - 18, 36, 36); g.beginPath(); g.moveTo(mx, ty); g.lineTo(mx + mw, ty); g.moveTo(tx, my); g.lineTo(tx, my + mh); g.globalAlpha = .35; g.stroke(); g.globalAlpha = 1;
      const rx = 125, ry = 200, rr = 95; g.strokeStyle = 'rgba(125,255,154,.5)'; [1, .66, .33].forEach(f => { g.beginPath(); g.arc(rx, ry, rr * f, 0, 7); g.stroke(); }); g.beginPath(); g.moveTo(rx - rr, ry); g.lineTo(rx + rr, ry); g.moveTo(rx, ry - rr); g.lineTo(rx, ry + rr); g.stroke();
      const a = t * 1.6; g.save(); g.beginPath(); g.moveTo(rx, ry); g.arc(rx, ry, rr, a - .6, a); g.closePath(); g.fillStyle = 'rgba(125,255,154,.25)'; g.fill(); g.restore(); g.strokeStyle = '#7dff9a'; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke();
      [[.4, 1.1], [.7, 3.6], [.55, 5.2]].forEach(([d, b]) => { const f = ((a - b) % 6.283 + 6.283) % 6.283; if (f < 2.5) { g.fillStyle = `rgba(125,255,154,${1 - f / 2.5})`; g.beginPath(); g.arc(rx + Math.cos(b) * rr * d, ry + Math.sin(b) * rr * d, 4, 0, 7); g.fill(); } });
      const fx = 835, fy = 200; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const sc = (Math.sin(t * 2 - i * .5) + 1) / 2; g.strokeStyle = `rgba(94,231,255,${.25 + .6 * sc})`; g.beginPath(); g.ellipse(fx, fy + i * 3, 12 + i * 8, 18 + i * 9, 0, Math.PI * (1.05 + i * .02), Math.PI * (1.95 - i * .02)); g.stroke(); }
      const scan = fy - 90 + ((t * 60) % 180); g.fillStyle = 'rgba(94,231,255,.35)'; g.fillRect(fx - 85, scan, 170, 3);
      g.font = '600 13px ui-monospace, monospace'; g.fillStyle = 'rgba(94,231,255,.7)'; g.textAlign = 'left'; const off = Math.floor(t * 4); for (let i = 0; i < 9; i++) g.fillText(hex[(i + off) % hex.length], 30, 420 + i * 13);
      g.textAlign = 'right'; for (let i = 0; i < 9; i++) g.fillText(hex[(i * 3 + off) % hex.length], W - 30, 420 + i * 13);
      g.textAlign = 'center'; g.font = '800 30px Archivo, sans-serif'; g.fillStyle = Math.floor(t * 1.5) % 2 ? '#ff3c46' : 'rgba(255,60,70,.55)'; g.fillText('ACCESO CLASIFICADO', W / 2, 44);
      g.font = '700 16px Archivo, sans-serif'; g.fillStyle = '#b9d6ea'; g.fillText(`MISIÓN EN CURSO · ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t) % 60).padStart(2, '0')}`, W / 2, 400); g.fillText('ANÁLISIS DE HUELLA', fx, 330); g.fillText('RADAR', rx, 330);
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = (t * 30) % 4; y < H; y += 4) g.fillRect(0, y, W, 1);
      tex.needsUpdate = true; clones.forEach(k => { k.needsUpdate = true; }); };
    frame(); setInterval(frame, 40); return { video, tex }; }
  // pantallas de tres: la central con la portada de la misión (deja aire para la presentación) y las laterales con ambiente vertical que no compite
  const DEMO3 = 'demo:mision', DEMO3_ITEM = { k: DEMO3, name: 'Portada de misión', kind: 'vid', thumb: '' };
  const DEMOA = 'demo:ambA', DEMOA_ITEM = { k: DEMOA, name: 'Ambiente izquierda', kind: 'vid', thumb: '' };
  const DEMOB = 'demo:ambB', DEMOB_ITEM = { k: DEMOB, name: 'Ambiente derecha', kind: 'vid', thumb: '' };
  /* reloj común de las tres pantallas (no se desfasan); __reloj fija la hora para pruebas */
  const EPOCA = performance.now(); let relojFijo = null; const reloj = () => relojFijo ?? (performance.now() - EPOCA) / 1000;
  /* rayo: cada 12 s un emisor aparece en la lateral izquierda, dispara, el rayo cruza la principal e impacta en la derecha.
     Coordenadas del frente en metros (centro de la principal = 0, piso de pantalla = 0): laterales de 1 m pegadas a la orilla de la principal, más adelante: izq. −3.5…−2.5, principal −2.5…2.5, der. 2.5…3.5, alto 3 */
  const RAYO = { ciclo: 12, sale: 8.4, v: 11, x0: -3.05, y0: 2.35, x1: 3.0, y1: 2.05 };
  function rayo(g, t, W, H, xa, xb) { const R = RAYO, p = t % R.ciclo, X = x => (x - xa) / (xb - xa) * W, Y = y => H - y / 3 * H, m = W / (xb - xa) / 100; /* px por cm */
    const yAt = x => R.y0 + (R.y1 - R.y0) * (x - R.x0) / (R.x1 - R.x0), tLlega = R.sale + (R.x1 - R.x0) / R.v;
    if (xa < R.x0 && R.x0 < xb && p > 6.8 && p < 10.6) { /* emisor que aparece y se va */
      const ent = Math.min(1, (p - 6.8) / .8), sal = p > 9.8 ? Math.min(1, (p - 9.8) / .8) : 0, k = ent * (1 - sal), ex = X(R.x0) - (1 - k) * 60 * m, ey = Y(R.y0);
      g.save(); g.globalAlpha = k; g.fillStyle = '#1d232c'; g.strokeStyle = '#7d8b9a'; g.lineWidth = 2 * m;
      g.fillRect(ex - 34 * m, ey - 9 * m, 40 * m, 18 * m); g.strokeRect(ex - 34 * m, ey - 9 * m, 40 * m, 18 * m); g.fillRect(ex + 6 * m, ey - 4 * m, 14 * m, 8 * m); g.fillRect(ex - 26 * m, ey + 9 * m, 10 * m, 16 * m);
      const carga = p < R.sale ? Math.max(0, (p - 7.6) / (R.sale - 7.6)) : Math.max(0, 1 - (p - R.sale) / .6), r = (4 + 16 * carga) * m;
      const gl = g.createRadialGradient(ex + 20 * m, ey, 0, ex + 20 * m, ey, r * 2.2); gl.addColorStop(0, 'rgba(255,255,255,' + carga + ')'); gl.addColorStop(.3, 'rgba(255,40,60,' + carga + ')'); gl.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = gl; g.beginPath(); g.arc(ex + 20 * m, ey, r * 2.2, 0, 7); g.fill(); g.restore(); }
    if (p >= R.sale && p < tLlega + .7) { const cab = Math.min(R.x1, R.x0 + (p - R.sale) * R.v), col = Math.max(R.x0, cab - 3.2), fade = p > tLlega + .25 ? 1 - (p - tLlega - .25) / .45 : 1;
      const a = Math.max(col, xa - .05), b = Math.min(cab, xb + .05); if (b > a) { g.save(); g.globalAlpha = fade; g.lineCap = 'round';
        [[14, 'rgba(255,30,50,.25)'], [7, 'rgba(255,40,60,.8)'], [2.5, '#fff']].forEach(([w, c]) => { g.strokeStyle = c; g.lineWidth = w * m; g.beginPath(); g.moveTo(X(a), Y(yAt(a))); g.lineTo(X(b), Y(yAt(b))); g.stroke(); }); g.restore(); } }
    if (xa < R.x1 && R.x1 < xb && p >= tLlega - .02) { const q = p - tLlega, ix = X(R.x1), iy = Y(R.y1);
      if (q < 3.4) { g.save(); g.globalAlpha = Math.max(0, 1 - q / 3.4) * .9; g.fillStyle = '#120806'; g.beginPath(); g.ellipse(ix, iy, 22 * m, 16 * m, .3, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,120,40,.8)'; g.lineWidth = 2 * m; g.beginPath(); g.ellipse(ix, iy, 22 * m, 16 * m, .3, 0, 7); g.stroke();
        for (let i = 0; i < 7; i++) { const an = i * .9 + .4; g.beginPath(); g.moveTo(ix + Math.cos(an) * 18 * m, iy + Math.sin(an) * 13 * m); g.lineTo(ix + Math.cos(an) * 34 * m, iy + Math.sin(an) * 26 * m); g.stroke(); } g.restore(); }
      if (q < .5) { const r = (30 + 160 * q) * m, gl = g.createRadialGradient(ix, iy, 0, ix, iy, r); gl.addColorStop(0, 'rgba(255,255,255,' + (1 - q * 2) + ')'); gl.addColorStop(.35, 'rgba(255,90,60,' + (1 - q * 2) * .8 + ')'); gl.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = gl; g.beginPath(); g.arc(ix, iy, r, 0, 7); g.fill(); }
      if (q < 1.1) { let sd = 5; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = '#ffd36b';
        for (let i = 0; i < 26; i++) { const an = Math.PI * (.55 + rn() * .9), sp = (60 + rn() * 140) * m, sx = ix + Math.cos(an) * sp * q, sy = iy + Math.sin(an) * sp * q * -1 + 240 * m * q * q; g.globalAlpha = 1 - q / 1.1; g.fillRect(sx, sy, 3 * m, 3 * m); } g.globalAlpha = 1; } } }
  function canvasVid(W, H, draw) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const clones = new Set(); tex.clone = function () { const k = THREE.CanvasTexture.prototype.clone.call(this); clones.add(k); k.addEventListener('dispose', () => clones.delete(k)); return k; };
    const video = { videoWidth: W, videoHeight: H, duration: 20, paused: false, muted: true, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } };
    const frame = () => { if (video.paused) return; draw(g, reloj(), W, H); tex.needsUpdate = true; clones.forEach(k => { k.needsUpdate = true; }); };
    frame(); setInterval(frame, 40); return { video, tex }; }
  function misionVideo() { return canvasVid(960, 576, (g, t, W, H) => {
    g.fillStyle = '#03070d'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(94,231,255,.06)'; g.lineWidth = 1; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const m = 34, L = 46; g.strokeStyle = 'rgba(94,231,255,.85)'; g.lineWidth = 3; [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { g.beginPath(); g.moveTo(x + sx * L, y); g.lineTo(x, y); g.lineTo(x, y + sy * L); g.stroke(); });
    g.textAlign = 'left'; g.font = '700 15px ui-monospace, monospace'; g.fillStyle = 'rgba(94,231,255,.8)'; g.fillText('EXPEDIENTE 0027 · NIVEL 5', m + 14, m + 28); g.textAlign = 'right'; g.fillStyle = Math.floor(t * 1.5) % 2 ? '#ff3c46' : 'rgba(255,60,70,.5)'; g.fillText('● EN VIVO', W - m - 14, m + 28);
    g.textAlign = 'center'; g.fillStyle = '#e8f4ff'; g.font = '800 64px Archivo, sans-serif'; g.fillText('OPERACIÓN', W / 2, H / 2 - 10); g.fillStyle = 'rgba(94,231,255,.9)'; g.font = '600 20px Archivo, sans-serif'; g.fillText('TU PRESENTACIÓN VA AQUÍ', W / 2, H / 2 + 34);
    const sy = (t * 70) % H; const gr = g.createLinearGradient(0, sy - 40, 0, sy); gr.addColorStop(0, 'rgba(94,231,255,0)'); gr.addColorStop(1, 'rgba(94,231,255,.18)'); g.fillStyle = gr; g.fillRect(0, sy - 40, W, 40);
    g.font = '600 13px ui-monospace, monospace'; g.fillStyle = 'rgba(185,214,234,.75)'; g.fillText(`T+ ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t) % 60).padStart(2, '0')} · CANAL SEGURO`, W / 2, H - m - 14);
    rayo(g, t, W, H, -2.5, 2.5); g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = (t * 30) % 4; y < H; y += 4) g.fillRect(0, y, W, 1); }); }
  function ambVideo(der) { let sd = der ? 29 : 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const cols = Array.from({ length: 9 }, () => ({ v: 30 + rnd() * 70, o: rnd() * 1000, s: Array.from({ length: 40 }, () => Math.floor(rnd() * 16).toString(16).toUpperCase()) }));
    return canvasVid(320, 960, (g, t, W, H) => { g.fillStyle = '#02060b'; g.fillRect(0, 0, W, H);
      g.font = '700 16px ui-monospace, monospace'; g.textAlign = 'center'; cols.forEach((c, i) => { const x = 18 + i * 35; for (let j = 0; j < 40; j++) { const y = ((c.o + t * c.v + j * 22) % (H + 60)) - 30, a = j / 40; g.fillStyle = `rgba(94,231,255,${.06 + .3 * a})`; g.fillText(c.s[(j + Math.floor(t * 3)) % 40], x, y); } });
      const rx = W / 2, ry = der ? 720 : 560, rr = 105; g.strokeStyle = 'rgba(125,255,154,.55)'; g.lineWidth = 2; [1, .66, .33].forEach(f => { g.beginPath(); g.arc(rx, ry, rr * f, 0, 7); g.stroke(); });
      const a = t * (der ? -1.3 : 1.3); g.beginPath(); g.moveTo(rx, ry); g.arc(rx, ry, rr, a - .6, a); g.closePath(); g.fillStyle = 'rgba(125,255,154,.22)'; g.fill(); g.strokeStyle = '#7dff9a'; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke();
      const fy = der ? 470 : 790; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const sc = (Math.sin(t * 2 - i * .5) + 1) / 2; g.strokeStyle = `rgba(94,231,255,${.2 + .6 * sc})`; g.beginPath(); g.ellipse(W / 2, fy + i * 3, 10 + i * 9, 16 + i * 10, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
      for (let k = 0; k < 3; k++) { const p = ((t * .35 + k / 3) % 1), y = p * H; g.strokeStyle = `rgba(255,40,60,${.75 - .5 * Math.abs(p - .5)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(der ? W : 0, y); g.lineTo(der ? 0 : W, y + (der ? -1 : 1) * 120); g.stroke(); }
      g.font = '800 22px Archivo, sans-serif'; g.fillStyle = 'rgba(232,244,255,.85)'; g.fillText(der ? 'RASTREO' : 'VIGILANCIA', W / 2, der ? 860 : 100); g.font = '600 13px ui-monospace, monospace'; g.fillStyle = Math.floor(t * 1.2) % 2 ? '#ff3c46' : 'rgba(255,60,70,.45)'; g.fillText('SEÑAL ' + (der ? 'B' : 'A') + ' · ACTIVA', W / 2, der ? 885 : 125);
      rayo(g, t, W, H, der ? 2.5 : -3.5, der ? 3.5 : -2.5); g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = (t * 30) % 4; y < H; y += 4) g.fillRect(0, y, W, 1); }); }
  const DEMOF = { [DEMO3]: misionVideo, [DEMOA]: () => ambVideo(false), [DEMOB]: () => ambVideo(true) };
  function vidFor(it) { if (DEMOF[it.vid]) { if (!vids.has(it.vid)) vids.set(it.vid, DEMOF[it.vid]()); return vids.get(it.vid); }
    if (it.vid === DEMO2) { if (!vids.has(DEMO2)) vids.set(DEMO2, mandoVideo()); return vids.get(DEMO2); }
    if (it.vid === DEMO) { if (!vids.has(DEMO)) vids.set(DEMO, demoVideo()); return vids.get(DEMO); }
    const v = vids.get(it.vid); if (v) return v.tex ? v : null; const k = it.vid; vids.set(k, { loading: true });
    idb.get(k).then(blob => { if (!blob) { vids.delete(k); return; } const video = document.createElement('video'); video.src = URL.createObjectURL(blob); video.loop = true; video.muted = true; video.playsInline = true;
      const tex = new THREE.VideoTexture(video); vids.set(k, { video, tex });
      video.addEventListener('loadedmetadata', () => { st.items.filter(o => o.vid === k).forEach(place); const c = cur(); if (c) vidInfo(c); }, { once: true }); video.play().catch(() => {}); });
    return null; }
  // apagar / encender pantallas sin perder su video; si ninguna pantalla encendida usa un video, se pausa y se calla
  const apagMat = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: .35, metalness: .1 }), esPant = o => o.type === 'led' || o.type === 'pantalla';
  function syncVids() { vids.forEach((o, k) => { const on = st.items.some(x => (esPant(x) || x.type === 'modulo') && x.vid === k && !x.apag); if (!on) { o.video.pause(); o.video.muted = true; } else if (o.video.paused && !o.userPaused) o.video.play().catch(() => {}); }); }
  function pwr(on) { const sel = members().filter(esPant); if (!sel.length) return; const v = on ?? sel.some(o => o.apag); sel.forEach(o => { if (v) delete o.apag; else o.apag = 1; place(o); }); syncVids(); save(); const c = cur(); if (c) vidInfo(c); }
  function pwrAll(on) { st.items.filter(esPant).forEach(o => { if (on) delete o.apag; else o.apag = 1; place(o); }); syncVids(); save(); const c = cur(); if (c) vidInfo(c); }
  // ajusta la pantalla a la proporción de su video (sirve para videos verticales 9:16): conserva el ancho y cambia el alto
  function fitVid() { const it = cur(), v = curVid(); if (!it || !v || !v.videoWidth || !esPant(it)) return 'Primero pon un video y espera a que cargue.'; let h = it.w * v.videoHeight / v.videoWidth;
    if (h > room.h - .2) { h = room.h - .2; it.w = h * v.videoWidth / v.videoHeight; } if (it.type === 'led') { it.w = Math.max(.5, Math.round(it.w / .5) * .5); h = Math.max(.5, Math.round(h / .5) * .5); }
    it.h = h; clampIn(it); place(it); outline(); save(); vidInfo(it); return ''; }
  const curVid = () => { const it = cur(); return it && it.vid ? vids.get(it.vid)?.video : null; };
  function vidInfo(it) { const box = $('tVid'); box.hidden = it.type !== 'led' && it.type !== 'pantalla' && it.type !== 'modulo'; if (box.hidden) return; const v = it.vid ? vids.get(it.vid)?.video : null;
    $('vOn').textContent = it.apag ? '⏻ Encender pantalla' : '⏻ Apagar pantalla'; $('vOn').classList.toggle('on', !it.apag);
    $('vX').hidden = !it.vid; $('vP').hidden = $('vS').hidden = !v;
    if (v) { $('vP').textContent = v.paused ? 'Reproducir' : 'Pausa'; $('vS').textContent = v.muted ? 'Activar sonido' : 'Silenciar'; }
    $('vMsg').textContent = !it.vid ? (it.type === 'led' ? 'Sin video: se ve la retícula de módulos de 50 cm.' : 'Sin video: pantalla en blanco.') : !v || !v.videoWidth ? 'Cargando el video…' : `${it.vname || 'Video'} · ${Math.round(v.duration || 0)} s. Si su proporción no es la de la pantalla, se recorta al centro (no se deforma); «Pantalla a la medida del video» la ajusta, también para videos verticales.`; }
  function setVideo(it, f) { const k = uid(); $('vMsg').textContent = 'Guardando el video en este equipo…'; idb.put(k, f).then(() => { it.vid = k; it.vname = f.name; save(); place(it); vidInfo(it); }); }
  $('vF').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; if (it && f) setVideo(it, f); e.target.value = ''; });
  const vidPlay = () => { const v = curVid(); if (!v) return; const o = vids.get(cur().vid); if (v.paused) { o.userPaused = 0; v.play().catch(() => {}); } else { o.userPaused = 1; v.pause(); } const it = cur(); if (it) vidInfo(it); };
  const vidSound = () => { const v = curVid(); if (!v) return; v.muted = !v.muted; if (!v.muted) v.play().catch(() => {}); const it = cur(); if (it) vidInfo(it); };
  $('vDemo').onclick = () => { const it = cur(); if (!it) return; it.vid = DEMO; it.vname = DEMO_ITEM.name; save(); place(it); vidInfo(it); };
  $('vOn').onclick = () => pwr(); $('vFit').onclick = () => { const m = fitVid(); if (m) $('vMsg').textContent = m; }; $('vAllOff').onclick = () => pwrAll(false); $('vAllOn').onclick = () => pwrAll(true);
  $('vP').onclick = vidPlay; $('vS').onclick = vidSound; $('vX').onclick = () => { const it = cur(); if (!it) return; delete it.vid; delete it.vname; save(); place(it); vidInfo(it); };
  // ---------- biblioteca: impresiones y videos cargados antes, para usarlos dentro del Quest ----------
  const BKEY = 'mpp-taller-biblio';
  const biblio = () => { let l; try { l = JSON.parse(localStorage.getItem(BKEY) || '[]'); } catch { l = []; } return l.filter(b => b.k !== DEMO && b.k !== DEMO2 && !DEMOF[b.k]).concat(DEMO_ITEM, DEMO2_ITEM, DEMO3_ITEM, DEMOA_ITEM, DEMOB_ITEM); };
  const setBiblio = l => { try { localStorage.setItem(BKEY, JSON.stringify(l.filter(b => b.k !== DEMO && b.k !== DEMO2 && !DEMOF[b.k]))); } catch {} drawBiblio(); };
  function thumbOf(f, kind) { return new Promise(res => { const url = URL.createObjectURL(f), c = document.createElement('canvas'), done = el => { const w = el.videoWidth || el.width, h = el.videoHeight || el.height, k = 220 / Math.max(w, h);
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); try { c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .7)); } catch { res(''); } URL.revokeObjectURL(url); };
    if (kind === 'img') { const im = new Image(); im.onload = () => done(im); im.onerror = () => res(''); im.src = url; }
    else { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); }; v.onseeked = () => done(v); v.onerror = () => res(''); v.src = url; } }); }
  async function addBiblio(files) { const l = biblio(); for (const f of files) { const kind = f.type.startsWith('video') ? 'vid' : 'img', k = uid(); await idb.put(k, f); l.unshift({ k, name: f.name, kind, thumb: await thumbOf(f, kind) }); } setBiblio(l.slice(0, 40)); }
  function drawBiblio() { const l = biblio(); $('bCnt').textContent = l.length ? `· ${l.length}` : ''; $('bList').innerHTML = l.slice(0, 12).map(b => `<button data-bk="${b.k}" title="${b.name.replace(/"/g, '')}" style="padding:0 8px">${b.kind === 'vid' ? '▶ ' : ''}${b.name.replace(/[<>&"]/g, '').slice(0, 24)}</button>`).join(''); }
  function useMedia(k) { const it = cur(), b = biblio().find(x => x.k === k); if (!it || !b) return 'Elige primero una mampara o una pantalla LED.';
    if (b.kind === 'vid') { if (it.type === 'modulo') { tiraOf(it).forEach(o => { o.pvid = k; o.vname = b.name; if (!o.zonas?.length) addZona(o); place(o); }); modInfo(it); save(); return ''; } if (it.type !== 'led' && it.type !== 'pantalla') return 'Los videos van en una pantalla, una pantalla LED o en las zonas de un módulo.'; it.vid = k; it.vname = b.name; save(); place(it); vidInfo(it); return ''; }
    if (it.type !== 'mampara' && it.type !== 'modulo') return 'Las impresiones van en una mampara o un módulo de tela.'; idb.get(k).then(f => f && loadArt(it, f)); return ''; }
  $('bF').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addBiblio(fs); });
  P.addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (!b) return; const m = useMedia(b.dataset.bk), it = cur(); $('bMsg').textContent = m || `Listo: «${b.title}» en ${CATALOG[it.type].n.toLowerCase()}.`; });
  function artInfo(it) { const box = $('tArt'); box.hidden = it.type !== 'mampara' && it.type !== 'modulo'; if (box.hidden) return;
    const sug = Math.max(it.w, it.h) > 3 ? 10 : 5; $('aB').value = it.bleed ?? ''; $('aB').placeholder = sug;
    const im = it.art ? getArt(it) : null; $('aX').hidden = !it.art;
    if (!it.art) { $('aMsg').textContent = `Descarga el JPG de Drive y elígelo aquí. Rebase sugerido: ${sug} cm por lado.`; return; }
    if (!im) { $('aMsg').textContent = 'Cargando arte…'; return; }
    const f = fitInfo(it, im), cm = v => Math.round(v * 100);
    $('aMsg').textContent = f.off > .03
      ? `Ojo: el arte es ${im.naturalWidth}×${im.naturalHeight} px y la mampara con rebase pide ${cm(f.W)}×${cm(f.H)} cm. No lo estiro: se recorta al centro.`
      : `Cuadra: ${cm(f.W)}×${cm(f.H)} cm con ${cm(f.b)} cm de rebase; el rebase da la vuelta por los cantos de ${cm(it.d)} cm.`; }
  function loadArt(it, file) { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, 2048 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const url = c.toDataURL('image/jpeg', .85);
      const aid = artId(it); try { localStorage.setItem(artKey(aid), url); } catch { $('aMsg').textContent = 'No cupo en la memoria de este equipo. Prueba con un JPG más ligero o quita otro arte.'; return; }
      const run = it.tira ? tiraOf(it) : [it]; run.forEach(o => { o.art = true; if (o.bleed == null) o.bleed = Math.max(it.w, it.h) > 3 ? 10 : 5; }); artImgs.delete(aid); save(); run.forEach(place); artInfo(it); modInfo(it); };
    im.src = r.result; }; r.readAsDataURL(file); }

  // ---------- Escenario Polar: tiras de módulos con una sola impresión continua y zonas de proyección ----------
  const tiraOf = it => it.tira ? st.items.filter(o => o.tira === it.tira).sort((a, b) => (a.ti ?? 0) - (b.ti ?? 0)) : [it];
  function telaMat(it) { const luz = it.luz && !it.offLuz, base = { roughness: .9, emissive: luz ? it.luz : 0x302820, emissiveIntensity: luz ? .45 : 1 };
    const im = !it.offImp && it.art ? getArt(it) : null; if (!im) return new THREE.MeshStandardMaterial({ color: it.color || 0xf4f1ea, ...base });
    const run = tiraOf(it), RW = run.reduce((a, o) => a + o.w, 0), off = run.slice(0, run.indexOf(it)).reduce((a, o) => a + o.w, 0), H = Math.max(...run.map(o => o.h));
    const b = (it.bleed ?? 5) / 100, W = RW + 2 * b, HH = H + 2 * b, a = im.naturalWidth / im.naturalHeight, t = W / HH, kx = a > t ? t / a : 1, ky = a < t ? a / t : 1;
    const x = new THREE.Texture(im); x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; const u0 = (b + off) / W, v0 = b / HH;
    x.repeat.set(it.w / W * kx, it.h / HH * ky); x.offset.set(.5 + (u0 - .5) * kx, .5 + (v0 - .5) * ky);
    const m = new THREE.MeshStandardMaterial({ map: x, ...base, color: 0xffffff }); if (luz) { m.emissiveMap = x; m.emissive.set(it.luz); m.emissiveIntensity = .35; } return m; }
  let proyTex = null;
  function zonaMat(it, zn) { const v = it.pvid && vidFor({ vid: it.pvid });
    if (v && v.video.videoWidth) { const t = v.tex.clone(), va = v.video.videoWidth / v.video.videoHeight, pa = zn.w / zn.h; t.colorSpace = THREE.SRGBColorSpace;
      if (va > pa) { t.repeat.set(pa / va, 1); t.offset.set((1 - pa / va) / 2, 0); } else { t.repeat.set(1, va / pa); t.offset.set(0, (1 - va / pa) / 2); }
      return new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); }
    if (!proyTex) { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 160);
      gr.addColorStop(0, '#0b3a5c'); gr.addColorStop(1, '#2bd4ff'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160); g.strokeStyle = 'rgba(255,255,255,.7)'; g.setLineDash([10, 8]); g.lineWidth = 6; g.strokeRect(4, 4, 248, 152);
      g.fillStyle = '#fff'; g.font = 'bold 26px system-ui'; g.textAlign = 'center'; g.fillText('PROYECCIÓN', 128, 90); proyTex = new THREE.CanvasTexture(c); proyTex.colorSpace = THREE.SRGBColorSpace; }
    return new THREE.MeshBasicMaterial({ map: proyTex, toneMapped: false }); }
  function packTira(id) { const run = st.items.filter(o => o.tira === id).sort((a, b) => (a.ti ?? 0) - (b.ti ?? 0)); if (!run.length) return; const a0 = run[0], ang = a0.ang ?? a0.rot * Math.PI / 2;
    const dx = Math.cos(ang), dz = -Math.sin(ang), nx = Math.sin(ang), nz = Math.cos(ang); let along = a0.w;
    run.forEach((o, i) => { o.ti = i; if (i) { const off = along + o.w / 2 - a0.w / 2, sh = (o.d - a0.d) / 2; o.x = a0.x + dx * off + nx * sh; o.z = a0.z + dz * off + nz * sh; along += o.w;
      if (a0.ang != null) o.ang = a0.ang; else { delete o.ang; o.rot = a0.rot; } o.free = true; o.y = a0.y; o.el = a0.el; } }); run.forEach(o => place(o)); }
  function unirTira() { const list = members().filter(o => o.type === 'modulo'); if (list.length < 2) return 'Elige dos o más módulos («Elegir varias» o Shift + clic) y luego «Unir en tira».';
    const a0 = list.find(o => o.id === sel) || list[0], ang = a0.ang ?? a0.rot * Math.PI / 2, dx = Math.cos(ang), dz = -Math.sin(ang);
    list.sort((a, b) => (a.x * dx + a.z * dz) - (b.x * dx + b.z * dz)); const old = list.find(o => o.art), id = old?.tira || uid();
    if (old && !old.tira) { try { const u = localStorage.getItem(artKey(old.id)); if (u) localStorage.setItem(artKey('tira-' + id), u); } catch {} }
    list.forEach((o, i) => { o.tira = id; o.ti = i; o.g = 'tira-' + id; if (old) { o.art = true; o.bleed = old.bleed; } }); artImgs.delete('tira-' + id);
    const first = list[0]; list.slice(1).forEach(o => { o.el = first.el; }); packTira(id); multi = []; sel = first.id; outline(); save(); return ''; }
  function separar() { const it = cur(); if (!it?.tira) return; const id = it.tira, run = tiraOf(it), u = (() => { try { return localStorage.getItem(artKey('tira-' + id)); } catch { return null; } })();
    run.forEach(o => { delete o.tira; delete o.ti; if (o.g === 'tira-' + id) delete o.g; if (o.art) { delete o.art; } }); if (u) try { localStorage.setItem(artKey(it.id), u); it.art = true; } catch {}
    run.forEach(place); outline(); save(); }
  let zSel = 0;
  function modInfo(it) { const box = $('tMod'); box.hidden = it.type !== 'modulo'; if (box.hidden) return; const z = it.zonas || [], run = tiraOf(it);
    if (zSel >= z.length) zSel = Math.max(0, z.length - 1);
    $('eSep').hidden = !it.tira; $('eTira').textContent = it.tira ? `Tira de ${run.length} módulos · ${sh(run.reduce((a, o) => a + o.w, 0))}` : 'Unir en tira';
    $('eImp').classList.toggle('on', !it.offImp); $('eGuia').classList.toggle('on', !it.offGuia); $('eEst').classList.toggle('on', !!it.verEst); $('eProy').classList.toggle('on', !it.noProy); $('eP1').classList.toggle('on', !it.noProy && it.nProy !== 2); $('eP2').classList.toggle('on', !it.noProy && it.nProy === 2); $('eVt').classList.toggle('on', !!it.vert); $('eP2').style.display = it.vert && it.nProy !== 2 ? 'none' : ''; $('eAb').classList.toggle('on', !!it.desdeAbajo && !it.vert); { const V = it.noProy ? [] : ventanas(it); $('eVents').hidden = !V.length; $('eV0').value = V[0] ? +(V[0].y0 * U).toFixed(2) : ''; $('eV1').hidden = V.length < 2; $('eV1').value = V[1] ? +(V[1].y0 * U).toFixed(2) : ''; } $('ePro').classList.toggle('on', !it.offPro); $('eLuz').classList.toggle('on', !!it.luz && !it.offLuz); $('eLC').value = it.luz || '#7fd8ff';
    $('eZL').innerHTML = z.length ? z.map((_, i) => `<button data-zn="${i}" class="${i === zSel ? 'on' : ''}">Zona ${i + 1}</button>`).join('') : '<span class="tip" style="margin:0">Sin zonas: todo el módulo es impresión fija.</span>';
    $('eZD').hidden = $('eZX').hidden = !z.length; if (z.length) { const q = z[zSel]; $('zX').value = sh(q.x); $('zY').value = sh(q.y); $('zW').value = sh(q.w); $('zH').value = sh(q.h); }
    $('eMsg').textContent = (it.h > 3.2 ? 'Ojo: la tela llega hasta 3.20 m de alto. ' : '') + (it.pvid ? `Video en las zonas: ${it.vname || 'video'}. ` : 'Las zonas muestran «PROYECCIÓN» hasta que les pongas un video. ') +
      (it.tira ? 'La impresión cruza toda la tira sin cortes; carga el arte una vez.' : 'Une varios módulos en tira para que una sola impresión los cruce.'); }
  const clampZona = (it, q) => { q.w = Math.max(.1, Math.min(it.w, q.w)); q.h = Math.max(.1, Math.min(it.h, q.h)); q.x = Math.max(0, Math.min(it.w - q.w, q.x)); q.y = Math.max(0, Math.min(it.h - q.h, q.y)); };
  function addZona(it) { it.zonas = it.zonas || []; const q = { w: Math.min(1.4, it.w * .8), h: Math.min(.9, it.h * .5) }; q.x = (it.w - q.w) / 2; q.y = Math.min(1.2, it.h - q.h); it.zonas.push(q); zSel = it.zonas.length - 1; delete it.offPro; place(it); modInfo(it); save(); }
  function setZona(k, v) { const it = cur(); const q = it?.zonas?.[zSel]; if (!q || !isFinite(v)) return; q[k] = v; clampZona(it, q); place(it); modInfo(it); save(); }
  // Escenario Polar: estructura real del módulo (datos del hilo del Escenario Polar, 23 dic, propuesta sin probar).
  // Ejes del módulo: x=0 al centro, y=0 piso, zz=0 cara trasera de la tela y crece hacia atrás. Perfil 4 × 4 cm. Costillas a ±w/2 (centro a centro).
  const EST = { p: .04, win: { w: 1.9, h: 1.2, y: 1 }, lente: 2.01, lenteY: 1.6, reserva: 2.35, cuerpo: [.21, .09, .23] };
  const llevaProy = it => it.type === 'modulo' && !it.noProy; // todo módulo nuevo sale con proyector, ventana y reserva; «Proyector» lo apaga
  function barras(it) { const { w, h } = it, P = EST.p, B = [], bar = (x0, x1, y0, y1, z0, z1) => B.push([x0, x1, y0, y1, z0, z1]), hx = w / 2, win = llevaProy(it), medio = w < 1.6;
    [-hx, hx].forEach(x => { bar(x - P / 2, x + P / 2, 0, h, 0, .04); bar(x - P / 2, x + P / 2, 0, h, .46, .5); // dos postes por costilla
      [.02, .9, h < 2.6 ? 1.5 : Math.min(2.1, h - .5), h - .02].forEach(y => bar(x - P / 2, x + P / 2, y - P / 2, y + P / 2, .04, .46)); bar(x - P / 2, x + P / 2, 0, .04, .5, 1); }); // peldaños y pie
    [.02, h - .02].forEach(y => [.02, .48].forEach(z => bar(-hx + P / 2, hx - P / 2, y - P / 2, y + P / 2, z - P / 2, z + P / 2))); // travesaños
    const VV = win ? ventanas(it) : []; let ref = VV.length === 2 ? [(VV[0].y1 + VV[1].y0) / 2] : win ? VV.flatMap(v => [v.y0 - .1, v.y1 + .1]) : [.9, Math.min(h - .3, 2.1)]; // con 2 imágenes: un solo refuerzo, detrás de la franja impresa
    ref = ref.map(y => Math.max(.1, Math.min(h - .1, y))).sort((a, b) => a - b).filter((y, i, a) => (i === 0 || y - a[i - 1] > .06) && y > .22 && y < h - .22); // pegado a un travesaño no hace falta refuerzo
    ref.forEach(y => bar(-hx + P / 2, hx - P / 2, y - P / 2, y + P / 2, .02, .06));
    if (!win && !medio) bar(-P / 2, P / 2, .04, h - .04, .02, .06); // poste central del impreso
    return { B, ref, win: win ? ventana(it) : null, wins: win ? ventanas(it) : [] }; }
  // ventanas de proyección: 1 (y 1.00 a 2.20) o 2 imágenes distintas, una abajo y otra arriba con franja impresa en medio (arranque 0.20 / 1.60). Lente 0.11 debajo de la base de su imagen.
  function ventanas(it) { if (it.vert) { const n = it.nProy === 2 ? 2 : 1; let wh = Math.min(EST.win.w, n === 2 ? (it.h - .48) / 2 : it.h - .3), ww = wh * EST.win.h / EST.win.w; if (ww > it.w - .3) { ww = it.w - .3; wh = ww * EST.win.w / EST.win.h; }
      const def = n === 2 ? [.14, Math.max(.34 + wh, it.h - .14 - wh)] : [it.h >= 3.4 ? 1.2 : Math.max(.04, (it.h - wh) / 2)];
      return def.map((d, i) => { const y0 = Math.max(.04, Math.min(it.h - wh - .04, it.vy?.[i] ?? d)); return { x0: -ww / 2, x1: ww / 2, y0, y1: y0 + wh, lente: y0 + wh + .1, lx: ww / 2 + .145, lz: 1.195 * wh, incl: .28, vert: true }; }); } // de lado, colgado arriba e inclinado 16° (keystone), medidas del hilo del Escenario Polar // proyector girado 90°: imagen vertical, el lente queda a un lado
    const n = it.nProy === 2 ? 2 : 1, ww = Math.min(EST.win.w, it.w - .3), wh = Math.min(EST.win.h, (it.h - .1 * (n + 1)) / n), def = n === 2 ? [.2, Math.max(.2 + wh + .1, it.h - .2 - wh)] : [Math.min(EST.win.y, it.h - wh - .3)];
    return def.map((d, i) => { const y0 = Math.max(n === 2 && i === 0 ? .2 : .04, Math.min(it.h - wh - .04, it.vy?.[i] ?? d)); return { x0: -ww / 2, x1: ww / 2, y0, y1: y0 + wh, lente: it.desdeAbajo ? Math.max(.05, y0 - .11) : y0 + wh + .058 * ww }; }); } // Roberto: proyectan de arriba hacia abajo (colgados e invertidos); «desde abajo» queda como opción
  function resProf(it) { return llevaProy(it) ? Math.max(EST.reserva, ...ventanas(it).map(q => (q.lz ?? EST.lente) + .33)) : EST.reserva; }
  function ventana(it) { return ventanas(it)[0]; }
  function setVent(i, y) { const it = cur(); if (!it || it.type !== 'modulo' || !isFinite(y)) return; const V = ventanas(it), wh = V[0].y1 - V[0].y0;
    const gp = .2; if (V.length === 2) { if (i === 0) y = Math.max(gp, Math.min(y, V[1].y0 - wh - gp)); else y = Math.max(y, V[0].y1 + gp); } // la franja de en medio, mínimo 20 cm; la de abajo no baja de 0.20 (no cabría el proyector)
    tiraOf(it).forEach(o => { o.vy = V.map(v => v.y0); o.vy[i] = y; place(o); }); modInfo(it); save(); }
  function setNProy(n) { const it = cur(); if (!it || it.type !== 'modulo' || (n === 2 && it.vert)) return; /* el vertical es un solo modelo: 1.50 × 2.40 con un proyector (Roberto) */ tiraOf(it).forEach(o => { if (n === 2) o.nProy = 2; else delete o.nProy; delete o.vy; delete o.noProy; place(o); });  if (it.tira) packTira(it.tira); modInfo(it); outline(); save(); }
  function setDesde() { const it = cur(); if (!it || it.type !== 'modulo') return; const on = !it.desdeAbajo; tiraOf(it).forEach(o => { if (on) o.desdeAbajo = true; else delete o.desdeAbajo; place(o); }); modInfo(it); save(); }
  function setVert() { const it = cur(); if (!it || it.type !== 'modulo') return; const on = !it.vert; tiraOf(it).forEach(o => { if (on) { o.vert = true; o.w = 1.5; o.h = Math.min(2.4, room.h); delete o.nProy; } else { delete o.vert; o.w = 2.4; o.h = Math.min(3, room.h); } delete o.vy; delete o.noProy; clampIn(o); place(o); }); if (it.tira) packTira(it.tira); modInfo(it); outline(); save(); } // módulo delgado de 1.50 × 4 m (Roberto) con imagen vertical 1.20 × 1.90
  // reserva detrás de la tela cuando el módulo lleva proyección, en coordenadas del salón [x0,x1,z0,z1,y0,y1]
  function reservaDe(it) { if (!llevaProy(it)) return null; const zt = -it.d / 2, a = it.ang ?? it.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), y0 = it.y ?? 0;
    const pts = [[-it.w / 2 - .02, zt], [it.w / 2 + .02, zt], [-it.w / 2 - .02, zt - resProf(it)], [it.w / 2 + .02, zt - resProf(it)]].map(([lx, lz]) => [it.x + lx * c + lz * s, it.z - lx * s + lz * c]);
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), y0, y0 + it.h]; }
  const guiaMat = new THREE.LineDashedMaterial({ color: 0xff8a3d, dashSize: .08, gapSize: .06 }),
    winMat = new THREE.LineDashedMaterial({ color: 0x5ee7ff, dashSize: .1, gapSize: .05 });
  function estructuraMod(it, g, add, z0) { const { w, h } = it, R = barras(it), zt = z0 - .025, Z = zz => zt - zz, zf = z0 + .036, noRay = o => { o.raycast = () => {}; return o; };
    if (it.verEst) g.children.forEach(o => { if (o.isMesh && o.position.z <= z0 + .05) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .12; o.material.depthWrite = false; } });
    R.B.forEach(([x0, x1, y0, y1, a, b]) => noRay(add(new THREE.BoxGeometry(x1 - x0, y1 - y0, b - a), alu, (x0 + x1) / 2, (y0 + y1) / 2, Z((a + b) / 2))));
    const tag = (txt, col, x, y, z, sc = 1.1, ry = 0) => { const t = label((c, W, H) => { c.textAlign = 'center'; c.fillStyle = 'rgba(8,12,20,.72)'; c.beginPath(); c.roundRect(0, 0, W, H, 12); c.fill(); c.fillStyle = col; c.font = '700 40px Archivo'; c.fillText(txt, W / 2, 54); }, 680, 76, sc); t.position.set(x, y, z); t.rotation.y = ry; noRay(t); g.add(t); };
    const L = (pts, m, z = zf) => { const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, z))), m); o.computeLineDistances(); noRay(o); g.add(o); };
    if (!it.offGuia) { const xs = [-w / 2, w / 2, ...(R.win || w < 1.6 ? [] : [0])], ys = [.02, h - .02, ...R.ref];
      L(xs.flatMap(x => [[x, 0], [x, h]]), guiaMat); L(ys.flatMap(y => [[-w / 2, y], [w / 2, y]]), guiaMat);
      if (R.win) { R.wins.forEach((q, i) => { const rect = (e, m) => L([[q.x0 - e, q.y0 - e], [q.x1 + e, q.y0 - e], [q.x1 + e, q.y0 - e], [q.x1 + e, q.y1 + e], [q.x1 + e, q.y1 + e], [q.x0 - e, q.y1 + e], [q.x0 - e, q.y1 + e], [q.x0 - e, q.y0 - e]], m, zf + .002);
          rect(0, winMat); rect(.05, guiaMat); tag(`${R.wins.length > 1 ? `Proyección ${i + 1} · ` : 'Proyección '}${fu(q.x1 - q.x0)} × ${fu(q.y1 - q.y0)}`, '#8ff3ff', 0, (q.y0 + q.y1) / 2, zf + .01); });
        const cuts = [0, ...R.wins.flatMap(q => [q.y0, q.y1]), h]; for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > .18) tag(`Impresión ${fu(cuts[i + 1] - cuts[i])}`, '#ffb37a', 0, (cuts[i] + cuts[i + 1]) / 2, zf + .01, Math.min(1.1, (cuts[i + 1] - cuts[i]) * 8)); }
      else tag('Todo impresión', '#ffb37a', 0, h / 2, zf + .01); }
    if (R.win) { const [bw, bh, bd] = EST.cuerpo;
      const colg = it.vert || !it.desdeAbajo, zp = Z(Math.max(...R.wins.map(q => q.lz ?? EST.lente)) + bd / 2 + .03); let top = 0;
      R.wins.forEach(q => { const ly = q.lente, lx = q.lx ?? 0, pz = Z(q.lz ?? EST.lente), cx = q.vert ? lx - bh / 2 + .03 : 0, hh = q.vert ? bw : bh;
      const cuerpo = noRay(add(q.vert ? new THREE.BoxGeometry(bh, bw, bd) : new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: .5 }), cx, ly, pz - bd / 2)); if (q.incl && cuerpo) cuerpo.rotation.x = q.incl;
      if (colg) { const yb = ly + hh / 2 + .05; top = Math.max(top, yb); // travesaño y colgador: el proyector cuelga, el piso de atrás queda libre
        noRay(add(new THREE.BoxGeometry(w + .1, .05, .05), alu, 0, yb, zp)); noRay(add(new THREE.BoxGeometry(.03, .05, Math.abs(zp - (pz - bd / 2)) + .03), alu, cx, yb, (zp + pz - bd / 2) / 2)); noRay(add(new THREE.BoxGeometry(.03, yb - ly - hh / 2, .03), alu, cx, (yb + ly + hh / 2) / 2, pz - bd / 2)); }
      const pts = [[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]].map(([x, y]) => new THREE.Vector3(x, y, zt - .003)), o = new THREE.Vector3(lx, ly, pz), pos = [];
      pts.forEach((a, i) => { const b = pts[(i + 1) % 4]; pos.push(o.x, o.y, o.z, a.x, a.y, a.z, b.x, b.y, b.z); });
      const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      noRay(add(cg, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0));
      const e = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.flatMap(a => [o, a])), new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .55 })); noRay(e); g.add(e); });
      if (top) [-1, 1].forEach(sx => { noRay(add(new THREE.BoxGeometry(.05, top + .03, .05), alu, sx * (w / 2 + .05), (top + .03) / 2, zp)); noRay(add(new THREE.BoxGeometry(.4, .02, .4), alu, sx * (w / 2 + .05), .01, zp)); }); // marco de piso con base
      const ly = Math.max(...R.wins.map(q => q.lente)), pz = Z(R.wins[0].lz ?? EST.lente);
      // reserva de proyección: volumen con cota, como un espacio vacío (ninguna pieza entra; las personas sí pasan)
      const bad = !!g.userData.bad || resOcupada(it), col = bad ? 0xff4d4d : 0x5ee7ff, rw = w + .04, RP = resProf(it), rz = Z(RP / 2);
      noRay(add(new THREE.BoxGeometry(rw, h, RP), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .05, depthWrite: false }), 0, h / 2, rz));
      const ed = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(rw, h, RP)), new THREE.LineDashedMaterial({ color: col, dashSize: .12, gapSize: .08 })); ed.computeLineDistances(); ed.position.set(0, h / 2, rz); noRay(ed); g.add(ed);
      const c1 = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-rw / 2, .03, zt), new THREE.Vector3(-rw / 2, .03, zt - RP)]), new THREE.LineBasicMaterial({ color: col })); noRay(c1); g.add(c1);
      tag(`Reserva de proyección ${fu(RP)}${bad ? ' · ocupada' : ''}`, bad ? '#ff8a8a' : '#8ff3ff', 0, .35, zt - RP - .01, 1.3, Math.PI);
      tag(`Proyector a ${fu(R.wins[0].lz ?? EST.lente)}${colg ? ' · colgado' : ''}`, '#8ff3ff', 0, ly + .45, pz, .9, Math.PI); } }
  function resOcupada(it) { const b = reservaDe(it); return !!(b && st && st.items.some(o => o.id !== it.id && !isVac(o) && !CATALOG[o.type].ceiling && !(o.type === 'modulo' && tiraOf(it).includes(o)) && cruza(caja(o), b))); }
  // el módulo con proyección no se recorre más atrás de lo que pide su reserva (paredes)
  function resEnSalon(it) { const b = reservaDe(it); if (!b) return; let dx = 0, dz = 0;
    if (b[0] < -room.w / 2) dx = -room.w / 2 - b[0]; else if (b[1] > room.w / 2) dx = room.w / 2 - b[1]; if (b[2] < -room.d / 2) dz = -room.d / 2 - b[2]; else if (b[3] > room.d / 2) dz = room.d / 2 - b[3];
    it.x += dx; it.z += dz; }
  function modToggle(k) { const it = cur(); if (!it || it.type !== 'modulo') return; const run = tiraOf(it), on = !it[k];
    run.forEach(o => { if (k === 'offLuz' && !o.luz) { o.luz = it.luz || '#7fd8ff'; delete o.offLuz; } else if (on) o[k] = true; else delete o[k]; place(o); }); modInfo(it); save(); }
  // ---------- forros del templete: cubierta (arriba) y faldón (frente y lados) ----------
  const texCache = new Map();
  const sillaMat = new Map();
  function procTex(kind, color) { const k = kind + color; if (texCache.has(k)) return texCache.get(k); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    const shade = (a) => { const col = new THREE.Color(color); col.offsetHSL(0, 0, a); return '#' + col.getHexString(); };
    if (kind === 'alfombra') for (let i = 0; i < 9000; i++) { g.fillStyle = shade((Math.random() - .5) * .08); g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
    else if (kind === 'duela') for (let y = 0; y < 256; y += 32) { const off = (y / 32 % 2) * 90; for (let x = -off; x < 256; x += 180) { g.fillStyle = shade((Math.random() - .5) * .1); g.fillRect(x + 1, y + 1, 178, 30); for (let l = 0; l < 6; l++) { g.strokeStyle = shade(-.06); g.globalAlpha = .35; g.beginPath(); g.moveTo(x, y + 4 + l * 5); g.bezierCurveTo(x + 60, y + 2 + l * 5, x + 120, y + 8 + l * 5, x + 180, y + 4 + l * 5); g.stroke(); g.globalAlpha = 1; } } }
    else if (kind === 'tela') for (let x = 0; x < 256; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, shade(-.05)); gr.addColorStop(.5, shade(.06)); gr.addColorStop(1, shade(-.05)); g.fillStyle = gr; g.fillRect(x, 0, 16, 256); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t; }
  function cubiertaMat(it, w, d) { const k = CUBIERTAS[it.cubierta] ? it.cubierta : 'alfombra';
    if (k !== 'alfombra') { const bri = k.endsWith('B'); const neg = k.startsWith('charolN'); return new THREE.MeshPhysicalMaterial({ color: neg ? (bri ? '#030304' : '#060607') : CUBIERTAS[k][1], roughness: bri ? .06 : .9, clearcoat: bri ? 1 : 0, clearcoatRoughness: .03, specularIntensity: bri ? 1 : .15, envMapIntensity: bri ? 1 : .25 }); }
    const t = procTex('alfombra', it.alf || '#1d2a44').clone(); t.needsUpdate = true; t.repeat.set(w, d); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
  function faldaMat(it, w, h) { const k = it.falda || 'telaN';
    if (k === 'mdf') return new THREE.MeshStandardMaterial({ color: it.color || '#20232b', roughness: .7 }); if (k === 'espejo') return new THREE.MeshStandardMaterial({ color: FALDAS.espejo[1], roughness: .05, metalness: .9 });
    if (k === 'vinil') { const im = it.art ? getArt(it) : null; if (im) { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: .6 }); } return new THREE.MeshStandardMaterial({ color: FALDAS.vinil[1], roughness: .6 }); }
    const t = procTex('tela', FALDAS[k][1]).clone(); t.needsUpdate = true; t.repeat.set(w / .8, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
  // ---------- luces: wash, barras LED que bañan la pared, direccionales, seguidor y cabezas móviles; color fijo o que cambia ----------
  const LDEF = { luz: { ang: 30, tilt: 0, col: '#fff2c8' }, barra: { ang: 0, tilt: 0, col: '#4f7bff' }, direccional: { ang: 22, tilt: 20, col: '#ffffff' }, seguidor: { ang: 9, tilt: 30, col: '#ffffff' }, cabeza: { ang: 6, tilt: 15, col: '#5ee7ff' } };
  const LPAL = ['#ffffff', '#fff2c8', '#ffb347', '#ff3b3b', '#ff4fd8', '#9b5cff', '#4f7bff', '#2bd4ff', '#2bff88', '#ffe14f'];
  const lv = (it, k) => it[k] ?? LDEF[it.type][k];
  const vivas = new Set(); let lucesReales = 0;
  function luzMesh(it, g, add) { const { w, h, d } = it, col = new THREE.Color(lv(it, 'col')), k = (it.lint ?? 100) / 100, mats = [];
    const glow = (geo, op) => { const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op * Math.min(1.4, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(m); const o = new THREE.Mesh(geo, m); o.raycast = () => {}; g.add(o); return o; };
    if (it.type === 'barra') { add(new THREE.BoxGeometry(w, h, d), mat(0x1a1d22), 0, h / 2, 0); const lens = new THREE.MeshBasicMaterial({ color: col }); mats.push(lens); add(new THREE.BoxGeometry(w * .96, .02, d * .7), lens, 0, h + .005, 0);
      // baño de pared: degradado vertical hacia atrás de la barra (gírala para que mire a la pared)
      const H = Math.min(room.h, 4.5), c = document.createElement('canvas'); c.width = 4; c.height = 128; const gx = c.getContext('2d'), gr = gx.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 4, 128);
      const t = new THREE.CanvasTexture(c), wm = new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: .55 * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(wm);
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.8, H), wm); wash.position.set(0, H / 2, -d / 2 - .03); wash.raycast = () => {}; g.add(wash);
      if (lucesReales < 8) { lucesReales++; const sp = new THREE.SpotLight(col, 30 * k, H * 2.2, 1.05, .6, 1.3); sp.position.set(0, h + .02, .05); const tg = new THREE.Object3D(); tg.position.set(0, H * .75, -1.1); g.add(sp, tg); sp.target = tg; mats.push(sp); } }
    else { const body = it.type === 'cabeza' ? 0x111318 : 0x1d1f24, tilt = THREE.MathUtils.degToRad(lv(it, 'tilt')), ang = THREE.MathUtils.degToRad(lv(it, 'ang'));
      if (it.type === 'cabeza') { add(new THREE.BoxGeometry(w, h * .3, d), mat(body), 0, h * .15, 0); add(new THREE.BoxGeometry(w * .15, h * .5, d * .2), mat(body), -w * .4, h * .45, 0); add(new THREE.BoxGeometry(w * .15, h * .5, d * .2), mat(body), w * .4, h * .45, 0); }
      else if (!it.colg) { add(new THREE.BoxGeometry(w * .8, .04, w * .8), mat(body), 0, .02, 0); add(new THREE.BoxGeometry(w * .08, h * .45, w * .08), mat(body), -w * .46, h * .25, 0); add(new THREE.BoxGeometry(w * .08, h * .45, w * .08), mat(body), w * .46, h * .25, 0); } // de piso: base y horquilla
      if (it.colg) { const yc = it.colg === 'abajo' ? h + .06 : -.06; add(new THREE.BoxGeometry(w * .9, .03, .05), mat(body), 0, it.colg === 'abajo' ? h : 0, 0); add(new THREE.BoxGeometry(w * .08, h * .5, w * .08), mat(body), -w * .46, h * .5, 0); add(new THREE.BoxGeometry(w * .08, h * .5, w * .08), mat(body), w * .46, h * .5, 0); add(new THREE.CylinderGeometry(.03, .03, .12, 12), mat(0x2a2d33), 0, yc, 0); } // colgada del truss: yugo y abrazadera
      const head = new THREE.Group(); head.position.set(0, h * .5, 0); head.rotation.x = (it.colg === 'abajo' ? 0 : Math.PI) + tilt; g.add(head); // de piso (o del truss) hacia arriba, o colgada hacia abajo; la inclinación lo ladea
      const can = new THREE.Mesh(new THREE.CylinderGeometry(w * .42, w * .5, h * .7, 18), mat(body)); can.userData.piece = it.id; head.add(can);
      const lensM = new THREE.MeshBasicMaterial({ color: col }); mats.push(lensM); const lens = new THREE.Mesh(new THREE.CircleGeometry(w * .4, 18), lensM); lens.rotation.x = Math.PI / 2; lens.position.y = -h * .351; head.add(lens);
      const L = Math.min(14, Math.max(1, (it.colg === 'abajo' ? it.y + h * .5 : room.h - it.y - h * .5) / Math.max(.2, Math.cos(tilt))) * 1.02), R = Math.tan(ang) * L;
      const cm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: (it.type === 'cabeza' ? .2 : it.type === 'seguidor' ? .12 : .07) * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(cm);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(.05, R), L, 28, 1, true), cm); cone.position.y = -L / 2 - h * .35; cone.raycast = () => {}; head.add(cone);
      if (lucesReales < 8) { lucesReales++; const sp = new THREE.SpotLight(col, 40 * k, L * 1.6, Math.min(1.2, ang * 1.15), .45, 1.2); sp.position.set(0, -h * .35, 0); const tg = new THREE.Object3D(); tg.position.set(0, -L, 0); head.add(sp, tg); sp.target = tg; mats.push(sp); }
      const pool = new THREE.Mesh(new THREE.CircleGeometry(Math.max(.15, R), 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16 * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false })); mats.push(pool.material);
      pool.raycast = () => {}; pool.rotation.x = it.colg === 'abajo' ? -Math.PI / 2 : Math.PI / 2; const pp = new THREE.Vector3(0, -L, 0); head.updateMatrix(); pp.applyMatrix4(head.matrix); pool.position.set(pp.x, it.colg === 'abajo' ? Math.max(-it.y + .012, pp.y) : Math.min(room.h - it.y - .012, pp.y), pp.z); g.add(pool); }
    g.userData.luz = { mats, it }; if (lv(it, 'modo') === 'cambio' || it.modo === 'cambio') vivas.add(g); }
  setInterval(() => { if (!active) return; const t = performance.now() / 1000; vivas.forEach(g => { if (!g.parent) { vivas.delete(g); return; } const { mats, it } = g.userData.luz, c = new THREE.Color().setHSL((t * .08 + (it.x + it.z) * .05) % 1, 1, .6);
    mats.forEach(m => m.color.copy(c)); if (it.type === 'cabeza') { const hd = g.children.find(o => o.isGroup); if (hd) hd.rotation.z = Math.sin(t * .9 + it.x) * .5; } }); }, 50);
  // ambientes de luz del salón: bajan o suben la luz general de la escena
  const AMB = { trabajo: 1, evento: .35, show: .12 };
  function setAmb(k, quiet) { if (st && (!quiet || !st.amb)) st.amb = k; let root = world; while (root.parent) root = root.parent; root.traverse(o => { if (!(o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight)) return; let p = o, mine = false; while (p) { if (p === world) { mine = true; break; } p = p.parent; } if (mine) return;
      if (o.userData.base == null) o.userData.base = o.intensity; o.intensity = o.userData.base * AMB[k]; }); if (st && (!quiet || !st.sala)) { st.sala = ZPRE[k].map(([on, dim, kk]) => ({ on: !!on, dim, k: kk })); } if (st) applySala(true); P.querySelectorAll('[data-amb]').forEach(b => b.classList.toggle('on', b.dataset.amb === k)); if (!quiet) save(); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-amb]'); if (b) setAmb(b.dataset.amb); });
  // ---------- luz de sala en 9 zonas (frente, centro y atrás × izquierda, centro y derecha): encendido, dimmer y temperatura ----------
  // ligera para Quest: no suma luces reales; tiñe y oscurece el piso por zona, enciende los plafones y ajusta la luz general con el promedio
  const ZPRE = { trabajo: [100, 100, 100].flatMap(v => [[1, v, 4000], [1, v, 4000], [1, v, 4000]]), evento: [70, 35, 20].flatMap(v => [[1, v, 3000], [1, v, 3000], [1, v, 3000]]), show: [15, 0, 0].flatMap(v => [[v ? 1 : 0, v || 30, 3200], [v ? 1 : 0, v || 30, 3200], [v ? 1 : 0, v || 30, 3200]]) };
  const kelvin = K => { const t = K / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305.04; } else { r = 329.7 * Math.pow(t - 60, -.1332); g = 288.12 * Math.pow(t - 60, -.0755); b = 255; }
    return new THREE.Color(...[r, g, b].map(v => Math.max(0, Math.min(255, v)) / 255)); };
  let salaObjs = [], zsel = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const zonasSala = () => { if (!st.sala || st.sala.length !== 9) st.sala = ZPRE[st.amb || 'trabajo'].map(([on, dim, k]) => ({ on: !!on, dim, k })); return st.sala; };
  // fila 0 = frente (lado de la tarima o pantalla, fondo negativo), columna 0 = izquierda vista desde el público
  function drawSala(g) { salaObjs = []; if (!st) return; const { w, d, h } = room, zw = w / 3, zd = d / 3;
    for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3, x = -w / 2 + zw * (c + .5), z = -d / 2 + zd * (r + .5);
      const om = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.MultiplyBlending, transparent: true, premultipliedAlpha: true, depthWrite: false });
      const ov = new THREE.Mesh(new THREE.PlaneGeometry(zw, zd), om); ov.rotation.x = -Math.PI / 2; ov.position.set(x, .013, z); ov.raycast = () => {}; ov.renderOrder = 2; g.add(ov);
      const fm = new THREE.MeshBasicMaterial({ color: 0xffffff }), fx = [];
      [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]].forEach(([a, b]) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .03, 16), fm); f.position.set(x + a * zw, h - .02, z + b * zd); f.raycast = () => {}; g.add(f); fx.push(f); });
      salaObjs.push({ om, fm }); }
    applySala(true); }
  function applySala(quiet) { if (!st) return; const Z = zonasSala(); let sum = 0;
    Z.forEach((z, i) => { const lv = z.on ? z.dim / 100 : 0; sum += lv; const o = salaObjs[i]; if (!o) return; const col = kelvin(z.k);
      o.om.color.copy(col).lerp(new THREE.Color(1, 1, 1), .35).multiplyScalar(.12 + .88 * lv); o.fm.color.copy(lv ? col.clone().multiplyScalar(.35 + .65 * lv) : new THREE.Color(0x15171c)); });
    const mean = sum / 9; let root = world; while (root.parent) root = root.parent;
    root.traverse(o => { if (!(o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight)) return; let p = o, mine = false; while (p) { if (p === world) { mine = true; break; } p = p.parent; } if (mine) return;
      if (o.userData.base == null) o.userData.base = o.intensity; o.intensity = o.userData.base * (.08 + .92 * mean); });
    if (keyL) keyL.intensity = 1.5 * mean; if ('environmentIntensity' in root) { if (root.userData.envBase == null) root.userData.envBase = root.environmentIntensity; root.environmentIntensity = root.userData.envBase * (.06 + .94 * mean); } salaUI(); if (!quiet) save(); }
  function setSala(ids, patch) { const Z = zonasSala(); (ids || [...zsel]).forEach(i => { const z = Z[i]; if (!z) return;
      if ('on' in patch) z.on = patch.on; if ('dim' in patch) { z.dim = Math.max(0, Math.min(100, patch.dim)); if (z.dim > 0) z.on = true; } if ('ddim' in patch) { z.dim = Math.max(0, Math.min(100, z.dim + patch.ddim)); z.on = z.dim > 0; } if ('k' in patch) z.k = patch.k; if ('dk' in patch) z.k = Math.max(2700, Math.min(6500, z.k + patch.dk)); });
    applySala(); }
  function salaUI() { const box = $('salaG'); if (!box || !st) return; const Z = zonasSala();
    box.innerHTML = Z.map((z, i) => { const c = kelvin(z.k).multiplyScalar(z.on ? .3 + .7 * z.dim / 100 : .12).getStyle(); return `<button data-zs="${i}" class="${zsel.has(i) ? 'on' : ''}" style="background:${c};color:${z.on && z.dim > 45 ? '#04101c' : '#fff'};height:44px;padding:0 4px;font-size:12px">${z.on ? z.dim + '%' : 'apagada'}<br>${z.k} K</button>`; }).join('');
    const f = Z[[...zsel][0] ?? 0]; $('salaOn').checked = !!f.on; $('salaDim').value = f.dim; $('salaK').value = f.k; $('salaTxt').textContent = `${zsel.size === 9 ? 'Todas las zonas' : zsel.size + ' zona' + (zsel.size > 1 ? 's' : '')} · ${f.on ? f.dim + '%' : 'apagada'} · ${f.k} K`; }
  P.addEventListener('click', e => { const b = e.target.closest('[data-zs],[data-zr]'); if (!b) return; if (b.dataset.zs) { const i = +b.dataset.zs; if (e.shiftKey || e.metaKey || e.ctrlKey) { zsel.has(i) ? zsel.delete(i) : zsel.add(i); if (!zsel.size) zsel.add(i); } else zsel = new Set([i]); }
    else { const r = b.dataset.zr; zsel = new Set(r === 'all' ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2].map(c => +r * 3 + c)); } salaUI(); });
  setTimeout(() => { $('salaOn').addEventListener('change', () => setSala(null, { on: $('salaOn').checked })); $('salaDim').addEventListener('input', () => setSala(null, { dim: +$('salaDim').value })); $('salaK').addEventListener('input', () => setSala(null, { k: +$('salaK').value })); });
  function luzInfo(it) { const box = $('tLuz'); box.hidden = !CATALOG[it.type].luzK; if (box.hidden) return; const modo = it.modo || 'fijo';
    box.querySelectorAll('[data-lm]').forEach(b => b.classList.toggle('on', b.dataset.lm === modo)); $('lCol').value = lv(it, 'col');
    $('lPal').innerHTML = LPAL.map(c => `<button data-lc="${c}" title="${c}" style="background:${c};width:34px;height:34px;padding:0;border-radius:8px;${c === lv(it, 'col') ? 'outline:3px solid #ffd36b' : ''}"></button>`).join('');
    const sp = it.type !== 'barra'; $('lTr').hidden = !sp; $('lDir').hidden = $('lFloor').hidden = !it.colg; $('lHang').hidden = !!it.colg; $('lDir').textContent = it.colg === 'abajo' ? 'Que mire hacia arriba' : 'Que mire hacia abajo'; $('lTilt').parentElement.hidden = $('lAng').parentElement.hidden = !sp; $('lTilt').value = lv(it, 'tilt'); $('lAng').value = lv(it, 'ang'); $('lInt').value = it.lint ?? 100;
    $('lMsg').textContent = it.type === 'barra' ? 'Ponla en el piso junto a la pared y gírala con el aro para que bañe la pared que quieras.' : 'Gira la luz con el aro para apuntarla; la inclinación la baja hacia el frente.'; }
  function setLuz(patch) { const list = members().filter(o => CATALOG[o.type].luzK); if (!list.length) return; list.forEach(o => { Object.assign(o, patch); place(o); }); luzInfo(cur()); save(); }
  P.addEventListener('click', e => { const a = e.target.closest('[data-lm]'), c = e.target.closest('[data-lc]'); if (a) setLuz({ modo: a.dataset.lm }); if (c) setLuz({ col: c.dataset.lc, modo: 'fijo' }); });
  $('lCol').addEventListener('input', () => setLuz({ col: $('lCol').value, modo: 'fijo' }));
  [['lTilt', 'tilt', -80, 80], ['lAng', 'ang', 3, 70], ['lInt', 'lint', 10, 200]].forEach(([i, k, a, b]) => $(i).addEventListener('change', () => { const v = parseFloat($(i).value); if (isFinite(v)) setLuz({ [k]: Math.max(a, Math.min(b, v)) }); }));
  // Escaleras del templete a escala real: peralte máx. 17 cm, huella 30 cm (2P + H ≈ 63 cm), narices marcadas para salones con poca luz (sin pasamanos, decisión de Roberto)
  function escalera(it) { if (it.type !== 'tarima' || it.esc === 'no' || it.h < .18) return null; const n = Math.ceil(it.h / .17 - 1e-6), r = it.h / n, t = Math.max(.30, Math.min(.34, .63 - 2 * r)), ancho = Math.min(1.2, Math.max(.9, it.d * .35));
    const pos = it.escPos || 'atras', z = pos === 'centro' ? 0 : pos === 'frente' ? it.d / 2 - ancho / 2 - .15 : -it.d / 2 + ancho / 2 + .15;
    return { n, r, t, ancho, run: (n - 1) * t, z, lados: it.esc === 'izq' ? [-1] : it.esc === 'der' ? [1] : [-1, 1] }; }
  const escTxt = it => { const E = escalera(it); return E ? `Escaleras: ${E.n} peraltes de ${Math.round(E.r * 1000) / 10} cm, huella ${Math.round(E.t * 100)} cm, ${Math.round(E.ancho * 100)} cm de ancho, ${Math.round(E.run * 100)} cm de desarrollo por lado. Narices marcadas para poca luz.` : it.h < .18 ? 'A esta altura no hace falta escalera.' : 'Sin escaleras.'; };
  // espacio vacío (accesos): volumen reservado que ninguna pieza puede ocupar; las personas sí pasan
  const VAC = 0x4fe0ff, VAC_BAD = 0xff4f6a;
  function vacioMesh(it, g, add) { const { w, h, d } = it, bad = vacOcupado(it), col = bad ? VAC_BAD : VAC; g.userData.bad = bad;
    const body = add(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide }), 0, h / 2, 0); body.renderOrder = 3;
    const ed = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineDashedMaterial({ color: col, dashSize: .15, gapSize: .1 })); ed.computeLineDistances(); ed.position.y = h / 2; ed.raycast = () => {}; g.add(ed);
    // cotas como en plano: línea con remates y la medida
    const cm = new THREE.LineBasicMaterial({ color: 0xffd36b }), o = .25, tk = .12, pts = [];
    const seg = (a, b) => pts.push(new THREE.Vector3(...a), new THREE.Vector3(...b));
    seg([-w / 2, .01, d / 2 + o], [w / 2, .01, d / 2 + o]); seg([-w / 2, .01, d / 2 + o - tk], [-w / 2, .01, d / 2 + o + tk]); seg([w / 2, .01, d / 2 + o - tk], [w / 2, .01, d / 2 + o + tk]);
    seg([w / 2 + o, .01, -d / 2], [w / 2 + o, .01, d / 2]); seg([w / 2 + o - tk, .01, -d / 2], [w / 2 + o + tk, .01, -d / 2]); seg([w / 2 + o - tk, .01, d / 2], [w / 2 + o + tk, .01, d / 2]);
    seg([-w / 2 - o, 0, d / 2], [-w / 2 - o, h, d / 2]); seg([-w / 2 - o - tk, 0, d / 2], [-w / 2 - o + tk, 0, d / 2]); seg([-w / 2 - o - tk, h, d / 2], [-w / 2 - o + tk, h, d / 2]);
    const ln = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), cm); ln.raycast = () => {}; g.add(ln);
    const k = Math.min(1, Math.max(.45, Math.min(w, d) / 2.5));
    const cota = (text, x, y, z, ry, rx, LW = 420) => { const l = label((c, W, H) => { c.textAlign = 'center'; c.fillStyle = 'rgba(4,14,26,.82)'; c.beginPath(); c.roundRect(0, 0, W, H, 18); c.fill();
      c.fillStyle = '#ffd36b'; c.font = '800 56px Archivo'; c.fillText(text, W / 2, 68); }, LW, 96, 1.3 * k * LW / 420); l.position.set(x, y, z); l.rotation.set(rx, ry, 0); l.material.side = THREE.DoubleSide; l.raycast = () => {}; g.add(l); };
    cota(fu(w), 0, .02, d / 2 + o + .22 * k, 0, -Math.PI / 2);
    cota(fu(d), w / 2 + o + .22 * k, .02, 0, Math.PI / 2, -Math.PI / 2);
    cota(fu(h), -w / 2 - o, h / 2, d / 2 + .02, 0, 0);
    cota(bad ? 'Espacio vacío · ocupado' : 'Espacio vacío · acceso', 0, h + .2 * k, d / 2, 0, 0, 760); }
  const isVac = o => o?.type === 'vacio';
  // truss cuadrado de aluminio 20 × 20 cm: cuatro tubos y diagonales cada 50 cm; solo cambia el largo
  const alu = new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: .85, roughness: .32 }), UPV = new THREE.Vector3(0, 1, 0);
  function trussFix(it) { const L = Math.max(.5, Math.min(40, Math.max(it.w, it.h, it.d))); if (it.eje === 'y') { it.h = L; it.w = it.d = .2; } else { it.w = L; it.h = it.d = .2; } }
  function trussMesh(it, g) { const L = it.eje === 'y' ? it.h : it.w, c = .076, rT = .024, rD = .009, tr = new THREE.Group();
    const tubo = (a, b, r) => { const dv = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dv.length(), 10), alu); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UPV, dv.normalize()); m.castShadow = true; tr.add(m); };
    const K = [[-c, -c], [c, -c], [c, c], [-c, c]], n = Math.max(1, Math.round(L / .5)), st0 = L / n;
    K.forEach(([x, z]) => tubo(new THREE.Vector3(x, -L / 2, z), new THREE.Vector3(x, L / 2, z), rT));
    K.forEach(([x, z], f) => { const [x2, z2] = K[(f + 1) % 4]; for (let i = 0; i < n; i++) { const y0 = -L / 2 + i * st0, y1 = y0 + st0, odd = i % 2;
      tubo(new THREE.Vector3(odd ? x2 : x, y0, odd ? z2 : z), new THREE.Vector3(odd ? x : x2, y1, odd ? z : z2), rD); }
      tubo(new THREE.Vector3(x, -L / 2 + .02, z), new THREE.Vector3(x2, -L / 2 + .02, z2), rD); tubo(new THREE.Vector3(x, L / 2 - .02, z), new THREE.Vector3(x2, L / 2 - .02, z2), rD); });
    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(.2, L, .2), new THREE.MeshBasicMaterial({ visible: false })); tr.add(hitBox); // para atinarle fácil
    if (it.eje !== 'y') tr.rotation.z = Math.PI / 2; const F = trussFrame(it), piv = new THREE.Group(); piv.position.y = F.cy; piv.rotation.copy(F.e); piv.add(tr); g.add(piv); }
  // marco del truss en el mundo: centro, dirección de su largo y cuánto se levanta para no meterse al piso al inclinarlo
  function trussFrame(t) { const L = t.eje === 'y' ? t.h : t.w, e = new THREE.Euler(THREE.MathUtils.degToRad(t.tx || 0), 0, THREE.MathUtils.degToRad(t.tz || 0)), dl = new THREE.Vector3(...(t.eje === 'y' ? [0, 1, 0] : [1, 0, 0])).applyEuler(e);
    const c0 = t.eje === 'y' ? L / 2 : .1, cy = (t.tx || t.tz) ? Math.max(.1, Math.abs(dl.y) * L / 2 + .12) : c0, dir = dl.clone().applyAxisAngle(UPV, t.ang ?? t.rot * Math.PI / 2);
    return { L, e, cy, dir, c: new THREE.Vector3(t.x, (t.y || 0) + cy, t.z) }; }
  function setTrussAng(k, deg) { const it = cur(); if (!it || it.type !== 'truss' || !isFinite(deg) || isLocked(members())) return; let v = ((Math.round(deg) % 360) + 540) % 360 - 180; if (v === -180) v = 180; if (v) it[k] = v; else delete it[k]; place(it); outline(); save(); }
  // luces colgadas de un truss: se enganchan en el punto más cercano y lo siguen al moverlo o girarlo
  function snapLuz(o, t, proyecta) { const F = trussFrame(t), h2 = F.dir.x * F.dir.x + F.dir.z * F.dir.z; let s = o.tpos ?? 0;
    if (proyecta && h2 > .05) s = ((o.x - F.c.x) * F.dir.x + (o.z - F.c.z) * F.dir.z) / h2; else if (proyecta && o.tpos == null) s = F.L / 2 - .15;
    s = Math.max(-F.L / 2 + .12, Math.min(F.L / 2 - .12, s)); const p = F.c.clone().add(F.dir.clone().multiplyScalar(s));
    o.tpos = s; o.x = p.x; o.z = p.z; o.free = true; o.el = o.colg === 'abajo' ? p.y - .14 - o.h : p.y + .14; }
  function trussCerca(o, max = Infinity) { let best = null, bd = max; st.items.filter(t => t.type === 'truss').forEach(t => { const F = trussFrame(t), h2 = F.dir.x * F.dir.x + F.dir.z * F.dir.z, hl = Math.sqrt(h2) * F.L / 2;
    const s = h2 > .05 ? Math.max(-hl, Math.min(hl, ((o.x - F.c.x) * F.dir.x + (o.z - F.c.z) * F.dir.z) / Math.sqrt(h2))) : 0, px = F.c.x + F.dir.x / Math.sqrt(Math.max(h2, 1e-6)) * s * (h2 > .05 ? 1 : 0), pz = F.c.z + F.dir.z / Math.sqrt(Math.max(h2, 1e-6)) * s * (h2 > .05 ? 1 : 0), d = Math.hypot(o.x - px, o.z - pz); if (d < bd) { bd = d; best = t; } }); return best; }
  function colgarLuz(dir) { const it = cur(); if (!it || !CATALOG[it.type].luzK || it.type === 'barra') return ''; if (dir === 'piso') { delete it.truss; delete it.colg; delete it.tpos; delete it.el; clampIn(it); place(it); outline(); save(); return 'La luz regresó al piso.'; }
    const t = it.truss ? st.items.find(o => o.id === it.truss) : trussCerca(it); if (!t) return 'Primero pon un truss en el salón.'; if (!it.truss) delete it.tpos;
    it.truss = t.id; it.colg = dir || (it.colg === 'abajo' ? 'arriba' : 'abajo'); clampIn(it); place(it); outline(); save(); return it.colg === 'abajo' ? 'Colgada del truss, mirando hacia abajo.' : 'Sobre el truss, mirando hacia arriba.'; }
  // persona de referencia a escala real: gente de negocios en holograma (malla con brillo de borde y líneas de escaneo)
  const holoMat = (hex, k) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(hex) }, k: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7); float s = smoothstep(.7, 1., sin(vY * 280.)); gl_FragColor = vec4(c, k * (.07 + .85 * f) + .07 * s); }' });
  const holoBody = holoMat(0x4fdcff, .85), holoCloth = holoMat(0x7ad8ff, 1), holoSkin = holoMat(0xc8f6ff, .9),
    holoLine = new THREE.LineBasicMaterial({ color: 0xb4f6ff, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }),
    holoDepth = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }),
    holoBase = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  function personaMesh(it, g) { const H = it.h, m = it.type === 'mujer', sit = it.pose === 'sentada', P = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z);
    const B = m ? 1.65 : 1.75, S = H / B; // se diseña a 1.75 / 1.65 y se escala a la estatura pedida
    const geos = new Map(), lines = []; const put = (geo, mat, mx) => { if (mx) geo.applyMatrix4(mx); const k = geo.index ? geo.toNonIndexed() : geo; ['uv', 'uv1', 'uv2'].forEach(a => k.deleteAttribute(a)); (geos.get(mat) || geos.set(mat, []).get(mat)).push(k); };
    const M4 = (p, q, s) => new THREE.Matrix4().compose(p, q || new THREE.Quaternion(), s || V(1, 1, 1));
    const seg = (ra, rb, a, b, mat, n = 14) => { const d = b.clone().sub(a), L = d.length(); put(new THREE.CylinderGeometry(rb, ra, L, n, 1, true), mat, M4(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()))); };
    const ball = (r, p, mat, sc, n = 14) => put(new THREE.SphereGeometry(r, n, Math.round(n * .7)), mat, M4(p, null, sc));
    const limb = (pts, rs, mat) => { for (let i = 0; i < pts.length - 1; i++) seg(rs[i], rs[i + 1], pts[i], pts[i + 1], mat); pts.forEach((p, i) => ball(rs[i] * .98, p, mat)); };
    const line = (pts, closed) => { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) lines.push(pts[i], pts[(i + 1) % pts.length]); };
    // medidas base (metros, a 1.75 o 1.65)
    const hipS = m ? .86 : .92, dy = sit ? .46 / S - hipS : 0, hx = m ? .088 : .092, shx = m ? .17 : .2, shY = (m ? 1.355 : 1.44) + dy;
    // torso del saco: perfil (radio, altura) girado y achatado al frente
    const prof = m ? [[.15, .76], [.172, .86], [.15, .96], [.128, 1.04], [.15, 1.16], [.162, 1.25], [.168, 1.32], [.12, 1.385], [.05, 1.41]] : [[.17, .82], [.168, .92], [.158, 1.02], [.165, 1.14], [.178, 1.26], [.185, 1.36], [.14, 1.445], [.06, 1.475]];
    const ZS = .64, rAt = y => { const p = prof.map(([r, yy]) => [r, yy + dy]); if (y <= p[0][1]) return p[0][0]; for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const t = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[i - 1][0] + t * (p[i][0] - p[i - 1][0]); } return p[p.length - 1][0]; };
    const onFront = (x, y, e = .004) => { const r = rAt(y), u = Math.min(.98, Math.abs(x) / r); return V(x, y, Math.sqrt(1 - u * u) * r * ZS + e); };
    put(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y + dy)), 28), holoCloth, M4(V(0, 0, 0), null, V(1, 1, ZS)));
    // hombros del saco
    [-1, 1].forEach(sd => ball(m ? .055 : .065, V(sd * (shx - .015), shY - .01, 0), holoCloth, V(1.15, .75, 1)));
    // solapas, abertura, botones y bastilla del saco (líneas)
    const yBtn = (m ? 1.06 : 1.12) + dy, yNeck = (m ? 1.39 : 1.455) + dy, yHem = prof[0][1] + dy;
    [-1, 1].forEach(sd => { const pts = [[.055, yNeck], [.075, yNeck - .06], [.11, yNeck - .1], [.085, yNeck - .14], [.02, yBtn]].map(([x, y]) => onFront(sd * x, y, .006)); line(pts);
      line([onFront(sd * .045, yNeck - .01), onFront(sd * .02, yBtn)].map(p => p.add(V(0, 0, .002)))); line([onFront(sd * .01, yBtn), onFront(sd * .06, yHem + .01)]);
      line([V(sd * .045, (m ? 1.18 : 1.22) + dy, 0), V(sd * .1, (m ? 1.18 : 1.22) + dy, 0)].map(p => onFront(p.x, p.y))); }); // bolsillos de pecho no; bolsas bajas
    [-1, 1].forEach(sd => line([onFront(sd * .06, (m ? .9 : .97) + dy), onFront(sd * .13, (m ? .9 : .97) + dy)]));
    const hem = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = rAt(yHem) + .003; hem.push(V(Math.cos(a) * r, yHem, Math.sin(a) * r * ZS)); } line(hem);
    (m ? [yBtn] : [yBtn, yBtn - .1]).forEach(y => ball(.009, onFront(0, y, .004), holoSkin));
    // camisa y corbata (hombre) o blusa (mujer)
    if (!m) { const t = [[0, yNeck - .02], [.018, yNeck - .035], [.012, yNeck - .05], [.026, yBtn + .05], [0, yBtn + .02], [-.026, yBtn + .05], [-.012, yNeck - .05], [-.018, yNeck - .035]].map(([x, y]) => onFront(x, y, .008)); line(t, true);
      const sh = new THREE.Shape(); sh.moveTo(-.05, 0); sh.lineTo(.05, 0); sh.lineTo(0, -(yNeck - yBtn)); put(new THREE.ShapeGeometry(sh), holoSkin, M4(onFront(0, yNeck, .001))); }
    else { const sh = new THREE.Shape(); sh.moveTo(-.045, 0); sh.lineTo(.045, 0); sh.lineTo(0, -(yNeck - yBtn) * .8); put(new THREE.ShapeGeometry(sh), holoSkin, M4(onFront(0, yNeck, .001))); }
    // cuello, cabeza, rostro y cabello
    const neckB = yNeck - .02, hc = V(0, neckB + (m ? .17 : .185), .005), hs = m ? .94 : 1;
    seg(.05, .045, V(0, neckB - .02, -.005), V(0, neckB + .07, 0), holoSkin);
    if (!m) line([-.05, -.035, 0, .035, .05].map((x, i) => V(x, neckB + .025 - (i === 2 ? .02 : 0), Math.sqrt(1 - (x / .065) ** 2) * .065 * .9))); // cuello de camisa
    ball(.1 * hs, hc, holoSkin, V(.8, 1, .92), 20);
    ball(.072 * hs, hc.clone().add(V(0, -.07 * hs, .018)), holoSkin, V(m ? .78 : .86, .78, .9), 16); // mandíbula
    put(new THREE.ConeGeometry(.014 * hs, .042 * hs, 8), holoSkin, M4(hc.clone().add(V(0, -.018 * hs, .093 * hs)), new THREE.Quaternion().setFromEuler(new THREE.Euler(.35, 0, 0)))); // nariz
    [-1, 1].forEach(sd => { ball(.022 * hs, hc.clone().add(V(sd * .079 * hs, -.01 * hs, -.004)), holoSkin, V(.45, 1, .75), 10); // orejas
      line([V(sd * .016, .024, .086), V(sd * .05, .028, .076)].map(p => p.multiplyScalar(hs).add(hc))); // cejas
      line([V(sd * .02, .006, .086), V(sd * .045, .007, .08)].map(p => p.multiplyScalar(hs).add(hc))); }); // ojos
    line([V(-.022, -.06, .08), V(0, -.064, .083), V(.022, -.06, .08)].map(p => p.multiplyScalar(hs).add(hc))); // boca
    if (!m) { put(new THREE.SphereGeometry(.106, 22, 12, 0, Math.PI * 2, 0, Math.PI * .5), holoBody, M4(hc.clone().add(V(0, .012, -.008)), new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, 0, 0)), V(.82, .95, .95)));
      put(new THREE.SphereGeometry(.105, 22, 12, 0, Math.PI * 2, 0, Math.PI * .42), holoBody, M4(hc.clone().add(V(-.004, .018, .006)), new THREE.Quaternion().setFromEuler(new THREE.Euler(.1, 0, .12)), V(.82, .95, .95))); } // pelo corto con raya
    else { put(new THREE.SphereGeometry(.106, 22, 12, 0, Math.PI * 2, 0, Math.PI * .52), holoBody, M4(hc.clone().add(V(0, .012, -.004)), new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, 0, 0)), V(.88, 1, .98)));
      put(new THREE.SphereGeometry(.112, 22, 14, Math.PI * .72, Math.PI * 1.56, Math.PI * .3, Math.PI * .5), holoBody, M4(hc.clone().add(V(0, -.035, -.012)), null, V(.92, 1.25, 1))); } // melena a la quijada
    // brazos y manos
    const hand = (w, dir, sd) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize()), o = w.clone(), L = (x, y, z) => V(x, y, z).applyQuaternion(q).add(o);
      put(new THREE.SphereGeometry(.042, 12, 9), holoSkin, M4(L(0, -.045, 0), q, V(1, 1.25, .5))); // palma
      [-.024, -.008, .008, .024].forEach((x, i) => { const l = [.06, .07, .068, .055][i]; seg(.0085, .0075, L(x * sd, -.085, .004), L(x * sd * 1.1, -.085 - l, .012), holoSkin, 7); ball(.0075, L(x * sd * 1.1, -.085 - l, .012), holoSkin, null, 6); });
      seg(.01, .008, L(-.032 * sd, -.035, .02), L(-.04 * sd, -.075, .04), holoSkin, 7); };
    [-1, 1].forEach(sd => { const s0 = V(sd * shx, shY - .02, 0);
      const el = sit ? V(sd * (shx + .02), shY - .28, .06) : V(sd * (shx + .025), shY - .29, -.01), wr = sit ? V(sd * (shx - .04), .46 / S + .1 + dy * 0, .3) : V(sd * (shx + .03), shY - .54, .03);
      limb([s0, el, wr.clone().add(el.clone().sub(wr).setLength(.03))], [.052, .044, .04], holoCloth);
      line((() => { const p = []; const dd = el.clone().sub(wr).normalize(), a = new THREE.Vector3(1, 0, 0).cross(dd).normalize(), b = dd.clone().cross(a); for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI * 2; p.push(wr.clone().add(dd.clone().multiplyScalar(.03)).add(a.clone().multiplyScalar(Math.cos(t) * .042)).add(b.clone().multiplyScalar(Math.sin(t) * .042))); } return p; })()); // puño del saco
      seg(.026, .024, wr.clone().add(el.clone().sub(wr).setLength(.03)), wr, holoSkin, 10); hand(wr, wr.clone().sub(el), sd); });
    // piernas: pantalón (hombre) o falda y medias (mujer), zapatos
    const hipY = hipS + dy;
    [-1, 1].forEach(sd => { const x = sd * hx; const hp = V(x, hipY, 0), kn = sit ? V(x * 1.05, hipY + .02, m ? .47 : .5) : V(x * .95, m ? .47 : .5, .01), an = sit ? V(x * 1.05, .09, (m ? .47 : .5) + .03) : V(x * .9, m ? .1 : .085, -.01);
      if (!m) { limb([hp, kn, an], [.085, .06, .052], holoCloth); line([hp.clone().add(V(0, -.05, .07)), kn.clone().add(V(0, 0, .058)), an.clone().add(V(0, .02, .05))]); } // raya del pantalón
      else { if (sit) limb([hp, kn], [.095, .068], holoCloth); limb([kn, an], [.05, .034], holoBody); ball(.05, kn, holoBody); }
      const ft = V(an.x, .035, an.z + (m ? .05 : .06));
      if (!m) { ball(.05, ft, holoBody, V(.95, .75, 2.4), 14); put(new THREE.BoxGeometry(.095, .014, .27), holoBody, M4(V(an.x, .007, an.z + .055))); }
      else { ball(.04, V(an.x, .05, an.z + .045), holoBody, V(.85, .6, 2.3), 12); seg(.008, .012, V(an.x, 0, an.z - .03), V(an.x, .07, an.z - .03), holoBody, 8); seg(.007, .007, V(an.x, .0, an.z + .1), V(an.x, .02, an.z + .12), holoBody, 6); } });
    if (m && !sit) { const sk = [[.13, .47], [.165, .66], [.172, .8], [.155, .9], [.13, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)); put(new THREE.LatheGeometry(sk, 26), holoCloth, M4(V(0, 0, 0), null, V(1, 1, .72)));
      const hm = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; hm.push(V(Math.cos(a) * .132, .47, Math.sin(a) * .132 * .72)); } line(hm); line([V(0, .47, -.095), V(0, .62, -.115)]); } // abertura atrás
    if (m && sit) { const sk = [[.0, hipY - .04], [.17, hipY - .03], [.175, hipY + .06], [.14, hipY + .14], [.13, hipY + .16]].map(([r, y]) => new THREE.Vector2(r, y)); put(new THREE.LatheGeometry(sk, 24), holoCloth, M4(V(0, 0, 0), null, V(1, 1, .8))); }
    // base de holograma (de pie)
    if (!sit) { const rg = new THREE.Mesh(new THREE.RingGeometry(.26, .29, 48), holoBase); rg.rotation.x = -Math.PI / 2; rg.position.y = .004; rg.raycast = () => {}; P.add(rg); }
    for (const [mat, list] of geos) { const mg = mergeGeometries(list, false); mg.computeBoundingSphere(); const dm = new THREE.Mesh(mg, holoDepth), hm = new THREE.Mesh(mg, mat); dm.renderOrder = 1; hm.renderOrder = 2; P.add(dm, hm); /* primero solo la profundidad: se ve la piel de afuera, sin las uniones de adentro */ list.forEach(x => x.dispose()); }
    if (lines.length) { const lg = new THREE.BufferGeometry().setFromPoints(lines), ls = new THREE.LineSegments(lg, holoLine); ls.renderOrder = 2; ls.raycast = () => {}; P.add(ls); }
    P.scale.setScalar(S);
    const tag = label((c, W, Hh) => { c.textAlign = 'center'; c.fillStyle = 'rgba(4,14,26,.7)'; c.beginPath(); c.roundRect(0, 0, W, Hh, 14); c.fill(); c.fillStyle = '#8ff3ff'; c.font = '700 44px Archivo'; c.fillText(`${m ? 'Mujer' : 'Hombre'} ${fu(H)}`, W / 2, 58); }, 360, 80, .55);
    tag.position.set(0, (sit ? (shY + .3) * S : H) + .14, 0); tag.raycast = () => {}; g.add(P, tag); }
  function personaPose() { const it = cur(); if (!it || !['hombre', 'mujer'].includes(it.type)) return; it.pose = it.pose === 'sentada' ? 'pie' : 'sentada'; place(it); outline(); save(); }
  function trussFlip() { const it = cur(); if (!it || it.type !== 'truss' || isLocked(members())) return; it.eje = it.eje === 'y' ? 'x' : 'y'; delete it.el; trussFix(it); clampIn(it); place(it); outline(); save(); }
  // caja de una pieza en el piso (x0,x1,z0,z1,y0,y1)
  const caja = o => { const [fw, fd] = footprint(o), y0 = o.y ?? 0; return [o.x - fw / 2, o.x + fw / 2, o.z - fd / 2, o.z + fd / 2, y0, y0 + o.h]; };
  const cruza = (a, b) => a[0] < b[1] - 1e-4 && a[1] > b[0] + 1e-4 && a[2] < b[3] - 1e-4 && a[3] > b[2] + 1e-4 && a[4] < b[5] - 1e-4 && a[5] > b[4] + 1e-4;
  function vacOcupado(v) { if (!st) return false; const b = caja(v); return st.items.some(o => !isVac(o) && !CATALOG[o.type].ceiling && cruza(caja(o), b)); }
  // empuja la pieza fuera de cualquier espacio vacío por el lado más corto
  function fueraDeVacios(it) { if (isVac(it) || CATALOG[it.type].ceiling || !st) return;
    for (let n = 0; n < 4; n++) { const a = caja(it), v = st.items.find(o => o.id !== it.id && ((isVac(o) && cruza(a, caja(o))) || (o.type === 'modulo' && !(it.type === 'modulo' && tiraOf(o).includes(it)) && reservaDe(o) && cruza(a, reservaDe(o))))); if (!v) return; const b = isVac(v) ? caja(v) : reservaDe(v);
      const opts = [[b[0] - a[1], 'x'], [b[1] - a[0], 'x'], [b[2] - a[3], 'z'], [b[3] - a[2], 'z']].filter(([dv, k]) => { const [fw, fd] = footprint(it), lim = k === 'x' ? room.w / 2 - fw / 2 : room.d / 2 - fd / 2; return Math.abs(it[k] + dv) <= lim + 1e-6; });
      if (!opts.length) return; opts.sort((p, q) => Math.abs(p[0]) - Math.abs(q[0])); const [dv, k] = opts[0]; it[k] += dv + Math.sign(dv) * .005; it.free = true; } }
  function vacColors() { if (!st) return; st.items.forEach(v => { if (!isVac(v) && !llevaProy(v)) return; const g = pieces.get(v.id); if (!g) return; const bad = isVac(v) ? vacOcupado(v) : resOcupada(v);
      if (g.userData.bad !== bad) { g.userData.bad = bad; place(v); } }); }
  // Hombre Polar: modelo 3D propio (GLB junto a este archivo). Se carga una vez y cada pieza lo clona compartiendo geometría; ligero en el visor.
  const DUMMY = { polar: ['hombre-dummy', 'hombre-dummy-ligero', 1.75, .57, .31], polarM: ['mujer-dummy', 'mujer-dummy-ligera', 1.65, .48, .27] }, dummyGLB = {}, dummyCarga = {};
  function polarMesh(it, g) { const [f, fl, H0, W0, D0] = DUMMY[it.type], s = it.h / H0;
    if (dummyGLB[it.type]) { const m = dummyGLB[it.type].clone(); m.scale.setScalar(s); g.add(m); return; }
    const ph = new THREE.Mesh(new THREE.BoxGeometry(W0 * s, it.h, D0 * s), new THREE.MeshStandardMaterial({ color: 0x24324f, transparent: true, opacity: .35 })); ph.position.y = it.h / 2; g.add(ph);
    if (!dummyCarga[it.type]) { const lig = /OculusBrowser|Quest/i.test(navigator.userAgent); dummyCarga[it.type] = new GLTFLoader().loadAsync(new URL('./' + (lig ? fl : f) + '.glb?v=3', import.meta.url).href)
      .then(gl => { dummyGLB[it.type] = gl.scene; gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); st.items.filter(o => o.type === it.type).forEach(place); })
      .catch(() => { delete dummyCarga[it.type]; }); } }
  function makeMesh(it) {
    const g = new THREE.Group(), { w, h, d } = it, add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    if (it.type === 'pantalla') { add(new THREE.BoxGeometry(w, h, Math.min(d, .05)), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .9 }), 0, h / 2, 0); // retroproyección: lienzo blanco, sin marco ni patas
      const v = !it.apag && it.vid && vidFor(it); if (it.apag) add(new THREE.PlaneGeometry(w, h), apagMat, 0, h / 2, Math.min(d, .05) / 2 + .003);
      else if (v && v.video.videoWidth) { const t = v.tex.clone(), va = v.video.videoWidth / v.video.videoHeight, pa = w / h; t.colorSpace = THREE.SRGBColorSpace;
        if (va > pa) { t.repeat.set(pa / va, 1); t.offset.set((1 - pa / va) / 2, 0); } else { t.repeat.set(1, va / pa); t.offset.set(0, (1 - va / pa) / 2); }
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, h / 2, Math.min(d, .05) / 2 + .003); } }
    else if (it.type === 'tarima') { const tope = cubiertaMat(it, w, d), falda = faldaMat(it, w, h), faldaL = faldaMat(it, d, h);
      add(new THREE.BoxGeometry(w, h, d), [faldaL, faldaL, tope, tope, falda, falda], 0, h / 2, 0);
      const E = escalera(it); if (E) { const filo = new THREE.MeshBasicMaterial({ color: 0xe9fbff }), sm = [faldaMat(it, E.t, .2), faldaMat(it, E.t, .2), cubiertaMat(it, E.t, E.ancho), cubiertaMat(it, E.t, E.ancho), faldaMat(it, E.ancho, .2), faldaMat(it, E.ancho, .2)];
        E.lados.forEach(sx => { const x0 = sx * w / 2, zc = E.z;
          for (let i = 0; i < E.n - 1; i++) { const top = (i + 1) * E.r, xc = x0 + sx * (E.run - i * E.t - E.t / 2); // escalón i, de abajo hacia arriba
            add(new THREE.BoxGeometry(E.t, top, E.ancho), sm, xc, top / 2, zc);
            add(new THREE.BoxGeometry(.03, .012, E.ancho), filo, xc + sx * (E.t / 2 - .015), top + .006, zc); } // nariz marcada para poca luz
          add(new THREE.BoxGeometry(.03, .012, E.ancho), filo, x0 - sx * .015, h + .006, zc);
        }); } }
    else if (it.type === 'mesa') { add(new THREE.BoxGeometry(w, .05, d), mat(0xeeeeee), 0, h - .025, 0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(new THREE.BoxGeometry(.05, h - .05, .05), mat(0x888888), a * (w / 2 - .06), (h - .05) / 2, b * (d / 2 - .06)));
      if (it.mantel) add(new THREE.BoxGeometry(w + .05, h, d + .05), new THREE.MeshStandardMaterial({ color: it.mantel, roughness: 1 }), 0, h / 2 + .006, 0).userData.mantel = true; }
    else if (it.type === 'redonda') { add(new THREE.CylinderGeometry(w / 2, w / 2, .05, 64), new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: .35 }), 0, h - .025, 0);
      add(new THREE.CylinderGeometry(.06, .06, h - .05, 10), mat(0x888888), 0, (h - .05) / 2, 0); add(new THREE.CylinderGeometry(.35, .35, .03, 20), mat(0x888888), 0, .015, 0);
      if (it.mantel) { const mt = procTex('tela', it.mantel).clone(); mt.needsUpdate = true; mt.repeat.set(10, 1); add(new THREE.CylinderGeometry(w / 2 + .03, w / 2 + .24, h, 64, 1, true), new THREE.MeshStandardMaterial({ map: mt, roughness: .95, side: THREE.DoubleSide }), 0, h / 2 + .006, 0).userData.mantel = true;
        add(new THREE.CylinderGeometry(w / 2 + .03, w / 2 + .03, .012, 64), new THREE.MeshStandardMaterial({ color: it.mantel, roughness: .9 }), 0, h + .008, 0).userData.mantel = true;
        } }
    else if (it.type === 'silla') { const mo = st?.mont || {}, est = mo.silla || 'tapizada', fun = mo.funda ? (mo.fcol || mo.color || '#f4f1ea') : null, sh = .46;
      const telaM = c => sillaMat.get(c) || (sillaMat.set(c, (() => { const t = procTex('tela', c).clone(); t.needsUpdate = true; t.repeat.set(1.5, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: .9 }); })()), sillaMat.get(c));
      const cromo = new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: .18, metalness: 1 }), oro = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: .25, metalness: 1 });
      const leg = (m, r, x, z, y0, y1, tx = 0, tz = 0) => { const l = add(new THREE.CylinderGeometry(r, r * .85, y1 - y0, 8), m, x, (y0 + y1) / 2, z); l.rotation.set(tz, 0, -tx); return l; };
      const bz = -d / 2 + .04;
      if (fun && (est === 'tapizada' || est === 'plegable' || est === 'crossback')) { // funda de tela hasta el piso, con banda
        const fm = telaM(fun); add(new RoundedBoxGeometry(w + .04, .08, d + .02, 2, .03), fm, 0, sh, 0);
        add(new THREE.CylinderGeometry(w * .56, w * .72, sh, 24, 1, true), fm, 0, sh / 2, .02).scale.z = .95;
        add(new RoundedBoxGeometry(w * .98, h - sh + .02, .09, 2, .035), fm, 0, sh + (h - sh) / 2, bz);
        const bc = mo.banda || (fun === '#ffffff' || fun === '#f4f1ea' ? '#c9a14a' : '#f4f1ea'); const bm = new THREE.MeshStandardMaterial({ color: bc, roughness: .45, metalness: .15 });
        add(new THREE.BoxGeometry(w * 1.0, .09, .1), bm, 0, sh + .2, bz - .005); add(new THREE.BoxGeometry(.12, .1, .05), bm, 0, sh + .2, bz - .07); }
      else if (est === 'tiffany' || est === 'ghost') { const ghost = est === 'ghost';
        const fm = ghost ? new THREE.MeshPhysicalMaterial({ color: 0xeef3ff, roughness: .05, transmission: .85, thickness: .03, transparent: true, opacity: .55 }) : oro;
        add(new RoundedBoxGeometry(w * .9, .04, d * .9, 2, .015), fm, 0, sh, 0);
        if (!ghost) add(new RoundedBoxGeometry(w * .86, .06, d * .86, 2, .025), telaM('#f4f1ea'), 0, sh + .045, 0);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => leg(fm, ghost ? .02 : .013, a * (w / 2 - .06), b * (d / 2 - .06), 0, sh, a * .04, b * .04));
        if (ghost) add(new RoundedBoxGeometry(w * .86, h - sh, .03, 2, .012), fm, 0, sh + (h - sh) / 2, bz);
        else { [-1, 1].forEach(a => leg(fm, .012, a * (w / 2 - .07), bz, sh, h));
          for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.007, .007, h - sh - .12, 6), fm, (i - 2) * w * .14, sh + (h - sh) / 2 - .02, bz);
          [sh + .1, h - .02].forEach(y => add(new THREE.BoxGeometry(w * .82, .025, .025), fm, 0, y, bz)); } }
      else if (est === 'plegable') { const bl = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: .4 });
        add(new RoundedBoxGeometry(w * .9, .04, d * .85, 2, .015), bl, 0, sh, 0); add(new RoundedBoxGeometry(w * .88, .2, .025, 2, .01), bl, 0, h - .12, bz);
        [-1, 1].forEach(a => { leg(bl, .012, a * (w / 2 - .05), .08, 0, h, 0, -.12); leg(bl, .012, a * (w / 2 - .05), -.05, 0, sh, 0, .3); }); }
      else if (est === 'crossback') { const mad = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: .6 });
        add(new RoundedBoxGeometry(w * .9, .04, d * .88, 2, .015), mad, 0, sh, 0); add(new RoundedBoxGeometry(w * .86, .04, d * .84, 2, .015), telaM('#e8e2d6'), 0, sh + .035, 0);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => leg(mad, .02, a * (w / 2 - .06), b * (d / 2 - .06), 0, sh));
        [-1, 1].forEach(a => leg(mad, .02, a * (w / 2 - .06), bz, sh, h)); add(new THREE.BoxGeometry(w * .82, .05, .03), mad, 0, h - .03, bz);
        [1, -1].forEach(sg => { const x = add(new THREE.BoxGeometry(.025, Math.hypot(w * .8, h - sh - .1), .02), mad, 0, sh + (h - sh) / 2, bz); x.rotation.z = sg * Math.atan2(w * .8, h - sh - .1); }); }
      else { const tela = telaM(mo.tcol || '#26324a');
        add(new RoundedBoxGeometry(w, .07, d, 2, .025), tela, 0, sh, 0); add(new RoundedBoxGeometry(w * .94, h - sh - .05, .06, 2, .025), tela, 0, sh + (h - sh) / 2 + .02, bz);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => leg(cromo, .012, a * (w / 2 - .04), b * (d / 2 - .04), 0, sh));
        [-1, 1].forEach(a => leg(cromo, .012, a * (w / 2 - .03), -d / 2 + .02, sh, h)); } }
    else if (it.type === 'corcho') { add(new THREE.BoxGeometry(w, h, d), mat(0x3a2614), 0, h / 2, 0);
      add(new THREE.PlaneGeometry(w - .02, h - .02), new THREE.MeshStandardMaterial({ map: corchoTex(), roughness: .9 }), 0, h / 2, d / 2 + .003); }
    else if (it.type === 'equipo') { const neg = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: .7, metalness: .3 }), met = new THREE.MeshStandardMaterial({ color: 0x5b626c, roughness: .35, metalness: .8 });
      add(new THREE.BoxGeometry(w, h, .04), neg, 0, h / 2, -d / 2 + .02); /* tablero perforado */
      const sh = h > 1.7 ? [h * .22, h * .48, h * .74] : [h * .28, h * .62]; sh.forEach(y => add(new THREE.BoxGeometry(w * .96, .03, d - .05), met, 0, y, .01));
      const nx = Math.max(1, Math.floor(w / .5)); for (let i = 0; i < nx; i++) { const x = -w / 2 + (i + .5) * w / nx; /* radios en la repisa de abajo */
        add(new THREE.BoxGeometry(.28, .16, .18), neg, x, sh[0] + .095, 0); add(new THREE.CylinderGeometry(.006, .006, .3, 6), met, x + .1, sh[0] + .32, -.04);
        add(new THREE.BoxGeometry(.04, .02, .005), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff3344 : 0x3dff8a }), x - .08, sh[0] + .13, .092); }
      sh.slice(1).forEach(yy => { for (let i = 0; i < Math.max(1, nx - 1); i++) { const x = -w / 2 + (i + 1) * w / nx; /* monitores en las repisas de arriba */
        add(new THREE.BoxGeometry(.34, .24, .05), neg, x, yy + .14, -.02); add(new THREE.PlaneGeometry(.3, .19), new THREE.MeshBasicMaterial({ map: monTex() }), x, yy + .14, .006); } });
      add(new THREE.BoxGeometry(Math.min(.55, w * .3), .38, .12), new THREE.MeshStandardMaterial({ color: 0x9aa2ad, roughness: .25, metalness: .9 }), -w / 4, .19, .02); /* maletín */
      add(new THREE.TorusGeometry(.09, .015, 8, 20, Math.PI), neg, w / 3, h * .88, -d / 2 + .08); /* audífonos colgados */
      [-1, 1].forEach(a => add(new THREE.BoxGeometry(.03, h * .25, .03), met, a * w * .3, h * .85, -d / 2 + .06)); }
    else if (it.type === 'telon') { /* riel arriba y la cortina cae plisada; el color, el ancho, el alto y el fondo de los pliegues los pone él */
      const rr = .08, ch = Math.max(.2, h - rr), nP = Math.max(4, Math.round(w / .22)), geo = new THREE.PlaneGeometry(w, ch, nP * 6, 6), pos = geo.attributes.position, amp = Math.max(.02, (d - .06) / 2);
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin((x + w / 2) / w * nP * Math.PI * 2) * amp); } geo.computeVertexNormals();
      const tela = new THREE.MeshStandardMaterial({ color: it.color || '#6b0f1a', roughness: .85, metalness: 0, side: THREE.DoubleSide });
      add(geo, tela, 0, ch / 2, 0); add(new THREE.BoxGeometry(w + .1, rr, rr), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .4, metalness: .8 }), 0, ch + rr / 2, 0); }
    else if (it.type === 'muro') add(new THREE.BoxGeometry(w, h, d), mat(0xf2f4f7), 0, h / 2, 0);
    else if (it.type === 'led') { // gabinetes de 50 × 50 cm, 10 cm de fondo; frente oscuro translúcido y estructura de plástico atrás
      const bt = ledBack.clone(); bt.needsUpdate = true; bt.repeat.set(w / .5, h / .5);
      add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: bt, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }), 0, h / 2, -d / 2 + .01);
      [[-w / 2, 0], [w / 2, 0]].forEach(([x]) => add(new THREE.BoxGeometry(.02, h, d), mat(0x2a2f38), x + (x < 0 ? .01 : -.01), h / 2, 0));
      [0, h].forEach(y => add(new THREE.BoxGeometry(w, .02, d), mat(0x2a2f38), 0, y + (y ? -.01 : .01), 0));
      if (!it.on && !it.top) { const sv = add(new THREE.BoxGeometry(w, h, .4), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .06, depthWrite: false }), 0, h / 2, -d / 2 - .2); sv.raycast = () => {};
        const se = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, .4)), new THREE.LineDashedMaterial({ color: 0xffb347, dashSize: .1, gapSize: .07 })); se.computeLineDistances(); se.position.set(0, h / 2, -d / 2 - .2); g.add(se); }
      const v = !it.apag && it.vid && vidFor(it);
      if (it.apag) add(new THREE.PlaneGeometry(w, h), apagMat, 0, h / 2, d / 2 + .003);
      else if (v && v.video.videoWidth) { const t = v.tex.clone(), va = v.video.videoWidth / v.video.videoHeight, pa = w / h; t.colorSpace = THREE.SRGBColorSpace;
        if (va > pa) { t.repeat.set(pa / va, 1); t.offset.set((1 - pa / va) / 2, 0); } else { t.repeat.set(1, va / pa); t.offset.set(0, (1 - va / pa) / 2); }
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, h / 2, d / 2 + .003);
        const gt = ledGrid.clone(); gt.needsUpdate = true; gt.repeat.set(w / .5, h / .5); add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false }), 0, h / 2, d / 2 + .005); }
      else { const t = ledTex.clone(); t.needsUpdate = true; t.repeat.set(w / .5, h / .5);
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: it.color || 0xffffff }), 0, h / 2, d / 2 + .003); } }
    else if (it.type === 'modulo') { // Escenario Polar: esqueleto atrás, al frente solo tela lisa; volúmenes de piso a techo con caras verticales
      const z0 = -d / 2 + .025, tela = telaMat(it); add(new THREE.BoxGeometry(w, h, .05), tela, 0, h / 2, z0);
      const telaV = new THREE.MeshStandardMaterial({ color: it.color || 0xf4f1ea, emissive: it.luz && !it.offLuz ? it.luz : 0x302820, emissiveIntensity: it.luz && !it.offLuz ? .35 : 1, roughness: .95 });
      if (!it.offPro) (it.zonas || []).forEach((zn, i) => { const zm = zonaMat(it, zn); const o = add(new THREE.PlaneGeometry(zn.w, zn.h), zm, -w / 2 + zn.x + zn.w / 2, zn.y + zn.h / 2, z0 + .03); o.userData.zona = i; });
      if (llevaProy(it) && it.vid) { const v = vidFor(it); if (v && v.video.videoWidth) ventanas(it).forEach(q => { const t = v.tex.clone(), ww = q.x1 - q.x0, wh = q.y1 - q.y0, va = v.video.videoWidth / v.video.videoHeight, pa = ww / wh; t.colorSpace = THREE.SRGBColorSpace; // la imagen proyectada, recortada a la ventana
        if (va > pa) { t.repeat.set(pa / va, 1); t.offset.set((1 - pa / va) / 2, 0); } else { t.repeat.set(1, va / pa); t.offset.set(0, (1 - va / pa) / 2); }
        add(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true, opacity: .92 }), (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, z0 + .028); }); }
      if (it.luz && !it.offLuz) { const halo = add(new THREE.PlaneGeometry(w + .5, h + .2), new THREE.MeshBasicMaterial({ color: it.luz, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }), 0, h / 2, z0 - .06); halo.raycast = () => {}; }
      if (it.forma === 'caja') add(new THREE.BoxGeometry(w * .4, h, d - .05), telaV, 0, h / 2, z0 + d / 2);
      if (it.forma === 'dos') { add(new THREE.BoxGeometry(w * .24, h, d - .05), telaV, -w * .3, h / 2, z0 + d / 2); add(new THREE.BoxGeometry(w * .24, h, d - .05), telaV, w * .3, h / 2, z0 + d / 2); }
      const al = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, .05)), new THREE.LineBasicMaterial({ color: 0x8c96a3 })); al.position.set(0, h / 2, z0 - .03); g.add(al);
      estructuraMod(it, g, add, z0); }
    else if (it.type === 'mampara') add(new THREE.BoxGeometry(w, h, d), artMats(it), 0, h / 2, 0);
    else if (it.type === 'vacio') vacioMesh(it, g, add);
    else if (it.type === 'truss') trussMesh(it, g);
    else if (it.type === 'hombre' || it.type === 'mujer') personaMesh(it, g);
    else if (DUMMY[it.type]) polarMesh(it, g);
    else if (CATALOG[it.type].luzK) luzMesh(it, g, add);
    if (it.color && !['mampara', 'led', 'modulo', 'tarima', 'telon'].includes(it.type) && !CATALOG[it.type].luzK) { const m0 = g.children.find(o => o.isMesh && o.material.isMeshStandardMaterial); if (m0) m0.material.color.set(it.color); }
    if (isMesa(it) && st?.mont?.serv && st.mont.serv !== 'ninguno') servicio(g, it, st.mont.serv);
    g.traverse(o => { if (o.isMesh) o.userData.piece = it.id; });
    return g;
  }
  // ---------- servicio de mesa a escala: banquete (bajo plato, plato, servilleta, cubiertos, copa, vaso y pan) o trabajo (libreta, pluma y vaso) ----------
  let SV = null;
  function svKit() { if (SV) return SV; const S = (c, r = .35, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    SV = { g: { bajo: new THREE.CylinderGeometry(.155, .155, .008, 40), plato: new THREE.CylinderGeometry(.135, .12, .014, 40), pan: new THREE.CylinderGeometry(.075, .065, .01, 28), serv: new THREE.BoxGeometry(.13, .02, .06),
        cub: new THREE.BoxGeometry(.016, .004, .2), cuch: new THREE.BoxGeometry(.02, .004, .21), tallo: new THREE.CylinderGeometry(.004, .004, .1, 8), base: new THREE.CylinderGeometry(.03, .03, .004, 16), copa: new THREE.CylinderGeometry(.04, .03, .08, 20, 1, true), vaso: new THREE.CylinderGeometry(.034, .029, .11, 20, 1, true), fondo: new THREE.CylinderGeometry(.029, .029, .01, 16),
        lib: new THREE.BoxGeometry(.15, .012, .21), hojas: new THREE.BoxGeometry(.142, .008, .2), pluma: new THREE.CylinderGeometry(.005, .005, .145, 10) },
      m: { bajo: S(0xc9a14a, .25, .9), plato: S(0xffffff, .18), pan: S(0xffffff, .2), serv: S(0xf4f1ea, .9), metal: S(0xdfe3e8, .15, 1), vidrio: new THREE.MeshStandardMaterial({ color: 0xdff1ff, roughness: .05, metalness: .1, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }),
        agua: new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: .05, transparent: true, opacity: .5, depthWrite: false }), lib: S(0x1d2a44, .7), hojas: S(0xf7f5ee, .95), pluma: S(0x15171b, .3, .5) } }; return SV; }
  function servicio(g, it, tipo) { const K = svKit(), ang = it.ang ?? it.rot * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), top = it.h + (it.mantel ? (it.type === 'redonda' ? .014 : .006) : 0);
    const put = (grp, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(K.g[geo], K.m[m]); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.userData.noShadow = true; o.raycast = () => {}; grp.add(o); return o; };
    chairsOf(it).forEach(c => { const dx = c.x - it.x, dz = c.z - it.z, lx = dx * ca - dz * sa, lz = dx * sa + dz * ca; let px, pz, yaw;
      if (it.type === 'redonda') { const r = Math.hypot(lx, lz) || 1; px = lx / r * (it.w / 2 - .2); pz = lz / r * (it.w / 2 - .2); yaw = Math.atan2(lx, lz); }
      else { const sd = Math.sign(lz) || 1, e = it.d < .6 ? .17 : .2; px = Math.max(-it.w / 2 + .25, Math.min(it.w / 2 - .25, lx)); pz = sd * (it.d / 2 - e); yaw = sd > 0 ? 0 : Math.PI; }
      const s = new THREE.Group(); s.position.set(px, top, pz); s.rotation.y = yaw; g.add(s);
      // +z mira hacia la silla; a la izquierda del comensal es -x
      if (tipo === 'banquete') { put(s, 'bajo', 'bajo', 0, .004, 0); put(s, 'plato', 'plato', 0, .015, 0); put(s, 'serv', 'serv', 0, .03, .02, 0, .3);
        put(s, 'cub', 'metal', -.18, .002, 0); put(s, 'cub', 'metal', -.205, .002, 0); put(s, 'cuch', 'metal', .18, .002, 0); put(s, 'cub', 'metal', .205, .002, 0);
        put(s, 'base', 'vidrio', .16, .002, -.17); put(s, 'tallo', 'vidrio', .16, .054, -.17); put(s, 'copa', 'vidrio', .16, .144, -.17); put(s, 'vaso', 'vidrio', .23, .055, -.11); put(s, 'fondo', 'agua', .23, .035, -.11);
        put(s, 'pan', 'pan', -.17, .005, -.17); }
      else if (tipo === 'trabajo') { put(s, 'lib', 'lib', -.02, .006, -.02, 0, .06); put(s, 'hojas', 'hojas', -.02, .014, -.02, 0, .06); put(s, 'pluma', 'pluma', .1, .006, -.02, Math.PI / 2, 0, 0).rotation.z = .12;
        put(s, 'vaso', 'vidrio', .17, .055, -.13); put(s, 'fondo', 'agua', .17, .03, -.13); } }); }
  function place(it) { if (CATALOG[it.type].luzK) { const old0 = pieces.get(it.id); old0?.traverse(o => { if (o.isSpotLight) lucesReales--; }); } const old = pieces.get(it.id); if (old) { world.remove(old); old.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); }); }
    const g = makeMesh(it); g.position.set(it.x, it.y, it.z); g.rotation.y = it.ang ?? it.rot * Math.PI / 2; world.add(g); pieces.set(it.id, g); sombras(g); applyVis(it); if (sel === it.id) outline();
    if (it.type === 'truss' && st) st.items.filter(o => o.truss === it.id).forEach(o => { snapLuz(o, it, false); o.y = restY(o); place(o); }); }
  const footprint = it => it.rot % 2 ? [it.d, it.w] : [it.w, it.d];
  function restY(it) { const c = CATALOG[it.type];
    if (it.el != null) return Math.max(0, Math.min(Math.max(0, room.h - it.h), it.el));
    if (c.ceiling) return (c.luzK ? Math.min(room.h, 5.5) : room.h) - it.h; if (c.lift) return c.lift;
    if (it.type === 'tarima') return 0;
    const tar = st.items.find(o => o.type === 'tarima' && o.id !== it.id && (() => { const [fw, fd] = footprint(o); return Math.abs(it.x - o.x) <= fw / 2 && Math.abs(it.z - o.z) <= fd / 2; })());
    return tar ? tar.h : 0; }
  function clampIn(it) { if (it.type === 'truss') trussFix(it);
    if (CATALOG[it.type].luzK && it.type !== 'barra' && st) { if (!it.truss && drag && drag.it === it && !drag.gz) { const t = trussCerca(it, .3); if (t) { it.truss = t.id; it.colg = 'abajo'; delete it.tpos; } } // imán: al arrastrarla junto a un truss se cuelga
      const t = it.truss && st.items.find(o => o.id === it.truss); if (t) snapLuz(it, t, true); else if (it.truss) { delete it.truss; delete it.colg; delete it.tpos; delete it.el; } } if (llevaProy(it)) resEnSalon(it); ['x', 'z'].forEach(k => { if (!isFinite(it[k])) it[k] = 0; }); if (it.el != null && !isFinite(it.el)) delete it.el; if (it.ang != null && !isFinite(it.ang)) delete it.ang; const [fw, fd] = footprint(it); const R2 = it.free ? (v => v) : RS; it.x = R2(Math.max(-room.w / 2 + fw / 2, Math.min(room.w / 2 - fw / 2, it.x))); it.z = R2(Math.max(-room.d / 2 + fd / 2, Math.min(room.d / 2 - fd / 2, it.z))); it.y = restY(it); if (llevaProy(it)) resEnSalon(it); if (it.type === 'led') { mountLed(it); ledGap(it); } fueraDeVacios(it); }
  function ledGap(it) { if (it.on || it.top || it.ang != null) return; const r = ((it.rot % 4) + 4) % 4, bx = [0, -1, 0, 1][r], bz = [-1, 0, 1, 0][r], half = (r % 2 ? it.w : it.d) / 2, need = half + .4;
    if (bx) it.x = bx > 0 ? Math.min(it.x, room.w / 2 - need) : Math.max(it.x, -room.w / 2 + need); else it.z = bz > 0 ? Math.min(it.z, room.d / 2 - need) : Math.max(it.z, -room.d / 2 + need); }
  function followLeds(m, dx = 0, dz = 0) { if (m.type !== 'mampara') return;
    st.items.forEach(o => { if (o.type === 'led' && o.top === m.id) { o.x += dx; o.z += dz; o.el = m.y + m.h; clampIn(o); place(o); return; } if (o.type === 'led' && o.on === m.id) { o.x += dx; o.z += dz; mountLed(o); if (o.on !== m.id) { o.x = m.x; o.z = m.z; mountLed(o); } place(o); } }); }
  // la pantalla LED que cae sobre una mampara se monta en su frente, centrada en alto
  function mountLed(it) { if (it.el != null) return; delete it.on;
    const m = st.items.find(o => o.type === 'mampara' && (() => { const [fw, fd] = footprint(o); return Math.abs(it.x - o.x) <= fw / 2 + .3 && Math.abs(it.z - o.z) <= fd / 2 + .3; })());
    if (!m) return; const th = m.rot * Math.PI / 2, nx = Math.sin(th), nz = Math.cos(th), tx = Math.cos(th), tz = -Math.sin(th);
    let u = (it.x - m.x) * tx + (it.z - m.z) * tz; const lim = Math.max(0, (m.w - it.w) / 2); u = Math.max(-lim, Math.min(lim, RS(u)));
    const off = m.d / 2 + it.d / 2; it.rot = m.rot; delete it.ang; it.x = m.x + tx * u + nx * off; it.z = m.z + tz * u + nz * off;
    it.y = m.y + Math.max(0, (m.h - it.h) / 2); it.on = m.id; }

  // selección y cota de la pieza
  let selBox = null, selTag = null;
  let baseBox = null;
  function cambiarBase() { if (multi.length < 2) return; const b0 = st.items.find(o => o.id === multi[0]), grp = b0?.g ? multi.filter(id => st.items.find(o => o.id === id)?.g === b0.g) : [multi[0]]; multi = [...multi.filter(id => !grp.includes(id)), ...grp]; outline(); }
  function outline() { if (baseBox) { world.remove(baseBox); baseBox.geometry.dispose(); baseBox = null; } if (selBox) { world.remove(selBox); selBox.geometry.dispose(); } if (selTag) { world.remove(selTag); selTag.material.map.dispose(); selTag = null; }
    selBox = null; const it = st.items.find(o => o.id === sel); if (!it) { $('tSel').hidden = true; multi = []; drawGizmo(); return; }
    const list = members(); selBox = new THREE.Box3Helper(boxOf(list), 0xffd36b); world.add(selBox); drawGizmo();
    if (baseBox) { world.remove(baseBox); baseBox.geometry.dispose(); baseBox = null; } if (multi.length > 1) { const b0 = st.items.find(o => o.id === multi[0]); if (b0) { const u = b0.g ? st.items.filter(o => o.g === b0.g) : isMesa(b0) ? [b0, ...chairsOf(b0)] : [b0]; baseBox = new THREE.Box3Helper(boxOf(u).expandByScalar(.04), 0x56f0a0); world.add(baseBox); } } // la base para alinear, en verde
    $('sGrp').hidden = multi.length < 2; $('sUng').hidden = !it.g || multi.length > 1;
    selTag = label((c, W, H) => { c.textAlign = 'center'; c.fillStyle = 'rgba(4,14,26,.85)'; c.beginPath(); c.roundRect(0, 0, W, H, 16); c.fill();
      const mv = drag?.txt; showTip(); c.fillStyle = mv ? '#6fe7ff' : '#ffd36b'; c.font = '800 50px Archivo'; c.fillText(mv ? drag.txt : list.length > 1 ? (isMesa(it) && !it.g && multi.length < 2 ? `Mesa con ${list.length - 1} sillas${locked() ? ' · bloqueada' : ''}` : `${list.length} piezas${multi.length > 1 ? ' elegidas' : ' agrupadas'}`) : U === 100 ? `${Math.round(it.w * 100)} × ${Math.round(it.h * 100)} × ${Math.round(it.d * 100)} cm` : `${m1(it.w)} × ${m1(it.h)} × ${m1(it.d)} m`, W / 2, 64); }, 600, 92, 2.2);
    { const bb = boxOf(list), cc = bb.getCenter(new THREE.Vector3()); selTag.position.set(cc.x, bb.max.y + .6, cc.z); } world.add(selTag);
    $('tSel').hidden = false; $('tSelN').textContent = CATALOG[it.type].n; $('sFormB').hidden = it.type !== 'modulo'; $('sTr').hidden = it.type !== 'truss'; $('sTrA').hidden = it.type !== 'truss'; if (it.type === 'truss') { $('sTz').value = it.tz || 0; $('sTx').value = it.tx || 0; } $('sPose').hidden = !['hombre', 'mujer'].includes(it.type); $('sForm').textContent = 'Forma: ' + ({ caja: 'con volumen', dos: 'dos volúmenes' }[it.forma] || 'plano'); artInfo(it); vidInfo(it); modInfo(it); tarInfo(it); luzInfo(it); $('sW').value = sh(it.w); $('sH').value = sh(it.h); $('sD').value = sh(it.d); $('sC').value = it.color || '#' + (pieces.get(it.id).children.find(o => o.isMesh && o.material.isMeshStandardMaterial)?.material.color.getHexString() || 'ffffff'); }
  /* en la compu, cuánto se mueve también se ve grande arriba de la pantalla */
  const mvTip = document.createElement('div'); mvTip.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:30;pointer-events:none;display:none;background:rgba(4,14,26,.88);color:#6fe7ff;font:800 22px Archivo,system-ui,sans-serif;padding:8px 18px;border-radius:12px;border:1px solid rgba(111,231,255,.4)'; document.body.appendChild(mvTip);
  const showTip = () => { const t = active && drag?.txt; mvTip.style.display = t ? 'block' : 'none'; if (t) mvTip.textContent = t; };
  function select(id) { sel = id; multi = []; outline(); }

  // ---------- grupos, flechas por eje, aro para girar y «dejar caer» (con mouse o con el láser del Quest) ----------
  let multi = [], gizmo = null, gHandles = [], multiMode = false;
  function members() { const it = st && st.items.find(o => o.id === sel); if (!it) return [];
    if (multi.length > 1) return st.items.filter(o => multi.includes(o.id)); if (it.g) return st.items.filter(o => o.g === it.g); return isMesa(it) ? [it, ...chairsOf(it)] : [it]; }
  const chairsOf = t => st.items.filter(o => o.type === 'silla' && (o.t === t.id || (!o.t && Math.hypot(o.x - t.x, o.z - t.z) < Math.max(t.w, t.d) / 2 + .8)));
  const tableOf = c => st.items.find(o => isMesa(o) && (c.t === o.id || (!c.t && Math.hypot(c.x - o.x, c.z - o.z) < Math.max(o.w, o.d) / 2 + .8)));
  const locked = () => st && st.lockMesas !== false;
  const isLocked = list => locked() && list.some(o => isMesa(o) || (o.type === 'silla' && tableOf(o)));
  // la caja de selección mide solo el cuerpo de la pieza: deja fuera haces, círculos de luz y baños de pared (los que no se pueden tocar)
  const boxOf = list => { const b = new THREE.Box3(), tb = new THREE.Box3(); list.forEach(o => { const g = pieces.get(o.id); if (!g) return; g.updateWorldMatrix(true, true); let n = 0;
    g.traverse(m => { if (!m.isMesh || !m.geometry || m.raycast !== THREE.Mesh.prototype.raycast) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); tb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); b.union(tb); n++; });
    if (!n) b.expandByObject(g); }); return b; };
  function drawGizmo() { if (gizmo) { world.remove(gizmo); gizmo.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } gizmo = null; gHandles = [];
    const list = members(); if (!list.length || !active || isLocked(list)) return; const b = boxOf(list), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    const L = .9, g = gizmo = new THREE.Group(); g.position.set(c.x, Math.min(b.max.y + .15, Math.max(b.min.y + .25, 1.6)), c.z); /* a la mano: nunca más alto que 1.6 m salvo que la pieza esté arriba */
    const room2 = { x: room.w / 2 - .15, z: room.d / 2 - .15, y: room.h - .1 }, arms = [];
    const lim = (k, sg) => k === 'y' ? room2.y - g.position.y : room2[k] - sg * g.position[k]; /* distancia hasta la pared en esa dirección */
    const mk = (geo, col, op = .95) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: op })); m.renderOrder = 15; return m; };
    [['x', 0xff5a6e, [1, 0, 0]], ['z', 0x5aa8ff, [0, 0, 1]], ['y', 0x6dff9a, [0, 1, 0]]].forEach(([k, col, d]) => [1, -1].forEach(sg => { if (k === 'y' && sg < 0) return;
      const arm = new THREE.Group(); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).multiplyScalar(sg));
      const sh = mk(new THREE.CylinderGeometry(.014, .014, L, 8), col); sh.position.y = L / 2; const shHit = mk(new THREE.CylinderGeometry(.07, .07, L, 8), col, 0); shHit.position.y = L / 2; // flecha delgada, zona de agarre ancha e invisible
      const tip = mk(new THREE.ConeGeometry(.065, .2, 16), col); tip.position.y = L + .1;
      const grab = mk(new THREE.SphereGeometry(.22, 12, 8), col, .12); grab.position.y = L + .1; // zona amplia para atinarle con el láser
      [sh, shHit, tip, grab].forEach(o => { o.userData.gz = k; gHandles.push(o); arm.add(o); }); arm.userData.lim = lim(k, sg); arms.push(arm); g.add(arm); }));
    const rR = Math.max(.5, Math.min(Math.max(sz.x, sz.z) / 2 + .45, Math.min(room2.x - Math.abs(c.x), room2.z - Math.abs(c.z)) + Math.min(sz.x, sz.z) / 2)), ring = mk(new THREE.TorusGeometry(rR, .022, 8, 72), 0xffd36b), ringHit = mk(new THREE.TorusGeometry(rR, .09, 6, 48), 0xffd36b, 0);
    /* tamaño parejo en pantalla según la distancia, sin pasar de las paredes ni del techo */
    const gp = new THREE.Vector3(), cp = new THREE.Vector3();
    ring.onBeforeRender = (r, sc, cam) => { g.getWorldPosition(gp); cam.getWorldPosition(cp); const k = Math.max(.45, Math.min(2.2, gp.distanceTo(cp) / 7));
      arms.forEach(a => { const s2 = Math.max(.25, Math.min(k, (a.userData.lim - .05) / (L + .32))); if (Math.abs(a.scale.x - s2) > .01) a.scale.setScalar(s2); }); };
    [ring, ringHit].forEach(o => { o.rotation.x = Math.PI / 2; o.position.y = b.min.y - g.position.y + .04; o.userData.gz = 'r'; gHandles.push(o); g.add(o); });
    // luces: aro morado para inclinar (sube o baja hacia dónde apunta)
    if (list.length === 1 && CATALOG[list[0].type].luzK && list[0].type !== 'barra') { const it0 = list[0], yaw = it0.ang ?? it0.rot * Math.PI / 2, rr = Math.max(.45, it0.h * .9);
      const tr = mk(new THREE.TorusGeometry(rr, .018, 8, 64), 0xc07bff), trHit = mk(new THREE.TorusGeometry(rr, .08, 6, 40), 0xc07bff, 0);
      [tr, trHit].forEach(o => { o.rotation.y = yaw + Math.PI / 2; o.position.y = (b.min.y + b.max.y) / 2 - g.position.y; o.userData.gz = 't'; gHandles.push(o); g.add(o); }); } world.add(g); }
  function gzStart(gh) { const k = gh.object.userData.gz, list = members(), c = boxOf(list).getCenter(new THREE.Vector3());
    const d = { gz: k, c, start: list.map(o => ({ o, x: o.x, z: o.z, y: o.y, a: o.ang ?? o.rot * Math.PI / 2 })) };
    if (k === 'r') { d.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -gh.point.y); d.a0 = Math.atan2(gh.point.z - c.z, gh.point.x - c.x); return d; }
    if (k === 't') { const o = list[0], yaw = o.ang ?? o.rot * Math.PI / 2; d.tax = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)); d.tf = new THREE.Vector3(0, 1, 0).cross(d.tax); d.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(d.tax, c); d.tc = c.clone(); d.t0 = lv(o, 'tilt'); const v = gh.point.clone().sub(c); d.a0 = Math.atan2(v.dot(d.tf), v.y); d.sg = -1; return d; }
    d.axis = new THREE.Vector3(...{ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[k]); const n = d.axis.clone().cross(ray.ray.direction).cross(d.axis);
    if (n.lengthSq() < 1e-6) return null; d.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), gh.point); d.p0 = gh.point.clone(); return d; }
  function gzMove() { if (!ray.ray.intersectPlane(drag.plane, hit)) return;
    if (drag.gz === 't') { const v = hit.clone().sub(drag.tc), a = Math.atan2(v.dot(drag.tf), v.y); let t = drag.t0 + Math.round((a - drag.a0) * 180 / Math.PI / 5) * 5 * drag.sg; t = Math.max(-80, Math.min(80, t)); if (t !== drag.last) { drag.last = t; const o = drag.start[0].o; o.tilt = t; place(o); drag.txt = `Inclinación ${t}°`; } outline(); return; }
    if (drag.gz === 'r') { let da = Math.atan2(hit.z - drag.c.z, hit.x - drag.c.x) - drag.a0; da = Math.round(da / (Math.PI / 12)) * (Math.PI / 12); if (da === drag.last) return; drag.last = da; turn(drag.start, drag.c, da); drag.txt = `Giro ${da > 0 ? '−' : '+'}${Math.abs(Math.round(da * 180 / Math.PI))}°`; }
    else { const t = Math.round(hit.clone().sub(drag.p0).dot(drag.axis) * 100) / 100; if (t === drag.last) return; drag.last = t;
      drag.start.forEach(s => { const o = s.o; delete o.top; if (drag.gz === 'y') o.el = Math.max(0, s.y + t); else { o[drag.gz] = s[drag.gz] + t; o.free = true; } clampIn(o); place(o); followLeds(o); });
      const s0 = drag.start[0], o0 = s0.o, real = drag.gz === 'y' ? (o0.el ?? o0.y) - s0.y : o0[drag.gz] - s0[drag.gz], sg = real < -.0005 ? '−' : '+', ab = Math.abs(real);
      drag.txt = `${{ x: '↔ Lado', z: '↕ Fondo', y: '↑ Altura' }[drag.gz]} ${sg}${U === 100 ? Math.round(ab * 100) + ' cm' : ab.toFixed(2) + ' m'}`; }
    outline(); }
  // gira las piezas alrededor de su centro común (da en radianes)
  function turn(start, c, da) { const co = Math.cos(da), si = Math.sin(da);
    start.forEach(s => { const o = s.o, dx = s.x - c.x, dz = s.z - c.z; o.x = c.x + dx * co - dz * si; o.z = c.z + dx * si + dz * co; o.ang = s.a - da; o.free = true;
      const q = Math.round(o.ang / (Math.PI / 2)); if (Math.abs(o.ang - q * Math.PI / 2) < 1e-6) { o.rot = ((q % 4) + 4) % 4; delete o.ang; } clampIn(o); place(o); followLeds(o); }); }
  function dropSel() { const list = members(); if (!list.length || isLocked(list)) return; const ids = new Set(list.map(o => o.id)), bottom = Math.min(...list.map(o => o.y)); let sup = 0;
    st.items.forEach(o => { if (ids.has(o.id) || CATALOG[o.type].ceiling || CATALOG[o.type].luzK) return; const top = o.y + o.h; if (top > bottom + .02) return; const [ow, od] = footprint(o);
      if (list.some(m => { const [mw, md] = footprint(m); return Math.abs(m.x - o.x) < (ow + mw) / 2 - .01 && Math.abs(m.z - o.z) < (od + md) / 2 - .01; })) sup = Math.max(sup, top); });
    const dy = sup - bottom; list.forEach(o => { o.el = o.y + dy; delete o.top; clampIn(o); place(o); followLeds(o); });
    // una pantalla LED que cae sobre una mampara queda encima de ella, centrada y alineada (luego se puede mover)
    if (list.length === 1 && list[0].type === 'led') { const o = list[0], m = st.items.find(q => q.type === 'mampara' && Math.abs(q.y + q.h - o.y) < .02 && (() => { const [fw, fd] = footprint(q); return Math.abs(o.x - q.x) <= fw / 2 + .3 && Math.abs(o.z - q.z) <= fd / 2 + .3; })());
      if (m) { o.x = m.x; o.z = m.z; o.rot = m.rot; delete o.ang; o.free = true; o.el = m.y + m.h; o.top = m.id; delete o.on; clampIn(o); place(o); } }
    outline(); save(); }
  // ---------- mesas como grupo (cuántas, sillas, tipo, manteles) y capas que se prenden y apagan ----------
  const CAPAS = { mesas: ['Mesas', ['mesa', 'redonda']], sillas: ['Sillas', ['silla']], manteles: ['Manteles', []], pantallas: ['Pantallas y LED', ['pantalla', 'led']],
    estructuras: ['Mamparas y estructuras', ['mampara', 'modulo', 'muro', 'telon', 'truss', 'vacio']], personas: ['Personas', ['polar', 'polarM']], tarimas: ['Tarimas', ['tarima']], luces: ['Luces', ['luz', 'barra', 'direccional', 'seguidor', 'cabeza']] };
  const capaDe = t => Object.keys(CAPAS).find(k => CAPAS[k][1].includes(t));
  const hidden = k => !!(st && st.hide && st.hide[k]);
  function applyVis(it) { const g = pieces.get(it.id); if (!g) return; g.visible = !hidden(capaDe(it.type)); g.traverse(o => { if (o.userData.mantel) o.visible = !hidden('manteles'); }); }
  function setCapa(k, on) { st.hide = st.hide || {}; st.hide[k] = !on; st.items.forEach(applyVis); if (!on && members().some(o => capaDe(o.type) === k)) { sel = null; multi = []; } outline(); drawCapas(); save(); }
  function drawCapas() { $('tCapas').innerHTML = Object.entries(CAPAS).map(([k, [n]]) => `<button data-capa="${k}" class="${hidden(k) ? 'off' : ''}">${n}</button>`).join(''); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-capa]'); if (b) setCapa(b.dataset.capa, hidden(b.dataset.capa)); });
  const isMesa = o => o.type === 'mesa' || o.type === 'redonda';
  // piezas bloqueadas: no se pueden elegir ni mover hasta «Desbloquear todo»
  const lkd = id => { const it = st && st.items.find(o => o.id === id); if (!it) return false; if (it.lk) return true; if (it.type === 'silla') { const t = tableOf(it); return !!t?.lk; } return false; };
  function lockSel() { const list = members(); if (!list.length) return 0; list.forEach(o => { o.lk = true; }); sel = null; multi = []; multiMode = false; outline(); save(); return list.length; }
  function unlockAll() { const n = st.items.filter(o => o.lk).length; st.items.forEach(o => { delete o.lk; }); save(); return n; }
  function montCfg() { if (st.mont) { if (st.mont.tipo !== 'escuela') st.mont.tipo = 'redonda'; if (!st.mont.serv) st.mont.serv = 'ninguno'; return st.mont; } const t = st.items.filter(isMesa), s = st.items.filter(o => o.type === 'silla').length;
    return st.mont = { n: t.length || 9, s: t.length ? Math.round(s / t.length) : 8, tipo: 'redonda', serv: 'ninguno', media: true, mantel: !!t[0]?.mantel, color: t[0]?.mantel || '#f4f1ea' }; }
  function chairsFor(t, m) { const out = [], n = m.s, ch = (x, z, ang) => out.push({ id: uid(), t: t.id, type: 'silla', w: .5, h: .9, d: .5, rot: 0, ang, free: true, x, z });
    if (t.type === 'redonda') { const R = t.w / 2 + .35; for (let c = 0; c < n; c++) { const a = m.media ? (n === 1 ? 0 : -1.4 + 2.8 * c / (n - 1)) : 2 * Math.PI * c / n; ch(t.x + Math.sin(a) * R, t.z + Math.cos(a) * R, a + Math.PI); } }
    else { const back = m.media || t.esc ? n : Math.ceil(n / 2), front = n - back;
      [[back, 1], [front, -1]].forEach(([k, sd]) => { for (let c = 0; c < k; c++) ch(t.x + (c - (k - 1) / 2) * Math.min(.6, t.w / k), t.z + sd * (t.d / 2 + .35), sd > 0 ? Math.PI : 0); }); }
    return out; }
  function acomodar() { const m = montCfg(), old = st.items.filter(o => isMesa(o) || o.type === 'silla');
    old.forEach(o => { world.remove(pieces.get(o.id)); pieces.delete(o.id); }); st.items = st.items.filter(o => !old.includes(o));
    const tar = st.items.filter(o => o.type === 'tarima'), front = tar.length ? Math.max(...tar.map(o => o.z + footprint(o)[1] / 2)) : -room.d / 2 + 1;
    // escuela: medios tablones de 2.44 × 0.45 m, sillas de un solo lado viendo al escenario
    const esc = m.tipo === 'escuela', T = esc ? { w: 2.44, d: .45 } : { w: 1.8, d: 1.8 }, px = T.w + (esc ? .6 : 1.6), pz = T.d + (esc ? 1.05 : 1.4);
    const z0 = front + .7 + pz / 2, z1 = room.d / 2 - .5 - pz / 2, x1 = room.w / 2 - .6 - px / 2, cols = Math.max(1, Math.floor(2 * x1 / px) + 1), rows = Math.ceil(m.n / cols);
    let k = 0; for (let r = 0; r < rows; r++) { const inRow = Math.min(cols, m.n - k), z = Math.min(z1, z0 + r * pz);
      for (let c = 0; c < inRow; c++, k++) { const t = { id: uid(), type: esc ? 'mesa' : 'redonda', w: T.w, h: .75, d: T.d, rot: 0, x: (c - (inRow - 1) / 2) * px, z, free: true }; if (esc) t.esc = true; if (m.mantel) t.mantel = m.color;
        clampIn(t); st.items.push(t); chairsFor(t, m).forEach(o => { clampIn(o); st.items.push(o); }); } }
    st.items.forEach(o => { if (isMesa(o) || o.type === 'silla') place(o); }); sel = null; multi = []; outline();
    $('mMsg').textContent = z0 + (rows - 1) * pz > z1 + .01 ? `Ojo: ${m.n} mesas no caben con holgura; las últimas filas quedan encimadas.` : `${rows} ${rows === 1 ? 'fila' : 'filas'} de hasta ${cols} mesas.`; drawMesas(); save(); }
  function setMesas(patch) { const m = montCfg(); if (patch.tipo && patch.tipo !== m.tipo && !('s' in patch)) patch.s = patch.tipo === 'escuela' ? 4 : 10; Object.assign(m, patch); m.n = Math.max(1, Math.min(80, Math.round(m.n))); m.s = Math.max(1, Math.min(14, Math.round(m.s)));
    const SILLA = ['silla', 'funda', 'fcol', 'banda', 'tcol'];
    if (Object.keys(patch).every(k => k === 'serv')) { st.items.filter(isMesa).forEach(place); drawMesas(); save(); return; }
    if (Object.keys(patch).every(k => SILLA.includes(k))) { st.items.filter(o => o.type === 'silla').forEach(place); drawMesas(); save(); }
    else if (Object.keys(patch).every(k => k === 'mantel' || k === 'color')) { st.items.filter(isMesa).forEach(t => { if (m.mantel) t.mantel = m.color; else delete t.mantel; place(t); }); if (m.funda && !m.fcol) st.items.filter(o => o.type === 'silla').forEach(place); drawMesas(); save(); } else acomodar(); }
  function drawMesas() { const m = montCfg(), lug = st.items.filter(o => o.type === 'silla').length, mes = st.items.filter(isMesa).length;
    $('mL').checked = locked(); $('mSv').value = m.serv || 'ninguno'; $('mN').value = m.n; $('mS').value = m.s; $('mT').value = m.tipo; $('mM').checked = m.media; $('mC').checked = m.mantel; $('mCol').value = m.color; $('mSi').value = m.silla || 'tapizada'; $('mF').checked = !!m.funda; $('mFm').checked = !m.fcol; $('mFc').value = m.fcol || m.color;
    $('mFt').textContent = m.funda && (m.silla === 'tiffany' || m.silla === 'ghost') ? 'La Tiffany y la de acrílico van sin funda; cambia el estilo para verla.' : ''; $('mTot').textContent = `· ${mes} mesas, ${lug} lugares`; }
  $('mN').addEventListener('change', () => setMesas({ n: +$('mN').value || 1 })); $('mS').addEventListener('change', () => setMesas({ s: +$('mS').value || 1 }));
  $('mT').addEventListener('change', () => setMesas({ tipo: $('mT').value })); $('mSv').addEventListener('change', () => setMesas({ serv: $('mSv').value })); $('mM').addEventListener('change', () => setMesas({ media: $('mM').checked }));
  P.addEventListener('click', e => { const b = e.target.closest('[data-mv]'); if (!b) return; const [a, c] = b.dataset.mv.split(',').map(Number), d = Math.max(.01, +$('mDist').value || .5); $('mMsg').textContent = moverMesas(a * d, c * d); });
  $('mC').addEventListener('change', () => setMesas({ mantel: $('mC').checked })); $('mL').addEventListener('change', () => setLock($('mL').checked));
  $('mSi').addEventListener('change', () => setMesas({ silla: $('mSi').value })); $('mF').addEventListener('change', () => setMesas({ funda: $('mF').checked }));
  $('mFc').addEventListener('input', () => setMesas({ fcol: $('mFc').value, funda: true })); $('mFm').addEventListener('change', () => setMesas({ fcol: $('mFm').checked ? null : (montCfg().color) }));
  // mover todo el montaje de mesas junto (Roberto): mesas, sillas y lo que esté encima; atrás = lejos del escenario
  function moverMesas(dx, dz) { const T = st.items.filter(isMesa); if (!T.length) return 'No hay mesas.';
    const encima = st.items.filter(o => !isMesa(o) && o.type !== 'silla' && (o.y ?? 0) > .5 && T.some(t => { const [fw, fd] = footprint(t); return Math.abs(o.x - t.x) < fw / 2 && Math.abs(o.z - t.z) < fd / 2; }));
    const G = [...T, ...st.items.filter(o => o.type === 'silla'), ...encima], B = G.map(caja), x0 = Math.min(...B.map(b => b[0])), x1 = Math.max(...B.map(b => b[1])), z0 = Math.min(...B.map(b => b[2])), z1 = Math.max(...B.map(b => b[3]));
    const ax = Math.max(-room.w / 2 - x0, Math.min(room.w / 2 - x1, dx)), az = Math.max(-room.d / 2 - z0, Math.min(room.d / 2 - z1, dz)); if (Math.abs(ax) < .005 && Math.abs(az) < .005) return 'Ya llegaron a la pared.';
    const ids = new Set(G.map(o => o.id)), stop = [...st.items.filter(o => isVac(o) && !ids.has(o.id)).map(caja), ...st.items.filter(o => o.type === 'modulo').map(reservaDe).filter(Boolean)];
    if (G.some(o => { const b = caja(o); b[0] += ax; b[1] += ax; b[2] += az; b[3] += az; return stop.some(v => cruza(b, v)); })) return 'No se movieron: quedarían dentro de un espacio vacío o de la reserva de un proyector.';
    G.forEach(o => { o.x += ax; o.z += az; place(o); }); outline(); save(); const d = Math.hypot(ax, az);
    return `Montaje movido ${fu(d)}${Math.abs(ax - dx) + Math.abs(az - dz) > .005 ? ' (hasta la pared)' : ''}.`; }
  function setLock(v) { st.lockMesas = !!v; outline(); drawMesas(); save(); } $('mCol').addEventListener('input', () => setMesas({ color: $('mCol').value, mantel: true }));
  // regresa al salón cualquier pieza que quedó fuera, perdida o escondida por una capa apagada
  function rescue() { let n = 0; st.hide = {}; st.items.forEach(o => { const b = JSON.stringify([o.x, o.y, o.z]); if (o.el != null && o.el > room.h) delete o.el; clampIn(o); place(o); if (JSON.stringify([o.x, o.y, o.z]) !== b) n++; }); drawCapas(); outline(); save(); return n; }
  function toggleMulti(id) { const it = st.items.find(o => o.id === id); if (!it) return; const grp = it.g ? st.items.filter(o => o.g === it.g).map(o => o.id) : [id];
    if (!multi.length && sel) multi = members().map(o => o.id);
    if (grp.every(x => multi.includes(x))) multi = multi.filter(x => !grp.includes(x)); else multi.push(...grp.filter(x => !multi.includes(x)));
    sel = multi[multi.length - 1] ?? null; outline(); }
  function groupSel() { if (multi.length < 2) return; const g = uid(); st.items.forEach(o => { if (multi.includes(o.id)) o.g = g; }); multi = []; outline(); save(); }
  function ungroupSel() { const it = cur(); if (!it?.g) return; const g = it.g; st.items.forEach(o => { if (o.g === g) delete o.g; }); multi = []; outline(); save(); }

  // ---------- acciones ----------
  const uid = () => Math.random().toString(36).slice(2, 9);
  // escenografía lista «Agentes secretos»: se suma al montaje sin borrar nada; cada pieza queda editable y se deshace de un golpe
  const ESCENAS = { tres: 'Tres pantallas (misión y ambiente)', agentes: 'Sobre tu escenario (corcho y equipo)', boveda: 'La bóveda', laser: 'Túnel láser', expediente: 'Expediente clasificado', flotante: 'Pantalla flotante' };
  function escenografia(k) { if (!ESCENAS[k]) return '';
    /* si el montaje ya tiene templete, la escenografía se arma sobre él y no agrega otro */
    const T0 = st.items.filter(o => o.type === 'tarima').sort((a, b) => b.w * b.d - a.w * a.d)[0], fdT = T0 ? footprint(T0)[1] : 0;
    /* también su pantalla LED y su marco: la pantalla se queda donde está (con el video de mando) y el marco se pinta del color de la escena */
    const L0 = st.items.filter(o => o.type === 'led' && (!T0 || Math.abs(o.x - T0.x) < T0.w / 2 + 1 && Math.abs(o.z - T0.z) < fdT / 2 + 2.5)).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    const frame = L0 ? st.items.filter(o => ['muro', 'mampara'].includes(o.type) && Math.abs(o.x - L0.x) < L0.w / 2 + 2.5 && Math.abs(o.z - L0.z) < 1.6) : [];
    const dx = L0 ? L0.x : T0 ? T0.x : 0, base = [T0, L0, ...frame].filter(Boolean), SB = base.length ? boxOf(base) : null;
    const half = SB ? Math.max(SB.max.x - dx, dx - SB.min.x) : 0, topSB = SB ? SB.max.y : 0;
    const zf = L0 ? L0.z - .45 : T0 ? Math.max(-room.d / 2, T0.z - fdT / 2 - .55) : -room.d / 2, hi = room.h >= 4.2, ledY = hi ? .6 : 0, top = ledY + 3, negro = '#0b0c0f', nu = [];
    const mk = o => { if (T0 && o.type === 'tarima') return T0;
      if (L0 && o.type === 'led' && o.w === 5) { L0.vid = DEMO2; L0.vname = DEMO2_ITEM.name; delete L0.off; place(L0); nu.push(L0); return L0; }
      if (frame.length && o.type === 'muro') return null;
      o = aDummy({ ...o, x: (o.x || 0) + dx }); if (T0 && ['polar', 'polarM', 'cabeza'].includes(o.type) && (o.el === .4 || o.el === .6)) o.el = T0.h;
      if (SB) { const rx = o.x - dx, sg = Math.sign(rx) || 1, out = half + .35; /* lo de los lados se abre para no encimarse con el templete ni el marco */
        if ((o.type === 'modulo' || (o.type === 'led' && o.w < 5) || (o.type === 'truss' && o.eje === 'y')) && Math.abs(rx) < out + (o.type === 'truss' ? 0 : .6)) o.x = dx + sg * (out + (o.type === 'truss' ? 0 : .6 + (o.w || 0) / 2));
        if (o.type === 'truss' && o.eje === 'y') o.h = Math.min(room.h - .3, Math.max(o.h, topSB + .4));
        if (o.type === 'truss' && o.eje !== 'y') { o.w = Math.max(o.w, 2 * out + .2); if (o.el != null) o.el = Math.min(room.h - .5, Math.max(o.el, topSB + .4)); } }
      const it = { id: uid(), rot: 0, y: 0, free: true, ...o }; if (it.el == null) it.el = 0; clampIn(it); it.y = restY(it); st.items.push(it); place(it); nu.push(it); return it; };
    const truss = (o) => mk({ type: 'truss', d: .2, ...(o.eje === 'y' ? { w: .2 } : { h: .2 }), ...o });
    const cuelga = (t, s, col, type = 'cabeza') => { const c = CATALOG[type], o = { id: uid(), type, w: c.w, h: c.h, d: c.d, rot: 0, y: 0, x: t.x, z: t.z, truss: t.id, colg: 'abajo', tpos: s, col, tilt: 0 }; snapLuz(o, t); clampIn(o); st.items.push(o); place(o); nu.push(o); return o; };
    const portal = (z, half, hgt, cols) => { [-1, 1].forEach(sx => truss({ eje: 'y', h: hgt, x: sx * half, z })); const t = truss({ w: 2 * half + .2, x: 0, z, el: hgt }); cols.forEach(([s, c]) => cuelga(t, s, c)); return t; };
    const pinta = col => frame.forEach(o => { o.color = col; place(o); });
    const extra = () => (frame.length ? ' Pinté tu marco del color de la escena.' : '') + (L0 ? ' Tu pantalla LED se queda igual, con el video de centro de mando.' : '');
    const cierre = (txt) => { pinta(k === 'boveda' ? '#23262c' : negro); sel = nu[0].id; multi = []; outline(); save(); const choca = nu.some(a => !base.includes(a) && !CATALOG[a.type].luzK && a.type !== 'truss' && st.items.some(o => !nu.includes(o) && !base.includes(o) && o.type !== 'silla' && !CATALOG[o.type].luzK && cruza(caja(a), caja(o))));
      return `Agregué «${ESCENAS[k]}»: ${txt}${T0 ? ` Usé tu templete de ${fu(T0.w)} × ${fu(T0.d)} sin agregar otro.` : ''}${extra()}${choca ? ' Ojo: choca con piezas que ya tenías; muévelas o usa Deshacer.' : ''}`; };
    if (k === 'boveda') { const zl = zf + .45, led = mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zl, el: ledY, vid: DEMO2, vname: DEMO2_ITEM.name });
      mk({ type: 'tarima', w: 6, h: .6, d: 3, x: 0, z: zl + .1 + 1.5, cubierta: 'charolNM' });
      portal(zl + .7, 3, Math.min(room.h - .4, top + .3), [[-1.8, '#ff2a3d'], [0, '#ff2a3d'], [1.8, '#ff2a3d']]);
      const mx = Math.min(4.7, room.w / 2 - 1.4); [-1, 1].forEach(sx => mk({ type: 'modulo', w: 2.4, h: Math.min(3, room.h), d: .5, x: sx * mx, z: zf + 3.1, ang: -sx * .44, vid: DEMO2, vname: DEMO2_ITEM.name, color: '#15171c' }));
      return cierre('LED de 5 × 3 m bajo un portal de truss con tres cabezas rojas, y dos módulos Polar horizontales abiertos como puertas de bóveda.'); }
    if (k === 'laser') { const zl = zf + .45; mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zl, el: ledY, vid: DEMO2, vname: DEMO2_ITEM.name });
      mk({ type: 'tarima', w: 7, h: .6, d: 4, x: 0, z: zl + .1 + 2, cubierta: 'charolNB' }); const ph = Math.min(room.h - .4, 4);
      [1, 2.3, 3.6].forEach((dz, i) => portal(zl + dz, 3.4, ph, [[-2.2, i % 2 ? '#5ee7ff' : '#ff2a3d'], [2.2, i % 2 ? '#ff2a3d' : '#5ee7ff']]));
      mk({ type: 'barra', w: 6.8, h: .08, d: .1, x: 0, z: zl + 4.2, el: 0, col: '#ff2a3d' });
      return cierre((T0 ? 'tu templete' : 'tarima de 7 × 4 m') + ' atravesada por tres portales de truss con cabezas rojas y azules cruzando el haz, como un pasillo de láser, y la LED de 5 × 3 m al fondo.'); }
    if (k === 'expediente') { const zl = zf + .5; mk({ type: 'muro', w: Math.min(room.w - .4, 12), h: Math.min(room.h, 4.5), d: .2, x: 0, z: zf + .1, color: negro });
      mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zl, el: ledY, vid: DEMO2, vname: DEMO2_ITEM.name });
      [-1, 1].forEach(sx => mk({ type: 'led', w: 2, h: 3, d: .1, x: sx * 3.75, z: zl + .55, el: ledY, ang: -sx * .52, vid: DEMO2, vname: DEMO2_ITEM.name }));
      mk({ type: 'tarima', w: 5.5, h: .6, d: 2.5, x: 0, z: zl + .1 + 1.25, cubierta: 'charolNB' });
      mk({ type: 'barra', w: 9, h: .08, d: .1, x: 0, z: zf + .3, el: 0, col: '#3d6bff' });
      mk({ type: 'seguidor', w: .35, h: .6, d: .35, x: 0, z: Math.min(room.d / 2 - 1, zl + 7), col: '#ffffff' });
      return cierre('muro negro de fondo, tríptico de LED (5 × 3 m al centro y dos de 2 × 3 m abiertos a los lados), ' + (T0 ? '' : 'tarima de charol y ') + 'un seguidor desde el público.'); }
    if (k === 'flotante') { const zl = zf + .6, ly = Math.max(ledY, Math.min(1.6, room.h - 3.6)), tt = ly + 3.15;
      [-1, 1].forEach(sx => truss({ eje: 'y', h: tt, x: sx * 2.7, z: zl })); const t = truss({ w: 5.6, x: 0, z: zl, el: tt });
      mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zl + .15, el: ly, vid: DEMO2, vname: DEMO2_ITEM.name }); cuelga(t, -2, '#5ee7ff'); cuelga(t, 2, '#5ee7ff');
      mk({ type: 'tarima', w: 6, h: .4, d: 2.5, x: 0, z: zl + 1.8, cubierta: 'charolNB' });
      [-1, 1].forEach(sx => mk({ type: 'modulo', w: 1.5, h: Math.min(2.4, room.h), d: .5, x: sx * Math.min(4.6, room.w / 2 - .9), z: zf + 3.1, vert: true, vid: DEMO2, vname: DEMO2_ITEM.name, color: '#15171c' }));
      mk({ type: 'hombre', w: .5, h: 1.75, d: .3, x: -.8, z: zl + 1.8, el: .4 }); mk({ type: 'mujer', w: .46, h: 1.65, d: .3, x: .8, z: zl + 1.8, el: .4 });
      return cierre(`LED de 5 × 3 m flotando a ${fu(ly)} del piso, colgada de un marco de truss con dos cabezas azules; ${T0 ? '' : 'tarima baja, '}dos verticales Polar y dos personas para ver la escala.`); }
    if (k === 'tres') { /* su modelo de tres pantallas: la central es la principal (portada de misión) y las laterales hacen ambiente; si no las tiene, se arman sobre el templete */
      const yb = T0 ? T0.h : 0, zc = L0 ? L0.z : T0 ? T0.z - fdT / 2 + .45 : -room.d / 2 + .8, cx = L0 ? L0.x : T0 ? T0.x : 0;
      let C = L0; if (!C) { C = mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zc, el: yb }); }
      const lat = [-1, 1].map(sg => st.items.filter(o => o.type === 'led' && o !== C && sg * (o.x - C.x) > C.w / 2 - .2 && Math.abs(o.x - C.x) < C.w / 2 + 3 && Math.abs(o.z - C.z) < 2.5).sort((a, b) => b.h - a.h)[0]);
      let nuevos = 0; const L = lat.map((o, i) => { if (o) return o; nuevos++; const sg = i ? 1 : -1; return mk({ type: 'led', w: 1, h: 3, d: .1, x: C.x - dx + sg * (C.w / 2 + .5), z: C.z + .6, el: C.el ?? yb }); });
      C.vid = DEMO3; C.vname = DEMO3_ITEM.name; delete C.off; delete C.apag; place(C); if (!nu.includes(C)) nu.push(C);
      L.forEach((o, i) => { const D = i ? DEMOB_ITEM : DEMOA_ITEM; o.vid = D.k; o.vname = D.name; delete o.off; delete o.apag; place(o); if (!nu.includes(o)) nu.push(o); });
      sel = C.id; multi = []; outline(); save();
      return `Listo «${ESCENAS[k]}»: la pantalla central lleva la portada de la misión con espacio para tu presentación, y las laterales llevan ambiente (radar, código, huella y láseres), una distinta de cada lado.${nuevos ? ` No encontré ${nuevos === 2 ? 'tus dos pantallas laterales' : 'una de tus pantallas laterales'} y la agregué de 1 × 3 m sobre el templete.` : ' Tus pantallas se quedan donde están; solo cambié lo que muestran.'} Deshacer lo regresa.`; }
    if (k === 'agentes' && L0 && frame.length) { /* su estructura se queda: los laterales se visten como paredes de agentes (corcho a la izquierda, equipo a la derecha) */
      const yawOf = o => o.ang ?? o.rot * Math.PI / 2, sides = [-1, 1].map(sg => frame.filter(o => sg * (o.x - L0.x) > L0.w / 2 - .05).sort((a, b) => b.w * b.h - a.w * a.h)[0]);
      L0.vid = DEMO2; L0.vname = DEMO2_ITEM.name; place(L0); nu.push(L0); let hechos = 0;
      sides.forEach((lat, i) => { if (!lat) return; const yw = yawOf(lat); let nx = Math.sin(yw), nz = Math.cos(yw); if (nz < 0) { nx = -nx; nz = -nz; }
        const ty = i ? 'equipo' : 'corcho', lb = boxOf([lat]), b0 = Math.max(lb.min.y, T0 ? T0.h : 0), hh = lb.max.y - b0, w = Math.max(.8, Math.min(lat.w - .15, 2.6)), h = Math.max(.8, Math.min(hh - .35, i ? 2.2 : 1.9)), d = CATALOG[ty].d, off = lat.d / 2 + d / 2 + .01;
        const el = b0 + Math.max(.15, Math.min(.7, (hh - h) / 2));
        const it = { id: uid(), type: ty, w, h, d, rot: 0, ang: Math.atan2(nx, nz), x: lat.x + nx * off, z: lat.z + nz * off, y: 0, el, free: true };
        if (Math.abs(it.ang) < 1e-6) { it.rot = 0; delete it.ang; } it.y = restY(it); st.items.push(it); place(it); nu.push(it); hechos++; });
      sel = nu.find(o => o.type === 'corcho')?.id || L0.id; multi = []; outline(); save();
      return `Vestí tu escenario de agentes secretos: ${hechos ? 'corcho de investigación con fotos, notas e hilos rojos en el lateral izquierdo y pared de equipo (radios, monitores, maletín, audífonos) en el derecho' : 'no encontré laterales a los lados de tu pantalla'}, centro de mando en la LED${T0 ? '' : ''}. Tu estructura no se movió; Deshacer lo quita.`; }
    const zl = zf + .45, mx = Math.min(4.55, room.w / 2 - .85), tw = Math.max(3, Math.min(7, 2 * (mx - .85) - .2));
    const led = mk({ type: 'led', w: 5, h: 3, d: .1, x: 0, z: zl, el: ledY, vid: DEMO2, vname: DEMO2_ITEM.name });
    [-1, 1].forEach(sx => mk({ type: 'muro', w: .6, h: top + .45, d: .1, x: sx * 2.8, z: zl, color: negro }));
    mk({ type: 'muro', w: 5, h: .45, d: .1, x: 0, z: zl, el: top, color: negro });
    if (hi) mk({ type: 'muro', w: 5, h: ledY, d: .1, x: 0, z: zl, color: negro });
    mk({ type: 'tarima', w: tw, h: .6, d: 2.5, x: 0, z: zl + .1 + 1.25, cubierta: 'charolNB' });
    mk({ type: 'barra', w: 5.6, h: .08, d: .1, x: 0, z: zl + .16, el: hi ? 0 : .6, col: '#ff2a3d' });
    [-1, 1].forEach(sx => mk({ type: 'cabeza', w: .4, h: .5, d: .4, x: sx * (tw / 2 - .4), z: zl + .1 + 2.5 - .35, el: .6, col: '#5ee7ff' }));
    [-1, 1].forEach(sx => mk({ type: 'modulo', w: 1.5, h: Math.min(2.4, room.h), d: .5, x: sx * mx, z: zf + 3.05, vert: true, vid: DEMO2, vname: DEMO2_ITEM.name, color: '#15171c' }));
    sel = led.id; multi = []; outline(); save();
    const choca = nu.some(a => !base.includes(a) && st.items.some(o => !nu.includes(o) && !base.includes(o) && o.type !== 'silla' && !CATALOG[o.type].luzK && cruza(caja(a), caja(o))));
    return `Agregué la escenografía «Agentes secretos»: LED de 5 × 3 m con marco negro y orilla roja, ${T0 ? `sobre tu templete de ${fu(T0.w)} × ${fu(T0.d)}` : 'tarima de charol negro'} y dos módulos verticales con su reserva de 2.60 m.${extra()}${choca ? ' Ojo: choca con piezas que ya tenías; muévelas o usa Deshacer.' : ''}${room.w < 10.8 ? ' El salón es angosto: acerqué los módulos.' : ''}`; }
  function addPiece(type, from) { const c = CATALOG[type];
    const it = from ? { ...from, id: uid(), free: undefined } : { id: uid(), type, w: c.w, h: c.h, d: c.d, rot: 0, x: 0, z: RS(room.d / 2 - 2.5), y: 0 };
    if (from) it.x += footprint(from)[0] + .25;
    const hits = () => st.items.some(o => o.type !== 'silla' && !(it.type === 'led' && o.type === 'mampara') && !CATALOG[o.type].luzK && !CATALOG[it.type].luzK
      && Math.abs(o.x - it.x) < (footprint(o)[0] + footprint(it)[0]) / 2 && Math.abs(o.z - it.z) < (footprint(o)[1] + footprint(it)[1]) / 2);
    if (!from && CATALOG[type].luzK) { const n = st.items.filter(o => CATALOG[o.type].luzK).length, sx = ((n % 7) - 3) * Math.min(1.6, room.w / 8);
      if (type === 'barra') { it.x = RS(sx); it.z = RS(-room.d / 2 + it.d / 2 + .05); it.rot = 0; } else { it.x = RS(sx); it.z = RS(-room.d / 2 + 3.5); } }
    for (let k = 0; k < 12 && hits(); k++) { it.x = (k % 2 ? -1 : 1) * (Math.floor(k / 2) + 1) * (footprint(it)[0] + .5); if (Math.abs(it.x) > room.w / 2) { it.x = 0; it.z -= 2; } }
    if (from && from.art) { try { localStorage.setItem(artKey(it.id), localStorage.getItem(artKey(from.id))); } catch { delete it.art; } }
    clampIn(it); st.items.push(it); place(it); select(it.id); save(); }
  P.addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) addPiece(a.dataset.add); const en = e.target.closest('[data-escn]'); if (en) $('escMsg').textContent = escenografia(en.dataset.escn); });
  const cur = () => st.items.find(o => o.id === sel);
  $('sRot').onclick = () => { const it = cur(); if (!it || isLocked(members())) return; const list = members(); if (list.length > 1) { turn(list.map(o => ({ o, x: o.x, z: o.z, a: o.ang ?? o.rot * Math.PI / 2 })), boxOf(list).getCenter(new THREE.Vector3()), Math.PI / 2); outline(); save(); return; } delete it.ang; delete it.free; it.rot = (it.rot + 1) % 4; clampIn(it); place(it); followLeds(it); save(); };
  $('eTira').onclick = () => { const m = unirTira(); if (m) $('eMsg').textContent = m; else modInfo(cur()); };
  $('eSep').onclick = () => { separar(); const it = cur(); if (it) modInfo(it); };
  $('eImp').onclick = () => modToggle('offImp'); $('eGuia').onclick = () => modToggle('offGuia'); $('eEst').onclick = () => modToggle('verEst'); $('eProy').onclick = () => modToggle('noProy'); $('eP1').onclick = () => setNProy(1); $('eP2').onclick = () => setNProy(2); $('eVt').onclick = setVert; $('eAb').onclick = setDesde; ['eV0', 'eV1'].forEach((id, i) => $(id).addEventListener('change', () => setVent(i, parseFloat($(id).value) / U))); $('ePro').onclick = () => modToggle('offPro'); $('eLuz').onclick = () => modToggle('offLuz');
  $('eLC').addEventListener('input', () => { const it = cur(); if (!it) return; tiraOf(it).forEach(o => { o.luz = $('eLC').value; delete o.offLuz; place(o); }); modInfo(it); save(); });
  $('eZA').onclick = () => { const it = cur(); if (it) addZona(it); };
  $('eZX').onclick = () => { const it = cur(); if (!it?.zonas?.length) return; it.zonas.splice(zSel, 1); zSel = Math.max(0, zSel - 1); place(it); modInfo(it); save(); };
  P.addEventListener('click', e => { const b = e.target.closest('[data-zn]'); if (!b) return; zSel = +b.dataset.zn; const it = cur(); if (it) modInfo(it); });
  [['zX', 'x'], ['zY', 'y'], ['zW', 'w'], ['zH', 'h']].forEach(([i, k]) => $(i).addEventListener('change', () => setZona(k, parseFloat(String($(i).value).replace(',', '.')) / U)));
  $('eV').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; e.target.value = ''; if (!it || !f) return; const k = uid(); $('eMsg').textContent = 'Guardando el video en este equipo…';
    idb.put(k, f).then(() => { tiraOf(it).forEach(o => { o.pvid = k; o.vname = f.name; if (!o.zonas?.length) addZona(o); place(o); }); modInfo(it); save(); }); });
  function alinear(m) { const list = members(), it = cur(); if (!it || !list.length) return 'Elige una pieza.'; if (isLocked(list)) return 'Las mesas están bloqueadas.';
    const units = []; const seen = new Set(); // cada grupo o mesa con sus sillas se mueve como una unidad
    list.forEach(o => { const k = o.g || (o.type === 'silla' && tableOf(o)?.id) || o.id; if (seen.has(k)) return; seen.add(k); units.push(list.filter(q => (q.g || (q.type === 'silla' && tableOf(q)?.id) || q.id) === k)); });
    const ctr = u => { const t = u.find(o => o.type !== 'silla') || u[0]; return u.length > 1 && !u.some(o => o.g) ? new THREE.Vector3(t.x, 0, t.z) : new THREE.Vector3(u.reduce((a, o) => a + o.x, 0) / u.length, 0, u.reduce((a, o) => a + o.z, 0) / u.length); }, mv = (u, dx, dz) => u.forEach(o => { o.x += dx; o.z += dz; o.free = true; clampIn(o); place(o); followLeds(o, dx, dz); });
    if (m === 'sala' || m === 'pegar') { const bx = boxOf(list), c = bx.getCenter(new THREE.Vector3()), gx = room.w / 2 - Math.abs(c.x), gz = room.d / 2 - Math.abs(c.z), lado = gx < gz; // pared más cercana
      if (m === 'sala') { if (lado) mv(list, 0, -c.z); else mv(list, -c.x, 0); }
      else if (lado) mv(list, c.x > 0 ? room.w / 2 - bx.max.x : -room.w / 2 - bx.min.x, 0); else mv(list, 0, c.z > 0 ? room.d / 2 - bx.max.z : -room.d / 2 - bx.min.z); }
    else { if (units.length < 2) return 'Elige dos o más piezas con «Elegir varias» (o Shift + clic).'; const b0 = st.items.find(o => o.id === multi[0]), a = units.find(u => u.includes(b0)) || units.find(u => u.includes(it)) || units[0], ca = ctr(a);
      // con una pieza como base (la primera que elegiste): izquierda, derecha, frente, fondo, centro, arriba, abajo y pegar a un lado, según hacia dónde mira la base
      if (['izq', 'der', 'frente', 'fondo', 'cen', 'arriba', 'abajo', 'pIzq', 'pDer'].includes(m)) { const bt = a.find(o => o.type !== 'silla') || a[0], yaw = bt.ang ?? bt.rot * Math.PI / 2, ux = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), uz = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const ext = (u, ax) => { const b = boxOf(u), v = []; [b.min.x, b.max.x].forEach(x => [b.min.z, b.max.z].forEach(z => v.push(x * ax.x + z * ax.z))); return [Math.min(...v), Math.max(...v), (Math.min(...v) + Math.max(...v)) / 2]; };
        const ax = ['frente', 'fondo'].includes(m) ? uz : ux, eb = ext(a, ax), yb = boxOf(a);
        units.forEach(u => { if (u === a) return; if (m === 'arriba' || m === 'abajo') { const yu = boxOf(u), dy = m === 'arriba' ? yb.max.y - yu.max.y : yb.min.y - yu.min.y; u.forEach(o => { o.el = Math.max(0, o.y + dy); delete o.top; clampIn(o); place(o); followLeds(o); }); return; }
          const e = ext(u, ax), t = { izq: eb[0] - e[0], der: eb[1] - e[1], fondo: eb[0] - e[0], frente: eb[1] - e[1], cen: eb[2] - e[2], pIzq: eb[0] - e[1], pDer: eb[1] - e[0] }[m]; mv(u, ax.x * t, ax.z * t); });
        outline(); save(); return ''; }
      if (m === 'x') units.forEach(u => { if (u !== a) mv(u, ca.x - ctr(u).x, 0); });
      else if (m === 'z') units.forEach(u => { if (u !== a) mv(u, 0, ca.z - ctr(u).z); });
      else { const cs = units.map(u => ({ u, c: ctr(u) })), wide = Math.abs(Math.max(...cs.map(q => q.c.x)) - Math.min(...cs.map(q => q.c.x))) >= Math.abs(Math.max(...cs.map(q => q.c.z)) - Math.min(...cs.map(q => q.c.z))), k = wide ? 'x' : 'z';
        cs.sort((p, q) => p.c[k] - q.c[k]); const a0 = cs[0].c[k], a1 = cs[cs.length - 1].c[k]; cs.forEach((q, i) => { const t = a0 + (a1 - a0) * i / (cs.length - 1); mv(q.u, k === 'x' ? t - q.c.x : 0, k === 'z' ? t - q.c.z : 0); }); } }
    outline(); save(); return ''; }
  $('aBase').onclick = cambiarBase;
  P.addEventListener('click', e => { const b = e.target.closest('[data-al]'); if (!b) return; const m = alinear(b.dataset.al); $('mMsg').textContent = m || 'Listo.'; });
  function tarInfo(it) { const box = $('tTar'); box.hidden = it.type !== 'tarima'; if (box.hidden) return; const e = it.esc || 'ambos', p = it.escPos || 'atras';
    box.querySelectorAll('[data-esc]').forEach(b => b.classList.toggle('on', b.dataset.esc === e)); box.querySelectorAll('[data-ep]').forEach(b => b.classList.toggle('on', b.dataset.ep === p)); $('tarMsg').textContent = escTxt(it); $('tCub').value = CUBIERTAS[it.cubierta] ? it.cubierta : 'alfombra'; $('tAlfL').hidden = $('tCub').value !== 'alfombra'; $('tAlf').value = it.alf || '#1d2a44'; $('tFal').value = it.falda || 'telaN'; $('tFalArt').hidden = it.falda !== 'vinil'; }
  $('tCub').addEventListener('change', () => setEsc('cubierta', $('tCub').value)); $('tAlf').addEventListener('input', () => setEsc('alf', $('tAlf').value)); $('tFal').addEventListener('change', () => setEsc('falda', $('tFal').value));
  $('tFalF').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; e.target.value = ''; if (it && f) loadArt(it, f); });
  function setEsc(k, v) { const it = cur(); if (!it || it.type !== 'tarima') return; it[k] = v; place(it); tarInfo(it); save(); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-esc],[data-ep]'); if (!b) return; if (b.dataset.esc) setEsc('esc', b.dataset.esc); else setEsc('escPos', b.dataset.ep); });
  const FORMAS = [undefined, 'caja', 'dos'];
  $('sForm').onclick = () => { const it = cur(); if (!it) return; it.forma = FORMAS[(FORMAS.indexOf(it.forma) + 1) % 3]; place(it); outline(); save(); };
  // duplicar: la copia nace exactamente encima de la original (mismo lugar, giro y altura), ya elegida para recorrerla con las flechas
  function dupSel() { const list = members(); if (!list.length) return ''; const map = new Map(list.map(o => [o.id, uid()])), g = list.length > 1 ? uid() : undefined, ids = [];
    list.forEach(o => { const n = JSON.parse(JSON.stringify(o)); n.id = map.get(o.id); Object.keys(n).forEach(k => { if (k !== 'id' && typeof n[k] === 'string' && map.has(n[k])) n[k] = map.get(n[k]); }); delete n.lk;
      if (list.length > 1 && (o.g || !isMesa(list[0]))) n.g = o.g ? (map.get('g:' + o.g) || (map.set('g:' + o.g, uid()), map.get('g:' + o.g))) : g; n.free = true; if (o.el == null && o.y) n.el = o.y;
      if (o.art) { try { localStorage.setItem(artKey(n.id), localStorage.getItem(artKey(o.id))); } catch { delete n.art; } } st.items.push(n); ids.push(n.id); });
    ids.forEach(id => { const n = st.items.find(o => o.id === id); n.y = restY(n); place(n); }); multi = ids.length > 1 ? ids.slice() : []; sel = ids[0]; outline(); save();
    return `Copia lista encima de la original${ids.length > 1 ? ` (${ids.length} piezas)` : ''}: muévela con las flechas.`; }
  $('sDup').onclick = () => { const m = dupSel(); if (m) $('mMsg').textContent = m; };
  $('sDrop').onclick = dropSel; $('sUndo').onclick = undo; $('tUndo').onclick = undo; $('tRes').onclick = () => { const n = rescue(); $('mMsg').textContent = n ? `Regresé ${n} ${n === 1 ? 'pieza' : 'piezas'} al salón.` : 'Todas las piezas ya estaban dentro del salón.'; }; $('sGrp').onclick = groupSel; $('sUng').onclick = ungroupSel;
  const del = () => { const list = members(); if (!list.length) return; list.forEach(it => { const g = pieces.get(it.id); world.remove(g); pieces.delete(it.id); }); st.items = st.items.filter(o => !list.includes(o)); sel = null; multi = []; outline(); save(); };
  $('sDel').onclick = del; $('sTr').onclick = trussFlip; [['sTz', 'tz'], ['sTx', 'tx']].forEach(([id, k]) => $(id).addEventListener('change', () => setTrussAng(k, parseFloat($(id).value))));
  $('lHang').onclick = () => { $('lMsg').textContent = colgarLuz(cur()?.colg || 'abajo'); }; $('lDir').onclick = () => { $('lMsg').textContent = colgarLuz(); }; $('lFloor').onclick = () => { $('lMsg').textContent = colgarLuz('piso'); }; $('sPose').onclick = personaPose; $('sLk').onclick = () => { const n = lockSel(); if (n) { mvTip.textContent = `🔒 ${n === 1 ? 'Pieza bloqueada' : n + ' piezas bloqueadas'}`; mvTip.style.display = 'block'; clearTimeout(mvTip._t); mvTip._t = setTimeout(() => { mvTip.style.display = 'none'; }, 2200); } $('sLkMsg').textContent = $('mMsg').textContent = n ? `Bloqueé ${n} ${n === 1 ? 'pieza' : 'piezas'}. «Desbloquear todo» las suelta.` : ''; }; $('tUnlk').onclick = () => { const n = unlockAll(); $('mMsg').textContent = n ? `Desbloqueé ${n} ${n === 1 ? 'pieza' : 'piezas'}.` : 'No había piezas bloqueadas.'; };
  $('tStart').onclick = () => { $('tClear').onclick(); st.items = starter(room); delete st.mont; st.items.forEach(it => { it.y = restY(it); place(it); }); drawMesas(); save(); };
  $('tClear').onclick = () => { st.items.forEach(it => { world.remove(pieces.get(it.id)); if (it.art) try { localStorage.removeItem(artKey(it.id)); } catch {} }); pieces.clear(); st.items = []; sel = null; outline(); drawMesas(); save(); };
  const num = (el, min, max) => { const v = parseFloat(String(el.value).replace(',', '.')) / (el.id[1] && /^[ts][WHD]$/.test(el.id) ? U : 1); return isFinite(v) ? Math.max(min, Math.min(max, v)) : null; };
  ['tW', 'tH', 'tD'].forEach(id => $(id).addEventListener('change', () => {
    const v = num($(id), 2, id === 'tH' ? 20 : 80); if (v == null) return; room[{ tW: 'w', tH: 'h', tD: 'd' }[id]] = v; resize(); }));
  $('aF').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; if (it && f) loadArt(it, f); e.target.value = ''; });
  P.addEventListener('click', e => { const b = e.target.closest('[data-bl]'), it = cur(); if (b && it) { it.bleed = +b.dataset.bl; save(); place(it); artInfo(it); } });
  $('aB').addEventListener('change', () => { const it = cur(), v = num($('aB'), 0, 50); if (it && v != null) { it.bleed = v; save(); place(it); artInfo(it); } });
  $('aX').onclick = () => { const it = cur(); if (!it) return; try { localStorage.removeItem(artKey(it.id)); } catch {} delete it.art; artImgs.delete(it.id); save(); place(it); artInfo(it); };
  $('sC').addEventListener('input', () => { const it = cur(); if (!it) return; it.color = $('sC').value; place(it); save(); });
  ['sW', 'sH', 'sD'].forEach(id => $(id).addEventListener('change', () => { const it = cur(); if (!it) return;
    let v = num($(id), .05, 40); if (v == null) return; if (it.type === 'led' && id !== 'sD') { v = Math.max(.5, Math.round(v / .5) * .5); $(id).value = sh(v); } it[{ sW: 'w', sH: 'h', sD: 'd' }[id]] = v; clampIn(it); (it.zonas || []).forEach(q => clampZona(it, q)); place(it); followLeds(it); if (it.tira) tiraOf(it).forEach(o => place(o)), packTira(it.tira); if (it.type === 'modulo') modInfo(it); if (it.type === 'tarima') tarInfo(it); save(); }));
  function resize() { drawRoom(); st.items.forEach(it => { clampIn(it); place(it); }); $('tpEj').textContent = ''; st.touched = true; save(); }

  // ---------- puntero ----------
  const setPtr = e => { if (e.p) return; if (e.xr) { ray.ray.copy(e.xr.ray); return; } const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, C); };
  function down(e) { if (!active) return; setPtr(e);
    const gh = ray.intersectObjects(gHandles, false)[0];
    if (gh) { drag = gzStart(gh); if (!drag) return false; }
    else { const hh = ray.intersectObjects(handles, false)[0];
    if (hh) { drag = { handle: hh.object.userData.handle }; if (drag.handle === 'h') { const n = new THREE.Vector3(); C.getWorldDirection(n); n.y = 0; n.normalize(); drag.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.negate(), hh.point); } }
    else { const ph = ray.intersectObjects([...pieces.values()].filter(g => g.visible), true).find(h => h.object.visible && !lkd(h.object.userData.piece));
      if (ph && (e.shiftKey || multiMode)) { toggleMulti(ph.object.userData.piece); if (!e.xr) e.stopImmediatePropagation(); return true; }
      if (ph) { let id = ph.object.userData.piece; const hitIt = st.items.find(o => o.id === id), tb = hitIt && hitIt.type === 'silla' && tableOf(hitIt); if (tb) id = tb.id;
        if (!members().some(o => o.id === id)) select(id); else sel = id; const it = cur(); if (!it) return false;
        if (isLocked(members())) { $('mMsg').textContent = 'Las mesas están bloqueadas. Para pasarlas todas, usa «Mesas › Mover todo el montaje»; para mover una sola, desbloquéalas.'; O.enabled = false; if (!e.xr) { e.stopImmediatePropagation(); } drag = null; setTimeout(() => { O.enabled = true; }); return true; } if (e.xr) drag = { it, xrDist: ph.distance, dx: it.x - ph.point.x, dz: it.z - ph.point.z }; else { ray.ray.intersectPlane(floorPl, hit); drag = { it, dx: it.x - hit.x, dz: it.z - hit.z }; } }
      else { if (e.xr) { if (sel && !multiMode) select(null); } else miss = { x: e.clientX, y: e.clientY }; return false; } } }
    O.enabled = false; if (!e.xr) { e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId); } return true; }
  function move(e) { if (!active || !drag) return; setPtr(e);
    if (drag.prop) { if (!e.p) return; const pr = drag.prop, now = performance.now(), dt = Math.max(.008, (now - drag.t) / 1000), q = e.q || new THREE.Quaternion();
      pr.m.position.copy(drag.off).applyQuaternion(q).add(e.p); pr.m.quaternion.copy(q).multiply(drag.qoff);
      const vv = pr.m.position.clone().sub(drag.last).divideScalar(dt); pr.v.lerp(vv, .5); drag.last.copy(pr.m.position); drag.t = now; return; }
    if (drag.gz) gzMove();
    else if (drag.it) { if (e.p) hit.copy(e.p); else if (drag.xrDist) ray.ray.at(drag.xrDist, hit); else if (!ray.ray.intersectPlane(floorPl, hit)) return; const it = drag.it, px = it.x, pz = it.z, list = members(), many = list.length > 1; if (drag.x0 == null) { drag.x0 = px; drag.z0 = pz; } it.x = hit.x + drag.dx; it.z = hit.z + drag.dz; if (many) it.free = true; else delete it.free; clampIn(it); followLeds(it, it.x - px, it.z - pz);
      const ddx = it.x - px, ddz = it.z - pz; if (!ddx && !ddz) return; pieces.get(it.id).position.set(it.x, it.y, it.z);
      list.forEach(o => { if (o === it) return; o.x += ddx; o.z += ddz; o.free = true; clampIn(o); place(o); followLeds(o, ddx, ddz); });
      { const f = v => (v < -.0005 ? '−' : '+') + (U === 100 ? Math.round(Math.abs(v) * 100) + ' cm' : Math.abs(v).toFixed(2) + ' m'); drag.txt = `↔ ${f(it.x - drag.x0)}  ↕ ${f(it.z - drag.z0)}`; } outline(); }
    else if (drag.handle === 'h') { if (!ray.ray.intersectPlane(drag.plane, hit)) return; room.h = Math.max(2, Math.min(20, Math.round(hit.y * 2) / 2)); if (room.h !== drag.last) { drag.last = room.h; resize(); } }
    else { if (!ray.ray.intersectPlane(floorPl, hit)) return; const k = drag.handle; const v = k === 'w' ? Math.abs(hit.x) * 2 : Math.abs(hit.z) * 2;
      room[k] = Math.max(2, Math.min(80, Math.round(v * 2) / 2)); if (room[k] !== drag.last) { drag.last = room[k]; resize(); } } }
  // ---------- objetos sueltos: aros de centro de mesa. Se agarran con la mano, caen con gravedad, rebotan, ruedan poco y se acuestan; con sombra ----------
  const props = new Map(), aroGeo = new THREE.TorusGeometry(.09, .02, 14, 40);
  const aroMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f7ff, roughness: .06, metalness: 0, transmission: .75, thickness: .03, ior: 1.5, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.4 });
  const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), FLAT_UP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), pN = new THREE.Vector3(), pQ = new THREE.Quaternion(), pV = new THREE.Vector3();
  const topOf = it => it.y + it.h + (it.mantel ? .014 : 0);
  function supportY(x, z) { let y = 0; st.items.forEach(it => { if (!isMesa(it) && it.type !== 'tarima') return; const dx = x - it.x, dz = z - it.z;
      if (it.type === 'redonda') { if (Math.hypot(dx, dz) < it.w / 2 + (it.mantel ? .03 : 0)) y = Math.max(y, topOf(it)); return; }
      const a = -(it.ang ?? it.rot * Math.PI / 2), lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < it.w / 2 && Math.abs(lz) < it.d / 2) y = Math.max(y, topOf(it)); }); return y; }
  function propsStep(dt) { if (!active || !st) return; dt = Math.min(dt, .033); const saved = st.props || (st.props = {});
    // un aro por mesa redonda con mantel
    st.items.forEach(t => { if (t.type !== 'redonda' || !t.mantel || props.has(t.id)) return; const m = new THREE.Mesh(aroGeo, aroMat); m.castShadow = !!keyL?.visible; m.receiveShadow = true; m.raycast = () => {}; world.add(m);
      const pr = { id: t.id, m, v: new THREE.Vector3(), w: new THREE.Vector3(), free: false, rest: true, held: false }; const sv = saved[t.id];
      if (sv) { m.position.set(sv.p[0], sv.p[1], sv.p[2]); m.quaternion.set(...sv.q); pr.free = true; } props.set(t.id, pr); });
    props.forEach((pr, id) => { const t = st.items.find(o => o.id === id); if (!t || !t.mantel) { world.remove(pr.m); props.delete(id); delete saved[id]; return; }
      pr.m.visible = !!pieces.get(id)?.visible; if (pr.held) return;
      if (!pr.free) { pr.m.position.set(t.x, topOf(t) + .02, t.z); pr.m.quaternion.copy(FLAT); return; } if (pr.rest) return;
      const m = pr.m; pr.v.y -= 9.8 * dt; m.position.addScaledVector(pr.v, dt);
      if (pr.w.lengthSq() > 1e-6) { pQ.setFromAxisAngle(pV.copy(pr.w).normalize(), pr.w.length() * dt); m.quaternion.premultiply(pQ); }
      const hw = room.w / 2 - .12, hd = room.d / 2 - .12; if (Math.abs(m.position.x) > hw) { m.position.x = Math.sign(m.position.x) * hw; pr.v.x *= -.4; } if (Math.abs(m.position.z) > hd) { m.position.z = Math.sign(m.position.z) * hd; pr.v.z *= -.4; }
      st.items.forEach(v => { if (!isVac(v)) return; const b = caja(v), p = m.position, r = .1; if (p.y < b[4] || p.y > b[5] || p.x < b[0] - r || p.x > b[1] + r || p.z < b[2] - r || p.z > b[3] + r) return;
        const o = [[b[0] - r - p.x, 'x'], [b[1] + r - p.x, 'x'], [b[2] - r - p.z, 'z'], [b[3] + r - p.z, 'z']].sort((a, c) => Math.abs(a[0]) - Math.abs(c[0]))[0]; p[o[1]] += o[0]; pr.v[o[1]] *= -.4; }); // el espacio vacío también frena los objetos sueltos
      pN.set(0, 0, 1).applyQuaternion(m.quaternion); const ext = .02 + .09 * Math.sqrt(Math.max(0, 1 - pN.y * pN.y)), sup = supportY(m.position.x, m.position.z);
      if (m.position.y - ext <= sup) { m.position.y = sup + ext;
        if (pr.v.y < -.7) { pr.v.y *= -.32; pr.v.x *= .7; pr.v.z *= .7; pr.w.multiplyScalar(.55); }
        else { pr.v.y = 0; pr.v.x *= Math.pow(.02, dt); pr.v.z *= Math.pow(.02, dt); pr.w.multiplyScalar(Math.pow(.01, dt));
          // se acuesta: gira hacia quedar plano (de cualquier lado)
          const flat = pN.y < 0 ? FLAT : FLAT_UP; const yaw = Math.atan2(pN.x, pN.z); const tgt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(flat);
          m.quaternion.slerp(tgt, Math.min(1, dt * 6));
          if (pr.v.lengthSq() < .0004 && Math.abs(pN.y) > .995) { pr.rest = true; pr.v.set(0, 0, 0); pr.w.set(0, 0, 0); m.position.y = sup + .02; saved[id] = { p: m.position.toArray().map(v => +v.toFixed(3)), q: m.quaternion.toArray().map(v => +v.toFixed(4)) }; save(); } } } }); }
  // agarrar con la mano (pellizco junto a la pieza): la pieza sigue a la mano como si fuera física
  const gBox = new THREE.Box3(), gTb = new THREE.Box3();
  function grabAt(p, q) { if (!active || drag) return false;
    let pb = null, pd = .16; props.forEach(pr => { const dd = pr.m.position.distanceTo(p); if (dd < pd) { pd = dd; pb = pr; } });
    if (pb) { pb.held = true; pb.free = true; pb.rest = false; pb.v.set(0, 0, 0); pb.w.set(0, 0, 0); const qi = (q || new THREE.Quaternion()).clone().invert();
      drag = { prop: pb, off: pb.m.position.clone().sub(p).applyQuaternion(qi), qoff: qi.multiply(pb.m.quaternion), last: pb.m.position.clone(), t: performance.now() }; return true; }
    let best = null, bd = .18;
    pieces.forEach((g, id) => { if (!g.visible || lkd(id)) return; gBox.makeEmpty(); g.traverse(m => { if (!m.isMesh || !m.geometry || m.raycast !== THREE.Mesh.prototype.raycast) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); gTb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); gBox.union(gTb); });
      if (gBox.isEmpty()) return; const dd = gBox.distanceToPoint(p); if (dd < bd) { bd = dd; best = id; } });
    if (best == null) return false; const id = best; const hitIt = st.items.find(o => o.id === id); if (!hitIt) return false;
    // con la mano, la silla se agarra sola (aunque las mesas estén bloqueadas), como si fuera física
    if (hitIt.type === 'silla' && !hitIt.g) { select(id); drag = { it: hitIt, dx: hitIt.x - p.x, dz: hitIt.z - p.z, hand: true }; O.enabled = false; return true; }
    if (!members().some(o => o.id === id)) select(id); else sel = id; const it = cur(); if (!it) return false;
    if (isLocked(members())) { $('mMsg').textContent = 'Las mesas están bloqueadas. Para pasarlas todas, usa «Mesas › Mover todo el montaje»; para mover una sola, desbloquéalas.'; return 'locked'; }
    drag = { it, dx: it.x - p.x, dz: it.z - p.z, hand: true }; O.enabled = false; return true; }
  let miss = null;
  function up(e) { mvTip.style.display = 'none'; if (miss && e && !e.xr && Math.hypot(e.clientX - miss.x, e.clientY - miss.y) < 6 && sel && !multiMode && !e.shiftKey) select(null); miss = null; if (!drag) return; if (drag.prop) { const pr = drag.prop; pr.held = false; pr.v.clampLength(0, 6); pr.w.set((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4).multiplyScalar(Math.min(1, pr.v.length())); drag = null; O.enabled = true; return; } const wasG = drag.gz; drag = null; O.enabled = true; save(); if (wasG) setTimeout(() => { if (active && !drag) outline(); }, 1800); }
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move); addEventListener('pointerup', up);
  // ---------- caminar con las flechas en la compu ----------
  const held = new Set(); let walkT = 0, walking = false;
  const walkStep = t => { if (!active || !held.size) { walkT = 0; walking = false; return; } const dt = walkT ? Math.min(.05, (t - walkT) / 1000) : .016; walkT = t;
    const f = new THREE.Vector3().subVectors(O.target, C.position); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize(); const r = new THREE.Vector3(-f.z, 0, f.x);
    const v = (held.has('Shift') ? 4 : 1.6) * dt, m = new THREE.Vector3();
    if (held.has('ArrowUp')) m.add(f); if (held.has('ArrowDown')) m.sub(f); if (held.has('ArrowRight')) m.add(r); if (held.has('ArrowLeft')) m.sub(r);
    if (m.lengthSq()) { m.normalize().multiplyScalar(v); const lx = room.w / 2 - .3, lz = room.d / 2 - .3, nx = Math.max(-lx, Math.min(lx, C.position.x + m.x)), nz = Math.max(-lz, Math.min(lz, C.position.z + m.z));
      m.set(nx - C.position.x, 0, nz - C.position.z); C.position.add(m); O.target.add(m); O.update?.(); }
    requestAnimationFrame(walkStep); };
  const ojos = () => { const f = new THREE.Vector3().subVectors(O.target, C.position); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
    const lx = room.w / 2 - .3, lz = room.d / 2 - .3, px = Math.max(-lx, Math.min(lx, C.position.x)), pz = Math.max(-lz, Math.min(lz, C.position.z));
    C.position.set(px, 1.65, pz); O.target.set(px + f.x * 2.2, 1.55, pz + f.z * 2.2); O.update?.(); };
  addEventListener('keyup', e => held.delete(e.key));
  addEventListener('blur', () => held.clear());
  addEventListener('keydown', e => { if (!active || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (/^Arrow/.test(e.key) || e.key === 'Shift') { if (/^Arrow/.test(e.key)) e.preventDefault(); held.add(e.key); if (!walking) { walking = true; walkT = 0; requestAnimationFrame(walkStep); } return; }
    if (e.key === 'o' || e.key === 'O') { ojos(); return; } });
  addEventListener('keydown', e => { if (!active || /INPUT/.test(document.activeElement?.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') del(); else if (e.key === 'r' || e.key === 'R') $('sRot').onclick(); else if (e.key === 'd' || e.key === 'D') dropSel(); else if (e.key === 'g' || e.key === 'G') groupSel(); });

  // ---------- entrar y salir ----------
  return {
    setUnit, get unit() { return U; },
    setDim(target, k, v) { if (target === 'room') { room[k] = Math.max(2, Math.min(k === 'h' ? 20 : 80, v)); resize(); return; } const it = cur(); if (!it) return;
      if (it.type === 'led' && k !== 'd') v = Math.max(.5, Math.round(v / .5) * .5); it[k] = Math.max(.01, Math.min(40, v)); clampIn(it); (it.zonas || []).forEach(q => clampZona(it, q)); place(it); followLeds(it); if (it.tira) packTira(it.tira); outline(); save(); },
    get escenario() { const it = st && cur(); if (!it || it.type !== 'modulo') return null; const z = it.zonas || []; return { guia: !it.offGuia, est: !!it.verEst, proy: !it.noProy, nProy: it.nProy === 2 ? 2 : 1, vert: !!it.vert, abajo: !!it.desdeAbajo, vents: !it.noProy ? ventanas(it).map(v => v.y0) : [], tira: it.tira ? tiraOf(it).length : 0, imp: !it.offImp, pro: !it.offPro, luz: !!it.luz && !it.offLuz, zonas: z.length, z: zSel, zona: z[zSel] || null, video: it.vname || '' }; },
    _pick(ids) { multi = ids.slice(); sel = ids[0]; outline(); }, _reloj(v) { relojFijo = v; }, get _items() { return st ? st.items : []; },
    get forros() { return { cub: Object.entries(CUBIERTAS).map(([k, [n, c]]) => ({ k, n, c })), fal: Object.entries(FALDAS).map(([k, [n, c]]) => ({ k, n, c })) }; },
    get color() { const it = st && cur(); return it ? (CATALOG[it.type].luzK ? lv(it, 'col') : it.color) || null : null; }, setColor(c) { if (members().some(o => CATALOG[o.type].luzK)) { setLuz({ col: c, modo: 'fijo' }); return; } const list = members().filter(o => o.type !== 'silla' && !CATALOG[o.type].luzK); if (!list.length) return; list.forEach(o => { o.color = c; place(o); }); outline(); save(); },
    setLuz, setAmb, setCalidad: q => { setCalidad(q); save(); }, get calidad() { return st?.cal || 'alta'; }, get amb() { return st?.amb || 'trabajo'; }, get sala() { return st ? zonasSala().map(z => ({ ...z })) : []; }, get zsel() { return [...zsel]; }, set zsel(v) { zsel = new Set(v.length ? v : [0]); salaUI(); }, setSala, LPAL,
    setEsc, get escTxt() { const it = st && cur(); return it ? escTxt(it) : ''; },
    alinear, cambiarBase, unirTira, separar, modToggle, addZona: () => { const it = cur(); if (it) addZona(it); }, nextZona: () => { const it = cur(); const n = it?.zonas?.length || 0; if (n) { zSel = (zSel + 1) % n; modInfo(it); } }, quitarZona: () => $('eZX').onclick(), setZona,
    luzColor: c => { const it = cur(); if (!it) return; tiraOf(it).forEach(o => { o.luz = c; delete o.offLuz; place(o); }); modInfo(it); save(); },
    get locked() { return locked(); }, setLock, get mesas() { return st ? { ...montCfg(), lugares: st.items.filter(o => o.type === 'silla').length } : null; }, setMesas, get capas() { return Object.entries(CAPAS).map(([k, [n]]) => ({ k, n, on: !hidden(k) })); }, setCapa,
    rescue, get biblio() { return biblio(); }, useMedia, pickFiles: () => $('bF').click(), get artBleed() { const it = st && cur(); return it ? it.bleed : null; }, setBleed(v) { const it = cur(); if (it) { it.bleed = v; save(); place(it); artInfo(it); } },
    vidPlay, vidSound, pwr, pwrAll, fitVid, setVent, setNProy, setVert, setDesde, moverMesas, escenografia, get apagada() { const it = st && cur(); return it && esPant(it) ? !!it.apag : null; }, get pantallas() { return st.items.filter(esPant).length; }, pickVideo: () => $('vF').click(), get video() { const v = curVid(); return v ? { paused: v.paused, muted: v.muted } : null; },
    undo, get canUndo() { return hist.length > 0; }, drop: dropSel, group: groupSel, ungroup: ungroupSel, get multiCount() { return multi.length; }, get grouped() { const it = st && cur(); return !!it?.g && multi.length < 2; },
    get multiMode() { return multiMode; }, set multiMode(v) { multiMode = !!v; },
    xrPush(d) { if (drag && drag.xrDist) drag.xrDist = Math.max(.6, Math.min(25, drag.xrDist + d)); },
    xrCarry() { const it = st && cur(); if (!it || isLocked(members())) return false; delete it.free; drag = { it, dx: 0, dz: 0, xrDist: 3 }; O.enabled = false; return true; },
    xrSeat: rc => { const ph = rc.intersectObjects([...pieces.values()].filter(g => g.visible), true).find(h => h.object.visible && !isVac(st.items.find(o => o.id === h.object.userData.piece))); if (!ph) return null; const it = st.items.find(o => o.id === ph.object.userData.piece); return it && it.type === 'silla' ? { x: it.x, z: it.z, ang: it.ang ?? 0, dist: ph.distance } : null; },
    xrFloor: rc => { const ph = rc.intersectObjects([...pieces.values()].filter(g => g.visible), true).find(h => h.object.visible && !isVac(st.items.find(o => o.id === h.object.userData.piece))); return ph ? ph.distance : Infinity; },
    xrHit: rc => { if (rc.intersectObjects(gHandles, false)[0]) return true; const ph = rc.intersectObjects([...pieces.values()].filter(g => g.visible), true).find(h => h.object.visible && !lkd(h.object.userData.piece)); if (!ph) return false; const it = st.items.find(o => o.id === ph.object.userData.piece); return !!it && it.type !== 'silla' && it.type !== 'redonda' && it.type !== 'mesa'; },
    xrDown: rc => down({ xr: rc }), xrMove: rc => move({ xr: rc }), xrUp: up, xrGrabAt: (p, q) => grabAt(p, q), trussFlip, personaPose, lockSel, dupSel, setTrussAng, colgarLuz, unlockAll, get lockedCount() { return st ? st.items.filter(o => o.lk).length : 0; }, xrHandMove: (p, q) => move({ xr: true, p, q }), propsStep, resetProps() { if (!st) return; st.props = {}; props.forEach(pr => { pr.free = false; pr.rest = true; pr.held = false; }); save(); }, get room() { return room; }, get selected() { return st ? cur() : null; },
    enter(k, def) { key = 'mpp-taller-' + k; active = true; pieces.clear(); sel = null; multi = []; selBox = selTag = null;
      st = load(key); if (!st) { const r = { ...(def || DEFAULT_ROOM) }; st = { room: r, items: def ? [] : starter(r) }; } room = st.room; hist = []; snap = JSON.stringify(st);
      $('tpEj').textContent = st.touched ? '' : '· '+(room.name||'')+''; setUnit(U); drawRoom(); lucesReales = 0; vivas.clear(); st.items.forEach(place); setAmb(st.amb || 'trabajo', true); setCalidad(st.cal || 'alta'); outline(); drawMesas(); drawCapas(); drawBiblio(); P.hidden = false; const h3 = document.getElementById('hint3'); if (h3) { h3.dataset.t = h3.dataset.t || h3.textContent; h3.textContent = 'Arrastra el fondo para girar, la rueda o dos dedos para acercar, las flechas para caminar (Mayús para ir rápido, O para ver a la altura de los ojos). Arrastra una pieza para moverla.'; }
      O.maxDistance = 70; O.minDistance = 2; O.maxPolarAngle = 1.5; O.minPolarAngle = .2;
      const far = Math.max(room.w, room.d); return { cam: [room.w * .15, far * .55 + 3, room.d / 2 + far * .55], tgt: [0, .8, 0] }; },
    leave() { props.forEach(pr => world.remove(pr.m)); props.clear(); if (keyL) keyL.visible = false; { let r = world; while (r.parent) r = r.parent; if (prevEnv !== undefined) r.environment = prevEnv; } if (Rr) Rr.shadowMap.enabled = false; const keep = st?.amb; setAmb('trabajo', true); if (st) st.amb = keep; gizmo && world.remove(gizmo); gizmo = null; gHandles = []; const h3 = document.getElementById('hint3'); if (h3 && h3.dataset.t) h3.textContent = h3.dataset.t; active = false; drag = null; P.hidden = true; roomGroup = null; O.enabled = true; },
  };
}
