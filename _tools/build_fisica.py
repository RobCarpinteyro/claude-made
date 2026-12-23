# Genera mpp-r7q4zk/fisica/index.html: copia del Palace con texturas PBR procedurales y física (cannon-es) en el Taller.
import sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'mpp-r7q4zk'
s = (root / 'index.html').read_text()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:80]); s = s.replace(a, b)

rep('<meta charset="utf-8">', '<meta charset="utf-8"><base href="../">', 1)
rep('"three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}',
    '"three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/","cannon-es":"https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js"}')
rep("import * as THREE from 'three';", "import * as THREE from 'three';\nimport * as CANNON from 'cannon-es';")
rep("let menuFijo = false, TALLER_XR = null;", "let menuFijo = false, TALLER_XR = null, PHYS_STEP = null;")
rep("  if (renderer.xr.isPresenting) xrInput(dt);\n", "  if (renderer.xr.isPresenting) xrInput(dt);\n  if (PHYS_STEP) PHYS_STEP(dt);\n")
rep("  ctl.addEventListener('squeezeend', () => { if (st.scaleOf)", "  ctl.addEventListener('squeezeend', () => { if (TALLER_XR?.drop?.(st)) return; if (st.scaleOf)")
rep("    if (level === 'taller' && renderer.xr.isPresenting && TALLER_XR?.select(st)) return;",
    "    if (level === 'taller' && renderer.xr.isPresenting && (TALLER_XR?.grab?.(st) || TALLER_XR?.select(st))) return;")

