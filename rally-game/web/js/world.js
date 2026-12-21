// Pacenote Rally — 3D world: terrain, road, props, sky, car model, effects.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const THREE = window.THREE;
  const HW = G.HW;

  const THEMES = {
    forest: {
      skyTop: 0x5d93cc, skyHor: 0xd9e5e6, fog: 0xc8d8d8, fogNear: 55, fogFar: 330,
      sun: 0xfff0d2, sunI: 2.4, sunDir: [-0.45, 0.75, 0.35], hemiSky: 0xd8e8ff, hemiGround: 0x5a6a40, hemiI: 1.6,
      ground: [0x4a7a30, 0x62893a], verge: 0x8c7552, rock: 0x7d776c,
      road: [0xa58c69, 0x86704f, 0xc4b195], mount: 0x6d8b8c, mount2: 0x87a3a3,
      foliage: [0x2c5a30, 0x36663a], trunk: 0x5b4332, leaf: [0x4c8a38, 0x5e9a3f],
    },
    snow: {
      skyTop: 0x7aa7d8, skyHor: 0xeef2f6, fog: 0xe2e9f0, fogNear: 45, fogFar: 300,
      sun: 0xfff6ea, sunI: 2.1, sunDir: [0.5, 0.55, 0.4], hemiSky: 0xe6f0ff, hemiGround: 0x9aa6b4, hemiI: 1.8,
      ground: [0xf4f7fb, 0xe2e9f2], verge: 0xffffff, rock: 0x6c727c,
      road: [0xd9e1ea, 0xa6b4c4, 0xf4f8fc], mount: 0xa3b5c9, mount2: 0xc8d5e3,
      foliage: [0x2c4a3c, 0x36574a], trunk: 0x4d3b30, leaf: [0x2c4a3c, 0x36574a],
    },
    desert: {
      skyTop: 0x4b84c0, skyHor: 0xf3d4ac, fog: 0xebcaa0, fogNear: 80, fogFar: 380,
      sun: 0xffe2b8, sunI: 2.6, sunDir: [0.6, 0.6, -0.3], hemiSky: 0xffe9cf, hemiGround: 0x9a5a3a, hemiI: 1.5,
      ground: [0xc8764c, 0xb9653f], verge: 0xd99d6c, rock: 0x9a4c33,
      road: [0xdaa77a, 0xbd8a5e, 0xebc69c], mount: 0xb8613f, mount2: 0xd08a5e,
      foliage: [0x5a7d3c, 0x4f7034], trunk: 0x5a7d3c, leaf: [0x5a7d3c, 0x4f7034],
    },
    tarmac: {
      skyTop: 0x4c89cb, skyHor: 0xdde9ee, fog: 0xd2e1e6, fogNear: 65, fogFar: 340,
      sun: 0xfff2d8, sunI: 2.5, sunDir: [-0.3, 0.8, -0.45], hemiSky: 0xdbeaff, hemiGround: 0x55703a, hemiI: 1.6,
      ground: [0x5b8d3a, 0x6f9c45], verge: 0x7aa04c, rock: 0x8a8a84,
      road: [0x46484d, 0x3a3c40, 0x5a5c61], mount: 0x7690a6, mount2: 0x9fb3c4,
      foliage: [0x2f5a34, 0x3a6a3c], trunk: 0x5b4332, leaf: [0x3f7d34, 0x528f3d],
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

  function roadTexture(theme, rnd) {
    const th = THEMES[theme];
    return tex(canvas(128, 512, (g, w, h) => {
      g.fillStyle = hex(th.road[0]); g.fillRect(0, 0, w, h);
      const speck = (n, cols, size) => {
        for (let i = 0; i < n; i++) {
          g.fillStyle = cols[Math.floor(rnd() * cols.length)];
          g.globalAlpha = 0.25 + rnd() * 0.5;
          const s = size * (0.5 + rnd());
          g.fillRect(rnd() * w, rnd() * h, s, s);
        }
        g.globalAlpha = 1;
      };
      if (theme === 'tarmac') {
        speck(5000, ['#2c2e31', '#55575c', '#3d3f43'], 1.6);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        for (const u of [0.3, 0.7]) g.fillRect(u * w - 9, 0, 18, h);
        g.fillStyle = '#ececec';
        g.fillRect(0.045 * w, 0, 3, h); g.fillRect(0.955 * w - 3, 0, 3, h);
        g.fillRect(0.5 * w - 1.5, 0, 3, h * 0.45);
      } else {
        const light = hex(th.road[2]), dark = hex(th.road[1]);
        speck(3500, [light, dark, hex(th.road[0])], 2.4);
        // wheel ruts
        for (const u of [0.27, 0.73]) {
          const gr = g.createLinearGradient(u * w - 16, 0, u * w + 16, 0);
          gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, hex(th.road[1])); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = theme === 'snow' ? 0.75 : 0.6; g.fillStyle = gr; g.fillRect(u * w - 16, 0, 32, h);
        }
        g.globalAlpha = 1;
        // loose stuff piled at the edges and the crown
        speck(900, [light], 3);
        for (const u of [0.02, 0.98, 0.5]) {
          for (let i = 0; i < 260; i++) {
            g.fillStyle = rnd() < 0.5 ? light : dark; g.globalAlpha = 0.5;
            g.fillRect(u * w + (rnd() - 0.5) * 16, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3);
          }
        }
        g.globalAlpha = 1;
        if (theme === 'snow') {
          g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1;
          for (let i = 0; i < 40; i++) { const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 6, h); g.stroke(); }
        }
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
      const layer = (col, base, amp, rough, alpha, flat) => {
        g.fillStyle = col; g.globalAlpha = alpha;
        g.beginPath(); g.moveTo(0, h);
        const pts = 160, ph = [rnd() * 6, rnd() * 6, rnd() * 6];
        let first = 0;
        for (let i = 0; i <= pts; i++) {
          const u = i / pts, a = u * Math.PI * 2;
          let y = Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 7 + ph[1]) * 0.3 + Math.sin(a * 17 + ph[2]) * 0.15 * rough;
          if (flat) y = Math.round(y * 2.2) / 2.2; // mesa steps
          if (i === 0) first = y;
          if (i === pts) y = first;
          g.lineTo(u * w, h * base - y * h * amp);
        }
        g.lineTo(w, h); g.closePath(); g.fill();
        g.globalAlpha = 1;
      };
      const flat = theme === 'desert';
      layer(hex(th.mount2), 0.66, 0.14, 1, 0.75, flat);
      layer(hex(th.mount), 0.78, 0.12, 1.4, 0.9, flat);
      if (theme === 'tarmac' || theme === 'snow') {
        // snow caps
        g.globalCompositeOperation = 'source-atop';
        const gr = g.createLinearGradient(0, h * 0.35, 0, h * 0.62);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h * 0.62);
        g.globalCompositeOperation = 'source-over';
      }
      // haze toward the bottom
      const gr = g.createLinearGradient(0, h * 0.45, 0, h);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, hex(th.fog));
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }));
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

  function propGeometries(theme, rnd) {
    const th = THEMES[theme];
    const geos = {};
    // pine: trunk + three tiers
    {
      const parts = [painted(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 6).translate(0, 1.1, 0), th.trunk)];
      const tiers = [[2.3, 1.7, 3.2], [1.75, 3.2, 2.8], [1.15, 4.6, 2.4]];
      tiers.forEach(([r, y, hgt], i) => {
        const col = theme === 'snow' && i > 0 ? (i === 2 ? 0xf2f6fa : 0x7f9590) : th.foliage[i % 2];
        parts.push(painted(new THREE.ConeGeometry(r, hgt, 7).translate(0, y + hgt / 2, 0), col, 0.12, rnd));
      });
      geos[0] = merge(parts);
    }
    // broadleaf
    {
      const parts = [painted(new THREE.CylinderGeometry(0.18, 0.26, 2.6, 6).translate(0, 1.3, 0), th.trunk)];
      parts.push(painted(new THREE.IcosahedronGeometry(2.3, 0).scale(1, 0.9, 1).translate(0, 3.9, 0), th.leaf[0], 0.18, rnd));
      parts.push(painted(new THREE.IcosahedronGeometry(1.6, 0).translate(0.9, 4.9, 0.3), th.leaf[1], 0.18, rnd));
      geos[1] = merge(parts);
    }
    geos[2] = merge([painted(new THREE.DodecahedronGeometry(1, 0).scale(1.2, 0.75, 1).translate(0, 0.35, 0), th.rock, 0.25, rnd)]);
    // cactus
    {
      const c = th.foliage[0];
      geos[3] = merge([
        painted(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 7).translate(0, 2.1, 0), c, 0.08, rnd),
        painted(new THREE.CylinderGeometry(0.22, 0.24, 1.4, 6).rotateZ(Math.PI / 2).translate(0.75, 2.0, 0), c, 0.08, rnd),
        painted(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 6).translate(1.35, 2.7, 0), c, 0.08, rnd),
        painted(new THREE.CylinderGeometry(0.2, 0.22, 1.1, 6).rotateZ(Math.PI / 2).translate(-0.6, 2.7, 0), c, 0.08, rnd),
        painted(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 6).translate(-1.1, 3.25, 0), c, 0.08, rnd),
      ]);
    }
    // snow marker pole
    geos[4] = merge([
      painted(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5).translate(0, 0.7, 0), 0x222222),
      painted(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 5).translate(0, 1.7, 0), 0xff6a1a),
    ]);
    // hay bale
    geos[7] = merge([painted(new THREE.CylinderGeometry(0.7, 0.7, 1.3, 10).rotateZ(Math.PI / 2).translate(0, 0.7, 0), 0xd9b45a, 0.1, rnd)]);
    // spectator body / head (body tinted per instance)
    geos[6] = merge([
      painted(new THREE.CylinderGeometry(0.2, 0.17, 0.85, 6).translate(0, 0.43, 0), 0x2f3540),
      painted(new THREE.CylinderGeometry(0.25, 0.22, 0.7, 6).translate(0, 1.2, 0), 0xffffff),
      painted(new THREE.IcosahedronGeometry(0.15, 0).translate(0, 1.72, 0), 0xe0b090),
    ]);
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
    const cG0 = C(th.ground[0]), cG1 = C(th.ground[1]), cV = C(th.verge), cR = C(th.rock);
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
          if (theme === 'desert') tmpC.lerp(cR, G.clamp(Math.sin(y * 0.9) * 0.5 + 0.1, 0, 0.45));
          const steep = G.clamp((0.93 - ny / l) * 5, 0, 1);
          tmpC.lerp(cR, steep * (theme === 'snow' ? 0.7 : 0.8));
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
    const EDGE_E = theme === 'snow' ? [0, 0.45, 0.9, 1.3, 1.8, 2.6, 3.3, 4] : [0, 0.35, 0.8, 1.6, 2.6, 4];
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
          if (theme === 'snow') tmpC.copy(cRoadEdge).lerp(bankC, G.clamp(e / 0.8, 0, 1)).lerp(C(th.ground[1]), G.clamp((e - 2.6) / 1.4, 0, 1));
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

    // ---- props, bucketed so far-away groups get culled ----
    const geos = propGeometries(theme, rnd);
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

  // ---- the car ----------------------------------------------------------------
  G.LIVERIES = [
    { id: 'white', name: 'Arctic', body: 0xf3f4f6, accent: 0x1d5fd1, accent2: 0xe8262b },
    { id: 'yellow', name: 'Hornet', body: 0xffcf1f, accent: 0x15171a, accent2: 0x15171a },
    { id: 'red', name: 'Ember', body: 0xd91f26, accent: 0xffffff, accent2: 0x15171a },
    { id: 'green', name: 'Moss', body: 0x1d6b45, accent: 0xf2f2f2, accent2: 0xffcf1f },
  ];

  function numberTexture(n, livery) {
    return tex(canvas(128, 128, (g, w, h) => {
      g.fillStyle = hex(livery.body); g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
      g.lineWidth = 6; g.strokeStyle = hex(livery.accent); g.stroke();
      g.fillStyle = '#111'; g.font = 'italic 800 70px "Barlow Condensed", "Arial Narrow", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 68);
    }));
  }

  G.buildCar = function (liveryIdx, ghost) {
    const L = G.LIVERIES[liveryIdx % G.LIVERIES.length];
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const mats = [];
    const mat = (o) => { const m = ghost ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }) : new THREE.MeshLambertMaterial(o); mats.push(m); return m; };

    const extrude = (pts, depth, bevel) => {
      const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
      g.rotateY(-Math.PI / 2);
      g.translate(depth / 2, 0, 0);
      return g;
    };
    const paint = (g, col) => painted(g, col);
    const lower = extrude([[-2.0, 0.3], [-2.06, 0.62], [-1.98, 0.98], [1.0, 1.0], [1.9, 0.84], [2.04, 0.58], [1.98, 0.3]], 1.7, 0.07);
    const roof = new THREE.BoxGeometry(1.52, 0.07, 1.64).translate(0, 1.47, -0.66);
    const spoiler = new THREE.BoxGeometry(1.62, 0.06, 0.36).translate(0, 1.48, -1.86);
    const arches = [];
    for (const [x, z] of [[0.86, 1.28], [-0.86, 1.28], [0.86, -1.27], [-0.86, -1.27]]) {
      arches.push(new THREE.BoxGeometry(0.16, 0.2, 0.95).translate(x, 0.74, z));
    }
    const paintGeo = merge([paint(lower, L.body), paint(roof, L.body), paint(spoiler, L.accent2), ...arches.map((g) => paint(g, L.body))]);
    body.add(new THREE.Mesh(paintGeo, mat({ vertexColors: true })));

    // glasshouse
    const glass = extrude([[-1.92, 0.97], [-1.5, 1.4], [0.22, 1.42], [1.04, 0.97]], 1.5, 0.05);
    body.add(new THREE.Mesh(paint(glass, 0x1b2733), mat({ vertexColors: true })));

    // livery stripes, bumpers, flaps, lamps
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push(paint(new THREE.BoxGeometry(0.02, 0.16, 3.7).translate(sx * 0.93, 0.7, 0), L.accent));
      parts.push(paint(new THREE.BoxGeometry(0.02, 0.06, 3.7).translate(sx * 0.93, 0.56, 0), L.accent2));
      parts.push(paint(new THREE.BoxGeometry(0.06, 0.06, 0.16).translate(sx * 0.95, 1.08, 0.78), 0x15171a)); // mirrors
      parts.push(paint(new THREE.BoxGeometry(0.34, 0.32, 0.03).translate(sx * 0.68, 0.3, -1.66), 0x15171a)); // mud flaps
      parts.push(paint(new THREE.BoxGeometry(0.34, 0.32, 0.03).translate(sx * 0.68, 0.3, 0.9), 0x15171a));
    }
    parts.push(paint(new THREE.BoxGeometry(1.84, 0.16, 0.18).translate(0, 0.38, 2.04), 0x22252a)); // front bumper
    parts.push(paint(new THREE.BoxGeometry(1.84, 0.16, 0.16).translate(0, 0.38, -2.04), 0x22252a));
    parts.push(paint(new THREE.BoxGeometry(1.2, 0.05, 1.1).translate(0, 1.02, 1.42), L.accent)); // bonnet stripe
    parts.push(paint(new THREE.BoxGeometry(0.4, 0.05, 1.6).translate(0, 1.47, -0.66), L.accent));
    parts.push(paint(new THREE.BoxGeometry(1.0, 0.18, 0.04).translate(0, 0.66, 2.1), 0x101215)); // grille
    for (const sx of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.06, 0.18, 0.06).translate(sx * 0.6, 1.36, -1.86), 0x15171a));
    body.add(new THREE.Mesh(merge(parts), mat({ vertexColors: true })));

    const lamps = [];
    for (const sx of [-1, 1]) {
      lamps.push(paint(new THREE.BoxGeometry(0.36, 0.13, 0.08).translate(sx * 0.6, 0.76, 2.05), 0xfff7da));
      // auxiliary spot lamps on the bumper
      lamps.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10).rotateX(Math.PI / 2).translate(sx * 0.62, 0.56, 2.15), 0xfff1b0));
      lamps.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10).rotateX(Math.PI / 2).translate(sx * 0.22, 0.56, 2.15), 0xfff1b0));
    }
    const lampMat = ghost ? mat({}) : new THREE.MeshBasicMaterial({ vertexColors: true });
    if (!ghost) mats.push(lampMat);
    body.add(new THREE.Mesh(merge(lamps), lampMat));
    const tail = merge([-1, 1].map((sx) => paint(new THREE.BoxGeometry(0.38, 0.14, 0.06).translate(sx * 0.6, 0.8, -2.1), 0xffffff)));
    const tailMat = ghost ? mat({}) : new THREE.MeshBasicMaterial({ color: 0x7a1010 });
    if (!ghost) mats.push(tailMat);
    body.add(new THREE.Mesh(tail, tailMat));

    // door numbers
    if (!ghost) {
      const nt = numberTexture(7, L);
      const nm = new THREE.MeshLambertMaterial({ map: nt });
      mats.push(nm);
      for (const sx of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), nm);
        p.position.set(sx * 0.945, 0.74, 0.25); p.rotation.y = (sx * Math.PI) / 2;
        body.add(p);
      }
    }

    // wheels
    const tyreGeo = painted(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14).rotateZ(Math.PI / 2), 0x1a1a1c);
    const rimGeo = painted(new THREE.CylinderGeometry(0.21, 0.21, 0.27, 10).rotateZ(Math.PI / 2), ghost ? 0xffffff : 0xe9e9e9);
    const spokeGeo = painted(new THREE.BoxGeometry(0.28, 0.05, 0.4), 0x9a9a9a);
    const wheelGeo = merge([tyreGeo, rimGeo, spokeGeo]);
    const wheelMat = mat({ vertexColors: true });
    const wheels = [], pivots = [];
    for (const [x, z] of [[0.8, 1.28], [-0.8, 1.28], [0.8, -1.27], [-0.8, -1.27]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.34, z);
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
      shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
      shadow.renderOrder = 1;
    }

    return {
      root, body, wheels, pivots, shadow, tailMat, livery: L,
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
