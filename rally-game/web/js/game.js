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
  const keyFor = (id, c) => (c.id === 'hatch' ? id : id + '@' + c.id);
  const bestKey = (id) => keyFor(id, CAR);

  // career, the rally in progress and the menu's choices
  store.career = Object.assign(G.newCareer(), store.career || {});
  const career = store.career;
  let run = store.run && store.run.stages && store.run.field ? store.run : null;
  store.run = run;
  if (!['stage', 'rally', 'custom'].includes(S.mode)) S.mode = 'stage';
  if (!G.RALLIES.some((r) => r.id === S.rally)) S.rally = G.RALLIES[0].id;
  S.custom = Array.isArray(S.custom) ? S.custom.filter((id) => G.STAGES.some((d) => d.id === id)).slice(0, 5) : [];
  if (!G.DIFFICULTY[S.diff]) S.diff = 'normal';
  S.allCars = !!S.allCars;
  S.lastCar = S.lastCar || {};
  const isOpen = (c) => G.classOpen(career, c.cls, S.allCars);
  const clsName = (id) => G.classById(id).name;
  let raceRun = null; // the rally this race belongs to, or null for a single stage
  store.ach = store.ach || {};
  store.stats = Object.assign({ km: 0, maxAir: 0, maxKmh: 0 }, store.stats || {});
  const stats = store.stats;
  let airRun = 0, achT = 0, liveDirty = false;

  // Target times per car and stage from the test driver (pars.js, made by node tools/sim.js cars)
  const par = (id) => G.parFor(CAR.id, id);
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
    // in a rally, starting a stage again (restart, or after quitting mid-stage) costs 10 s
    let restarted = false;
    if (raceRun) {
      raceRun.pen = raceRun.pen || [];
      if (raceRun.inStage) { raceRun.pen[raceRun.idx] = (raceRun.pen[raceRun.idx] || 0) + 10; restarted = true; raceRun.dirty = true; }
      raceRun.inStage = true; save();
      penalty = raceRun.pen[raceRun.idx] || 0;
    }
    shownNote = -1; $('note').classList.add('hidden');
    ghostRec = []; recAcc = 0;
    const best = store.best[bestKey(T.def.id)];
    ghostPlay = best && best.ghost && best.ghost.length > 8 ? best.ghost : null;
    ghostM.root.visible = false;
    $('hGhost').style.display = ghostPlay ? '' : 'none';
    setText('hStage', raceRun ? `SS${raceRun.idx + 1} · ${T.def.name}` : T.def.name);
    if (restarted) setTimeout(() => { if (state === 'countdown') flash('Restart  +10s', 'warn', 1.6); }, 400);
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
    if (raceRun) raceRun.dirty = true;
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
    // stats and achievements for this finish
    stats.km += (T.finishS - T.startS) / 1000;
    const ev = { stage: { penalty } };
    if (raceRun) { showRallyResults(medal, ev); awardAch(ev); return; }
    const next = G.STAGES[(stageIdx + 1) % G.STAGES.length];
    const parts = ['<div class="res-l">'];
    parts.push(`<p class="kicker">${T.def.name} · ${T.surface.name} · ${CAR.name}</p>`);
    parts.push(`<div class="bigtime">${fmt(finishT)}</div>`);
    if (medal) parts.push(`<div class="medal" style="--m:${medal[2]}"><i></i>${medal[0]}</div>`);
    else parts.push(`<div class="medal none">Bronze is ${fmt(par(id) * MEDALS[2][1])}</div>`);
    parts.push(isBest ? `<p class="pb">${prev ? 'New best time, ' + fmtDelta(finishT - prev.time) : 'First time in this car on this stage'}</p>` : `<p class="pb off">${fmtDelta(finishT - prev.time)} on your best (${fmt(prev.time)})</p>`);
    const rows = splitTimes.map((t, k) => `<tr><td>Split ${k + 1}</td><td>${fmt(t)}</td><td>${prev && prev.splits && prev.splits[k] != null ? fmtDelta(t - prev.splits[k]) : ''}</td></tr>`);
    rows.push(`<tr><td>Penalties</td><td>${penalty ? '+' + penalty + 's' : 'None'}</td><td></td></tr>`);
    rows.push(`<tr><td>Targets</td><td colspan="2">${MEDALS.map((m) => `<span class="dot" style="--m:${m[2]}"></span>${fmt(par(id) * m[1])}`).join(' ')}</td></tr>`);
    parts.push(`<table class="splits">${rows.join('')}</table>`);
    parts.push('</div><div class="res-r">');
    parts.push(`<h3 class="bh">${clsName(CAR.cls)} class · ${T.def.name}</h3>${boardTable(classBoard(id), 6, finishT)}`);
    parts.push(`<div class="actions"><button class="btn go" id="rRetry">Retry</button><button class="btn" id="rNext">Next: ${next.name}</button><button class="btn ghost" id="rMenu">Menu</button></div></div>`);
    $('resBody').innerHTML = parts.join('');
    show('results', true);
    awardAch(ev);
    $('rRetry').onclick = () => { show('results', false); startRace(); };
    $('rNext').onclick = () => { show('results', false); loadStage((stageIdx + 1) % G.STAGES.length, startRace); };
    $('rMenu').onclick = () => toMenu();
  }

  // a stage of a rally is done: the stage order, the standings, and at the end the XP
  function showRallyResults(medal, ev) {
    const r = raceRun;
    r.times.push(finishT); r.inStage = false; r.idx++;
    const k = r.times.length - 1, nSt = r.stages.length;
    const entries = G.runEntries(r, 'You');
    const sOrd = G.stageOrder(entries, k);
    const sPos = sOrd.findIndex((e) => e.you) + 1;
    const overall = G.standings(entries);
    const oPos = overall.findIndex((e) => e.you) + 1;
    const last = r.idx >= nSt;
    let xp = null, opened = [];
    if (last) {
      let wins = 0;
      for (let j = 0; j < nSt; j++) if (G.stageOrder(entries, j)[0].you) wins++;
      xp = G.rallyXP(oPos, nSt, wins);
      xp.wins_n = wins;
      opened = G.recordRally(career, r.key, r.cls, oPos, xp.total);
      ev.rally = { pos: oPos, n: nSt, wins, key: r.key, diff: r.diff, dirty: !!r.dirty, worst: r.worst || 0 };
      store.run = run = null;
    } else r.worst = Math.max(r.worst || 0, oPos);
    save();
    const parts = ['<div class="res-l">'];
    if (!last) {
      parts.push(`<p class="kicker">${r.name} · Stage ${k + 1} of ${nSt} · ${CAR.name}</p><h2>${T.def.name}</h2>`);
      parts.push(`<div class="bigtime">${fmt(finishT)}</div>`);
      parts.push(`<p class="pos">${ordinal(sPos)} fastest${sPos > 1 ? `, ${fmtDelta(finishT - sOrd[0].times[k])} to ${sOrd[0].name}` : ''}</p>`);
      if (medal) parts.push(`<div class="medal" style="--m:${medal[2]}"><i></i>${medal[0]}</div>`);
      if (r.pen && r.pen[k]) parts.push(`<p class="pb off">Includes ${r.pen[k]} s for restarts</p>`);
      const lead = overall[0];
      parts.push(`<p class="pos big">${ordinal(oPos)} overall${oPos > 1 ? `, ${fmtDelta(overall[oPos - 1].total - lead.total)}` : `, ${fmtDelta(overall[1].total - lead.total).replace('+', '')} ahead`}</p>`);
      const trouble = entries.filter((e) => e.trouble[k]).map((e) => `${e.name}: ${e.trouble[k]}`);
      if (trouble.length) parts.push(`<p class="kicker">${trouble.join(' · ')}</p>`);
    } else {
      parts.push(`<p class="kicker">${r.name} · Final classification · ${CAR.name}</p>`);
      parts.push(`<div class="bigtime">${ordinal(oPos)}</div><p class="pos">${fmt(overall[oPos - 1].total)} over ${nSt} stages${oPos > 1 ? `, ${fmtDelta(overall[oPos - 1].total - overall[0].total)} to the winner` : ''}</p>`);
      if (oPos <= 3) parts.push(`<div class="medal" style="--m:${MEDALS[oPos - 1][2]}"><i></i>${['Winner', 'Second', 'Third'][oPos - 1]}</div>`);
      parts.push(`<table class="splits"><tr><td>${ordinal(oPos)} place</td><td>+${xp.place} XP</td></tr>` +
        (xp.wins ? `<tr><td>Fastest on ${xp.wins_n} stage${xp.wins_n > 1 ? 's' : ''}</td><td>+${xp.wins} XP</td></tr>` : '') +
        `<tr><td>Career</td><td><b>${career.xp} XP</b></td></tr></table>`);
      for (const e of opened) parts.push(`<p class="unlock">${clsName(e)} cars unlocked: ${G.carsInClass(e).map((c) => c.name).join(', ')}</p>`);
      const n = G.nextNeeds(career);
      if (n && !opened.length) parts.push(`<p class="kicker">Next: ${clsName(n.era)} at ${n.xp} XP${n.xpOk ? ' (done)' : ''} and a podium in a ${clsName(n.podiumIn)} rally${n.podiumOk ? ' (done)' : ''}</p>`);
    }
    parts.push('</div><div class="res-r">');
    parts.push(`<h3 class="bh">${last ? 'Final' : 'Overall'} · ${clsName(r.cls)} class</h3>${standingsTable(overall, 6)}`);
    const nextId = !last ? r.stages[r.idx] : null;
    parts.push(`<div class="actions">${last ? '<button class="btn go" id="rMenu">Done</button>' : `<button class="btn go" id="rNext">Next: ${G.STAGES[stageIndex(nextId)].name}</button><button class="btn ghost" id="rMenu">Menu</button>`}</div></div>`);
    $('resBody').innerHTML = parts.join('');
    show('results', true);
    if (!last) $('rNext').onclick = () => { show('results', false); startRallyStage(); };
    $('rMenu').onclick = () => toMenu();
  }
  const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const carShort = (id) => G.carById(id).name;
  function standingsTable(order, max) {
    const me = order.findIndex((e) => e.you);
    const lead = order[0].total;
    const row = (e, i) => `<tr class="${e.you ? 'you' : ''}"><td>${i + 1}</td><td><b>${e.you ? 'You' : e.name}</b><small>${carShort(e.car)}</small></td><td>${fmt(e.total)}</td><td>${i ? fmtDelta(e.total - lead) : ''}</td></tr>`;
    const rows = order.slice(0, max).map(row);
    if (me >= max) rows.push(row(order[me], me));
    return `<table class="standings">${rows.join('')}</table>`;
  }
  // a class leaderboard for one stage: the crews' best times and yours in each car of the class
  function classBoard(stageId) {
    const rows = G.makeField(CAR.cls, 0).map((c) => ({ name: c.name, car: c.car, time: G.crewTime(c, stageId, S.diff) }));
    for (const c of G.carsInClass(CAR.cls)) { const b = store.best[keyFor(stageId, c)]; if (b) rows.push({ name: 'You', you: true, car: c.id, time: b.time, cur: c === CAR }); }
    return rows.sort((a, b) => a.time - b.time);
  }
  function boardTable(rows, max, mark) {
    const row = (e, i) => `<tr class="${e.you ? 'you' : ''}${e.you && e.cur && mark != null && Math.abs(e.time - mark) < 1e-6 ? ' now' : ''}"><td>${i + 1}</td><td><b>${e.name}</b><small>${carShort(e.car)}</small></td><td>${fmt(e.time)}</td></tr>`;
    const out = rows.slice(0, max).map(row);
    const me = rows.findIndex((e) => e.you && e.cur);
    if (me >= max) out.push(row(rows[me], me));
    return `<table class="standings">${out.join('')}</table>`;
  }

  function pauseGame() {
    if (state !== 'racing' && state !== 'countdown') return;
    pausedFrom = state; state = 'paused';
    $('btnRestart').textContent = raceRun ? 'Restart stage (+10 s)' : 'Restart stage';
    $('btnQuit').textContent = raceRun ? 'Quit to menu (rally is saved)' : 'Quit to menu';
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
    raceRun = null;
    show('hud', false); show('pause', false); show('results', false); show('settings', false);
    show('menu', true);
    audio.resume(); stopSpeech();
    car.reset(T.carS);
    fx.clear(); skids.clear();
    ghostM.root.visible = false;
    renderGarage(); renderMenu();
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
          // longest jump and top speed, for the achievements
          if (car.air) airRun += car.speed * dt;
          else if (airRun > 0) { if (airRun > stats.maxAir) { stats.maxAir = airRun; liveDirty = true; } airRun = 0; }
          if (car.speed * 3.6 > stats.maxKmh + 0.5) { stats.maxKmh = car.speed * 3.6; liveDirty = true; }
          achT -= dt;
          if (liveDirty && achT <= 0) { achT = 0.5; liveDirty = false; awardAch({}, true); }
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
  const hexc = (n) => '#' + n.toString(16).padStart(6, '0');
  const kmOf = (id) => { const t = trackFor(stageIndex(id)); return (t.finishS - t.startS) / 1000; };
  const rallyName = (r) => 'Rally ' + r.name;
  const rallyById = (id) => G.RALLIES.find((r) => r.id === id) || G.RALLIES[0];
  const stagesOf = (rid) => G.STAGES.filter((d) => d.rally === rid).map((d) => d.id);

  function renderMenu() {
    for (const b of $('modes').children) { const on = b.dataset.m === S.mode; b.classList.toggle('sel', on); b.setAttribute('aria-selected', on); }
    renderCareer();
    if (S.mode === 'stage') renderStageList();
    else if (run) renderRunPanel();
    else if (S.mode === 'rally') renderRallyMode();
    else renderCustom();
    $('garage').classList.toggle('fixed', !!run && S.mode !== 'stage');
    renderStart();
  }

  const TROPHY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1.2 1.8A5 5 0 0 1 7 9zm10 0v2c0 .3 0 .5-.2.8A2 2 0 0 0 18 8V7z"/></svg>';
  function renderCareer() {
    const n = G.nextNeeds(career);
    const got = G.ACHIEVEMENTS.filter((a) => store.ach[a.id]).length;
    const btn = `<button id="btnAch" class="achbtn" aria-label="Achievements, ${got} of ${G.ACHIEVEMENTS.length}">${TROPHY}<span>${got}/${G.ACHIEVEMENTS.length}</span></button>`;
    if (!n) {
      const ny = career.unlocked.includes('special');
      $('career').innerHTML = `<b>${career.xp} XP</b><span>Every era is open${ny ? ' · Newey Special unlocked' : ' · next: the Newey Special'}</span>${btn}`;
      return;
    }
    const from = G.XP_NEED[n.podiumIn] || 0;
    const f = clamp((career.xp - from) / (n.xp - from), 0, 1);
    $('career').innerHTML = `<b>${career.xp} XP</b><span>Next era: <em>${clsName(n.era)}</em> · ${n.xp} XP${n.xpOk ? ' ✓' : ''} · podium in a ${clsName(n.podiumIn)} rally${n.podiumOk ? ' ✓' : ''}</span>${btn}<i><s style="width:${(f * 100).toFixed(1)}%"></s></i>`;
  }
  $('career').addEventListener('click', (e) => { if (e.target.closest('#btnAch')) openAch(); });

  // ---- achievements ------------------------------------------------------------------------
  const achCtx = (ev) => ({ store, career, st: stats, ev: ev || {} });
  // check, record and announce; also opens the Newey Special when everything is done
  function awardAch(ev, liveOnly) {
    const got = G.checkAchievements(achCtx(ev), liveOnly);
    let newey = false;
    if (!career.unlocked.includes('special') && G.neweyNeeds(achCtx(ev)).ok) { career.unlocked.push('special'); newey = true; }
    save();
    if (!got.length && !newey) return;
    if (got.length > 4) toast(`${got.length} achievements unlocked`, G.TIERS[Math.max(...got.map((a) => a.tier))]);
    else for (const a of got) toast(a.name, G.TIERS[a.tier], a.text);
    if (newey) toast('Newey Special unlocked!', { name: 'Garage', col: '#14b8a6' }, 'The one-off is in the garage, in the ★ class.');
    vibrate(40);
    if (state === 'menu') { renderGarage(); renderMenu(); }
  }
  let toastQ = Promise.resolve();
  function toast(title, tier, sub) {
    toastQ = toastQ.then(() => new Promise((done) => {
      const el = document.createElement('div');
      el.className = 'toast';
      el.style.setProperty('--t', tier.col);
      el.innerHTML = `<i>${TROPHY}</i><div><small>${tier.name === 'Garage' ? 'Unlocked' : 'Achievement · ' + tier.name}</small><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
      $('toasts').appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));
      audio.beep(1320, 0.12);
      setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2800);
      setTimeout(done, 900);
    }));
  }
  function openAch() {
    audio.init();
    const c = achCtx();
    const got = G.ACHIEVEMENTS.filter((a) => store.ach[a.id]).length;
    $('achCount').textContent = `${got} of ${G.ACHIEVEMENTS.length}`;
    const ny = G.neweyNeeds(c), open = career.unlocked.includes('special');
    $('achNewey').innerHTML = open ? '<b>Newey Special unlocked.</b> Find it in the garage, in the ★ class.' :
      `<b>Newey Special:</b> win a rally in all four countries (${ny.wins}/4), open every era (${ny.eras}/${G.ERAS.length}) and earn every achievement (${ny.ach}/${G.ACHIEVEMENTS.length}).`;
    const date = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    $('achList').innerHTML = G.TIERS.map((t, k) => `<h3 class="ach-tier" style="--t:${t.col}">${t.name}</h3>` +
      G.ACHIEVEMENTS.filter((a) => a.tier === k).map((a) => {
        const have = store.ach[a.id];
        const side = have ? date(have) : a.prog ? G.achProgressText(a.prog(c)) : '';
        return `<div class="ach${have ? ' got' : ''}" style="--t:${t.col}"><i>${TROPHY}</i><div><b>${a.name}</b><span>${a.text}</span></div><em>${side}</em></div>`;
      }).join('')).join('');
    show('achs', true);
    $('achList').scrollTop = 0;
  }
  $('btnAchClose').addEventListener('click', () => show('achs', false));

  function renderRallyTabs() {
    const cur = S.mode === 'stage' ? G.STAGES[stageIdx].rally : S.rally;
    $('rallies').classList.toggle('hidden', S.mode === 'custom' || (!!run && S.mode !== 'stage'));
    $('rallies').innerHTML = G.RALLIES.map((r) => {
      let sub = r.sub;
      if (S.mode === 'stage') {
        const medals = G.STAGES.filter((d) => d.rally === r.id).map((d) => { const b = store.best[bestKey(d.id)]; const m = b ? medalFor(d.id, b.time) : null; return m ? `<i class="dot" style="--m:${m[2]}"></i>` : ''; }).join('');
        if (medals) sub = medals;
      } else {
        const b = career.best[r.id + '@' + CAR.cls];
        if (b) sub = `Best ${ordinal(b)}`;
      }
      const on = r.id === cur;
      return `<button class="rally r-${r.id}${on ? ' sel' : ''}" role="tab" aria-selected="${on}" data-r="${r.id}"><span class="flag"></span><span class="rn">${r.name}</span><span class="rm">${sub}</span></button>`;
    }).join('');
  }

  // single stage: the rally's four stages, then facts and the class leaderboard
  function renderStageList() {
    renderRallyTabs();
    const cur = G.STAGES[stageIdx];
    $('stages').className = 'stages';
    $('stages').innerHTML = G.STAGES.map((d, i) => {
      if (d.rally !== cur.rally) return '';
      const b = store.best[bestKey(d.id)];
      const m = b ? medalFor(d.id, b.time) : null;
      const th = G.THEMES[d.theme];
      return `<button class="stage${i === stageIdx ? ' sel' : ''}" data-i="${i}" style="--sky:${hexc(th.skyTop)};--gnd:${hexc(th.ground[0])};--rd:${hexc(th.road[0])}">
        <span class="sw"></span>
        <span class="nm">${d.name}</span>
        <span class="meta">${d.place} · ${kmOf(d.id).toFixed(1)} km</span>
        <span class="bt">${b ? fmt(b.time) : 'No time yet'}${m ? `<i class="dot" style="--m:${m[2]}"></i>` : ''}</span>
      </button>`;
    }).join('');
    const t = trackFor(stageIdx);
    const corners = t.notes.filter((n) => n.kind === 'corner');
    const hp = corners.filter((n) => n.grade === 0).length, jumps = t.notes.filter((n) => n.kind === 'jump').length;
    const board = classBoard(cur.id);
    const me = board.findIndex((e) => e.you && e.cur);
    const lead = board[0];
    $('stageInfo').innerHTML = `<h2>${cur.name}</h2><p>${cur.blurb}</p>
      <ul class="facts"><li><b>${kmOf(cur.id).toFixed(2)}</b> km</li><li><b>${corners.length}</b> corners</li><li><b>${hp}</b> hairpins</li><li><b>${jumps}</b> jumps</li><li><b>${t.surface.name}</b></li></ul>
      <p class="boardline">${clsName(CAR.cls)} class: ${me >= 0 ? `you are <b>${ordinal(me + 1)}</b> of ${board.length}` : 'no time in this car yet'} · fastest ${lead.you ? 'you' : lead.name}, ${fmt(lead.time)}</p>`;
  }

  // rally: pick a country; its four stages in order
  function renderRallyMode() {
    renderRallyTabs();
    const r = rallyById(S.rally), ids = stagesOf(r.id);
    $('stages').className = 'rlist';
    $('stages').innerHTML = ids.map((id, k) => {
      const d = G.STAGES[stageIndex(id)];
      return `<button class="rrow${stageIndex(id) === stageIdx ? ' sel' : ''}" data-i="${stageIndex(id)}"><span class="no">SS${k + 1}</span><span class="nm">${d.name}</span><span class="meta">${d.place} · ${kmOf(id).toFixed(1)} km</span></button>`;
    }).join('');
    const total = ids.reduce((a, id) => a + kmOf(id), 0);
    const best = career.best[r.id + '@' + CAR.cls];
    $('stageInfo').innerHTML = `<h2>${rallyName(r)}</h2><p>${r.sub} · ${ids.length} stages · ${total.toFixed(1)} km. You and nine other crews in ${clsName(CAR.cls)} cars; the lowest total time wins.</p>
      <p class="boardline">${best ? `Your best here in the ${clsName(CAR.cls)} class: <b>${ordinal(best)}</b>` : `Finish in the top three for a podium. XP for every finish.`}</p>`;
  }

  // custom rally: tap three to five stages, in the order to drive them
  function renderCustom() {
    $('rallies').classList.add('hidden');
    $('stages').className = 'cgrid';
    $('stages').innerHTML = G.RALLIES.map((r) => `<div class="ccol"><span class="ch r-${r.id}"><span class="flag"></span>${r.name}</span>` +
      stagesOf(r.id).map((id) => {
        const n = S.custom.indexOf(id);
        return `<button class="chip${n >= 0 ? ' on' : ''}${stageIndex(id) === stageIdx ? ' sel' : ''}" data-id="${id}" aria-pressed="${n >= 0}"><span class="no">${n >= 0 ? n + 1 : ''}</span><span class="nm">${G.STAGES[stageIndex(id)].name}</span></button>`;
      }).join('') + '</div>').join('');
    const total = S.custom.reduce((a, id) => a + kmOf(id), 0);
    $('stageInfo').innerHTML = `<h2>Custom rally</h2><p>${S.custom.length ? S.custom.map((id, k) => `${k + 1}. ${G.STAGES[stageIndex(id)].name}`).join(' · ') : 'Tap 3 to 5 stages from any country, in the order you want to drive them.'}</p>
      <p class="boardline">${S.custom.length} of 5 stages · ${total.toFixed(1)} km${S.custom.length ? ' · <button class="link" id="cClear">Clear</button>' : ''}</p>`;
  }

  // a rally in progress: where you are, and retire
  function renderRunPanel() {
    renderRallyTabs();
    const entries = G.runEntries(run, 'You');
    const ord = G.standings(entries), me = ord.findIndex((e) => e.you);
    $('stages').className = 'rlist';
    $('stages').innerHTML = run.stages.map((id, k) => {
      const d = G.STAGES[stageIndex(id)];
      const done = k < run.times.length;
      return `<button class="rrow${k === run.idx ? ' sel' : ''}${done ? ' done' : ''}" data-i="${stageIndex(id)}"><span class="no">SS${k + 1}</span><span class="nm">${d.name}</span><span class="meta">${done ? fmt(run.times[k]) : k === run.idx ? 'Next' : kmOf(id).toFixed(1) + ' km'}</span></button>`;
    }).join('');
    const car = G.carById(run.car);
    const pos = run.times.length ? `You are <b>${ordinal(me + 1)}</b> overall${me ? `, ${fmtDelta(ord[me].total - ord[0].total)}` : ''}.` : 'No stages driven yet.';
    $('stageInfo').innerHTML = `<h2>${run.name}</h2><p>In progress in the ${car.name} (${clsName(run.cls)} class). ${pos}${run.inStage ? ' Stage ' + (run.idx + 1) + ' was left unfinished: starting it again costs 10 s.' : ''}</p>
      <p class="boardline"><button class="link" id="btnRetire">Retire from this rally</button></p>`;
  }

  function renderStart() {
    const b = $('btnStart');
    let txt, ok = true;
    if (S.mode === 'stage') txt = 'Start stage';
    else if (run) txt = `Continue: SS${run.idx + 1}`;
    else if (S.mode === 'rally') txt = 'Start rally';
    else {
      const n = S.custom.length;
      ok = n >= 3;
      txt = ok ? 'Start custom rally' : `Pick ${3 - n} more stage${3 - n > 1 ? 's' : ''}`;
    }
    if ((S.mode === 'stage' || !run) && !isOpen(CAR)) { ok = false; txt = 'Car locked'; }
    b.textContent = txt; b.disabled = !ok;
  }

  function selectStage(i) {
    audio.init();
    if (i === stageIdx) return;
    stageIdx = i;
    renderMenu();
    loadStage(i);
  }
  $('stages').addEventListener('click', (e) => {
    const b = e.target.closest('.stage,.rrow');
    if (b) { selectStage(+b.dataset.i); return; }
    const c = e.target.closest('.chip');
    if (c) {
      const id = c.dataset.id, n = S.custom.indexOf(id);
      if (n >= 0) S.custom.splice(n, 1);
      else if (S.custom.length < 5) S.custom.push(id);
      else { flashMenu('Five stages at most'); }
      save();
      if (stageIndex(id) !== stageIdx) selectStage(stageIndex(id)); else renderMenu();
    }
  });
  $('stageInfo').addEventListener('click', (e) => {
    if (e.target.id === 'cClear') { S.custom = []; save(); renderMenu(); }
    if (e.target.id === 'btnRetire') {
      if (e.target.dataset.sure) { store.run = run = null; save(); renderMenu(); renderGarage(); }
      else { e.target.dataset.sure = '1'; e.target.textContent = 'Tap again to retire'; }
    }
  });
  let menuMsgT = 0;
  function flashMenu(t) { const el = $('menuMsg'); el.textContent = t; el.classList.add('show'); clearTimeout(menuMsgT); menuMsgT = setTimeout(() => el.classList.remove('show'), 1800); }
  // a rally tab: in stage mode it opens the stage you last drove there; in rally mode it picks the rally
  $('rallies').addEventListener('click', (e) => {
    const b = e.target.closest('.rally');
    if (!b) return;
    const r = b.dataset.r;
    if (S.mode === 'rally') {
      S.rally = r; save();
      const first = stageIndex(stagesOf(r)[0]);
      if (first !== stageIdx) selectStage(first); else renderMenu();
      return;
    }
    if (r === G.STAGES[stageIdx].rally) return;
    const first = G.STAGES.findIndex((d) => d.rally === r);
    selectStage(lastInRally[r] != null ? lastInRally[r] : first);
  });
  $('modes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]');
    if (!b || b.dataset.m === S.mode) return;
    audio.init();
    S.mode = b.dataset.m; save();
    // a rally in progress shows its car
    if (S.mode !== 'stage' && run && CAR.id !== run.car) setCar(G.carById(run.car));
    if (S.mode === 'rally' && !run && G.STAGES[stageIdx].rally !== S.rally) { S.rally = G.STAGES[stageIdx].rally; save(); }
    renderMenu();
  });

  // garage: class, car, its handling at a glance, and paint
  const col = (n) => '#' + n.toString(16).padStart(6, '0');
  function lockText(cls) {
    if (cls === 'special') {
      const ny = G.neweyNeeds(achCtx());
      return `Locked. Win a rally in all four countries (${ny.wins}/4), open every era (${ny.eras}/${G.ERAS.length}) and earn every achievement (${ny.ach}/${G.ACHIEVEMENTS.length}).`;
    }
    const k = G.ERAS.indexOf(cls), prev = G.ERAS[k - 1];
    return `Locked. The ${clsName(cls)} cars open at ${G.XP_NEED[cls]} XP with a podium in a ${clsName(prev)} rally.`;
  }
  function renderGarage() {
    const ok = isOpen(CAR);
    $('classes').innerHTML = G.CLASSES.map((c) => {
      const o = G.classOpen(career, c.id, S.allCars);
      const lk = o ? '' : '<svg class="lk" viewBox="0 0 10 12" aria-hidden="true"><path d="M2.6 5.2V3.6a2.4 2.4 0 0 1 4.8 0v1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="1" y="5" width="8" height="6.6" rx="1.2" fill="currentColor"/></svg>';
      return `<button class="cls${c.id === CAR.cls ? ' sel' : ''}${o ? '' : ' locked'}" data-c="${c.id}" aria-label="${c.name}${o ? '' : ', locked'}" title="${c.long}">${lk}${c.short}</button>`;
    }).join('');
    $('carName').textContent = CAR.name;
    $('carMeta').textContent = `${clsName(CAR.cls)} · ${CAR.drive} · ${CAR.year}`;
    $('carBlurb').textContent = ok ? CAR.blurb : lockText(CAR.cls);
    $('garage').classList.toggle('locked', !ok);
    $('carStats').innerHTML = [['Power', CAR.stats.power], ['Traction', CAR.stats.traction], ['Agility', CAR.stats.agility]]
      .map(([l, v]) => `<li>${l}<i role="img" aria-label="${l} ${v} of 10"><b style="--v:${v * 10}%"></b></i></li>`).join('');
    const sel = S.paints[CAR.id] | 0;
    $('liveries').innerHTML = CAR.paints.map((l, i) => `<button class="liv${i === sel ? ' sel' : ''}" data-i="${i}" aria-label="${l.name} paint" title="${l.name}" style="--a:${col(l.body)};--b:${col(l.roof != null ? l.roof : l.accent)}"></button>`).join('');
  }
  function setCar(c) {
    CAR = c;
    S.car = CAR.id; S.lastCar[CAR.cls] = CAR.id; save();
    renderGarage(); renderMenu();
    rebuildCar();
  }
  function pickCar(step) {
    audio.init();
    if (run && S.mode !== 'stage') { flashMenu('Retire the rally to change car'); return; }
    setCar(G.CARS[(G.CARS.indexOf(CAR) + step + G.CARS.length) % G.CARS.length]);
  }
  $('carPrev').addEventListener('click', () => pickCar(-1));
  $('carNext').addEventListener('click', () => pickCar(1));
  $('classes').addEventListener('click', (e) => {
    const b = e.target.closest('.cls'); if (!b || b.dataset.c === CAR.cls) return;
    audio.init();
    if (run && S.mode !== 'stage') { flashMenu('Retire the rally to change car'); return; }
    const list = G.carsInClass(b.dataset.c);
    setCar(list.find((c) => c.id === S.lastCar[b.dataset.c]) || list[0]);
  });
  $('liveries').addEventListener('click', (e) => {
    const b = e.target.closest('.liv'); if (!b) return;
    S.paints[CAR.id] = +b.dataset.i; save();
    for (const x of $('liveries').children) x.classList.toggle('sel', x === b);
    rebuildCar();
  });
  renderGarage();

  // a stage of the current rally: its car, its stage, then the countdown
  function startRallyStage() {
    raceRun = run;
    if (CAR.id !== run.car) { CAR = G.carById(run.car); S.car = CAR.id; save(); renderGarage(); if (world) rebuildCar(); }
    const i = stageIndex(run.stages[run.idx]);
    if (i === stageIdx && world) startRace(); else loadStage(i, startRace);
  }
  $('btnStart').addEventListener('click', () => {
    if (!world || state !== 'menu' || $('btnStart').disabled) return;
    audio.init();
    if (S.mode === 'stage') { raceRun = null; startRace(); return; }
    if (!run) {
      const rally = S.mode === 'rally';
      const r = rallyById(S.rally);
      run = store.run = G.newRun({ key: rally ? r.id : 'custom', name: rally ? rallyName(r) : 'Custom rally', stages: rally ? stagesOf(r.id) : S.custom.slice(), cls: CAR.cls, car: CAR.id, diff: S.diff });
      save();
    }
    startRallyStage();
  });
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
    { key: 'diff', label: 'Rival crews', opts: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] },
    { key: 'allCars', label: 'Cars', opts: [[false, 'Career'], [true, 'All open']] },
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
    if (s.key === 'allCars' || s.key === 'diff') { renderGarage(); if (state === 'menu') renderMenu(); }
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
    if (!$('achs').classList.contains('hidden')) { show('achs', false); return true; }
    if (state === 'racing' || state === 'countdown') { pauseGame(); return true; }
    if (state === 'paused') { resumeGame(); return true; }
    if (state === 'results' || state === 'finished') { toMenu(); return true; }
    return false;
  };

  // reloads (e.g. a new version of the page) keep the selected stage
  if (window.claude && window.claude.hot) window.claude.hot.snapshot(() => ({ stageId: G.STAGES[stageIdx].id }));

  function boot(data) {
    if (data && data.stageId) stageIdx = stageIndex(data.stageId);
    if (run && S.mode !== 'stage' && CAR.id !== run.car) { CAR = G.carById(run.car); renderGarage(); }
    renderMenu();
    loadStage(stageIdx, () => { state = 'menu'; show('menu', true); setTimeout(() => awardAch({}), 600); });
    requestAnimationFrame(frame);
  }
  const fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('italic 800 40px "Barlow Condensed"'), document.fonts.load('600 16px "Barlow Condensed"')]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
  });

  // test hook
  let debugCam = null; // tests can take over the camera
  G.debug = { set cam(f) { debugCam = f; }, get stageIdx() { return stageIdx; }, get state() { return state; }, get car() { return car; }, get CAR() { return CAR; }, pickCar, get fx() { return fx; }, get S() { return S; }, get T() { return T; }, get progress() { return progress; }, startRace, keys, touch, get run() { return run; }, career, store, stats, awardAch, openAch, renderMenu, setCar, finish: (t) => { if (t) raceT = t - penalty; progress = T.finishS; } };
})(PR);