# --- texturas PBR procedurales ---
rep("""  const mats = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, v.m()]));""",
r"""  // ---- texturas PBR hechas en código: color, relieve (normal) y rugosidad ----
  const N = 512, cvs = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const toTex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  function normalFrom(h, k){ const cv = cvs(), x = cv.getContext('2d'), im = x.createImageData(N, N), H = (i, j) => h[((j + N) % N) * N + ((i + N) % N)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const dx = (H(i + 1, j) - H(i - 1, j)) * k, dy = (H(i, j + 1) - H(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
      im.data[o] = (-dx / l * .5 + .5) * 255; im.data[o + 1] = (dy / l * .5 + .5) * 255; im.data[o + 2] = (1 / l * .5 + .5) * 255; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); return toTex(cv); }
  function gray(h, lo, hi){ const cv = cvs(), x = cv.getContext('2d'), im = x.createImageData(N, N); for (let i = 0; i < N * N; i++){ const v = (lo + (hi - lo) * h[i]) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); return toTex(cv); }
  function colorMap(h, f){ const cv = cvs(), x = cv.getContext('2d'), im = x.createImageData(N, N); for (let i = 0; i < N * N; i++){ const [r, g, b] = f(h[i], i % N, (i / N) | 0); im.data[i * 4] = r; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); return toTex(cv, true); }
  const F = fbm(N);
  // madera: vetas onduladas + poros
  const wood = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const k = j * N + i, w = Math.sin((j / N * 64 + F[k] * 5 + Math.sin(i / N * 6.28) * .8) * Math.PI); wood[k] = .55 + .3 * Math.sign(w) * Math.pow(Math.abs(w), .6) + F[k] * .15 + (Math.random() - .5) * .08; }
  // metal cepillado: rayas finas horizontales
  const brush = new Float32Array(N * N); { const row = new Float32Array(N); for (let j = 0; j < N; j++) row[j] = Math.random(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const k = j * N + i; brush[k] = row[j] * .6 + F[k] * .3 + Math.random() * .1; } }
  // hielo: grietas y burbujas
  const ice = new Float32Array(N * N); for (let k = 0; k < N * N; k++) ice[k] = F[k]; for (let c = 0; c < 26; c++){ let x0 = Math.random() * N, y0 = Math.random() * N, a = Math.random() * 6.28; for (let s2 = 0; s2 < 160; s2++){ a += (Math.random() - .5) * .5; x0 += Math.cos(a); y0 += Math.sin(a); const k = (((y0 | 0) + N) % N) * N + (((x0 | 0) + N) % N); ice[k] = 0; } }
  // tela: tejido cruzado
  const weave = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const a = Math.sin(i / N * Math.PI * 128), b = Math.sin(j / N * Math.PI * 128), k = j * N + i; weave[k] = ((Math.floor(i / 4) + Math.floor(j / 4)) % 2 ? a * a : b * b) * .8 + Math.random() * .2; }
  // LED: rejilla de puntos de luz
  const leds = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const dx = (i % 16) - 8, dy = (j % 16) - 8; leds[j * N + i] = Math.max(0, 1 - Math.hypot(dx, dy) / 5); }
  const TEX = {
    'Madera': { map:colorMap(wood, v => [105 + v * 85, 66 + v * 52, 36 + v * 30]), normalMap:normalFrom(wood, 1.6), roughnessMap:gray(wood, .55, .85) },
    'Metal': { map:colorMap(brush, v => [175 + v * 50, 182 + v * 50, 188 + v * 50]), normalMap:normalFrom(brush, 1.5), roughnessMap:gray(brush, .18, .45) },
    'Hielo': { normalMap:normalFrom(ice, 4), roughnessMap:gray(ice, .02, .25) },
    'Tela magenta': { map:colorMap(weave, v => [180 + v * 60, 14 + v * 20, 100 + v * 40]), normalMap:normalFrom(weave, 2.5), roughnessMap:gray(weave, .8, 1) },
    'Acrílico turquesa': { normalMap:normalFrom(F, .6) },
    'LED': { map:colorMap(leds, v => [40 + v * 215, 60 + v * 195, 70 + v * 185]), emissiveMap:colorMap(leds, v => [v * 255, v * 255, v * 255]) } };
  Object.assign(MAT['Madera'], { m:() => new THREE.MeshStandardMaterial({ color:0xffffff, roughness:1, ...TEX['Madera'] }) });
  Object.assign(MAT['Metal'], { m:() => new THREE.MeshStandardMaterial({ color:0xffffff, metalness:1, roughness:1, ...TEX['Metal'] }) });
  Object.assign(MAT['Hielo'], { m:() => new THREE.MeshPhysicalMaterial({ color:0xd6f3f8, roughness:1, transmission:.75, thickness:.6, ior:1.31, transparent:true, opacity:.85, ...TEX['Hielo'] }) });
  Object.assign(MAT['Tela magenta'], { m:() => new THREE.MeshStandardMaterial({ color:0xffffff, roughness:1, ...TEX['Tela magenta'] }) });
  Object.assign(MAT['Acrílico turquesa'], { m:() => new THREE.MeshPhysicalMaterial({ color:0x51C4CA, roughness:.05, clearcoat:1, clearcoatRoughness:.05, transmission:.4, thickness:.3, transparent:true, opacity:.85, ...TEX['Acrílico turquesa'] }) });
  Object.assign(MAT['LED'], { m:() => new THREE.MeshStandardMaterial({ color:0xffffff, emissive:0xbfefff, emissiveIntensity:2, roughness:.4, ...TEX['LED'] }) });
  const mats = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, v.m()]));
  // cada pieza lleva su copia del material con la textura repetida a su tamaño real (1 repetición por metro)
  function matFor(k, d){ const m = mats[k].clone(); ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].forEach(t => { if (m[t]){ m[t] = m[t].clone(); m[t].repeat.set(Math.max(d[0], d[2]), d[1]); m[t].needsUpdate = true; } }); return m; }""")
rep("""  function meshFor(it){ const m = new THREE.Mesh(unit, mats[it.m]); m.scale.set(...it.d);""",
    """  function meshFor(it){ const m = new THREE.Mesh(unit, matFor(it.m, it.d)); m.castShadow = m.receiveShadow = true; m.scale.set(...it.d);""")
