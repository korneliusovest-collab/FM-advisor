// Pacenote Rally — 3D world: terrain, road, props, sky, car model, effects.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const THREE = window.THREE;
  const HW = G.HW;

  // houses: [walls, roof, trim] for the two house styles
  const THEMES = {
    sweden: {
      skyTop: 0x6b93c9, skyHor: 0xf1d9c6, fog: 0xdfe5ee, fogNear: 50, fogFar: 320,
      sun: 0xffd6a8, sunI: 2.3, sunDir: [0.75, 0.28, 0.45], hemiSky: 0xdde8ff, hemiGround: 0x9aa6b8, hemiI: 1.85,
      ground: [0xf4f7fb, 0xe1e8f2], verge: 0xffffff, rock: 0x6c727c, patch: 0xd3dde9,
      road: [0xdfe5ec, 0xaab7c6, 0xf6f9fc], mount: 0x93a8c2, mount2: 0xc8d5e4, treeline: 0x2d4436,
      foliage: [0x203d2d, 0x294a37], trunk: 0x4d3b30, leaf: [0x2c4a3c, 0x36574a], twig: 0x7d6f6c,
      water: 0xd5e3ee, ice: true, shore: 0xf4f7fb,
      houses: [[0x93291d, 0xf3f6fa, 0xf4f1ea], [0x7d2418, 0xf3f6fa, 0xf4f1ea]],
    },
    finland: {
      skyTop: 0x4f8fd6, skyHor: 0xdce9f0, fog: 0xc8d9dc, fogNear: 55, fogFar: 330,
      sun: 0xfff0d2, sunI: 2.4, sunDir: [-0.45, 0.75, 0.35], hemiSky: 0xd8e8ff, hemiGround: 0x5a6a40, hemiI: 1.6,
      ground: [0x4c6a2c, 0x6b7a3a], verge: 0xb8a276, rock: 0x8e8c86, patch: 0x9aa476,
      road: [0xcdb68e, 0xa8916b, 0xe2cfaa], mount: 0x2f4d3a, mount2: 0x6a8b88, treeline: 0x24402e,
      foliage: [0x1f4429, 0x295234], pine: [0x37602f, 0x44703a], trunk: 0x8f573a, leaf: [0x6fa443, 0x83b44e],
      water: 0x3a6a8c, shore: 0xc9b58a,
      houses: [[0x9b2f22, 0x3a3c40, 0xf2efe6], [0xd9b24c, 0x6a3426, 0xf2efe6]],
    },
    spain: {
      skyTop: 0x3c7ccc, skyHor: 0xe4e6de, fog: 0xd9dccf, fogNear: 70, fogFar: 360,
      sun: 0xfff0d0, sunI: 2.6, sunDir: [-0.35, 0.78, -0.4], hemiSky: 0xe0ecff, hemiGround: 0x6f6a40, hemiI: 1.55,
      ground: [0xa58a52, 0x7f8040], verge: 0x9c6a45, rock: 0xbab3a3, patch: 0x5a6a30,
      road: [0x414348, 0x35373b, 0x57595e], mount: 0x8a7967, mount2: 0xb1a491,
      foliage: [0x7f8c5c, 0x909e68], cypress: 0x26422a, umbrella: [0x2f5a2c, 0x3a6833], trunk: 0x5b4332, leaf: [0x4e6a33, 0x5c7a3c],
      vine: [0x5c7f2e, 0x6f8f36],
      houses: [[0xcbb89c, 0xb65a35, 0x6a4a32], [0xefe9dc, 0xb35634, 0x3f5f7a]],
    },
    dakar: {
      skyTop: 0x6c9bcb, skyHor: 0xf1d9b4, fog: 0xe9cfa5, fogNear: 90, fogFar: 380,
      sun: 0xffe5bd, sunI: 2.7, sunDir: [0.55, 0.62, -0.35], hemiSky: 0xffecd2, hemiGround: 0xa86a3e, hemiI: 1.5,
      ground: [0xe1a463, 0xd38f52], verge: 0xdca56c, rock: 0x7d523a, patch: 0xb98a5c,
      road: [0xd9a874, 0xbb8a5a, 0xedc795], mount: 0xd69c5d, mount2: 0xe8b67e,
      foliage: [0xa5975a, 0x8f8a4c], trunk: 0x6a4a30, leaf: [0x6a7a3a, 0x7a8a44], palm: [0x4a7a34, 0x5c8c3c],
      water: 0x2e6c78, shore: 0x7d8a3c,
    },
  };
  G.THEMES = THEMES;

  const C = (hex) => new THREE.Color(hex);

  function canvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }
  function tex(cv, repeat) {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 4;
    return t;
  }
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');

  // 128 x 512 px covers the full road width (9.2 m) and 14 m of length
  function roadTexture(theme, rnd) {
    const th = THEMES[theme];
    return tex(canvas(128, 512, (g, w, h) => {
      g.fillStyle = hex(th.road[0]); g.fillRect(0, 0, w, h);
      const speck = (n, cols, size, x0, x1) => {
        for (let i = 0; i < n; i++) {
          g.fillStyle = cols[Math.floor(rnd() * cols.length)];
          g.globalAlpha = 0.25 + rnd() * 0.5;
          const s = size * (0.5 + rnd());
          g.fillRect((x0 != null ? x0 + rnd() * (x1 - x0) : rnd() * w), rnd() * h, s, s);
        }
        g.globalAlpha = 1;
      };
      const band = (u, half, col, alpha) => {
        const gr = g.createLinearGradient(u * w - half, 0, u * w + half, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = alpha; g.fillStyle = gr; g.fillRect(u * w - half, 0, half * 2, h); g.globalAlpha = 1;
      };
      // a wandering line down the texture, ending where it started so it tiles
      const track = (u, col, width, alpha, wob) => {
        g.strokeStyle = col; g.lineWidth = width; g.globalAlpha = alpha;
        const ph = rnd() * 6.28, k = 1 + Math.floor(rnd() * 2);
        g.beginPath();
        for (let y = 0; y <= h; y += 8) g.lineTo(u * w + Math.sin((y / h) * 6.283 * k + ph) * wob, y);
        g.stroke(); g.globalAlpha = 1;
      };
      const light = hex(th.road[2]), dark = hex(th.road[1]);
      if (theme === 'spain') {
        speck(5200, ['#2b2d30', '#55575c', '#3d3f43', '#4a4c50'], 1.6);
        // repaired patches and darker rubbered-in lines
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(20,22,25,0.28)'; g.fillRect(rnd() * w * 0.7, rnd() * h, 18 + rnd() * 30, 30 + rnd() * 60); }
        for (const u of [0.28, 0.72]) band(u, 10, 'rgba(10,10,12,0.7)', 0.45);
        // grit swept onto the inside of the bends by cars cutting them
        speck(300, ['#8a6a4c', '#9a7a58'], 2, 0, 10); speck(300, ['#8a6a4c', '#9a7a58'], 2, w - 10, w);
        g.fillStyle = '#efefe9';
        g.fillRect(0.05 * w, 0, 3, h); g.fillRect(0.95 * w - 3, 0, 3, h);
        g.fillRect(0.5 * w - 1.5, 0, 3, h * 0.32);
      } else if (theme === 'sweden') {
        speck(2600, [light, '#ffffff', dark], 2.2);
        // polished ice in the wheel tracks, stud scratches along them
        for (const u of [0.27, 0.73]) { band(u, 17, hex(th.road[1]), 0.9); band(u, 8, '#8d9fb4', 0.55); }
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1;
        for (let i = 0; i < 70; i++) {
          const x = (rnd() < 0.5 ? 0.27 : 0.73) * w + (rnd() - 0.5) * 26;
          g.beginPath(); g.moveTo(x, rnd() * h); g.lineTo(x + (rnd() - 0.5) * 3, rnd() * h); g.stroke();
        }
        // a dusting of gravel showing through the ice
        speck(220, ['#6e6a66', '#857e76'], 1.5);
        // loose snow piled up on the crown and at the edges
        for (const [u, sp] of [[0.5, 22], [0.03, 10], [0.97, 10]]) speck(500, ['#ffffff', light], 3.2, u * w - sp, u * w + sp);
      } else if (theme === 'dakar') {
        speck(3000, [light, dark, hex(th.road[0])], 2.2);
        // washboard ripples across the piste
        g.fillStyle = dark;
        for (let y = 0; y < h; y += 9) { g.globalAlpha = 0.12 + rnd() * 0.08; g.fillRect(0, y, w, 3); }
        g.globalAlpha = 1;
        // lots of wandering tyre tracks from the cars and trucks in front
        for (let i = 0; i < 14; i++) track(0.12 + rnd() * 0.76, dark, 2 + rnd() * 3, 0.35 + rnd() * 0.25, 4 + rnd() * 10);
        for (let i = 0; i < 8; i++) track(0.15 + rnd() * 0.7, light, 1.5, 0.4, 6);
        speck(160, ['#6d4a34', '#8a6040'], 2.5);
        for (const u of [0.02, 0.98]) speck(400, [light, dark], 3, u * w - 8, u * w + 8);
      } else {
        // Finnish gravel: light and sandy, two dark ruts and loose stones between them
        speck(3600, [light, dark, hex(th.road[0])], 2.4);
        for (const u of [0.27, 0.73]) band(u, 16, dark, 0.65);
        speck(900, [light], 3);
        for (const u of [0.02, 0.98, 0.5]) {
          for (let i = 0; i < 300; i++) {
            g.fillStyle = rnd() < 0.5 ? light : dark; g.globalAlpha = 0.55;
            g.fillRect(u * w + (rnd() - 0.5) * 18, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3);
          }
        }
        g.globalAlpha = 1;
        speck(120, ['#7a746c', '#9a948a'], 3);
      }
    }), true);
  }

  function skyTexture(th) {
    return tex(canvas(4, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, hex(th.skyTop)); gr.addColorStop(0.5, hex(th.skyHor)); gr.addColorStop(1, hex(th.fog));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }));
  }

  // distant ridgelines drawn on a band around the camera
  function mountainTexture(theme, rnd) {
    const th = THEMES[theme];
    return tex(canvas(2048, 256, (g, w, h) => {
      // shape(u) gives the ridge height (in texture heights) around the band; it must wrap at u = 0/1
      const layer = (col, base, amp, shape, trees) => {
        const pts = 320, ys = [];
        for (let i = 0; i <= pts; i++) ys.push(h * base - shape(i / pts) * h * amp);
        g.fillStyle = col;
        g.beginPath(); g.moveTo(0, h);
        for (let i = 0; i <= pts; i++) g.lineTo((i / pts) * w, ys[i]);
        g.lineTo(w, h); g.closePath(); g.fill();
        if (trees) {
          // spiky conifer tops along the ridge
          g.fillStyle = trees.col;
          for (let x = 0; x < w; x += trees.gap * (0.6 + rnd() * 0.8)) {
            const y = ys[Math.round((x / w) * pts)] + 2, th2 = trees.h * (0.6 + rnd() * 0.7), hw = th2 * 0.28;
            g.beginPath(); g.moveTo(x - hw, y + 4); g.lineTo(x, y - th2); g.lineTo(x + hw, y + 4); g.closePath(); g.fill();
          }
        }
        return ys;
      };
      const ph = () => rnd() * 6.283;
      const p = [ph(), ph(), ph(), ph(), ph(), ph()];
      const T2 = 6.283;
      if (theme === 'dakar') {
        // dunes: long smooth swells with sharp crests
        const dune = (u, k, q) => { const s0 = Math.sin(u * T2 * k + q); return 1 - Math.abs(s0); };
        layer(hex(th.mount2), 0.7, 0.13, (u) => 0.6 * dune(u, 5, p[0]) + 0.4 * dune(u, 11, p[1]));
        layer(hex(th.mount), 0.8, 0.1, (u) => 0.55 * dune(u, 7, p[2]) + 0.45 * dune(u, 17, p[3]));
      } else if (theme === 'spain') {
        // rugged limestone sierras
        const rough = (u, a, b) => Math.sin(u * T2 * 3 + a) * 0.5 + Math.sin(u * T2 * 7 + b) * 0.3 + Math.sin(u * T2 * 19 + a * 2) * 0.16 + Math.sin(u * T2 * 41 + b * 3) * 0.08;
        layer(hex(th.mount2), 0.6, 0.22, (u) => rough(u, p[0], p[1]));
        layer(hex(th.mount), 0.76, 0.14, (u) => rough(u, p[2], p[3]));
        layer(hex(0x8f8a58), 0.86, 0.05, (u) => Math.sin(u * T2 * 9 + p[4]) * 0.5 + Math.sin(u * T2 * 23 + p[5]) * 0.3);
      } else {
        // Nordic: low rounded hills covered in forest (snowy fields between the trees in Sweden)
        const roll = (u, a, b) => Math.sin(u * T2 * 3 + a) * 0.5 + Math.sin(u * T2 * 8 + b) * 0.3 + Math.sin(u * T2 * 15 + a) * 0.12;
        const sw = theme === 'sweden';
        layer(hex(th.mount2), 0.68, 0.1, (u) => roll(u, p[0], p[1]), { col: hex(sw ? 0x8396aa : th.mount2), gap: 5, h: 9 });
        layer(hex(th.mount), 0.8, 0.07, (u) => roll(u, p[2], p[3]), { col: hex(th.treeline), gap: 4, h: 14 });
      }
      // haze toward the bottom
      const gr = g.createLinearGradient(0, h * 0.45, 0, h);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, hex(th.fog));
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }));
  }

  // frozen lake surface: blue-white ice with wind-blown snow streaks
  function iceTexture(rnd) {
    return tex(canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#cfe0ec'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = rnd() < 0.7 ? 'rgba(255,255,255,0.55)' : 'rgba(150,180,205,0.35)';
        const y = rnd() * h;
        g.beginPath(); g.ellipse(rnd() * w, y, 20 + rnd() * 60, 2 + rnd() * 5, 0.3, 0, 6.283); g.fill();
      }
      g.strokeStyle = 'rgba(120,150,180,0.45)'; g.lineWidth = 1;
      for (let i = 0; i < 14; i++) {
        let x = rnd() * w, y = rnd() * h;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); }
        g.stroke();
      }
    }), true);
  }

  // ---- geometry helpers -----------------------------------------------------
  function painted(geo, hexCol, jitter, rnd) {
    geo = geo.index ? geo.toNonIndexed() : geo;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const n = geo.attributes.position.count, arr = new Float32Array(n * 3), c = C(hexCol);
    for (let i = 0; i < n; i += 3) {
      const k = jitter ? 1 + (rnd() - 0.5) * jitter : 1;
      for (let j = 0; j < 3; j++) { arr[(i + j) * 3] = c.r * k; arr[(i + j) * 3 + 1] = c.g * k; arr[(i + j) * 3 + 2] = c.b * k; }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geo.deleteAttribute('uv');
    return geo;
  }
  function merge(geos) {
    let n = 0;
    for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }

  // flat-shaded copy (cylinders and prisms otherwise get smoothed normals)
  function flat(geo) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('normal'); g.computeVertexNormals();
    return g;
  }
  // a gable roof: triangular prism along z, eaves at y = 0
  function gable(width, height, length) {
    const g = new THREE.CylinderGeometry(1, 1, length, 3, 1).rotateX(-Math.PI / 2);
    // apex now points up (+y) at radius 1, the eaves sit at y = -0.5
    g.translate(0, 0.5, 0).scale(width / 1.732, height / 1.5, 1);
    return flat(g);
  }

  // Only the prop types a stage uses are built. Each geometry stands on y = 0, faces +z.
  function propGeometries(theme, rnd, types) {
    const th = THEMES[theme];
    const P = (geo, col, jit) => painted(geo, col, jit, rnd);
    const cyl = (r0, r1, hgt, seg) => new THREE.CylinderGeometry(r0, r1, hgt, seg || 6);
    const ico = (r) => new THREE.IcosahedronGeometry(r, 0);
    const snowy = theme === 'sweden';
    const B = {
      // spruce: narrow tiers, snow-laden in Sweden
      0() {
        const parts = [P(cyl(0.14, 0.24, 1.6).translate(0, 0.8, 0), th.trunk)];
        const tiers = [[2.1, 1.2, 2.9], [1.65, 2.7, 2.6], [1.2, 4.1, 2.3], [0.75, 5.4, 2.0]];
        tiers.forEach(([r, y, hgt], i) => {
          parts.push(P(new THREE.ConeGeometry(r, hgt, 7).translate(0, y + hgt / 2, 0), th.foliage[i % 2], 0.12));
          if (snowy) parts.push(P(new THREE.ConeGeometry(r * 0.78, hgt * 0.5, 7).translate(0, y + hgt * 0.62, 0), 0xf2f6fa, 0.05));
        });
        return parts;
      },
      1() {
        return [
          P(cyl(0.18, 0.26, 2.6).translate(0, 1.3, 0), th.trunk),
          P(ico(2.3).scale(1, 0.9, 1).translate(0, 3.9, 0), th.leaf[0], 0.18),
          P(ico(1.6).translate(0.9, 4.9, 0.3), th.leaf[1], 0.18),
        ];
      },
      2() {
        const parts = [P(new THREE.DodecahedronGeometry(1, 0).scale(1.2, 0.75, 1).translate(0, 0.35, 0), th.rock, 0.25)];
        if (snowy) parts.push(P(new THREE.DodecahedronGeometry(0.95, 0).scale(1.15, 0.35, 0.95).translate(0, 0.82, 0), 0xf4f7fb, 0.04));
        return parts;
      },
      // scots pine: tall bare orange trunk, canopy at the top
      3() {
        const c = th.pine || th.foliage;
        return [
          P(cyl(0.13, 0.24, 6.4).translate(0, 3.2, 0), th.trunk, 0.1),
          P(cyl(0.05, 0.08, 1.6, 4).rotateZ(0.9).translate(0.6, 5.6, 0), th.trunk),
          P(ico(1.6).scale(1.2, 0.6, 1.1).translate(0.2, 6.9, 0), c[0], 0.15),
          P(ico(1.25).scale(1.2, 0.6, 1.1).translate(-0.7, 6.1, 0.4), c[1], 0.15),
          P(ico(1.1).scale(1.2, 0.65, 1.1).translate(0.5, 7.8, -0.3), c[1], 0.15),
        ];
      },
      4() {
        return [
          P(cyl(0.04, 0.04, 1.4, 5).translate(0, 0.7, 0), 0x222222),
          P(cyl(0.045, 0.045, 0.6, 5).translate(0, 1.7, 0), 0xff6a1a),
        ];
      },
      6() {
        return [
          P(cyl(0.2, 0.17, 0.85).translate(0, 0.43, 0), 0x2f3540),
          P(cyl(0.25, 0.22, 0.7).translate(0, 1.2, 0), 0xffffff),
          P(ico(0.15).translate(0, 1.72, 0), 0xe0b090),
        ];
      },
      7() { return [P(cyl(0.7, 0.7, 1.3, 10).rotateZ(Math.PI / 2).translate(0, 0.7, 0), 0xd9b45a, 0.1)]; },
      // birch: white trunk with dark marks; leafy in summer, bare twigs in winter
      8() {
        const parts = [P(cyl(0.1, 0.17, 5.2).translate(0, 2.6, 0), 0xeeeae2, 0.05)];
        for (let k = 0; k < 6; k++) parts.push(P(new THREE.BoxGeometry(0.22, 0.07, 0.22).translate(0, 0.6 + k * 0.75 + rnd() * 0.3, 0), 0x2a2a2a));
        if (snowy) {
          // bare winter crown: thin branches and a frosted haze of twigs
          parts.push(P(cyl(0.04, 0.07, 2.2, 4).rotateZ(0.55).translate(0.55, 4.6, 0), 0xd8d2c8));
          parts.push(P(cyl(0.04, 0.07, 2.0, 4).rotateZ(-0.6).translate(-0.5, 4.9, 0.1), 0xd8d2c8));
          parts.push(P(ico(1.2).scale(0.85, 1.7, 0.85).translate(0, 6.0, 0), th.twig, 0.1));
          parts.push(P(ico(0.8).scale(0.8, 1.4, 0.8).translate(0.7, 5.0, 0.3), 0x8e7f7b, 0.1));
          parts.push(P(ico(0.7).scale(0.8, 1.4, 0.8).translate(-0.65, 5.3, -0.3), 0x8e7f7b, 0.1));
        } else {
          parts.push(P(ico(1.5).scale(1, 1.3, 1).translate(0, 5.6, 0), th.leaf[0], 0.18));
          parts.push(P(ico(1.05).translate(0.6, 4.5, 0.4), th.leaf[1], 0.18));
        }
        return parts;
      },
      9() { return house(0); },
      20() { return house(1); },
      // olive: squat twisted trunk, wide silvery canopy
      10() {
        return [
          P(cyl(0.16, 0.3, 1.5).rotateZ(0.25).translate(-0.15, 0.7, 0), 0x6b5a48, 0.1),
          P(cyl(0.1, 0.16, 1.1).rotateZ(-0.6).translate(0.4, 1.5, 0), 0x6b5a48, 0.1),
          P(ico(1.5).scale(1.3, 0.75, 1.2).translate(0, 2.4, 0), th.foliage[0], 0.16),
          P(ico(1.1).scale(1.2, 0.7, 1.1).translate(0.9, 2.1, 0.5), th.foliage[1], 0.16),
          P(ico(1.0).scale(1.2, 0.7, 1.1).translate(-0.8, 2.2, -0.5), th.foliage[1], 0.16),
        ];
      },
      // cypress: tall dark flame shape
      11() {
        return [
          P(cyl(0.12, 0.16, 1.0).translate(0, 0.5, 0), th.trunk),
          P(ico(1).scale(0.95, 3.6, 0.95).translate(0, 4.0, 0), th.cypress, 0.1),
        ];
      },
      // umbrella (stone) pine: tall leaning trunk, flat wide crown
      12() {
        const c = th.umbrella;
        return [
          P(cyl(0.18, 0.3, 5.2).rotateZ(0.12).translate(-0.3, 2.6, 0), 0x7a4e36, 0.1),
          P(ico(2.5).scale(1.3, 0.55, 1.25).translate(-0.7, 5.9, 0), c[0], 0.14),
          P(ico(1.8).scale(1.3, 0.6, 1.2).translate(0.7, 5.6, 0.6), c[1], 0.14),
          P(ico(1.5).scale(1.2, 0.6, 1.2).translate(-1.6, 5.5, -0.7), c[1], 0.14),
        ];
      },
      // a row of vines on posts, 8 m long down +z
      13() {
        const parts = [];
        for (let k = 0; k < 7; k++) {
          const z = -3.6 + k * 1.2;
          parts.push(P(ico(0.55).scale(0.9, 1.05, 1.2).translate(rnd() * 0.1, 0.75, z), th.vine[k % 2], 0.2));
        }
        parts.push(P(new THREE.BoxGeometry(0.06, 1.2, 0.06).translate(0, 0.6, -4), 0x5b4a3a));
        parts.push(P(new THREE.BoxGeometry(0.06, 1.2, 0.06).translate(0, 0.6, 4), 0x5b4a3a));
        return parts;
      },
      // dry-stone wall, 3 m along z
      14() {
        const parts = [P(new THREE.BoxGeometry(0.62, 0.72, 3.04).translate(0, 0.26, 0), 0xa69a86, 0.18)];
        for (let k = 0; k < 4; k++) parts.push(P(new THREE.BoxGeometry(0.5, 0.16, 0.72).translate((rnd() - 0.5) * 0.06, 0.68, -1.14 + k * 0.76), 0x958a78, 0.2));
        return parts;
      },
      // desert shrub / camel grass: a few dry spiky tufts
      15() {
        const parts = [];
        for (let k = 0; k < 4; k++) {
          const a = k * 1.7, r = k ? 0.35 : 0;
          parts.push(P(new THREE.ConeGeometry(0.32, 0.55 + rnd() * 0.35, 5).translate(Math.cos(a) * r, 0.3, Math.sin(a) * r), th.foliage[k % 2], 0.2));
        }
        return parts;
      },
      // acacia: forked trunk and a flat umbrella crown
      16() {
        return [
          P(cyl(0.1, 0.18, 2.4).rotateZ(0.3).translate(-0.3, 1.2, 0), th.trunk, 0.1),
          P(cyl(0.08, 0.12, 2.0).rotateZ(-0.45).translate(0.45, 2.4, 0), th.trunk, 0.1),
          P(ico(2.2).scale(1.3, 0.28, 1.15).translate(0, 3.5, 0), th.leaf[0], 0.15),
          P(ico(1.3).scale(1.2, 0.3, 1.1).translate(1.1, 3.25, 0.5), th.leaf[1], 0.15),
        ];
      },
      // date palm: curved ringed trunk and drooping fronds
      17() {
        const parts = [];
        let x = 0, y = 0;
        for (let k = 0; k < 5; k++) {
          const lean = 0.03 + k * 0.035;
          parts.push(P(cyl(0.2 - k * 0.012, 0.24 - k * 0.012, 1.45, 6).rotateZ(-lean).translate(x + 0.36 * Math.sin(lean), y + 0.72, 0), k % 2 ? 0x7a5c3e : 0x6a4e34));
          x += 1.45 * Math.sin(lean); y += 1.42;
        }
        const c = th.palm || th.leaf;
        for (let k = 0; k < 8; k++) {
          const fr = new THREE.BoxGeometry(0.55, 0.05, 2.6).translate(0, 0, 1.25).rotateX(0.35 + (k % 2) * 0.25).rotateY((k / 8) * 6.283);
          parts.push(P(fr.translate(x, y + 0.1, 0), c[k % 2], 0.12));
        }
        parts.push(P(ico(0.32).translate(x, y - 0.1, 0), 0x8a5a2a));
        return parts;
      },
      // route marker: striped post with an orange flag
      18() {
        const parts = [];
        for (let k = 0; k < 6; k++) parts.push(P(new THREE.BoxGeometry(0.09, 0.5, 0.09).translate(0, 0.25 + k * 0.5, 0), k % 2 ? 0x1d1d1d : 0xf4f4f4));
        parts.push(P(new THREE.BoxGeometry(0.03, 0.42, 0.62).translate(0, 2.8, 0.34), 0xff6a14));
        parts.push(P(new THREE.DodecahedronGeometry(0.4, 0).scale(1, 0.55, 1), th.rock, 0.2));
        return parts;
      },
      // camel, facing +z
      19() {
        const c = 0xb98a55, d = 0x8f6a42;
        const parts = [
          P(ico(1).scale(0.5, 0.48, 1.0).translate(0, 1.75, 0), c, 0.08),
          P(ico(0.5).scale(0.8, 1, 1).translate(0, 2.28, -0.1), c, 0.08),
          P(new THREE.BoxGeometry(0.22, 0.95, 0.28).rotateX(0.65).translate(0, 2.05, 1.05), c),
          P(new THREE.BoxGeometry(0.2, 0.22, 0.5).translate(0, 2.45, 1.45), d),
        ];
        for (const [lx, lz] of [[-0.25, 0.6], [0.25, 0.6], [-0.25, -0.6], [0.25, -0.6]]) parts.push(P(new THREE.BoxGeometry(0.12, 1.4, 0.12).translate(lx, 0.7, lz), d));
        return parts;
      },
    };
    // houses: 4.6 m wide (x) by 6.4 m long (z), stone plinth reaching below ground
    function house(style) {
      const [wall, roof, trim] = th.houses[style];
      const nordic = theme !== 'spain';
      const H = nordic ? (style ? 5.2 : 3.0) : (style ? 5.6 : 3.4), roofH = nordic ? 2.3 : 1.1;
      const parts = [
        P(new THREE.BoxGeometry(4.9, 3.2, 6.7).translate(0, -1.3, 0), nordic ? 0x4a4744 : 0x8a7c66, 0.1),
        P(new THREE.BoxGeometry(4.6, H, 6.4).translate(0, H / 2, 0), wall, 0.04),
        P(gable(nordic ? 5.6 : 5.3, roofH, nordic ? 7.2 : 6.9).translate(0, H, 0), roof, 0.05),
        P(new THREE.BoxGeometry(0.6, 1.6, 0.6).translate(1.1, H + roofH * 0.6, -1.6), nordic ? 0x6a6560 : wall),
      ];
      // windows with frames, a door
      const floors = H > 4 ? [1.2, 3.6] : [1.4];
      for (const sx of [-1, 1]) for (const fy of floors) for (const z of [-1.9, 0, 1.9]) {
        if (sx > 0 && z === 0 && fy === floors[0]) continue;
        parts.push(P(new THREE.BoxGeometry(0.06, 1.1, 0.9).translate(sx * 2.31, fy + 0.35, z), trim));
        parts.push(P(new THREE.BoxGeometry(0.06, 0.86, 0.66).translate(sx * 2.34, fy + 0.35, z), 0x1f2a33));
      }
      parts.push(P(new THREE.BoxGeometry(0.08, 2.1, 1.1).translate(2.33, 1.05, 0), nordic ? trim : 0x5a3a24));
      if (nordic) for (const sz of [-1, 1]) parts.push(P(new THREE.BoxGeometry(4.7, 0.16, 0.06).translate(0, H - 0.08, sz * 3.22), trim));
      return parts;
    }
    const geos = {};
    for (const t of types) if (B[t]) geos[t] = merge(B[t]());
    return geos;
  }

  function chevronTexture(dir) {
    return tex(canvas(128, 64, (g, w, h) => {
      g.fillStyle = '#d81e1e'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        const x = 18 + i * 36;
        g.beginPath();
        if (dir > 0) { g.moveTo(x, 10); g.lineTo(x + 16, 10); g.lineTo(x + 34, 32); g.lineTo(x + 16, 54); g.lineTo(x, 54); g.lineTo(x + 18, 32); }
        else { g.moveTo(x + 34, 10); g.lineTo(x + 18, 10); g.lineTo(x, 32); g.lineTo(x + 18, 54); g.lineTo(x + 34, 54); g.lineTo(x + 16, 32); }
        g.closePath(); g.fill();
      }
    }));
  }

  function bannerTexture(text, bg, fg) {
    return tex(canvas(512, 96, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      let size = 64;
      g.font = `italic 800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      const tw = g.measureText(text).width;
      if (tw > w - 48) { size = Math.floor((size * (w - 48)) / tw); g.font = `italic 800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 3);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (let x = 0; x < w; x += 32) { g.fillRect(x, 0, 16, 6); g.fillRect(x + 16, h - 6, 16, 6); }
    }));
  }

  // ---- the stage --------------------------------------------------------------
  G.buildWorld = function (T, quality) {
    const def = T.def, theme = def.theme, th = THEMES[theme];
    const rnd = G.rng(def.seed + 99);
    const scene = new THREE.Scene();
    const disposables = [];
    const keep = (o) => { disposables.push(o); return o; };

    scene.background = keep(skyTexture(th));
    scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    const hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiI);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(th.sun, th.sunI);
    sun.position.set(th.sunDir[0], th.sunDir[1], th.sunDir[2]).multiplyScalar(100);
    scene.add(sun);

    // mountains band
    const mTex = keep(mountainTexture(theme, rnd));
    mTex.wrapS = THREE.RepeatWrapping; mTex.repeat.set(2, 1);
    const mGeo = keep(new THREE.CylinderGeometry(th.fogFar * 0.92, th.fogFar * 0.92, th.fogFar * 0.42, 48, 1, true));
    // opaque (alpha-tested) so it is drawn first, behind everything
    const mMat = keep(new THREE.MeshBasicMaterial({ map: mTex, alphaTest: 0.5, fog: false, depthWrite: false, depthTest: false, side: THREE.BackSide }));
    const mountains = new THREE.Mesh(mGeo, mMat);
    mountains.renderOrder = -10;
    mountains.frustumCulled = false;
    scene.add(mountains);

    // ---- terrain chunks ----
    const groundMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const CH = 96;
    const b = T.bounds, PAD = 250;
    const near = (cx, cz) => {
      let best = 1e18;
      for (let i = 0; i < T.n; i += 6) { const dx = T.px[i] - cx, dz = T.pz[i] - cz, d = dx * dx + dz * dz; if (d < best) best = d; }
      return Math.sqrt(best);
    };
    const q = {};
    let gy = 0, ge = 0;
    const sampleGround = (x, z) => {
      const tH = T.terrainH(x, z);
      if (!T.nearest(x, z, q)) { gy = tH; ge = 99; return; }
      ge = q.d - HW;
      gy = ge < 4 ? q.roadY + T.edgeBase - 0.3 : T.groundFrom(q.d, q.roadY, tH);
    };
    const cG0 = C(th.ground[0]), cG1 = C(th.ground[1]), cV = C(th.verge), cR = C(th.rock), cP = C(th.patch);
    const cShore = C(th.shore || th.verge);
    const lakes = T.lakes || [];
    const tmpC = new THREE.Color();
    const chunks = [];
    for (let cx = Math.floor((b.minX - PAD) / CH) * CH; cx < b.maxX + PAD; cx += CH) {
      for (let cz = Math.floor((b.minZ - PAD) / CH) * CH; cz < b.maxZ + PAD; cz += CH) {
        const d = near(cx + CH / 2, cz + CH / 2);
        if (d > PAD + 68) continue;
        const N = d < 120 ? 24 : 12;
        const cell = CH / N, M = N + 3;
        const hs = new Float32Array(M * M), es = new Float32Array(M * M);
        for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
          sampleGround(cx + (i - 1) * cell, cz + (j - 1) * cell);
          hs[j * M + i] = gy; es[j * M + i] = ge;
        }
        const V = (N + 1) * (N + 1), S = 4 * N + 1;
        const pos = new Float32Array((V + S) * 3), nor = new Float32Array((V + S) * 3), col = new Float32Array((V + S) * 3);
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
          const k = j * (N + 1) + i, hi = (j + 1) * M + (i + 1);
          const x = cx + i * cell, z = cz + j * cell, y = hs[hi];
          pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
          const nx = hs[hi - 1] - hs[hi + 1], nz = hs[hi - M] - hs[hi + M], ny = 2 * cell;
          const l = Math.hypot(nx, ny, nz);
          nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
          // colour: two ground tones, rock on steep bits, verge near the road
          const nv = T.noise.noise(x / 21, z / 21) * 0.5 + 0.5 + T.noise.noise(x / 5.3, z / 5.3) * 0.25;
          tmpC.copy(cG0).lerp(cG1, G.clamp(nv, 0, 1));
          // patches: lichen and heather, scrub, wind-scoured snow, stony desert floor
          const pv = T.noise.noise(x / 63 + 17, z / 63 - 5) + T.noise.noise(x / 13, z / 13) * 0.35;
          tmpC.lerp(cP, G.clamp(pv * 1.4 - 0.15, 0, theme === 'dakar' ? 0.75 : 0.6));
          const steep = G.clamp((0.93 - ny / l) * 5, 0, 1);
          tmpC.lerp(cR, steep * (theme === 'sweden' ? 0.45 : theme === 'dakar' ? 0.25 : 0.8));
          for (const lk of lakes) {
            const dl = Math.hypot(x - lk.x, z - lk.z) - lk.r;
            if (dl < 7) tmpC.lerp(cShore, G.clamp(1 - dl / 7, 0, 1) * 0.85);
          }
          const e = es[hi];
          if (e < 12) tmpC.lerp(cV, Math.pow(1 - G.clamp(e / 12, 0, 1), 2) * 0.85);
          col[k * 3] = tmpC.r; col[k * 3 + 1] = tmpC.g; col[k * 3 + 2] = tmpC.b;
        }
        // skirts hide cracks between chunks of different detail
        const edge = [];
        for (let i = 0; i <= N; i++) edge.push(i);
        for (let j = 1; j <= N; j++) edge.push(j * (N + 1) + N);
        for (let i = N - 1; i >= 0; i--) edge.push(N * (N + 1) + i);
        for (let j = N - 1; j >= 1; j--) edge.push(j * (N + 1));
        edge.push(0);
        const idx = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const a = j * (N + 1) + i, b2 = a + 1, c = a + N + 1, d2 = c + 1;
          idx.push(a, c, b2, b2, c, d2);
        }
        let sv = V;
        const skirtStart = sv;
        for (let k = 0; k < edge.length && sv < V + S; k++, sv++) {
          const e = edge[k];
          pos[sv * 3] = pos[e * 3]; pos[sv * 3 + 1] = pos[e * 3 + 1] - 3; pos[sv * 3 + 2] = pos[e * 3 + 2];
          nor.copyWithin(sv * 3, e * 3, e * 3 + 3); col.copyWithin(sv * 3, e * 3, e * 3 + 3);
        }
        for (let k = 0; k < sv - skirtStart - 1; k++) {
          const a = edge[k], b2 = edge[k + 1], c = skirtStart + k, d2 = skirtStart + k + 1;
          idx.push(a, b2, c, b2, d2, c, a, c, b2, b2, c, d2);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.setIndex(idx);
        geo.computeBoundingSphere();
        keep(geo);
        const m = new THREE.Mesh(geo, groundMat);
        m.matrixAutoUpdate = false;
        scene.add(m);
        chunks.push(m);
      }
    }

    // ---- road ----
    const roadTex = keep(roadTexture(theme, rnd));
    const roadMat = keep(new THREE.MeshLambertMaterial({ map: roadTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const edgeMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    const STEP = 2;
    const rows = [];
    for (let i = 0; i < T.n; i += STEP) rows.push(i);
    if (rows[rows.length - 1] !== T.n - 1) rows.push(T.n - 1);
    const heading = (i) => Math.atan2(T.tx[i], T.tz[i]);
    const kSigned = (i) => {
      const a = Math.max(0, i - 3), b2 = Math.min(T.n - 1, i + 3);
      return G.wrap(heading(b2) - heading(a)) / Math.max(1, T.s[b2] - T.s[a]);
    };
    const offs = [-1, -0.5, 0, 0.5, 1];
    const EDGE_E = T.bank ? [0, 0.4, 0.8, 1.2, 1.6, 2.1, 2.6, 3, 3.5, 4] : [0, 0.35, 0.8, 1.6, 2.6, 4];
    const R_ = rows.length;
    const rp = new Float32Array(R_ * offs.length * 3), ruv = new Float32Array(R_ * offs.length * 2);
    const EC = EDGE_E.length;
    const ep = new Float32Array(R_ * EC * 2 * 3), ec = new Float32Array(R_ * EC * 2 * 3);
    const cRoad = C(th.road[0]), cRoadEdge = C(th.road[2]);
    const bankC = C(0xffffff);
    const TEXLEN = 14;
    rows.forEach((i, r) => {
      const rx = -T.tz[i], rz = T.tx[i], k = kSigned(i);
      // inside of a bend: don't let the edge strip fold over itself
      const inner = Math.abs(k) > 1e-4 ? 0.9 / Math.abs(k) : 1e9;
      const innerSide = k > 0 ? -1 : 1; // turning left (heading up) => inside is left (negative side)
      offs.forEach((o, c) => {
        let off = o * HW;
        if (Math.sign(off) === innerSide && Math.abs(off) > inner) off = innerSide * inner;
        const k3 = (r * offs.length + c) * 3;
        rp[k3] = T.px[i] + rx * off; rp[k3 + 1] = T.py[i] + 0.04 - 0.035 * o * o; rp[k3 + 2] = T.pz[i] + rz * off;
        ruv[(r * offs.length + c) * 2] = (o + 1) / 2; ruv[(r * offs.length + c) * 2 + 1] = T.s[i] / TEXLEN;
      });
      for (let side = 0; side < 2; side++) {
        const sg = side === 0 ? -1 : 1;
        for (let c = 0; c < EC; c++) {
          const e = EDGE_E[c];
          let off = HW + e;
          if (sg === innerSide && off > inner) off = Math.max(HW * 0.98, inner);
          const k3 = ((r * 2 + side) * EC + c) * 3;
          ep[k3] = T.px[i] + rx * off * sg; ep[k3 + 1] = T.edgeY(e, T.py[i]) + (c === 0 ? 0.0 : 0.02); ep[k3 + 2] = T.pz[i] + rz * off * sg;
          if (T.bank) tmpC.copy(cRoadEdge).lerp(bankC, G.clamp(e / 0.8, 0, 1)).lerp(C(th.ground[1]), G.clamp((e - 3) / 1, 0, 1));
          else tmpC.copy(cRoadEdge).lerp(cRoad, 0.3).lerp(cV, G.clamp(e / 1.2, 0, 1)).lerp(cG0, G.clamp((e - 1.6) / 2.4, 0, 1) * 0.6);
          ec[k3] = tmpC.r; ec[k3 + 1] = tmpC.g; ec[k3 + 2] = tmpC.b;
        }
      }
    });
    {
      const idx = [];
      const W = offs.length;
      for (let r = 0; r < R_ - 1; r++) for (let c = 0; c < W - 1; c++) {
        const a = r * W + c, b2 = a + 1, c2 = a + W, d2 = c2 + 1;
        idx.push(a, b2, c2, b2, d2, c2);
      }
      const geo = keep(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(ruv, 2));
      geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, roadMat); m.frustumCulled = false; scene.add(m);
    }
    {
      const idx = [];
      for (let r = 0; r < R_ - 1; r++) for (let side = 0; side < 2; side++) for (let c = 0; c < EC - 1; c++) {
        const a = (r * 2 + side) * EC + c, b2 = a + 1, c2 = ((r + 1) * 2 + side) * EC + c, d2 = c2 + 1;
        if (side === 0) idx.push(a, c2, b2, b2, c2, d2); else idx.push(a, b2, c2, b2, d2, c2);
      }
      const geo = keep(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(ep, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(ec, 3));
      geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, edgeMat); m.frustumCulled = false; scene.add(m);
    }

    // ---- lakes: open water in Finland and at the oasis, ice in Sweden ----
    for (const lk of lakes) {
      const geo = keep(new THREE.CircleGeometry(lk.r + 3, 48).rotateX(-Math.PI / 2));
      let mat;
      if (th.ice) {
        const it = keep(iceTexture(rnd));
        it.repeat.set(2, 2);
        mat = keep(new THREE.MeshPhongMaterial({ color: 0xffffff, map: it, specular: 0x5a6068, shininess: 70 }));
      } else {
        mat = keep(new THREE.MeshPhongMaterial({ color: th.water, specular: 0x55606a, shininess: 40 }));
      }
      const m = new THREE.Mesh(geo, mat);
      m.position.set(lk.x, lk.level, lk.z);
      scene.add(m);
    }

    // ---- props, bucketed so far-away groups get culled ----
    const geos = propGeometries(theme, rnd, new Set(T.props.map((p) => p.type)));
    Object.values(geos).forEach(keep);
    const propMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const SHIRTS = [0xe63b2e, 0xf2c230, 0x2f6fd6, 0xffffff, 0x1f9e5a, 0xf07b1d, 0x7a3fd0, 0x222222].map(C);
    const buckets = new Map();
    const BK = 160;
    for (const p of T.props) {
      if (p.type === 5) continue;
      if (quality === 'low' && p.e > 60 && rnd() < 0.5) continue;
      const key = p.type + ':' + Math.floor(p.x / BK) + ':' + Math.floor(p.z / BK);
      let a = buckets.get(key); if (!a) buckets.set(key, (a = [])); a.push(p);
    }
    const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), v3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
    for (const [key, list] of buckets) {
      const type = +key.split(':')[0];
      const geo = geos[type];
      if (!geo) continue;
      const im = new THREE.InstancedMesh(geo, propMat, list.length);
      list.forEach((p, k) => {
        quat.setFromAxisAngle(yAxis, p.rot);
        const s = p.type === 6 ? p.scale : p.scale;
        scl.set(s, p.type === 2 ? s * (0.6 + ((k * 7) % 5) * 0.12) : s, s);
        v3.set(p.x, p.y - (p.type === 2 ? 0.25 * s : 0.05), p.z);
        mtx.compose(v3, quat, scl);
        im.setMatrixAt(k, mtx);
        if (p.type === 6) im.setColorAt(k, SHIRTS[p.color || 0]);
        else { const t = 0.85 + ((k * 37) % 11) / 40; im.setColorAt(k, tmpC.setRGB(t, t, t)); }
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      scene.add(im);
    }
    // chevron boards
    for (const dir of [-1, 1]) {
      const list = T.props.filter((p) => p.type === 5 && p.dir === dir);
      if (!list.length) continue;
      const t = keep(chevronTexture(dir));
      const board = keep(new THREE.PlaneGeometry(1.5, 0.75).translate(0, 1.35, 0));
      const post = keep(painted(new THREE.BoxGeometry(0.08, 1.1, 0.08).translate(0, 0.55, -0.02), 0x333333));
      const bm = keep(new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
      const imB = new THREE.InstancedMesh(board, bm, list.length), imP = new THREE.InstancedMesh(post, propMat, list.length);
      list.forEach((p, k) => {
        quat.setFromAxisAngle(yAxis, p.rot); scl.set(1, 1, 1); v3.set(p.x, p.y, p.z);
        mtx.compose(v3, quat, scl); imB.setMatrixAt(k, mtx); imP.setMatrixAt(k, mtx);
      });
      imB.computeBoundingSphere(); imP.computeBoundingSphere();
      scene.add(imB, imP);
    }

    // ---- start, split and finish gantries ----
    const gantry = (s, text, bg, fg) => {
      const i = T.indexAtS(s);
      const grp = new THREE.Group();
      const w = HW * 2 + 2.4;
      const postGeo = keep(new THREE.BoxGeometry(0.35, 5.2, 0.35));
      const postMat = keep(new THREE.MeshLambertMaterial({ color: 0x202226 }));
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(postGeo, postMat); p.position.set((sx * w) / 2, 2.6, 0); grp.add(p); }
      const bt = keep(bannerTexture(text, bg, fg));
      const ban = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, w * 96 / 512)), keep(new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide, fog: true })));
      ban.position.set(0, 4.7, 0);
      ban.rotation.y = Math.PI; // face the approaching car
      grp.add(ban);
      grp.position.set(T.px[i], T.py[i], T.pz[i]);
      grp.rotation.y = heading(i);
      scene.add(grp);
      // line across the road
      const line = new THREE.Mesh(keep(new THREE.PlaneGeometry(HW * 2, 0.6).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: fg === '#ffffff' ? 0xffffff : 0x111111, polygonOffset: true, polygonOffsetFactor: -4 })));
      line.position.set(T.px[i], T.py[i] + 0.06, T.pz[i]); line.rotation.y = heading(i);
      scene.add(line);
    };
    gantry(T.startS, 'START  ·  ' + def.name.toUpperCase(), '#e8262b', '#ffffff');
    gantry(T.finishS, 'FLYING FINISH', '#111111', '#ffd400');
    T.splits.forEach((s, k) => {
      const i = T.indexAtS(s);
      for (const sg of [-1, 1]) {
        const board = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.4, 0.9)), keep(new THREE.MeshBasicMaterial({ map: keep(bannerTexture('SPLIT ' + (k + 1), '#ffd400', '#111111')), side: THREE.DoubleSide })));
        const off = HW + 2.2;
        board.position.set(T.px[i] - T.tz[i] * off * sg, T.ground(T.px[i] - T.tz[i] * off * sg, T.pz[i] + T.tx[i] * off * sg) + 1.6, T.pz[i] + T.tx[i] * off * sg);
        board.rotation.y = heading(i) + Math.PI;
        scene.add(board);
      }
    });

    return {
      scene, th, mountains,
      dispose() {
        for (const d of disposables) if (d && d.dispose) d.dispose();
        scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      },
    };
  };

  // ---- the cars -----------------------------------------------------------------
  // Low-poly models built from extruded side profiles plus boxes. Car space:
  // +z forward, +y up, x across (symmetric). Each builder adds geometry through A.
  function numberTexture(n, livery) {
    return tex(canvas(128, 128, (g) => {
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
      g.lineWidth = 6; g.strokeStyle = hex(livery.ring || livery.accent);
      g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#111'; g.font = 'italic 800 ' + (n > 9 ? 60 : 70) + 'px "Barlow Condensed", "Arial Narrow", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 68);
    }));
  }

  const GLASS = 0x1b2733, BLACK = 0x15171a, CHROME = 0xd3d6da, DARK = 0x0d0e10;
  const shade = (h, k) => {
    const r = Math.min(255, Math.round(((h >> 16) & 255) * k)), g = Math.min(255, Math.round(((h >> 8) & 255) * k)), b = Math.min(255, Math.round((h & 255) * k));
    return (r << 16) | (g << 8) | b;
  };

  // geometry helpers shared by the car builders
  const K = {
    // side profile [[z, y], ...] extruded across the car, centred on x = 0
    extrude(pts, depth, bevel) {
      const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
      g.rotateY(-Math.PI / 2);
      g.translate(depth / 2, 0, 0);
      return g;
    },
    // narrow the shape: f(y, z) gives the factor for x at that point
    taper(g, f) {
      g = g.index ? g.toNonIndexed() : g;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * f(p.getY(i), p.getZ(i)));
      g.computeVertexNormals();
      return g;
    },
    box: (w, h, d, x, y, z, col) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col),
    // a box tilted about x (positive angle lifts the front edge)
    slab: (w, h, d, ang, x, y, z, col) => painted(new THREE.BoxGeometry(w, h, d).rotateX(-ang).translate(x, y, z), col),
    // a strip running from (z0, y0) to (z1, y1) on the side of the car at x
    beam(z0, y0, z1, y1, w, t, x, col) {
      const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy);
      return painted(new THREE.BoxGeometry(t, len, w).rotateX(Math.atan2(dz, dy)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2), col);
    },
    // a shape facing forward: the outline [[x, y], ...], t thick, centred on z
    face(pts, t, z, col) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: t, bevelEnabled: false });
      return painted(g.translate(0, 0, z - t / 2), col);
    },
    // a flat side panel: the outline [[z, y], ...], t thick, at x
    plate: (pts, t, x, col) => painted(K.extrude(pts, t, 0).translate(x, 0, 0), col),
    // round thing facing forward/back (lamps, exhausts)
    disc: (r, len, x, y, z, col, seg) => painted(new THREE.CylinderGeometry(r, r, len, seg || 12).rotateX(Math.PI / 2).translate(x, y, z), col),
    // half-ring around a wheel, seen from the side
    arch(r0, r1, depth, x, y, z, col) {
      const a0 = -0.08, a1 = Math.PI + 0.08;
      const sh = new THREE.Shape();
      sh.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
      sh.absarc(0, 0, r1, a0, a1, false);
      sh.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
      sh.absarc(0, 0, r0, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 9 });
      g.rotateY(-Math.PI / 2);
      g.translate(depth / 2 + x, y, z);
      return painted(g, col);
    },
  };

  // A.body(geo) painted parts · A.lamp(geo) always lit · A.tail(geo) brake lights · A.number(x, y, z, size)
  const BUILDERS = {
    hatch(A, P) {
      A.body(painted(K.extrude([[-2.0, 0.3], [-2.06, 0.62], [-1.98, 0.98], [1.0, 1.0], [1.9, 0.84], [2.04, 0.58], [1.98, 0.3]], 1.7, 0.07), P.body));
      A.body(K.box(1.52, 0.07, 1.64, 0, 1.47, -0.66, P.body));
      A.body(K.box(1.62, 0.06, 0.36, 0, 1.48, -1.86, P.accent2)); // spoiler
      for (const [x, z] of [[0.86, 1.28], [-0.86, 1.28], [0.86, -1.27], [-0.86, -1.27]]) A.body(K.box(0.16, 0.2, 0.95, x, 0.74, z, P.body));
      A.body(painted(K.extrude([[-1.92, 0.97], [-1.5, 1.4], [0.22, 1.42], [1.04, 0.97]], 1.5, 0.05), GLASS));
      for (const sx of [-1, 1]) {
        A.body(K.box(0.02, 0.16, 3.7, sx * 0.947, 0.7, 0, P.accent)); // over the arch flares
        A.body(K.box(0.02, 0.06, 3.7, sx * 0.947, 0.56, 0, P.accent2));
        A.body(K.box(0.06, 0.06, 0.16, sx * 0.95, 1.08, 0.78, BLACK)); // mirrors
        A.body(K.box(0.34, 0.32, 0.03, sx * 0.68, 0.3, -1.66, BLACK)); // mud flaps
        A.body(K.box(0.34, 0.32, 0.03, sx * 0.68, 0.3, 0.9, BLACK));
        A.body(K.box(0.06, 0.18, 0.06, sx * 0.6, 1.36, -1.86, BLACK));
        A.lamp(K.box(0.36, 0.13, 0.08, sx * 0.6, 0.76, 2.05, 0xfff7da));
        A.lamp(K.disc(0.1, 0.06, sx * 0.62, 0.56, 2.15, 0xfff1b0, 10)); // spot lamps on the bumper
        A.lamp(K.disc(0.1, 0.06, sx * 0.22, 0.56, 2.15, 0xfff1b0, 10));
        A.tail(K.box(0.38, 0.14, 0.06, sx * 0.6, 0.8, -2.1, 0xffffff));
      }
      A.body(K.box(1.84, 0.16, 0.18, 0, 0.38, 2.04, 0x22252a)); // bumpers
      A.body(K.box(1.84, 0.16, 0.16, 0, 0.38, -2.04, 0x22252a));
      A.body(K.box(1.2, 0.05, 1.1, 0, 1.02, 1.42, P.accent)); // bonnet stripe
      A.body(K.box(0.4, 0.05, 1.6, 0, 1.47, -0.66, P.accent));
      A.body(K.box(1.0, 0.18, 0.04, 0, 0.66, 2.1, 0x101215)); // grille
      A.number(0.96, 0.74, 0.25, 0.5);
    },

    // 1960s Mini: a box on tiny wheels at the corners, upright glass, two-tone roof
    mini(A, P) {
      const lower = K.taper(K.extrude([[-1.45, 0.25], [-1.49, 0.34], [-1.49, 0.84], [-1.44, 0.88], [-1.32, 0.9], [0.5, 0.91], [1.12, 0.87], [1.38, 0.82], [1.48, 0.72], [1.5, 0.45], [1.45, 0.27], [1.36, 0.25]], 1.24, 0.05),
        (y, z) => (z > 1.12 ? 1 - 0.22 * ((z - 1.12) / 0.43) ** 2 : 1) * (z < -1.3 ? 1 - 0.1 * ((-1.3 - z) / 0.24) ** 2 : 1) * (y > 0.8 ? 1 - 0.06 * (y - 0.8) / 0.16 : 1) * (y < 0.32 ? 1 - 0.05 * (0.32 - y) / 0.12 : 1));
      A.body(painted(lower, P.body));
      // glasshouse with body-coloured pillars, leaning in toward the roof
      const g = [painted(K.extrude([[-1.36, 0.93], [-1.28, 1.27], [0.2, 1.29], [0.47, 0.93]], 1.1, 0.03), GLASS)];
      for (const sx of [-1, 1]) {
        const x = sx * 0.595;
        g.push(K.beam(0.5, 0.93, 0.22, 1.29, 0.07, 0.03, x, P.body)); // A
        g.push(K.beam(-0.34, 0.93, -0.34, 1.29, 0.08, 0.03, x, P.body)); // B
        g.push(K.beam(-1.36, 0.93, -1.29, 1.29, 0.12, 0.03, x, P.body)); // C
      }
      A.body(K.taper(merge(g), (y) => 1 - 0.13 * G.clamp((y - 0.93) / 0.38, 0, 1)));
      A.body(K.box(1.06, 0.05, 1.6, 0, 1.33, -0.54, P.roof));
      for (const sx of [-1, 1]) A.body(K.box(0.03, 0.03, 1.62, sx * 0.525, 1.3, -0.54, P.roof)); // drip rails
      for (const sx of [-1, 1]) {
        const xs = sx * 0.672;
        // seams, door handle, hinges
        A.body(K.box(0.01, 0.6, 0.012, xs, 0.6, 0.47, shade(P.body, 0.55)));
        A.body(K.box(0.01, 0.6, 0.012, xs, 0.6, -0.4, shade(P.body, 0.55)));
        A.body(K.box(0.02, 0.025, 0.1, sx * 0.678, 0.78, -0.3, CHROME));
        A.body(K.box(0.03, 0.05, 0.05, sx * 0.68, 0.76, 0.46, CHROME));
        A.body(K.box(0.03, 0.05, 0.05, sx * 0.68, 0.42, 0.46, CHROME));
        A.body(K.box(0.03, 0.03, 1.36, sx * 0.665, 0.24, 0, shade(P.body, 0.7))); // sill seam
        // wing mirrors on stalks
        A.body(K.box(0.02, 0.09, 0.02, sx * 0.56, 0.96, 1.0, CHROME));
        A.body(K.box(0.09, 0.05, 0.03, sx * 0.58, 1.02, 1.0, CHROME));
        // headlamp pods, bezels and lenses
        A.body(K.disc(0.11, 0.12, sx * 0.44, 0.72, 1.47, P.body, 14));
        A.body(K.disc(0.1, 0.03, sx * 0.44, 0.72, 1.535, CHROME, 14));
        A.lamp(K.disc(0.085, 0.03, sx * 0.44, 0.72, 1.55, 0xfff7da, 14));
        A.body(K.box(0.08, 0.05, 0.03, sx * 0.44, 0.52, 1.555, 0xf39a2b)); // indicators
        // rally spot lamps in front of the grille
        A.body(K.disc(0.105, 0.1, sx * 0.21, 0.58, 1.63, BLACK, 14));
        A.lamp(K.disc(0.088, 0.03, sx * 0.21, 0.58, 1.685, 0xfff1b0, 14));
        // over-riders, tail lamps, bonnet straps
        A.body(K.box(0.04, 0.14, 0.05, sx * 0.3, 0.38, 1.61, CHROME));
        A.body(K.box(0.04, 0.14, 0.05, sx * 0.3, 0.38, -1.61, CHROME));
        A.tail(K.box(0.09, 0.2, 0.04, sx * 0.53, 0.62, -1.555, 0xffffff));
        A.body(K.slab(0.05, 0.015, 0.34, -0.19, sx * 0.24, 0.905, 1.22, BLACK));
        A.body(K.box(0.05, 0.12, 0.015, sx * 0.24, 0.79, 1.5, BLACK));
      }
      // grille with chrome surround and slats
      A.body(K.box(0.92, 0.3, 0.02, 0, 0.56, 1.548, CHROME));
      A.body(K.box(0.84, 0.24, 0.02, 0, 0.56, 1.558, DARK));
      for (const y of [0.49, 0.56, 0.63]) A.body(K.box(0.84, 0.014, 0.02, 0, y, 1.568, CHROME));
      // bumpers, exhaust
      A.body(K.box(1.2, 0.06, 0.07, 0, 0.33, 1.6, CHROME));
      A.body(K.box(1.2, 0.06, 0.07, 0, 0.33, -1.6, CHROME));
      A.body(K.disc(0.03, 0.16, -0.34, 0.22, -1.58, 0x55585d, 8));
      A.number(0.677, 0.6, 0.03, 0.42);
    },

    // mid-engined Group B hatch: boxy flared arches, side intakes, roof wing
    p205(A, P) {
      const lower = K.taper(K.extrude([[-1.82, 0.34], [-1.86, 0.5], [-1.84, 0.9], [-1.76, 0.94], [0.55, 0.92], [1.5, 0.78], [1.8, 0.7], [1.86, 0.52], [1.82, 0.34]], 1.48, 0.06),
        (y, z) => (z > 1.45 ? 1 - 0.12 * ((z - 1.45) / 0.47) ** 2 : 1) * (z < -1.6 ? 1 - 0.06 * ((-1.6 - z) / 0.32) ** 2 : 1) * (y > 0.82 ? 1 - 0.05 * (y - 0.82) / 0.18 : 1));
      A.body(painted(lower, P.body));
      const g = [painted(K.extrude([[-1.74, 0.95], [-1.42, 1.31], [-0.12, 1.33], [0.56, 0.95]], 1.36, 0.04), GLASS)];
      for (const sx of [-1, 1]) {
        const x = sx * 0.735;
        g.push(K.beam(0.57, 0.95, -0.1, 1.33, 0.08, 0.03, x, P.body)); // A
        g.push(K.beam(-0.44, 0.95, -0.44, 1.33, 0.1, 0.03, x, BLACK)); // B
        g.push(K.beam(-1.62, 0.95, -1.36, 1.32, 0.34, 0.03, x, P.body)); // wide C pillar
      }
      A.body(K.taper(merge(g), (y) => 1 - 0.14 * G.clamp((y - 0.95) / 0.4, 0, 1)));
      A.body(K.box(1.26, 0.05, 1.32, 0, 1.36, -0.77, P.body));
      // rear wing on the tailgate
      A.body(K.slab(1.4, 0.05, 0.36, -0.12, 0, 1.4, -1.58, BLACK));
      for (const sx of [-1, 1]) A.body(K.box(0.04, 0.12, 0.34, sx * 0.68, 1.36, -1.58, BLACK));
      // boxy flared arches in body colour
      for (const z of [1.25, -1.29]) {
        for (const sx of [-1, 1]) {
          A.body(K.arch(0.345, 0.46, 0.15, sx * 0.795, 0.33, z, P.body));
          A.body(K.box(0.15, 0.12, 0.98, sx * 0.795, 0.74, z, P.body));
          A.body(K.arch(0.33, 0.345, 0.14, sx * 0.79, 0.33, z, DARK));
          A.body(K.box(0.32, 0.26, 0.03, sx * 0.72, 0.24, z - 0.5, BLACK)); // mud flaps
        }
      }
      for (const sx of [-1, 1]) {
        const xs = sx * 0.805;
        A.body(K.box(0.015, 0.56, 0.012, xs, 0.64, 0.5, shade(P.body, 0.6))); // door shut lines
        A.body(K.box(0.015, 0.56, 0.012, xs, 0.64, -0.42, shade(P.body, 0.6)));
        A.body(K.box(0.03, 0.26, 0.3, sx * 0.8, 0.72, -0.62, DARK)); // engine air intakes
        for (const y of [0.64, 0.72, 0.8]) A.body(K.box(0.04, 0.02, 0.3, sx * 0.805, y, -0.62, shade(P.body, 0.8)));
        A.body(K.box(0.07, 0.07, 0.15, sx * 0.79, 1.03, 0.45, BLACK)); // mirrors
        // three stripes rising toward the back of the door
        [P.accent, P.accent3 || P.accent, P.accent2].forEach((c, k) => A.body(K.beam(0.76, 0.37 + k * 0.088, -0.42, 0.5 + k * 0.088, 0.074, 0.012, sx * 0.808, c)));
        A.lamp(K.box(0.36, 0.12, 0.04, sx * 0.5, 0.66, 1.885, 0xfff7da));
        A.lamp(K.disc(0.07, 0.04, sx * 0.6, 0.44, 1.925, 0xfff1b0, 12));
        A.tail(K.box(0.3, 0.18, 0.04, sx * 0.52, 0.8, -1.92, 0xffffff));
      }
      A.body(K.box(0.42, 0.08, 0.03, 0, 0.66, 1.88, DARK)); // grille slot
      A.body(K.box(0.84, 0.13, 0.04, 0, 0.44, 1.915, DARK)); // bumper intake
      A.body(K.box(1.52, 0.03, 0.14, 0, 0.33, 1.86, BLACK)); // splitter
      for (const sx of [-1, 1]) A.body(K.slab(0.3, 0.014, 0.24, -0.146, sx * 0.33, 0.895, 1.15, DARK)); // bonnet vents
      A.body(K.box(1.58, 0.16, 0.08, 0, 0.42, -1.93, BLACK));
      A.body(K.disc(0.045, 0.14, -0.48, 0.36, -1.95, 0x55585d, 8));
      // bonnet and roof stripes
      A.body(K.slab(0.12, 0.012, 0.98, -0.146, 0.1, 0.918, 1.04, P.accent2));
      A.body(K.slab(0.12, 0.012, 0.98, -0.146, -0.1, 0.918, 1.04, P.accent));
      A.number(0.81, 0.77, 0.02, 0.32);
    },

    // original mid-engined wedge with louvres, scoops and a big wing
    fulmine(A, P) {
      const lower = K.taper(K.extrude([[-1.9, 0.33], [-1.94, 0.55], [-1.92, 0.82], [-1.86, 0.88], [-0.6, 0.88], [0.6, 0.86], [1.7, 0.6], [1.92, 0.5], [1.94, 0.4], [1.86, 0.33]], 1.66, 0.07),
        (y, z) => (z > 1.3 ? 1 - 0.16 * ((z - 1.3) / 0.71) ** 2 : 1) * (z < -1.7 ? 1 - 0.05 * ((-1.7 - z) / 0.31) ** 2 : 1) * (y > 0.8 ? 1 - 0.05 * (y - 0.8) / 0.15 : 1));
      A.body(painted(lower, P.body));
      const g = [painted(K.extrude([[-0.66, 0.9], [-0.45, 1.14], [0.0, 1.17], [0.66, 0.88]], 1.24, 0.04), GLASS)];
      for (const sx of [-1, 1]) {
        const x = sx * 0.665;
        g.push(K.beam(0.68, 0.88, 0.02, 1.17, 0.07, 0.03, x, P.body)); // A
      }
      A.body(K.taper(merge(g), (y) => 1 - 0.18 * G.clamp((y - 0.9) / 0.3, 0, 1)));
      A.body(K.box(1.0, 0.04, 0.52, 0, 1.2, -0.22, P.body));
      // fastback engine cover from the roof down to the tail, with louvres
      A.body(painted(K.taper(K.extrude([[-1.86, 0.88], [-0.5, 1.16], [-0.3, 0.9], [-0.5, 0.88]], 1.38, 0.03), (y) => 1 - 0.16 * G.clamp((y - 0.9) / 0.29, 0, 1)), P.body));
      const ang = Math.atan2(0.28, 1.36), on = (t, up) => [-1.86 + t * 1.36, 0.88 + t * 0.28 + 0.03 + up];
      { const [z, y] = on(0.46, 0.008); A.body(K.slab(1.02, 0.02, 0.98, ang, 0, y, z, DARK)); }
      for (let k = 0; k < 8; k++) {
        const [z, y] = on(0.14 + k * 0.092, 0.03);
        A.body(K.slab(1.02, 0.02, 0.05, ang, 0, y, z, shade(P.body, 0.8)));
      }
      // wing on pylons
      A.body(K.slab(1.78, 0.05, 0.42, 0.06, 0, 1.3, -1.74, P.wing || P.body));
      for (const sx of [-1, 1]) {
        A.body(K.box(0.03, 0.24, 0.5, sx * 0.9, 1.25, -1.74, P.accent2));
        A.body(K.box(0.05, 0.34, 0.14, sx * 0.44, 1.1, -1.74, P.accent2));
      }
      // wide arches with dark wells
      for (const z of [1.22, -1.23]) {
        for (const sx of [-1, 1]) {
          A.body(K.arch(0.345, 0.44, 0.15, sx * 0.9, 0.33, z, P.body));
          A.body(K.arch(0.33, 0.345, 0.14, sx * 0.895, 0.33, z, DARK));
        }
      }
      for (const sx of [-1, 1]) {
        const xs = sx * 0.905;
        A.body(K.box(0.015, 0.5, 0.012, xs, 0.62, 0.62, shade(P.body, 0.6)));
        A.body(K.box(0.015, 0.5, 0.012, xs, 0.62, -0.38, shade(P.body, 0.6)));
        A.body(K.box(0.04, 0.3, 0.3, sx * 0.9, 0.62, -0.6, DARK)); // side scoops
        A.body(K.box(0.02, 0.07, 2.2, sx * 0.91, 0.39, 0, P.accent2)); // sill
        // pinstripes along the shoulder, dipping with the nose
        A.body(K.box(0.014, 0.04, 2.3, sx * 0.906, 0.81, -0.58, P.accent));
        A.body(K.box(0.014, 0.02, 2.3, sx * 0.906, 0.76, -0.58, P.accent));
        A.body(K.beam(0.57, 0.81, 1.6, 0.6, 0.04, 0.014, sx * 0.9, P.accent));
        A.body(K.beam(0.57, 0.76, 1.58, 0.555, 0.02, 0.014, sx * 0.9, P.accent));
        A.body(K.box(0.07, 0.07, 0.15, sx * 0.86, 0.96, 0.45, BLACK)); // mirrors
        A.body(K.slab(0.32, 0.015, 0.3, -0.233, sx * 0.3, 0.82, 1.1, DARK)); // bonnet vents
        // pop-up-free headlamps on the nose slope, four spots in the intake
        A.lamp(K.slab(0.36, 0.03, 0.2, -0.43, sx * 0.56, 0.64, 1.78, 0xfff7da));
        A.body(K.disc(0.085, 0.08, sx * 0.24, 0.5, 1.98, BLACK, 12));
        A.body(K.disc(0.085, 0.08, sx * 0.6, 0.5, 1.96, BLACK, 12));
        A.lamp(K.disc(0.07, 0.03, sx * 0.24, 0.5, 2.025, 0xfff1b0, 12));
        A.lamp(K.disc(0.07, 0.03, sx * 0.6, 0.5, 2.005, 0xfff1b0, 12));
        // twin round tail lamps each side, exhausts
        A.tail(K.disc(0.075, 0.04, sx * 0.46, 0.7, -2.0, 0xffffff, 12));
        A.tail(K.disc(0.075, 0.04, sx * 0.7, 0.7, -1.99, 0xffffff, 12));
        A.body(K.disc(0.05, 0.14, sx * 0.2, 0.42, -2.02, 0x55585d, 10));
      }
      A.body(K.box(1.34, 0.11, 0.04, 0, 0.43, 1.995, DARK)); // nose intake
      A.body(K.box(1.76, 0.03, 0.18, 0, 0.33, 1.95, BLACK)); // splitter
      A.body(K.box(1.0, 0.16, 0.02, 0, 0.55, -2.0, DARK)); // rear grille
      A.body(K.box(1.64, 0.12, 0.08, 0, 0.38, -1.97, BLACK)); // diffuser
      // bonnet stripes
      A.body(K.slab(0.1, 0.012, 1.1, -0.233, 0.09, 0.79, 1.12, P.accent));
      A.body(K.slab(0.1, 0.012, 1.1, -0.233, -0.09, 0.79, 1.12, P.accent));
      A.number(0.91, 0.6, 0.12, 0.36);
    },
  };

  // ---- the Newey Special --------------------------------------------------------------
  // A one-off built from cues of the designer's racing and road cars, raised and toughened
  // for rally stages: a teardrop canopy with an airbox scoop above it, a raised nose between
  // separate front wheel pods, undercut sidepods, a shark-fin spine to a two-element wing,
  // a big diffuser with strakes and a rain light. Rally kit: light bar, guards, mud flaps.
  BUILDERS.newey = function (A, P, car) {
    const Wh = car.wheel, r = Wh.r, zF = Wh.zf, zR = Wh.zr, wx = Wh.x;
    const fin = P.accent2, acc = P.accent;
    // central tub with a high nose: its underside lifts toward the tip
    const tub = K.extrude([[-1.95, 0.34], [-2.05, 0.52], [-1.98, 0.8], [-1.2, 0.86], [0.55, 0.86], [1.25, 0.74], [2.02, 0.6], [2.2, 0.52], [2.16, 0.43], [1.45, 0.42], [0.85, 0.34]], 1.3, 0.05);
    A.body(painted(K.taper(tub, (y, z) => (z > 0.85 ? 1 - 0.6 * G.clamp((z - 0.85) / 1.35, 0, 1) : 1) * (z < -1.6 ? 1 - 0.12 * ((-1.6 - z) / 0.45) : 1)), P.body));
    // teardrop canopy, narrowing to the top and toward both ends
    const can = K.extrude([[-1.0, 0.85], [-0.55, 1.22], [0.0, 1.31], [0.45, 1.2], [0.9, 0.85]], 0.96, 0.04);
    A.body(K.taper(painted(can, GLASS), (y, z) => (1 - 0.34 * G.clamp((y - 0.85) / 0.46, 0, 1)) * (1 - 0.32 * G.clamp(Math.abs(z + 0.05) / 0.95, 0, 1) ** 2)));
    A.body(K.taper(painted(K.extrude([[-0.95, 0.86], [-0.55, 1.24], [-0.05, 1.34], [-0.05, 1.29], [-0.5, 1.19], [-0.86, 0.86]], 0.98, 0.02), P.body), (y) => 1 - 0.34 * G.clamp((y - 0.85) / 0.46, 0, 1))); // canopy rear frame
    // airbox scoop over the driver's head (rally roof scoop), and the shark-fin spine
    A.body(painted(K.extrude([[-0.75, 1.2], [-0.5, 1.47], [-0.12, 1.47], [-0.12, 1.32]], 0.32, 0.03), P.body));
    A.body(K.face([[-0.12, 1.33], [0.12, 1.33], [0.13, 1.45], [-0.13, 1.45]], 0.03, -0.1, DARK));
    A.body(K.plate([[-0.5, 1.44], [-1.98, 1.56], [-2.0, 1.3], [-1.0, 1.02]], 0.025, 0, P.body));
    A.body(K.plate([[-0.62, 1.42], [-1.96, 1.54], [-1.96, 1.5], [-0.66, 1.39]], 0.03, 0, fin)); // fin edge
    // undercut sidepods with inlets
    for (const sx of [-1, 1]) {
      const pod = K.extrude([[-0.98, 0.36], [-1.0, 0.68], [0.55, 0.76], [0.82, 0.7], [0.82, 0.46], [0.5, 0.36]], 0.36, 0.04);
      A.body(painted(K.taper(pod, (y) => (y < 0.52 ? 0.55 + 0.45 * G.clamp((y - 0.36) / 0.16, 0, 1) : 1)).translate(sx * 0.8, 0, 0), P.body));
      A.body(K.box(0.28, 0.2, 0.03, sx * 0.8, 0.6, 0.83, DARK)); // inlet
      A.body(K.box(0.012, 0.05, 1.5, sx * 0.985, 0.66, -0.2, acc)); // stripe along the pod
      A.body(K.box(0.012, 0.025, 1.5, sx * 0.985, 0.61, -0.2, fin));
      // front wheel pods, separate from the nose, with LED lamps; dark tunnels between
      A.body(K.arch(r + 0.08, r + 0.21, 0.36, sx * (wx - 0.06), r, zF, P.body));
      A.body(K.arch(r + 0.05, r + 0.08, 0.34, sx * (wx - 0.06), r, zF, DARK));
      A.body(painted(K.extrude([[zF + 0.3, r + 0.02], [zF + 0.32, r + 0.44], [zF + 0.78, r + 0.24], [zF + 0.86, r + 0.08], [zF + 0.78, r - 0.02]], 0.36, 0.03).translate(sx * (wx - 0.06), 0, 0), P.body));
      A.lamp(K.slab(0.3, 0.025, 0.2, -0.42, sx * (wx - 0.06), r + 0.3, zF + 0.6, 0xf2fbff));
      A.body(K.box(0.22, 0.16, 0.5, sx * 0.47, 0.44, zF + 0.45, DARK)); // tunnel mouths
      // rear wheels under wide arches
      A.body(K.arch(r + 0.08, r + 0.22, 0.4, sx * (wx - 0.04), r, zR, P.body));
      A.body(K.arch(r + 0.05, r + 0.08, 0.38, sx * (wx - 0.04), r, zR, DARK));
      A.body(K.box(0.4, 0.2, 0.95, sx * (wx - 0.04), r + 0.47, zR + 0.15, P.body));
      // mirrors on stalks, mud flaps
      A.body(K.box(0.03, 0.03, 0.16, sx * 0.55, 1.0, 0.5, BLACK));
      A.body(K.box(0.07, 0.08, 0.14, sx * 0.64, 1.02, 0.48, P.body));
      for (const z of [zF, zR]) A.body(K.box(0.32, 0.26, 0.03, sx * (wx - 0.02), 0.22, z - r - 0.12, BLACK));
      // tail lamps: a thin bar each side, exhausts high on the engine cover
      A.tail(K.box(0.5, 0.05, 0.04, sx * 0.5, 0.86, -2.06, 0xffffff));
      A.body(K.disc(0.055, 0.12, sx * 0.17, 0.84, -2.0, 0x55585d, 10));
    }
    // front wing / splitter between the wheel pods, with endplates
    A.body(K.slab(1.9, 0.035, 0.34, 0.05, 0, 0.32, zF + 0.72, BLACK));
    A.body(K.slab(1.5, 0.03, 0.18, 0.2, 0, 0.42, zF + 0.62, acc));
    for (const sx of [-1, 1]) A.body(K.box(0.03, 0.18, 0.4, sx * 0.95, 0.38, zF + 0.7, BLACK));
    // rally light bar across the nose
    A.body(K.box(1.15, 0.17, 0.14, 0, 0.84, zF + 0.32, BLACK));
    for (let k = 0; k < 4; k++) A.lamp(K.disc(0.065, 0.03, (k - 1.5) * 0.27, 0.84, zF + 0.4, 0xfff1b0, 12));
    // two-element rear wing on the fin, with endplates
    A.body(K.slab(1.92, 0.045, 0.4, 0.08, 0, 1.55, -1.98, P.wing || BLACK));
    A.body(K.slab(1.92, 0.035, 0.22, 0.45, 0, 1.68, -2.15, acc));
    for (const sx of [-1, 1]) { A.body(K.box(0.03, 0.3, 0.5, sx * 0.97, 1.58, -2.06, P.wing || BLACK)); A.body(K.box(0.035, 0.05, 0.5, sx * 0.97, 1.75, -2.06, acc)); }
    // diffuser with strakes, F1 rain light, sump guard, tow hooks, plate
    A.body(K.box(1.62, 0.26, 0.3, 0, 0.42, -2.06, DARK));
    for (let k = -2; k <= 2; k++) A.body(K.box(0.02, 0.26, 0.34, k * 0.32, 0.42, -2.08, BLACK));
    A.tail(K.box(0.12, 0.1, 0.03, 0, 0.6, -2.08, 0xffffff));
    A.body(K.box(0.8, 0.035, 0.7, 0, 0.28, 1.4, 0x3a3d42));
    A.body(K.box(0.05, 0.08, 0.12, 0.3, 0.38, 2.2, 0xd81b1b));
    A.body(K.box(0.05, 0.08, 0.12, -0.3, 0.38, -2.2, 0xf2c51c));
    A.body(K.box(0.44, 0.12, 0.02, 0, 0.76, -2.08, 0xf3f4f6));
    // nose stripe
    A.body(K.slab(0.12, 0.012, 1.1, -0.17, 0, 0.83, 1.55, acc));
    A.number(0.985, 0.52, -0.25, 0.34);
  };

  // ---- the era cars: one parametric body plus a parts list --------------------------
  // M (car.model): L length, W width, sill, nose (top of the nose), belt (bottom of the
  // windows), deck (top of the tail), roof; z of the windscreen base (ws), roof front (rf),
  // roof rear (rr) and rear window base (rw). A boot shows when rw is well ahead of the tail.
  // Parts: lamps, spots, pod, grille, bumpers, tails, wing, arches, aero bits, livery pattern.
  function genericCar(A, P, M, car) {
    const W = M.W, zf = M.L / 2, zr = -M.L / 2;
    const sill = M.sill || 0.3, nose = M.nose, belt = M.belt, deck = M.deck != null ? M.deck : belt, roof = M.roof;
    const ws = M.ws, rf = M.rf, rr = M.rr, rw = M.rw;
    const has = (k) => (M.parts || []).includes(k);
    const pat = (k) => (M.pattern || []).includes(k);
    const boot = rw > zr + 0.3;
    const roofCol = pat('twotone') ? (P.roof != null ? P.roof : P.accent) : P.body;
    const wingCol = P.wing != null ? P.wing : M.wingBody ? P.body : BLACK;
    const bev = 0.05;

    // lower body: side profile, narrowed toward the nose and tail in plan view
    // (M.prof replaces the side profile for cars with a distinctive outline)
    let lower = M.prof;
    if (!lower) {
      lower = [[zr + 0.07, sill], [zr, sill + 0.14], [zr - 0.01, deck - 0.12], [zr + 0.07, deck]];
      if (boot) lower.push([rw - 0.04, belt - 0.01]);
      lower.push([ws, belt], [zf - (M.noseRound || 0.18), nose], [zf, nose - 0.1], [zf + 0.01, sill + 0.15], [zf - 0.07, sill]);
    }
    const nt = M.noseTaper != null ? M.noseTaper : 0.13, tt = M.tailTaper != null ? M.tailTaper : 0.06;
    // the front surface at height y (from the side profile), and shapes laid onto it
    const frontZ = (y) => {
      let best = -1e9;
      for (let i = 0; i < lower.length; i++) {
        const [z1, y1] = lower[i], [z2, y2] = lower[(i + 1) % lower.length];
        // (the body's bevel pushes the skin out by bev along the normal)
        if (y1 !== y2 && (y - y1) * (y - y2) <= 0) best = Math.max(best, z1 + ((z2 - z1) * (y - y1)) / (y2 - y1) + Math.min(0.15, (bev * Math.hypot(z2 - z1, y2 - y1)) / Math.abs(y2 - y1)));
      }
      return best > -1e8 ? best : zf;
    };
    // (built as a fan of wedges from the centre, so it bends over kinks in the nose)
    const noseFace = (pts, lift, col) => {
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const geos = [];
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k], q = pts[(k + 1) % pts.length];
        const geo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(cx, cy), new THREE.Vector2(p[0], p[1]), new THREE.Vector2(q[0], q[1])]), { depth: 0.02, bevelEnabled: false });
        const pa = geo.attributes.position;
        for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) - 0.02 + frontZ(pa.getY(i)) + lift);
        geo.computeVertexNormals();
        geos.push(painted(geo, col));
      }
      return merge(geos);
    };
    const nz = zf - (M.noseLen || 0.55), tz = zr + (M.tailLen || 0.4);
    const widthAt = (z) => (z > nz ? 1 - nt * ((z - nz) / (zf - nz)) ** 2 : 1) * (z < tz ? 1 - tt * ((tz - z) / (tz - zr)) ** 2 : 1);
    A.body(painted(K.taper(K.extrude(lower, W - 2 * bev, bev), (y, z) => widthAt(z) * (y > belt - 0.12 ? 1 - 0.05 * G.clamp((y - belt + 0.12) / 0.12, 0, 1) : 1)), P.body));

    // glasshouse: glass with body-coloured pillars, leaning in toward the roof
    const gw = W - (M.glassIn != null ? M.glassIn : 0.2), tum = M.tumble != null ? M.tumble : 0.14;
    const gp = M.glassProf || [[rw, belt - 0.01], [rr, roof], [rf, roof], [ws, belt - 0.01]];
    const g = [painted(K.extrude(gp, gw, 0.03), GLASS)];
    const bz = M.bp != null ? M.bp : rf - (rf - rr) * 0.55;
    const pillar = has('blackpillars') ? BLACK : roofCol;
    for (const sx of [-1, 1]) {
      const x = sx * (gw / 2 + 0.025);
      g.push(K.plate([[ws, belt], [rf, roof], [rf - 0.09, roof], [ws - 0.12, belt]], 0.03, x, pillar)); // A
      if (!has('nob')) g.push(K.beam(bz + 0.04, belt, bz - 0.02, roof, 0.09, 0.03, x, BLACK)); // B
      const cw = M.cw || 0.22;
      g.push(K.plate([[rw, belt], [rw + cw * 1.3, belt], [rr + cw * 0.7, roof], [rr, roof]], 0.03, x, pillar)); // C
    }
    A.body(K.taper(merge(g), (y) => 1 - tum * G.clamp((y - belt) / (roof - belt), 0, 1)));
    if (M.glassProf) {
      // a curved roof skin that follows the top of the glass
      const top = gp.filter(([, y]) => y >= roof - 0.1).sort((a, b) => a[0] - b[0]);
      const skin = top.map(([z, y]) => [z, y + 0.04]).concat(top.slice().reverse().map(([z, y]) => [z, y - 0.01]));
      A.body(painted(K.extrude(skin, gw * (1 - tum) + 0.05, 0.015), roofCol));
    } else A.body(K.box(gw * (1 - tum) + 0.05, 0.05, rf - rr + 0.06, 0, roof + 0.015, (rf + rr) / 2, roofCol));

    // wheel arches
    const Wh = car.wheel, r = Wh.r;
    const flare = M.arches || 'lip';
    for (const z of [Wh.zf, Wh.zr]) {
      for (const sx of [-1, 1]) {
        const xs = sx * (W / 2);
        if (flare === 'box' || flare === 'wide') {
          const out = flare === 'wide' ? 0.07 : 0.05, d = flare === 'wide' ? 0.2 : 0.15;
          const ac = has('cladding') ? BLACK : P.body;
          A.body(K.arch(r + 0.02, r + 0.14, d, xs + sx * out, r, z, ac));
          A.body(K.box(d, 0.14, 2 * r + 0.3, xs + sx * out, r + 0.36, z, P.body));
          A.body(K.arch(r + 0.005, r + 0.02, d - 0.01, xs + sx * (out - 0.005), r, z, DARK));
        } else if (flare === 'lip') {
          A.body(K.arch(r + 0.02, r + 0.075, 0.08, xs + sx * 0.02, r, z, P.body));
          A.body(K.arch(r + 0.005, r + 0.02, 0.07, xs + sx * 0.015, r, z, DARK));
        } else A.body(K.arch(r + 0.005, r + 0.025, 0.06, xs, r, z, DARK));
        A.body(K.box(0.3, 0.26, 0.03, sx * (Wh.x - 0.04), 0.24, z - r - 0.1, BLACK)); // mud flaps
      }
    }
    if (flare === 'wide' || has('skirts')) for (const sx of [-1, 1]) A.body(K.box(0.08, 0.12, (Wh.zf - Wh.zr) - 2 * r - 0.2, sx * (W / 2 + 0.03), sill + 0.04, (Wh.zf + Wh.zr) / 2, flare === 'wide' ? P.body : BLACK));

    // front end
    const ly = nose - 0.13, lx = W / 2 * (1 - nt) - 0.2, fz = frontZ(ly);
    const lamps = M.lamps || 'round2';
    for (const sx of [-1, 1]) {
      if (lamps === 'round2' || lamps === 'round4') {
        const xs = lamps === 'round4' ? [lx - 0.02, lx - 0.25] : [lx - 0.06];
        for (const x of xs) {
          A.body(K.disc(0.1, 0.05, sx * x, ly, fz - 0.01, lamps === 'round4' ? BLACK : CHROME, 14));
          A.lamp(K.disc(lamps === 'round4' ? 0.075 : 0.085, 0.03, sx * x, ly, fz + 0.015, 0xfff7da, 14));
        }
      } else if (lamps === 'rect') {
        A.body(noseFace([[sx * (lx - 0.33), ly - 0.08], [sx * (lx + 0.09), ly - 0.08], [sx * (lx + 0.09), ly + 0.08], [sx * (lx - 0.33), ly + 0.08]], 0.014, BLACK));
        A.lamp(noseFace([[sx * (lx - 0.31), ly - 0.06], [sx * (lx + 0.07), ly - 0.06], [sx * (lx + 0.07), ly + 0.06], [sx * (lx - 0.31), ly + 0.06]], 0.028, 0xfff7da));
      } else if (lamps !== 'none') {
        // shaped lamps laid onto the nose: 206 swept 'big eyes', Focus triangles, Celica
        // ovals, and the slim angular lamps of the modern cars
        const xo = W / 2 * (1 - nt) - 0.04, xi = lamps === 'oval' ? xo - 0.42 : lamps === 'slim' ? xo - 0.5 : 0.24;
        let pts;
        if (lamps === 'bigeye') pts = [[xi, ly - 0.05], [xo - 0.12, ly - 0.08], [xo, ly + 0.02], [xo - 0.02, ly + 0.1], [xi + 0.12, ly + 0.05]];
        else if (lamps === 'triangle') pts = [[xi, ly - 0.07], [xo, ly - 0.09], [xo, ly + 0.11], [xo - 0.1, ly + 0.1]];
        else if (lamps === 'slim') pts = [[xi, ly - 0.01], [xo - 0.08, ly - 0.05], [xo, ly + 0.01], [xo - 0.02, ly + 0.07], [xi + 0.06, ly + 0.04]];
        else { pts = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; pts.push([(xi + xo) / 2 + Math.cos(a) * (xo - xi) / 2, ly + Math.sin(a) * 0.07]); } }
        const pp = pts.map(([x, y]) => [sx * x, y]);
        if (sx < 0) pp.reverse();
        const cx = sx * (xi + xo) / 2;
        A.body(noseFace(pp.map(([x, y]) => [cx + (x - cx) * 1.08, ly + (y - ly) * 1.3]), 0.014, BLACK));
        A.lamp(noseFace(pp, 0.028, 0xfff7da));
      }
      // mirrors and tail lamps
      A.body(K.box(0.08, 0.08, 0.14, sx * (W / 2 + 0.02), belt + 0.08, ws - 0.12, M.mirrorBody ? P.body : BLACK));
      const ty = deck - 0.12, tx = W / 2 * (1 - tt) - 0.2;
      const tails = M.tails || 'rect';
      if (tails === 'round') { A.tail(K.disc(0.07, 0.04, sx * tx, ty, zr - 0.02, 0xffffff, 12)); A.tail(K.disc(0.07, 0.04, sx * (tx - 0.2), ty, zr - 0.02, 0xffffff, 12)); }
      else if (tails === 'vertical') A.tail(K.box(0.12, 0.34, 0.05, sx * (tx + 0.04), deck - 0.2, zr - 0.01, 0xffffff));
      else if (tails === 'bar') A.tail(K.box(0.5, 0.07, 0.05, sx * (tx - 0.12), ty, zr - 0.01, 0xffffff));
      else A.tail(K.box(0.34, 0.15, 0.05, sx * (tx - 0.05), ty, zr - 0.01, 0xffffff));
    }
    const grille = M.grille || 'black';
    if (grille === 'chrome') {
      const gz = frontZ(ly - 0.02);
      A.body(K.box(W * 0.5, 0.2, 0.03, 0, ly - 0.02, gz - 0.005, CHROME));
      A.body(K.box(W * 0.46, 0.15, 0.03, 0, ly - 0.02, gz + 0.003, DARK));
      for (const y of [ly - 0.06, ly + 0.02]) A.body(K.box(W * 0.46, 0.015, 0.03, 0, y, gz + 0.011, CHROME));
    } else if (grille === 'mesh') {
      A.body(K.box(W * 0.56, 0.24, 0.04, 0, sill + 0.24, frontZ(sill + 0.24) - 0.01, DARK));
      A.body(noseFace([[-W * 0.15, ly], [W * 0.15, ly], [W * 0.15, ly + 0.06], [-W * 0.15, ly + 0.06]], 0.014, DARK));
    } else if (grille === 'hex') {
      // the big modern mouth: a wide hexagon of dark mesh with a black rim
      const a = W * 0.27, y0 = sill + 0.1, y1 = ly - 0.02, m = (y0 + y1) / 2;
      const hex = (k) => [[-a * k, y0 - 0.02 * k], [a * k, y0 - 0.02 * k], [(a + 0.1) * k, m], [a * 0.8 * k, y1 + 0.02 * k], [-a * 0.8 * k, y1 + 0.02 * k], [-(a + 0.1) * k, m]];
      A.body(noseFace(hex(1.06), 0.014, BLACK));
      A.body(noseFace(hex(1), 0.026, DARK));
      for (let k = 1; k < 4; k++) { const y = y0 + (y1 - y0) * k / 4; A.body(K.box(2 * a, 0.012, 0.02, 0, y, frontZ(y) + 0.03, 0x26292e)); }
    } else if (grille === 'black') A.body(noseFace([[-W * 0.21, ly - 0.055], [W * 0.21, ly - 0.055], [W * 0.21, ly + 0.055], [-W * 0.21, ly + 0.055]], 0.014, DARK));
    else if (grille === 'slot') A.body(noseFace([[-W * 0.15, ly - 0.005], [W * 0.15, ly - 0.005], [W * 0.15, ly + 0.045], [-W * 0.15, ly + 0.045]], 0.014, DARK));
    const bump = M.bumpers || 'black';
    if (bump === 'chrome') {
      A.body(K.box(W * 0.9, 0.06, 0.07, 0, sill + 0.06, zf + 0.04, CHROME));
      A.body(K.box(W * 0.9, 0.06, 0.07, 0, sill + 0.06, zr - 0.04, CHROME));
    } else if (bump === 'black') {
      A.body(K.box(W * 0.96, 0.16, 0.1, 0, sill + 0.08, zf + 0.02, BLACK));
      A.body(K.box(W * 0.96, 0.16, 0.1, 0, sill + 0.08, zr - 0.02, BLACK));
    } else A.body(K.box(W * 0.6, 0.1, 0.04, 0, sill + 0.08, zf + 0.012, DARK)); // body-colour bumper: lower intake
    A.body(K.disc(0.045, 0.14, -W * 0.28, sill + 0.06, zr - 0.04, 0x55585d, 8)); // exhaust
    if (has('splitter')) A.body(K.box(W * 0.94, 0.03, 0.2, 0, sill - 0.02, zf - 0.02, BLACK));
    if (has('canards')) for (const sx of [-1, 1]) A.body(K.slab(0.22, 0.02, 0.18, 0.2, sx * (W / 2 - 0.08), sill + 0.22, zf - 0.08, BLACK));
    if (has('diffuser')) A.body(K.box(W * 0.8, 0.12, 0.12, 0, sill + 0.02, zr + 0.02, BLACK));
    // rally spot lamps: on the bumper or in a pod on the bonnet
    const spots = M.spots || 0;
    for (let k = 0; k < spots; k++) {
      const x = (k - (spots - 1) / 2) * (spots > 2 ? 0.34 : 0.62);
      A.body(K.disc(0.1, 0.1, x, sill + 0.28, zf + 0.07, BLACK, 14));
      A.lamp(K.disc(0.085, 0.03, x, sill + 0.28, zf + 0.125, 0xfff1b0, 14));
    }
    if (has('pod')) {
      const zp = zf - 0.32, yp = nose + (belt - nose) * 0.18 + 0.1;
      A.body(K.box(W * 0.74, 0.2, 0.16, 0, yp, zp, M.podBody ? P.body : BLACK));
      for (let k = 0; k < 4; k++) A.lamp(K.disc(0.075, 0.03, (k - 1.5) * 0.3, yp, zp + 0.09, 0xfff1b0, 12));
    }
    const hoodAng = Math.atan2(belt - nose, ws - (zf - 0.18)); // bonnet slope
    const onHood = (t) => [zf - 0.18 + (ws - zf + 0.18) * t, nose + (belt - nose) * t];
    if (has('hoodvents')) for (const sx of [-1, 1]) { const [z, y] = onHood(0.45); A.body(K.slab(0.32, 0.015, 0.3, -hoodAng, sx * 0.3, y + 0.012, z, DARK)); }
    if (has('scoop')) { const [z, y] = onHood(0.55); A.body(K.box(0.44, 0.08, 0.36, 0, y + 0.04, z, P.body)); A.body(K.box(0.36, 0.05, 0.02, 0, y + 0.05, z + 0.18, DARK)); }
    if (has('roofvent')) { A.body(K.box(0.34, 0.07, 0.24, 0, roof + 0.07, rf - 0.18, roofCol)); A.body(K.box(0.28, 0.04, 0.02, 0, roof + 0.07, rf - 0.06, DARK)); }
    if (has('sideintake')) for (const sx of [-1, 1]) A.body(K.box(0.04, 0.24, 0.32, sx * (W / 2 + 0.005), belt - 0.22, rr - 0.25, DARK));

    // ---- details on every car: shut lines, handles, seals, wipers, hooks, plate, antenna
    const det = shade(P.body, 0.55), trim = M.bumpers === 'chrome' ? CHROME : BLACK;
    const doorZ = [ws - 0.06, bz - 0.03];
    if (M.doors === 4) doorZ.push(rr + 0.08);
    for (const sx of [-1, 1]) {
      const xs = sx * (W / 2 + 0.004);
      for (const z of doorZ) A.body(K.box(0.012, belt - sill - 0.2, 0.014, xs, (sill + belt) / 2, z, det));
      A.body(K.box(0.02, 0.035, 0.13, xs, belt - 0.09, bz - 0.14, trim)); // handles
      if (M.doors === 4) A.body(K.box(0.02, 0.035, 0.13, xs, belt - 0.09, rr - 0.04, trim));
      A.body(K.box(0.07, 0.03, ws - rw - 0.1, sx * (gw / 2 + 0.01), belt + 0.005, (ws + rw) / 2 - 0.02, BLACK)); // window seal
      A.body(K.box(0.42, 0.018, 0.03, sx * 0.24 - 0.06, belt + 0.02, ws + 0.04, BLACK)); // wipers
    }
    A.body(K.box(0.05, 0.08, 0.12, W * 0.3, sill + 0.05, zf + 0.03, 0xd81b1b)); // tow hooks
    A.body(K.box(0.05, 0.08, 0.12, -W * 0.3, sill + 0.05, zr - 0.03, 0xf2c51c));
    A.body(K.box(W * 0.62, 0.035, 0.55, 0, sill - 0.04, zf - 0.22, 0x3a3d42)); // sump guard
    A.body(K.box(0.5, 0.13, 0.02, 0, sill + 0.3, zr - 0.012, 0xf3f4f6)); // rear plate
    A.body(K.box(0.014, 0.12, 0.1, W / 2 + 0.005, belt - 0.14, tz + 0.35, det)); // fuel filler
    A.body(K.box(0.012, 0.32, 0.012, -W * 0.18, roof + 0.18, rr + 0.25, BLACK)); // antenna
    if (rw - zr < 0.35) A.body(K.slab(0.4, 0.02, 0.03, 0, 0.1, (belt + roof) / 2 - 0.05, (rw + rr) / 2 - 0.04, BLACK)); // rear wiper on a hatch

    // ---- signature parts
    if (has('louvres')) {
      // slats over the engine: on the rear deck if there is one, else across the rear window
      const deckRun = rw - zr > 0.55;
      const [z0, y0, z1, y1] = deckRun ? [zr + 0.12, deck + 0.01, rw - 0.08, belt + 0.01] : [rw + 0.06, belt + 0.04, rr - 0.04, roof - 0.02];
      const ang = Math.atan2(y1 - y0, z1 - z0), len = Math.hypot(z1 - z0, y1 - y0), wl = deckRun ? W * 0.72 : gw * 0.8;
      for (let k = 0; k < 7; k++) {
        const t = (k + 0.5) / 7;
        A.body(K.slab(wl, 0.025, len / 9, -ang + 0.5, 0, y0 + (y1 - y0) * t + 0.03, z0 + (z1 - z0) * t, shade(P.body, 0.7)));
      }
    }
    if (has('roofspoiler')) A.body(K.slab(gw * (1 - tum) + 0.1, 0.04, 0.22, 0.25, 0, roof + 0.05, rr - 0.02, P.body));
    if (has('sharkfin')) for (const sx of [-1, 1]) A.body(K.plate([[bz + 0.1, belt], [bz - 0.05, roof + 0.03], [bz - 0.3, roof + 0.03], [bz - 0.02, belt]], 0.025, sx * (gw / 2 + 0.03), CHROME));
    if (has('drl')) for (const sx of [-1, 1]) A.lamp(K.box(0.05, 0.22, 0.03, sx * (W / 2 - 0.2), sill + 0.2, zf + 0.012, 0xfafcff));
    if (has('fogs')) for (const sx of [-1, 1]) { A.body(K.disc(0.07, 0.04, sx * (W / 2 - 0.32), sill + 0.15, zf + 0.008, BLACK, 12)); A.lamp(K.disc(0.055, 0.03, sx * (W / 2 - 0.32), sill + 0.15, zf + 0.02, 0xfff7da, 12)); }

    // wings
    const wing = M.wing || 'none';
    if (wing === 'lip') A.body(K.slab(W * 0.8, 0.04, 0.16, 0.1, 0, deck + 0.03, zr + 0.14, wingCol));
    else if (wing === 'duck') A.body(K.slab(W * 0.84, 0.04, 0.3, -0.35, 0, deck + 0.07, zr + 0.12, P.body));
    else if (wing === 'roof') A.body(K.slab(gw * (1 - tum) + 0.06, 0.05, 0.36, -0.12, 0, roof - 0.01, rr - 0.14, wingCol));
    else if (wing === 'tail' || wing === 'whale' || wing === 'quattro') {
      const big = wing !== 'tail', h = wing === 'whale' ? 0.34 : wing === 'quattro' ? 0.22 : 0.2, zw = zr + (boot ? 0.28 : 0.22);
      A.body(K.slab(W * (big ? 0.96 : 0.86), 0.05, big ? 0.38 : 0.28, 0.08, 0, deck + h, zw, wingCol));
      for (const sx of [-1, 1]) {
        if (big) A.body(K.box(0.03, h + 0.04, 0.4, sx * W * 0.48, deck + h / 2 + 0.02, zw, wingCol));
        else A.body(K.box(0.05, h, 0.12, sx * W * 0.3, deck + h / 2, zw, BLACK));
      }
      if (wing === 'whale') A.body(K.slab(W * 0.9, 0.04, 0.22, -0.2, 0, deck + 0.06, zr + 0.18, wingCol));
    } else if (wing === 'wrc' || wing === 'big') {
      const big = wing === 'big', zw = rr - (big ? 0.42 : 0.3), yw = roof + (big ? 0.02 : -0.04);
      A.body(K.slab(W * (big ? 0.98 : 0.86), 0.05, big ? 0.46 : 0.36, 0.1, 0, yw, zw, wingCol));
      for (const sx of [-1, 1]) A.body(K.box(0.03, big ? 0.34 : 0.24, big ? 0.5 : 0.38, sx * W * (big ? 0.49 : 0.43), yw - (big ? 0.12 : 0.08), zw, wingCol));
      if (big) A.body(K.box(0.2, 0.22, 0.06, 0, yw - 0.12, zw + 0.12, BLACK)); // swan-neck mount
    }

    // livery
    const zm0 = tz + 0.05, zm1 = nz - 0.05, zmc = (zm0 + zm1) / 2, zml = zm1 - zm0;
    const sideX = (sx) => sx * (W / 2 + 0.004);
    for (const sx of [-1, 1]) {
      if (pat('side')) {
        A.body(K.box(0.012, 0.14, zml, sideX(sx), (sill + belt) / 2 + 0.06, zmc, P.accent));
        A.body(K.box(0.012, 0.04, zml, sideX(sx), (sill + belt) / 2 - 0.05, zmc, P.accent2));
      }
      if (pat('lower')) A.body(K.box(0.012, 0.16, zml, sideX(sx), sill + 0.1, zmc, P.accent2));
      if (pat('sweep')) {
        A.body(K.beam(ws + 0.1, sill + 0.08, rr - 0.1, belt - 0.06, 0.2, 0.012, sideX(sx), P.accent));
        A.body(K.beam(ws + 0.3, sill + 0.06, rr + 0.1, belt - 0.2, 0.07, 0.012, sideX(sx) + sx * 0.001, P.accent2));
      }
      if (pat('band')) A.body(K.box(0.012, belt - sill - 0.12, 0.5, sideX(sx), (sill + belt) / 2, bz - 0.1, P.accent));
    }
    if (pat('stripes')) {
      for (const sx of [-1, 1]) {
        const [z, y] = onHood(0.5);
        A.body(K.slab(0.13, 0.012, Math.hypot(ws - zf + 0.18, belt - nose) * 0.9, -hoodAng, sx * 0.1, y + 0.012, z, sx > 0 ? P.accent : P.accent2));
        A.body(K.box(0.13, 0.012, rf - rr, sx * 0.1, roof + 0.045, (rf + rr) / 2, sx > 0 ? P.accent : P.accent2));
      }
    }
    if (pat('bonnet')) { const [z, y] = onHood(0.5); A.body(K.slab(W * 0.7, 0.012, Math.hypot(ws - zf + 0.18, belt - nose) * 0.92, -hoodAng, 0, y + 0.01, z, P.accent2)); }
    A.number(W / 2 + 0.012, (sill + belt) / 2 + 0.02, M.numZ != null ? M.numZ : (ws + bz) / 2 - 0.05, M.numS || 0.4);
  }

  // wheels: tyre, rim and spokes, by style
  function wheelGeometry(spec, P, ghost) {
    const { r } = spec;
    const tw = spec.w || 0.26;
    const rimR = r * 0.62, rimCol = ghost ? 0xffffff : (P.rim || spec.rim || 0xe9e9e9);
    const parts = [
      painted(new THREE.CylinderGeometry(r, r, tw, 16).rotateZ(Math.PI / 2), 0x1a1a1c),
      painted(new THREE.CylinderGeometry(rimR, rimR, tw + 0.01, 12).rotateZ(Math.PI / 2), rimCol),
    ];
    const n = spec.spokes || 2;
    for (let k = 0; k < n; k++) {
      parts.push(painted(new THREE.BoxGeometry(tw + 0.02, rimR * 0.18, rimR * 1.9).rotateX((k * Math.PI) / n), ghost ? 0xffffff : (P.spoke || spec.spokeCol || 0x9a9a9a)));
    }
    parts.push(painted(new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.28, tw + 0.03, 8).rotateZ(Math.PI / 2), spec.hubCol || 0x5a5d62));
    return merge(parts);
  }

  // car: an entry of G.CARS; paint: one of its paints; ghost: transparent replay car
  G.buildCar = function (car, paint, ghost) {
    const P = paint || car.paints[0];
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const mats = [];
    const mat = (o) => { const m = ghost ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }) : new THREE.MeshLambertMaterial(o); mats.push(m); return m; };

    const bodyGeos = [], lampGeos = [], tailGeos = [], numbers = [];
    const A = {
      body: (g) => bodyGeos.push(g),
      lamp: (g) => lampGeos.push(g),
      tail: (g) => tailGeos.push(g),
      number: (x, y, z, s) => numbers.push([x, y, z, s]),
    };
    if (BUILDERS[car.id]) BUILDERS[car.id](A, P, car);
    else genericCar(A, P, car.model, car);
    body.add(new THREE.Mesh(merge(bodyGeos), mat({ vertexColors: true })));
    const lampMat = ghost ? mat({}) : new THREE.MeshBasicMaterial({ vertexColors: true });
    if (!ghost) mats.push(lampMat);
    body.add(new THREE.Mesh(merge(lampGeos), lampMat));
    const tailMat = ghost ? mat({}) : new THREE.MeshBasicMaterial({ color: 0x7a1010 });
    if (!ghost) mats.push(tailMat);
    body.add(new THREE.Mesh(merge(tailGeos), tailMat));

    // door numbers
    if (!ghost) {
      const nt = numberTexture(car.num, P);
      const nm = new THREE.MeshLambertMaterial({ map: nt, emissiveMap: nt, emissive: 0x5a5a5a, alphaTest: 0.5 });
      mats.push(nm);
      for (const [x, y, z, s] of numbers) {
        for (const sx of [-1, 1]) {
          const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), nm);
          p.position.set(sx * x, y, z); p.rotation.y = (sx * Math.PI) / 2;
          body.add(p);
        }
      }
    }

    // wheels
    const W = car.wheel;
    const wheelMat = mat({ vertexColors: true });
    const wheelGeo = wheelGeometry(W, P, ghost);
    const wheels = [], pivots = [];
    for (const [x, z] of [[W.x, W.zf], [-W.x, W.zf], [W.x, W.zr], [-W.x, W.zr]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, W.r, z);
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      pivot.add(w);
      root.add(pivot);
      wheels.push(w); pivots.push(pivot);
    }

    // soft shadow
    let shadow = null;
    if (!ghost) {
      const st = tex(canvas(64, 64, (g) => {
        const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
        gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      }));
      shadow = new THREE.Mesh(new THREE.PlaneGeometry(car.shadow[0], car.shadow[1]).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
      shadow.renderOrder = 1;
    }

    return {
      root, body, wheels, pivots, shadow, tailMat, car, paint: P,
      dispose() {
        root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        if (shadow) { shadow.geometry.dispose(); shadow.material.map.dispose(); shadow.material.dispose(); }
      },
    };
  };

  // ---- dust / snow spray / smoke ------------------------------------------
  G.Particles = class {
    constructor(scene, max) {
      this.max = max;
      this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
      this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
      this.size = new Float32Array(max); this.alpha = new Float32Array(max); this.grow = new Float32Array(max);
      this.col = new Float32Array(max * 3);
      this.next = 0;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('pcol', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo = geo;
      this.mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { scale: { value: 400 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 50 }, fogFar: { value: 300 } },
        vertexShader: `attribute float psize; attribute float palpha; attribute vec3 pcol; varying float vA; varying vec3 vC; varying float vF;
          uniform float scale; uniform float fogNear; uniform float fogFar;
          void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = psize * scale / max(0.5, -mv.z); vA = palpha; vC = pcol; vF = smoothstep(fogNear, fogFar, -mv.z); }`,
        fragmentShader: `uniform vec3 fogColor; varying float vA; varying vec3 vC; varying float vF;
          void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
            float a = (1.0 - smoothstep(0.05, 0.5, r)) * vA; gl_FragColor = vec4(mix(vC, fogColor, vF), a); }`,
      });
      this.points = new THREE.Points(geo, this.mat);
      this.points.frustumCulled = false;
      scene.add(this.points);
    }
    emit(x, y, z, vx, vy, vz, size, grow, life, alpha, c) {
      const i = this.next; this.next = (this.next + 1) % this.max;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
      this.life[i] = life; this.maxLife[i] = life; this.size[i] = size; this.grow[i] = grow; this.alpha[i] = alpha;
      this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
      this.base = this.base || new Float32Array(this.max);
      this.base[i] = alpha;
    }
    update(dt) {
      for (let i = 0; i < this.max; i++) {
        if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
        this.life[i] -= dt;
        const k = Math.exp(-2.2 * dt);
        this.vel[i * 3] *= k; this.vel[i * 3 + 2] *= k;
        this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k + 0.4 * dt;
        this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
        this.size[i] += this.grow[i] * dt;
        const t = this.life[i] / this.maxLife[i];
        this.alpha[i] = this.base[i] * Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 8 + 0.2);
      }
      const a = this.geo.attributes;
      a.position.needsUpdate = true; a.psize.needsUpdate = true; a.palpha.needsUpdate = true; a.pcol.needsUpdate = true;
    }
    clear() { this.life.fill(0); this.alpha.fill(0); }
    dispose() { this.geo.dispose(); this.mat.dispose(); }
  };

  // ---- tyre tracks / skid marks -----------------------------------------------
  G.Skids = class {
    constructor(scene, max) {
      this.max = max; this.next = 0;
      this.pos = new Float32Array(max * 4 * 3);
      this.col = new Float32Array(max * 4 * 4);
      const idx = new Uint32Array(max * 6);
      for (let i = 0; i < max; i++) { const v = i * 4; idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      this.geo = geo;
      this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      this.mesh = new THREE.Mesh(geo, this.mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 1;
      scene.add(this.mesh);
      this.last = [null, null];
    }
    add(w, x, y, z, rx, rz, alpha, c) {
      const L = this.last[w];
      if (!L) { this.last[w] = [x, y, z, rx, rz, alpha]; return; }
      const dx = x - L[0], dz = z - L[2];
      if (dx * dx + dz * dz < 0.36) return;
      if (dx * dx + dz * dz > 25) { this.last[w] = [x, y, z, rx, rz, alpha]; return; }
      const i = this.next; this.next = (this.next + 1) % this.max;
      const hw = 0.13;
      const p = this.pos, o = i * 12;
      p[o] = L[0] - L[3] * hw; p[o + 1] = L[1]; p[o + 2] = L[2] - L[4] * hw;
      p[o + 3] = L[0] + L[3] * hw; p[o + 4] = L[1]; p[o + 5] = L[2] + L[4] * hw;
      p[o + 6] = x - rx * hw; p[o + 7] = y; p[o + 8] = z - rz * hw;
      p[o + 9] = x + rx * hw; p[o + 10] = y; p[o + 11] = z + rz * hw;
      const co = i * 16;
      for (let k = 0; k < 4; k++) {
        this.col[co + k * 4] = c[0]; this.col[co + k * 4 + 1] = c[1]; this.col[co + k * 4 + 2] = c[2];
        this.col[co + k * 4 + 3] = k < 2 ? L[5] : alpha;
      }
      this.last[w] = [x, y, z, rx, rz, alpha];
      this.dirty = true;
    }
    lift(w) { this.last[w] = null; }
    update() {
      if (!this.dirty) return;
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this.dirty = false;
    }
    clear() { this.col.fill(0); this.last = [null, null]; this.dirty = true; this.update(); }
    dispose() { this.geo.dispose(); this.mat.dispose(); }
  };
})(PR);
