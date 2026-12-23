// ステージごとの場所。3Dで組んで一度だけ描画し、背景の絵として使う。
import * as THREE from './vendor/three.module.min.js';

let seed = 1;
const rnd = (a = 1, b = 0) => { seed = seed * 16807 % 2147483647; return b + (a - b) * seed / 2147483647; };
const pick = a => a[Math.floor(rnd() * a.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 質感 ---------- */
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
function grain(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (rnd() - .5) * amt; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
function blotch(g, w, h, n, cols, r) { for (let i = 0; i < n; i++) { const x = rnd(w), y = rnd(h), q = rnd(r, r * .3), gr = g.createRadialGradient(x, y, 0, x, y, q), c = pick(cols); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } }
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
const T = {
  brick: (base = [14, 38, 34], rx = 1, ry = 1) => tex(512, 512, (g, w, h) => {
    g.fillStyle = '#6d635c'; g.fillRect(0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = r % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = `hsl(${base[0] + rnd(6, -6)} ${base[1] + rnd(8, -8)}% ${base[2] + rnd(7, -9)}%)`; g.fillRect(x + 2, y + 2, 60, 28); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 2, y + 2, 60, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2, y + 26, 60, 4); }
    blotch(g, w, h, 20, ['rgba(20,12,8,.25)', 'rgba(255,230,210,.1)'], 130); grain(g, w, h, 26);
  }, rx, ry),
  wood: (hue = 26, light = 34, rx = 1, ry = 1, n = 5) => tex(512, 512, (g, w, h) => {
    for (let i = 0; i < n; i++) {
      const x = i * w / n, pw = w / n, l = light + rnd(6, -6), off = rnd(h);
      for (const [y0, y1] of [[0, off], [off, h]]) {
        const ll = l + rnd(4, -4); g.fillStyle = `hsl(${hue + rnd(3, -3)} 42% ${ll}%)`; g.fillRect(x, y0, pw, y1 - y0);
        for (let k = 0; k < 26; k++) { g.strokeStyle = `hsla(${hue - 4} 45% ${ll * rnd(1.12, .55)}% / .32)`; g.lineWidth = rnd(2.4, .5); g.beginPath(); const px = x + rnd(pw); g.moveTo(px, y0); g.bezierCurveTo(px + rnd(8, -8), y0 + (y1 - y0) * .3, px + rnd(8, -8), y0 + (y1 - y0) * .7, px + rnd(5, -5), y1); g.stroke(); }
        g.fillStyle = 'rgba(15,7,2,.7)'; g.fillRect(x, y1 - 2, pw, 2);
      }
      g.fillStyle = 'rgba(15,7,2,.75)'; g.fillRect(x, 0, 2.5, h);
    }
    grain(g, w, h, 14);
  }, rx, ry),
  snow: (rx = 1, ry = 1) => tex(512, 512, (g, w, h) => { g.fillStyle = '#d3dae6'; g.fillRect(0, 0, w, h); blotch(g, w, h, 70, ['rgba(255,255,255,.4)', 'rgba(140,156,190,.3)'], 100); blotch(g, w, h, 160, ['rgba(255,255,255,.3)', 'rgba(120,138,175,.25)'], 22); grain(g, w, h, 20); }, rx, ry),
  plaster: (col, rx = 1, ry = 1) => tex(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, w, h, 34, ['rgba(0,0,0,.09)', 'rgba(255,255,255,.09)'], 70); grain(g, w, h, 12); }, rx, ry),
  tiles: (a, b, rx, ry) => tex(512, 512, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 128, y * 128, 128, 128); g.strokeStyle = 'rgba(40,30,25,.6)'; g.lineWidth = 3; g.strokeRect(x * 128, y * 128, 128, 128); } blotch(g, w, h, 40, ['rgba(60,40,20,.12)', 'rgba(255,255,255,.12)'], 90); grain(g, w, h, 12); }, rx, ry),
};
const glowT = () => tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.6)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// 建物の正面:壁、窓枠、灯りのついた室内を描き、発光用の絵も同時に作る
function facade(W, H, { wall = '#8a6f5a', brick, cols = 4, rows = 3, shop, timber, arch, lit = .6, awn = '#8d1f2b' }) {
  const k = 512 / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), em = document.createElement('canvas'); em.width = w; em.height = h;
  const e = em.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
  const map = tex(w, h, g => {
    if (brick) { const b = T.brick(brick).image, s = k * 2.6; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(b, x, y, s, s); }
    else { g.fillStyle = wall; g.fillRect(0, 0, w, h); blotch(g, w, h, 30, ['rgba(0,0,0,.12)', 'rgba(255,255,255,.08)'], w * .3); }
    if (timber) { g.strokeStyle = '#33211a'; g.lineWidth = k * .2; for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, h * r / rows); g.lineTo(w, h * r / rows); g.stroke(); } for (let c = 0; c <= cols; c++) { g.beginPath(); g.moveTo(w * c / cols, 0); g.lineTo(w * c / cols, h); g.stroke(); } g.lineWidth = k * .13; for (let c = 0; c < cols; c += cols - 1 || 1) { g.beginPath(); g.moveTo(w * c / cols, h / rows); g.lineTo(w * (c + 1) / cols, 0); g.stroke(); } }
    const shopH = shop ? k * 3.1 : 0, fh = (h - shopH) / rows, fw = w / cols;
    const pane = (x, y, pw, ph, on, nx, ny, round) => {
      g.save(); g.fillStyle = '#e6dfd2'; const f = k * .09;
      const shape = (c, o) => { c.beginPath(); if (round) { c.moveTo(x - o, y + ph + o); c.lineTo(x - o, y + pw / 2); c.arc(x + pw / 2, y + pw / 2, pw / 2 + o, Math.PI, 0); c.lineTo(x + pw + o, y + ph + o); c.closePath(); } else c.rect(x - o, y - o, pw + o * 2, ph + o * 2); };
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = k * .15; shape(g, f); g.fill(); g.shadowBlur = 0;
      for (const c of [g, e]) {
        c.save(); shape(c, 0); c.clip();
        const gr = c.createLinearGradient(0, y, 0, y + ph);
        if (on) { const warm = pick([['#ffdf9c', '#e88a35'], ['#ffd08a', '#c96f28'], ['#fff0c8', '#eda54a']]); gr.addColorStop(0, warm[0]); gr.addColorStop(1, warm[1]); }
        else if (c === g) { gr.addColorStop(0, '#2c3a55'); gr.addColorStop(.5, '#141b2a'); gr.addColorStop(1, '#0a0e17'); } else { gr.addColorStop(0, '#05070c'); gr.addColorStop(1, '#000'); }
        c.fillStyle = gr; c.fillRect(x, y, pw, ph);
        if (on) { c.fillStyle = 'rgba(70,26,10,.55)'; for (let i = 0; i < 4; i++) { const q = rnd(pw * .3, pw * .1), hh = rnd(ph * .45, ph * .12); c.fillRect(x + rnd(pw), y + ph - hh, q, hh); } c.fillStyle = 'rgba(120,45,20,.45)'; if (!shop || ny > 1) { c.fillRect(x, y, pw * .16, ph); c.fillRect(x + pw * .84, y, pw * .16, ph); } }
        c.fillStyle = c === g ? '#d8d0c2' : '#000'; for (let i = 1; i < nx; i++) c.fillRect(x + pw * i / nx - f * .3, y, f * .6, ph); for (let i = 1; i < ny; i++) c.fillRect(x, y + ph * i / ny - f * .3, pw, f * .6);
        c.restore();
      }
      g.fillStyle = '#eef3fa'; g.beginPath(); g.ellipse(x + pw / 2, y + ph + f * 1.3, pw / 2 + f * 2, f * 1.2, 0, 0, 7); g.fill(); g.restore();
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pane(c * fw + fw * .24, r * fh + fh * .2, fw * .52, fh * .6, rnd() < lit, 2, 3, arch);
    if (shop) {
      const y = h - shopH; g.fillStyle = shop; g.fillRect(0, y, w, shopH); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y, w, k * .08);
      const n = Math.max(1, Math.round(W / 3.4)), sw = w / n; for (let i = 0; i < n; i++) { if (i === n >> 1) pane(i * sw + sw * .3, y + shopH * .24, sw * .42, shopH * .76, true, 1, 2); else pane(i * sw + sw * .08, y + shopH * .26, sw * .84, shopH * .56, true, 3, 1); }
      // 看板(文字の代わりに模様)
      g.fillStyle = '#d9b566'; g.fillRect(w * .2, y + shopH * .06, w * .6, k * .06); g.fillRect(w * .2, y + shopH * .17, w * .6, k * .06);
    }
    grain(g, w, h, 16);
  });
  const emT = new THREE.CanvasTexture(em); emT.colorSpace = THREE.SRGBColorSpace;
  return std({ map, emissive: '#fff', emissiveMap: emT, emissiveIntensity: 1.25, bumpMap: map, bumpScale: 1.2 });
}