rep("""const m = meshes.get(it); m.scale.set(...it.d); m.position.y = it.y; select(it); save(); }""",
    """const m = meshes.get(it); m.scale.set(...it.d); m.material = matFor(it.m, it.d); m.position.y = it.y; select(it); save(); }""")
rep("""if (st.sel){ st.sel.m = k; meshes.get(st.sel).material = mats[k]; save(); }""",
    """if (st.sel){ st.sel.m = k; meshes.get(st.sel).material = matFor(k, st.sel.d); save(); }""")

# --- física ---
rep("""  function put(h){ const it = placeAt(h.lp, h.n, h.it); st.items.push(it); const m = meshFor(it); G.add(m); meshes.set(it, m); select(it); save(); }""",
r"""  function put(h){ const it = placeAt(h.lp, h.n, h.it); st.items.push(it); const m = meshFor(it); G.add(m); meshes.set(it, m); select(it); save(); if (PH.on){ addBody(m, it.d, it.m, it.r, .6); } }
  // ---- física (cannon-es): gravedad, choques, masa según el material ----
  const PH = { on:false, world:null, bodies:new Map(), extra:[], held:new Map() };
  const DENS = { 'Hielo':917, 'Madera':600, 'Metal':7800, 'Tela magenta':300, 'Acrílico turquesa':1190, 'LED':1000, 'Nieve':400 };
  function phStart(){ if (PH.on) return; const w = new CANNON.World({ gravity:new CANNON.Vec3(0, -9.82, 0) }); w.broadphase = new CANNON.SAPBroadphase(w); w.allowSleep = true;
    w.defaultContactMaterial.friction = .5; w.defaultContactMaterial.restitution = .12; w.solver.iterations = 14;
    const ground = new CANNON.Body({ mass:0, shape:new CANNON.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(ground);
    // borde del taller: muros invisibles a 7 m para que nada se salga
    [[7.5, 0, 0], [-7.5, 0, 0], [0, 0, 7.5], [0, 0, -7.5]].forEach(([x, y, z]) => { const b = new CANNON.Body({ mass:0, shape:new CANNON.Box(new CANNON.Vec3(x ? .5 : 8, 4, z ? .5 : 8)), position:new CANNON.Vec3(x, 4, z) }); w.addBody(b); });
    PH.world = w; PH.on = true; selBox.visible = false; meshes.forEach((m, it) => addBody(m, it.d, it.m, it.r, 0)); ui(); }
  function addBody(m, d, mk, r, lift, shape){ const vol = shape ? 4 / 3 * Math.PI * d[0] ** 3 : d[0] * d[1] * d[2], mass = Math.max(.3, Math.min(3000, vol * (DENS[mk] || 600)));
    const b = new CANNON.Body({ mass, shape:shape || new CANNON.Box(new CANNON.Vec3(d[0] / 2, d[1] / 2, d[2] / 2)), position:new CANNON.Vec3(m.position.x, m.position.y + lift, m.position.z) });
    b.quaternion.setFromEuler(0, (r || 0) * Math.PI / 2, 0); b.linearDamping = .04; b.angularDamping = .08; b.sleepSpeedLimit = .12; b.sleepTimeLimit = .6; PH.world.addBody(b); PH.bodies.set(m, b); return b; }
  function phStop(){ if (!PH.on) return; PH.extra.forEach(m => G.remove(m)); PH.extra = []; PH.bodies.clear(); PH.held.clear(); PH.world = null; PH.on = false; rebuild(); ui(); }
  function phReset(){ if (!PH.on) return; phStop(); phStart(); }
  PHYS_STEP = dt => { if (!PH.on || !dt) return; PH.held.forEach(h => h.follow(dt)); PH.world.step(1 / 72, dt, 4);
    PH.bodies.forEach((b, m) => { m.position.set(b.position.x, b.position.y, b.position.z); m.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); }); };
  function torre(){ phStart(); const P = [1.0, .16, .32]; for (let lv = 0; lv < 16; lv++) for (let k = 0; k < 3; k++){ const rot = lv % 2, d = rot ? [P[2], P[1], P[0]] : P, m = new THREE.Mesh(unit, matFor('Madera', P)); m.scale.set(...d); m.castShadow = m.receiveShadow = true;
      const off = (k - 1) * .33; m.position.set(2 + (rot ? off : 0), P[1] / 2 + lv * P[1] + .001, -2 + (rot ? 0 : off)); G.add(m); PH.extra.push(m); addBody(m, d, 'Madera', 0, 0); } }
  const SNOW = new THREE.MeshStandardMaterial({ color:0xcfdde4, roughness:.95, normalMap:normalFrom(F, 2) });
  function bola(o, dir){ phStart(); const R = .13, m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), SNOW); m.castShadow = true; m.position.copy(G.worldToLocal(o.clone())); G.add(m); PH.extra.push(m);
    const b = addBody(m, [R], 'Nieve', 0, 0, new CANNON.Sphere(R)); b.mass = 15; b.updateMassProperties(); b.velocity.set(dir.x * 22, dir.y * 22 + 1.2, dir.z * 22);
    if (PH.extra.length > 160){ const old = PH.extra.shift(); const ob = PH.bodies.get(old); if (ob) PH.world.removeBody(ob); PH.bodies.delete(old); G.remove(old); } }""")
