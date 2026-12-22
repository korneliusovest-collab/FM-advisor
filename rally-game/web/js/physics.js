// Pacenote Rally — car handling.
// Arcade rally model: the heading follows a grip-limited yaw target while the
// tyres pull the velocity toward the heading. When they can't, the car slides.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const g = 9.81;
  const { clamp } = G;
  // slide tuning
  const STRAIGHTEN = 0.9; // how hard the rear tyres turn the nose back toward the path
  const SLIDE_EXTRA = 0.12; // extra drift angle allowed past each car's `slide` before leaning against it
  const LEAN = 5; // how hard drift angles past the limit are leaned against
  const HB_LIM = 1.45; // drift angle the handbrake can reach (about 83 degrees)
  const HB_GRIP = 0.72; // side grip left on the handbrake
  // suspension, per unit mass: about 1.5 Hz, fairly soft damping, like a rally car
  const SPRING_K = 100, SPRING_C = 10;
  const DROOP = 0.13; // the body can rise this far before the wheels leave the ground
  const SPRING_TOUCH = 0.1; // wheels touch down again below this
  const BUMP_STOP = -0.3;
  const BASE = { pow: 1, top: 1, trac: 1, grip: 1, loose: 1, rot: 1, pwr: 0, slide: 0.42, resp: 1, circle: 0.3, wb: 2.55, hit: [1.15, 0.95] };
  // upper speed of each gear (m/s), for engine note and gauge only
  const GEARS = [0, 13, 21, 29, 37, 45, 70];

  class Car {
    constructor(track, spec) {
      this.T = track;
      this.q = {};
      this.setSpec(spec);
      this.reset(track.carS);
    }

    // per-car handling (see cars.js); missing values fall back to the base car
    setSpec(spec) { this.P = Object.assign({}, BASE, spec || {}); }

    reset(s) {
      const T = this.T, i = T.indexAtS(s);
      this.x = T.px[i]; this.z = T.pz[i];
      this.h = Math.atan2(T.tx[i], T.tz[i]);
      T.nearest(this.x, this.z, this.q);
      this.y = T.py[i];
      this.vx = 0; this.vz = 0; this.vy = 0; this.w = 0;
      this.air = false; this.airTime = 0;
      this.steer = 0; this.throttle = 0; this.brake = 0; this.hb = false;
      this.rpm = 900; this.gear = 1; this.slip = 0; this.beta = 0;
      this.vf = 0; this.vl = 0; this.speed = 0;
      this.surf = T.surface; this.onRoad = true; this.e = 0;
      this.impact = 0; this.landing = 0; this.wheelspin = 0;
      this.aLong = 0; this.aLat = 0;
      this.slideLim = 0;
      this.gy = null; this.yb = null; this.load = 1; this.susp = 0;
    }

    step(dt, inp) {
      const T = this.T, q = this.q, P = this.P;
      this.impact = 0;
      T.nearest(this.x, this.z, q);
      const e = q.ok ? q.d - G.HW : 99;
      this.e = e;
      let surf;
      // the shoulder still counts as road; in Sweden that includes the packed face of the bank
      const shoulder = T.bank ? 2.2 : 1.2;
      if (e < shoulder) surf = T.surface;
      else surf = T.offSurface;
      this.onRoad = e <= 0.3;
      this.surf = surf;
      // grip follows the load on the tyres: light over crests, planted in dips
      const loadK = clamp(0.7 + 0.3 * (this.load == null ? 1 : this.load), 0.7, 1.08);
      let mu = surf.mu * (e > 0 && e < shoulder ? 0.86 : 1) * loadK;
      const muLat = mu * P.grip * (surf.loose ? P.loose : 1);
      // Swedish snowbanks: soft walls that shove the car back toward the road and
      // scrub speed, so a driver can lean on them through a corner
      this.bank = 0;
      if (T.bank && q.ok && !this.air && e > 0.3 && e < 3.6) {
        const pen = clamp((e - 0.3) / 1.9, 0, 1);
        const sg = q.side > 0 ? 1 : -1; // outward = right of road for +side
        const nx = -q.tz * sg, nz = q.tx * sg;
        const out = this.vx * nx + this.vz * nz;
        let push = 9 * pen + (out > 0 ? out * 5 * pen : 0);
        this.vx -= nx * push * dt; this.vz -= nz * push * dt;
        const k = 1 - (0.25 + 0.5 * pen) * pen * dt;
        this.vx *= k; this.vz *= k;
        this.bank = pen * clamp(Math.max(0, out) / 4 + Math.hypot(this.vx, this.vz) / 30, 0, 1);
      }

      const sh = Math.sin(this.h), ch = Math.cos(this.h);
      // forward f = (sh, ch); right r = (-ch, sh)
      let vf = this.vx * sh + this.vz * ch;
      let vl = -this.vx * ch + this.vz * sh;
      const v = Math.hypot(vf, vl);
      const thr = inp.throttle, brk = inp.brake, hb = inp.handbrake;
      this.throttle = thr; this.brake = brk; this.hb = hb;

      this.steer = inp.steer;

      let aLong = 0;
      if (!this.air) {
        // --- longitudinal ---
        const vmax = surf.vmax * P.top;
        if (thr > 0) {
          if (vf > -0.5) {
            const r = clamp(Math.max(vf, 0) / vmax, 0, 1);
            let a = thr * 9.6 * P.pow * (1 - r * r) * surf.acc;
            const lim = mu * g * 1.05 * P.trac;
            this.wheelspin = Math.max(0, a - lim) / 6 + (surf.loose && vf < 12 ? thr * (1 - vf / 12) * 0.6 : 0);
            a = Math.min(a, lim);
            aLong += a;
          } else {
            aLong += thr * mu * g; // throttle while rolling backwards acts as a brake
          }
        } else this.wheelspin = 0;
        if (brk > 0) {
          if (vf > 0.6) aLong -= brk * mu * P.grip * g * 1.1;
          else if (thr === 0) aLong -= brk * (vf > -9 ? 5.5 : 0); // reverse
        }
        if (hb) aLong -= Math.sign(vf) * Math.min(Math.abs(vf) * 4, mu * g * 0.55);
        aLong -= surf.roll * vf * (surf.roll > 0.1 ? 1 : 2.2);
        aLong -= 0.00042 * vf * Math.abs(vf);
        if (thr === 0 && brk === 0) aLong -= Math.sign(vf) * Math.min(Math.abs(vf) * 2, 0.6); // engine braking
        const nvf = vf + aLong * dt;
        // brakes and drag don't push you backwards
        if (thr === 0 && brk > 0 && vf > 0.6 && nvf < 0) vf = 0;
        else if (thr === 0 && brk === 0 && Math.sign(nvf) !== Math.sign(vf)) vf = 0;
        else vf = nvf;

        // --- yaw ---
        // Steering asks for a share of the yaw rate the tyres can support, plus a
        // little extra ("allow") that lets the nose rotate past the path: that
        // over-rotation is what hangs the tail out. Handbrake allows much more.
        const beta = Math.atan2(vl, Math.abs(vf) + 0.5);
        const sp = Math.max(Math.abs(vf), 4);
        let allow = hb ? 1.35 : ((surf.loose ? 0.15 + 0.25 * thr : 0.1) * P.rot + P.pwr * thr * clamp(v / 12, 0, 1));
        allow = Math.max(0.03, allow) * clamp(v / 9, 0, 1);
        const wMax = (muLat * g * 1.12) / sp + allow;
        const wKin = (Math.abs(vf) * Math.tan(0.6)) / P.wb;
        let target = -inp.steer * Math.min(wKin, wMax) * (vf < -0.3 ? -1 : 1);
        // keep slides catchable: the rear tyres ease the nose back toward the path,
        // gently, so a slide ends mostly by the path swinging round to the nose
        // (that is what throttle out of a handbrake turn does). Only very big drift
        // angles get leaned against, to stop easy spins.
        // After the handbrake the drift limit starts at the angle the car is at and
        // only closes as the slide comes round: it never shoves the nose back toward
        // the old line, but it still stops the slide growing into a spin.
        const normLim = P.slide + SLIDE_EXTRA;
        this.slideLim = hb ? HB_LIM : Math.max(normLim, Math.min(this.slideLim || normLim, Math.abs(beta) + 0.04));
        if (v > 3 && vf > -1) {
          const k = clamp(v / 10, 0, 1);
          const afterHb = this.slideLim > normLim + 0.02;
          if (!hb) target -= beta * STRAIGHTEN * (afterHb ? 0.35 : 1) * k;
          if (Math.abs(beta) > this.slideLim) target -= Math.sign(beta) * (Math.abs(beta) - this.slideLim) * LEAN * k;
        }
        const rate = (hb ? 10 : 8) * mu * P.resp;
        this.w += (target - this.w) * (1 - Math.exp(-rate * dt));

        // --- lateral grip with friction circle ---
        // on the handbrake the locked rears still scrub sideways, so the car sheds speed
        let latMax = muLat * g * (hb ? HB_GRIP : 1.12);
        // power costs cornering grip, less so when all four wheels share it. Once the
        // car is well sideways the tyres are sliding anyway and the drive helps pull
        // the path round to the nose, so the penalty fades out.
        const gripSlide = 1 - clamp((Math.abs(beta) - 0.15) / 0.45, 0, 1);
        if (surf.loose && thr > 0) latMax *= 1 - 0.1 * (P.circle / 0.3) * thr * clamp(v / 25, 0, 1) * gripSlide;
        const used = clamp(Math.abs(aLong) / (mu * g * 1.1 * Math.max(1, P.trac)), 0, 1);
        latMax *= 1 - P.circle * used * used * gripSlide;
        const want = -vl * 16;
        const aLat = clamp(want, -latMax, latMax);
        if (Math.abs(aLat * dt) >= Math.abs(vl)) vl = 0; else vl += aLat * dt;
        this.aLat = aLat; this.aLong = aLong;
        this.beta = beta;
        this.slip = clamp(Math.abs(beta) * 2.2 + (hb ? 0.4 : 0) + this.wheelspin * 0.5, 0, 1.5) * clamp(v / 6, 0, 1);
      } else {
        this.w *= Math.exp(-0.6 * dt);
        vf -= 0.00042 * vf * Math.abs(vf) * dt;
        this.slip = 0; this.wheelspin = 0;
        this.aLat = 0; this.aLong = 0;
      }

      // velocity stays in the old frame; the nose rotates on its own
      this.vx = sh * vf - ch * vl;
      this.vz = ch * vf + sh * vl;
      this.h += this.w * dt;
      const sh2 = Math.sin(this.h), ch2 = Math.cos(this.h);
      this.x += this.vx * dt;
      this.z += this.vz * dt;

      // --- vertical: a sprung body over the ground ---
      // Dips compress the springs (more grip), crests unload them (the car goes
      // light), and when the ground falls away faster than the springs can push
      // the car down after it, the wheels leave the ground.
      T.nearest(this.x, this.z, q);
      const ground = q.ok ? T.groundFrom(q.d, q.roadY, T.terrainH(this.x, this.z)) : T.terrainH(this.x, this.z);
      // The springs ride the road's long profile (crests, bumps, dips). The cross
      // shape of the road edge (ditches, Swedish banks) is followed directly, so
      // sliding sideways out of a ditch doesn't throw the car into the air.
      const eNow = q.ok ? q.d - G.HW : 99;
      const off = q.ok ? (ground - q.roadY) * (1 - G.smooth(4, 10, eNow)) : 0;
      const base = ground - off;
      let gv = this.gy == null ? 0 : (base - this.gy) / dt; // how fast the ground under the car rises
      // a sudden step (the nearest road switching to another branch close by, a
      // wall of terrain) is not a slope: carry the body with it, don't fire it upward
      if (this.gy != null && Math.abs(base - this.gy) > 0.35) {
        if (!this.air && this.yb != null) this.yb += base - this.gy;
        gv = 0;
      }
      gv = clamp(gv, -14, 14);
      this.gy = base;
      if (this.air) {
        this.airTime += dt;
        this.vy -= g * dt;
        this.y += this.vy * dt;
        if (this.y - ground <= SPRING_TOUCH) {
          this.landing = Math.max(0, gv - this.vy);
          this.air = false;
          this.yb = this.y - off;
          if (this.landing > 6) { const k = 1 - Math.min(0.12, (this.landing - 6) * 0.015); this.vx *= k; this.vz *= k; }
        }
      } else {
        if (this.yb == null) this.yb = this.y - off;
        const sus = this.yb - base; // body height over its rest position (+ = springs extended)
        const f = Math.max(0, g - SPRING_K * sus - SPRING_C * (this.vy - gv));
        this.load = f / g;
        this.vy += (f - g) * dt;
        this.yb += this.vy * dt;
        const s2 = this.yb - base;
        if (s2 < BUMP_STOP) {
          // bottomed out: the body moves with the ground
          this.yb = base + BUMP_STOP;
          if (this.vy < gv) this.vy = gv;
        } else if (s2 > DROOP) {
          this.air = true; this.airTime = 0; this.load = 0;
        }
        this.y = this.yb + off;
      }
      if (this.air) this.load = 0;
      this.susp = this.air ? this.y - ground : this.yb - base;

      // --- obstacles: two circles along the car ---
      for (const off of [P.hit[0], -P.hit[0]]) {
        const cx = this.x + sh2 * off, cz = this.z + ch2 * off, cr = P.hit[1];
        T.colliders(cx, cz, (p) => {
          if (this.y > p.y + (p.h || 6)) return;
          const dx = cx - p.x, dz = cz - p.z, rr = cr + p.r;
          const dd = dx * dx + dz * dz;
          if (dd >= rr * rr || dd < 1e-6) return;
          const d = Math.sqrt(dd), nx = dx / d, nz = dz / d, pen = rr - d;
          this.x += nx * pen; this.z += nz * pen;
          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            const soft = p.type === 7 ? 0.5 : 1;
            const tx = this.vx - vn * nx, tz = this.vz - vn * nz;
            const keep = p.type === 7 ? 0.8 : 0.55;
            this.vx = tx * keep - vn * nx * 0.25 * soft;
            this.vz = tz * keep - vn * nz * 0.25 * soft;
            this.impact = Math.max(this.impact, -vn * soft);
            this.w += (off > 0 ? 1 : -1) * (nx * ch2 - nz * sh2) * Math.min(2.5, -vn * 0.12) * soft;
          }
        });
      }

      // --- outputs ---
      this.vf = vf; this.vl = vl;
      this.speed = Math.hypot(this.vx, this.vz);
      const sp = Math.abs(vf);
      let gear = this.gear;
      const gs = P.top;
      while (gear < 6 && sp > GEARS[gear] * gs * 0.98) gear++;
      while (gear > 1 && sp < GEARS[gear - 1] * gs * 0.78) gear--;
      this.gear = vf < -0.5 ? 0 : gear;
      const lo = gear === 1 ? 0 : GEARS[gear - 1] * gs * 0.62, hi = GEARS[gear] * gs;
      let rpm = 1000 + 6600 * clamp((sp - lo) / (hi - lo), 0, 1);
      if (this.air && thr > 0) rpm = 7800;
      rpm += this.wheelspin * 1600 * thr;
      if (sp < 1 && thr > 0) rpm = Math.max(rpm, 2600 + 3000 * thr);
      this.rpm += (clamp(rpm, 900, 8000) - this.rpm) * (1 - Math.exp(-14 * dt));
    }
  }
  G.Car = Car;
})(PR);
if (typeof module !== 'undefined') module.exports = PR;
