// Pacenote Rally — stage generation.
// Builds a point-to-point rally stage from a seed: road centreline, elevation,
// pace notes, splits, roadside props and the ground height function.
// No rendering here, so the same code runs in the game and in node tests.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';

  const DEG = Math.PI / 180;
  const HW = 4.6; // half road width (m)
  G.HW = HW;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  G.rng = mulberry32;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  G.clamp = clamp; G.lerp = lerp; G.smooth = smooth; G.wrap = wrap;

  // 2D gradient noise + fbm
  function makeNoise(seed) {
    const rnd = mulberry32(seed * 7 + 13);
    const perm = new Uint8Array(512);
    const p = []; for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const gx = new Float32Array(256), gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const a = rnd() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    function noise(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const X = xi & 255, Y = yi & 255;
      const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1], ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
      const n00 = gx[aa] * xf + gy[aa] * yf, n10 = gx[ba] * (xf - 1) + gy[ba] * yf;
      const n01 = gx[ab] * xf + gy[ab] * (yf - 1), n11 = gx[bb] * (xf - 1) + gy[bb] * (yf - 1);
      return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * 1.4;
    }
    function fbm(x, y, oct) {
      let a = 1, f = 1, s = 0, n = 0;
      for (let o = 0; o < oct; o++) { s += a * noise(x * f + o * 17.3, y * f - o * 9.1); n += a; a *= 0.5; f *= 2.03; }
      return s / n;
    }
    return { noise, fbm };
  }
  G.makeNoise = makeNoise;

  // Surfaces: mu = tyre grip, roll = speed-proportional drag, acc = drive multiplier
  G.SURF = {
    snow: { name: 'Snow & ice', mu: 0.6, roll: 0.014, acc: 0.92, vmax: 52, loose: 1, dust: [0.96, 0.98, 1.0] },
    gravel: { name: 'Gravel', mu: 0.82, roll: 0.012, acc: 1.0, vmax: 54, loose: 1, dust: [0.8, 0.72, 0.56] },
    tarmac: { name: 'Tarmac', mu: 1.08, roll: 0.008, acc: 1.0, vmax: 57, loose: 0, dust: [0.62, 0.6, 0.58] },
    sand: { name: 'Sand piste', mu: 0.76, roll: 0.014, acc: 0.97, vmax: 56, loose: 1, dust: [0.92, 0.74, 0.52] },
    deepsnow: { name: 'Deep snow', mu: 0.48, roll: 0.42, acc: 0.55, vmax: 22, loose: 1, dust: [1, 1, 1] },
    moss: { name: 'Forest floor', mu: 0.6, roll: 0.26, acc: 0.65, vmax: 30, loose: 1, dust: [0.46, 0.42, 0.3] },
    verge: { name: 'Verge', mu: 0.64, roll: 0.24, acc: 0.68, vmax: 30, loose: 1, dust: [0.66, 0.44, 0.32] },
    softsand: { name: 'Soft sand', mu: 0.6, roll: 0.17, acc: 0.78, vmax: 36, loose: 1, dust: [0.94, 0.78, 0.56] },
  };

  // Corner grade 0 = hairpin, 1 (tightest) .. 6 (fastest)
  const RADII = [[9, 12], [14, 19], [19, 28], [28, 42], [42, 64], [64, 100], [100, 160]];
  const ANGLES = [[150, 180], [60, 115], [50, 110], [40, 100], [30, 90], [22, 70], [16, 46]];

  // Four rallies, four stages each. `theme` picks the look and roadside, `rally` the menu tab.
  G.RALLIES = [
    { id: 'sweden', name: 'Sweden', sub: 'Snow' },
    { id: 'finland', name: 'Finland', sub: 'Gravel' },
    { id: 'spain', name: 'Spain', sub: 'Tarmac' },
    { id: 'sahara', name: 'Sahara', sub: 'Sand' },
  ];
  G.STAGES = [
    {
      id: 'granberget', rally: 'sweden', name: 'Granberget', place: 'Snow & ice', surface: 'snow', off: 'deepsnow', theme: 'sweden',
      seed: 4417, length: 2600, dir0: 0.3, hills: 26, hillScale: 330, maxGrade: 0.08,
      gradeW: [0.04, 0.07, 0.14, 0.21, 0.23, 0.19, 0.12], straight: [80, 180], crests: 5, jump: 1.05,
      lakes: 1, lakeR: [40, 70],
      blurb: 'Fast spruce-lined roads between high snowbanks. Lean on them through the long corners.',
    },
    {
      id: 'isjon', rally: 'sweden', name: 'Isjön', place: 'Frozen lakes', surface: 'snow', off: 'deepsnow', theme: 'sweden',
      seed: 7724, length: 2400, dir0: -0.4, hills: 18, hillScale: 280, maxGrade: 0.08,
      gradeW: [0.09, 0.11, 0.18, 0.21, 0.19, 0.13, 0.09], straight: [60, 150], crests: 4, jump: 0.9,
      lakes: 3, lakeR: [36, 64],
      blurb: 'Twisty lanes past frozen lakes and red cottages. Low grip, so turn in early.',
    },
    {
      id: 'vargasen', rally: 'sweden', name: 'Vargåsen', place: 'Forest ridge', surface: 'snow', off: 'deepsnow', theme: 'sweden',
      seed: 4511, length: 2900, dir0: 0.2, hills: 24, hillScale: 360, maxGrade: 0.08,
      gradeW: [0.02, 0.04, 0.1, 0.18, 0.25, 0.23, 0.18], straight: [90, 200], crests: 6, jump: 1.1,
      lakes: 1, lakeR: [44, 72],
      blurb: 'The quickest road in Sweden. Long fifth-gear sweepers along the ridge, with snowbanks to lean on.',
    },
    {
      id: 'snobacka', rally: 'sweden', name: 'Snöbacka', place: 'Farm lanes', surface: 'snow', off: 'deepsnow', theme: 'sweden',
      seed: 4600, length: 2400, dir0: -0.1, hills: 30, hillScale: 260, maxGrade: 0.09,
      gradeW: [0.1, 0.12, 0.2, 0.22, 0.17, 0.11, 0.08], straight: [50, 130], crests: 4, jump: 0.95,
      lakes: 2, lakeR: [34, 60],
      blurb: 'Narrow farm lanes with tight junctions. Swing the tail early with the handbrake.',
    },
    {
      id: 'kuusijarvi', rally: 'finland', name: 'Kuusijärvi', place: 'Lakeside gravel', surface: 'gravel', off: 'moss', theme: 'finland',
      seed: 3093, length: 2800, dir0: 0, hills: 28, hillScale: 250, maxGrade: 0.11,
      gradeW: [0.02, 0.04, 0.1, 0.2, 0.26, 0.22, 0.16], straight: [70, 170], crests: 9, jump: 1.25,
      lakes: 2, lakeR: [40, 72],
      blurb: 'Flat out along the lakes. Fast flowing gravel and a string of big jumps.',
    },
    {
      id: 'makikyla', rally: 'finland', name: 'Mäkikylä', place: 'Village gravel', surface: 'gravel', off: 'moss', theme: 'finland',
      seed: 6206, length: 2500, dir0: 0.6, hills: 34, hillScale: 220, maxGrade: 0.12,
      gradeW: [0.04, 0.06, 0.13, 0.22, 0.24, 0.19, 0.12], straight: [60, 160], crests: 10, jump: 1.35,
      lakes: 1, lakeR: [34, 56],
      blurb: 'Roller-coaster roads through a hill village. Blind crests everywhere: trust the notes.',
    },
    {
      id: 'harjunmaki', rally: 'finland', name: 'Harjunmäki', place: 'Esker between lakes', surface: 'gravel', off: 'moss', theme: 'finland',
      seed: 3226, length: 3000, dir0: 0.3, hills: 24, hillScale: 280, maxGrade: 0.1,
      gradeW: [0.01, 0.02, 0.07, 0.17, 0.27, 0.25, 0.21], straight: [80, 190], crests: 10, jump: 1.2,
      lakes: 3, lakeR: [40, 70],
      blurb: 'Along a sandy ridge between three lakes. Very fast and full of jumps. Commit to the crests.',
    },
    {
      id: 'lahdenpera', rally: 'finland', name: 'Lahdenperä', place: 'Forest gravel', surface: 'gravel', off: 'moss', theme: 'finland',
      seed: 3327, length: 2500, dir0: -0.5, hills: 32, hillScale: 210, maxGrade: 0.12,
      gradeW: [0.06, 0.1, 0.17, 0.23, 0.2, 0.14, 0.1], straight: [55, 140], crests: 7, jump: 1.15,
      lakes: 1, lakeR: [34, 56],
      blurb: 'Tighter forest gravel with hairpins at the junctions. Brake before the crests.',
    },
    {
      id: 'vinya', rally: 'spain', name: 'Coll de la Vinya', place: 'Vineyard tarmac', surface: 'tarmac', off: 'verge', theme: 'spain',
      seed: 1220, length: 2400, dir0: 0.2, hills: 40, hillScale: 260, maxGrade: 0.12,
      gradeW: [0.16, 0.12, 0.18, 0.19, 0.16, 0.11, 0.08], straight: [50, 130], crests: 2, jump: 0.6,
      blurb: 'Smooth asphalt climbing through the vineyards. Hairpins, stone walls and late braking.',
    },
    {
      id: 'oliveres', rally: 'spain', name: 'Serra de les Oliveres', place: 'Mountain tarmac', surface: 'tarmac', off: 'verge', theme: 'spain',
      seed: 1269, length: 2600, dir0: -0.3, hills: 46, hillScale: 300, maxGrade: 0.12,
      gradeW: [0.12, 0.1, 0.16, 0.2, 0.18, 0.14, 0.1], straight: [55, 140], crests: 3, jump: 0.7,
      blurb: 'A ribbon of tarmac over the olive hills. Quick direction changes and big grip.',
    },
    {
      id: 'aliga', rally: 'spain', name: "Pas de l'Àliga", place: 'Hairpin pass', surface: 'tarmac', off: 'verge', theme: 'spain',
      seed: 2018, length: 2500, dir0: 0.1, hills: 44, hillScale: 280, maxGrade: 0.12,
      gradeW: [0.16, 0.12, 0.18, 0.19, 0.16, 0.11, 0.08], straight: [50, 130], crests: 2, jump: 0.6,
      blurb: 'A mountain pass stacked with hairpins. Brake hard, flick it round, power out.',
    },
    {
      id: 'montsant', rally: 'spain', name: 'Riu de Montsant', place: 'Valley tarmac', surface: 'tarmac', off: 'verge', theme: 'spain',
      seed: 2112, length: 2700, dir0: -0.2, hills: 36, hillScale: 320, maxGrade: 0.11,
      gradeW: [0.07, 0.07, 0.13, 0.2, 0.23, 0.17, 0.13], straight: [70, 160], crests: 4, jump: 0.75,
      blurb: 'Fast sweepers down the river valley. The highest speeds in Spain, with walls close by.',
    },
    {
      id: 'ergrouge', rally: 'sahara', name: 'Erg Rouge', place: 'Dune piste', surface: 'sand', off: 'softsand', theme: 'dakar',
      seed: 5531, length: 3200, dir0: 0.5, hills: 14, hillScale: 420, maxGrade: 0.09, dunes: 10,
      gradeW: [0.01, 0.02, 0.06, 0.15, 0.25, 0.27, 0.24], straight: [100, 240], crests: 9, jump: 1.0,
      blurb: 'A sand piste threading between red dunes. Huge speed, huge air. Follow the markers.',
    },
    {
      id: 'oasis', rally: 'sahara', name: "Piste de l'Oasis", place: 'Desert piste', surface: 'sand', off: 'softsand', theme: 'dakar',
      seed: 8362, length: 3000, dir0: -0.2, hills: 12, hillScale: 400, maxGrade: 0.09, dunes: 7,
      gradeW: [0.03, 0.04, 0.09, 0.17, 0.25, 0.23, 0.19], straight: [90, 220], crests: 7, jump: 1.0,
      lakes: 1, lakeR: [16, 24],
      blurb: 'Rocky desert piste past a palm oasis. Wide open, but the soft sand bites.',
    },
    {
      id: 'hamada', rally: 'sahara', name: 'Hamada Noire', place: 'Stony plateau', surface: 'sand', off: 'softsand', theme: 'dakar',
      seed: 5602, length: 2800, dir0: 0.4, hills: 18, hillScale: 300, maxGrade: 0.1, dunes: 4,
      gradeW: [0.04, 0.06, 0.13, 0.21, 0.23, 0.18, 0.15], straight: [70, 180], crests: 6, jump: 0.95,
      blurb: 'The twistiest piste in the desert, over a stony plateau. Every corner counts.',
    },
    {
      id: 'oued', rally: 'sahara', name: 'Oued Zerga', place: 'Dry riverbed', surface: 'sand', off: 'softsand', theme: 'dakar',
      seed: 8402, length: 3300, dir0: -0.6, hills: 10, hillScale: 460, maxGrade: 0.08, dunes: 12,
      gradeW: [0.01, 0.02, 0.05, 0.14, 0.26, 0.28, 0.24], straight: [110, 250], crests: 8, jump: 1.0,
      blurb: 'Down a dry riverbed between tall dunes. The longest and fastest stage of all.',
    },
  ];
  G.stageById = (id) => G.STAGES.find((d) => d.id === id);

  // ---------------------------------------------------------------------------
  function buildStage(def) {
    const rnd = mulberry32(def.seed);
    const R = (a, b) => a + (b - a) * rnd();
    const pick = (w) => { let t = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0) return i; } return w.length - 1; };

    // ---- 1. Centreline as straights and constant-radius arcs ----------------
    const X = [0], Z = [0], Hd = [def.dir0];
    const feats = [];
    const CELL = 20, SEP = 42, RECENT = 95;
    const occ = new Map();
    const key = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    const occAdd = (i) => { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); let a = occ.get(k); if (!a) occ.set(k, (a = [])); a.push(i); };
    const occDel = (i) => { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); const a = occ.get(k); if (a) { const j = a.lastIndexOf(i); if (j >= 0) a.splice(j, 1); } };
    occAdd(0);

    function simulate(fs) {
      let x = X[X.length - 1], z = Z[Z.length - 1], h = Hd[Hd.length - 1];
      const out = [];
      for (const f of fs) {
        const len = f.kind === 'S' ? f.len : f.R * f.ang;
        const n = Math.max(1, Math.round(len));
        const ds = len / n;
        for (let k = 0; k < n; k++) {
          const dh = f.kind === 'C' ? (-f.dir * ds) / f.R : 0;
          const hm = h + dh / 2;
          x += Math.sin(hm) * ds; z += Math.cos(hm) * ds; h += dh;
          out.push(x, z, h);
        }
      }
      return out;
    }
    let hpStart = -1e9, hpEnd = -1e9;
    function valid(pts, hpAt) {
      const base = X.length;
      // right after a hairpin the two legs are allowed to stay close for a while
      const relax = base - hpEnd < 170 ? hpStart - 60 : hpAt >= 0 ? base + hpAt - 60 : 1e12;
      for (let j = 0; j < pts.length; j += 9) {
        const x = pts[j], z = pts[j + 1];
        const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
          const arr = occ.get(key(ix + a, iz + b)); if (!arr) continue;
          for (const i of arr) {
            if (i > base + j / 3 - RECENT || i > relax) continue;
            const dx = X[i] - x, dz = Z[i] - z;
            if (dx * dx + dz * dz < SEP * SEP) return false;
          }
        }
      }
      // also check the new piece against itself (long hairpin chains)
      for (let j = 0; j < pts.length; j += 9) for (let k = j + RECENT * 3; k < pts.length; k += 9) {
        if (hpAt >= 0 && j / 3 > hpAt - 60) break;
        const dx = pts[j] - pts[k], dz = pts[j + 1] - pts[k + 1];
        if (dx * dx + dz * dz < SEP * SEP) return false;
      }
      const hEnd = pts[pts.length - 1];
      if (Math.abs(wrap(hEnd - def.dir0)) > 125 * DEG) return false;
      return true;
    }
    function commit(fs, pts) {
      const start = X.length - 1;
      for (let j = 0; j < pts.length; j += 3) { X.push(pts[j]); Z.push(pts[j + 1]); Hd.push(pts[j + 2]); occAdd(X.length - 1); }
      let i0 = start;
      for (const f of fs) {
        const len = f.kind === 'S' ? f.len : f.R * f.ang;
        const n = Math.max(1, Math.round(len));
        f.i0 = i0; f.i1 = i0 + n; i0 += n;
        feats.push(f);
      }
      return start;
    }
    function rollback(toLen) {
      while (X.length > toLen) { occDel(X.length - 1); X.pop(); Z.pop(); Hd.pop(); }
      while (feats.length && feats[feats.length - 1].i1 > toLen - 1) feats.pop();
    }
    function corner() {
      const gi = pick(def.gradeW);
      const r = RADII[gi], a = ANGLES[gi];
      const dev = wrap(Hd[Hd.length - 1] - def.dir0);
      const pRight = 0.5 + 0.42 * clamp(dev / (95 * DEG), -1, 1);
      // hairpins always swing back toward the stage's general direction
      const dir = gi === 0 ? (dev > 0 ? 1 : -1) : rnd() < pRight ? 1 : -1;
      return { kind: 'C', dir, R: R(r[0], r[1]), ang: R(a[0], a[1]) * DEG, grade: gi };
    }
    function link() {
      const t = rnd();
      if (t < 0.3) return { kind: 'S', len: R(4, 16) };
      if (t < 0.62) return { kind: 'S', len: R(22, 60) };
      return { kind: 'S', len: R(def.straight[0], def.straight[1]) };
    }

    { const f = [{ kind: 'S', len: 85 }]; commit(f, simulate(f)); }
    const stack = [];
    let total = 85, guard = 0;
    while (total < def.length && guard++ < 4000) {
      let ok = false;
      for (let t = 0; t < 30 && !ok; t++) {
        const fs = [corner(), link()];
        if (rnd() < 0.22) fs.splice(1, 0, corner()); // back-to-back corners
        const pts = simulate(fs);
        let hpAt = -1, acc = 0;
        for (const f of fs) { if (f.kind === 'C' && f.grade === 0) { hpAt = acc; break; } acc += Math.max(1, Math.round(f.kind === 'S' ? f.len : f.R * f.ang)); }
        if (valid(pts, hpAt)) {
          stack.push(X.length);
          if (hpAt >= 0) { hpStart = X.length + hpAt; hpEnd = hpStart + Math.round(fs.find((f) => f.grade === 0).R * Math.PI); }
          commit(fs, pts); ok = true;
        }
      }
      if (!ok && stack.length > 1) {
        // back off two pieces and try another way
        const to = stack.length > 2 ? stack[stack.length - 2] : stack[stack.length - 1];
        stack.length = Math.max(0, stack.length - 2);
        rollback(to);
      }
      total = X.length - 1;
    }
    {
      let fs = [{ kind: 'S', len: 150 }], pts = simulate(fs);
      commit(fs, pts);
    }

    // ---- 2. Smooth the polyline (rounds the arc/straight joins) ----------------
    let n = X.length;
    let px = Float64Array.from(X), pz = Float64Array.from(Z);
    for (let pass = 0; pass < 3; pass++) {
      const nx = px.slice(), nz = pz.slice();
      const W = 5;
      for (let i = W; i < n - W; i++) {
        let sx = 0, sz = 0;
        for (let k = -W; k <= W; k++) { sx += px[i + k]; sz += pz[i + k]; }
        nx[i] = sx / (2 * W + 1); nz[i] = sz / (2 * W + 1);
      }
      px = nx; pz = nz;
    }
    const s = new Float64Array(n);
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]);
    const tx = new Float32Array(n), tz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = px[b] - px[a], dz = pz[b] - pz[a], l = Math.hypot(dx, dz) || 1;
      tx[i] = dx / l; tz[i] = dz / l;
    }

    // ---- 3. Elevation ---------------------------------------------------------
    const noise = makeNoise(def.seed);
    const hillsH = (x, z) => {
      const a = noise.fbm(x / def.hillScale, z / def.hillScale, 4);
      const b = noise.noise(x / (def.hillScale * 3.1) + 40, z / (def.hillScale * 3.1) - 11);
      return def.hills * (a + 0.8 * b);
    };
    const baseH = (x, z) => {
      let h = hillsH(x, z);
      if (def.dunes) {
        // long dune ridges lying across the wind, smaller ones riding on them
        const u = x * 0.8 + z * 0.6, w = z * 0.8 - x * 0.6;
        const r1 = Math.max(0, 1 - Math.abs(noise.noise(u / 90 + 3.3, w / 250 - 7.1)));
        const r2 = Math.max(0, 1 - Math.abs(noise.noise(u / 38 - 9.2, w / 110 + 2.4)));
        h += def.dunes * (r1 * r1 * r1 + 0.35 * r2 * r2 * r2);
      }
      return h;
    };
    // Lakes sit in basins well away from the road, so the road's height never feels them.
    // The water level is just under the lowest ground on the shore ring.
    const lakes = [];
    if (def.lakes) {
      const roadGap = (x, z) => {
        let b = 1e18;
        for (let i = 0; i < n; i += 3) { const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz; if (d < b) b = d; }
        return Math.sqrt(b);
      };
      const [r0, r1] = def.lakeR || [36, 64];
      for (let t = 0; t < 400 && lakes.length < def.lakes; t++) {
        const i = Math.floor(R(0.08, 0.92) * n), side = rnd() < 0.5 ? -1 : 1;
        const r = R(r0, r1), dist = r + R(34, 60);
        const x = px[i] - tz[i] * side * dist, z = pz[i] + tx[i] * side * dist;
        if (roadGap(x, z) < r + 33) continue;
        if (lakes.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + r + 50)) continue;
        let lv = 1e9;
        for (let k = 0; k < 32; k++) {
          const a = (k / 32) * Math.PI * 2;
          for (const rr of [r, r + 6]) lv = Math.min(lv, baseH(x + Math.cos(a) * rr, z + Math.sin(a) * rr));
        }
        lakes.push({ x, z, r, level: lv - 0.4, i, side });
      }
    }
    const terrainH = !lakes.length ? baseH : (x, z) => {
      let h = baseH(x, z);
      for (let k = 0; k < lakes.length; k++) {
        const l = lakes[k], dx = x - l.x, dz = z - l.z, d2 = dx * dx + dz * dz, outer = l.r + 24;
        if (d2 > outer * outer) continue;
        const d = Math.sqrt(d2);
        const cap = l.level - 2.5 + Math.max(0, d - (l.r - 9)) * 0.45;
        if (h > cap) h = cap + (h - cap) * smooth(l.r, outer, d);
      }
      return h;
    };
    let py = new Float64Array(n);
    // the piste runs along the valley floors: dunes rise beside it, not under it
    for (let i = 0; i < n; i++) py[i] = hillsH(px[i], pz[i]);
    const boxBlur = (arr, W) => {
      const out = new Float64Array(n), pre = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + arr[i];
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - W), b = Math.min(n - 1, i + W); out[i] = (pre[b + 1] - pre[a]) / (b - a + 1); }
      return out;
    };
    py = boxBlur(boxBlur(py, 32), 32);
    for (let i = 1; i < n; i++) { const ds = s[i] - s[i - 1], m = def.maxGrade * ds; py[i] = clamp(py[i], py[i - 1] - m, py[i - 1] + m); }
    for (let i = n - 2; i >= 0; i--) { const ds = s[i + 1] - s[i], m = def.maxGrade * ds; py[i] = clamp(py[i], py[i + 1] - m, py[i + 1] + m); }
    py = boxBlur(boxBlur(py, 8), 8);

    // crests & jumps on the longer straights
    const bumps = [];
    const straights = feats.filter((f) => f.kind === 'S' && f.len > 48 && s[f.i0] > 120 && s[f.i1] < s[n - 1] - 220);
    for (let k = straights.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); const t = straights[k]; straights[k] = straights[j]; straights[j] = t; }
    for (const f of straights.slice(0, def.crests)) {
      const c = Math.round(lerp(f.i0, f.i1, R(0.35, 0.6)));
      // keep the flight on the straight: shorter run-out, smaller jump
      const runOut = s[Math.min(f.i1, n - 1)] - s[c];
      const h0 = R(0.9, 2.1) * def.jump * clamp(runOut / 100, 0.5, 1), w = R(9, 14);
      // the suspension adds its own pop at take-off, so the big ones are scaled back
      const hgt = Math.min(1.6, h0 > 1.1 ? 1.1 + (h0 - 1.1) * 0.6 : h0);
      bumps.push({ i: c, s: s[c], h: hgt, w });
      for (let i = 0; i < n; i++) { const u = (s[i] - s[c]) / w; if (u > -4 && u < 4) py[i] += hgt * Math.exp(-u * u); }
    }
    // small bumps between the crests: short hops at speed on the loose stages,
    // gentle undulations on tarmac. Own RNG so the rest of the stage is unchanged.
    const ripples = [];
    const rough = def.rough != null ? def.rough : ({ sweden: 0.75, finland: 1, spain: 0.3, dakar: 0.9 })[def.theme] || 0.6;
    if (rough > 0) {
      const rb = mulberry32((def.seed * 31 + 7) >>> 0), RB = (a, b) => a + (b - a) * rb();
      const hk = new Float64Array(n); // how sharply the road bends here (1/m)
      for (let i = 3; i < n - 3; i++) {
        const h1 = Math.atan2(px[i] - px[i - 3], pz[i] - pz[i - 3]), h2 = Math.atan2(px[i + 3] - px[i], pz[i + 3] - pz[i]);
        hk[i] = Math.abs(wrap(h2 - h1)) / Math.max(1, (s[i + 3] - s[i - 3]) / 2);
      }
      const clear = (sv) => !bumps.some((b) => sv > b.s - b.w * 2 - 12 && sv < b.s + 65);
      const bend = (c) => { let k = 0; for (let j = Math.max(0, c - 14); j <= Math.min(n - 1, c + 14); j++) k = Math.max(k, hk[j]); return k; };
      const add = (sv, h, w) => {
        let c = Math.round(sv / (s[n - 1] / (n - 1)));
        c = clamp(c, 0, n - 1);
        ripples.push({ i: c, s: s[c], h, w });
        for (let i = Math.max(0, c - Math.ceil(w * 4)); i < Math.min(n, c + Math.ceil(w * 4)); i++) { const u = (s[i] - s[c]) / w; py[i] += h * Math.exp(-u * u); }
      };
      const loose = rough >= 0.5;
      for (let sv = 90; ; ) {
        sv += RB(30, 80) / Math.sqrt(rough);
        if (sv > s[n - 1] - 70) break;
        const c = clamp(Math.round(sv / (s[n - 1] / (n - 1))), 0, n - 1);
        const bk = bend(c);
        if (!clear(sv) || bk > 1 / 45) continue;
        // full size on the straights, small in the bends so they unsettle rather than launch
        const hScale = (0.55 + 0.45 * rough) * clamp(1.4 - bk * 170, 0.35, 1);
        // now and then a short run of two or three (whoops)
        const count = loose && rb() < 0.3 ? 2 + Math.floor(rb() * 2) : 1;
        let sv2 = sv;
        for (let k = 0; k < count; k++) {
          if (sv2 > s[n - 1] - 70 || !clear(sv2)) break;
          const w = loose ? RB(4, 6.5) : RB(6, 10);
          add(sv2, RB(0.14, 0.32) * hScale * (k ? 0.85 : 1), w);
          sv2 += RB(9, 13);
        }
        sv = sv2;
      }
    }
    const slope = new Float32Array(n), curv = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) {
      const d1 = s[i] - s[i - 1], d2 = s[i + 1] - s[i];
      slope[i] = (py[i + 1] - py[i - 1]) / (d1 + d2);
      curv[i] = (2 * ((py[i + 1] - py[i]) / d2 - (py[i] - py[i - 1]) / d1)) / (d1 + d2);
    }
    slope[0] = slope[1]; slope[n - 1] = slope[n - 2];
    { const c2 = boxBlur(curv, 2); for (let i = 0; i < n; i++) curv[i] = c2[i]; }

    // ---- 4. Spatial hash for nearest-road queries --------------------------
    const HC = 26;
    const hash = new Map();
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < n; i++) {
      const k = key(Math.floor(px[i] / HC), Math.floor(pz[i] / HC));
      let a = hash.get(k); if (!a) hash.set(k, (a = [])); a.push(i);
      minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]); minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]);
    }

    const T = {
      def, n, px, pz, py, s, tx, tz, slope, curv, feats, bumps, ripples, terrainH, noise, lakes,
      length: s[n - 1], bounds: { minX, maxX, minZ, maxZ },
      surface: G.SURF[def.surface], offSurface: G.SURF[def.off],
    };
    T.startS = 24; T.carS = 14;
    T.finishS = s[n - 1] - 100;
    T.splits = [T.finishS * 0.34, T.finishS * 0.68];

    T.indexAtS = function (q) {
      let lo = 0, hi = n - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < q) lo = m + 1; else hi = m; }
      return lo;
    };

    // nearest point on the road; fills `o` and returns true, or false if > ~26m away
    T.nearest = function (x, z, o) {
      const ix = Math.floor(x / HC), iz = Math.floor(z / HC);
      let best = 1e18, bi = -1;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const arr = hash.get(key(ix + a, iz + b)); if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const i = arr[k], dx = px[i] - x, dz = pz[i] - z, dd = dx * dx + dz * dz;
          if (dd < best) { best = dd; bi = i; }
        }
      }
      if (bi < 0) { o.ok = false; return false; }
      let bd = 1e18, seg = bi, bt = 0;
      for (let a = bi - 1; a <= bi; a++) {
        if (a < 0 || a + 1 >= n) continue;
        const ex = px[a + 1] - px[a], ez = pz[a + 1] - pz[a];
        const t = clamp(((x - px[a]) * ex + (z - pz[a]) * ez) / (ex * ex + ez * ez), 0, 1);
        const qx = px[a] + ex * t - x, qz = pz[a] + ez * t - z, dd = qx * qx + qz * qz;
        if (dd < bd) { bd = dd; seg = a; bt = t; }
      }
      const a = seg, b = Math.min(n - 1, seg + 1), t = bt;
      const qx = lerp(px[a], px[b], t), qz = lerp(pz[a], pz[b], t);
      const ttx = lerp(tx[a], tx[b], t), ttz = lerp(tz[a], tz[b], t);
      o.ok = true; o.i = a; o.t = t;
      o.d = Math.sqrt(bd);
      o.side = (x - qx) * -ttz + (z - qz) * ttx; // + = right of road
      o.roadY = lerp(py[a], py[b], t);
      o.s = lerp(s[a], s[b], t);
      o.slope = lerp(slope[a], slope[b], t);
      o.curv = lerp(curv[a], curv[b], t);
      o.tx = ttx; o.tz = ttz;
      return true;
    };

    // Ground height beside the road: road surface, then a ditch (or a snowbank in
    // Sweden, which the physics pushes back from), then a smooth blend into the hills.
    const EDGE = { sweden: 0, finland: 0.55, spain: 0.32, dakar: 0.08 };
    const BANK = def.theme === 'sweden' ? 0.8 : 0, BW = 3;
    const DITCH = EDGE[def.theme] != null ? EDGE[def.theme] : 0.5;
    T.bank = BANK ? { h: BANK, w: BW } : null;
    T.edgeY = function (e, roadY) {
      if (e <= 0) return roadY;
      if (BANK) {
        if (e < BW) return roadY + BANK * Math.sin((Math.PI * e) / BW);
        return roadY - 0.22 * smooth(BW, 4, e);
      }
      return roadY - DITCH * smooth(0, 1.6, e);
    };
    T.edgeBase = BANK ? -0.22 : -DITCH;
    T.inLake = function (x, z, m) {
      for (const l of lakes) { const dx = x - l.x, dz = z - l.z, r = l.r + (m || 0); if (dx * dx + dz * dz < r * r) return l; }
      return null;
    };
    T.groundFrom = function (d, roadY, tH) {
      const e = d - HW;
      if (e < 4) return T.edgeY(e, roadY);
      const base = roadY + T.edgeBase;
      return base + (tH - base) * smooth(4, 22, e);
    };
    const tmpQ = {};
    T.ground = function (x, z, q) {
      q = q || tmpQ;
      const tH = terrainH(x, z);
      if (!T.nearest(x, z, q)) return tH;
      return T.groundFrom(q.d, q.roadY, tH);
    };
    // Height used for the terrain mesh: tucked under the road and its edges
    T.meshGround = function (x, z) {
      const tH = terrainH(x, z);
      if (!T.nearest(x, z, tmpQ)) return tH;
      if (tmpQ.d - HW < 4) return tmpQ.roadY + T.edgeBase - 0.3;
      return T.groundFrom(tmpQ.d, tmpQ.roadY, tH);
    };
    T.roadDist = function (x, z) { return T.nearest(x, z, tmpQ) ? tmpQ.d : 1e9; };

    buildNotes(T, rnd);
    buildProps(T, rnd);
    return T;
  }

  // ---- Pace notes -----------------------------------------------------------
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  function buildNotes(T, rnd) {
    const { feats, s } = T;
    const notes = [];
    const corners = feats.filter((f) => f.kind === 'C');
    for (let k = 0; k < corners.length; k++) {
      const c = corners[k];
      const s0 = s[c.i0], s1 = s[Math.min(c.i1, T.n - 1)];
      if (s0 > T.finishS) break;
      const side = c.dir > 0 ? 'right' : 'left';
      let word, short;
      if (c.grade === 0) { word = 'hairpin ' + side; short = 'HP'; }
      else if (c.grade <= 2 && c.ang > 78 * DEG && c.ang < 102 * DEG && c.R < 24) { word = 'square ' + side; short = 'SQ'; }
      else { word = side + ' ' + NUM[c.grade]; short = String(c.grade); }
      const mods = [];
      if (c.grade > 0 && c.ang > 105 * DEG) mods.push('long');
      if (c.grade >= 4 && c.ang < 28 * DEG) mods.push('slight');
      if (c.grade <= 1 && rnd() < 0.6) mods.push("don't cut");
      const next = corners[k + 1];
      let linkWord = '', gap = 1e9;
      if (next) {
        gap = s[next.i0] - s1;
        if (gap < 22) linkWord = 'into';
        else if (gap < 45) linkWord = 'and';
        else if (gap >= 90) linkWord = String(Math.min(400, Math.round(gap / 50) * 50));
      }
      notes.push({
        s: s0, sEnd: s1, dir: c.dir, grade: c.grade, short, mods, link: linkWord, gap,
        angle: c.ang, R: c.R, kind: 'corner', text: [word, ...mods].join(' '),
      });
    }
    for (const b of T.bumps) {
      if (b.s > T.finishS) continue;
      const jump = b.h > 1.37;
      notes.push({ s: b.s - b.w * 1.2, sEnd: b.s + b.w, kind: jump ? 'jump' : 'crest', text: jump ? 'jump' : 'over crest', short: jump ? 'JMP' : 'CR', mods: [], link: '' });
    }
    notes.sort((a, b) => a.s - b.s);
    notes.push({ s: T.finishS, sEnd: T.finishS, kind: 'finish', text: 'flat to finish', short: 'FIN', mods: [], link: '' });
    for (const nt of notes) {
      let say = nt.text;
      if (nt.link === 'into' || nt.link === 'and') say += ' ' + nt.link;
      else if (nt.link) say += ', ' + nt.link;
      nt.say = say;
    }
    T.notes = notes;
  }

  // ---- Roadside props (trees, houses, rocks, markers, spectators) ---------------
  // type: 0 spruce, 1 broadleaf, 2 rock, 3 scots pine, 4 snow pole, 5 chevron, 6 spectator,
  // 7 hay bale, 8 birch, 9 house, 10 olive, 11 cypress, 12 umbrella pine, 13 vine row,
  // 14 stone wall, 15 desert shrub, 16 acacia, 17 date palm, 18 route marker, 19 camel,
  // 20 house (second style)
  const FLORA = {
    sweden: { near: 0.5, far: 1000, mix: [[0, 0.8], [8, 0.18], [2, 0.02]], houses: 7, bales: false, crowd: 0.45 },
    finland: { near: 0.78, far: 1300, mix: [[3, 0.42], [0, 0.3], [8, 0.22], [2, 0.06]], houses: 9, bales: true, crowd: 0.45 },
    spain: { near: 0.3, far: 950, mix: [[10, 0.36], [12, 0.18], [11, 0.14], [1, 0.12], [2, 0.2]], houses: 8, bales: true, crowd: 0.55 },
    dakar: { near: 0.07, far: 520, mix: [[15, 0.52], [2, 0.36], [16, 0.12]], houses: 0, bales: false, crowd: 0.2 },
  };
  G.FLORA = FLORA;
  function buildProps(T, rnd) {
    const def = T.def, theme = def.theme, n = T.n;
    const F = FLORA[theme] || FLORA.finland;
    const R = (a, b) => a + (b - a) * rnd();
    const props = [];
    const q = {};
    const houses = [];
    const clearOf = (x, z, r) => { for (const h of houses) { const dx = h.x - x, dz = h.z - z; if (dx * dx + dz * dz < r * r) return false; } return true; };
    const at = (i, side, e) => [T.px[i] - T.tz[i] * side * (HW + e), T.pz[i] + T.tx[i] * side * (HW + e)];
    const heading = (i) => Math.atan2(T.tx[i], T.tz[i]);
    const tryPlace = (x, z, type, scale, minE) => {
      const near = T.nearest(x, z, q);
      if (near && q.d - HW < minE) return null;
      if (near && (q.s < T.startS + 4 && q.s > T.startS - 30)) return null;
      if (T.lakes.length && T.inLake(x, z, type === 17 ? -1 : 3)) return null;
      const y = near ? T.groundFrom(q.d, q.roadY, T.terrainH(x, z)) : T.terrainH(x, z);
      const p = { x, y, z, type, scale, rot: R(0, Math.PI * 2), e: near ? q.d - HW : 99 };
      props.push(p);
      return p;
    };
    const pickType = () => { let t = rnd(); for (const [ty, w] of F.mix) { t -= w; if (t <= 0) return ty; } return F.mix[0][0]; };
    const sizeFor = (t, far) => (t === 2 ? (far ? R(1, 3.5) : R(0.5, 2.0)) : t === 15 ? R(0.6, 1.4) : far ? R(0.9, 1.5) : R(0.8, 1.35));
    // thin the trees near a lake so the water shows through from the road
    const lakeView = (x, z) => T.lakes.length > 0 && !!T.inLake(x, z, 30) && rnd() < 0.6;
    const addHouse = (x, z, rot) => {
      const p = tryPlace(x, z, rnd() < 0.5 ? 9 : 20, R(0.92, 1.1), 13);
      if (!p) return null;
      p.rot = rot;
      // stand on the highest corner; the stone plinth fills in below
      const ax = Math.sin(rot), az = Math.cos(rot);
      for (const [u, v] of [[-2.6, -3.4], [2.6, -3.4], [-2.6, 3.4], [2.6, 3.4]]) p.y = Math.max(p.y, T.ground(x + az * u + ax * v, z - ax * u + az * v));
      houses.push(p);
      return p;
    };

    // houses first so the trees keep clear of them; one by each lake shore
    if (F.houses) {
      for (const l of T.lakes) {
        const dx = T.px[l.i] - l.x, dz = T.pz[l.i] - l.z, d = Math.hypot(dx, dz) || 1;
        const r = l.r + 9;
        addHouse(l.x + (dx / d) * r, l.z + (dz / d) * r, Math.atan2(dx, dz));
      }
      for (let k = 0, t = 0; k < F.houses && t < 300; t++) {
        const i = Math.floor(R(0.05, 0.95) * n), side = rnd() < 0.5 ? -1 : 1;
        const [x, z] = at(i, side, R(14, 40));
        if (!clearOf(x, z, 34) || (T.lakes.length && T.inLake(x, z, 12))) continue;
        if (addHouse(x, z, heading(i) + (rnd() < 0.5 ? 0 : Math.PI / 2))) k++;
      }
    }
    // trees near the road
    for (let i = 4; i < n - 4; i += 3) {
      for (const side of [-1, 1]) {
        if (rnd() > F.near) continue;
        const e = 4 + Math.pow(rnd(), 1.6) * 34;
        const along = R(-1.5, 1.5);
        const x = T.px[i] - T.tz[i] * side * (HW + e) + T.tx[i] * along;
        const z = T.pz[i] + T.tx[i] * side * (HW + e) + T.tz[i] * along;
        if (!clearOf(x, z, 8) || lakeView(x, z)) continue;
        const t = pickType();
        tryPlace(x, z, t, sizeFor(t, false), t === 15 ? 2.5 : 3.6);
      }
    }
    // far scatter for the skyline
    for (let k = 0; k < F.far; k++) {
      const i = Math.floor(R(0, n));
      const side = rnd() < 0.5 ? -1 : 1;
      const e = 36 + Math.pow(rnd(), 0.8) * 150;
      const x = T.px[i] - T.tz[i] * side * (HW + e) + R(-20, 20);
      const z = T.pz[i] + T.tx[i] * side * (HW + e) + R(-20, 20);
      if (!clearOf(x, z, 8)) continue;
      const t = pickType();
      tryPlace(x, z, t, sizeFor(t, true), 8);
    }

    if (theme === 'sweden') {
      // marker poles on top of the snowbanks
      for (let s0 = 40; s0 < T.finishS + 60; s0 += 32) {
        const i = T.indexAtS(s0);
        for (const side of [-1, 1]) {
          const [x, z] = at(i, side, 1.9);
          props.push({ x, y: T.ground(x, z), z, type: 4, scale: 1, rot: 0, e: 1.9, nocol: true });
        }
      }
    }
    if (theme === 'spain') {
      // vineyards: blocks of rows square to the road
      for (let k = 0, t = 0; k < 14 && t < 240; t++) {
        const i = Math.floor(R(0.04, 0.96) * n), side = rnd() < 0.5 ? -1 : 1;
        const [cx, cz] = at(i, side, R(20, 60));
        if (!clearOf(cx, cz, 26)) continue;
        if (T.nearest(cx, cz, q) && q.d - HW < 16) continue;
        k++;
        const a = heading(i) + (rnd() < 0.5 ? 0 : Math.PI / 2) + R(-0.2, 0.2);
        const ax = Math.sin(a), az = Math.cos(a);
        const rows = 5 + Math.floor(rnd() * 6), segs = 2 + Math.floor(rnd() * 2);
        for (let r = 0; r < rows; r++) for (let sg = 0; sg < segs; sg++) {
          const u = (r - rows / 2) * 2.6, v = (sg - (segs - 1) / 2) * 8.4;
          const x = cx + az * u + ax * v, z = cz - ax * u + az * v;
          const p = tryPlace(x, z, 13, 1, 7);
          if (p) { p.rot = a; p.nocol = true; }
        }
      }
      // dry-stone walls along some of the straights
      for (const f of T.feats) {
        if (f.kind !== 'S' || f.len < 40 || rnd() > 0.5) continue;
        const side = rnd() < 0.5 ? -1 : 1, e = R(5.5, 8);
        const sEnd = T.s[Math.min(f.i1, n - 1)] - 4;
        for (let s0 = T.s[f.i0] + 4; s0 < sEnd; s0 += 3) {
          if (s0 < T.startS + 40 || s0 > T.finishS - 10) continue;
          const i = T.indexAtS(s0);
          const [x, z] = at(i, side, e);
          if (!clearOf(x, z, 6)) continue;
          const p = tryPlace(x, z, 14, 1, e - 0.6);
          if (p) { p.rot = heading(i); p.h = 1.0; }
        }
      }
    }
    if (theme === 'dakar') {
      // route markers: tall posts with a flag, alternating sides
      let side = 1;
      for (let s0 = 60; s0 < T.finishS; s0 += 170) {
        const i = T.indexAtS(s0);
        const [x, z] = at(i, side, 2.4);
        props.push({ x, y: T.ground(x, z), z, type: 18, scale: 1, rot: heading(i), e: 2.4, nocol: true });
        side = -side;
      }
      // camel trains out in the dunes
      for (let k = 0; k < 4; k++) {
        const i = Math.floor(R(0.1, 0.9) * n), side2 = rnd() < 0.5 ? -1 : 1;
        const [cx, cz] = at(i, side2, R(30, 80));
        const a = R(0, Math.PI * 2), cnt = 3 + Math.floor(rnd() * 4);
        for (let c = 0; c < cnt; c++) {
          const p = tryPlace(cx + Math.sin(a) * c * 3.4 + R(-0.6, 0.6), cz + Math.cos(a) * c * 3.4 + R(-0.6, 0.6), 19, R(0.95, 1.05), 20);
          if (p) p.rot = a + R(-0.3, 0.3);
        }
      }
      // palms round the oasis
      for (const l of T.lakes) {
        for (let k = 0; k < 30; k++) {
          const a = R(0, Math.PI * 2), r = l.r + R(0.5, 14);
          tryPlace(l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, 17, R(0.85, 1.25), 6);
        }
      }
    }

    // chevrons on the outside of tight corners, spectators on the inside of some
    for (const nt of T.notes) {
      if (nt.kind !== 'corner') continue;
      const mid = T.indexAtS((nt.s + nt.sEnd) / 2);
      if (nt.grade <= 2) {
        const outSide = -nt.dir; // right-hander: outside is the left
        for (const off of [-6, 0, 6]) {
          const i = T.indexAtS((nt.s + nt.sEnd) / 2 + off);
          const e = HW + 4.6;
          const x = T.px[i] - T.tz[i] * outSide * e, z = T.pz[i] + T.tx[i] * outSide * e;
          if (T.nearest(x, z, q) && q.d < HW + 3.5) continue;
          // board faces back toward the approaching car
          const rot = Math.atan2(-T.tx[i], -T.tz[i]);
          props.push({ x, y: T.ground(x, z), z, type: 5, scale: 1, rot, dir: nt.dir, e });
        }
        if (F.bales) {
          const i = mid;
          const e = HW + 3.2;
          const x = T.px[i] - T.tz[i] * outSide * e, z = T.pz[i] + T.tx[i] * outSide * e;
          if (T.nearest(x, z, q) && q.d > HW + 2.5) props.push({ x, y: T.ground(x, z), z, type: 7, scale: 1, rot: heading(i), e, h: 1.2 });
        }
      }
      if (nt.grade <= 3 && rnd() < F.crowd) {
        const inSide = nt.dir;
        const count = 4 + Math.floor(rnd() * 7);
        for (let k = 0; k < count; k++) {
          const i = T.indexAtS((nt.s + nt.sEnd) / 2 + R(-12, 12));
          const e = HW + R(9, 14);
          const x = T.px[i] - T.tz[i] * inSide * e + R(-1, 1), z = T.pz[i] + T.tx[i] * inSide * e + R(-1, 1);
          if (T.nearest(x, z, q) && q.d < HW + 8) continue;
          if (!clearOf(x, z, 6)) continue;
          const p = tryPlace(x, z, 6, R(0.92, 1.08), 8);
          if (p) { p.rot = Math.atan2(T.px[i] - x, T.pz[i] - z); p.color = Math.floor(rnd() * 8); }
        }
      }
    }
    // spectators at the start
    for (let k = 0; k < 14; k++) {
      const i = T.indexAtS(T.startS + R(4, 40));
      const side = k % 2 ? 1 : -1;
      const e = HW + R(5, 9);
      const x = T.px[i] - T.tz[i] * side * e, z = T.pz[i] + T.tx[i] * side * e;
      props.push({ x, y: T.ground(x, z), z, type: 6, scale: R(0.92, 1.08), rot: Math.atan2(T.px[i] - x, T.pz[i] - z), e, color: Math.floor(rnd() * 8) });
    }
    T.props = props;

    // collision hash for things near the road
    const CC = 8;
    const col = new Map();
    const ck = (ix, iz) => (ix + 8192) * 16384 + (iz + 8192);
    const RAD = { 0: 0.55, 1: 0.6, 2: 0.9, 3: 0.5, 5: 0.25, 6: 0.35, 7: 0.7, 8: 0.32, 10: 0.55, 11: 0.45, 12: 0.5, 16: 0.4, 17: 0.4, 19: 0.8 };
    const SCALED = { 0: 1, 1: 1, 2: 1, 3: 1, 8: 1, 10: 1, 11: 1, 12: 1, 16: 1, 17: 1 };
    const addCol = (c) => {
      const k = ck(Math.floor(c.x / CC), Math.floor(c.z / CC));
      let a = col.get(k); if (!a) col.set(k, (a = [])); a.push(c);
    };
    for (const p of props) {
      if (p.nocol || p.e > 30) continue;
      const ax = Math.sin(p.rot), az = Math.cos(p.rot);
      if (p.type === 14) { // a 3 m wall segment is two overlapping circles
        for (const u of [-0.8, 0.8]) addCol({ x: p.x + ax * u, y: p.y, z: p.z + az * u, r: 0.75, type: 14, h: 1.0 });
        continue;
      }
      if (p.type === 9 || p.type === 20) { // houses: two circles along the long side
        for (const u of [-1.2, 1.2]) addCol({ x: p.x + ax * u * p.scale, y: p.y, z: p.z + az * u * p.scale, r: 2.3 * p.scale, type: 9 });
        continue;
      }
      if (RAD[p.type] == null) continue;
      p.r = RAD[p.type] * (SCALED[p.type] ? p.scale : 1);
      addCol(p);
    }
    T.colliders = function (x, z, fn) {
      const ix = Math.floor(x / CC), iz = Math.floor(z / CC);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const arr = col.get(ck(ix + a, iz + b)); if (!arr) continue;
        for (let k = 0; k < arr.length; k++) fn(arr[k]);
      }
    };
  }

  G.buildStage = buildStage;
})(PR);
if (typeof module !== 'undefined') module.exports = PR;
