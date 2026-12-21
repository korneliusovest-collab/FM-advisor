// Headless checks: builds every stage and lets a simple bot drive it.
// Usage: node tools/sim.js            (all stages)
//        node tools/sim.js pinewood   (one stage, verbose)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const web = path.join(__dirname, '..', 'web', 'js');
for (const f of ['track.js', 'physics.js']) vm.runInThisContext(fs.readFileSync(path.join(web, f), 'utf8'), { filename: f });
/* global PR */

function curvatureTable(T) {
  const k = new Float32Array(T.n);
  for (let i = 3; i < T.n - 3; i++) {
    const a = Math.atan2(T.tx[i - 3], T.tz[i - 3]), b = Math.atan2(T.tx[i + 3], T.tz[i + 3]);
    k[i] = Math.abs(PR.wrap(b - a)) / (T.s[i + 3] - T.s[i - 3]);
  }
  return k;
}

function drive(T, opts = {}) {
  const car = new PR.Car(T);
  const kap = curvatureTable(T);
  const dt = 1 / 120;
  let t = 0, maxSpeed = 0, hits = 0, airs = 0, maxAir = 0, wasAir = false, offroad = 0, resets = 0, maxBeta = 0;
  let progress = T.carS, started = false, startT = 0;
  const mu = T.surface.mu;
  const log = [];
  while (t < 400) {
    const q = car.q;
    const sNow = q.ok ? q.s : progress;
    // pure pursuit with a lookahead that grows with speed
    const look = 5 + car.speed * 0.42;
    const i = T.indexAtS(Math.min(T.length - 1, sNow + look));
    const dx = T.px[i] - car.x, dz = T.pz[i] - car.z;
    // aim the direction of travel (not the nose) at the target, like a driver in a slide
    const head = car.speed > 3 ? Math.atan2(car.vx, car.vz) : car.h;
    const err = PR.wrap(Math.atan2(dx, dz) - head);
    let steer = PR.clamp(-err * (opts.gain || 5) - (q.ok ? q.side * 0.06 : 0), -1, 1);
    if (opts.digital) steer = PR.clamp(-(err - car.w * 0.35) * 5 - (q.ok ? q.side * 0.06 : 0), -1, 1);
    if (opts.digital) {
      // like a thumb on two buttons: full lock or nothing, ramped like the game does
      // a thumb with some anticipation: press when clearly needed, let go early
      car._want = car._want || 0;
      if (Math.abs(steer) > 0.45) car._want = Math.sign(steer);
      else if (Math.abs(steer) < 0.2 || Math.sign(steer) !== car._want) car._want = 0;
      const want = car._want;
      car._st = car._st || 0;
      const rate = want === 0 ? 8 : Math.sign(want) !== Math.sign(car._st) ? 10 : 5 - 3.2 * PR.clamp(car.speed / 40, 0, 1);
      car._st += PR.clamp(want - car._st, -rate * dt, rate * dt);
      steer = car._st;
    }
    // speed target from the curvature ahead
    let vt = 60;
    const i0 = T.indexAtS(sNow);
    for (let j = i0; j < Math.min(T.n, i0 + 160); j += 2) {
      const vc = Math.sqrt((mu * 9.81 * (opts.k || 1.0)) / Math.max(kap[j], 1e-4));
      const dist = Math.max(0, T.s[j] - sNow - 4);
      vt = Math.min(vt, Math.sqrt(vc * vc + 2 * mu * 9.81 * 0.8 * dist));
    }
    let throttle = 1, brake = 0;
    if (car.speed > vt + 0.5) { throttle = 0; brake = PR.clamp((car.speed - vt) / 1.5, 0.5, 1); }
    else if (car.speed > vt - 1) throttle = 0.3;
    const handbrake = opts.hb && kap[i0 + 5] > 1 / 13 && car.speed > 8;
    car.step(dt, { steer, throttle, brake, handbrake });
    t += dt;
    if (!started && q.s >= T.startS) { started = true; startT = t; }
    maxSpeed = Math.max(maxSpeed, car.speed);
    maxBeta = Math.max(maxBeta, Math.abs(car.beta));
    if (car.impact > 1) hits++;
    if (car.air && !wasAir) airs++;
    if (car.air) maxAir = Math.max(maxAir, car.airTime);
    wasAir = car.air;
    if (!car.onRoad) offroad += dt;
    if (car.q.ok && car.q.s > progress && car.q.s < progress + 40) progress = car.q.s;
    if (!car.q.ok || car.q.d > 40) { resets++; car.reset(progress - 10); }
    if (!isFinite(car.x) || !isFinite(car.y)) throw new Error('NaN at t=' + t);
    if (opts.verbose && Math.round(t * 120) % 240 === 0) log.push(`${t.toFixed(0)}s s=${progress.toFixed(0)} v=${(car.speed * 3.6).toFixed(0)} beta=${car.beta.toFixed(2)} e=${car.e.toFixed(1)} side=${car.q.side.toFixed(1)} st=${steer.toFixed(2)} thr=${throttle} brk=${brake.toFixed(1)} vt=${(vt*3.6).toFixed(0)} h-road=${PR.wrap(car.h-Math.atan2(car.q.tx,car.q.tz)).toFixed(2)}`);
    if (progress >= T.finishS) break;
  }
  return { time: t - startT, maxKmh: maxSpeed * 3.6, hits, airs, maxAir, offroad, resets, maxBeta, log };
}

function accelTest(T) {
  const car = new PR.Car(T);
  let t = 0, t100 = 0;
  // drive straight on a flat temporary surface: just integrate on the start straight
  while (t < 8) { car.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: false }); t += 1 / 120; if (!t100 && car.speed >= 27.78) t100 = t; }
  return t100;
}

const only = process.argv[2];
for (const def of PR.STAGES) {
  if (only && def.id !== only) continue;
  const t0 = Date.now();
  const T = PR.buildStage(def);
  const ms = Date.now() - t0;
  const corners = T.notes.filter((n) => n.kind === 'corner');
  const grades = [0, 1, 2, 3, 4, 5, 6].map((g) => corners.filter((c) => c.grade === g).length);
  let minY = 1e9, maxY = -1e9;
  for (let i = 0; i < T.n; i++) { minY = Math.min(minY, T.py[i]); maxY = Math.max(maxY, T.py[i]); }
  console.log(`\n== ${def.name}: ${(T.length / 1000).toFixed(2)} km, built in ${ms} ms, ${T.n} samples, ${T.props.length} props`);
  console.log(`   corners by grade (HP,1..6): ${grades.join(' ')}  bumps: ${T.bumps.length}  elevation ${minY.toFixed(0)}..${maxY.toFixed(0)} m`);
  console.log(`   0-100 km/h: ${accelTest(T).toFixed(2)} s`);
  console.log('   notes: ' + T.notes.slice(0, 8).map((n) => n.say).join(' | '));
  for (const mode of ['analog-0.75', 'analog-0.9', 'analog-1.0', 'digital-0.8']) {
    const k = +mode.split('-')[1];
    const r = drive(T, { verbose: !!only && mode.startsWith('digital'), digital: mode.startsWith('digital'), k });
    console.log(`   ${mode} bot: ${r.time.toFixed(2)} s, top ${r.maxKmh.toFixed(0)} km/h, hits ${r.hits}, jumps ${r.airs} (max air ${r.maxAir.toFixed(2)} s), offroad ${r.offroad.toFixed(1)} s, resets ${r.resets}, max drift ${(r.maxBeta * 57.3).toFixed(0)} deg`);
    if (only && mode.startsWith('digital')) console.log(r.log.slice(0, 40).join('\n'));
  }
}