# clic en compu: con física y sin pieza, lanza bola de nieve
rep("""    const h = hit(e); if (!h) return;
    if (e.shiftKey || !st.tipo){ select(h.it); return; }   // sin pieza elegida, el clic solo elige""",
    """    const h = hit(e); if (PH.on && !st.tipo && !e.shiftKey){ bola(ray.ray.origin.clone().addScaledVector(ray.ray.direction, 1), ray.ray.direction.clone()); return; } if (!h) return;
    if (e.shiftKey || !st.tipo){ select(h.it); return; }   // sin pieza elegida, el clic solo elige""")
# panel de la compu
rep("""<h4>Proyecto</h4><div class="row"><button id="tCsv">""",
    """<h4>Prueba de física</h4><div class="row"><button id="tFis">⚡ Física</button><button id="tTorre">🧱 Torre</button><button id="tReset">↺ Reiniciar</button></div><p class="mode" id="tFisH"></p>
<h4>Proyecto</h4><div class="row"><button id="tCsv">""")
rep("""    $('tTot').textContent = totTxt(); pinfo(); }""",
    """    $('tTot').textContent = totTxt(); $('tFis').classList.toggle('on', PH.on); $('tFis').textContent = PH.on ? '⚡ Física: sí' : '⚡ Física';
    $('tFisH').textContent = PH.on ? 'Gravedad y choques activos. Con «✋ Sin pieza», cada clic lanza una bola de nieve. Tu diseño guardado no cambia: «Física» otra vez lo regresa a su lugar.' : 'Prende la física para que las piezas caigan, choquen y se puedan tirar.'; pinfo(); }
  $('tFis').onclick = () => PH.on ? phStop() : phStart(); $('tTorre').onclick = () => { torre(); ui(); }; $('tReset').onclick = phReset;""")
# Quest: fila de física en la mesa
rep("""  const info = lbl('', -.6, '#9fb8c0', 54, 600);""",
    """  const tF = [['⚡ Física', () => PH.on ? phStop() : phStart()], ['🧱 Torre', () => { torre(); ui(); }], ['↺ Reiniciar', () => phReset()]].map(([t, f], i) => tile(t, '#7FE0C4', null, f, (i - 1) * .37, -.555, .35));
  const info = lbl('', -.66, '#9fb8c0', 54, 600);""")
