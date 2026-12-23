// 3Dのクリスマスツリー本体と飾り。すべてコードで生成する(画像・モデルファイルなし)。
import * as THREE from './vendor/three.module.min.js';

export const TOP = 8.5, BASE = 1.15;
// 高さ y での樹冠の半径
export const radius = y => 2.75 * (TOP - y) / (TOP - BASE);
// 正面から見た (x, y) を樹冠の表面へ持ち上げる
export const surface = (x, y, lift = .16) => {
  const r = Math.max(.12, radius(y)) + lift;
  return new THREE.Vector3(x, y, Math.sqrt(Math.max(.02, r * r - x * x)));
};
let seed = 20241224;
const rnd = (a = 1, b = 0) => { seed = seed * 16807 % 2147483647; return b + (a - b) * seed / 2147483647; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };

// もみの枝葉:軸から小枝が伸び、小枝に針葉が並ぶ
function frondTexture(size, snowy) {
  const c = canvas(size, size, (g, s) => {
    g.lineCap = 'round';
    const line = (x, y, a, l, w, col) => { g.strokeStyle = col; g.lineWidth = w * s; g.beginPath(); g.moveTo(x * s, y * s); g.lineTo((x + Math.sin(a) * l) * s, (y - Math.cos(a) * l) * s); g.stroke(); };
    const twig = (x, y, a, l) => {
      line(x, y, a, l, .009, '#5a4224');
      const n = Math.round(l * 100);
      for (let i = 0; i <= n; i++) {
        const t = i / n, px = x + Math.sin(a) * l * t, py = y - Math.cos(a) * l * t;
        for (const k of [-1, 1]) line(px, py, a + k * rnd(1.1, .65), rnd(.062, .045) * (1 - t * .35), .0085, `hsl(${rnd(158, 138)} ${rnd(48, 34)}% ${rnd(48, 27)}%)`);
      }
      line(x + Math.sin(a) * l, y - Math.cos(a) * l, a, .04, .009, 'hsl(140 42% 46%)');
      if (snowy) for (let i = 2; i < n; i += 2) if (rnd() < .6) { const t = i / n; g.fillStyle = `rgba(240,248,250,${rnd(.95, .75)})`; g.beginPath(); g.ellipse((x + Math.sin(a) * l * t) * s, (y - Math.cos(a) * l * t) * s, rnd(.02, .009) * s, .009 * s, a + 1.57, 0, 7); g.fill(); }
    };
    for (let i = 0; i < 9; i++) { const t = i / 9, y = .95 - t * .72, l = .42 * (1 - t * .72) * Math.min(1, .62 + t * 1.6); for (const k of [-1, 1]) twig(.5, y - (k > 0 ? .03 : 0), k * rnd(.98, .78), l); }
    twig(.5, .99, 0, .92);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// 枝1本分の形。根元から先へ垂れ、先端が少し持ち上がる
function boughGeometry() {
  const pos = [], uv = [], col = [], nor = [], idx = [], N = 5;
  for (const roll of [0, .75, -.75]) {
    const b = pos.length / 3;
    for (let i = 0; i <= N; i++) for (const k of [-1, 1]) {
      const z = i / N, y = -.62 * z ** 1.25 + .2 * z ** 4, w = k * .36;
      pos.push(w * Math.cos(roll), y + w * Math.sin(roll), z); uv.push((k + 1) / 2, z);
      const s = .3 + .7 * z; col.push(s, s, s);
      nor.push(k * .35 * Math.cos(roll), .62, .7);
    }
    for (let i = 0; i < N; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); return g;
}
export function glowTexture() {
  const t = new THREE.CanvasTexture(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
  t.colorSpace = THREE.SRGBColorSpace; return t;
}
// ガラス玉の映り込み(軽い matcap 方式)
function matcap(metal) {
  const t = new THREE.CanvasTexture(canvas(128, 128, g => {
    let r = g.createRadialGradient(46, 40, 4, 64, 64, 66); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#c4c4c4'); r.addColorStop(.75, metal ? '#5b5b5b' : '#777'); r.addColorStop(1, '#262626');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(42, 34, 13, 8, -.6, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,220,170,.5)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 50, .5, 1.7); g.stroke();
  })); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function starGeometry() {
  // 中央が盛り上がった立体の五角星
  const p = [], v = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .24 : .58; p.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
  for (let i = 0; i < 10; i++) { const a = p[i], b = p[(i + 1) % 10]; v.push(...a, ...b, 0, 0, .2, ...b, ...a, 0, 0, -.2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}

export function createTree(lite) {
  const root = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
  const set = (m, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), SC.set(sx, sy, sz)));

  // 幹
  const bark = new THREE.CanvasTexture(canvas(128, 256, (g, w, h) => { g.fillStyle = '#6a4a30'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.fillStyle = `hsl(${rnd(28, 18)} 35% ${rnd(38, 12)}%)`; g.fillRect(rnd(w), rnd(h), rnd(5, 1), rnd(36, 8)); } }));
  bark.colorSpace = THREE.SRGBColorSpace;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .3, 8.2, 12), new THREE.MeshLambertMaterial({ map: bark })); trunk.position.y = 4.1; root.add(trunk);
  // 奥の暗がり(すき間から背景が抜けないように)
  const core = new THREE.Mesh(new THREE.ConeGeometry(1.75, 6.7, 14, 1, false), new THREE.MeshLambertMaterial({ color: '#0b2a1e' })); core.position.y = 4.65; root.add(core);

  // 枝
  const geo = boughGeometry(), list = [];
  const rows = lite ? 19 : 25;
  for (let i = 0; i < rows; i++) {
    const t = (i / (rows - 1)) ** .92, tip = BASE - .15 + t * (TOP - BASE - .15), R = Math.max(.28, radius(tip)), n = Math.round((lite ? 6 : 7) + R * (lite ? 5.5 : 7));
    for (let k = 0; k < n; k++) for (const inner of k % 2 ? [0] : [0, 1]) {
      const L = R * (inner ? .72 : rnd(1.08, .92)), a = (k + (i % 2) * .5 + rnd(.3)) / n * Math.PI * 2;
      list.push({ y: tip + L * .42 + inner * .12, a, L, w: Math.max(.55, Math.min(1.55, L * .95)) * rnd(1.15, .9), tilt: rnd(.1, -.1), shade: (inner ? .55 : rnd(1.15, .8)) });
    }
  }
  const snowy = list.filter((_, i) => i % 4 === 0), plain = list.filter((_, i) => i % 4);
  for (const [items, sn] of [[plain, 0], [snowy, 1]]) {
    const mat = new THREE.MeshLambertMaterial({ map: frondTexture(lite ? 256 : 512, sn), alphaTest: .4, side: THREE.DoubleSide, vertexColors: true });
    // 裏面でも法線を反転させず、葉のかたまりとして柔らかく照らす
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'); };
    const m = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((b, i) => { set(m, i, 0, b.y, 0, b.tilt, b.a, 0, b.w, b.L, b.L); m.setColorAt(i, C.setRGB(b.shade, b.shade, b.shade * .97)); });
    root.add(m);
  }
  // 先端の新芽
  const tipG = new THREE.InstancedMesh(geo, root.children[2].material, 5); for (let i = 0; i < 5; i++) { set(tipG, i, 0, TOP - .55, 0, -1.25, i * 1.257, 0, .55, .3, .75); tipG.setColorAt(i, C.set('#fff')); } root.add(tipG);

  // 星
  const starMat = new THREE.MeshStandardMaterial({ color: '#d9a21b', metalness: .35, roughness: .35, emissive: '#ff9d00', emissiveIntensity: 0, flatShading: true });
  const star = new THREE.Mesh(starGeometry(), starMat); star.position.y = TOP + .42; root.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd46a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); starGlow.scale.setScalar(3.4); starGlow.position.y = star.position.y; root.add(starGlow);

  // オーナメント:黄金角で樹冠全体に散らす
  const spots = [];
  for (let i = 0; i < 74; i++) {
    const u = (i + .5) / 74, y = BASE + .25 + (1 - Math.sqrt(1 - u * .95)) * (TOP - BASE - .9), a = i * 2.39996, r = radius(y) + .05;
    spots.push({ x: Math.sin(a) * r, y: y - .1, z: Math.cos(a) * r, a, front: Math.cos(a) > .1, kind: i % 5 === 4 ? 'cane' : 'ball', s: rnd(.24, .16), order: rnd() });
  }
  spots.sort((a, b) => a.order - b.order);
  const balls = spots.filter(s => s.kind === 'ball'), canes = spots.filter(s => s.kind === 'cane');
  const COL = ['#e01f35', '#ffc22e', '#f4f1ea', '#1f86d6', '#c81e64', '#ff7a1f'];
  const ballM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, lite ? 14 : 22, lite ? 10 : 16), new THREE.MeshMatcapMaterial({ matcap: matcap(0) }), balls.length);
  const capM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.24, .27, .3, 10), new THREE.MeshMatcapMaterial({ matcap: matcap(1), color: '#ffd873' }), balls.length);
  balls.forEach((_, i) => ballM.setColorAt(i, C.set(COL[i % COL.length])));
  class Cane extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { return t < .6 ? o.set(0, -.5 + t * 1.25, 0) : (t = (t - .6) / .4 * Math.PI, o.set(.17 - Math.cos(t) * .17, .25 + Math.sin(t) * .19, 0)); } }
  const stripe = new THREE.CanvasTexture(canvas(64, 32, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#d5172f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 32); g.fill(); }));
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(9, 1); stripe.colorSpace = THREE.SRGBColorSpace;
  const caneM = new THREE.InstancedMesh(new THREE.TubeGeometry(new Cane(), 18, .055, 7), new THREE.MeshLambertMaterial({ map: stripe }), canes.length);
  // 金のビーズガーランドと小さな電球(らせん状に一周)
  const beads = lite ? 170 : 300, fairy = lite ? 90 : 150;
  const beadM = new THREE.InstancedMesh(new THREE.SphereGeometry(.052, 7, 5), new THREE.MeshMatcapMaterial({ matcap: ballM.material.matcap, color: '#ffcf4d' }), beads);
  const spiral = (i, n, turns, ph, sag, w) => { const u = i / n, y = BASE + .35 + (1 - Math.sqrt(1 - u * .96)) * (TOP - BASE - .7), a = u * turns * 6.283 + ph, r = radius(y) + .06; return [Math.sin(a) * r, y - Math.abs(Math.sin(a * w)) * sag, Math.cos(a) * r]; };
  for (let i = 0; i < beads; i++) set(beadM, i, ...spiral(i, beads, 6, 0, .2, 3), 0, 0, 0, 1);
  const fp = [], fc = [], FC = ['#ffe08a', '#ff6a5e', '#6fd0ff', '#8dff9a'];
  for (let i = 0; i < fairy; i++) { fp.push(...spiral(i, fairy, 7, 2, .14, 4)); C.set(FC[i % 4]); fc.push(C.r, C.g, C.b); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  const fairyM = new THREE.Points(fg, new THREE.PointsMaterial({ size: .42, map: starGlow.material.map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  root.add(ballM, capM, caneM, beadM, fairyM);

  // プレゼント
  const gifts = [[-1.5, 1.15, .85, .6, '#c71f37', '#ffd45c', .3], [1.35, 1.3, .7, .85, '#1f6fb2', '#fff2d6', -.35], [-.45, 1.75, .6, .45, '#f2ead8', '#c71f37', -.1], [.6, 1.7, .5, .35, '#7b2d8e', '#ffd45c', .5], [-2.1, .2, .7, .8, '#1c8a5a', '#fff2d6', .1], [2.1, .1, .75, .5, '#e07b1a', '#fff2d6', .2]].map(([x, z, w, h, a, b, r]) => {
    const g = new THREE.Group(), box = (sx, sy, sz, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshLambertMaterial({ color: c })); m.position.y = y; g.add(m); return m; };
    box(w, h, w, a, h / 2); box(w * 1.06, h * .2, w * 1.06, a, h * .92); box(w * .17, h * 1.06, w * 1.08, b, h * .52); box(w * 1.08, h * 1.06, w * .17, b, h * .52);
    for (const k of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(w * .15, w * .045, 6, 12), new THREE.MeshLambertMaterial({ color: b })); t.position.set(k * w * .14, h * 1.1, 0); t.scale.y = .7; t.rotation.z = k * .4; g.add(t); }
    g.position.set(x, 0, z); g.rotation.y = r; root.add(g); return g;
  });

  const hemi = new THREE.HemisphereLight('#cfe9ff', '#3a4a35', 1.1), moon = new THREE.DirectionalLight('#fff1d8', 2.2);
  moon.position.set(-4, 7, 8);
  const warm = new THREE.PointLight('#ffb84d', 0, 14, 1.4); warm.position.set(1.5, 3.5, 5);

  // progress: 0〜1 点灯した割合 / full: 完成(正面の飾りと星も出す)
  function decorate(progress, full) {
    const side = balls.filter(b => !b.front).length;
    let k = 0;
    balls.forEach((b, i) => {
      const on = full || (!b.front && k++ < side * progress), s = on ? b.s : 0;
      set(ballM, i, b.x, b.y, b.z, 0, 0, 0, s); set(capM, i, b.x, b.y + s * 1.08, b.z, 0, 0, 0, s);
    });
    k = 0;
    canes.forEach((b, i) => set(caneM, i, b.x, b.y, b.z, 0, b.a, .15, full || (!b.front && k++ < 5 * progress) ? .85 : 0));
    for (const m of [ballM, capM, caneM]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    beadM.visible = fairyM.visible = starGlow.visible = !!full;
    gifts.forEach((g, i) => g.visible = full || i < Math.round(progress * 5));
    starMat.emissiveIntensity = full ? .75 : 0; starMat.color.set(full ? '#ffc933' : '#93815a');
    hemi.intensity = 1.25 + progress * .7; moon.intensity = 2.3 + progress * .9; warm.intensity = full ? 22 : progress * 10;
  }
  return { root, lights: [hemi, moon, warm], decorate };
}

/* ---------- パズル用の電球と部品 ---------- */
export function bulbParts() {
  const pts = [[0, .34], [.045, .325], [.1, .26], [.15, .16], [.165, .06], [.14, -.04], [.09, -.11]].map(p => new THREE.Vector2(...p));
  return {
    glass: new THREE.LatheGeometry(pts.reverse(), 16),
    cap: new THREE.CylinderGeometry(.095, .105, .17, 12),
    ring: new THREE.TorusGeometry(.24, .04, 8, 24),
    ice: new THREE.IcosahedronGeometry(.34, 1),
  };
}
