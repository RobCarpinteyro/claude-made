// Taller de construcción: el salón de un proyecto a escala real (1 unidad = 1 metro).
// Rápido como bloques (tomas, pones, se acomoda a la cuadrícula) y exacto como CAD (medidas en metros, cotas).
// Lo armado se guarda solo en este dispositivo (localStorage).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SNAP = .25, RS = v => Math.round(v / SNAP) * SNAP, m1 = v => (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
const CATALOG = {
  pantalla: { n: 'Pantalla retroproyección', w: 6, h: 3.4, d: .05, lift: 1 },
  tarima: { n: 'Tarima', w: 6, h: .6, d: 3 },
  mesa: { n: 'Mesa', w: 1.8, h: .75, d: .6 },
  redonda: { n: 'Mesa redonda', w: 1.8, h: .75, d: 1.8 },
  silla: { n: 'Silla', w: .5, h: .9, d: .5 },
  muro: { n: 'Muro', w: 3, h: 3, d: .2 },
  mampara: { n: 'Mampara', w: 3, h: 2.4, d: .1 },
  led: { n: 'Pantalla LED', w: 3, h: 2, d: .1, mod: .5 },
  modulo: { n: 'Módulo de tela', w: 2.4, h: 3, d: .5 },
  luz: { n: 'Wash cenital', w: .4, h: .4, d: .4, ceiling: true, luzK: 1 },
  barra: { n: 'Barra LED (baña pared)', w: 1, h: .08, d: .1, luzK: 1 },
  direccional: { n: 'Luz direccional', w: .3, h: .45, d: .3, ceiling: true, luzK: 1 },
  seguidor: { n: 'Seguidor', w: .35, h: .6, d: .35, ceiling: true, luzK: 1 },
  cabeza: { n: 'Cabeza móvil', w: .4, h: .5, d: .4, ceiling: true, luzK: 1 },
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
    <p class="tip">Escribe la medida en metros o jala las esferas de las paredes.</p>
    <h5>Biblioteca <small id="bCnt"></small></h5>
    <label class="file">Cargar impresiones y videos<input id="bF" type="file" accept="image/jpeg,image/png,image/webp,video/*" multiple></label>
    <p class="tip">Lo que cargues aquí lo puedes poner en mamparas y pantallas LED desde dentro del Quest.</p><div class="cat" id="bList"></div>
    <h5>Agregar</h5><div class="cat">${Object.entries(CATALOG).filter(([k, c]) => k !== 'mesa' && !c.luzK).map(([k, c]) => `<button data-add="${k}">${c.n.replace(' retroproyección', '')}</button>`).join('')}</div>
    <h5>Luces</h5><div class="cat">${Object.entries(CATALOG).filter(([, c]) => c.luzK).map(([k, c]) => `<button data-add="${k}">${c.n}</button>`).join('')}</div>
    <div class="cat"><span class="tip" style="margin:0 6px 0 0">Ambiente</span><button data-amb="trabajo">Trabajo</button><button data-amb="evento">Evento</button><button data-amb="show">Show</button></div>
    <div class="cat"><span class="tip" style="margin:0 6px 0 0">Calidad</span><button data-cal="alta">Alta: brillo y sombras</button><button data-cal="ligera">Ligera</button></div>
    <h5>Mesas <small id="mTot"></small></h5>
    <div class="dims"><label>Mesas<input id="mN" type="number" min="1" max="80" step="1" inputmode="numeric"></label><label>Sillas c/u<input id="mS" type="number" min="1" max="14" step="1" inputmode="numeric"></label>
      <label style="display:none">Tipo<select id="mT"><option value="redonda">Redonda</option></select></label></div>
    <div class="cat"><label class="chk"><input id="mM" type="checkbox">Media luna</label><label class="chk"><input id="mC" type="checkbox">Mantel</label><label class="chk"><input id="mL" type="checkbox">Bloqueadas</label><input id="mCol" type="color" title="Color del mantel"></div>
    <label class="tip" style="margin:6px 0 2px">Sillas</label><div class="cat"><select id="mSi"><option value="tapizada">Tapizada (banquete)</option><option value="tiffany">Tiffany dorada</option><option value="ghost">Acrílico transparente</option><option value="crossback">Madera cross-back</option><option value="plegable">Plegable blanca</option></select>
      <label class="chk"><input id="mF" type="checkbox">Funda</label><input id="mFc" type="color" title="Color de la funda"><label class="chk"><input id="mFm" type="checkbox">Igual al mantel</label></div>
    <div class="tip" id="mFt"></div>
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
      <div id="tVid" hidden><h5>Video de la pantalla LED</h5>
        <label class="file">Elegir video (MP4 o MOV)<input id="vF" type="file" accept="video/*"></label>
        <div class="cat"><button id="vP">Pausa</button><button id="vS">Sonido</button><button id="vX" class="ghost" hidden>Quitar video</button></div><p class="tip" id="vMsg"></p></div>
      <div id="tLuz" hidden><h5>Luz</h5><div class="cat"><button data-lm="fijo">Color fijo</button><button data-lm="cambio">Cambia de color</button><input id="lCol" type="color" title="Color"></div>
        <div class="cat" id="lPal"></div>
        <div class="dims"><label>Inclinación °<input id="lTilt" type="number" step="5" min="0" max="80"></label><label>Apertura °<input id="lAng" type="number" step="5" min="5" max="70"></label><label>Intensidad %<input id="lInt" type="number" step="10" min="10" max="200"></label></div>
        <p class="tip" id="lMsg">Gira la luz con el aro para apuntarla. La inclinación la baja hacia el frente.</p></div>
      <div id="tTar" hidden><h5>Escaleras del templete</h5><div class="cat"><button data-esc="ambos">Ambos lados</button><button data-esc="izq">Izquierda</button><button data-esc="der">Derecha</button><button data-esc="no" class="ghost">Sin escaleras</button></div>
        <div class="cat"><button data-ep="atras">Atrás</button><button data-ep="centro">Al centro</button><button data-ep="frente">Al frente</button></div><p class="tip" id="tarMsg"></p>
        <h5>Forro del templete</h5><label class="col">Cubierta<select id="tCub">${Object.entries(CUBIERTAS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="col" id="tAlfL">Color de alfombra<input id="tAlf" type="color"></label><label class="col">Faldón<select id="tFal">${Object.entries(FALDAS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="file" id="tFalArt" hidden>Elegir arte del faldón (JPG)<input id="tFalF" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
      <div class="cat" id="sFormB" hidden><button id="sForm">Forma: plano</button><span class="tip" style="margin:0">Tela hasta 3.20 m de alto; volúmenes de piso a techo.</span></div>
      <div id="tMod" hidden><h5>Escenario Polar</h5>
        <div class="cat"><button id="eTira">Unir en tira</button><button id="eSep" class="ghost">Separar de la tira</button></div>
        <div class="cat"><button id="eImp">Impresión</button><button id="ePro">Proyección</button><button id="eLuz">Luz trasera</button><input id="eLC" type="color" title="Color de la luz trasera"></div>
        <h5 style="margin-top:6px">Zonas de proyección</h5><div class="cat" id="eZL"></div>
        <div class="dims" id="eZD"><label>Desde la izq.<input id="zX" type="number" step="0.05" inputmode="decimal"></label><label>Desde el piso<input id="zY" type="number" step="0.05" inputmode="decimal"></label>
          <label>Ancho<input id="zW" type="number" step="0.05" inputmode="decimal"></label><label>Alto<input id="zH" type="number" step="0.05" inputmode="decimal"></label></div>
        <div class="cat"><button id="eZA">＋ Zona</button><button id="eZX" class="ghost">Quitar zona</button></div>
        <label class="file">Video para las zonas (MP4 o MOV)<input id="eV" type="file" accept="video/*"></label>
        <p class="tip" id="eMsg"></p></div>
      <div class="cat"><button id="sRot">Girar 90°</button><button id="sDup">Duplicar</button><button id="sDel">Borrar</button></div>
      <div class="cat"><button data-al="sala">Centrar en la pared</button><button data-al="pegar">Pegar a la pared</button><button data-al="x">Alinear centros ↔</button><button data-al="z">Alinear centros ↕</button><button data-al="rep">Repartir parejo</button></div>
      <div class="cat"><button id="sDrop">Dejar caer</button><button id="sUndo">Deshacer</button><button id="sGrp" hidden>Agrupar</button><button id="sUng" hidden>Desagrupar</button></div></div>
    <p class="tip">Arrastra una pieza para moverla; se acomoda cada 25 cm y se sube sola a una tarima. Flechas: roja de lado, azul al fondo, verde para subir o bajar; el aro amarillo la gira. Shift + clic suma piezas para agruparlas. Se guarda en este equipo.</p>
    <div class="cat"><button id="tUndo" class="ghost">Deshacer</button><button id="tRes" class="ghost">Rescatar piezas</button><button id="tStart" class="ghost">Montaje de arranque</button><button id="tClear" class="ghost">Vaciar salón</button></div>`;
  P.hidden = true; V3.appendChild(P);
  const css = document.createElement('style'); css.textContent = `
    #v3 .tp{position:absolute;right:16px;top:72px;width:270px;max-height:calc(100% - 150px);overflow:auto;background:rgba(6,18,31,.9);border:1px solid rgba(160,230,255,.45);border-radius:14px;padding:14px 16px}
    #v3 .tp h5{margin:6px 0 8px;font:800 16px Archivo}#v3 .tp h5 small{font:400 12px Archivo;color:#b9d6ea}
    #v3 .tp .dims{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    #v3 .tp label{display:flex;flex-direction:column;font-size:12px;color:#b9d6ea;gap:3px}
    #v3 .tp input{width:100%;min-height:40px;border-radius:8px;border:1px solid rgba(160,230,255,.5);background:#04101c;color:#fff;font:700 16px Archivo;padding:0 8px}
    #v3 .tp .cat{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}#v3 .tp .cat button{min-height:40px;padding:0 12px;font-size:13px}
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
  const save = () => { const j = JSON.stringify(st); if (snap && j !== snap) { hist.push(snap); if (hist.length > 60) hist.shift(); } snap = j; try { localStorage.setItem(key, j); } catch {} };
  function undo() { if (!hist.length || !active) return false; const prev = hist.pop(); drag = null;
    pieces.forEach(g => world.remove(g)); pieces.clear(); lucesReales = 0; st = JSON.parse(prev); room = st.room; snap = prev; sel = null; multi = [];
    drawRoom(); st.items.forEach(place); outline(); setUnit(U); drawMesas(); drawCapas(); try { localStorage.setItem(key, prev); } catch {} return true; }
  const load = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.room && Array.isArray(v.items)) return v; } catch {} return null; };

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
    if (prevEnv === undefined) prevEnv = scene.environment; scene.environment = alta && envTex ? envTex : prevEnv; if ('environmentIntensity' in scene) scene.environmentIntensity = alta ? .55 : 1;
    if (Rr) { Rr.shadowMap.enabled = alta; Rr.shadowMap.type = THREE.PCFSoftShadowMap; }
    if (!keyL) { keyL = new THREE.DirectionalLight(0xfff4e6, 1.5); keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); keyL.shadow.bias = -.0004; keyL.shadow.normalBias = .02; world.add(keyL, keyL.target); }
    const r = Math.max(room.w, room.d) * .65; keyL.position.set(-room.w * .45, room.h + 3, room.d * .55); Object.assign(keyL.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: room.h + 30 }); keyL.shadow.camera.updateProjectionMatrix(); keyL.visible = alta;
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
    const hm = new THREE.MeshBasicMaterial({ color: 0xffd36b });
    [['w', w / 2 + .15, 1.2, 0], ['d', 0, 1.2, -d / 2 - .15], ['h', 0, h + .15, -d / 2]].forEach(([k, x, y, z]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(.28, 24, 16), hm); s.position.set(x, y, z); s.userData.handle = k; g.add(s); handles.push(s); });
    $('tW').value = sh(w); $('tH').value = sh(h); $('tD').value = sh(d);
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
  function vidFor(it) { const v = vids.get(it.vid); if (v) return v.tex ? v : null; const k = it.vid; vids.set(k, { loading: true });
    idb.get(k).then(blob => { if (!blob) { vids.delete(k); return; } const video = document.createElement('video'); video.src = URL.createObjectURL(blob); video.loop = true; video.muted = true; video.playsInline = true;
      const tex = new THREE.VideoTexture(video); vids.set(k, { video, tex });
      video.addEventListener('loadedmetadata', () => { st.items.filter(o => o.vid === k).forEach(place); const c = cur(); if (c) vidInfo(c); }, { once: true }); video.play().catch(() => {}); });
    return null; }
  const curVid = () => { const it = cur(); return it && it.vid ? vids.get(it.vid)?.video : null; };
  function vidInfo(it) { const box = $('tVid'); box.hidden = it.type !== 'led'; if (box.hidden) return; const v = it.vid ? vids.get(it.vid)?.video : null;
    $('vX').hidden = !it.vid; $('vP').hidden = $('vS').hidden = !v;
    if (v) { $('vP').textContent = v.paused ? 'Reproducir' : 'Pausa'; $('vS').textContent = v.muted ? 'Activar sonido' : 'Silenciar'; }
    $('vMsg').textContent = !it.vid ? 'Sin video: se ve la retícula de módulos de 50 cm.' : !v || !v.videoWidth ? 'Cargando el video…' : `${it.vname || 'Video'} · ${Math.round(v.duration || 0)} s. Si su proporción no es la de la pantalla, se recorta al centro.`; }
  function setVideo(it, f) { const k = uid(); $('vMsg').textContent = 'Guardando el video en este equipo…'; idb.put(k, f).then(() => { it.vid = k; it.vname = f.name; save(); place(it); vidInfo(it); }); }
  $('vF').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; if (it && f) setVideo(it, f); e.target.value = ''; });
  const vidPlay = () => { const v = curVid(); if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); const it = cur(); if (it) vidInfo(it); };
  const vidSound = () => { const v = curVid(); if (!v) return; v.muted = !v.muted; if (!v.muted) v.play().catch(() => {}); const it = cur(); if (it) vidInfo(it); };
  $('vP').onclick = vidPlay; $('vS').onclick = vidSound; $('vX').onclick = () => { const it = cur(); if (!it) return; delete it.vid; delete it.vname; save(); place(it); vidInfo(it); };
  // ---------- biblioteca: impresiones y videos cargados antes, para usarlos dentro del Quest ----------
  const BKEY = 'mpp-taller-biblio';
  const biblio = () => { try { return JSON.parse(localStorage.getItem(BKEY) || '[]'); } catch { return []; } };
  const setBiblio = l => { try { localStorage.setItem(BKEY, JSON.stringify(l)); } catch {} drawBiblio(); };
  function thumbOf(f, kind) { return new Promise(res => { const url = URL.createObjectURL(f), c = document.createElement('canvas'), done = el => { const w = el.videoWidth || el.width, h = el.videoHeight || el.height, k = 220 / Math.max(w, h);
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); try { c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .7)); } catch { res(''); } URL.revokeObjectURL(url); };
    if (kind === 'img') { const im = new Image(); im.onload = () => done(im); im.onerror = () => res(''); im.src = url; }
    else { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); }; v.onseeked = () => done(v); v.onerror = () => res(''); v.src = url; } }); }
  async function addBiblio(files) { const l = biblio(); for (const f of files) { const kind = f.type.startsWith('video') ? 'vid' : 'img', k = uid(); await idb.put(k, f); l.unshift({ k, name: f.name, kind, thumb: await thumbOf(f, kind) }); } setBiblio(l.slice(0, 40)); }
  function drawBiblio() { const l = biblio(); $('bCnt').textContent = l.length ? `· ${l.length}` : ''; $('bList').innerHTML = l.slice(0, 12).map(b => `<button data-bk="${b.k}" title="${b.name.replace(/"/g, '')}" style="padding:0 8px">${b.kind === 'vid' ? '▶ ' : ''}${b.name.replace(/[<>&"]/g, '').slice(0, 18)}</button>`).join(''); }
  function useMedia(k) { const it = cur(), b = biblio().find(x => x.k === k); if (!it || !b) return 'Elige primero una mampara o una pantalla LED.';
    if (b.kind === 'vid') { if (it.type === 'modulo') { tiraOf(it).forEach(o => { o.pvid = k; o.vname = b.name; if (!o.zonas?.length) addZona(o); place(o); }); modInfo(it); save(); return ''; } if (it.type !== 'led') return 'Los videos van en una pantalla LED o en las zonas de un módulo.'; it.vid = k; it.vname = b.name; save(); place(it); vidInfo(it); return ''; }
    if (it.type !== 'mampara' && it.type !== 'modulo') return 'Las impresiones van en una mampara o un módulo de tela.'; idb.get(k).then(f => f && loadArt(it, f)); return ''; }
  $('bF').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addBiblio(fs); });
  P.addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (!b) return; const m = useMedia(b.dataset.bk); if (m) $('mMsg').textContent = m; });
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
    $('eImp').classList.toggle('on', !it.offImp); $('ePro').classList.toggle('on', !it.offPro); $('eLuz').classList.toggle('on', !!it.luz && !it.offLuz); $('eLC').value = it.luz || '#7fd8ff';
    $('eZL').innerHTML = z.length ? z.map((_, i) => `<button data-zn="${i}" class="${i === zSel ? 'on' : ''}">Zona ${i + 1}</button>`).join('') : '<span class="tip" style="margin:0">Sin zonas: todo el módulo es impresión fija.</span>';
    $('eZD').hidden = $('eZX').hidden = !z.length; if (z.length) { const q = z[zSel]; $('zX').value = sh(q.x); $('zY').value = sh(q.y); $('zW').value = sh(q.w); $('zH').value = sh(q.h); }
    $('eMsg').textContent = (it.h > 3.2 ? 'Ojo: la tela llega hasta 3.20 m de alto. ' : '') + (it.pvid ? `Video en las zonas: ${it.vname || 'video'}. ` : 'Las zonas muestran «PROYECCIÓN» hasta que les pongas un video. ') +
      (it.tira ? 'La impresión cruza toda la tira sin cortes; carga el arte una vez.' : 'Une varios módulos en tira para que una sola impresión los cruce.'); }
  const clampZona = (it, q) => { q.w = Math.max(.1, Math.min(it.w, q.w)); q.h = Math.max(.1, Math.min(it.h, q.h)); q.x = Math.max(0, Math.min(it.w - q.w, q.x)); q.y = Math.max(0, Math.min(it.h - q.h, q.y)); };
  function addZona(it) { it.zonas = it.zonas || []; const q = { w: Math.min(1.4, it.w * .8), h: Math.min(.9, it.h * .5) }; q.x = (it.w - q.w) / 2; q.y = Math.min(1.2, it.h - q.h); it.zonas.push(q); zSel = it.zonas.length - 1; delete it.offPro; place(it); modInfo(it); save(); }
  function setZona(k, v) { const it = cur(); const q = it?.zonas?.[zSel]; if (!q || !isFinite(v)) return; q[k] = v; clampZona(it, q); place(it); modInfo(it); save(); }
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
    if (k !== 'alfombra') { const bri = k.endsWith('B'); return new THREE.MeshPhysicalMaterial({ color: CUBIERTAS[k][1], roughness: bri ? .04 : .55, clearcoat: bri ? 1 : 0, clearcoatRoughness: .03, reflectivity: bri ? .9 : .3 }); }
    const t = procTex('alfombra', it.alf || '#1d2a44').clone(); t.needsUpdate = true; t.repeat.set(w, d); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
  function faldaMat(it, w, h) { const k = it.falda || 'telaN';
    if (k === 'mdf') return new THREE.MeshStandardMaterial({ color: it.color || '#20232b', roughness: .7 }); if (k === 'espejo') return new THREE.MeshStandardMaterial({ color: FALDAS.espejo[1], roughness: .05, metalness: .9 });
    if (k === 'vinil') { const im = it.art ? getArt(it) : null; if (im) { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: .6 }); } return new THREE.MeshStandardMaterial({ color: FALDAS.vinil[1], roughness: .6 }); }
    const t = procTex('tela', FALDAS[k][1]).clone(); t.needsUpdate = true; t.repeat.set(w / .8, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
  // ---------- luces: wash, barras LED que bañan la pared, direccionales, seguidor y cabezas móviles; color fijo o que cambia ----------
  const LDEF = { luz: { ang: 40, tilt: 0, col: '#fff2c8' }, barra: { ang: 0, tilt: 0, col: '#4f7bff' }, direccional: { ang: 22, tilt: 35, col: '#ffffff' }, seguidor: { ang: 9, tilt: 45, col: '#ffffff' }, cabeza: { ang: 6, tilt: 30, col: '#5ee7ff' } };
  const LPAL = ['#ffffff', '#fff2c8', '#ffb347', '#ff3b3b', '#ff4fd8', '#9b5cff', '#4f7bff', '#2bd4ff', '#2bff88', '#ffe14f'];
  const lv = (it, k) => it[k] ?? LDEF[it.type][k];
  const vivas = new Set(); let lucesReales = 0;
  function luzMesh(it, g, add) { const { w, h, d } = it, col = new THREE.Color(lv(it, 'col')), k = (it.lint ?? 100) / 100, mats = [];
    const glow = (geo, op) => { const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op * Math.min(1.4, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(m); const o = new THREE.Mesh(geo, m); o.raycast = () => {}; g.add(o); return o; };
    if (it.type === 'barra') { add(new THREE.BoxGeometry(w, h, d), mat(0x1a1d22), 0, h / 2, 0); const lens = new THREE.MeshBasicMaterial({ color: col }); mats.push(lens); add(new THREE.BoxGeometry(w * .96, .02, d * .7), lens, 0, h + .005, 0);
      // baño de pared: degradado vertical hacia atrás de la barra (gírala para que mire a la pared)
      const H = Math.min(room.h, 4.5), c = document.createElement('canvas'); c.width = 4; c.height = 128; const gx = c.getContext('2d'), gr = gx.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 4, 128);
      const t = new THREE.CanvasTexture(c), wm = new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: .55 * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(wm);
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.8, H), wm); wash.position.set(0, H / 2, -d / 2 - .03); wash.raycast = () => {}; g.add(wash); }
    else { const body = it.type === 'cabeza' ? 0x111318 : 0x1d1f24, tilt = THREE.MathUtils.degToRad(lv(it, 'tilt')), ang = THREE.MathUtils.degToRad(lv(it, 'ang'));
      if (it.type === 'cabeza') { add(new THREE.BoxGeometry(w, h * .3, d), mat(body), 0, h * .85, 0); add(new THREE.BoxGeometry(w * .15, h * .5, d * .2), mat(body), -w * .4, h * .45, 0); add(new THREE.BoxGeometry(w * .15, h * .5, d * .2), mat(body), w * .4, h * .45, 0); }
      else add(new THREE.BoxGeometry(w * .3, .06, w * .3), mat(body), 0, h - .03, 0);
      const head = new THREE.Group(); head.position.set(0, h * .45, 0); head.rotation.x = tilt; g.add(head);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(w * .42, w * .5, h * .7, 18), mat(body)); can.userData.piece = it.id; head.add(can);
      const lensM = new THREE.MeshBasicMaterial({ color: col }); mats.push(lensM); const lens = new THREE.Mesh(new THREE.CircleGeometry(w * .4, 18), lensM); lens.rotation.x = Math.PI / 2; lens.position.y = -h * .351; head.add(lens);
      const L = Math.max(1, (it.y + h * .45) / Math.max(.2, Math.cos(tilt))) * 1.05, R = Math.tan(ang) * L;
      const cm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: (it.type === 'cabeza' ? .2 : it.type === 'seguidor' ? .12 : .07) * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(cm);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(.05, R), L, 28, 1, true), cm); cone.position.y = -L / 2 - h * .35; cone.raycast = () => {}; head.add(cone);
      if (lucesReales < 6) { lucesReales++; const sp = new THREE.SpotLight(col, 40 * k, L * 1.6, Math.min(1.2, ang * 1.15), .45, 1.2); sp.position.set(0, -h * .35, 0); const tg = new THREE.Object3D(); tg.position.set(0, -L, 0); head.add(sp, tg); sp.target = tg; mats.push(sp); }
      const pool = new THREE.Mesh(new THREE.CircleGeometry(Math.max(.15, R), 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16 * Math.min(1.5, k), blending: THREE.AdditiveBlending, depthWrite: false })); mats.push(pool.material);
      pool.raycast = () => {}; pool.rotation.x = -Math.PI / 2; const pp = new THREE.Vector3(0, -L, 0); head.updateMatrix(); pp.applyMatrix4(head.matrix); pool.position.set(pp.x, -it.y + .012, pp.z); g.add(pool); }
    g.userData.luz = { mats, it }; if (lv(it, 'modo') === 'cambio' || it.modo === 'cambio') vivas.add(g); }
  setInterval(() => { if (!active) return; const t = performance.now() / 1000; vivas.forEach(g => { if (!g.parent) { vivas.delete(g); return; } const { mats, it } = g.userData.luz, c = new THREE.Color().setHSL((t * .08 + (it.x + it.z) * .05) % 1, 1, .6);
    mats.forEach(m => m.color.copy(c)); if (it.type === 'cabeza') { const hd = g.children.find(o => o.isGroup); if (hd) hd.rotation.z = Math.sin(t * .9 + it.x) * .5; } }); }, 50);
  // ambientes de luz del salón: bajan o suben la luz general de la escena
  const AMB = { trabajo: 1, evento: .35, show: .12 };
  function setAmb(k, quiet) { if (st && (!quiet || !st.amb)) st.amb = k; let root = world; while (root.parent) root = root.parent; root.traverse(o => { if (!(o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight)) return; let p = o, mine = false; while (p) { if (p === world) { mine = true; break; } p = p.parent; } if (mine) return;
      if (o.userData.base == null) o.userData.base = o.intensity; o.intensity = o.userData.base * AMB[k]; }); P.querySelectorAll('[data-amb]').forEach(b => b.classList.toggle('on', b.dataset.amb === k)); if (!quiet) save(); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-amb]'); if (b) setAmb(b.dataset.amb); });
  function luzInfo(it) { const box = $('tLuz'); box.hidden = !CATALOG[it.type].luzK; if (box.hidden) return; const modo = it.modo || 'fijo';
    box.querySelectorAll('[data-lm]').forEach(b => b.classList.toggle('on', b.dataset.lm === modo)); $('lCol').value = lv(it, 'col');
    $('lPal').innerHTML = LPAL.map(c => `<button data-lc="${c}" title="${c}" style="background:${c};width:34px;height:34px;padding:0;border-radius:8px;${c === lv(it, 'col') ? 'outline:3px solid #ffd36b' : ''}"></button>`).join('');
    const sp = it.type !== 'barra'; $('lTilt').parentElement.hidden = $('lAng').parentElement.hidden = !sp; $('lTilt').value = lv(it, 'tilt'); $('lAng').value = lv(it, 'ang'); $('lInt').value = it.lint ?? 100;
    $('lMsg').textContent = it.type === 'barra' ? 'Ponla en el piso junto a la pared y gírala con el aro para que bañe la pared que quieras.' : 'Gira la luz con el aro para apuntarla; la inclinación la baja hacia el frente.'; }
  function setLuz(patch) { const list = members().filter(o => CATALOG[o.type].luzK); if (!list.length) return; list.forEach(o => { Object.assign(o, patch); place(o); }); luzInfo(cur()); save(); }
  P.addEventListener('click', e => { const a = e.target.closest('[data-lm]'), c = e.target.closest('[data-lc]'); if (a) setLuz({ modo: a.dataset.lm }); if (c) setLuz({ col: c.dataset.lc, modo: 'fijo' }); });
  $('lCol').addEventListener('input', () => setLuz({ col: $('lCol').value, modo: 'fijo' }));
  [['lTilt', 'tilt', 0, 80], ['lAng', 'ang', 3, 70], ['lInt', 'lint', 10, 200]].forEach(([i, k, a, b]) => $(i).addEventListener('change', () => { const v = parseFloat($(i).value); if (isFinite(v)) setLuz({ [k]: Math.max(a, Math.min(b, v)) }); }));
  // Escaleras del templete a escala real: peralte máx. 17 cm, huella 30 cm (2P + H ≈ 63 cm), narices marcadas y pasamanos para salones con poca luz
  function escalera(it) { if (it.type !== 'tarima' || it.esc === 'no' || it.h < .18) return null; const n = Math.ceil(it.h / .17 - 1e-6), r = it.h / n, t = Math.max(.30, Math.min(.34, .63 - 2 * r)), ancho = Math.min(1.2, Math.max(.9, it.d * .35));
    const pos = it.escPos || 'atras', z = pos === 'centro' ? 0 : pos === 'frente' ? it.d / 2 - ancho / 2 - .15 : -it.d / 2 + ancho / 2 + .15;
    return { n, r, t, ancho, run: (n - 1) * t, z, lados: it.esc === 'izq' ? [-1] : it.esc === 'der' ? [1] : [-1, 1] }; }
  const escTxt = it => { const E = escalera(it); return E ? `Escaleras: ${E.n} peraltes de ${Math.round(E.r * 1000) / 10} cm, huella ${Math.round(E.t * 100)} cm, ${Math.round(E.ancho * 100)} cm de ancho, ${Math.round(E.run * 100)} cm de desarrollo por lado. Narices marcadas y pasamanos para poca luz.` : it.h < .18 ? 'A esta altura no hace falta escalera.' : 'Sin escaleras.'; };
  function makeMesh(it) {
    const g = new THREE.Group(), { w, h, d } = it, add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    if (it.type === 'pantalla') add(new THREE.BoxGeometry(w, h, Math.min(d, .05)), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .9 }), 0, h / 2, 0); // retroproyección: lienzo blanco, sin marco ni patas
    else if (it.type === 'tarima') { const tope = cubiertaMat(it, w, d), falda = faldaMat(it, w, h), faldaL = faldaMat(it, d, h);
      add(new THREE.BoxGeometry(w, h, d), [faldaL, faldaL, tope, tope, falda, falda], 0, h / 2, 0);
      const E = escalera(it); if (E) { const filo = new THREE.MeshBasicMaterial({ color: 0xe9fbff }), sm = [faldaMat(it, E.t, .2), faldaMat(it, E.t, .2), cubiertaMat(it, E.t, E.ancho), cubiertaMat(it, E.t, E.ancho), faldaMat(it, E.ancho, .2), faldaMat(it, E.ancho, .2)];
        E.lados.forEach(sx => { const x0 = sx * w / 2, zc = E.z;
          for (let i = 0; i < E.n - 1; i++) { const top = (i + 1) * E.r, xc = x0 + sx * (E.run - i * E.t - E.t / 2); // escalón i, de abajo hacia arriba
            add(new THREE.BoxGeometry(E.t, top, E.ancho), sm, xc, top / 2, zc);
            add(new THREE.BoxGeometry(.03, .012, E.ancho), filo, xc + sx * (E.t / 2 - .015), top + .006, zc); } // nariz marcada para poca luz
          add(new THREE.BoxGeometry(.03, .012, E.ancho), filo, x0 - sx * .015, h + .006, zc);
          [-1, 1].forEach(sz => { const L = Math.hypot(E.run, h - E.r), ph = add(new THREE.BoxGeometry(L + .1, .04, .04), mat(0xb9c2cc), x0 + sx * E.run / 2, (h + E.r) / 2 + .9, zc + sz * (E.ancho / 2 - .02)); ph.rotation.z = -sx * Math.atan2(h - E.r, E.run); }); }); } }
    else if (it.type === 'mesa') { add(new THREE.BoxGeometry(w, .05, d), mat(0xeeeeee), 0, h - .025, 0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(new THREE.BoxGeometry(.05, h - .05, .05), mat(0x888888), a * (w / 2 - .06), (h - .05) / 2, b * (d / 2 - .06)));
      if (it.mantel) add(new THREE.BoxGeometry(w + .05, h, d + .05), new THREE.MeshStandardMaterial({ color: it.mantel, roughness: 1 }), 0, h / 2 + .006, 0).userData.mantel = true; }
    else if (it.type === 'redonda') { add(new THREE.CylinderGeometry(w / 2, w / 2, .05, 64), new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: .35 }), 0, h - .025, 0);
      add(new THREE.CylinderGeometry(.06, .06, h - .05, 10), mat(0x888888), 0, (h - .05) / 2, 0); add(new THREE.CylinderGeometry(.35, .35, .03, 20), mat(0x888888), 0, .015, 0);
      if (it.mantel) { const mt = procTex('tela', it.mantel).clone(); mt.needsUpdate = true; mt.repeat.set(10, 1); add(new THREE.CylinderGeometry(w / 2 + .03, w / 2 + .24, h, 64, 1, true), new THREE.MeshStandardMaterial({ map: mt, roughness: .95, side: THREE.DoubleSide }), 0, h / 2 + .006, 0).userData.mantel = true;
        add(new THREE.CylinderGeometry(w / 2 + .03, w / 2 + .03, .012, 64), new THREE.MeshStandardMaterial({ color: it.mantel, roughness: .9 }), 0, h + .008, 0).userData.mantel = true;
        add(new THREE.TorusGeometry(.09, .02, 8, 20), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transmission: .6, thickness: .02 }), 0, h + .05, 0).rotation.x = Math.PI / 2; } }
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
    else if (it.type === 'muro') add(new THREE.BoxGeometry(w, h, d), mat(0xf2f4f7), 0, h / 2, 0);
    else if (it.type === 'led') { // gabinetes de 50 × 50 cm, 10 cm de fondo; frente oscuro translúcido y estructura de plástico atrás
      const bt = ledBack.clone(); bt.needsUpdate = true; bt.repeat.set(w / .5, h / .5);
      add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: bt, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }), 0, h / 2, -d / 2 + .01);
      [[-w / 2, 0], [w / 2, 0]].forEach(([x]) => add(new THREE.BoxGeometry(.02, h, d), mat(0x2a2f38), x + (x < 0 ? .01 : -.01), h / 2, 0));
      [0, h].forEach(y => add(new THREE.BoxGeometry(w, .02, d), mat(0x2a2f38), 0, y + (y ? -.01 : .01), 0));
      if (!it.on && !it.top) { const sv = add(new THREE.BoxGeometry(w, h, .4), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .06, depthWrite: false }), 0, h / 2, -d / 2 - .2); sv.raycast = () => {};
        const se = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, .4)), new THREE.LineDashedMaterial({ color: 0xffb347, dashSize: .1, gapSize: .07 })); se.computeLineDistances(); se.position.set(0, h / 2, -d / 2 - .2); g.add(se); }
      const v = it.vid && vidFor(it);
      if (v && v.video.videoWidth) { const t = v.tex.clone(), va = v.video.videoWidth / v.video.videoHeight, pa = w / h; t.colorSpace = THREE.SRGBColorSpace;
        if (va > pa) { t.repeat.set(pa / va, 1); t.offset.set((1 - pa / va) / 2, 0); } else { t.repeat.set(1, va / pa); t.offset.set(0, (1 - va / pa) / 2); }
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, h / 2, d / 2 + .003);
        const gt = ledGrid.clone(); gt.needsUpdate = true; gt.repeat.set(w / .5, h / .5); add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false }), 0, h / 2, d / 2 + .005); }
      else { const t = ledTex.clone(); t.needsUpdate = true; t.repeat.set(w / .5, h / .5);
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: it.color || 0xffffff }), 0, h / 2, d / 2 + .003); } }
    else if (it.type === 'modulo') { // Escenario Polar: esqueleto atrás, al frente solo tela lisa; volúmenes de piso a techo con caras verticales
      const z0 = -d / 2 + .025, tela = telaMat(it); add(new THREE.BoxGeometry(w, h, .05), tela, 0, h / 2, z0);
      const telaV = new THREE.MeshStandardMaterial({ color: it.color || 0xf4f1ea, emissive: it.luz && !it.offLuz ? it.luz : 0x302820, emissiveIntensity: it.luz && !it.offLuz ? .35 : 1, roughness: .95 });
      if (!it.offPro) (it.zonas || []).forEach((zn, i) => { const zm = zonaMat(it, zn); const o = add(new THREE.PlaneGeometry(zn.w, zn.h), zm, -w / 2 + zn.x + zn.w / 2, zn.y + zn.h / 2, z0 + .03); o.userData.zona = i; });
      if (it.luz && !it.offLuz) { const halo = add(new THREE.PlaneGeometry(w + .5, h + .2), new THREE.MeshBasicMaterial({ color: it.luz, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }), 0, h / 2, z0 - .06); halo.raycast = () => {}; }
      if (it.forma === 'caja') add(new THREE.BoxGeometry(w * .4, h, d - .05), telaV, 0, h / 2, z0 + d / 2);
      if (it.forma === 'dos') { add(new THREE.BoxGeometry(w * .24, h, d - .05), telaV, -w * .3, h / 2, z0 + d / 2); add(new THREE.BoxGeometry(w * .24, h, d - .05), telaV, w * .3, h / 2, z0 + d / 2); }
      const al = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, .05)), new THREE.LineBasicMaterial({ color: 0x8c96a3 })); al.position.set(0, h / 2, z0 - .03); g.add(al); }
    else if (it.type === 'mampara') add(new THREE.BoxGeometry(w, h, d), artMats(it), 0, h / 2, 0);
    else if (CATALOG[it.type].luzK) luzMesh(it, g, add);
    if (it.color && !['mampara', 'led', 'modulo', 'tarima'].includes(it.type) && !CATALOG[it.type].luzK) { const m0 = g.children.find(o => o.isMesh && o.material.isMeshStandardMaterial); if (m0) m0.material.color.set(it.color); }
    g.traverse(o => { if (o.isMesh) o.userData.piece = it.id; });
    return g;
  }
  function place(it) { if (CATALOG[it.type].luzK) { const old0 = pieces.get(it.id); old0?.traverse(o => { if (o.isSpotLight) lucesReales--; }); } const old = pieces.get(it.id); if (old) { world.remove(old); old.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); }); }
    const g = makeMesh(it); g.position.set(it.x, it.y, it.z); g.rotation.y = it.ang ?? it.rot * Math.PI / 2; world.add(g); pieces.set(it.id, g); sombras(g); applyVis(it); if (sel === it.id) outline(); }
  const footprint = it => it.rot % 2 ? [it.d, it.w] : [it.w, it.d];
  function restY(it) { const c = CATALOG[it.type];
    if (it.el != null) return Math.max(0, Math.min(Math.max(0, room.h - it.h), it.el));
    if (c.ceiling) return room.h - it.h; if (c.lift) return c.lift;
    if (it.type === 'tarima') return 0;
    const tar = st.items.find(o => o.type === 'tarima' && o.id !== it.id && (() => { const [fw, fd] = footprint(o); return Math.abs(it.x - o.x) <= fw / 2 && Math.abs(it.z - o.z) <= fd / 2; })());
    return tar ? tar.h : 0; }
  function clampIn(it) { ['x', 'z'].forEach(k => { if (!isFinite(it[k])) it[k] = 0; }); if (it.el != null && !isFinite(it.el)) delete it.el; if (it.ang != null && !isFinite(it.ang)) delete it.ang; const [fw, fd] = footprint(it); const R2 = it.free ? (v => v) : RS; it.x = R2(Math.max(-room.w / 2 + fw / 2, Math.min(room.w / 2 - fw / 2, it.x))); it.z = R2(Math.max(-room.d / 2 + fd / 2, Math.min(room.d / 2 - fd / 2, it.z))); it.y = restY(it); if (it.type === 'led') { mountLed(it); ledGap(it); } }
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
  function outline() { if (selBox) { world.remove(selBox); selBox.geometry.dispose(); } if (selTag) { world.remove(selTag); selTag.material.map.dispose(); selTag = null; }
    selBox = null; const it = st.items.find(o => o.id === sel); if (!it) { $('tSel').hidden = true; multi = []; drawGizmo(); return; }
    const list = members(); selBox = new THREE.Box3Helper(boxOf(list), 0xffd36b); world.add(selBox); drawGizmo();
    $('sGrp').hidden = multi.length < 2; $('sUng').hidden = !it.g || multi.length > 1;
    selTag = label((c, W, H) => { c.textAlign = 'center'; c.fillStyle = 'rgba(4,14,26,.85)'; c.beginPath(); c.roundRect(0, 0, W, H, 16); c.fill();
      const mv = drag?.gz && drag.txt; c.fillStyle = mv ? '#6fe7ff' : '#ffd36b'; c.font = '800 50px Archivo'; c.fillText(mv ? drag.txt : list.length > 1 ? (isMesa(it) && !it.g && multi.length < 2 ? `Mesa con ${list.length - 1} sillas${locked() ? ' · bloqueada' : ''}` : `${list.length} piezas${multi.length > 1 ? ' elegidas' : ' agrupadas'}`) : U === 100 ? `${Math.round(it.w * 100)} × ${Math.round(it.h * 100)} × ${Math.round(it.d * 100)} cm` : `${m1(it.w)} × ${m1(it.h)} × ${m1(it.d)} m`, W / 2, 64); }, 600, 92, 2.2);
    { const bb = boxOf(list), cc = bb.getCenter(new THREE.Vector3()); selTag.position.set(cc.x, bb.max.y + .6, cc.z); } world.add(selTag);
    $('tSel').hidden = false; $('tSelN').textContent = CATALOG[it.type].n; $('sFormB').hidden = it.type !== 'modulo'; $('sForm').textContent = 'Forma: ' + ({ caja: 'con volumen', dos: 'dos volúmenes' }[it.forma] || 'plano'); artInfo(it); vidInfo(it); modInfo(it); tarInfo(it); luzInfo(it); $('sW').value = sh(it.w); $('sH').value = sh(it.h); $('sD').value = sh(it.d); $('sC').value = it.color || '#' + (pieces.get(it.id).children.find(o => o.isMesh && o.material.isMeshStandardMaterial)?.material.color.getHexString() || 'ffffff'); }
  function select(id) { sel = id; multi = []; outline(); }

  // ---------- grupos, flechas por eje, aro para girar y «dejar caer» (con mouse o con el láser del Quest) ----------
  let multi = [], gizmo = null, gHandles = [], multiMode = false;
  function members() { const it = st && st.items.find(o => o.id === sel); if (!it) return [];
    if (multi.length > 1) return st.items.filter(o => multi.includes(o.id)); if (it.g) return st.items.filter(o => o.g === it.g); return isMesa(it) ? [it, ...chairsOf(it)] : [it]; }
  const chairsOf = t => st.items.filter(o => o.type === 'silla' && (o.t === t.id || (!o.t && Math.hypot(o.x - t.x, o.z - t.z) < Math.max(t.w, t.d) / 2 + .8)));
  const tableOf = c => st.items.find(o => isMesa(o) && (c.t === o.id || (!c.t && Math.hypot(c.x - o.x, c.z - o.z) < Math.max(o.w, o.d) / 2 + .8)));
  const locked = () => st && st.lockMesas !== false;
  const isLocked = list => locked() && list.some(o => isMesa(o) || (o.type === 'silla' && tableOf(o)));
  const boxOf = list => { const b = new THREE.Box3(); list.forEach(o => { const g = pieces.get(o.id); if (g) b.expandByObject(g); }); return b; };
  function drawGizmo() { if (gizmo) { world.remove(gizmo); gizmo.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } gizmo = null; gHandles = [];
    const list = members(); if (!list.length || !active || isLocked(list)) return; const b = boxOf(list), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    const L = Math.max(.9, Math.max(sz.x, sz.z) * .5 + .4), g = gizmo = new THREE.Group(); g.position.set(c.x, b.max.y + .15, c.z);
    const mk = (geo, col, op = .95) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: op })); m.renderOrder = 15; return m; };
    [['x', 0xff5a6e, [1, 0, 0]], ['z', 0x5aa8ff, [0, 0, 1]], ['y', 0x6dff9a, [0, 1, 0]]].forEach(([k, col, d]) => [1, -1].forEach(sg => { if (k === 'y' && sg < 0) return;
      const arm = new THREE.Group(); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).multiplyScalar(sg));
      const sh = mk(new THREE.CylinderGeometry(.035, .035, L, 10), col); sh.position.y = L / 2;
      const tip = mk(new THREE.ConeGeometry(.13, .3, 16), col); tip.position.y = L + .15;
      const grab = mk(new THREE.SphereGeometry(.22, 12, 8), col, .12); grab.position.y = L + .15; // zona amplia para atinarle con el láser
      [sh, tip, grab].forEach(o => { o.userData.gz = k; gHandles.push(o); arm.add(o); }); g.add(arm); }));
    const ring = mk(new THREE.TorusGeometry(Math.max(sz.x, sz.z) / 2 + .45, .06, 10, 64), 0xffd36b); ring.rotation.x = Math.PI / 2; ring.position.y = b.min.y - g.position.y + .04;
    ring.userData.gz = 'r'; gHandles.push(ring); g.add(ring); world.add(g); }
  function gzStart(gh) { const k = gh.object.userData.gz, list = members(), c = boxOf(list).getCenter(new THREE.Vector3());
    const d = { gz: k, c, start: list.map(o => ({ o, x: o.x, z: o.z, y: o.y, a: o.ang ?? o.rot * Math.PI / 2 })) };
    if (k === 'r') { d.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -gh.point.y); d.a0 = Math.atan2(gh.point.z - c.z, gh.point.x - c.x); return d; }
    d.axis = new THREE.Vector3(...{ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[k]); const n = d.axis.clone().cross(ray.ray.direction).cross(d.axis);
    if (n.lengthSq() < 1e-6) return null; d.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), gh.point); d.p0 = gh.point.clone(); return d; }
  function gzMove() { if (!ray.ray.intersectPlane(drag.plane, hit)) return;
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
    estructuras: ['Mamparas y estructuras', ['mampara', 'modulo', 'muro']], tarimas: ['Tarimas', ['tarima']], luces: ['Luces', ['luz', 'barra', 'direccional', 'seguidor', 'cabeza']] };
  const capaDe = t => Object.keys(CAPAS).find(k => CAPAS[k][1].includes(t));
  const hidden = k => !!(st && st.hide && st.hide[k]);
  function applyVis(it) { const g = pieces.get(it.id); if (!g) return; g.visible = !hidden(capaDe(it.type)); g.traverse(o => { if (o.userData.mantel) o.visible = !hidden('manteles'); }); }
  function setCapa(k, on) { st.hide = st.hide || {}; st.hide[k] = !on; st.items.forEach(applyVis); if (!on && members().some(o => capaDe(o.type) === k)) { sel = null; multi = []; } outline(); drawCapas(); save(); }
  function drawCapas() { $('tCapas').innerHTML = Object.entries(CAPAS).map(([k, [n]]) => `<button data-capa="${k}" class="${hidden(k) ? 'off' : ''}">${n}</button>`).join(''); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-capa]'); if (b) setCapa(b.dataset.capa, hidden(b.dataset.capa)); });
  const isMesa = o => o.type === 'mesa' || o.type === 'redonda';
  function montCfg() { if (st.mont) { st.mont.tipo = 'redonda'; return st.mont; } const t = st.items.filter(isMesa), s = st.items.filter(o => o.type === 'silla').length;
    return st.mont = { n: t.length || 9, s: t.length ? Math.round(s / t.length) : 8, tipo: 'redonda', media: true, mantel: !!t[0]?.mantel, color: t[0]?.mantel || '#f4f1ea' }; }
  function chairsFor(t, m) { const out = [], n = m.s, ch = (x, z, ang) => out.push({ id: uid(), t: t.id, type: 'silla', w: .5, h: .9, d: .5, rot: 0, ang, free: true, x, z });
    if (t.type === 'redonda') { const R = t.w / 2 + .35; for (let c = 0; c < n; c++) { const a = m.media ? (n === 1 ? 0 : -1.4 + 2.8 * c / (n - 1)) : 2 * Math.PI * c / n; ch(t.x + Math.sin(a) * R, t.z + Math.cos(a) * R, a + Math.PI); } }
    else { const back = m.media ? n : Math.ceil(n / 2), front = n - back;
      [[back, 1], [front, -1]].forEach(([k, sd]) => { for (let c = 0; c < k; c++) ch(t.x + (c - (k - 1) / 2) * Math.min(.6, t.w / k), t.z + sd * (t.d / 2 + .35), sd > 0 ? Math.PI : 0); }); }
    return out; }
  function acomodar() { const m = montCfg(), old = st.items.filter(o => isMesa(o) || o.type === 'silla');
    old.forEach(o => { world.remove(pieces.get(o.id)); pieces.delete(o.id); }); st.items = st.items.filter(o => !old.includes(o));
    const tar = st.items.filter(o => o.type === 'tarima'), front = tar.length ? Math.max(...tar.map(o => o.z + footprint(o)[1] / 2)) : -room.d / 2 + 1;
    const T = m.tipo === 'mesa' ? { w: 2.4, d: .9 } : { w: 1.8, d: 1.8 }, px = T.w + (m.tipo === 'mesa' ? 1 : 1.6), pz = T.d + 1.4;
    const z0 = front + .7 + pz / 2, z1 = room.d / 2 - .5 - pz / 2, x1 = room.w / 2 - .6 - px / 2, cols = Math.max(1, Math.floor(2 * x1 / px) + 1), rows = Math.ceil(m.n / cols);
    let k = 0; for (let r = 0; r < rows; r++) { const inRow = Math.min(cols, m.n - k), z = Math.min(z1, z0 + r * pz);
      for (let c = 0; c < inRow; c++, k++) { const t = { id: uid(), type: m.tipo, w: T.w, h: .75, d: T.d, rot: 0, x: (c - (inRow - 1) / 2) * px, z, free: true }; if (m.mantel) t.mantel = m.color;
        clampIn(t); st.items.push(t); chairsFor(t, m).forEach(o => { clampIn(o); st.items.push(o); }); } }
    st.items.forEach(o => { if (isMesa(o) || o.type === 'silla') place(o); }); sel = null; multi = []; outline();
    $('mMsg').textContent = z0 + (rows - 1) * pz > z1 + .01 ? `Ojo: ${m.n} mesas no caben con holgura; las últimas filas quedan encimadas.` : `${rows} ${rows === 1 ? 'fila' : 'filas'} de hasta ${cols} mesas.`; drawMesas(); save(); }
  function setMesas(patch) { const m = montCfg(); Object.assign(m, patch); m.n = Math.max(1, Math.min(80, Math.round(m.n))); m.s = Math.max(1, Math.min(14, Math.round(m.s)));
    const SILLA = ['silla', 'funda', 'fcol', 'banda', 'tcol'];
    if (Object.keys(patch).every(k => SILLA.includes(k))) { st.items.filter(o => o.type === 'silla').forEach(place); drawMesas(); save(); }
    else if (Object.keys(patch).every(k => k === 'mantel' || k === 'color')) { st.items.filter(isMesa).forEach(t => { if (m.mantel) t.mantel = m.color; else delete t.mantel; place(t); }); if (m.funda && !m.fcol) st.items.filter(o => o.type === 'silla').forEach(place); drawMesas(); save(); } else acomodar(); }
  function drawMesas() { const m = montCfg(), lug = st.items.filter(o => o.type === 'silla').length, mes = st.items.filter(isMesa).length;
    $('mL').checked = locked(); $('mN').value = m.n; $('mS').value = m.s; $('mT').value = m.tipo; $('mM').checked = m.media; $('mC').checked = m.mantel; $('mCol').value = m.color; $('mSi').value = m.silla || 'tapizada'; $('mF').checked = !!m.funda; $('mFm').checked = !m.fcol; $('mFc').value = m.fcol || m.color;
    $('mFt').textContent = m.funda && (m.silla === 'tiffany' || m.silla === 'ghost') ? 'La Tiffany y la de acrílico van sin funda; cambia el estilo para verla.' : ''; $('mTot').textContent = `· ${mes} mesas, ${lug} lugares`; }
  $('mN').addEventListener('change', () => setMesas({ n: +$('mN').value || 1 })); $('mS').addEventListener('change', () => setMesas({ s: +$('mS').value || 1 }));
  $('mT').addEventListener('change', () => setMesas({ tipo: $('mT').value })); $('mM').addEventListener('change', () => setMesas({ media: $('mM').checked }));
  $('mC').addEventListener('change', () => setMesas({ mantel: $('mC').checked })); $('mL').addEventListener('change', () => setLock($('mL').checked));
  $('mSi').addEventListener('change', () => setMesas({ silla: $('mSi').value })); $('mF').addEventListener('change', () => setMesas({ funda: $('mF').checked }));
  $('mFc').addEventListener('input', () => setMesas({ fcol: $('mFc').value, funda: true })); $('mFm').addEventListener('change', () => setMesas({ fcol: $('mFm').checked ? null : (montCfg().color) }));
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
  function addPiece(type, from) { const c = CATALOG[type];
    const it = from ? { ...from, id: uid(), free: undefined } : { id: uid(), type, w: c.w, h: c.h, d: c.d, rot: 0, x: 0, z: RS(room.d / 2 - 2.5), y: 0 };
    if (from) it.x += footprint(from)[0] + .25;
    const hits = () => st.items.some(o => o.type !== 'silla' && !(it.type === 'led' && o.type === 'mampara') && !CATALOG[o.type].luzK && !CATALOG[it.type].luzK
      && Math.abs(o.x - it.x) < (footprint(o)[0] + footprint(it)[0]) / 2 && Math.abs(o.z - it.z) < (footprint(o)[1] + footprint(it)[1]) / 2);
    for (let k = 0; k < 12 && hits(); k++) { it.x = (k % 2 ? -1 : 1) * (Math.floor(k / 2) + 1) * (footprint(it)[0] + .5); if (Math.abs(it.x) > room.w / 2) { it.x = 0; it.z -= 2; } }
    if (from && from.art) { try { localStorage.setItem(artKey(it.id), localStorage.getItem(artKey(from.id))); } catch { delete it.art; } }
    clampIn(it); st.items.push(it); place(it); select(it.id); save(); }
  P.addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) addPiece(a.dataset.add); });
  const cur = () => st.items.find(o => o.id === sel);
  $('sRot').onclick = () => { const it = cur(); if (!it || isLocked(members())) return; const list = members(); if (list.length > 1) { turn(list.map(o => ({ o, x: o.x, z: o.z, a: o.ang ?? o.rot * Math.PI / 2 })), boxOf(list).getCenter(new THREE.Vector3()), Math.PI / 2); outline(); save(); return; } delete it.ang; delete it.free; it.rot = (it.rot + 1) % 4; clampIn(it); place(it); followLeds(it); save(); };
  $('eTira').onclick = () => { const m = unirTira(); if (m) $('eMsg').textContent = m; else modInfo(cur()); };
  $('eSep').onclick = () => { separar(); const it = cur(); if (it) modInfo(it); };
  $('eImp').onclick = () => modToggle('offImp'); $('ePro').onclick = () => modToggle('offPro'); $('eLuz').onclick = () => modToggle('offLuz');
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
    else { if (units.length < 2) return 'Elige dos o más piezas con «Elegir varias» (o Shift + clic).'; const a = units.find(u => u.includes(it)) || units[0], ca = ctr(a);
      if (m === 'x') units.forEach(u => { if (u !== a) mv(u, ca.x - ctr(u).x, 0); });
      else if (m === 'z') units.forEach(u => { if (u !== a) mv(u, 0, ca.z - ctr(u).z); });
      else { const cs = units.map(u => ({ u, c: ctr(u) })), wide = Math.abs(Math.max(...cs.map(q => q.c.x)) - Math.min(...cs.map(q => q.c.x))) >= Math.abs(Math.max(...cs.map(q => q.c.z)) - Math.min(...cs.map(q => q.c.z))), k = wide ? 'x' : 'z';
        cs.sort((p, q) => p.c[k] - q.c[k]); const a0 = cs[0].c[k], a1 = cs[cs.length - 1].c[k]; cs.forEach((q, i) => { const t = a0 + (a1 - a0) * i / (cs.length - 1); mv(q.u, k === 'x' ? t - q.c.x : 0, k === 'z' ? t - q.c.z : 0); }); } }
    outline(); save(); return ''; }
  P.addEventListener('click', e => { const b = e.target.closest('[data-al]'); if (!b) return; const m = alinear(b.dataset.al); $('mMsg').textContent = m || 'Listo.'; });
  function tarInfo(it) { const box = $('tTar'); box.hidden = it.type !== 'tarima'; if (box.hidden) return; const e = it.esc || 'ambos', p = it.escPos || 'atras';
    box.querySelectorAll('[data-esc]').forEach(b => b.classList.toggle('on', b.dataset.esc === e)); box.querySelectorAll('[data-ep]').forEach(b => b.classList.toggle('on', b.dataset.ep === p)); $('tarMsg').textContent = escTxt(it); $('tCub').value = CUBIERTAS[it.cubierta] ? it.cubierta : 'alfombra'; $('tAlfL').hidden = $('tCub').value !== 'alfombra'; $('tAlf').value = it.alf || '#1d2a44'; $('tFal').value = it.falda || 'telaN'; $('tFalArt').hidden = it.falda !== 'vinil'; }
  $('tCub').addEventListener('change', () => setEsc('cubierta', $('tCub').value)); $('tAlf').addEventListener('input', () => setEsc('alf', $('tAlf').value)); $('tFal').addEventListener('change', () => setEsc('falda', $('tFal').value));
  $('tFalF').addEventListener('change', e => { const it = cur(), f = e.target.files[0]; e.target.value = ''; if (it && f) loadArt(it, f); });
  function setEsc(k, v) { const it = cur(); if (!it || it.type !== 'tarima') return; it[k] = v; place(it); tarInfo(it); save(); }
  P.addEventListener('click', e => { const b = e.target.closest('[data-esc],[data-ep]'); if (!b) return; if (b.dataset.esc) setEsc('esc', b.dataset.esc); else setEsc('escPos', b.dataset.ep); });
  const FORMAS = [undefined, 'caja', 'dos'];
  $('sForm').onclick = () => { const it = cur(); if (!it) return; it.forma = FORMAS[(FORMAS.indexOf(it.forma) + 1) % 3]; place(it); outline(); save(); };
  $('sDup').onclick = () => { const list = members(); if (!list.length) return; if (list.length === 1) return addPiece(list[0].type, list[0]);
    const b = boxOf(list), off = b.max.x - b.min.x + .5, g = uid(), ids = [];
    list.forEach(o => { const n = { ...o, id: uid(), x: o.x + off, free: true, g }; if (o.art) { try { localStorage.setItem(artKey(n.id), localStorage.getItem(artKey(o.id))); } catch { delete n.art; } }
      clampIn(n); st.items.push(n); place(n); ids.push(n.id); }); multi = []; sel = ids[0]; outline(); save(); };
  $('sDrop').onclick = dropSel; $('sUndo').onclick = undo; $('tUndo').onclick = undo; $('tRes').onclick = () => { const n = rescue(); $('mMsg').textContent = n ? `Regresé ${n} ${n === 1 ? 'pieza' : 'piezas'} al salón.` : 'Todas las piezas ya estaban dentro del salón.'; }; $('sGrp').onclick = groupSel; $('sUng').onclick = ungroupSel;
  const del = () => { const list = members(); if (!list.length) return; list.forEach(it => { const g = pieces.get(it.id); world.remove(g); pieces.delete(it.id); }); st.items = st.items.filter(o => !list.includes(o)); sel = null; multi = []; outline(); save(); };
  $('sDel').onclick = del;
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
  const setPtr = e => { if (e.xr) { ray.ray.copy(e.xr.ray); return; } const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, C); };
  function down(e) { if (!active) return; setPtr(e);
    const gh = ray.intersectObjects(gHandles, false)[0];
    if (gh) { drag = gzStart(gh); if (!drag) return false; }
    else { const hh = ray.intersectObjects(handles, false)[0];
    if (hh) { drag = { handle: hh.object.userData.handle }; if (drag.handle === 'h') { const n = new THREE.Vector3(); C.getWorldDirection(n); n.y = 0; n.normalize(); drag.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.negate(), hh.point); } }
    else { const ph = ray.intersectObjects([...pieces.values()].filter(g => g.visible), true).find(h => h.object.visible);
      if (ph && (e.shiftKey || multiMode)) { toggleMulti(ph.object.userData.piece); if (!e.xr) e.stopImmediatePropagation(); return true; }
      if (ph) { let id = ph.object.userData.piece; const hitIt = st.items.find(o => o.id === id), tb = hitIt && hitIt.type === 'silla' && tableOf(hitIt); if (tb) id = tb.id;
        if (!members().some(o => o.id === id)) select(id); else sel = id; const it = cur();
        if (isLocked(members())) { $('mMsg').textContent = 'Las mesas están bloqueadas. Desbloquéalas en «Mesas» para moverlas.'; O.enabled = false; if (!e.xr) { e.stopImmediatePropagation(); } drag = null; setTimeout(() => { O.enabled = true; }); return true; } if (e.xr) drag = { it, xrDist: ph.distance, dx: it.x - ph.point.x, dz: it.z - ph.point.z }; else { ray.ray.intersectPlane(floorPl, hit); drag = { it, dx: it.x - hit.x, dz: it.z - hit.z }; } }
      else { if (e.xr) { if (sel && !multiMode) select(null); } else miss = { x: e.clientX, y: e.clientY }; return false; } } }
    O.enabled = false; if (!e.xr) { e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId); } return true; }
  function move(e) { if (!active || !drag) return; setPtr(e);
    if (drag.gz) gzMove();
    else if (drag.it) { if (drag.xrDist) ray.ray.at(drag.xrDist, hit); else if (!ray.ray.intersectPlane(floorPl, hit)) return; const it = drag.it, px = it.x, pz = it.z, list = members(), many = list.length > 1; it.x = hit.x + drag.dx; it.z = hit.z + drag.dz; if (many) it.free = true; else delete it.free; clampIn(it); followLeds(it, it.x - px, it.z - pz);
      const ddx = it.x - px, ddz = it.z - pz; if (!ddx && !ddz) return; pieces.get(it.id).position.set(it.x, it.y, it.z);
      list.forEach(o => { if (o === it) return; o.x += ddx; o.z += ddz; o.free = true; clampIn(o); place(o); followLeds(o, ddx, ddz); }); outline(); }
    else if (drag.handle === 'h') { if (!ray.ray.intersectPlane(drag.plane, hit)) return; room.h = Math.max(2, Math.min(20, Math.round(hit.y * 2) / 2)); if (room.h !== drag.last) { drag.last = room.h; resize(); } }
    else { if (!ray.ray.intersectPlane(floorPl, hit)) return; const k = drag.handle; const v = k === 'w' ? Math.abs(hit.x) * 2 : Math.abs(hit.z) * 2;
      room[k] = Math.max(2, Math.min(80, Math.round(v * 2) / 2)); if (room[k] !== drag.last) { drag.last = room[k]; resize(); } } }
  let miss = null;
  function up(e) { if (miss && e && !e.xr && Math.hypot(e.clientX - miss.x, e.clientY - miss.y) < 6 && sel && !multiMode && !e.shiftKey) select(null); miss = null; if (!drag) return; const wasG = drag.gz; drag = null; O.enabled = true; save(); if (wasG) setTimeout(() => { if (active && !drag) outline(); }, 1800); }
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move); addEventListener('pointerup', up);
  addEventListener('keydown', e => { if (!active || /INPUT/.test(document.activeElement?.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') del(); else if (e.key === 'r' || e.key === 'R') $('sRot').onclick(); else if (e.key === 'd' || e.key === 'D') dropSel(); else if (e.key === 'g' || e.key === 'G') groupSel(); });

  // ---------- entrar y salir ----------
  return {
    setUnit, get unit() { return U; },
    setDim(target, k, v) { if (target === 'room') { room[k] = Math.max(2, Math.min(k === 'h' ? 20 : 80, v)); resize(); return; } const it = cur(); if (!it) return;
      if (it.type === 'led' && k !== 'd') v = Math.max(.5, Math.round(v / .5) * .5); it[k] = Math.max(.01, Math.min(40, v)); clampIn(it); (it.zonas || []).forEach(q => clampZona(it, q)); place(it); followLeds(it); if (it.tira) packTira(it.tira); outline(); save(); },
    get escenario() { const it = st && cur(); if (!it || it.type !== 'modulo') return null; const z = it.zonas || []; return { tira: it.tira ? tiraOf(it).length : 0, imp: !it.offImp, pro: !it.offPro, luz: !!it.luz && !it.offLuz, zonas: z.length, z: zSel, zona: z[zSel] || null, video: it.vname || '' }; },
    _pick(ids) { multi = ids.slice(); sel = ids[0]; outline(); }, get _items() { return st ? st.items : []; },
    get forros() { return { cub: Object.entries(CUBIERTAS).map(([k, [n, c]]) => ({ k, n, c })), fal: Object.entries(FALDAS).map(([k, [n, c]]) => ({ k, n, c })) }; },
    get color() { const it = st && cur(); return it ? it.color || null : null; }, setColor(c) { const list = members().filter(o => o.type !== 'silla' && !CATALOG[o.type].luzK); if (!list.length) return; list.forEach(o => { o.color = c; place(o); }); outline(); save(); },
    setLuz, setAmb, setCalidad: q => { setCalidad(q); save(); }, get calidad() { return st?.cal || 'alta'; }, get amb() { return st?.amb || 'trabajo'; }, LPAL,
    setEsc, get escTxt() { const it = st && cur(); return it ? escTxt(it) : ''; },
    alinear, unirTira, separar, modToggle, addZona: () => { const it = cur(); if (it) addZona(it); }, nextZona: () => { const it = cur(); const n = it?.zonas?.length || 0; if (n) { zSel = (zSel + 1) % n; modInfo(it); } }, quitarZona: () => $('eZX').onclick(), setZona,
    luzColor: c => { const it = cur(); if (!it) return; tiraOf(it).forEach(o => { o.luz = c; delete o.offLuz; place(o); }); modInfo(it); save(); },
    get locked() { return locked(); }, setLock, get mesas() { return st ? { ...montCfg(), lugares: st.items.filter(o => o.type === 'silla').length } : null; }, setMesas, get capas() { return Object.entries(CAPAS).map(([k, [n]]) => ({ k, n, on: !hidden(k) })); }, setCapa,
    rescue, get biblio() { return biblio(); }, useMedia, pickFiles: () => $('bF').click(), get artBleed() { const it = st && cur(); return it ? it.bleed : null; }, setBleed(v) { const it = cur(); if (it) { it.bleed = v; save(); place(it); artInfo(it); } },
    vidPlay, vidSound, pickVideo: () => $('vF').click(), get video() { const v = curVid(); return v ? { paused: v.paused, muted: v.muted } : null; },
    undo, get canUndo() { return hist.length > 0; }, drop: dropSel, group: groupSel, ungroup: ungroupSel, get multiCount() { return multi.length; }, get grouped() { const it = st && cur(); return !!it?.g && multi.length < 2; },
    get multiMode() { return multiMode; }, set multiMode(v) { multiMode = !!v; },
    xrPush(d) { if (drag && drag.xrDist) drag.xrDist = Math.max(.6, Math.min(25, drag.xrDist + d)); },
    xrCarry() { const it = st && cur(); if (!it || isLocked(members())) return false; delete it.free; drag = { it, dx: 0, dz: 0, xrDist: 3 }; O.enabled = false; return true; },
    xrDown: rc => down({ xr: rc }), xrMove: rc => move({ xr: rc }), xrUp: up, get room() { return room; }, get selected() { return st ? cur() : null; },
    enter(k, def) { key = 'mpp-taller-' + k; active = true; pieces.clear(); sel = null; multi = []; selBox = selTag = null;
      st = load(key); if (!st) { const r = { ...(def || DEFAULT_ROOM) }; st = { room: r, items: def ? [] : starter(r) }; } room = st.room; hist = []; snap = JSON.stringify(st);
      $('tpEj').textContent = st.touched ? '' : '· '+(room.name||'')+''; setUnit(U); drawRoom(); lucesReales = 0; vivas.clear(); st.items.forEach(place); setAmb(st.amb || 'trabajo', true); setCalidad(st.cal || 'alta'); outline(); drawMesas(); drawCapas(); drawBiblio(); P.hidden = false; const h3 = document.getElementById('hint3'); if (h3) { h3.dataset.t = h3.dataset.t || h3.textContent; h3.textContent = 'Arrastra el fondo para girar, la rueda o dos dedos para acercar. Arrastra una pieza para moverla.'; }
      O.maxDistance = 70; O.minDistance = 2; O.maxPolarAngle = 1.5; O.minPolarAngle = .2;
      const far = Math.max(room.w, room.d); return { cam: [room.w * .15, far * .55 + 3, room.d / 2 + far * .55], tgt: [0, .8, 0] }; },
    leave() { if (keyL) keyL.visible = false; { let r = world; while (r.parent) r = r.parent; if (prevEnv !== undefined) r.environment = prevEnv; } if (Rr) Rr.shadowMap.enabled = false; const keep = st?.amb; setAmb('trabajo', true); if (st) st.amb = keep; gizmo && world.remove(gizmo); gizmo = null; gHandles = []; const h3 = document.getElementById('hint3'); if (h3 && h3.dataset.t) h3.textContent = h3.dataset.t; active = false; drag = null; P.hidden = true; roomGroup = null; O.enabled = true; },
  };
}
