// Pacenote Rally — the cars: names, paint schemes, handling and layout.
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
      id: 'hatch', name: 'Club Hatch', drive: 'FWD', num: 7,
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
      id: 'mini', name: 'Morris Mini', drive: 'FWD', num: 37,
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
      id: 'p205', name: 'Peugeot 205 T16', drive: '4WD', num: 2,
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
      id: 'fulmine', name: 'Fulmine B', drive: 'RWD', num: 4,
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
  G.carById = (id) => G.CARS.find((c) => c.id === id) || G.CARS[0];
})(PR);
if (typeof module !== 'undefined') module.exports = PR;