/* ---------- 部品 ---------- */
function kit(root) {
  const K = {
    snowM: std({ map: T.snow(1, 1), roughness: .95 }), iron: std({ color: '#15181d', roughness: .45, metalness: .6 }), gold: std({ color: '#d29a3a', metalness: .9, roughness: .3 }),
    add(geo, m, x, y, z, o = {}) { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); if (o.r) q.rotation.set(...o.r); if (o.s) q.scale.set(...o.s); q.castShadow = !o.flat; q.receiveShadow = true; (o.to || root).add(q); return q; },
    box: (w, h, d, m, x, y, z, o) => K.add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, o),
    cyl: (r1, r2, h, m, x, y, z, o = {}) => K.add(new THREE.CylinderGeometry(r1, r2, h, o.n || 20), m, x, y + h / 2, z, o),
    ball: (r, m, x, y, z, o) => K.add(new THREE.SphereGeometry(r, 20, 14), m, x, y, z, o),
    // 灯り:光る芯とにじみ
    lights(pts, cols, size = .5, k = 1.25) {
      const p = [], c = [], q = new THREE.Color(); pts.forEach((v, i) => { p.push(v.x, v.y, v.z); q.set(cols[i % cols.length]); c.push(q.r * k, q.g * k, q.b * k); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      const o = new THREE.Points(g, new THREE.PointsMaterial({ map: K.glow, size: size * 3.4, // 画角のぶん大きくする
         vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); root.add(o); return o;
    },
    // たるみのある電飾
    swag(a, b, sag, n, cols, size) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); } K.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, .025, 4), K.iron, 0, 0, 0, { flat: 1 }); K.lights(pts.map(p => V(p.x, p.y - .08, p.z)), cols, size); },
    roof(w, h, d, x, y, z, to, m = K.snowM) { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .14, bevelThickness: .14, bevelSegments: 3 }); g.translate(0, 0, -d / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .2, uv.getY(i) * .2); return K.add(g, m, x, y, z, { to }); },
    house(x, z, w, h, d, o = {}) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = o.ry || 0; root.add(g);
      const front = facade(w, h, o), sideM = std({ map: o.brick ? T.brick(o.brick, d / 2.6, h / 2.6) : T.plaster(o.wall || '#8a6f5a', 2, 2) });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideM, sideM, K.snowM, K.snowM, front, sideM]); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
      if (o.gable) { // 切妻の正面
        const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, o.gable)]); K.add(new THREE.ShapeGeometry(s), sideM, 0, h, d / 2 + .01, { to: g });
        for (const k of [-1, 1]) K.box(Math.hypot(w / 2, o.gable) + .7, .3, d + .7, K.snowM, k * w / 4, h + o.gable / 2 - .05, 0, { to: g, r: [0, 0, -k * Math.atan2(o.gable, w / 2)] });
        K.add(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: '#ffc067' }), 0, h + o.gable * .36, d / 2 + .04, { to: g, flat: 1 });
      } else { K.box(w + .6, .35, d + .6, K.snowM, 0, h, 0, { to: g }); K.box(w + .3, .22, .35, std({ color: '#cfc4b0' }), 0, h - .3, d / 2, { to: g }); }
      K.box(.8, 1.8, .8, std({ map: T.brick() }), w * .28, h + (o.gable ? o.gable * .4 : .2), -d * .1, { to: g }); K.box(.95, .22, .95, K.snowM, w * .28, h + (o.gable ? o.gable * .4 : .2) + 1.8, -d * .1, { to: g });
      if (o.shop) { const a = tex(256, 32, (c, W, H) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#e9e2d4' : o.awn || '#8d1f2b'; c.fillRect(i * 16, 0, 16, H); } }); K.box(w * .94, .1, 1.3, std({ map: a }), 0, 2.75, d / 2 + .55, { to: g, r: [.42, 0, 0] }); K.box(w * .9, .12, .8, K.snowM, 0, 2.95, d / 2 + .35, { to: g, r: [.42, 0, 0] }); }
      if (o.string !== 0) { g.updateMatrixWorld(); const p = []; const n = Math.round(w * 2.4); for (let i = 0; i <= n; i++) p.push(g.localToWorld(V(-w / 2 + w * i / n, h - .25 - Math.abs(Math.sin(i / n * Math.PI * 3)) * .3, d / 2 + .15))); K.lights(p, o.cols || ['#ffcf87'], .42); }
      return g;
    },
    lamp(x, z, h = 4.6) {
      K.cyl(.07, .1, h, K.iron, x, 0, z); K.cyl(.2, .28, .5, K.iron, x, 0, z); K.cyl(.24, .16, .62, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd592').multiplyScalar(1.7) }), x, h, z, { n: 6, flat: 1 }); K.add(new THREE.ConeGeometry(.36, .3, 6), K.iron, x, h + .78, z); K.ball(.2, K.snowM, x, h + .92, z, { s: [1.2, .5, 1.2] });
      K.lights([V(x, h + .3, z)], ['#ffc377'], 3.6, .9);
    },
    fir(x, z, h) {
      const m = std({ map: tex(256, 256, (g, W, H) => { g.fillStyle = '#10251a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 1500; i++) { const q = rnd(); g.strokeStyle = q < .3 ? 'rgba(215,226,242,.75)' : `hsl(140 30% ${rnd(24, 9)}%)`; g.lineWidth = rnd(3, 1); const X = rnd(W), Y = rnd(H); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + rnd(9, -9), Y + rnd(18, 7)); g.stroke(); } }, 3, 1), side: THREE.DoubleSide });
      K.cyl(.12, .16, h * .2, std({ color: '#2d2018' }), x, 0, z);
      for (let i = 0; i < 9; i++) { const t = i / 9, r = h * .24 * (1 - t) + .12, g = new THREE.ConeGeometry(r, h * .24, 26, 1, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const q = k % 2 ? .78 : 1.08; p.setXYZ(k, p.getX(k) * q, p.getY(k) - (k % 2 ? 0 : h * .02), p.getZ(k) * q); } g.computeVertexNormals(); K.add(g, m, x, h * (.2 + t * .78), z, { r: [0, i * 1.3, 0] }); }
    },
    ground(m, y = 0) { const g = new THREE.PlaneGeometry(90, 100); g.rotateX(-Math.PI / 2); return K.add(g, m, 0, y, 28, { flat: 1 }); },
    // 起伏のある雪原。中央(ツリーの足元)は平ら
    snowfield(zFar = -72) {
      const L = 78 - zFar, g = new THREE.PlaneGeometry(90, L, 110, 150).rotateX(-Math.PI / 2), p = g.attributes.position; g.translate(0, 0, (78 + zFar) / 2);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = THREE.MathUtils.smoothstep(Math.hypot(x, z), 3, 8); p.setY(i, f * (.09 * Math.sin(x * .9 + z * .4) * Math.cos(z * .7) + .05 * Math.sin(x * 2.3) * Math.sin(z * 1.9 + x))); }
      g.computeVertexNormals(); const t = T.snow(16, L / 5.5); K.add(g, std({ map: t, bumpMap: t, bumpScale: 2.2, roughness: .92 }), 0, 0, 0, { flat: 1 });
    },
    sky(top, mid, low, o = {}) {
      const t = tex(1024, 1024, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(.62, mid); gr.addColorStop(1, low); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) { const q = rnd(); g.fillStyle = `rgba(${pick(['255,255,255', '200,215,255', '255,235,210'])},${.15 + q ** 4 * .85})`; const s = .5 + q ** 6 * 1.3; g.beginPath(); g.arc(rnd(w), rnd(h * .85), s, 0, 7); g.fill(); }
        for (let i = 0; i < (o.cloud ?? 60); i++) { const y = rnd(h * .95, h * .25), x = rnd(w), s = rnd(150, 40); g.save(); g.translate(x, y); g.scale(1, .22); blotchAt(g, s, `rgba(${o.cc || '120,130,160'},${rnd(.16, .04)})`); g.restore(); }
        grain(g, w, h, 5);
      });
      K.add(new THREE.PlaneGeometry(170, 100), new THREE.MeshBasicMaterial({ map: t, fog: false }), 0, 40, -110, { flat: 1 });
      if (o.moon) { const [x, y] = o.moon; K.add(new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({ fog: false, color: '#fff6dd', map: tex(128, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); blotch(g, 128, 128, 12, ['rgba(130,130,145,.4)'], 28); }) }), x, y, -100, { flat: 1 }); K.lights([V(x, y, -99)], ['#aebfe8'], 26, .5); }
      const hill = tex(1024, 256, (g, w, h) => { for (const [b, a, c] of [[.35, .2, '#26324a'], [.6, .16, '#1a2438']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (b - a * (Math.sin(x * .006 + b * 9) + .5 * Math.sin(x * .017 + b) + .12 * Math.sin(x * .13) + .06 * Math.sin(x * .41)))); g.lineTo(w, h); g.fill(); } });
      if (o.hills !== 0) K.add(new THREE.PlaneGeometry(150, 20), new THREE.MeshBasicMaterial({ map: hill, transparent: true, fog: false }), 0, 7, -95, { flat: 1 });
    },
    windowNight(x, y, z, w, h) { // 室内から見た雪の夜の窓
      const t = tex(256, 320, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0d1a33'); gr.addColorStop(.7, '#33456b'); gr.addColorStop(.72, '#8b9abb'); gr.addColorStop(1, '#6c7ea6'); g.fillStyle = gr; g.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) { const X = rnd(W), hh = rnd(120, 50); g.fillStyle = '#14233a'; g.beginPath(); g.moveTo(X, H * .74 - hh); g.lineTo(X + hh * .25, H * .74); g.lineTo(X - hh * .25, H * .74); g.fill(); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${rnd(.9, .3)})`; g.beginPath(); g.arc(rnd(W), rnd(H), rnd(2.4, .7), 0, 7); g.fill(); } });
      K.add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }), x, y, z + .02, { flat: 1 });
      const f = std({ color: '#efe8da', roughness: .5 }); for (const k of [-1, 0, 1]) K.box(k ? .22 : .1, h + .3, .2, f, x + k * w / 2, y - h / 2 - .15, z + .08); for (const k of [-1, 0, 1]) K.box(w + .3, k ? .22 : .1, .2, f, x, y + k * h / 2 - .08, z + .08);
      K.box(w + .8, .16, .6, f, x, y - h / 2 - .3, z + .25);
      K.add(new THREE.PlaneGeometry(w, .5), std({ color: '#f2f6fc', transparent: true, opacity: .9 }), x, y - h / 2 + .25, z + .04, { flat: 1 });
    },
    curtain(x, y, z, w, h, col) { const g = new THREE.PlaneGeometry(w, h, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * 34) * .11); g.computeVertexNormals(); K.add(g, std({ color: col, side: THREE.DoubleSide, roughness: .9 }), x, y, z); },
    garland(pts, n, r = .16) { const cu = new THREE.CatmullRomCurve3(pts), m = std({ color: '#1d4a2b' }), g = new THREE.ConeGeometry(.05, r * 2.2, 4), im = new THREE.InstancedMesh(g, m, n * 9), o = new THREE.Object3D(); for (let i = 0; i < n * 9; i++) { o.position.copy(cu.getPoint(i / n / 9)); o.rotation.set(rnd(6.3), rnd(6.3), rnd(6.3)); o.translateY(r * .6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(.36, .4, rnd(.26, .1))); } im.castShadow = true; root.add(im); K.lights(cu.getPoints(n).map(p => p.add(V(0, 0, r))), ['#ffd48a'], .45); },
    room(wall, floor, z, trim = '#efe6d6') {
      K.ground(floor); K.add(new THREE.PlaneGeometry(60, 24), wall, 0, 12, z, { flat: 1 }); const t = std({ color: trim, roughness: .5 }); K.box(60, .7, .2, t, 0, 0, z + .1); return t;
    },
    glow: glowT(),
  };
  return K;
}
function blotchAt(g, s, col) { const r = g.createRadialGradient(0, 0, 0, 0, 0, s); r.addColorStop(0, col); r.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = r; g.fillRect(-s, -s, s * 2, s * 2); }

