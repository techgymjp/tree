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

// もみの小枝1本:軸のまわりに針葉が密に並ぶ。frost は霜雪の付いたもの
function shootTexture(size, frost) {
  const t = new THREE.CanvasTexture(canvas(size / 2, size * 2, (g, W, H) => {
    g.lineCap = 'round';
    const needle = (y, k, front) => {
      const v = 1 - y, len = W * .47 * Math.min(1, .55 + v * 3) * Math.min(1, .35 + (1 - v) * 3.2) * rnd(1.05, .82), a = rnd(1.05, .7) * (1 - v * .35);
      const x0 = W / 2, y0 = y * H, x1 = x0 + k * Math.sin(a) * len, y1 = y0 - Math.cos(a) * len * 1.1;
      const l = front ? rnd(40, 25) : rnd(24, 13), white = frost && rnd() < (front ? .5 : .2);
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `hsl(128 34% ${l * .6}%)`); gr.addColorStop(.6, white ? `hsl(200 22% ${rnd(86, 66)}%)` : `hsl(${rnd(138, 112)} ${rnd(40, 26)}% ${l}%)`); gr.addColorStop(1, white ? '#f1f7fb' : `hsl(98 32% ${l * 1.25}%)`);
      g.strokeStyle = gr; g.lineWidth = W * rnd(.05, .036); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + (x1 - x0) * .6, y0 + (y1 - y0) * .35, x1, y1); g.stroke();
    };
    const n = Math.round(H / (W * .055));
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) needle(.99 - i / n * .92, k, false);
    g.strokeStyle = '#4d3820'; g.lineWidth = W * .06; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, H * .08); g.stroke();
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) needle(.99 - i / n * .92, k * rnd(1, .55), true);
  }));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 枝1本分:垂れた主軸から小枝が左右に出る。1本ずつ立体なので影と奥行きが出る