rep("""const PW = 1.16, PH = 1.5;""", """const PW = 1.16, PHh = 1.62;""")
rep("""new RoundedBoxGeometry(PW, PH, .035, 3, .03)""", """new RoundedBoxGeometry(PW, PHh, .035, 3, .03)""")
rep("""edge.position.set(0, PH / 2 - .02, .001)""", """edge.position.set(0, .75 - .02, .001)""")
rep("""back.position.set(0, 0, -.025); PAL.add(back);""", """back.position.set(0, -.06, -.025); PAL.add(back);""")
rep("""    const it = totTxt() + (st.tipo ? '' : '  ·  Modo libre: el gatillo no crea nada'); if (info.userData.lbl[0] !== it) relbl(info, it); }""",
    """    paint(tF[0], PH.on ? '⚡ Física: sí' : '⚡ Física', null, PH.on);
    const it = PH.on ? (st.tipo ? 'Física: la pieza cae donde apuntas' : 'Física: gatillo lanza bola de nieve · agarre toma y avienta') : totTxt() + (st.tipo ? '' : '  ·  Modo libre: el gatillo no crea nada'); if (info.userData.lbl[0] !== it) relbl(info, it); }""")
rep("""    return fromHit(ray.intersectObjects([...meshes.values(), base], false)[0]); };""",
    """    return fromHit(ray.intersectObjects([...meshes.values(), base], false)[0]); };
  const cw = new THREE.Vector3(), cq = new THREE.Quaternion();
  function grabXR(st2){ if (!PH.on) return false; tmp.identity().extractRotation(st2.ctl.matrixWorld); ray.ray.origin.setFromMatrixPosition(st2.ctl.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp); ray.far = 12;
    const h = ray.intersectObjects([...PH.bodies.keys()], false)[0]; if (!h) return false; const m = h.object, b = PH.bodies.get(m);
    // la pieza vuela a tu mano y la sigue; al soltarla se lleva la velocidad de tu brazo
    st2.ctl.updateMatrixWorld(); const inv = st2.ctl.matrixWorld.clone().invert(), rel = inv.multiply(m.matrixWorld.clone()); const relP = new THREE.Vector3(), relQ = new THREE.Quaternion(), relS = new THREE.Vector3(); rel.decompose(relP, relQ, relS);
    const reach = Math.min(relP.length(), .6); relP.setLength(reach);
    b.type = CANNON.Body.KINEMATIC; b.wakeUp(); const hist = [];
    PH.held.set(st2, { b, follow(dt){ st2.ctl.getWorldPosition(cw); st2.ctl.getWorldQuaternion(cq); const p = relP.clone().applyQuaternion(cq).add(cw); const lp = G.worldToLocal(p); const q = cq.clone().multiply(relQ);
      const v = new CANNON.Vec3((lp.x - b.position.x) / Math.max(dt, .008), (lp.y - b.position.y) / Math.max(dt, .008), (lp.z - b.position.z) / Math.max(dt, .008)); hist.push(v); if (hist.length > 6) hist.shift();
      b.position.set(lp.x, lp.y, lp.z); b.velocity.set(0, 0, 0); b.quaternion.set(q.x, q.y, q.z, q.w); }, hist });
    return true; }
  function dropXR(st2){ const h = PH.held.get(st2); if (!h) return false; PH.held.delete(st2); const b = h.b; b.type = CANNON.Body.DYNAMIC; b.updateMassProperties(); b.wakeUp();
    const v = h.hist.slice(-4).reduce((a, x) => a.vadd(x), new CANNON.Vec3()).scale(1 / Math.max(1, Math.min(4, h.hist.length))); b.velocity.copy(v.scale(1.15)); return true; }""")
rep("""    place(st2){ const h = xray(st2); if (!h) return false; if (!st.tipo){""",
    """    grab:grabXR, drop:dropXR,
    place(st2){ if (PH.on && !st.tipo){ tmp.identity().extractRotation(st2.ctl.matrixWorld); const o = new THREE.Vector3().setFromMatrixPosition(st2.ctl.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyMatrix4(tmp); bola(o.addScaledVector(d, .15), d); return true; }
      const h = xray(st2); if (!h) return false; if (!st.tipo){""")
pathlib.Path(root / 'fisica').mkdir(exist_ok=True)
s = s.replace('<title>', '<title>Prueba de física · ', 1)
(root / 'fisica' / 'index.html').write_text(s)
print('ok', len(s))