/* ---------- 8つの場所 ---------- */
const NIGHT = { hemi: ['#6f86b8', '#4a5470', 1], key: ['#b9caf5', 1.5, -14, 22, 14], fog: ['#29344e', 30, 130], tree: ['#9db4e0', '#5b6678'] };
const INDOOR = { indoor: true, hemi: ['#ffe3c0', '#6d4d38', .75], key: ['#ffdcae', 1.7, -7, 15, 13], tree: ['#ffe2c0', '#7a5a44'] };
const FAIRY = ['#ffcf87', '#ff6a55', '#7dc4ff', '#8fe39a'];
const PLACES = [
  // おうち:暖炉のある居間
  { ...INDOOR, pts: [['#ff8a35', 38, 3.9, 1.6, -3.2], ['#ffcf8f', 40, -9.4, 6.4, -3], ['#ffd9a6', 26, 3.8, 8.6, -3.6]], make(K) {
    const Z = -6, paper = tex(256, 256, (g, w, h) => { g.fillStyle = '#7d3f35'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(232,186,132,.3)'; g.lineWidth = 3; for (const [x, y] of [[64, 64], [192, 192], [64, 320], [192, -64], [-64, 192], [320, 64]]) { for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, -24, 9, 22, 0, 0, 7); g.stroke(); g.restore(); } g.beginPath(); g.arc(x, y, 52, 0, 7); g.stroke(); } grain(g, w, h, 12); }, 26, 10);
    const trim = K.room(std({ map: paper }), std({ map: T.wood(24, 30, 11, 9), roughness: .38 }), Z);
    K.box(60, 2.9, .12, std({ color: '#e9dfcd', roughness: .55 }), 0, 0, Z + .05); K.box(60, .2, .3, trim, 0, 2.9, Z + .1); for (let x = -28; x < 29; x += 2) K.box(1.5, 1.7, .08, trim, x, .9, Z + .13);
    // 暖炉
    const X = 3.9, br = std({ map: T.brick([12, 40, 32], 1.6, 1.6) }); K.box(1.15, 4.4, 1.3, br, X - 1.75, 0, Z + .7); K.box(1.15, 4.4, 1.3, br, X + 1.75, 0, Z + .7); K.box(4.65, 1.1, 1.3, br, X, 3.35, Z + .7); K.box(2.4, 3.4, .1, std({ color: '#120b08' }), X, 0, Z + .1); K.box(5.2, .2, 2.2, std({ color: '#4c4a4a' }), X, 0, Z + 1.1);
    K.box(5.4, .32, 1.8, std({ map: T.wood(20, 22, 1, 1, 2), roughness: .4 }), X, 4.45, Z + .85); K.box(3.4, 12, .9, std({ map: T.brick([12, 34, 32], 1.3, 4) }), X, 4.75, Z + .45);
    const fire = tex(256, 256, (g, w, h) => { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const x = w / 2 + rnd(85, -85), hh = rnd(210, 60) * (1 - Math.abs(x - w / 2) / 130), b = rnd(20, 8), gr = g.createLinearGradient(0, h, 0, h - hh); gr.addColorStop(0, 'rgba(255,190,70,.5)'); gr.addColorStop(.5, 'rgba(255,95,15,.32)'); gr.addColorStop(1, 'rgba(200,25,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - b, h); g.quadraticCurveTo(x - b * 1.4, h - hh * .5, x + rnd(12, -12), h - hh); g.quadraticCurveTo(x + b * 1.4, h - hh * .4, x + b, h); g.fill(); } });
    K.add(new THREE.PlaneGeometry(2, 2.2), new THREE.MeshBasicMaterial({ map: fire, color: '#a5774f', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), X, 1.45, Z + .75, { flat: 1 }); K.lights([V(X, 1, Z + .8)], ['#ff6a18'], 4, .3);
    for (let i = 0; i < 4; i++) K.cyl(.14, .16, 1.7, std({ color: '#2b1a10' }), X + (i - 1.5) * .3, -.45 + (i % 2) * .15, Z + .7, { r: [0, i, 1.57] });
    K.garland([V(X - 2.6, 4.85, Z + 1.6), V(X - 1.3, 4.45, Z + 1.8), V(X, 4.8, Z + 1.7), V(X + 1.3, 4.45, Z + 1.8), V(X + 2.6, 4.85, Z + 1.6)], 26, .2);
    ['#a3182c', '#e9e2d4', '#1f5a3a', '#a3182c'].forEach((c, i) => { const m = std({ color: c, roughness: 1 }), x = X - 1.5 + i; K.cyl(.19, .2, .95, m, x, 3.15, Z + 1.75); K.ball(.21, m, x + .13, 3.1, Z + 1.78, { s: [1.5, .8, .9] }); K.cyl(.24, .24, .28, std({ color: '#f5f1e8', roughness: 1 }), x, 4.02, Z + 1.75); });
    for (const x of [X - 2.1, X - 1.75, X + 2]) { K.cyl(.12, .12, .7, std({ color: '#f3e9d2' }), x, 4.77, Z + .7); K.lights([V(x, 5.65, Z + .7)], ['#ffc06a'], 1.1, 1.6); }
    K.box(2.3, 2.8, .15, std({ color: '#b98a3c', metalness: .7, roughness: .35 }), X, 5.9, Z + 1); K.add(new THREE.PlaneGeometry(1.9, 2.4), std({ map: tex(200, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#6f7f9d'); q.addColorStop(.55, '#d9b48c'); q.addColorStop(.56, '#dfe5ec'); q.addColorStop(1, '#a3b2c8'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = rnd(w), s = rnd(60, 25); g.fillStyle = '#2c3f38'; g.beginPath(); g.moveTo(x, h * .6 - s); g.lineTo(x + s * .3, h * .62); g.lineTo(x - s * .3, h * .62); g.fill(); } }) }), X, 7.3, Z + 1.09, { flat: 1 });
    // 窓とカーテン
    K.windowNight(-3.9, 6.5, Z, 3.4, 4.8); K.curtain(-6, 6.2, Z + .45, 1.3, 6.6, '#8c1f2c'); K.curtain(-1.8, 6.2, Z + .45, 1.2, 6.6, '#8c1f2c'); K.cyl(.07, .07, 6.2, K.gold, -3.9, 6.45, Z + .5, { r: [0, 0, 1.57] });
    // 椅子・スタンド・本棚
    const sofa = std({ color: '#5b6b58', roughness: .95 }); K.box(4, 1.5, 2.6, sofa, -7.6, .3, -3.3, {}); K.box(4, 2.6, .8, sofa, -7.6, .8, -4.5); for (const k of [-1, 1]) { K.box(.7, 2.1, 2.6, sofa, -7.6 + k * 2, .3, -3.3); K.cyl(.4, .4, 2.6, sofa, -7.6 + k * 2, 1.1, -3.3, { r: [1.57, 0, 0] }); } K.box(1.2, 1.2, .4, std({ color: '#b5402f' }), -8.3, 1.8, -3.8, { r: [-.3, .2, .1] });
    K.cyl(.05, .3, 6, K.gold, -10.6, 0, -4.6); K.cyl(.5, .95, 1.1, std({ color: '#ffdf9f', emissive: '#ffb75a', emissiveIntensity: 1.1, side: THREE.DoubleSide }), -10.6, 5.8, -4.6);
    const shelf = std({ map: T.wood(20, 24, 1, 1, 3) }); K.box(4.6, 9, .15, shelf, 10, 0, Z + .1); for (const k of [-1, 1]) K.box(.2, 9, 1.2, shelf, 10 + k * 2.3, 0, Z + .6); for (let r = 0; r < 6; r++) { K.box(4.6, .16, 1.2, shelf, 10, r * 1.75 + .1, Z + .6); if (r < 5) for (let x = -2.1; x < 2;) { const w = rnd(.34, .16), h = rnd(1.4, .95); K.box(w, h, .8, std({ color: pick(['#6e2a22', '#234a52', '#7a5a2a', '#35502f', '#4a3050', '#c4ab7c']) }), 10 + x + w / 2, r * 1.75 + .26, Z + .6); x += w + .02; } }
    const rug = tex(512, 512, (g, w, h) => { g.fillStyle = '#7d1c25'; g.fillRect(0, 0, w, h); for (const [r, c, l] of [[245, '#d4b27a', 10], [222, '#263a4a', 16], [190, '#d4b27a', 5], [120, '#d4b27a', 6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } for (let i = 0; i < 24; i++) { g.save(); g.translate(256, 256); g.rotate(i * Math.PI / 12); g.fillStyle = i % 2 ? '#d4b27a' : '#33525c'; g.beginPath(); g.ellipse(0, -156, 10, 24, 0, 0, 7); g.fill(); g.restore(); } grain(g, w, h, 40); });
    K.add(new THREE.CircleGeometry(5, 64), std({ map: rug, roughness: 1 }), 0, .03, .3, { r: [-1.57, 0, 0], flat: 1 });
  } },
  // パン屋さん
  { ...INDOOR, pts: [['#ffc27a', 46, -4, 8, -2.6], ['#ffc27a', 46, 4, 8, -2.6], ['#ffce92', 40, 11, 7, -2]], make(K) {
    const Z = -6; K.room(std({ map: T.brick([22, 22, 52], 12, 5), bumpMap: T.brick([22, 22, 52], 12, 5), bumpScale: 1.5 }), std({ map: T.tiles('#e2d6c0', '#5a3e30', 9, 10), roughness: .28 }), Z, '#3e2a1e');
    const wood = std({ map: T.wood(26, 36, 1, 1, 3), roughness: .55 }), dark = std({ map: T.wood(20, 20, 2, 1, 6), roughness: .5 });
    const crust = [['#c98338', '#7d3f14'], ['#b86c28', '#6a3110'], ['#dba458', '#94561f']].map(([a, b]) => std({ map: tex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); blotch(g, w, h, 40, [`rgba(${parseInt(b.slice(1, 3), 16)},${parseInt(b.slice(3, 5), 16)},${parseInt(b.slice(5), 16)},.45)`, 'rgba(255,225,165,.3)'], 26); g.strokeStyle = 'rgba(250,226,180,.85)'; g.lineWidth = 7; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(i * 28, 20); g.lineTo(i * 28 + 16, 62); g.stroke(); } grain(g, w, h, 20); }), roughness: .55 }));
    const bread = (x, y, z) => { const m = pick(crust), t = Math.floor(rnd(4)); if (t === 0) K.add(new THREE.CapsuleGeometry(.24, .95, 8, 16), m, x, y + .24, z, { r: [0, rnd(.4, -.4), 1.57] }); else if (t === 1) K.ball(.42, m, x, y + .26, z, { s: [1.1, .68, 1] }); else if (t === 2) { for (let i = -2; i < 3; i++) K.ball(.2 - Math.abs(i) * .035, m, x + i * .17, y + .19, z + i * i * .05, { s: [.8, 1, 1.2] }); } else { for (let i = 0; i < 3; i++) K.add(new THREE.CapsuleGeometry(.1, 1, 6, 12), m, x - .2 + i * .2, y + .6, z, { r: [-.2, 0, rnd(.15, -.15)] }); } };
    for (const X of [-4, 4, -12, 12]) { for (let r = 0; r < 4; r++) { const y = 3.6 + r * 1.75; K.box(6, .16, 1.4, wood, X, y, Z + .8); for (let i = 0; i < 5; i++) bread(X - 2.4 + i * 1.2, y + .16, Z + .85); if (r === 3) K.garland([V(X - 3, y + .1, Z + 1.55), V(X - 1.5, y - .25, Z + 1.6), V(X, y + .05, Z + 1.6), V(X + 1.5, y - .25, Z + 1.6), V(X + 3, y + .1, Z + 1.55)], 26, .15); } for (const k of [-1, 1]) K.box(.16, 7, 1.4, wood, X + k * 3, 3.4, Z + .8); }
    for (const X of [-6.4, 6.4]) { K.box(7.4, 1.7, 1.9, dark, X, 0, -3); K.box(7.6, .14, 2.1, std({ color: '#d8d0c4', roughness: .2 }), X, 1.7, -3); K.box(7.2, 1.25, 1.7, new THREE.MeshPhysicalMaterial({ color: '#dff1f5', transparent: true, opacity: .16, roughness: .05 }), X, 1.84, -3, { flat: 1 }); for (let i = 0; i < 6; i++) bread(X - 3 + i * 1.2, 1.85, -2.8); K.lights(Array.from({ length: 12 }, (_, i) => V(X - 3.4 + i * .62, 3.05, -2.2)), ['#ffd9a0'], .5); }
    for (const x of [-9.5, -3.6, 3.6, 9.5]) { K.cyl(.02, .02, 8, K.iron, x, 9.6, -2.8); K.add(new THREE.ConeGeometry(.75, .7, 28, 1, true), std({ color: '#7a1f26', metalness: .3, roughness: .35, side: THREE.DoubleSide }), x, 9.5, -2.8); K.ball(.2, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2aa').multiplyScalar(2) }), x, 9.15, -2.8, { flat: 1 }); K.lights([V(x, 9.1, -2.7)], ['#ffc37a'], 4, .8); }
  } },
  // 学校:教室
  { ...INDOOR, hemi: ['#fff0d8', '#7a6248', .85], pts: [['#ffe6bd', 40, -5, 11, -1], ['#ffe6bd', 40, 5, 11, -1], ['#a8c2ff', 26, 14, 7, -2]], make(K) {
    const Z = -8; K.room(std({ map: T.plaster('#d8c9a8', 10, 5) }), std({ map: T.wood(30, 42, 12, 8), roughness: .35 }), Z, '#7a5634');
    K.box(60, 2.6, .12, std({ map: T.wood(26, 34, 14, 1, 6) }), 0, .3, Z + .06);
    const wood = std({ map: T.wood(28, 34, 1, 1, 3), roughness: .5 }), steel = std({ color: '#8d959c', metalness: .8, roughness: .35 });
    const board = tex(1024, 420, (g, w, h) => { g.fillStyle = '#1f4438'; g.fillRect(0, 0, w, h); blotch(g, w, h, 70, ['rgba(225,240,230,.07)', 'rgba(0,0,0,.12)'], 170); g.lineCap = 'round'; g.lineWidth = 5;
      const star = (x, y, r, c) => { g.strokeStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = -1.57 + i * 2.513; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); };
      const flake = (x, y, r) => { g.strokeStyle = 'rgba(240,248,255,.85)'; for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * 1.047); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(-r * .25, -r * .85); g.lineTo(0, -r * .6); g.lineTo(r * .25, -r * .85); g.stroke(); g.restore(); } };
      star(210, 90, 38, '#ffe58a'); star(820, 80, 32, '#ffe58a'); flake(330, 170, 40); flake(700, 150, 46); flake(120, 230, 34); flake(905, 210, 38);
      g.strokeStyle = 'rgba(245,250,245,.9)'; for (const x of [215, 815]) { g.beginPath(); g.arc(x, 330, 55, 0, 7); g.moveTo(x + 38, 240); g.arc(x, 240, 38, 0, 7); g.stroke(); g.strokeStyle = '#ff9a8a'; g.beginPath(); g.moveTo(x - 36, 272); g.quadraticCurveTo(x, 294, x + 38, 270); g.stroke(); g.fillStyle = '#fff'; for (const k of [-12, 12]) { g.beginPath(); g.arc(x + k, 234, 4, 0, 7); g.fill(); } g.strokeStyle = 'rgba(245,250,245,.9)'; }
      grain(g, w, h, 18); });
    K.box(14.6, 6.3, .2, wood, 0, 3.6, Z + .1); K.add(new THREE.PlaneGeometry(14, 5.7), std({ map: board, roughness: .95 }), 0, 6.75, Z + .22, { flat: 1 }); K.box(14.2, .12, .5, wood, 0, 3.75, Z + .4); for (let i = 0; i < 9; i++) K.cyl(.05, .05, .35, std({ color: pick(['#fff', '#ffd36b', '#ff9c94']) }), -5 + i * 1.2, 3.93, Z + .5, { r: [0, 0, 1.57] });
    K.cyl(.85, .85, .16, std({ color: '#2a2a2a' }), 3.2, 11.1, Z + .15, { r: [1.57, 0, 0], n: 40 }); K.add(new THREE.CircleGeometry(.75, 40), std({ map: tex(128, 128, g => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillRect(-2, -58, 4, 11); } g.fillRect(-3, -34, 6, 38); g.rotate(1.9); g.fillRect(-2, -50, 4, 54); }) }), 3.2, 11.18, Z + .26, { flat: 1 });
    K.garland([V(-7.4, 10.2, Z + .4), V(-5, 9.6, Z + .5), V(-2.5, 10.1, Z + .5), V(0, 9.6, Z + .5), V(2.5, 10.1, Z + .5), V(5, 9.6, Z + .5), V(7.4, 10.2, Z + .4)], 60, .18);
    for (const x of [11.6, 16.4, -11.6, -16.4]) K.windowNight(x, 6.8, Z, 3.7, 5.4);
    for (const [x, z] of [[-4.9, -3.4], [4.9, -3.4], [-8.6, -3.4], [8.6, -3.4], [-6.6, .3], [6.6, .3], [-10.4, .3], [10.4, .3]]) { K.box(2.4, .14, 1.6, wood, x, 2.3, z); K.box(2.2, .5, 1.4, steel, x, 1.78, z); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(.05, .05, 1.8, steel, x + a * 1.05, 0, z + b * .65); K.box(1.5, .12, 1.3, wood, x, 1.35, z + 1.5); K.box(1.5, .8, .1, wood, x, 2.1, z + 2.15); for (const a of [-1, 1]) K.cyl(.045, .045, 2.8, steel, x + a * .7, 0, z + 2.15); K.box(.8, .16, .6, std({ color: pick(['#a8323a', '#2f5f8a', '#d8a63c']) }), x + rnd(.5, -.5), 2.44, z, { r: [0, rnd(.6), 0] }); }
  } },
  // 商店街:両側に店が並ぶ雪の通り
  { ...NIGHT, pts: [['#ffb566', 90, -4, 3.5, -9], ['#ffb566', 90, 4, 3.5, -9], ['#ffb566', 110, 0, 5, -24]], make(K) {
    K.sky('#070d1c', '#1d2a47', '#5a4d58'); K.snowfield();
    const stone = tex(512, 512, (g, w, h) => { g.fillStyle = '#4b5264'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = r % 2 ? -24 : 0; x < w; x += 48) { g.fillStyle = `hsl(222 ${rnd(16, 6)}% ${rnd(50, 34)}%)`; g.beginPath(); g.roundRect(x + 2, y + 2, 44, 28, 7); g.fill(); } blotch(g, w, h, 46, ['rgba(232,240,252,.75)'], 85); grain(g, w, h, 18); }, 4, 45);
    K.add(new THREE.PlaneGeometry(8.6, 130), std({ map: stone, bumpMap: stone, bumpScale: 2, roughness: .45 }), 0, .1, -8, { r: [-1.57, 0, 0], flat: 1 });
    const S = [['#23483c', '#8d1f2b'], ['#6e2028', '#1f4f3c'], ['#1f3b5c', '#a8323a'], ['#5a3a22', '#2c4f7c'], ['#3b2a4a', '#8d1f2b']];
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const w = 6.4, z = -9.5 - i * 6.6, h = rnd(10.5, 7.5), [shop, awn] = S[(i + (k > 0 ? 2 : 0)) % 5]; K.house(k * 8.6, z, w, h, 6, { ry: -k * Math.PI / 2, shop, awn, cols: 3, rows: h > 9 ? 3 : 2, brick: i % 2 ? [14, 32, 32] : 0, wall: pick(['#a08a70', '#8c7464', '#77808c', '#a37c62']), gable: i % 3 === 1 ? 2.4 : 0 }); }
    for (const k of [-1, 1]) K.house(k * 11.3, -8.1, 11.2, k < 0 ? 8.4 : 9.4, 4.4, { cols: 5, rows: 2, shop: k < 0 ? '#23483c' : '#6e2028', awn: k < 0 ? '#8d1f2b' : '#1f4f3c', timber: k < 0, brick: k < 0 ? 0 : [13, 34, 32], wall: '#b79c7a', gable: 3 });
    K.house(0, -62, 16, 13, 6, { cols: 6, rows: 4, brick: [16, 30, 32], gable: 5 });
    for (let i = 0; i < 7; i++) K.swag(V(-5.7, 9.4 + (i % 2) * .5, -6.5 - i * 6), V(5.7, 9.4 + (i % 2) * .5, -6.5 - i * 6), 1.7, 26, i % 2 ? ['#ffd28c'] : FAIRY, .62);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) K.lamp(k * 4.1, -5.5 - i * 8.5);
    for (const [x, z] of [[-11, -2.5], [11, -2.5], [-14.5, -6], [14.5, -6]]) K.fir(x, z, 6);
  } },
  // 駅前:雪の駅舎と停車中の列車
  { ...NIGHT, pts: [['#ffb765', 110, -7, 4, -10], ['#ffb765', 110, 7, 4, -10], ['#ffd59a', 50, 0, 8, -9]], make(K) {
    K.sky('#060b19', '#18284a', '#47506b'); K.snowfield();
    const br = [12, 40, 30], o = { cols: 9, rows: 2, arch: 1, brick: br, lit: .95 };
    K.house(0, -20, 30, 9.5, 7, o); K.box(30.6, .5, .5, std({ color: '#cfc4b0' }), 0, 4.6, -16.4); K.roof(12, 4.2, 7.4, -10, 9.7, -20); K.roof(12, 4.2, 7.4, 10, 9.7, -20);
    for (const X of [3.7, -20]) { // 時計塔
      K.house(X, -18, 4.2, 14.5, 4.2, { cols: 2, rows: 4, arch: 1, brick: br, lit: .5, string: 0 }); K.box(4.8, .4, 4.8, std({ color: '#d5cab6' }), X, 11.2, -18);
      K.cyl(1.35, 1.35, .2, K.gold, X, 12.75, -15.8, { r: [1.57, 0, 0], n: 48 }); K.add(new THREE.CircleGeometry(1.22, 48), new THREE.MeshBasicMaterial({ map: tex(256, 256, g => { const q = g.createRadialGradient(128, 128, 20, 128, 128, 128); q.addColorStop(0, '#fff6dc'); q.addColorStop(1, '#f0c988'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#1c1712'; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillRect(-4, -116, 8, i % 3 === 2 ? 26 : 16); } g.save(); g.rotate(-.5); g.fillRect(-6, -66, 12, 76); g.restore(); g.fillRect(-4, -98, 8, 108); }) }), X, 12.85, -15.62, { flat: 1 });
      K.add(new THREE.ConeGeometry(3.5, 5, 4), K.snowM, X, 17.4, -18, { r: [0, Math.PI / 4, 0] }); K.cyl(.05, .08, 2, K.gold, X, 19.6, -18);
    }
    // 列車
    const side = (w) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const e = c.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 256); const m = tex(1024, 256, g => { g.fillStyle = '#7c1a24'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#e5d8ba'; g.fillRect(0, 44, 1024, 112); g.fillStyle = '#c69a45'; g.fillRect(0, 158, 1024, 7); g.fillRect(0, 36, 1024, 6); for (let i = 0; i < 9; i++) { const x = 34 + i * 110, door = i % 8 === 0, r = [x, 58, door ? 58 : 78, door ? 178 : 82]; g.fillStyle = '#3a1512'; g.fillRect(r[0] - 6, r[1] - 6, r[2] + 12, r[3] + 12); for (const q of [g, e]) { const l = q.createLinearGradient(0, 58, 0, 145); l.addColorStop(0, '#ffe7b0'); l.addColorStop(1, '#e79a45'); q.fillStyle = l; q.fillRect(r[0], r[1], r[2], door ? 74 : 82); q.fillStyle = 'rgba(80,30,16,.7)'; if (!door) { q.beginPath(); q.roundRect(x + 6, 112, 26, 30, 7); q.roundRect(x + 46, 112, 26, 30, 7); q.fill(); } } } grain(g, 1024, 256, 12); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: m, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.2, roughness: .35, metalness: .15 }); };
    for (const X of [-13.4, 0, 13.4]) { const m = side(), p = std({ color: '#5a141c', roughness: .4 }); const b = new THREE.Mesh(new THREE.BoxGeometry(13, 3.3, 2.6), [p, p, K.snowM, p, m, p]); b.position.set(X, 2.5, -8.5); b.castShadow = b.receiveShadow = true; b.name = 'car'; K.root.add(b); K.cyl(1.32, 1.32, 13, K.snowM, X, -2.4, -8.5, { r: [0, 0, 1.57], n: 24, s: [.34, 1, 1] }).position.y = 4.15; K.box(12.4, .5, 2, K.iron, X, .45, -8.5); for (const a of [-4.8, -3.4, 3.4, 4.8]) K.cyl(.45, .45, .2, K.iron, X + a, .22, -7.3, { r: [1.57, 0, 0] }).position.y = .45; }
    for (const z of [-7.6, -9.4]) K.box(80, .14, .12, std({ color: '#8f97a3', metalness: .9, roughness: .3 }), 0, .05, z); K.box(80, .35, 2.4, K.snowM, 0, 0, -5.6);
    for (const x of [-3.9, 3.9, -9.5, 9.5, -15, 15]) K.lamp(x, -5.4, 4.9);
    for (const [x, z] of [[-13, -3], [12.6, -3.2]]) K.fir(x, z, 5.5);
  } },
  // 港
  { ...NIGHT, fog: ['#22304e', 40, 170], pts: [['#ffb765', 60, -5, 4, -6], ['#ffb765', 60, 5, 4, -6], ['#cfe0ff', 200, -5, 14, -32]], make(K) {
    K.sky('#050a18', '#1a2d55', '#5b6582', { moon: [-13, 34], cloud: 80 }); K.snowfield(-7.2);
    const sea = tex(1024, 1024, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3c4c70'); q.addColorStop(.4, '#152544'); q.addColorStop(1, '#0a1428'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) { const t = rnd(), y = t * h, l = 4 + t * 40; g.fillStyle = rnd() < .5 ? `rgba(120,150,205,${rnd(.22, .03)})` : `rgba(3,8,20,${rnd(.4, .08)})`; g.beginPath(); g.ellipse(rnd(w), y, l, .6 + t * 2, 0, 0, 7); g.fill(); }
      const streak = (x, c, wd, a) => { for (let i = 0; i < 260; i++) { const t = rnd() ** .8, y = t * h; g.fillStyle = `rgba(${c},${rnd(a, a * .2)})`; g.beginPath(); g.ellipse(x + rnd(wd, -wd) * (.4 + t), y, rnd(5 + t * 20, 2), .7 + t * 1.8, 0, 0, 7); g.fill(); } };
      streak(w * .4, '225,232,255', 26, .75); for (let i = 0; i < 16; i++) streak(rnd(w), pick(['255,190,105', '255,150,85', '255,220,160', '130,185,255']), 6, .3); });
    K.add(new THREE.PlaneGeometry(130, 88), std({ map: sea, roughness: .3, metalness: .25, emissive: '#fff', emissiveMap: sea, emissiveIntensity: .32 }), 0, -1.1, -51, { r: [-1.57, 0, 0], flat: 1 });
    // 岸壁
    K.box(90, 1.4, .9, std({ map: T.plaster('#6d7079', 30, 1) }), 0, -1.35, -7.4); K.box(90, .22, 1.1, K.snowM, 0, .02, -7.4); for (let x = -15; x <= 15; x += 3.75) { if (Math.abs(x) < 1) continue; K.cyl(.24, .3, .65, K.iron, x, .1, -6.6); K.cyl(.36, .36, .16, K.snowM, x, .75, -6.6); }
    // 灯台
    const X = 4.2, Zl = -26, red = std({ color: '#b3202c', roughness: .5 }), wh = std({ map: T.plaster('#e6e3da', 3, 1) }); K.ball(4.6, std({ color: '#2f3540', roughness: 1, flatShading: true }), X, -1.6, Zl, { s: [1.6, .6, 1] }); K.ball(4, K.snowM, X, -.75, Zl, { s: [1.4, .5, .9] });
    for (let i = 0; i < 5; i++) K.cyl(1.25 - (i + 1) * .1, 1.25 - i * .1, 2.3, i % 2 ? red : wh, X, 1 + i * 2.3, Zl, { n: 32 }); K.cyl(1.25, 1.25, .2, K.iron, X, 12.5, Zl); K.cyl(.6, .6, 1.3, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9b0').multiplyScalar(2.2) }), X, 12.7, Zl, { flat: 1 }); K.add(new THREE.ConeGeometry(1, 1.1, 24), red, X, 14.55, Zl); K.lights([V(X, 13.3, Zl + 1)], ['#ffdf9a'], 13, 1);
    for (const k of [-1, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, k * 40, 5.5, -6, k * 40, -1.5, -6], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([.34, .3, .2, 0, 0, 0, 0, 0, 0], 3)); K.add(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), X, 13.3, Zl, { flat: 1 }); }
    // 漁船・ヨット
    const boat = (x, z, s, col, sail) => { const g = new THREE.Group(); g.position.set(x, -1, z); g.scale.setScalar(s); g.rotation.y = rnd(.3, -.3); K.root.add(g); const h = new THREE.Shape(); h.moveTo(-3, 1.5); h.lineTo(3.5, 1.8); h.quadraticCurveTo(2.7, .1, 1.7, 0); h.lineTo(-2.5, 0); h.closePath(); const e = new THREE.ExtrudeGeometry(h, { depth: 1.5, bevelEnabled: true, bevelSize: .25, bevelThickness: .4, bevelSegments: 4 }); e.translate(0, 0, -.75); K.add(e, std({ color: col, roughness: .35 }), 0, 0, 0, { to: g }); K.box(5.6, .1, 1.7, K.snowM, 0, 1.6, 0, { to: g }); K.box(1.9, 1.3, 1.3, std({ color: '#e8e3d8' }), -.9, 1.7, 0, { to: g }); K.box(1.5, .5, 1.34, new THREE.MeshBasicMaterial({ color: '#ffc873' }), -.9, 2.25, 0, { to: g, flat: 1 }); K.box(2.2, .16, 1.6, K.snowM, -.9, 3, 0, { to: g }); K.cyl(.05, .07, sail, K.iron, .7, 1.6, 0, { to: g }); g.updateMatrixWorld(); const w = p => g.localToWorld(p), top = V(.7, 1.6 + sail, 0); K.swag(w(top.clone()), w(V(3.6, 1.9, 0)), .1, 16, FAIRY, .55); K.swag(w(top.clone()), w(V(-3, 1.8, 0)), .1, 16, FAIRY, .55); };
    boat(-4.3, -12, 1, '#1d4470', 7.5); boat(6.2, -13, .95, '#8d2430', 6.5); boat(-13, -14, 1.1, '#26543f', 8); boat(14, -16, 1.15, '#d7d2c6', 8.5); boat(-9.5, -28, 1.1, '#6b2a30', 8);
    // 対岸の街明かりとクレーン
    const p = []; for (let i = 0; i < 320; i++) p.push(V(rnd(60, -60), rnd() ** 3 * 5 + .2, -88 + rnd(4))); K.lights(p, ['#ffc37a', '#ffdca8', '#ff9c66', '#a9c8ff'], .95, 1.3);
    for (const x of [-26, -20, 22, 29]) { const m = std({ color: '#5c3a34' }); K.box(.7, 15, .7, m, x, -1, -62); K.box(.7, 15, .7, m, x + 4, -1, -62); K.box(17, .8, .9, m, x - 1, 14, -62); K.box(2, 2, 2, m, x + 3, 12, -62); K.lights([V(x - 9, 15, -61), V(x + 2, 15.6, -61)], ['#ff5040'], 1.6); }
    for (const x of [-3.9, 3.9, -10.5, 10.5]) K.lamp(x, -5.6, 5);
  } },
  // 遊園地
  { ...NIGHT, pts: [['#ff9a5a', 110, -5, 4, -8], ['#ff8ab0', 80, 6, 4, -9], ['#ffd08a', 160, 0, 10, -17]], make(K) {
    K.sky('#0a0a1f', '#2a2750', '#6a4a62', { cc: '140,110,150' }); K.snowfield();
    // 観覧車
    const cy = 11.5, R = 8.4, Z = -24, wh = std({ color: '#d5dbe6', metalness: .5, roughness: .35 }); for (const z of [Z - .9, Z + .9]) { K.add(new THREE.TorusGeometry(R, .13, 8, 90), wh, 0, cy, z); K.add(new THREE.TorusGeometry(R * .72, .07, 6, 80), wh, 0, cy, z); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; K.box(.09, R, .09, wh, 0, 0, 0, { r: [0, 0, -a] }).position.set(Math.sin(a) * R / 2, cy + Math.cos(a) * R / 2, z); } }
    K.cyl(.6, .6, 3, wh, 0, cy - 1.5, Z, { r: [1.57, 0, 0] }); for (const k of [-1, 1]) for (const z of [Z - 1.8, Z + 1.8]) K.cyl(.2, .3, 12.4, wh, 0, 0, 0, { r: [0, 0, k * .37] }).position.set(k * 2.2, cy / 2, z);
    const rim = [], sp = []; for (let i = 0; i < 100; i++) { const a = i / 100 * 6.283; rim.push(V(Math.sin(a) * R, cy + Math.cos(a) * R, Z + 1.1)); } for (let i = 0; i < 16; i++) for (let k = 2; k < 12; k++) { const a = i / 16 * 6.283, q = k / 12 * R; sp.push(V(Math.sin(a) * q, cy + Math.cos(a) * q, Z + 1.1)); }
    K.lights(rim, ['#ffd08a', '#ffd08a', '#ff6c8c'], .75); K.lights(sp, ['#ff7a9c', '#ffd08a', '#74c6ff', '#ffd08a', '#a98bff'], .5, 1.7);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .196, x = Math.sin(a) * R, y = cy + Math.cos(a) * R, c = ['#c42f3a', '#e0a02e', '#2f78b5', '#3a8f5c'][i % 4]; K.cyl(.62, .5, .75, std({ color: c, roughness: .35 }), x, y - 1.5, Z); K.cyl(.56, .56, .5, new THREE.MeshBasicMaterial({ color: '#ffcf86' }), x, y - .75, Z, { flat: 1 }); K.add(new THREE.ConeGeometry(.75, .45, 18), std({ color: c }), x, y, Z); }
    // メリーゴーラウンド
    const car = (X, Zc, s) => { const g = new THREE.Group(); g.position.set(X, 0, Zc); g.scale.setScalar(s); K.root.add(g); const st = tex(512, 64, c => { for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#efe3cc' : '#a51f30'; c.fillRect(i * 21.33, 0, 22, 64); } }); K.cyl(3.4, 3.5, .5, std({ color: '#7c2430' }), 0, 0, 0, { to: g, n: 40 }); K.add(new THREE.ConeGeometry(3.8, 1.9, 40, 1, true), std({ map: st, side: THREE.DoubleSide }), 0, 5.75, 0, { to: g }); K.cyl(3.8, 3.8, .7, std({ map: st, side: THREE.DoubleSide }), 0, 4.15, 0, { to: g, n: 40 }); K.cyl(1, 1, 4, std({ color: '#e0b35c', metalness: .6, roughness: .3, emissive: '#7a4310' }), 0, .4, 0, { to: g }); K.ball(.3, K.gold, 0, 6.9, 0, { to: g });
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, x = Math.sin(a) * 2.6, z = Math.cos(a) * 2.6, y = 1.5 + (i % 2) * .5; K.cyl(.045, .045, 3.8, K.gold, x, .4, z, { to: g }); const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = a; g.add(h); const m = std({ color: ['#f3ede0', '#5a3a28', '#d9c39a'][i % 3], roughness: .4 }); K.add(new THREE.CapsuleGeometry(.24, .7, 6, 14), m, 0, 0, 0, { to: h, r: [0, 0, 1.57] }); K.add(new THREE.CapsuleGeometry(.12, .5, 6, 10), m, .52, .36, 0, { to: h, r: [0, 0, -.5] }); K.add(new THREE.CapsuleGeometry(.1, .24, 6, 10), m, .78, .58, 0, { to: h, r: [0, 0, 1.1] }); for (const [lx, r] of [[-.35, .4], [-.25, -.5], [.35, .7], [.45, -.2]]) K.add(new THREE.CapsuleGeometry(.055, .5, 4, 8), m, lx, -.42, r > 0 ? .1 : -.1, { to: h, r: [0, 0, r] }); K.box(.4, .1, .42, std({ color: '#b3202c' }), 0, .18, 0, { to: h }); }
      g.updateMatrixWorld(); const p = []; for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283; p.push(g.localToWorld(V(Math.sin(a) * 3.85, 4.1, Math.cos(a) * 3.85)), g.localToWorld(V(Math.sin(a) * 3.85, 4.9, Math.cos(a) * 3.85))); } K.lights(p, ['#ffdb9c'], .42); };
    car(-5.6, -11, 1); car(17, -20, 1.2);
    // コースターと屋台
    const cu = new THREE.CatmullRomCurve3([[-34, 3, -40], [-24, 15, -40], [-16, 4, -38], [-9, 11, -40], [0, 3, -42], [10, 13, -40], [18, 17, -40], [25, 4, -38], [36, 9, -42]].map(p => V(...p))); for (const o of [0, .8]) K.add(new THREE.TubeGeometry(cu, 140, .12, 5), std({ color: '#b03a46', metalness: .4 }), 0, o * .1, o, { flat: 1 }); for (let i = 0; i <= 56; i++) { const p = cu.getPoint(i / 56); K.cyl(.07, .07, p.y, wh, p.x, 0, p.z, { n: 6 }); } K.lights(cu.getPoints(170), ['#8fb8ff', '#ff86b0'], .6, 1.4);
    for (const [x, z, c] of [[5.4, -10.5, '#1f5f8c'], [10.6, -11.5, '#a51f30'], [-13, -12, '#2f7a4c']]) { const st = tex(256, 64, g => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#f0e6d2' : c; g.fillRect(i * 21.4, 0, 22, 64); } }), m = std({ map: st }); K.box(4, 1.3, 2.4, m, x, 0, z); K.box(3.8, 1.7, .1, new THREE.MeshBasicMaterial({ color: '#e99a4a' }), x, 1.3, z - .9, { flat: 1 }); for (const k of [-1, 1]) K.cyl(.07, .07, 3.4, wh, x + k * 1.9, 0, z + 1.1); K.add(new THREE.ConeGeometry(3.2, 1.9, 4, 1), m, x, 4.1, z, { r: [0, Math.PI / 4, 0] }); for (let i = 0; i < 12; i++) K.ball(.2, std({ color: pick(['#d8a35a', '#b5323c', '#e9dcc2', '#5a8f4a']) }), x - 1.7 + i * .31, 1.5, z + .6); K.lights(Array.from({ length: 16 }, (_, i) => V(x - 2.2 + i * .29, 3.2, z + 2.25)), FAIRY, .5); }
    for (const x of [-3.7, 3.7, -9.4, 9.4]) K.lamp(x, -5.2);
  } },
  // 町の広場:教会、木組みの家、クリスマス市
  { ...NIGHT, pts: [['#ffb566', 100, -6, 3.5, -8], ['#ffb566', 100, 6, 3.5, -8], ['#ffc98a', 120, 0, 7, -14]], make(K) {
    K.sky('#070d1d', '#1b2a4c', '#5a5468'); K.snowfield();
    const W = ['#c9b48e', '#b98a68', '#a9b0a2', '#c2a27a', '#b5735c', '#d3c4a4'];
    [[-22, 5.6], [-16.2, 5.6], [-10.4, 5.4], [6.2, 5.2], [11.8, 5.6], [17.6, 5.6], [23.4, 5.6]].forEach(([x, w], i) => K.house(x, -15 - Math.abs(x) * -.12, w, 7.6 + (i * 37 % 20) / 10, 6, { cols: 3, rows: 3, timber: i % 3 !== 1, wall: W[i % 6], shop: ['#3d2a1f', '#23483c', '#6e2028'][i % 3], gable: 3.4 + (i % 2) * .7, ry: -x * .012 }));
    // 教会
    const st = std({ map: T.brick([30, 9, 48], 2, 5), bumpMap: T.brick([30, 9, 48], 2, 5), bumpScale: 1.5 }); K.house(.4, -24, 9, 9, 12, { cols: 3, rows: 1, arch: 1, wall: '#8d877c', gable: 5, lit: 1, string: 0 }); K.box(4.2, 15, 4.2, st, -3.7, 0, -18.5); K.box(4.6, .4, 4.6, std({ color: '#b9b2a4' }), -3.7, 11, -18.5); K.box(4.7, .4, 4.7, K.snowM, -3.7, 15, -18.5); K.add(new THREE.ConeGeometry(3.05, 9, 4), std({ map: T.snow(2, 2), color: '#8fa0b8' }), -3.7, 19.8, -18.5, { r: [0, Math.PI / 4, 0] }); K.box(.12, 1.5, .12, K.gold, -3.7, 24.2, -18.5); K.box(.8, .12, .12, K.gold, -3.7, 25, -18.5);
    for (const y of [7.4, 12.2]) { const s = new THREE.Shape(); s.moveTo(-.55, 0); s.lineTo(-.55, 1.5); s.absarc(0, 1.5, .55, Math.PI, 0, true); s.lineTo(.55, 0); K.add(new THREE.ShapeGeometry(s, 20), new THREE.MeshBasicMaterial({ color: '#ffb95e' }), -3.7, y, -16.38, { flat: 1 }); K.lights([V(-3.7, y + 1, -16.2)], ['#ff9f45'], 3.4, .5); }
    // 市の屋台
    const wood = std({ map: T.wood(24, 28, 2, 1, 6) }); for (const [x, z, r] of [[-5.3, -8, .25], [5.3, -8, -.25], [-10.6, -6.4, .4], [10.6, -6.4, -.4], [-15.6, -4, .6], [15.6, -4, -.6]]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; K.root.add(g); K.box(4, 1.25, 1.7, wood, 0, 0, .3, { to: g }); K.box(4, 3.1, .12, new THREE.MeshStandardMaterial({ map: T.wood(26, 34, 2, 1, 7), emissive: '#d9822e', emissiveIntensity: .45 }), 0, 0, -1, { to: g }); for (const k of [-1, 1]) { K.box(.16, 3.2, .16, wood, k * 1.95, 0, 1.1, { to: g }); K.box(.1, 3.1, 2, wood, k * 1.98, 0, 0, { to: g }); } K.roof(2.9 * 1.15, 1.3, 4.5, 0, 3.1, .1, g).rotation.y = Math.PI / 2; for (let i = 0; i < 16; i++) K.ball(rnd(.2, .11), std({ color: pick(['#b3202c', '#d9a03a', '#e8dcc4', '#2f6b48', '#8a5a34']), roughness: .35 }), -1.75 + i * .233, 1.42, .7 + rnd(.3), { to: g }); g.updateMatrixWorld(); K.lights(Array.from({ length: 18 }, (_, i) => g.localToWorld(V(-2.2 + i * .26, 3.05 - Math.abs(Math.sin(i / 17 * 9.42)) * .22, 1.62))), FAIRY, .45); }
    for (const x of [-3.5, 3.5, -8.2, 8.2, -13, 13]) K.lamp(x, -4.6 - Math.abs(x) * .05);
    K.swag(V(-14, 9, -9), V(-3.7, 11, -16), 1.8, 34, ['#ffd28c'], .6); K.swag(V(-3.7, 11, -16), V(7, 8.6, -11.5), 1.8, 34, ['#ffd28c'], .6); K.swag(V(7, 8.6, -11.5), V(18, 9, -9), 1.6, 30, ['#ffd28c'], .6);
    K.fir(-20, -5, 7); K.fir(20, -5, 7);
  } },
];

export function createPlace(i, env) {
  seed = 1000 + i * 7919;
  const p = PLACES[i], s = new THREE.Scene(), K = kit(s); K.root = s;
  s.environment = env; s.environmentIntensity = p.indoor ? .35 : .3;
  if (p.fog) { s.fog = new THREE.Fog(...p.fog); s.background = new THREE.Color(p.fog[0]); } else s.background = new THREE.Color('#2a1812');
  s.add(new THREE.HemisphereLight(...p.hemi));
  const [c, k, x, y, z] = p.key, d = new THREE.DirectionalLight(c, k); d.position.set(x, y, z); d.target.position.set(0, 2, -9); d.castShadow = true; d.shadow.mapSize.setScalar(2048); Object.assign(d.shadow.camera, { left: -24, right: 24, top: 22, bottom: -14, near: 1, far: 80 }); d.shadow.bias = -.001; d.shadow.normalBias = .05; s.add(d, d.target);
  for (const [c, k, ...q] of p.pts) { const l = new THREE.PointLight(c, k, 0, 2); l.position.set(...q); s.add(l); }
  p.make(K);
  return { scene: s, indoor: !!p.indoor, tint: p.tree, dispose() { const seen = new Set(); s.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); for (const k of ['map', 'emissiveMap', 'bumpMap']) m[k] && m[k].dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); if (o.shadow) o.shadow.dispose(); }); K.glow.dispose(); K.snowM.dispose(); K.snowM.map.dispose(); K.iron.dispose(); K.gold.dispose(); } };
}