function boughGeometry(twigs, shape) {
  const pos = [], uv = [], nor = [], idx = [];
  const spine = z => new THREE.Vector3(0, -.62 * z ** 1.25 + .2 * z ** 4, z);
  const A = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3();
  const strip = (from, dir, len, wid, sag) => {
    for (const roll of [.5, -.7]) {
      const b = pos.length / 3; A.copy(dir).normalize(); U.set(0, 1, 0); W.crossVectors(U, A).normalize(); U.crossVectors(A, W);
      const w = W.clone().multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll)), n = U.clone().multiplyScalar(Math.cos(roll)).addScaledVector(W, -Math.sin(roll));
      for (let i = 0; i <= 2; i++) { const s = i / 2, p = from.clone().addScaledVector(A, len * s); p.y -= sag * s * s; for (const k of [-1, 1]) { pos.push(p.x + w.x * k * wid, p.y + w.y * k * wid, p.z + w.z * k * wid); uv.push((k + 1) / 2, s); nor.push(n.x * .8 + A.x * .3, n.y * .8 + .35, n.z * .8 + .45); } }
      for (let i = 0; i < 2; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  };
  for (let i = 0; i < 3; i++) { const a = spine(i / 3 * .95), b = spine((i + 1) / 3); strip(a, b.clone().sub(a), a.distanceTo(b) * 1.12, .085, 0); }
  for (let i = 0; i < twigs; i++) {
    const z = .16 + .76 * i / twigs, k = i % 2 ? 1 : -1, a = rnd(1.05, .75) - z * .25, up = rnd(.12, -.22);
    strip(spine(z), new THREE.Vector3(k * Math.sin(a), up - .34 * z, Math.cos(a)), (.52 * (1 - z) + .17) * rnd(1.12, .85) * shape, rnd(.088, .07), rnd(.09, .03));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); return g;
}
// 映り込み用の夜景(ガラス玉・電球・星に使う)
export function nightEnvironment(renderer) {
  const s = new THREE.Scene(), add = (geo, c, k, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color('#0b1626');
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshBasicMaterial({ color: '#53657c' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -5; s.add(floor);
  add(new THREE.PlaneGeometry(5, 7), '#fff0d8', 9, -8, 7, 9); add(new THREE.PlaneGeometry(2, 5), '#bcd6ff', 5, 10, 5, 3);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; add(new THREE.CircleGeometry(.45, 10), ['#ffb45e', '#ffd9a0', '#ff6b52', '#7fb8ff'][i % 4], 7, Math.sin(a) * 14, -2.5 + (i * 7 % 5) * .8, Math.cos(a) * 14); }
  const g = new THREE.PMREMGenerator(renderer), tex = g.fromScene(s, .02, .1, 60).texture; g.dispose(); return tex;
}
export function glowTexture() {
  const t = new THREE.CanvasTexture(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
  t.colorSpace = THREE.SRGBColorSpace; return t;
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
  const core = new THREE.Mesh(new THREE.ConeGeometry(1.35, 6.4, 14, 1, false), new THREE.MeshBasicMaterial({ color: '#030a06' })); core.position.y = 4.6; root.add(core);

  // 枝
  const list = [], rows = lite ? 21 : 27;
  for (let i = 0; i < rows; i++) {
    const t = (i / (rows - 1)) ** .92, tip = BASE - .15 + t * (TOP - BASE - .3), R = Math.max(.3, radius(tip)), n = Math.round((lite ? 7 : 8) + R * (lite ? 6 : 8));
    for (let k = 0; k < n; k++) for (const inner of k % 2 ? [0] : [0, 1]) {
      const L = R * (inner ? .74 : rnd(1.12, .9)), a = (k + (i % 2) * .5 + rnd(.45, -.1)) / n * Math.PI * 2;
      list.push({ y: tip + L * .42 + inner * .14 + rnd(.07, -.07), a, L, w: Math.max(.5, Math.min(2.1, L * .95)) * rnd(1.12, .9), tilt: rnd(.12, -.14), shade: rnd(1.18, .78) });
    }
  }
  const geos = [boughGeometry(lite ? 11 : 16, 1), boughGeometry(lite ? 11 : 16, .9)], mats = [0, 1].map(frost => {
    const m = new THREE.MeshLambertMaterial({ map: shootTexture(lite ? 128 : 256, frost), alphaTest: .42, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      // 幹に近いほど光が届かず暗い(遮蔽)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOcc;').replace('#include <project_vertex>', `#include <project_vertex>
        vec3 op = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
        vOcc = mix( .1, 1.0, smoothstep( .42, 1.0, length( op.xz ) / max( .25, ${(2.75 / (TOP - BASE)).toFixed(4)} * ( ${TOP.toFixed(2)} - op.y ) ) ) );`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOcc;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'outgoingLight *= vOcc;\n#include <opaque_fragment>');
    };
    return m;
  });
  for (let v = 0; v < 4; v++) {
    const items = list.filter((_, i) => [0, 1, 0, 1, 0, 2, 1, 0, 1, 3][i * 7 % 10] === v), m = new THREE.InstancedMesh(geos[v % 2], mats[v >> 1], items.length);
    items.forEach((b, i) => { set(m, i, 0, b.y, 0, b.tilt, b.a, 0, b.w, b.L, b.L); m.setColorAt(i, C.setRGB(b.shade, b.shade, b.shade * .97)); });
    m.castShadow = m.receiveShadow = true; root.add(m);
  }
  // 先端の新芽
  const tipM = new THREE.InstancedMesh(geos[0], mats[0], 7);
  for (let i = 0; i < 7; i++) { set(tipM, i, 0, TOP - .62 + i * .05, 0, i < 2 ? -1.35 : -.5, i * 2.4, 0, .5, .5, i < 2 ? .62 : .42); tipM.setColorAt(i, C.set('#fff')); }
  root.add(tipM);

  // 星
  const starMat = new THREE.MeshStandardMaterial({ color: '#d9a21b', metalness: .85, roughness: .24, emissive: '#ff9d00', emissiveIntensity: 0, flatShading: true });
  const star = new THREE.Mesh(starGeometry(), starMat); star.position.y = TOP + .42; star.castShadow = true; root.add(star);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, .42, 14), new THREE.MeshStandardMaterial({ color: '#c8921c', metalness: .9, roughness: .3 })); socket.position.y = TOP - .1; root.add(socket);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd46a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); starGlow.scale.setScalar(3.4); starGlow.position.y = star.position.y; root.add(starGlow);

  // オーナメント:黄金角で樹冠全体に散らす
  const spots = [];
  for (let i = 0; i < 74; i++) {
    const u = (i + .5) / 74, y = BASE + .25 + (1 - Math.sqrt(1 - u * .95)) * (TOP - BASE - .9), a = i * 2.39996, r = radius(y) + .05;
    spots.push({ x: Math.sin(a) * r, y: y - .1, z: Math.cos(a) * r, a, front: Math.cos(a) > .1, kind: i % 5 === 4 ? 'cane' : 'ball', s: rnd(.24, .16), order: rnd() });
  }
  spots.sort((a, b) => a.order - b.order);
  const balls = spots.filter(s => s.kind === 'ball'), canes = spots.filter(s => s.kind === 'cane');
  const COL = ['#b5071c', '#e09a18', '#d9dce0', '#0b4fa0', '#b5071c', '#c79a4a'];
  const ballM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, lite ? 14 : 22, lite ? 10 : 16), new THREE.MeshPhysicalMaterial({ metalness: .55, roughness: .16, clearcoat: lite ? 0 : 1, clearcoatRoughness: .04 }), balls.length);
  const capM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.24, .27, .3, 10), new THREE.MeshStandardMaterial({ color: '#e6b850', metalness: .95, roughness: .3 }), balls.length);
  balls.forEach((_, i) => ballM.setColorAt(i, C.set(COL[i % COL.length])));
  class Cane extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { return t < .6 ? o.set(0, -.5 + t * 1.25, 0) : (t = (t - .6) / .4 * Math.PI, o.set(.17 - Math.cos(t) * .17, .25 + Math.sin(t) * .19, 0)); } }
  const stripe = new THREE.CanvasTexture(canvas(64, 32, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#d5172f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 32); g.fill(); }));
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(9, 1); stripe.colorSpace = THREE.SRGBColorSpace;
  const caneM = new THREE.InstancedMesh(new THREE.TubeGeometry(new Cane(), 18, .055, 7), new THREE.MeshStandardMaterial({ map: stripe, roughness: .25 }), canes.length);
  // 金のビーズガーランドと小さな電球(らせん状に一周)
  const beads = lite ? 170 : 300, fairy = lite ? 90 : 150;
  const beadM = new THREE.InstancedMesh(new THREE.SphereGeometry(.052, 7, 5), new THREE.MeshStandardMaterial({ color: '#f0b93a', metalness: .95, roughness: .22 }), beads);
  const spiral = (i, n, turns, ph, sag, w) => { const u = i / n, y = BASE + .35 + (1 - Math.sqrt(1 - u * .96)) * (TOP - BASE - .7), a = u * turns * 6.283 + ph, r = radius(y) + .06; return [Math.sin(a) * r, y - Math.abs(Math.sin(a * w)) * sag, Math.cos(a) * r]; };
  for (let i = 0; i < beads; i++) set(beadM, i, ...spiral(i, beads, 6, 0, .2, 3), 0, 0, 0, 1);
  const fp = [], fc = [], FC = ['#ffe08a', '#ff6a5e', '#6fd0ff', '#8dff9a'];
  for (let i = 0; i < fairy; i++) { fp.push(...spiral(i, fairy, 7, 2, .14, 4)); C.set(FC[i % 4]); fc.push(C.r, C.g, C.b); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  const fairyM = new THREE.Points(fg, new THREE.PointsMaterial({ size: 1.3, map: starGlow.material.map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  for (const m of [ballM, caneM]) m.castShadow = m.receiveShadow = true;
  root.add(ballM, capM, caneM, beadM, fairyM);

  // プレゼント
  const gifts = [[-1.5, 1.15, .85, .6, '#c71f37', '#ffd45c', .3], [1.35, 1.3, .7, .85, '#1f6fb2', '#fff2d6', -.35], [-.45, 1.75, .6, .45, '#f2ead8', '#c71f37', -.1], [.6, 1.7, .5, .35, '#7b2d8e', '#ffd45c', .5], [-2.1, .2, .7, .8, '#1c8a5a', '#fff2d6', .1], [2.1, .1, .75, .5, '#e07b1a', '#fff2d6', .2]].map(([x, z, w, h, a, b, r]) => {
    const g = new THREE.Group(), box = (sx, sy, sz, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshStandardMaterial({ color: c, roughness: c === b ? .28 : .5, metalness: c === b ? .3 : 0 })); m.castShadow = m.receiveShadow = true; m.position.y = y; g.add(m); return m; };
    box(w, h, w, a, h / 2); box(w * 1.06, h * .2, w * 1.06, a, h * .92); box(w * .17, h * 1.06, w * 1.08, b, h * .52); box(w * 1.08, h * 1.06, w * .17, b, h * .52);
    for (const k of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(w * .15, w * .045, 8, 18), new THREE.MeshStandardMaterial({ color: b, roughness: .28, metalness: .3 })); t.position.set(k * w * .14, h * 1.1, 0); t.scale.y = .7; t.rotation.z = k * .4; g.add(t); }
    g.position.set(x, 0, z); g.rotation.y = r; root.add(g); return g;
  });

  // 足元の影と、灯りの照り返し
  const flat = (r, m, y) => { const q = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), m); q.position.y = y; root.add(q); return q; };
  const catcher = flat(9, new THREE.ShadowMaterial({ opacity: .4, depthWrite: false }), .045); catcher.receiveShadow = true; catcher.renderOrder = -3;
  flat(3.4, new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#05070d', transparent: true, opacity: .8, depthWrite: false }), .05).renderOrder = -2;
  const pool = flat(6, new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffae5c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), .055); pool.renderOrder = -1;
  const setPlace = (tint, indoor) => { hemi.color.set(tint[0]); hemi.groundColor.set(tint[1]); moon.color.set(indoor ? '#ffdcae' : '#fff0dc'); };

  const hemi = new THREE.HemisphereLight('#9dbbe6', '#5b6678', 1.1), fill = new THREE.DirectionalLight('#cfdcff', .5), moon = new THREE.DirectionalLight('#ffeed6', 3);
  fill.position.set(5, 3, 9);
  // 主光源はツリーと一緒に回す = 影を作り直さずに済む
  moon.position.set(-5.5, 11, 8.5); moon.target.position.set(0, 3.6, 0); moon.castShadow = true;
  moon.shadow.mapSize.setScalar(lite ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -4.6, right: 4.6, top: 5.6, bottom: -5, near: 2, far: 26 });
  moon.shadow.bias = -.0012; moon.shadow.normalBias = .03; moon.shadow.radius = 3; root.add(moon, moon.target);
  // 点いた電飾が枝葉と雪を照らす
  const spill = Array.from({ length: lite ? 3 : 5 }, () => { const p = new THREE.PointLight('#fff', 0, 5.5, 1.7); root.add(p); return p; });
  const glowSpots = [[0, 2.2, 3.3], [-1.6, 4.4, 2], [1.4, 5.4, 1.7], [2.6, 2, -1.6], [-2.4, 2.4, -2]];

  // progress: 0〜1 点灯した割合 / full: 完成(正面の飾りと星も出す)/ lit: 点灯中の電飾 [{color, x, y, z}]
  function decorate(progress, full, lit = []) {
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
    starMat.emissiveIntensity = full ? .55 : 0; starMat.color.set(full ? '#ffc02e' : '#a98a4c');
    hemi.intensity = .8 + progress * .35; moon.intensity = 2.5 + progress * .7;
    pool.material.opacity = full ? .3 : progress * .25;
    spill.forEach((p, i) => {
      if (full && !lit.length) { p.color.set('#ffb765'); p.position.set(...glowSpots[i]); p.intensity = 5; }
      else if (lit[i]) { p.color.copy(lit[i].color).lerp(new THREE.Color('#ffd9a0'), .3); p.position.set(lit[i].x, lit[i].y, lit[i].z + .75); p.intensity = 8; }
      else p.intensity = 0;
    });
  }
  return { root, lights: [hemi, fill], decorate, setPlace };
}

/* ---------- パズル用の電球と部品 ---------- */
export function bulbParts() {
  const pts = [[0, .34], [.045, .325], [.1, .26], [.15, .16], [.165, .06], [.14, -.04], [.09, -.11]].map(p => new THREE.Vector2(...p));
  return {
    glass: new THREE.LatheGeometry(new THREE.SplineCurve(pts.reverse()).getPoints(18), 24),
    cap: new THREE.LatheGeometry([[.001, .1], [.05, .1], [.075, .085], ...[0, 1, 2, 3].flatMap(i => [[.1, .06 - i * .04], [.086, .04 - i * .04]]), [.11, -.1], [.1, -.12]].map(p => new THREE.Vector2(...p)).reverse(), 18),
    ring: new THREE.TorusGeometry(.24, .04, 8, 24),
    ice: new THREE.IcosahedronGeometry(.34, 1),
  };
}
