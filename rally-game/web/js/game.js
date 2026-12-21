// Pacenote Rally — game loop, controls, HUD, co-driver, menus.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const THREE = window.THREE;
  const $ = (id) => document.getElementById(id);
  const { clamp, wrap, lerp } = G;
  const bridge = window.AndroidBridge || null;
  const DT = 1 / 120;

  // ---- saved data ------------------------------------------------------------
  const KEY = 'pacenote-rally-v1';
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full or blocked */ } };
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) * (window.devicePixelRatio || 1) < 700;
  store.settings = Object.assign({ steer: 'buttons', autoGas: false, voice: true, sound: true, quality: lowEnd ? 'low' : 'high', cam: 0, livery: 0, stage: 0, car: 'hatch' }, store.settings || {});
  store.best = store.best || {};
  const S = store.settings;
  if (!S.paints) S.paints = { hatch: S.livery | 0 }; // older saves had one paint choice

  // the selected car and its paint
  let CAR = G.carById(S.car);
  const paintOf = (c) => c.paints[clamp(S.paints[c.id] | 0, 0, c.paints.length - 1)];
  // best times are kept per car; the original car keeps the old keys
  const bestKey = (id) => (CAR.id === 'hatch' ? id : id + '@' + CAR.id);

  // Target times per car from the test driver (node tools/sim.js cars); medals are measured against these.
  const PAR = {
    hatch: { granberget: 131.5, isjon: 131.7, kuusijarvi: 112.1, makikyla: 112.7, vinya: 117.1, oliveres: 122.2, ergrouge: 131.3, oasis: 124.7 },
    mini: { granberget: 134.1, isjon: 134.1, kuusijarvi: 116.4, makikyla: 116.8, vinya: 121.7, oliveres: 126.7, ergrouge: 136.5, oasis: 128.1 },
    p205: { granberget: 126.6, isjon: 126.7, kuusijarvi: 107.6, makikyla: 108.3, vinya: 113.7, oliveres: 119, ergrouge: 126.3, oasis: 120.1 },
    fulmine: { granberget: 131, isjon: 131.4, kuusijarvi: 110.9, makikyla: 113.4, vinya: 112.4, oliveres: 117.4, ergrouge: 130.1, oasis: 123.6 },
  };
  const par = (id) => (PAR[CAR.id] || PAR.hatch)[id];
  const MEDALS = [['Gold', 1.04, '#f2c230'], ['Silver', 1.15, '#c9ced6'], ['Bronze', 1.3, '#c27a45']];
  const medalFor = (id, t) => { for (const m of MEDALS) if (t <= par(id) * m[1]) return m; return null; };

  const fmt = (t) => {
    if (t == null || !isFinite(t)) return '–:––.––';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  };
  const fmtDelta = (d) => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2);

  // ---- renderer ----------------------------------------------------------------
  const canvas = $('gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: S.quality === 'high', powerPreference: 'high-performance' });
  } catch (e) {
    $('loading').textContent = 'This device could not start 3D graphics (WebGL).';
    $('loading').classList.remove('hidden');
    return;
  }
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 400);
  function applyQuality() {
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(dpr, S.quality === 'high' ? 1.75 : 1));
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.userData.baseFov = w < h ? 78 : 62;
    camera.updateProjectionMatrix();
    document.body.classList.toggle('portrait', w < h);
  }
  applyQuality(); resize();
  window.addEventListener('resize', resize);

  const audio = new G.Audio();
  audio.on = S.sound;
  audio.setCar(CAR.sound);

  // ---- game state --------------------------------------------------------------
  const tracks = {};
  // stages are saved by id; saves from before the rallies had an index into four old stages
  const stageIndex = (id) => Math.max(0, G.STAGES.findIndex((d) => d.id === id));
  let stageIdx = stageIndex(S.stageId);
  delete S.stage;
  const lastInRally = {};
  let T = null, world = null, car = null, carM = null, ghostM = null, fx = null, skids = null;
  let state = 'boot'; // boot | menu | countdown | racing | finished | paused | results
  let pausedFrom = null;
  let raceT = 0, countT = 0, penalty = 0, progress = 0, finishedAt = 0, finishT = 0;
  let splitTimes = [], noteIdx = 0, offT = 0, wrongT = 0, stuckT = 0, msgT = 0;
  let ghostRec = [], ghostPlay = null, recAcc = 0;
  let acc = 0, menuAng = 0, shake = 0;
  const steerState = { v: 0 };
  const vis = { pitch: 0, roll: 0, bRoll: 0, bRollV: 0, bPitch: 0, bPitchV: 0, bY: 0, bYV: 0, spinF: 0, spinR: 0, camYaw: 0, camPos: new THREE.Vector3(), camInit: false };

  function trackFor(i) {
    const def = G.STAGES[i];
    if (!tracks[def.id]) tracks[def.id] = G.buildStage(def);
    return tracks[def.id];
  }

  function loadStage(i, done) {
    $('loading').classList.remove('hidden');
    setTimeout(() => {
      if (world) {
        world.dispose();
        carM.dispose(); if (ghostM) ghostM.dispose();
        fx.dispose(); skids.dispose();
      }
      stageIdx = i; S.stageId = G.STAGES[i].id; save();
      lastInRally[G.STAGES[i].rally] = i;
      T = trackFor(i);
      world = G.buildWorld(T, S.quality);
      carM = G.buildCar(CAR, paintOf(CAR));
      world.scene.add(carM.root);
      if (carM.shadow) world.scene.add(carM.shadow);
      ghostM = G.buildCar(CAR, null, true);
      ghostM.root.visible = false;
      world.scene.add(ghostM.root);
      fx = new G.Particles(world.scene, S.quality === 'high' ? 700 : 350);
      fx.mat.uniforms.fogColor.value.setHex(world.th.fog);
      fx.mat.uniforms.fogNear.value = world.th.fogNear; fx.mat.uniforms.fogFar.value = world.th.fogFar;
      skids = new G.Skids(world.scene, S.quality === 'high' ? 1400 : 700);
      camera.far = world.th.fogFar + 40; camera.updateProjectionMatrix();
      car = new G.Car(T, CAR.phys);
      vis.camInit = false;
      placeCarVisual(0);
      $('loading').classList.add('hidden');
      if (done) done();
    }, 30);
  }

  // after a car or paint change in the menu
  function rebuildCar() {
    if (!world) return;
    world.scene.remove(carM.root); if (carM.shadow) world.scene.remove(carM.shadow);
    carM.dispose();
    carM = G.buildCar(CAR, paintOf(CAR));
    world.scene.add(carM.root); if (carM.shadow) world.scene.add(carM.shadow);
    if (ghostM.car !== CAR) {
      world.scene.remove(ghostM.root); ghostM.dispose();
      ghostM = G.buildCar(CAR, null, true);
      ghostM.root.visible = false;
      world.scene.add(ghostM.root);
    }
    car.setSpec(CAR.phys);
    audio.setCar(CAR.sound);
    placeCarVisual(0);
  }

  // ---- input -------------------------------------------------------------------
  const keys = {};
  const touch = { steer: new Map(), gas: new Set(), brake: new Set(), hb: new Set() };
  let tilt = 0, tiltSeen = false;

  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'racing' || state === 'countdown') pauseGame(); else if (state === 'paused') resumeGame(); }
    if (e.code === 'KeyC') cycleCam();
    if (e.code === 'KeyR' && state === 'racing') recover('Recovered');
    if (e.code === 'Enter' && state === 'menu') startRace();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  function bindPad(el, set) {
    const on = (e) => { e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId); set.add(e.pointerId); el.classList.add('on'); audio.init(); };
    const off = (e) => { set.delete(e.pointerId); if (!set.size) el.classList.remove('on'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  }
  bindPad($('cGas'), touch.gas); bindPad($('cBrake'), touch.brake); bindPad($('cHB'), touch.hb);
  {
    const pad = $('steerPad');
    const side = (e) => { const r = pad.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? -1 : 1; };
    const mark = () => {
      let l = false, r = false;
      for (const v of touch.steer.values()) { if (v < 0) l = true; else r = true; }
      $('sL').classList.toggle('on', l); $('sR').classList.toggle('on', r);
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture && pad.setPointerCapture(e.pointerId); touch.steer.set(e.pointerId, side(e)); mark(); audio.init(); });
    pad.addEventListener('pointermove', (e) => { if (touch.steer.has(e.pointerId)) { touch.steer.set(e.pointerId, side(e)); mark(); } });
    const off = (e) => { touch.steer.delete(e.pointerId); mark(); };
    pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off); pad.addEventListener('lostpointercapture', off);
  }
  // tilt steering (Android app): device held like a steering wheel
  addEventListener('devicemotion', (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    tiltSeen = true;
    const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
    // gravity's sideways component in screen space (Android reports the upward reaction)
    const sx = a.x * Math.cos(ang) - a.y * Math.sin(ang);
    const r = Math.asin(clamp(sx / 9.81, -1, 1));
    tilt = clamp(-r / (24 * Math.PI / 180), -1, 1);
  });

  function readInput(dt) {
    let l = keys.ArrowLeft || keys.KeyA, r = keys.ArrowRight || keys.KeyD;
    for (const v of touch.steer.values()) { if (v < 0) l = true; else r = true; }
    let want = (r ? 1 : 0) - (l ? 1 : 0);
    let steer;
    if (S.steer === 'tilt' && tiltSeen && !want) {
      steer = Math.abs(tilt) < 0.04 ? 0 : tilt;
      steerState.v += (steer - steerState.v) * (1 - Math.exp(-14 * dt));
    } else {
      // buttons: the wheel winds on gradually (slower at speed), snaps back on release
      const v = car ? car.speed : 0;
      const cur = steerState.v;
      const rate = want === 0 ? 8 : Math.sign(want) !== Math.sign(cur) && cur !== 0 ? 10 : 5 - 3.2 * clamp(v / 40, 0, 1);
      steerState.v = cur + clamp(want - cur, -rate * dt, rate * dt);
    }
    const gasKey = keys.ArrowUp || keys.KeyW || touch.gas.size > 0;
    const brake = keys.ArrowDown || keys.KeyS || touch.brake.size > 0;
    const hb = !!(keys.Space || touch.hb.size > 0);
    const gas = gasKey || (S.autoGas && !brake && !hb);
    return { steer: steerState.v, throttle: gas ? 1 : 0, brake: brake ? 1 : 0, handbrake: hb };
  }

  // ---- co-driver -----------------------------------------------------------------
  let voices = null;
  function speak(text) {
    if (!S.voice || !text) return;
    if (bridge && bridge.speak) { try { bridge.speak(text); } catch (e) { /* ignore */ } return; }
    if (!('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      if (!voices) voices = speechSynthesis.getVoices();
      const v = voices && (voices.find((x) => /en-GB/i.test(x.lang)) || voices.find((x) => /^en/i.test(x.lang)));
      if (v) u.voice = v;
      u.rate = 1.3; u.pitch = 1.0;
      if (speechSynthesis.pending) speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* speech not allowed here */ }
  }
  function stopSpeech() {
    if (bridge && bridge.stopSpeech) { try { bridge.stopSpeech(); } catch (e) { /* ignore */ } }
    else if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  }
  function vibrate(ms) {
    if (bridge && bridge.vibrate) { try { bridge.vibrate(ms); } catch (e) { /* ignore */ } return; }
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } }
  }

  // Pace-note pictogram: an arrow bent as hard as the corner
  function noteIcon(n) {
    const sw = 'fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    if (n.kind === 'crest' || n.kind === 'jump') {
      const extra = n.kind === 'jump' ? `<path d="M16 15 L24 7 L32 15" ${sw}/>` : '';
      return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 38 C14 38 16 22 24 22 C32 22 34 38 43 38" ${sw}/>${extra}</svg>`;
    }
    if (n.kind === 'finish') {
      let sq = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2 === 0) sq += `<rect x="${14 + c * 5.6}" y="${8 + r * 5}" width="5.6" height="5" fill="currentColor"/>`;
      return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 44 V7" ${sw}/>${sq}<rect x="14" y="8" width="28" height="20" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
    }
    const A = [180, 125, 105, 85, 65, 45, 28][n.grade] * Math.PI / 180;
    const R = [7, 8, 9.5, 11, 13, 17, 24][n.grade];
    const pts = [[0, 0], [0, -10]];
    let x = 0, y = -10, h = -Math.PI / 2;
    const steps = 16;
    for (let i = 0; i < steps; i++) { const ds = R * A / steps; h += n.dir * A / steps; x += Math.cos(h) * ds; y += Math.sin(h) * ds; pts.push([x, y]); }
    x += Math.cos(h) * 3; y += Math.sin(h) * 3; pts.push([x, y]);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    const sc = Math.min(32 / Math.max(maxX - minX, 1), 34 / Math.max(maxY - minY, 1), 1.6);
    const ox = 24 - ((minX + maxX) / 2) * sc, oy = 24 - ((minY + maxY) / 2) * sc;
    const P = pts.map((p) => [p[0] * sc + ox, p[1] * sc + oy]);
    const d = 'M' + P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    const e = P[P.length - 1];
    const a1 = h + 2.5, a2 = h - 2.5, L = 9;
    const head = `M${(e[0] + Math.cos(a1) * L).toFixed(1)} ${(e[1] + Math.sin(a1) * L).toFixed(1)} L${e[0].toFixed(1)} ${e[1].toFixed(1)} L${(e[0] + Math.cos(a2) * L).toFixed(1)} ${(e[1] + Math.sin(a2) * L).toFixed(1)}`;
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}" ${sw}/><path d="${head}" ${sw}/></svg>`;
  }
  const noteTitle = (n) => {
    if (n.kind !== 'corner') return n.text.toUpperCase();
    if (n.short === 'HP') return 'HAIRPIN ' + (n.dir > 0 ? 'RIGHT' : 'LEFT');
    if (n.short === 'SQ') return 'SQUARE ' + (n.dir > 0 ? 'RIGHT' : 'LEFT');
    return (n.dir > 0 ? 'RIGHT ' : 'LEFT ') + n.grade;
  };
  const noteSub = (n) => [...(n.mods || []), n.link ? (/^\d/.test(n.link) ? n.link + ' m' : n.link) : ''].filter(Boolean).join(' · ');

  let shownNote = -1;
  function updateNotes() {
    const v = car.speed;
    const callDist = clamp(45 + v * 2.8, 55, 170);
    const notes = T.notes;
    let batch = [];
    while (noteIdx < notes.length && notes[noteIdx].s - progress < callDist) { batch.push(notes[noteIdx].say); noteIdx++; }
    if (batch.length) speak(batch.join(', '));
    // card: the next note not yet driven through
    let cur = -1;
    for (let i = Math.max(0, noteIdx - 4); i < notes.length; i++) if (notes[i].sEnd > progress + 2) { cur = i; break; }
    if (cur !== shownNote) {
      shownNote = cur;
      const el = $('note');
      if (cur < 0) { el.classList.add('hidden'); return; }
      el.classList.remove('hidden');
      const n = notes[cur], nx = notes[cur + 1];
      el.innerHTML = `<div class="cur">${noteIcon(n)}<div><b>${noteTitle(n)}</b><span>${noteSub(n)}</span></div></div>` +
        (nx ? `<div class="nxt">${noteIcon(nx)}<span>${noteTitle(nx)}</span></div>` : '');
    }
    if (cur >= 0) {
      const d = notes[cur].s - progress;
      $('note').style.setProperty('--d', clamp(1 - d / 170, 0, 1).toFixed(3));
      $('note').classList.toggle('now', d < 25);
    }
  }

  // ---- HUD --------------------------------------------------------------------------
  const hud = {};
  function setText(id, t) { if (hud[id] !== t) { hud[id] = t; $(id).textContent = t; } }
  function flash(text, cls, dur) {
    const m = $('msg');
    m.textContent = text; m.className = 'msg show ' + (cls || '');
    msgT = dur || 1.6;
  }
  function updateHud(dt) {
    setText('hTime', fmt(raceT + penalty));
    setText('hSpeed', String(Math.round(car.speed * 3.6)));
    setText('hGear', car.gear === 0 ? 'R' : String(car.gear));
    const f = clamp((progress - T.startS) / (T.finishS - T.startS), 0, 1);
    $('hProg').style.width = (f * 100).toFixed(2) + '%';
    if (ghostPlay && ghostM.root.visible) {
      const q = {};
      if (T.nearest(ghostM.root.position.x, ghostM.root.position.z, q)) $('hGhost').style.left = (clamp((q.s - T.startS) / (T.finishS - T.startS), 0, 1) * 100).toFixed(2) + '%';
    }
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').classList.remove('show'); }
  }

  // ---- camera --------------------------------------------------------------------------
  const CAMS = [{ d: 6.3, h: 2.55, look: 4, lh: 1.1 }, { d: 9.6, h: 3.7, look: 6, lh: 1.2 }, null];
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  function cycleCam() { S.cam = (S.cam + 1) % 3; save(); vis.camInit = false; }
  // where on screen the menu leaves room for the car: centre and orbit distance, or null
  function showcase() {
    const menu = $('menu');
    if (menu.classList.contains('hidden')) return null;
    const W = window.innerWidth, H = window.innerHeight, portrait = W < H;
    const gar = menu.querySelector('.garage').getBoundingClientRect();
    let top = 0, left, right;
    if (portrait) {
      left = 0; right = W;
      top = $('stageInfo').getBoundingClientRect().bottom;
    } else {
      const mr = menu.querySelector('.menu-r').getBoundingClientRect();
      left = mr.left; right = mr.right;
    }
    const band = gar.top - top;
    if (band < 70) return null;
    const fov = camera.userData.baseFov || 62;
    // from this angle a car looks about half its length tall; fit it in the band
    const tall = 0.5 + 0.45 * CAR.shadow[1];
    const r = clamp((tall * H) / (2 * Math.tan((fov * Math.PI) / 360) * band * 0.8), 5.5, 16);
    return { x: (left + right) / 2, y: top + band / 2, r };
  }

  function updateCamera(dt) {
    if (camera.view && camera.view.enabled) camera.clearViewOffset();
    const base = camera.userData.baseFov || 62;
    const fov = base + clamp(car.speed * 0.22, 0, 12);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt)); camera.updateProjectionMatrix(); }
    const c = CAMS[S.cam];
    if (!c) {
      carM.root.updateMatrixWorld(true);
      camera.position.set(0, CAR.eye[0], CAR.eye[1]).applyMatrix4(carM.root.matrixWorld);
      tmpV.set(0, 1.0, 12).applyMatrix4(carM.root.matrixWorld);
      camera.lookAt(tmpV);
      carM.root.visible = false;
      return;
    }
    carM.root.visible = true;
    const velAng = Math.atan2(car.vx, car.vz);
    const target = car.speed > 4 ? car.h + wrap(velAng - car.h) * 0.6 : car.h;
    if (!vis.camInit) vis.camYaw = car.h;
    vis.camYaw += wrap(target - vis.camYaw) * (1 - Math.exp(-4.5 * dt));
    const sy = Math.sin(vis.camYaw), cy = Math.cos(vis.camYaw);
    tmpV.set(car.x - sy * c.d, car.y + c.h, car.z - cy * c.d);
    const gy = T.ground(tmpV.x, tmpV.z) + 0.9;
    if (tmpV.y < gy) tmpV.y = gy;
    if (!vis.camInit) { vis.camPos.copy(tmpV); vis.camInit = true; }
    const kx = 1 - Math.exp(-11 * dt), ky = 1 - Math.exp(-6 * dt);
    vis.camPos.x += (tmpV.x - vis.camPos.x) * kx;
    vis.camPos.z += (tmpV.z - vis.camPos.z) * kx;
    vis.camPos.y += (tmpV.y - vis.camPos.y) * ky;
    camera.position.copy(vis.camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 2.5);
    }
    tmpV2.set(car.x + sy * c.look, car.y + c.lh, car.z + cy * c.look);
    camera.lookAt(tmpV2);
  }

  // ---- car visuals ------------------------------------------------------------------
  function placeCarVisual(dt) {
    const sh = Math.sin(car.h), ch = Math.cos(car.h);
    if (!car.air || dt === 0) {
      const hf = T.ground(car.x + sh * 1.3, car.z + ch * 1.3), hb = T.ground(car.x - sh * 1.3, car.z - ch * 1.3);
      const hl = T.ground(car.x + ch * 0.8, car.z - sh * 0.8), hr = T.ground(car.x - ch * 0.8, car.z + sh * 0.8);
      const pt = -Math.atan2(hf - hb, 2.6), rt = Math.atan2(hl - hr, 1.6);
      const k = dt === 0 ? 1 : 1 - Math.exp(-14 * dt);
      vis.pitch += (pt - vis.pitch) * k; vis.roll += (rt - vis.roll) * k;
    } else {
      vis.pitch += (0.12 - vis.pitch) * (1 - Math.exp(-0.9 * dt));
    }
    // body lean: springy
    const tr = clamp(-car.aLat * 0.0075, -0.09, 0.09), tp = clamp(-car.aLong * 0.006, -0.06, 0.07);
    if (dt > 0) {
      vis.bRollV += ((tr - vis.bRoll) * 120 - vis.bRollV * 14) * dt; vis.bRoll += vis.bRollV * dt;
      vis.bPitchV += ((tp - vis.bPitch) * 110 - vis.bPitchV * 13) * dt; vis.bPitch += vis.bPitchV * dt;
      vis.bYV += ((0 - vis.bY) * 160 - vis.bYV * 12) * dt; vis.bY += vis.bYV * dt;
    }
    const m = carM;
    // suspension travel: the body rides up and down, the wheels stay on the ground
    const travel = car.air ? 0 : clamp(car.susp || 0, -0.12, 0.1);
    m.root.position.set(car.x, (car.air ? car.y : car.y - (car.susp || 0) + travel) + 0.02, car.z);
    m.root.rotation.set(vis.pitch, car.h, vis.roll, 'YXZ');
    m.body.rotation.set(vis.bPitch, 0, vis.bRoll);
    m.body.position.y = vis.bY;
    const wr = CAR.wheel.r;
    vis.spinF += (car.vf * dt) / wr;
    if (!car.hb) vis.spinR += ((car.vf + (car.wheelspin || 0) * 6 * car.throttle) * dt) / wr;
    m.wheels[0].rotation.x = m.wheels[1].rotation.x = vis.spinF;
    m.wheels[2].rotation.x = m.wheels[3].rotation.x = vis.spinR;
    const steerVis = clamp(-car.steer * 0.5 * (1 - 0.55 * clamp(car.speed / 35, 0, 1)) - (car.speed > 4 ? car.beta * 0.7 : 0), -0.6, 0.6);
    m.pivots[0].rotation.y = m.pivots[1].rotation.y = steerVis;
    for (let i = 0; i < 4; i++) m.pivots[i].position.y = wr + (car.air ? -0.08 : -travel);
    if (m.tailMat) m.tailMat.color.setHex(car.brake > 0 ? 0xff2a2a : 0x6a0c0c);
    if (m.shadow) {
      const gy = T.ground(car.x, car.z);
      const hgt = Math.max(0, car.y - gy);
      m.shadow.position.set(car.x, gy + 0.06, car.z);
      m.shadow.rotation.y = car.h;
      const s = 1 + hgt * 0.15;
      m.shadow.scale.set(s, 1, s);
      m.shadow.material.opacity = clamp(1 - hgt * 0.25, 0.2, 1);
    }
  }

  let dustAcc = [0, 0];
  const dustCol = [0, 0, 0];
  function effects(dt) {
    const sh = Math.sin(car.h), ch = Math.cos(car.h);
    const surf = car.surf;
    const sp = car.speed;
    const lin = (c) => [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
    for (let w = 0; w < 2; w++) {
      const lx = w ? -CAR.wheel.x : CAR.wheel.x, lz = CAR.wheel.zr;
      // local x is the car's left
      const x = car.x + ch * lx + sh * lz, z = car.z - sh * lx + ch * lz;
      const y = car.air ? car.y : T.ground(x, z);
      if (car.air) { skids.lift(w); continue; }
      let rate = 0, alpha = 0.55, size = 1.0;
      if (surf.loose) rate = sp > 2 ? sp * 1.1 + car.slip * 45 : 0;
      else if (car.slip > 0.35) { rate = car.slip * 40; alpha = 0.3; size = 1.1; }
      if (surf === T.offSurface && T.def.theme !== 'sweden') { rate *= 0.6; }
      // ploughing into a snowbank throws up a cloud of snow
      if (car.bank > 0.05) { rate += car.bank * 90; size = 1.4; alpha = 0.7; }
      dustAcc[w] += rate * dt * (S.quality === 'high' ? 1 : 0.6);
      // dust is lighter than the ground it comes from, so it reads against the road
      const c = surf.loose ? surf.dust : [0.9, 0.9, 0.9];
      const lift = surf.loose ? 0.45 : 0;
      dustCol[0] = c[0] + (1 - c[0]) * lift; dustCol[1] = c[1] + (1 - c[1]) * lift; dustCol[2] = c[2] + (1 - c[2]) * lift;
      while (dustAcc[w] >= 1) {
        dustAcc[w] -= 1;
        const r = () => (Math.random() - 0.5);
        fx.emit(x + r() * 0.4, y + 0.15, z + r() * 0.4,
          -car.vx * 0.12 + r() * 2.5, 0.6 + Math.random() * 1.6 + sp * 0.03, -car.vz * 0.12 + r() * 2.5,
          size + Math.random() * 0.8, 2.0 + sp * 0.07, 1.0 + Math.random() * 1.1, alpha, dustCol);
      }
      // tyre tracks
      let a = 0;
      if (surf.loose) a = 0.16 + clamp(car.slip, 0, 1) * 0.3;
      else if (car.slip > 0.3) a = clamp((car.slip - 0.3) * 0.9, 0, 0.6);
      if (a > 0.02 && sp > 1) {
        const base = surf.loose ? lin(surf.dust).map((v) => v * 0.45) : [0.02, 0.02, 0.02];
        skids.add(w, x, y + 0.035, z, -ch, sh, a, base);
      } else skids.lift(w);
    }
    fx.update(dt);
    skids.update();
  }

  // ---- race flow ----------------------------------------------------------------------
  function show(id, on) { $(id).classList.toggle('hidden', !on); }

  function startRace() {
    audio.init();
    show('menu', false); show('results', false); show('pause', false); show('settings', false);
    show('hud', true);
    car.reset(T.carS);
    steerState.v = 0;
    fx.clear(); skids.clear();
    raceT = 0; penalty = 0; progress = T.carS; splitTimes = []; noteIdx = 0; offT = 0; wrongT = 0; stuckT = 0;
    shownNote = -1; $('note').classList.add('hidden');
    ghostRec = []; recAcc = 0;
    const best = store.best[bestKey(T.def.id)];
    ghostPlay = best && best.ghost && best.ghost.length > 8 ? best.ghost : null;
    ghostM.root.visible = false;
    $('hGhost').style.display = ghostPlay ? '' : 'none';
    setText('hStage', T.def.name);
    $('hSplits').innerHTML = T.splits.map((s) => `<span style="left:${(((s - T.startS) / (T.finishS - T.startS)) * 100).toFixed(1)}%"></span>`).join('');
    $('hDelta').className = 'delta';
    $('controls').classList.toggle('tilt', S.steer === 'tilt' && tiltSeen);
    vis.camInit = false;
    countT = 3.2; state = 'countdown';
    lastBeep = 4;
    speak(T.def.name + '. ' + T.notes[0].say);
    noteIdx = 1;
  }
  let lastBeep = 4;

  function recover(why) {
    let s = progress - 6;
    car.reset(Math.max(T.carS, s));
    steerState.v = 0;
    penalty += 5;
    skids.lift(0); skids.lift(1);
    flash(why + '  +5s', 'warn', 2);
    vibrate(60);
    offT = 0; stuckT = 0; wrongT = 0;
    vis.camInit = false;
  }

  function finishRace() {
    state = 'finished';
    finishT = raceT + penalty;
    finishedAt = 0;
    flash('Finish!', 'big', 2);
    audio.beep(988, 0.5);
    speak('Stop, stop. ' + fmtSpeak(finishT));
  }
  const fmtSpeak = (t) => { const m = Math.floor(t / 60), s = (t - m * 60).toFixed(1); return (m ? m + ' minute' + (m > 1 ? 's ' : ' ') : '') + s + ' seconds'; };

  function showResults() {
    state = 'results';
    show('hud', false);
    const id = T.def.id;
    const prev = store.best[bestKey(id)];
    const isBest = !prev || finishT < prev.time;
    const medal = medalFor(id, finishT);
    if (isBest) {
      store.best[bestKey(id)] = { time: finishT, splits: splitTimes.slice(), ghost: ghostRec, medal: medal ? medal[0] : null, car: CAR.id, date: Date.now() };
      save();
    }
    const next = G.STAGES[(stageIdx + 1) % G.STAGES.length];
    const parts = ['<div class="res-l">'];
    parts.push(`<p class="kicker">${T.def.name} · ${T.surface.name} · ${CAR.name}</p>`);
    parts.push(`<div class="bigtime">${fmt(finishT)}</div>`);
    if (medal) parts.push(`<div class="medal" style="--m:${medal[2]}"><i></i>${medal[0]}</div>`);
    else parts.push(`<div class="medal none">Bronze is ${fmt(par(id) * MEDALS[2][1])}</div>`);
    parts.push(isBest ? `<p class="pb">${prev ? 'New best time, ' + fmtDelta(finishT - prev.time) : 'First time in this car on this stage'}</p>` : `<p class="pb off">${fmtDelta(finishT - prev.time)} on your best (${fmt(prev.time)})</p>`);
    parts.push('</div><div class="res-r">');
    const rows = splitTimes.map((t, k) => `<tr><td>Split ${k + 1}</td><td>${fmt(t)}</td><td>${prev && prev.splits && prev.splits[k] != null ? fmtDelta(t - prev.splits[k]) : ''}</td></tr>`);
    rows.push(`<tr><td>Penalties</td><td>${penalty ? '+' + penalty + 's' : 'None'}</td><td></td></tr>`);
    rows.push(`<tr><td>Targets</td><td colspan="2">${MEDALS.map((m) => `<span class="dot" style="--m:${m[2]}"></span>${fmt(par(id) * m[1])}`).join(' ')}</td></tr>`);
    parts.push(`<table class="splits">${rows.join('')}</table>`);
    parts.push(`<div class="actions"><button class="btn go" id="rRetry">Retry</button><button class="btn" id="rNext">Next: ${next.name}</button><button class="btn ghost" id="rMenu">Menu</button></div></div>`);
    $('resBody').innerHTML = parts.join('');
    show('results', true);
    $('rRetry').onclick = () => { show('results', false); startRace(); };
    $('rNext').onclick = () => { show('results', false); loadStage((stageIdx + 1) % G.STAGES.length, startRace); };
    $('rMenu').onclick = () => toMenu();
    renderStageList();
  }

  function pauseGame() {
    if (state !== 'racing' && state !== 'countdown') return;
    pausedFrom = state; state = 'paused';
    show('pause', true);
    audio.suspend(); stopSpeech();
  }
  function resumeGame() {
    if (state !== 'paused') return;
    show('pause', false); show('settings', false);
    state = pausedFrom; audio.resume();
  }
  function toMenu() {
    state = 'menu';
    show('hud', false); show('pause', false); show('results', false); show('settings', false);
    show('menu', true);
    audio.resume(); stopSpeech();
    car.reset(T.carS);
    fx.clear(); skids.clear();
    ghostM.root.visible = false;
    renderStageList();
  }

  // ---- main loop --------------------------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    if (!world) return;

    if (state === 'menu' || state === 'boot') {
      menuAng += dt * 0.12;
      placeCarVisual(0);
      carM.root.visible = true;
      camera.fov = camera.userData.baseFov || 62;
      // orbit the car, shown in the free space the menu leaves (above the garage card)
      const sc = showcase();
      const r = sc ? sc.r : 8.5;
      const sa = Math.sin(menuAng), ca = Math.cos(menuAng);
      camera.position.set(car.x + sa * r, car.y + 0.5 + r * 0.2, car.z + ca * r);
      const gy = T.ground(camera.position.x, camera.position.z) + 1;
      if (camera.position.y < gy) camera.position.y = gy;
      const W = window.innerWidth, H = window.innerHeight;
      if (sc) {
        camera.setViewOffset(W, H, W / 2 - sc.x, H / 2 - sc.y, W, H);
        camera.lookAt(car.x, car.y + 0.6, car.z);
      } else {
        camera.clearViewOffset();
        const portrait = W < H, side = portrait ? 0 : 3.2;
        camera.lookAt(car.x - ca * side, car.y + (portrait ? -0.6 : -0.2), car.z + sa * side);
      }
      audio.update(null, dt, false);
    } else if (state === 'countdown' || state === 'racing' || state === 'finished') {
      const inp = readInput(dt);
      if (state === 'countdown') {
        countT -= dt;
        const n = Math.ceil(countT);
        if (n < lastBeep && n > 0) { lastBeep = n; flash(String(n), 'big count', 0.9); audio.beep(520, 0.18); }
        car.rpm += ((inp.throttle ? 6500 : 1000) - car.rpm) * (1 - Math.exp(-6 * dt));
        car.throttle = inp.throttle;
        if (countT <= 0) { state = 'racing'; flash('GO!', 'big go', 0.9); audio.beep(1040, 0.35); vibrate(40); }
      } else {
        const fin = state === 'finished';
        const use = fin ? { steer: steerState.v * 0.9, throttle: 0, brake: 0.5, handbrake: false } : inp;
        if (fin) steerState.v *= 0.95;
        acc += dt;
        let impact = 0, landing = 0;
        while (acc >= DT) {
          car.step(DT, use); acc -= DT;
          impact = Math.max(impact, car.impact); landing = Math.max(landing, car.landing); car.landing = 0;
        }
        if (impact > 2) { audio.crash(impact); shake = Math.min(0.5, impact * 0.04); vibrate(Math.min(120, 20 + impact * 6)); }
        if (landing > 3) { audio.thud(landing); vis.bYV -= landing * 0.12; shake = Math.max(shake, Math.min(0.25, landing * 0.02)); if (landing > 7) vibrate(30); }
        if (!fin) {
          raceT += dt;
          // progress along the stage (no skipping big chunks)
          const q = car.q;
          if (q.ok) {
            if (q.s > progress && q.s < progress + 40) progress = q.s;
            else if (q.s > progress + 60 && car.e < 1) recover('Shortcut');
          }
          if (!q.ok || car.e > 26) { offT += dt; if (offT > 0.8) recover('Off course'); } else offT = 0;
          if (car.speed < 1.2 && (car.e > 1.5 || car.impact > 0) && !inp.throttle) stuckT += dt; else if (car.speed < 1.2 && car.e > 1.5) stuckT += dt * 0.5; else stuckT = 0;
          if (stuckT > 4) { flash('Stuck? Tap ↺ to recover', 'hint', 2.5); stuckT = -3; }
          const along = q.ok ? car.vx * q.tx + car.vz * q.tz : 0;
          if (along < -4) { wrongT += dt; if (wrongT > 1.2) { flash('Wrong way', 'warn', 1); wrongT = 0.6; } } else wrongT = 0;
          for (let k = 0; k < T.splits.length; k++) {
            if (splitTimes[k] == null && progress >= T.splits[k]) {
              const t = raceT + penalty;
              splitTimes[k] = t;
              const b = store.best[bestKey(T.def.id)];
              const d = $('hDelta');
              if (b && b.splits && b.splits[k] != null) {
                const dd = t - b.splits[k];
                d.textContent = 'Split ' + (k + 1) + '  ' + fmtDelta(dd);
                d.className = 'delta show ' + (dd < 0 ? 'up' : 'down');
              } else { d.textContent = 'Split ' + (k + 1) + '  ' + fmt(t); d.className = 'delta show'; }
              setTimeout(() => { d.className = 'delta'; }, 3500);
            }
          }
          // ghost: record and replay
          recAcc += dt;
          while (recAcc >= 0.05) {
            recAcc -= 0.05;
            ghostRec.push(Math.round(car.x * 10) / 10, Math.round(car.y * 10) / 10, Math.round(car.z * 10) / 10, Math.round(car.h * 100) / 100);
          }
          if (progress >= T.finishS) finishRace();
          updateNotes();
        } else {
          finishedAt += dt;
          if (finishedAt > 2.4 && state === 'finished') showResults();
        }
      }
      if (ghostPlay) {
        const f = raceT / 0.05, i = Math.floor(f) * 4, k = f - Math.floor(f);
        if (i + 7 < ghostPlay.length && state !== 'countdown') {
          const g = ghostPlay;
          ghostM.root.visible = true;
          ghostM.root.position.set(lerp(g[i], g[i + 4], k), lerp(g[i + 1], g[i + 5], k) + 0.02, lerp(g[i + 2], g[i + 6], k));
          ghostM.root.rotation.set(0, g[i + 3] + wrap(g[i + 7] - g[i + 3]) * k, 0);
        } else ghostM.root.visible = false;
      }
      placeCarVisual(dt);
      effects(dt);
      updateCamera(dt);
      updateHud(dt);
      audio.update(car, dt, true);
    }
    // keep the distant ridgeline centred on the camera
    const mH = world.th.fogFar * 0.42;
    world.mountains.position.set(camera.position.x, camera.position.y + mH * 0.12, camera.position.z);
    if (debugCam) debugCam(camera, world);
    renderer.render(world.scene, camera);
  }

  // ---- menus -----------------------------------------------------------------------------
  function renderStageList() {
    const cur = G.STAGES[stageIdx];
    const hexc = (n) => '#' + n.toString(16).padStart(6, '0');
    // rally tabs, then that rally's stages
    $('rallies').innerHTML = G.RALLIES.map((r) => {
      const list = G.STAGES.filter((d) => d.rally === r.id);
      const medals = list.map((d) => { const b = store.best[bestKey(d.id)]; const m = b ? medalFor(d.id, b.time) : null; return m ? `<i class="dot" style="--m:${m[2]}"></i>` : ''; }).join('');
      const on = r.id === cur.rally;
      return `<button class="rally r-${r.id}${on ? ' sel' : ''}" role="tab" aria-selected="${on}" data-r="${r.id}"><span class="flag"></span><span class="rn">${r.name}</span><span class="rm">${medals || r.sub}</span></button>`;
    }).join('');
    $('stages').innerHTML = G.STAGES.map((d, i) => {
      if (d.rally !== cur.rally) return '';
      const b = store.best[bestKey(d.id)];
      const t = trackFor(i);
      const m = b ? medalFor(d.id, b.time) : null;
      const th = G.THEMES[d.theme];
      return `<button class="stage${i === stageIdx ? ' sel' : ''}" data-i="${i}" style="--sky:${hexc(th.skyTop)};--gnd:${hexc(th.ground[0])};--rd:${hexc(th.road[0])}">
        <span class="sw"></span>
        <span class="nm">${d.name}</span>
        <span class="meta">${d.place} · ${((t.finishS - t.startS) / 1000).toFixed(1)} km</span>
        <span class="bt">${b ? fmt(b.time) : 'No time yet'}${m ? `<i class="dot" style="--m:${m[2]}"></i>` : ''}</span>
      </button>`;
    }).join('');
    const d = cur;
    const t = trackFor(stageIdx);
    const corners = t.notes.filter((n) => n.kind === 'corner');
    const hp = corners.filter((n) => n.grade === 0).length, jumps = t.notes.filter((n) => n.kind === 'jump').length;
    $('stageInfo').innerHTML = `<h2>${d.name}</h2><p>${d.blurb}</p>
      <ul class="facts"><li><b>${((t.finishS - t.startS) / 1000).toFixed(2)}</b> km</li><li><b>${corners.length}</b> corners</li><li><b>${hp}</b> hairpins</li><li><b>${jumps}</b> jumps</li><li><b>${t.surface.name}</b></li></ul>`;
  }

  function selectStage(i) {
    audio.init();
    if (i === stageIdx) return;
    stageIdx = i;
    renderStageList();
    loadStage(i);
  }
  $('stages').addEventListener('click', (e) => {
    const b = e.target.closest('.stage');
    if (b) selectStage(+b.dataset.i);
  });
  // a rally tab opens the stage you last drove there, or its first stage
  $('rallies').addEventListener('click', (e) => {
    const b = e.target.closest('.rally');
    if (!b) return;
    const r = b.dataset.r;
    if (r === G.STAGES[stageIdx].rally) return;
    const first = G.STAGES.findIndex((d) => d.rally === r);
    selectStage(lastInRally[r] != null ? lastInRally[r] : first);
  });
  // garage: car, its handling at a glance, and paint
  const col = (n) => '#' + n.toString(16).padStart(6, '0');
  function renderGarage() {
    $('carName').textContent = CAR.name;
    $('carMeta').textContent = `${CAR.drive} · ${G.CARS.indexOf(CAR) + 1} of ${G.CARS.length}`;
    $('carBlurb').textContent = CAR.blurb;
    $('carStats').innerHTML = [['Power', CAR.stats.power], ['Traction', CAR.stats.traction], ['Agility', CAR.stats.agility]]
      .map(([l, v]) => `<li>${l}<i role="img" aria-label="${l} ${v} of 10"><b style="--v:${v * 10}%"></b></i></li>`).join('');
    const sel = S.paints[CAR.id] | 0;
    $('liveries').innerHTML = CAR.paints.map((l, i) => `<button class="liv${i === sel ? ' sel' : ''}" data-i="${i}" aria-label="${l.name} paint" title="${l.name}" style="--a:${col(l.body)};--b:${col(l.roof != null ? l.roof : l.accent)}"></button>`).join('');
  }
  function pickCar(step) {
    audio.init();
    CAR = G.CARS[(G.CARS.indexOf(CAR) + step + G.CARS.length) % G.CARS.length];
    S.car = CAR.id; save();
    renderGarage(); renderStageList();
    rebuildCar();
  }
  $('carPrev').addEventListener('click', () => pickCar(-1));
  $('carNext').addEventListener('click', () => pickCar(1));
  $('liveries').addEventListener('click', (e) => {
    const b = e.target.closest('.liv'); if (!b) return;
    S.paints[CAR.id] = +b.dataset.i; save();
    for (const x of $('liveries').children) x.classList.toggle('sel', x === b);
    rebuildCar();
  });
  renderGarage();
  $('btnStart').addEventListener('click', () => { if (world && state === 'menu') startRace(); });
  $('btnPause').addEventListener('click', pauseGame);
  $('btnCam').addEventListener('click', cycleCam);
  $('btnReset').addEventListener('click', () => { if (state === 'racing') recover('Recovered'); });
  $('btnResume').addEventListener('click', resumeGame);
  $('btnRestart').addEventListener('click', () => { show('pause', false); audio.resume(); startRace(); });
  $('btnQuit').addEventListener('click', toMenu);

  // settings
  const SETS = [
    { key: 'steer', label: 'Steering', opts: [['buttons', 'Buttons'], ['tilt', 'Tilt']], only: () => !!bridge || tiltSeen },
    { key: 'autoGas', label: 'Auto-accelerate', opts: [[false, 'Off'], [true, 'On']] },
    { key: 'voice', label: 'Co-driver voice', opts: [[true, 'On'], [false, 'Off']] },
    { key: 'sound', label: 'Sound', opts: [[true, 'On'], [false, 'Off']] },
    { key: 'cam', label: 'Camera', opts: [[0, 'Chase'], [1, 'Far'], [2, 'Bonnet']] },
    { key: 'quality', label: 'Graphics', opts: [['high', 'High'], ['low', 'Low']] },
  ];
  function renderSettings() {
    $('setList').innerHTML = SETS.filter((s) => !s.only || s.only()).map((s) =>
      `<div class="set"><span>${s.label}</span><div class="seg">${s.opts.map(([v, l], k) => `<button data-k="${s.key}" data-o="${k}" class="${S[s.key] === v ? 'sel' : ''}">${l}</button>`).join('')}</div></div>`).join('');
  }
  $('setList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const s = SETS.find((x) => x.key === b.dataset.k);
    const v = s.opts[+b.dataset.o][0];
    S[s.key] = v; save();
    if (s.key === 'sound') audio.setEnabled(v);
    if (s.key === 'quality') { applyQuality(); resize(); }
    if (s.key === 'voice' && !v) stopSpeech();
    if (s.key === 'cam') vis.camInit = false;
    renderSettings();
  });
  const openSettings = () => { renderSettings(); show('settings', true); };
  $('btnSettings').addEventListener('click', openSettings);
  $('btnSettings2').addEventListener('click', openSettings);
  $('btnSetClose').addEventListener('click', () => show('settings', false));

  // full screen (browser only; the Android app is already full screen)
  if (bridge || !document.fullscreenEnabled) $('btnFull').classList.add('hidden');
  $('btnFull').addEventListener('click', () => {
    audio.init();
    const el = document.documentElement;
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    if (el.requestFullscreen) el.requestFullscreen().then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
  });
  document.body.classList.toggle('app', !!bridge);

  // pause when the app goes to the background
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); audio.suspend(); } else if (state !== 'paused') audio.resume(); });
  window.onAndroidPause = () => { pauseGame(); audio.suspend(); };
  // Android back button: return true if handled
  window.onAndroidBack = () => {
    if (!$('settings').classList.contains('hidden')) { show('settings', false); return true; }
    if (state === 'racing' || state === 'countdown') { pauseGame(); return true; }
    if (state === 'paused') { resumeGame(); return true; }
    if (state === 'results' || state === 'finished') { toMenu(); return true; }
    return false;
  };

  // reloads (e.g. a new version of the page) keep the selected stage
  if (window.claude && window.claude.hot) window.claude.hot.snapshot(() => ({ stageId: G.STAGES[stageIdx].id }));

  function boot(data) {
    if (data && data.stageId) stageIdx = stageIndex(data.stageId);
    renderStageList();
    loadStage(stageIdx, () => { state = 'menu'; show('menu', true); });
    requestAnimationFrame(frame);
  }
  const fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('italic 800 40px "Barlow Condensed"'), document.fonts.load('600 16px "Barlow Condensed"')]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
  });

  // test hook
  let debugCam = null; // tests can take over the camera
  G.debug = { set cam(f) { debugCam = f; }, get stageIdx() { return stageIdx; }, get state() { return state; }, get car() { return car; }, get CAR() { return CAR; }, pickCar, get fx() { return fx; }, get S() { return S; }, get T() { return T; }, get progress() { return progress; }, startRace, keys, touch };
})(PR);
