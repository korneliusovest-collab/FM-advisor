// Pacenote Rally — the cars: names, classes, paint schemes, handling and layout.
// The 3D models are built in world.js (G.buildCar); handling is used by physics.js.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';

  // phys:
  //   pow    engine pull          top   top speed           trac  traction limit off the line
  //   grip   cornering grip       loose extra grip factor on loose surfaces
  //   rot    how far the nose rotates past the path (tail-happiness)
  //   pwr    extra rotation on throttle (+ oversteer, − understeer)
  //   slide  drift angle the car settles at before it leans back (rad)
  //   resp   how quickly the yaw follows the wheel
  //   circle how much grip throttle and brakes take away from cornering
  //   wb     wheelbase (m)      hit  [offset, radius] of the two collision circles
  // sound: pitch of the engine note, sub-octave level, lift-off pops, turbo whistle
  G.CARS = [
    {
      id: 'hatch', name: 'Club Hatch', cls: 'club', year: 'Today', drive: 'FWD', num: 7,
      blurb: 'Balanced and forgiving. The target times were set in this one.',
      stats: { power: 5, traction: 6, agility: 6 },
      phys: { pow: 1, top: 1, trac: 1, grip: 1, loose: 1, rot: 1, pwr: 0, slide: 0.42, resp: 1, wb: 2.55, hit: [1.15, 0.95] },
      sound: { pitch: 1, sub: 0.5, pops: 1, turbo: 0 },
      wheel: { r: 0.34, w: 0.26, x: 0.8, zf: 1.28, zr: -1.27, spokes: 2, rim: 0xe9e9e9 },
      eye: [1.28, 0.35], shadow: [2.6, 5.0],
      paints: [
        { name: 'Arctic', body: 0xf3f4f6, accent: 0x1d5fd1, accent2: 0xe8262b },
        { name: 'Hornet', body: 0xffcf1f, accent: 0x15171a, accent2: 0x15171a },
        { name: 'Ember', body: 0xd91f26, accent: 0xffffff, accent2: 0x15171a },
        { name: 'Moss', body: 0x1d6b45, accent: 0xf2f2f2, accent2: 0xffcf1f },
      ],
    },
    {
      id: 'mini', name: 'Morris Mini', cls: '60s', year: 1965, drive: 'FWD', num: 37,
      blurb: 'Tiny, light and darty. Short on power, so carry your speed through the corners.',
      stats: { power: 2, traction: 5, agility: 9 },
      phys: { pow: 0.74, top: 0.84, trac: 0.94, grip: 1.0, loose: 1, rot: 0.85, pwr: -0.05, slide: 0.38, resp: 1.25, wb: 2.04, hit: [0.75, 0.78] },
      sound: { pitch: 1.18, sub: 0.3, pops: 0, turbo: 0 },
      wheel: { r: 0.265, w: 0.18, x: 0.6, zf: 1.02, zr: -1.02, spokes: 4, rim: 0x8d9197, spokeCol: 0xc9ccd0 },
      eye: [1.08, 0.05], shadow: [2.0, 3.7],
      paints: [
        { name: 'Monte', body: 0xc4161c, roof: 0xf1eee4, accent: 0xf1eee4, accent2: 0x15171a },
        { name: 'Racing green', body: 0x123f2a, roof: 0xf1eee4, accent: 0xf1eee4, accent2: 0x15171a },
        { name: 'Snowberry', body: 0xf1eee4, roof: 0x15171a, accent: 0x15171a, accent2: 0xc4161c },
      ],
    },
    {
      id: 'p205', name: 'Peugeot 205 T16', cls: 'grB', year: 1985, drive: '4WD', num: 2,
      blurb: 'Group B four-wheel drive and a turbo. Enormous traction on loose surfaces.',
      stats: { power: 8, traction: 9, agility: 6 },
      phys: { pow: 1.22, top: 1.07, trac: 1.22, grip: 1.02, loose: 1.03, rot: 0.92, pwr: 0.05, slide: 0.42, resp: 1, circle: 0.16, wb: 2.54, hit: [1.05, 0.93] },
      sound: { pitch: 0.95, sub: 0.55, pops: 1.6, turbo: 1 },
      wheel: { r: 0.33, w: 0.25, x: 0.74, zf: 1.25, zr: -1.29, spokes: 3, rim: 0xf2f2f2, spokeCol: 0xd8d8d8 },
      eye: [1.22, 0.05], shadow: [2.6, 4.7],
      paints: [
        { name: 'Works', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0xe3262b, accent3: 0xf6c21c },
        { name: 'Midnight', body: 0x172a55, accent: 0xffffff, accent2: 0xe3262b, accent3: 0xffffff },
        { name: 'Graphite', body: 0x2a2d33, accent: 0xe3262b, accent2: 0xf3f4f6, accent3: 0xe3262b },
      ],
    },
    {
      id: 'fulmine', name: 'Fulmine B', cls: 'grB', year: 1986, drive: 'RWD', num: 4,
      blurb: 'Mid-engined Group B wedge. The fastest on tarmac, and the tail always wants to come round.',
      stats: { power: 9, traction: 4, agility: 7 },
      phys: { pow: 1.3, top: 1.1, trac: 0.95, grip: 1.05, loose: 0.96, rot: 1.15, pwr: 0.1, slide: 0.46, resp: 1.05, circle: 0.3, wb: 2.45, hit: [1.15, 0.98] },
      sound: { pitch: 0.8, sub: 0.75, pops: 1.4, turbo: 0 },
      wheel: { r: 0.33, w: 0.3, x: 0.8, zf: 1.22, zr: -1.23, spokes: 5 },
      eye: [1.0, -0.2], shadow: [2.7, 4.9],
      paints: [
        { name: 'Rosso', body: 0xc90f17, accent: 0xffffff, accent2: 0x15171a, rim: 0xc9a227, spoke: 0xa8862a },
        { name: 'Bianco', body: 0xf3f4f6, accent: 0xc90f17, accent2: 0x15171a, rim: 0xc9a227, spoke: 0xa8862a },
        { name: 'Giallo', body: 0xf2c200, accent: 0x15171a, accent2: 0x15171a, rim: 0x2a2c30, spoke: 0x45484d },
      ],
    },
  ];

  // Classes group comparable cars: leaderboards, the other crews and rallies are all per class.
  G.CLASSES = [
    { id: 'club', short: 'Club', name: 'Club', long: 'Club hatchback', years: 'Today' },
    { id: '60s', short: '60s', name: '1960s', long: 'Sixties', years: '1960–69' },
    { id: '70s', short: '70s', name: '1970s', long: 'Seventies', years: '1970–81' },
    { id: 'grB', short: 'Gr B', name: 'Group B', long: 'Group B', years: '1982–86' },
    { id: 'grA', short: 'Gr A', name: 'Group A', long: 'Group A', years: '1987–96' },
    { id: '90s', short: '90s', name: '1990s', long: 'World Rally Cars, nineties', years: '1997–99' },
    { id: '00s', short: '00s', name: '2000s', long: 'World Rally Cars, 2000s', years: '2000–10' },
    { id: '10s', short: '10s', name: '2010s', long: 'World Rally Cars, 2010s', years: '2011–21' },
    { id: '20s', short: '20s', name: '2020s', long: 'Rally1 hybrids', years: '2022–' },
    { id: 'special', short: '★', name: 'Special', long: 'One of a kind', years: 'One-off' },
  ];
  G.classById = (id) => G.CLASSES.find((c) => c.id === id) || G.CLASSES[0];

  // The era cars share one parametric model (genericCar in world.js). This fills in
  // the wheels, collision circles, bonnet camera, shadow and stat bars from the body.
  function era(o) {
    const M = o.model, wb = o.phys.wb, wr = o.wheel || {};
    const out = M.arches === 'wide' ? 0.07 : M.arches === 'box' ? 0.05 : M.arches === 'lip' ? 0.02 : 0;
    const r = wr.r || 0.33, w = wr.w || 0.25;
    o.wheel = Object.assign({ x: M.W / 2 + out - w / 2 + 0.03, zf: wb / 2 + (M.shift || 0), zr: -wb / 2 + (M.shift || 0), spokes: 5 }, wr, { r, w });
    o.phys.hit = o.phys.hit || [Math.max(0.6, M.L / 2 - 0.9), M.W / 2 + 0.1];
    o.eye = o.eye || [M.belt + 0.3, M.ws - 0.25];
    o.shadow = o.shadow || [M.W + 0.9, M.L + 0.9];
    const P = Object.assign({ pow: 1, trac: 1, loose: 1, rot: 1, resp: 1 }, o.phys);
    const r10 = (v) => Math.max(1, Math.min(10, Math.round(v)));
    o.stats = o.stats || {
      power: r10((P.pow - 0.6) / 0.08),
      traction: r10(6 + (P.trac - 1) * 12 + (P.loose - 1) * 20 - (o.drive === 'RWD' ? 1 : 0)),
      agility: r10(6 + (P.resp - 1) * 10 + (P.rot - 1) * 6 + (2.55 - wb) * 3),
    };
    return o;
  }

  G.CARS.push(
    // ---- 1960s ----
    era({
      id: 'saab96', name: 'Saab 96', cls: '60s', year: 1962, drive: 'FWD', num: 283,
      blurb: 'A rounded little Swede that tows itself out of corners. Left-foot-brake it into a slide.',
      phys: { pow: 0.78, top: 0.88, trac: 0.97, grip: 0.98, loose: 1.03, rot: 0.86, pwr: -0.06, slide: 0.4, resp: 1.05, circle: 0.3, wb: 2.5 },
      sound: { pitch: 1.2, sub: 0.3, pops: 0.2, turbo: 0 },
      wheel: { r: 0.29, w: 0.17, spokes: 4, rim: 0xd9dadc, spokeCol: 0xb9bcc0 },
      model: { prof: [[-2.02, 0.3], [-2.1, 0.42], [-2.1, 0.62], [-2.03, 0.74], [-1.88, 0.82], [-1.55, 0.86], [0.78, 0.86], [1.35, 0.85], [1.72, 0.81], [1.95, 0.74], [2.07, 0.64], [2.1, 0.44], [2.04, 0.3]], glassProf: [[-1.55, 0.85], [-1.05, 1.17], [-0.7, 1.36], [-0.3, 1.43], [0.2, 1.42], [0.78, 0.85]], doors: 2, L: 4.2, W: 1.58, nose: 0.74, belt: 0.86, deck: 0.8, roof: 1.42, ws: 0.78, rf: 0.2, rr: -0.78, rw: -1.55, noseRound: 0.38, noseLen: 0.75, noseTaper: 0.22, tailTaper: 0.16, tailLen: 0.6, tumble: 0.22, cw: 0.3,
        lamps: 'round2', grille: 'chrome', bumpers: 'chrome', tails: 'round', arches: 'none', spots: 2, wing: 'none', pattern: [], numS: 0.38 },
      paints: [
        { name: 'Cherry', body: 0xb3121a, accent: 0xf2efe6, accent2: 0x15171a },
        { name: 'Sage', body: 0x7d9474, accent: 0xf2efe6, accent2: 0x15171a },
        { name: 'Cream', body: 0xece2c6, accent: 0x15171a, accent2: 0xb3121a },
      ],
    }),
    era({
      id: 'cortina', name: 'Lotus Cortina', cls: '60s', year: 1965, drive: 'RWD', num: 49,
      blurb: 'A light saloon with a twin-cam and rear drive. The tail steps out early and stays out.',
      phys: { pow: 0.84, top: 0.9, trac: 0.9, grip: 0.96, loose: 0.98, rot: 1.06, pwr: 0.08, slide: 0.46, resp: 1.0, circle: 0.32, wb: 2.49 },
      sound: { pitch: 1.1, sub: 0.4, pops: 0.6, turbo: 0 },
      wheel: { r: 0.29, w: 0.18, spokes: 4, rim: 0xd9dadc, spokeCol: 0xb9bcc0 },
      model: { doors: 2, L: 4.27, W: 1.59, nose: 0.8, belt: 0.92, deck: 0.9, roof: 1.37, ws: 0.98, rf: 0.48, rr: -0.55, rw: -1.15, noseRound: 0.1, noseTaper: 0.06, tailTaper: 0.04, tumble: 0.12, cw: 0.26,
        lamps: 'round2', grille: 'chrome', bumpers: 'chrome', tails: 'round', arches: 'none', spots: 2, wing: 'none', pattern: ['side'], numS: 0.38 },
      paints: [
        { name: 'Ermine', body: 0xf1efe8, accent: 0x1f5c34, accent2: 0x1f5c34 },
        { name: 'Monza', body: 0xb8141b, accent: 0xf1efe8, accent2: 0xf1efe8 },
        { name: 'Navy', body: 0x1c2a4a, accent: 0xf1efe8, accent2: 0xc9a227 },
      ],
    }),
    // ---- 1970s ----
    era({
      id: 'escort2', name: 'Ford Escort RS1800', cls: '70s', year: 1977, drive: 'RWD', num: 5,
      blurb: 'The classic rear-drive box. Flick it in, catch it on the throttle, repeat.',
      phys: { pow: 0.97, top: 0.95, trac: 0.94, grip: 1.0, loose: 1.0, rot: 1.08, pwr: 0.09, slide: 0.48, resp: 1.06, circle: 0.3, wb: 2.4 },
      sound: { pitch: 1.12, sub: 0.45, pops: 1.0, turbo: 0 },
      wheel: { r: 0.31, w: 0.22, spokes: 4, rim: 0xe9e9e9, spokeCol: 0xbfc2c6 },
      model: { doors: 2, L: 4.0, W: 1.6, nose: 0.78, belt: 0.9, deck: 0.88, roof: 1.35, ws: 0.9, rf: 0.4, rr: -0.6, rw: -1.15, noseRound: 0.1, noseTaper: 0.06, tailTaper: 0.04, tumble: 0.12, cw: 0.26,
        lamps: 'rect', grille: 'black', bumpers: 'black', tails: 'rect', arches: 'box', spots: 4, wing: 'none', pattern: ['side'], numS: 0.38 },
      paints: [
        { name: 'Diamond', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0xd8222a },
        { name: 'Signal', body: 0xe86a1c, accent: 0x15171a, accent2: 0x15171a },
        { name: 'Daytona', body: 0xf1c21b, accent: 0x15171a, accent2: 0x15171a },
      ],
    }),
    era({
      id: 'stratos', name: 'Lancia Stratos', cls: '70s', year: 1975, drive: 'RWD', num: 1,
      blurb: 'A mid-engined wedge on a tiny wheelbase. Brilliant on tarmac, a handful everywhere else.',
      phys: { pow: 1.06, top: 1.0, trac: 0.98, grip: 1.03, loose: 0.97, rot: 1.15, pwr: 0.09, slide: 0.46, resp: 1.15, circle: 0.3, wb: 2.18 },
      sound: { pitch: 0.92, sub: 0.6, pops: 1.2, turbo: 0 },
      wheel: { r: 0.32, w: 0.26, spokes: 5, rim: 0xd8d9db, spokeCol: 0xa9acb0 },
      model: { prof: [[-1.8, 0.28], [-1.86, 0.4], [-1.86, 0.84], [-1.8, 0.92], [-0.72, 0.9], [0.62, 0.84], [1.35, 0.67], [1.78, 0.53], [1.86, 0.42], [1.8, 0.28]], glassProf: [[-0.72, 0.89], [-0.5, 1.1], [0.02, 1.11], [0.62, 0.83]], doors: 2, L: 3.71, W: 1.75, sill: 0.28, nose: 0.56, belt: 0.84, deck: 0.92, roof: 1.1, ws: 0.62, rf: -0.02, rr: -0.5, rw: -0.72, noseRound: 0.55, noseLen: 0.95, noseTaper: 0.18, tailTaper: 0.05, tumble: 0.3, glassIn: 0.3, cw: 0.16, bp: -0.36,
        lamps: 'none', grille: 'slot', bumpers: 'body', tails: 'round', arches: 'box', spots: 0, wing: 'lip', parts: ['pod', 'sideintake', 'nob', 'louvres', 'roofspoiler'], pattern: ['stripes'], numS: 0.36, numZ: 0.1 },
      paints: [
        { name: 'Verde', body: 0x1e6b3c, accent: 0xf3f4f6, accent2: 0xf3f4f6 },
        { name: 'Arancio', body: 0xe8601c, accent: 0x15171a, accent2: 0x15171a },
        { name: 'Bianco', body: 0xf3f4f6, accent: 0xd8222a, accent2: 0x1b3c94 },
      ],
    }),
    era({
      id: 'a110', name: 'Alpine A110', cls: '70s', year: 1973, drive: 'RWD', num: 18,
      blurb: 'Light, low and rear-engined. Huge traction out of hairpins, but lift mid-corner and it bites.',
      phys: { pow: 0.93, top: 0.96, trac: 1.04, grip: 1.0, loose: 1.0, rot: 1.2, pwr: 0.08, slide: 0.46, resp: 1.15, circle: 0.3, wb: 2.1 },
      sound: { pitch: 1.08, sub: 0.45, pops: 0.8, turbo: 0 },
      wheel: { r: 0.29, w: 0.2, spokes: 4, rim: 0xd9dadc, spokeCol: 0xb9bcc0 },
      model: { prof: [[-1.86, 0.27], [-1.93, 0.4], [-1.92, 0.62], [-1.84, 0.72], [-1.6, 0.77], [0.52, 0.78], [1.15, 0.73], [1.62, 0.64], [1.88, 0.5], [1.93, 0.38], [1.86, 0.27]], glassProf: [[-1.6, 0.77], [-1.05, 1.03], [-0.55, 1.12], [0.08, 1.12], [0.52, 0.77]], doors: 2, L: 3.85, W: 1.55, sill: 0.27, nose: 0.6, belt: 0.78, deck: 0.74, roof: 1.12, ws: 0.52, rf: 0.08, rr: -0.55, rw: -1.6, noseRound: 0.45, noseLen: 0.8, noseTaper: 0.22, tailTaper: 0.16, tailLen: 0.55, tumble: 0.18, cw: 0.22, shift: -0.12,
        lamps: 'round4', grille: 'none', bumpers: 'chrome', tails: 'round', arches: 'lip', spots: 0, wing: 'none', parts: ['louvres'], pattern: [], numS: 0.34 },
      paints: [
        { name: 'Bleu', body: 0x1d4f9e, accent: 0xf3f4f6, accent2: 0xf3f4f6 },
        { name: 'Blanc', body: 0xf0efe9, accent: 0x1d4f9e, accent2: 0xd8222a },
        { name: 'Jaune', body: 0xf2c51c, accent: 0x15171a, accent2: 0x15171a },
      ],
    }),
    // ---- Group B ----
    era({
      id: 'quattro', name: 'Audi Quattro S1', cls: 'grB', year: 1985, drive: '4WD', num: 6,
      blurb: 'Five cylinders, a turbo and four-wheel drive. Heavy in the nose: slow in, very fast out.',
      phys: { pow: 1.32, top: 1.09, trac: 1.22, grip: 1.0, loose: 1.03, rot: 0.8, pwr: -0.06, slide: 0.4, resp: 0.92, circle: 0.18, wb: 2.22 },
      sound: { pitch: 0.82, sub: 0.7, pops: 1.8, turbo: 1 },
      wheel: { r: 0.33, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.15, W: 1.8, nose: 0.74, belt: 0.96, deck: 0.94, roof: 1.34, ws: 0.82, rf: 0.2, rr: -0.62, rw: -1.25, noseRound: 0.14, noseTaper: 0.06, tailTaper: 0.05, tumble: 0.12, cw: 0.28,
        lamps: 'rect', grille: 'black', bumpers: 'body', tails: 'bar', arches: 'box', spots: 0, wing: 'quattro', parts: ['pod', 'hoodvents', 'splitter', 'blackpillars'], pattern: ['side'], numS: 0.38 },
      paints: [
        { name: 'Alpine', body: 0xf3f4f6, accent: 0xd8222a, accent2: 0x15171a },
        { name: 'Tornado', body: 0xc8141c, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'Graphite', body: 0x2a2d33, accent: 0xf2c51c, accent2: 0xd8222a },
      ],
    }),
    // ---- Group A ----
    era({
      id: 'delta', name: 'Lancia Delta Integrale', cls: 'grA', year: 1989, drive: '4WD', num: 8,
      blurb: 'The boxy hatch that won everything. Balanced, quick to turn and easy to trust.',
      phys: { pow: 1.08, top: 1.0, trac: 1.16, grip: 1.04, loose: 1.03, rot: 0.96, pwr: 0.02, slide: 0.42, resp: 1.06, circle: 0.18, wb: 2.48 },
      sound: { pitch: 0.96, sub: 0.55, pops: 1.4, turbo: 1 },
      wheel: { r: 0.32, w: 0.25, spokes: 5, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 4, L: 3.9, W: 1.77, nose: 0.8, belt: 1.0, deck: 1.0, roof: 1.38, ws: 0.98, rf: 0.25, rr: -1.45, rw: -1.8, noseRound: 0.1, noseTaper: 0.05, tailTaper: 0.04, tumble: 0.1, cw: 0.3,
        lamps: 'round4', grille: 'black', bumpers: 'black', tails: 'rect', arches: 'box', spots: 2, wing: 'roof', parts: ['hoodvents'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Bianco', body: 0xf3f4f6, accent: 0xd8222a, accent2: 0x15171a },
        { name: 'Rosso', body: 0xc4161c, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'Verde', body: 0x2b5f3b, accent: 0xf2c51c, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'celica', name: 'Toyota Celica GT-Four', cls: 'grA', year: 1992, drive: '4WD', num: 3,
      blurb: 'A long, stable coupé. Calm at big speed, and it pulls hard out of the fast corners.',
      phys: { pow: 1.1, top: 1.03, trac: 1.15, grip: 1.03, loose: 1.02, rot: 0.9, pwr: -0.02, slide: 0.42, resp: 0.98, circle: 0.2, wb: 2.53 },
      sound: { pitch: 0.94, sub: 0.55, pops: 1.3, turbo: 1 },
      wheel: { r: 0.33, w: 0.25, spokes: 5, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { prof: [[-2.13, 0.3], [-2.2, 0.44], [-2.2, 0.82], [-2.12, 0.94], [-1.75, 0.93], [0.86, 0.94], [1.6, 0.8], [2.05, 0.66], [2.2, 0.52], [2.2, 0.42], [2.13, 0.3]], glassProf: [[-1.75, 0.93], [-1.2, 1.18], [-0.72, 1.29], [0.06, 1.3], [0.86, 0.93]], doors: 2, L: 4.4, W: 1.75, nose: 0.68, belt: 0.94, deck: 0.94, roof: 1.3, ws: 0.86, rf: 0.06, rr: -0.72, rw: -1.75, noseRound: 0.32, noseLen: 0.7, noseTaper: 0.12, tailTaper: 0.06, tumble: 0.14, cw: 0.24,
        lamps: 'oval', grille: 'slot', bumpers: 'body', tails: 'bar', arches: 'box', spots: 0, wing: 'tail', parts: ['pod', 'hoodvents'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Super red', body: 0xc8141c, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'Super white', body: 0xf3f4f6, accent: 0xc8141c, accent2: 0x15171a },
        { name: 'Black', body: 0x1b1d21, accent: 0xc8141c, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'escortcos', name: 'Ford Escort RS Cosworth', cls: 'grA', year: 1994, drive: '4WD', num: 14,
      blurb: 'Grip from the huge two-tier wing. Planted at speed; drive it neatly rather than sideways.',
      phys: { pow: 1.12, top: 1.02, trac: 1.15, grip: 1.06, loose: 1.02, rot: 0.92, pwr: 0.0, slide: 0.42, resp: 1.0, circle: 0.19, wb: 2.55 },
      sound: { pitch: 0.92, sub: 0.6, pops: 1.4, turbo: 1 },
      wheel: { r: 0.33, w: 0.25, spokes: 5, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.21, W: 1.74, nose: 0.72, belt: 0.98, deck: 0.98, roof: 1.4, ws: 0.92, rf: 0.2, rr: -1.2, rw: -1.75, noseRound: 0.22, noseTaper: 0.1, tailTaper: 0.06, tumble: 0.14, cw: 0.28,
        lamps: 'rect', grille: 'slot', bumpers: 'body', tails: 'rect', arches: 'box', spots: 2, wing: 'whale', parts: ['hoodvents', 'splitter'], pattern: ['side'], numS: 0.38 },
      paints: [
        { name: 'Diamond', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0x1b3c94 },
        { name: 'Imperial', body: 0x1b3c94, accent: 0xf3f4f6, accent2: 0xf3f4f6 },
        { name: 'Ebony', body: 0x1b1d21, accent: 0xe86a1c, accent2: 0xe86a1c },
      ],
    }),
    // ---- 1990s World Rally Cars ----
    era({
      id: 'impreza', name: 'Subaru Impreza WRC', cls: '90s', year: 1997, drive: '4WD', num: 11,
      blurb: 'The flat-four saloon with the big wing. Turns in sharply and puts the power down early.',
      phys: { pow: 1.17, top: 1.04, trac: 1.2, grip: 1.08, loose: 1.04, rot: 0.98, pwr: 0.03, slide: 0.44, resp: 1.06, circle: 0.16, wb: 2.52 },
      sound: { pitch: 0.86, sub: 0.75, pops: 1.6, turbo: 1 },
      wheel: { r: 0.33, w: 0.26, spokes: 6, rim: 0xc9a227, spokeCol: 0xa8862a },
      model: { doors: 4, L: 4.34, W: 1.77, nose: 0.74, belt: 0.98, deck: 0.98, roof: 1.39, ws: 0.92, rf: 0.32, rr: -0.72, rw: -1.3, noseRound: 0.22, noseTaper: 0.1, tailTaper: 0.05, tumble: 0.13, cw: 0.26,
        lamps: 'rect', grille: 'slot', bumpers: 'body', tails: 'rect', arches: 'wide', spots: 0, wing: 'tail', parts: ['scoop', 'roofvent', 'splitter', 'fogs'], pattern: ['side'], numS: 0.38 },
      paints: [
        { name: 'Blue', body: 0x1a3a8c, accent: 0xf5c518, accent2: 0xf3f4f6, rim: 0xc9a227, spoke: 0xa8862a },
        { name: 'White', body: 0xf3f4f6, accent: 0x1a3a8c, accent2: 0xf5c518, rim: 0xc9a227, spoke: 0xa8862a },
        { name: 'Black', body: 0x1b1d21, accent: 0xc9a227, accent2: 0xf3f4f6, rim: 0x2a2c30, spoke: 0x45484d },
      ],
    }),
    era({
      id: 'lancer', name: 'Mitsubishi Lancer Evo VI', cls: '90s', year: 1999, drive: '4WD', num: 9,
      blurb: 'Active diffs make it rotate on the throttle. Point, squirt, and it does the rest.',
      phys: { pow: 1.18, top: 1.04, trac: 1.22, grip: 1.07, loose: 1.04, rot: 1.0, pwr: 0.06, slide: 0.44, resp: 1.04, circle: 0.15, wb: 2.51 },
      sound: { pitch: 0.98, sub: 0.6, pops: 1.6, turbo: 1 },
      wheel: { r: 0.33, w: 0.26, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 4, L: 4.35, W: 1.77, nose: 0.76, belt: 0.99, deck: 0.99, roof: 1.41, ws: 0.95, rf: 0.33, rr: -0.75, rw: -1.3, noseRound: 0.15, noseTaper: 0.08, tailTaper: 0.05, tumble: 0.13, cw: 0.26,
        lamps: 'rect', grille: 'mesh', bumpers: 'body', tails: 'rect', arches: 'wide', spots: 0, wing: 'tail', parts: ['hoodvents', 'roofvent', 'splitter', 'fogs'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Passion red', body: 0xc8141c, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'Scotia white', body: 0xf3f4f6, accent: 0xc8141c, accent2: 0x15171a },
        { name: 'Pyrenees black', body: 0x1b1d21, accent: 0xc8141c, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'corolla', name: 'Toyota Corolla WRC', cls: '90s', year: 1998, drive: '4WD', num: 10,
      blurb: 'Compact and stable, with a wide, flat torque curve. Quick everywhere, scary nowhere.',
      phys: { pow: 1.16, top: 1.05, trac: 1.2, grip: 1.08, loose: 1.03, rot: 0.95, pwr: 0.0, slide: 0.43, resp: 1.02, circle: 0.16, wb: 2.47 },
      sound: { pitch: 0.98, sub: 0.55, pops: 1.5, turbo: 1 },
      wheel: { r: 0.33, w: 0.26, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.1, W: 1.77, nose: 0.72, belt: 0.98, deck: 0.98, roof: 1.38, ws: 0.92, rf: 0.2, rr: -1.25, rw: -1.82, noseRound: 0.24, noseTaper: 0.1, tailTaper: 0.06, tumble: 0.13, cw: 0.3,
        lamps: 'rect', grille: 'slot', bumpers: 'body', tails: 'rect', arches: 'wide', spots: 0, wing: 'wrc', parts: ['hoodvents', 'roofvent', 'splitter'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Red', body: 0xc8141c, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'White', body: 0xf3f4f6, accent: 0xc8141c, accent2: 0x1b3c94 },
        { name: 'Black', body: 0x1b1d21, accent: 0xf3f4f6, accent2: 0xc8141c },
      ],
    }),
    // ---- 2000s World Rally Cars ----
    era({
      id: 'p206', name: 'Peugeot 206 WRC', cls: '00s', year: 2000, drive: '4WD', num: 21,
      blurb: 'Short, pointy and eager. It changes direction like a go-kart.',
      phys: { pow: 1.21, top: 1.05, trac: 1.24, grip: 1.11, loose: 1.05, rot: 1.04, pwr: 0.04, slide: 0.45, resp: 1.1, circle: 0.15, wb: 2.47 },
      sound: { pitch: 1.0, sub: 0.55, pops: 1.6, turbo: 1 },
      wheel: { r: 0.34, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { prof: [[-1.93, 0.3], [-2.0, 0.44], [-2.0, 0.86], [-1.94, 1.0], [-1.88, 1.0], [0.78, 1.0], [1.3, 0.87], [1.75, 0.74], [1.98, 0.58], [2.0, 0.44], [1.93, 0.3]], glassProf: [[-1.88, 0.99], [-1.62, 1.3], [-1.3, 1.37], [-0.02, 1.38], [0.78, 0.99]], doors: 2, L: 4.0, W: 1.77, nose: 0.7, belt: 1.0, deck: 1.0, roof: 1.38, ws: 0.78, rf: -0.02, rr: -1.5, rw: -1.88, noseRound: 0.34, noseLen: 0.7, noseTaper: 0.15, tailTaper: 0.08, tumble: 0.15, cw: 0.32,
        lamps: 'bigeye', grille: 'mesh', bumpers: 'body', tails: 'vertical', arches: 'wide', spots: 0, wing: 'wrc', parts: ['roofvent', 'splitter', 'hoodvents'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Blanc', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0xd8222a },
        { name: 'Bleu', body: 0x1b3c94, accent: 0xf3f4f6, accent2: 0xf2c51c },
        { name: 'Noir', body: 0x1b1d21, accent: 0xf2c51c, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'xsara', name: 'Citroën Xsara WRC', cls: '00s', year: 2004, drive: '4WD', num: 22,
      blurb: 'Precise and planted. It rewards a tidy line more than a big slide.',
      phys: { pow: 1.21, top: 1.05, trac: 1.24, grip: 1.12, loose: 1.04, rot: 0.98, pwr: 0.02, slide: 0.44, resp: 1.06, circle: 0.15, wb: 2.55 },
      sound: { pitch: 1.0, sub: 0.55, pops: 1.6, turbo: 1 },
      wheel: { r: 0.34, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.17, W: 1.77, nose: 0.7, belt: 0.99, deck: 0.99, roof: 1.38, ws: 0.8, rf: 0.0, rr: -1.5, rw: -1.95, noseRound: 0.36, noseLen: 0.72, noseTaper: 0.16, tailTaper: 0.08, tumble: 0.15, cw: 0.32,
        lamps: 'slim', grille: 'mesh', bumpers: 'body', tails: 'rect', arches: 'wide', spots: 0, wing: 'wrc', parts: ['roofvent', 'splitter', 'fogs'], pattern: ['side', 'lower'], numS: 0.38 },
      paints: [
        { name: 'Rouge', body: 0xc8141c, accent: 0xf3f4f6, accent2: 0x1b3c94 },
        { name: 'Blanc', body: 0xf3f4f6, accent: 0xc8141c, accent2: 0x1b3c94 },
        { name: 'Gris', body: 0x5b6068, accent: 0xf2c51c, accent2: 0x15171a },
      ],
    }),
    era({
      id: 'focus', name: 'Ford Focus RS WRC', cls: '00s', year: 2006, drive: '4WD', num: 3,
      blurb: 'A long five-door. Stable over the jumps and fast in the quick stuff.',
      phys: { pow: 1.22, top: 1.06, trac: 1.23, grip: 1.11, loose: 1.05, rot: 0.96, pwr: 0.0, slide: 0.44, resp: 1.03, circle: 0.15, wb: 2.64 },
      sound: { pitch: 0.97, sub: 0.6, pops: 1.6, turbo: 1 },
      wheel: { r: 0.34, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { glassProf: [[-2.0, 1.01], [-1.72, 1.37], [-1.2, 1.46], [-0.3, 1.47], [0.1, 1.45], [0.85, 1.0]], doors: 4, L: 4.36, W: 1.77, nose: 0.72, belt: 1.0, deck: 1.02, roof: 1.46, ws: 0.85, rf: 0.1, rr: -1.55, rw: -2.0, noseRound: 0.3, noseTaper: 0.13, tailTaper: 0.06, tumble: 0.14, cw: 0.3, bp: -0.42,
        lamps: 'triangle', grille: 'mesh', bumpers: 'body', tails: 'vertical', arches: 'wide', spots: 0, wing: 'wrc', parts: ['roofvent', 'splitter', 'hoodvents'], pattern: ['sweep'], numS: 0.36, numZ: 0.2 },
      paints: [
        { name: 'Performance blue', body: 0x1b3c94, accent: 0xf3f4f6, accent2: 0x5ec3f0 },
        { name: 'Frozen white', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0x5ec3f0 },
        { name: 'Race red', body: 0xc8141c, accent: 0x15171a, accent2: 0xf3f4f6 },
      ],
    }),
    // ---- 2010s World Rally Cars ----
    era({
      id: 'ds3', name: 'Citroën DS3 WRC', cls: '10s', year: 2011, drive: '4WD', num: 1,
      blurb: 'Small, stiff and very sharp, with the floating contrast roof. Turns on a coin.',
      phys: { pow: 1.2, top: 1.05, trac: 1.25, grip: 1.13, loose: 1.05, rot: 1.0, pwr: 0.03, slide: 0.44, resp: 1.1, circle: 0.14, wb: 2.46 },
      sound: { pitch: 1.04, sub: 0.5, pops: 1.6, turbo: 1 },
      wheel: { r: 0.35, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 3.95, W: 1.82, nose: 0.72, belt: 1.0, deck: 1.0, roof: 1.42, ws: 0.82, rf: 0.02, rr: -1.45, rw: -1.82, noseRound: 0.3, noseLen: 0.65, noseTaper: 0.12, tailTaper: 0.06, tumble: 0.14, cw: 0.32,
        lamps: 'slim', grille: 'mesh', bumpers: 'body', tails: 'vertical', arches: 'wide', spots: 0, wing: 'wrc', parts: ['roofvent', 'splitter', 'canards', 'blackpillars', 'sharkfin', 'drl'], pattern: ['twotone', 'sweep'], numS: 0.38 },
      paints: [
        { name: 'Rouge', body: 0xc8141c, roof: 0xf3f4f6, accent: 0xf3f4f6, accent2: 0x15171a },
        { name: 'Blanc', body: 0xf3f4f6, roof: 0x15171a, accent: 0xc8141c, accent2: 0x15171a },
        { name: 'Noir', body: 0x1b1d21, roof: 0xc8141c, accent: 0xc8141c, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'polo', name: 'Volkswagen Polo R WRC', cls: '10s', year: 2015, drive: '4WD', num: 1,
      blurb: 'The car that won four titles in a row. Neutral, fast and very hard to upset.',
      phys: { pow: 1.22, top: 1.05, trac: 1.25, grip: 1.13, loose: 1.05, rot: 0.98, pwr: 0.02, slide: 0.44, resp: 1.1, circle: 0.14, wb: 2.48 },
      sound: { pitch: 1.04, sub: 0.5, pops: 1.6, turbo: 1 },
      wheel: { r: 0.35, w: 0.27, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 3.98, W: 1.82, nose: 0.74, belt: 1.0, deck: 1.0, roof: 1.42, ws: 0.85, rf: 0.08, rr: -1.45, rw: -1.85, noseRound: 0.24, noseTaper: 0.1, tailTaper: 0.06, tumble: 0.13, cw: 0.32,
        lamps: 'slim', grille: 'mesh', bumpers: 'body', tails: 'rect', arches: 'wide', spots: 0, wing: 'wrc', parts: ['roofvent', 'splitter', 'canards', 'drl'], pattern: ['sweep', 'lower'], numS: 0.38 },
      paints: [
        { name: 'Pure white', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0x15171a },
        { name: 'Deep black', body: 0x1b1d21, accent: 0xf3f4f6, accent2: 0x1b3c94 },
        { name: 'Racing blue', body: 0x1d5fd1, accent: 0xf3f4f6, accent2: 0x15171a },
      ],
    }),
    era({
      id: 'yaris17', name: 'Toyota Yaris WRC', cls: '10s', year: 2017, drive: '4WD', num: 7,
      blurb: 'The wide, winged 2017 rules: more power and far more grip than anything before it.',
      phys: { pow: 1.3, top: 1.08, trac: 1.27, grip: 1.16, loose: 1.05, rot: 1.0, pwr: 0.04, slide: 0.45, resp: 1.12, circle: 0.13, wb: 2.51 },
      sound: { pitch: 1.06, sub: 0.5, pops: 1.7, turbo: 1 },
      wheel: { r: 0.35, w: 0.28, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.08, W: 1.875, nose: 0.7, belt: 1.0, deck: 1.02, roof: 1.42, ws: 0.8, rf: 0.0, rr: -1.45, rw: -1.9, noseRound: 0.32, noseLen: 0.65, noseTaper: 0.12, tailTaper: 0.06, tumble: 0.15, cw: 0.32,
        lamps: 'slim', grille: 'hex', bumpers: 'body', tails: 'vertical', arches: 'wide', spots: 0, wing: 'big', parts: ['roofvent', 'splitter', 'canards', 'diffuser'], pattern: ['sweep', 'lower'], numS: 0.38 },
      paints: [
        { name: 'White', body: 0xf3f4f6, accent: 0xd8222a, accent2: 0x15171a },
        { name: 'Black', body: 0x1b1d21, accent: 0xd8222a, accent2: 0xf3f4f6 },
        { name: 'Red', body: 0xd8222a, accent: 0xf3f4f6, accent2: 0x15171a },
      ],
    }),
    // ---- 2020s Rally1 hybrids ----
    era({
      id: 'gryaris', name: 'Toyota GR Yaris Rally1', cls: '20s', year: 2022, drive: '4WD', num: 33,
      blurb: 'Hybrid boost on every exit and a sloping coupé roof. The benchmark of the class.',
      phys: { pow: 1.33, top: 1.09, trac: 1.28, grip: 1.16, loose: 1.06, rot: 1.02, pwr: 0.04, slide: 0.45, resp: 1.12, circle: 0.13, wb: 2.63 },
      sound: { pitch: 1.06, sub: 0.5, pops: 1.8, turbo: 1 },
      wheel: { r: 0.36, w: 0.28, spokes: 6, rim: 0x2a2c30, spokeCol: 0x45484d },
      model: { glassProf: [[-1.9, 1.01], [-1.55, 1.24], [-1.2, 1.38], [-0.05, 1.4], [0.8, 1.01]], doors: 2, L: 4.1, W: 1.875, nose: 0.7, belt: 1.02, deck: 1.04, roof: 1.4, ws: 0.8, rf: -0.05, rr: -1.2, rw: -1.9, noseRound: 0.32, noseLen: 0.62, noseTaper: 0.12, tailTaper: 0.06, tumble: 0.17, cw: 0.36,
        lamps: 'slim', grille: 'hex', bumpers: 'body', tails: 'bar', arches: 'wide', spots: 0, wing: 'big', parts: ['roofvent', 'splitter', 'canards', 'diffuser'], pattern: ['sweep', 'lower'], numS: 0.38 },
      paints: [
        { name: 'White', body: 0xf3f4f6, accent: 0xd8222a, accent2: 0x15171a },
        { name: 'Matte black', body: 0x202226, accent: 0xd8222a, accent2: 0xf3f4f6 },
        { name: 'Red', body: 0xd8222a, accent: 0x15171a, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'i20n', name: 'Hyundai i20 N Rally1', cls: '20s', year: 2022, drive: '4WD', num: 8,
      blurb: 'A low, wide hatch with a big wing. Strong on tarmac, nervous over the bumps.',
      phys: { pow: 1.33, top: 1.09, trac: 1.28, grip: 1.17, loose: 1.05, rot: 1.0, pwr: 0.03, slide: 0.45, resp: 1.12, circle: 0.13, wb: 2.58 },
      sound: { pitch: 1.06, sub: 0.5, pops: 1.8, turbo: 1 },
      wheel: { r: 0.36, w: 0.28, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 2, L: 4.13, W: 1.875, nose: 0.72, belt: 1.0, deck: 1.02, roof: 1.42, ws: 0.85, rf: 0.05, rr: -1.4, rw: -1.92, noseRound: 0.28, noseTaper: 0.1, tailTaper: 0.06, tumble: 0.15, cw: 0.34,
        lamps: 'slim', grille: 'hex', bumpers: 'body', tails: 'bar', arches: 'wide', spots: 0, wing: 'big', parts: ['roofvent', 'splitter', 'canards', 'diffuser'], pattern: ['sweep'], numS: 0.38 },
      paints: [
        { name: 'Performance blue', body: 0x10285a, accent: 0xe86a1c, accent2: 0xf3f4f6 },
        { name: 'Polar white', body: 0xf3f4f6, accent: 0x10285a, accent2: 0xe86a1c },
        { name: 'Orange', body: 0xe86a1c, accent: 0x10285a, accent2: 0xf3f4f6 },
      ],
    }),
    era({
      id: 'puma', name: 'Ford Puma Rally1', cls: '20s', year: 2022, drive: '4WD', num: 16,
      blurb: 'The crossover-shaped Rally1. Taller and more stable over the rough stuff.',
      phys: { pow: 1.34, top: 1.09, trac: 1.28, grip: 1.15, loose: 1.06, rot: 0.97, pwr: 0.02, slide: 0.44, resp: 1.08, circle: 0.13, wb: 2.59 },
      sound: { pitch: 1.02, sub: 0.55, pops: 1.8, turbo: 1 },
      wheel: { r: 0.36, w: 0.28, spokes: 6, rim: 0xe9e9e9, spokeCol: 0xc9ccd0 },
      model: { doors: 4, L: 4.2, W: 1.875, sill: 0.34, nose: 0.8, belt: 1.08, deck: 1.08, roof: 1.5, ws: 0.85, rf: 0.05, rr: -1.3, rw: -1.95, noseRound: 0.3, noseTaper: 0.1, tailTaper: 0.06, tumble: 0.15, cw: 0.36,
        lamps: 'slim', grille: 'hex', bumpers: 'body', tails: 'bar', arches: 'wide', spots: 0, wing: 'big', parts: ['roofvent', 'splitter', 'canards', 'diffuser', 'skirts', 'cladding'], pattern: ['sweep', 'lower'], numS: 0.4 },
      paints: [
        { name: 'Blue', body: 0x1b3c94, accent: 0xf3f4f6, accent2: 0x5ec3f0 },
        { name: 'White', body: 0xf3f4f6, accent: 0x1b3c94, accent2: 0x15171a },
        { name: 'Green', body: 0x1e6b4a, accent: 0x15171a, accent2: 0xf3f4f6 },
      ],
    }),
    // ---- the one-off: the reward for finishing the career ----
    era({
      id: 'newey', name: 'Newey Special', cls: 'special', year: 'One-off', drive: '4WD', num: 1,
      blurb: 'A rally one-off built from cues of Adrian Newey\'s racing and road cars: teardrop canopy, raised nose, shark fin and the most power and grip in the garage.',
      eye: [1.17, 0.3],
      phys: { pow: 1.5, top: 1.15, trac: 1.36, grip: 1.24, loose: 1.08, rot: 1.04, pwr: 0.04, slide: 0.45, resp: 1.16, circle: 0.12, wb: 2.6 },
      stats: { power: 10, traction: 10, agility: 10 },
      sound: { pitch: 1.14, sub: 0.45, pops: 2, turbo: 1 },
      wheel: { r: 0.36, w: 0.3, spokes: 6, rim: 0x15171a, spokeCol: 0x14b8a6 },
      model: { L: 4.3, W: 1.95, sill: 0.3, nose: 0.6, belt: 0.92, deck: 1.0, roof: 1.3, ws: 0.68, rf: -0.2, rr: -1.05, rw: -1.85, noseRound: 0.42, noseLen: 0.85, noseTaper: 0.16, tailTaper: 0.06, tumble: 0.22, cw: 0.34,
        lamps: 'slim', grille: 'mesh', bumpers: 'body', tails: 'bar', arches: 'wide', spots: 0, wing: 'big', parts: ['roofvent', 'splitter', 'canards', 'diffuser', 'skirts', 'scoop', 'blackpillars'], pattern: ['sweep', 'lower'], numS: 0.4 },
      paints: [
        { name: 'Prototype', body: 0xf3f4f6, accent: 0x14b8a6, accent2: 0x15171a, rim: 0x15171a, spoke: 0x14b8a6 },
        { name: 'Carbon', body: 0x24272c, accent: 0x14b8a6, accent2: 0xf3f4f6, rim: 0x15171a, spoke: 0x14b8a6 },
        { name: 'Gold', body: 0xc9a227, accent: 0x15171a, accent2: 0xf3f4f6, rim: 0x15171a, spoke: 0xc9a227 },
      ],
    }),
  );
  // garage order: by class, oldest first (the sort is stable within a class)
  {
    const order = G.CLASSES.map((c) => c.id);
    G.CARS.sort((a, b) => order.indexOf(a.cls) - order.indexOf(b.cls));
  }
  G.carsInClass = (cls) => G.CARS.filter((c) => c.cls === cls);
  G.carById = (id) => G.CARS.find((c) => c.id === id) || G.CARS[0];
})(PR);
if (typeof module !== 'undefined') module.exports = PR;
