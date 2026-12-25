import * as THREE from './vendor/three.module.min.js';
import { createTree, bulbParts, glowTexture, nightEnvironment, surface, radius, TOP, BASE } from './tree3d.js?v=2';
import { createPlace } from './scenes.js?v=2';

const $ = id => document.getElementById(id);
// スマホは描画を軽くする(降雪なし・解像度を抑える)。PC操作の説明も出さない。
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); // Androidアプリで動いているか
const plugin = n => (NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[n] : null);
const MOBILE = NATIVE || matchMedia('(hover:none) and (pointer:coarse)').matches;
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.documentElement.classList.toggle('mobile', MOBILE);

/* ---------- 保存 ---------- */
const store = (() => {
  let d = {};
  try { d = JSON.parse(localStorage.getItem('tree-repair') || '{}') || {}; } catch (e) {}
  return { d, save() { try { localStorage.setItem('tree-repair', JSON.stringify(d)); } catch (e) {} } };
})();
store.d.stars = store.d.stars || [];

/* ---------- 言語 ---------- */
let lang = 'en', L = LANGS.en;
function matchLang(code) {
  const c = String(code || '').toLowerCase().split('-')[0];
  return { zh: 'zh-Hant', in: 'id' }[c] || (Object.hasOwn(LANGS, c) ? c : null);
}
function pickLang() {
  for (const c of [new URLSearchParams(location.search).get('lang'), store.d.lang, ...(navigator.languages || [navigator.language])]) {
    const m = matchLang(c); if (m) return m;
  }
  return 'en';
}
function setLang(c) {
  lang = c; L = LANGS[c];
  const h = document.documentElement;
  h.lang = c; h.dir = L.rtl ? 'rtl' : 'ltr';
  document.title = plainTitle();
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = L[e.dataset.t]);
  $('lang').value = c;
  $('playtxt').textContent = ready ? L.play : L.loading;
  $('pauseb').setAttribute('aria-label', L.pause);
  $('privacy').href = 'https://techgym.jp/privacy-policy' + (c === 'ja' ? '/' : '-en/');
  soundLabel(); buildRules();
}
const plainTitle = () => L.title.replace('\n', /^(ja|zh)/.test(lang) ? '' : ' ');

/* ---------- ステージ ---------- */
// s: 各電飾の電球数 / t: 制限秒 / free: 空きフックの数 / min: 解くのに要る手数の目安 / pin: 固定 / ice: 凍結 / sq: リスの出現間隔(秒)
const STAGES = [
  { s: [4, 4, 3], t: 60, free: 5, pin: 2, min: 4 },
  { s: [4, 4, 4], t: 70, free: 5, pin: 3, ice: 1, min: 5 },
  { s: [4, 4, 4, 4], t: 90, free: 5, pin: 4, ice: 2, sq: 18, min: 7 },
  { s: [5, 5, 4, 4], t: 105, free: 4, pin: 5, ice: 3, sq: 15, min: 8 },
  { s: [5, 5, 5, 4], t: 120, free: 4, pin: 5, ice: 3, sq: 13, min: 9 },
  { s: [5, 5, 5, 5], t: 130, free: 3, pin: 6, ice: 4, sq: 12, min: 11 },
  { s: [5, 5, 4, 4, 4], t: 145, free: 3, pin: 6, ice: 4, sq: 11, min: 13 },
  { s: [5, 5, 5, 4, 4], t: 160, free: 3, pin: 7, ice: 5, sq: 10, min: 15 },
];
const COLORS = ['#ff3b4e', '#ffc21f', '#35b6ff', '#ff78d2', '#a970ff'];
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length; i > 1;) { const j = rnd(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 電球を掛けるフック。正面から見た平面座標 (x, y) で持つ
function makeHooks() {
  const hooks = [];
  for (let row = 0; row < 8; row++) {
    const y = BASE + .35 + row * .82, w = (radius(y) + .16) * .9, n = Math.max(1, Math.round(w * 2 / 1.02) + 1);
    for (let i = 0; i < n; i++) hooks.push({ x: n === 1 ? 0 : -w + w * 2 * i / (n - 1) + (Math.random() - .5) * .12, y: y + (i % 2 ? .13 : -.13) + (Math.random() - .5) * .1 });
  }
  hooks.forEach(h => { h.x = Math.max(-1, Math.min(1, h.x / radius(h.y))) * radius(h.y); h.p = surface(h.x, h.y); });
  return hooks;
}
const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
function crossPoint(a, b, c, d) {
  const p = side(a, b, c), q = side(a, b, d);
  if (p * q >= 0 || side(c, d, a) * side(c, d, b) >= 0) return null;
  const t = p / (p - q); return { x: c.x + (d.x - c.x) * t, y: c.y + (d.y - c.y) * t };
}
const distSeg = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };

// 先に「ほどけた状態」を作り、そこから電球をばらまく = 必ず解ける
function solvedLayout(hooks, sizes) {
  for (;;) {
    const free = new Set(hooks), segs = [], out = [];
    for (const n of sizes) {
      let h = shuffle([...free])[0]; const chain = [h]; free.delete(h);
      while (chain.length < n) {
        const next = shuffle([...free]).find(k => Math.hypot(k.x - h.x, k.y - h.y) < 2.5
          && !segs.some(([a, b]) => a !== h && b !== h && crossPoint(a, b, h, k))
          && !hooks.some(o => o !== h && o !== k && distSeg(o, h, k) < .2));
        if (!next) break;
        segs.push([h, next]); chain.push(h = next); free.delete(h);
      }
      if (chain.length < n) break;
      out.push(chain);
    }
    if (out.length === sizes.length) return out;
  }
}
function crossings(g) {
  const segs = [], hits = [], bad = new Set();
  g.strings.forEach((s, i) => { for (let k = 1; k < s.length; k++) segs.push([s[k - 1], s[k], i]); });
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const [a, b, s] = segs[i], [c, d, t] = segs[j];
    if (b === c || a === c || b === d || a === d) continue;
    const p = crossPoint(a.hook, b.hook, c.hook, d.hook);
    if (p) { hits.push(p); bad.add(s); bad.add(t); }
  }
  return { hits, bad };
}
// 目先の交差がいちばん減る手を選び続けたときの手数。難しさの物差しに使う
function countMoves(g, cap) {
  const save = g.nodes.map(n => n.hook), score = () => { const c = crossings(g); return c.hits.length + c.bad.size * .4; };
  let s = score(), m = 0;
  while (s > 0 && m < cap) {
    let best = null, bs = 1e9;
    const at = new Map(g.nodes.map(n => [n.hook, n]));
    for (const n of g.nodes) if (!n.pin) for (const h of g.hooks) {
      const o = at.get(h), f = n.hook; if (h === f || (o && o.pin)) continue;
      n.hook = h; if (o) o.hook = f;
      const v = score() + Math.random() * .3; if (v < bs) { bs = v; best = [n, h, o]; }
      n.hook = f; if (o) o.hook = h;
    }
    const [n, h, o] = best; if (o) o.hook = n.hook; n.hook = h; s = score(); m++;
  }
  g.nodes.forEach((n, i) => n.hook = save[i]);
  return m;
}
// 3回試し解きして、最短でも目安の手数がかかり、行き詰まりすぎない盤面が出るまで作り直す(時間切れなら最も近いもの)
function build(cfg) {
  const end = performance.now() + 700, cap = cfg.min * 3; let best = null, bm = -99;
  do {
    const g = makeBoard(cfg); let lo = 99;
    for (let k = 0; k < 3 && lo > bm; k++) lo = Math.min(lo, countMoves(g, cap));
    const v = lo >= cap ? -1 : Math.min(lo, cfg.min); if (v > bm) { bm = v; best = g; }
  } while (bm < cfg.min && performance.now() < end);
  best.moves = bm; return best;
}
function makeBoard(cfg) {
  const all = makeHooks(), chains = solvedLayout(all, cfg.s), used = chains.flat();
  const hooks = [...used, ...shuffle(all.filter(h => !used.includes(h))).slice(0, cfg.free)], g = { cfg, hooks, left: cfg.t, used: 0, over: false, sq: null, sqAt: cfg.sq || 0 };
  g.strings = chains.map((c, s) => c.map(h => ({ s, home: h, hook: h, ice: 0, pin: false })));
  g.nodes = g.strings.flat();
  const mix = shuffle([...g.nodes]);
  // 固定の電球は各電飾に散らし、電飾を端へ丸めて逃がす解き方を防ぐ
  for (let i = 0; i < (cfg.pin || 0); i++) { const s = g.strings[i % g.strings.length], n = i < g.strings.length ? s[0] : s[s.length - 1]; n.pin = true; mix.splice(mix.indexOf(n), 1); }
  // 十分に絡まるまで混ぜる
  const min = g.nodes.length * 1.3;
  let best = -1, keep;
  for (let i = 0; i < 400; i++) {
    const spots = shuffle(hooks.filter(h => !g.nodes.some(n => n.pin && n.hook === h)));
    mix.forEach((n, k) => n.hook = spots[k]);
    const { hits, bad } = crossings(g), score = hits.length + bad.size * 3;
    if (score > best && score < g.nodes.length * 2.2 + cfg.s.length * 3) { best = score; keep = mix.map(n => n.hook); }
    if (bad.size === cfg.s.length && hits.length >= min && score === best) break;
  }
  mix.forEach((n, k) => n.hook = keep[k]);
  mix.slice(0, cfg.ice || 0).forEach(n => n.ice = 3);
  return g;
}

/* ---------- 3D 表示 ----------
   ツリーは重いので、向きが変わらない間は一度描いた絵(baked)を使い回し、電飾だけを描き直す。 */
const bg = $('bg'), baked = $('baked'), glc = $('gl'), snowC = $('snow');
const renderer = new THREE.WebGLRenderer({ canvas: glc, alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false; renderer.setClearColor(0, 0);
const bake2d = baked.getContext('2d');
const camera = new THREE.PerspectiveCamera(26, 1, 5, 120);
const treeScene = new THREE.Scene(), cordScene = new THREE.Scene(), cordRoot = new THREE.Group();
const tree = createTree(MOBILE);
treeScene.add(tree.root, ...tree.lights);
const cl = new THREE.DirectionalLight('#fff', 1.7); cl.position.set(-4, 7, 9);
cordScene.add(cordRoot, new THREE.HemisphereLight('#fff', '#8a8a8a', .9), cl);
const nightEnv = nightEnvironment(renderer);
treeScene.environment = cordScene.environment = nightEnv; treeScene.environmentIntensity = 1.1;
const decorate = (...a) => { tree.decorate(...a); treeDirty = treeShadow = true; };
let treeShadow = true, place = null, placeId = -1;
function setPlace(i) { // 背景の場所を切り替える
  if (i === placeId) return;
  if (place) place.dispose();
  place = createPlace(placeId = i, nightEnv); place.fresh = true;
  tree.setPlace(place.tint, place.indoor); treeDirty = true;
  snowC.hidden = place.indoor;
}
let yaw = 0, autoSpin = false, treeDirty = true, cordDirty = true;
const setYaw = v => { yaw = v; tree.root.rotation.y = cordRoot.rotation.y = v; treeDirty = true; };

const parts = bulbParts(), glowTex = glowTexture();
const mats = {
  cap: new THREE.MeshStandardMaterial({ color: '#12301f', roughness: .42 }),
  gold: new THREE.MeshStandardMaterial({ color: '#ffc62b', metalness: .8, roughness: .22, emissive: '#5a3600' }),
  ice: new THREE.MeshStandardMaterial({ color: '#c9f3ff', transparent: true, opacity: .48, roughness: .1, flatShading: true, emissive: '#2a6a80', emissiveIntensity: .5 }),
  hook: new THREE.MeshBasicMaterial({ toneMapped: false, color: '#f3fff6', transparent: true, opacity: .75 }),
  aim: new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95 }),
  cross: new THREE.SpriteMaterial({ map: crossTexture(), depthTest: false, transparent: true, toneMapped: false }),
};
function crossTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill(); g.fillStyle = '#c4132c'; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(23, 23); g.lineTo(41, 41); g.moveTo(41, 23); g.lineTo(23, 41); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const hookGeo = new THREE.TorusGeometry(.085, .024, 6, 16), miniGeo = new THREE.SphereGeometry(.062, 8, 6), aimGeo = new THREE.TorusGeometry(.3, .035, 6, 28);
const SEG = 26, RAD = 5; // コードの分割数(2本の線をより合わせる)
let V3 = null; // 盤面に対応する3D部品

function clearView() {
  cordRoot.traverse(o => { if (o.userData.own) { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); } });
  cordRoot.clear(); V3 = null; cordDirty = true;
}
function buildView() {
  clearView();
  V3 = { strings: [], crosses: [], aim: new THREE.Mesh(aimGeo, mats.aim) };
  V3.aim.visible = false; cordRoot.add(V3.aim);
  for (const h of G.hooks) { const m = new THREE.Mesh(hookGeo, mats.hook); m.position.copy(surface(h.x, h.y, .06)); cordRoot.add(m); }
  G.strings.forEach((s, i) => {
    const color = new THREE.Color(COLORS[i]), nSeg = s.length - 1;
    const own = o => { o.userData.own = true; cordRoot.add(o); return o; };
    const geo = new THREE.BufferGeometry(), count = nSeg * 2 * (SEG + 1) * RAD, idx = [], cc = [], dark = new THREE.Color('#0d2a18');
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    for (let k = 0; k < nSeg * 2; k++) for (let a = 0; a <= SEG; a++) for (let q = 0; q < RAD; q++) { const c = k % 2 ? dark : color; cc.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    for (let k = 0; k < nSeg * 2; k++) for (let a = 0; a < SEG; a++) for (let r = 0; r < RAD; r++) { const o = (k * (SEG + 1) + a) * RAD, q = (r + 1) % RAD; idx.push(o + r, o + q, o + RAD + r, o + q, o + RAD + q, o + RAD + r); }
    geo.setIndex(idx);
    const cord = own(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }))); cord.frustumCulled = false;
    const mini = own(new THREE.InstancedMesh(miniGeo, new THREE.MeshLambertMaterial({ color }), nSeg * 4)); mini.frustumCulled = false; mini.userData.own = false;
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array((nSeg * 4) * 3), 3));
    const glow = own(new THREE.Points(gp, new THREE.PointsMaterial({ map: glowTex, color, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); glow.frustumCulled = false;
    const glass = new THREE.MeshPhysicalMaterial({ color, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, emissive: color, emissiveIntensity: 0 });
    for (const n of s) {
      n.g = new THREE.Group(); cordRoot.add(n.g);
      const b = new THREE.Mesh(parts.glass, glass), c = new THREE.Mesh(parts.cap, mats.cap);
      b.rotation.x = Math.PI; b.position.y = -.09; c.position.y = .1; n.g.add(b, c); n.g.scale.setScalar(1.3);
      n.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); n.halo.scale.setScalar(1.25); n.halo.position.set(0, -.12, .05); n.halo.userData.own = false; n.g.add(n.halo);
      n.ring = new THREE.Mesh(parts.ring, mats.gold); n.g.add(n.ring);
      n.iceM = new THREE.Mesh(parts.ice, mats.ice); n.iceM.position.y = -.08; n.g.add(n.iceM);
      n.g.position.copy(n.hook.p);
      badge(n);
    }
    V3.strings.push({ cord, mini, glow, glass, color, lit: false });
  });
}
function badge(n) { n.ring.visible = n.pin; n.iceM.visible = n.ice > 0; n.iceM.scale.setScalar(.82 + n.ice * .09); n.iceM.rotation.y = n.ice; cordDirty = true; }

const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), MM = new THREE.Matrix4();
function updateCord(i) {
  const s = G.strings[i], v = V3.strings[i], P = v.cord.geometry.attributes.position, N = v.cord.geometry.attributes.normal, gp = v.glow.geometry.attributes.position, lift = .1 + i * .035;
  let o = 0, m = 0;
  for (let k = 1; k < s.length; k++) {
    const a = s[k - 1].g.position, b = s[k].g.position, pts = [];
    const at = t => { // 正面から見て直線、奥行きだけツリーの丸みに沿わせる
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = surface(x, y, lift).z, e = Math.min(1, Math.min(t, 1 - t) * 6);
      return new THREE.Vector3(x, y, Math.max(z, 0) * e + (a.z + (b.z - a.z) * t) * (1 - e));
    };
    for (let q = 0; q <= SEG; q++) pts.push(at(q / SEG));
    for (const strand of [0, Math.PI]) for (let q = 0; q <= SEG; q++) {
      T1.subVectors(pts[Math.min(SEG, q + 1)], pts[Math.max(0, q - 1)]).normalize(); T2.set(0, 0, 1).cross(T1).normalize(); T3.crossVectors(T1, T2);
      const tw = q * .75 + strand, ox = Math.cos(tw) * .03, oy = Math.sin(tw) * .03, p = pts[q];
      for (let r = 0; r < RAD; r++) { const w = r / RAD * 6.283, c = Math.cos(w), d = Math.sin(w), nx = T2.x * c + T3.x * d, ny = T2.y * c + T3.y * d, nz = T2.z * c + T3.z * d; P.setXYZ(o, p.x + T2.x * ox + T3.x * oy + nx * .034, p.y + T2.y * ox + T3.y * oy + ny * .034, p.z + T2.z * ox + T3.z * oy + nz * .034); N.setXYZ(o++, nx, ny, nz); }
    }
    for (let q = 1; q <= 4; q++) { const p = at(q / 5); p.y -= .04; p.z += .05; v.mini.setMatrixAt(m, MM.makeTranslation(p.x, p.y, p.z)); gp.setXYZ(m++, p.x, p.y, p.z + .04); }
  }
  P.needsUpdate = N.needsUpdate = gp.needsUpdate = v.mini.instanceMatrix.needsUpdate = true;
}
function paintLit() {
  V3.strings.forEach((v, i) => {
    v.glass.emissiveIntensity = v.lit ? 1.5 : 0; v.glass.color.copy(v.color).multiplyScalar(v.lit ? 1 : .6);
    v.mini.material.color.copy(v.color).lerp(new THREE.Color('#fff'), v.lit ? .55 : 0).multiplyScalar(v.lit ? 1.6 : .6);
    v.glow.visible = v.lit; G.strings[i].forEach(n => n.halo.visible = v.lit);
  });
  cordDirty = true;
}
function showCrosses(hits) {
  V3.crosses.forEach(c => c.visible = false);
  hits.forEach((h, i) => {
    let c = V3.crosses[i]; if (!c) { c = V3.crosses[i] = new THREE.Sprite(mats.cross); c.scale.setScalar(.27); c.renderOrder = 5; cordRoot.add(c); }
    c.visible = true; c.position.copy(surface(h.x, h.y, .4));
  });
  cordDirty = true;
}

/* ---------- レイアウトと描画 ---------- */
const toScreen = v => { const p = v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
let unit = 60; // 1単位あたりのピクセル
function layout() {
  const W = innerWidth, H = innerHeight, wide = W > H && H <= 520;
  let l = 0, r = W, t = 66, b = H - 74;
  if (wide) { t = 4; b = H - 4; }
  if (screen === 'title') { t = $('ttl').getBoundingClientRect().bottom + 12; b = $('play').getBoundingClientRect().top - 4; }
  if (screen === 'result') { const p = $('result').firstElementChild.getBoundingClientRect(); if (wide) { if (document.documentElement.dir === 'rtl' ) l = p.right; else r = p.left; } else { t = 8; b = p.top + 6; } }
  const dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2);
  if (renderer.getPixelRatio() !== dpr || glc.clientWidth !== W || glc.clientHeight !== H) { renderer.setPixelRatio(dpr); renderer.setSize(W, H); }
  unit = Math.max(8, Math.min((r - l) / 6.3, (b - t) / 9.7));
  const d = H / 2 / Math.tan(camera.fov * Math.PI / 360) / unit;
  camera.aspect = W / H; camera.position.set(0, 4.5 + d * .055, d); camera.lookAt(0, 4.5, 0); camera.near = d - 8; camera.far = d + 12;
  camera.setViewOffset(W, H, W / 2 - (l + r) / 2, H / 2 - (t + b) / 2, W, H); camera.updateMatrixWorld();
  drawBG(dpr); treeDirty = true; placeSq();
}
function drawBG(DPR) {
  const W = bg.width = Math.round(innerWidth * DPR), H = bg.height = Math.round(innerHeight * DPR), c = bg.getContext('2d');
  bg.style.width = innerWidth + 'px'; bg.style.height = innerHeight + 'px';
  const f = toScreen(new THREE.Vector3(0, 0, 0)), base = f.y * DPR - unit * DPR * .15;
  // 3Dの場所を一度だけ描き、写真のように奥をぼかして背景にする
  const cam = camera.clone(); cam.near = 2; cam.far = 260; cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = place.fresh; place.fresh = false;
  renderer.clear(); renderer.render(place.scene, cam);
  const u = unit * DPR, copy = (w, h, src) => { const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w)); o.height = Math.max(1, Math.round(h)); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, o.width, o.height); return o; };
  const sharp = copy(W, H, glc), k = Math.max(1, u / 34), soft = copy(W / k, H / k, copy(W / Math.sqrt(k), H / Math.sqrt(k), sharp));
  c.imageSmoothingQuality = 'high'; c.drawImage(soft, 0, 0, W, H);
  const m = sharp.getContext('2d'), gm = m.createLinearGradient(0, base - u * 1.6, 0, base); gm.addColorStop(0, 'rgba(0,0,0,0)'); gm.addColorStop(1, '#000'); m.globalCompositeOperation = 'destination-in'; m.fillStyle = gm; m.fillRect(0, 0, W, H); c.drawImage(sharp, 0, 0);
  const v = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .4, W / 2, H * .5, Math.hypot(W, H) * .58); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  renderer.setClearColor(0, 0); renderer.clear(); // 場所の背景色を残さない
}
let still = 0, onBake = false;
function render() {
  const free = screen === 'title' || screen === 'result' || (G && G.over); // 眺めるとき:奥行きどおりに重ねる
  if (treeDirty) {
    if (treeShadow) { renderer.shadowMap.needsUpdate = true; treeShadow = false; }
    renderer.clear(); renderer.render(treeScene, camera);
    if (!free && still++ > 2) { // 向きが止まったら絵として保存
      if (baked.width !== glc.width || baked.height !== glc.height) { baked.width = glc.width; baked.height = glc.height; baked.style.width = innerWidth + 'px'; baked.style.height = innerHeight + 'px'; }
      else bake2d.clearRect(0, 0, baked.width, baked.height);
      bake2d.drawImage(glc, 0, 0); baked.hidden = false; onBake = true; treeDirty = false; renderer.clear();
    } else { baked.hidden = true; onBake = false; if (free) treeDirty = false; else renderer.clearDepth(); }
    renderer.render(cordScene, camera); cordDirty = false;
  } else if (cordDirty) {
    if (!onBake) { treeDirty = true; return render(); }
    renderer.clear(); renderer.render(cordScene, camera); cordDirty = false;
  }
}

/* ---------- プレイ ---------- */
let G = null, screen = 'title', ready = false, idx = 0, streak = 0, last = 0;
const playing = () => screen === 'hud' && G && !G.over;
const label = () => idx < STAGES.length ? L.stage.replace('{n}', idx + 1) + ' ' + L.places.split('|')[idx] : L.endless + ' ' + (streak + 1);

function begin(i, keep) {
  if (!keep) streak = 0;
  idx = i;
  let cfg = STAGES[i], spot = i;
  if (!cfg) { spot = 4 + rnd(4); const b = STAGES[spot]; cfg = { ...b, t: Math.round(b.t * Math.max(.45, .85 - streak * .04)) }; }
  removeSq(); drag = null; autoSpin = false;
  G = build(cfg); setPlace(spot); setYaw(0); buildView();
  G.nodes.forEach((n, k) => { n.t = n.hook.p; });
  $('stname').innerHTML = i < STAGES.length ? `<span>${L.stage.replace('{n}', i + 1)}</span> <span>${L.places.split('|')[i]}</span>` : label();
  show('hud'); layout(); check(true); G.strings.forEach((_, k) => updateCord(k)); tickClock(true);
  Sound.music(i % 2 ? 'wish' : 'jingle');
}
function check(first) {
  const { hits, bad } = crossings(G);
  let on = 0, lit = false;
  V3.strings.forEach((v, i) => { const l = !bad.has(i); if (l && !v.lit) lit = true; v.lit = l; on += l; });
  paintLit(); showCrosses(hits);
  const p = on / V3.strings.length;
  const key = V3.strings.map(v => +v.lit).join('');
  if (first || key !== G.key) { G.p = p; G.key = key; decorate(p * .8, false, litSpots()); still = 3; }
  if (lit && !first) Sound.play('lit');
  if (!bad.size) win();
}
// 点灯中の電飾ごとの中心位置(枝葉を照らす光に使う)
const litSpots = () => V3.strings.flatMap((v, i) => { if (!v.lit) return []; const s = G.strings[i], x = s.reduce((a, n) => a + n.hook.x, 0) / s.length, y = s.reduce((a, n) => a + n.hook.y, 0) / s.length; return [{ color: v.color, x, y, z: surface(x, y).z }]; });
function moveTo(n, h) { // 置いた先に電球があれば入れ替える
  const o = G.nodes.find(k => k.hook === h && k !== n);
  if (o) { o.hook = n.hook; o.t = o.hook.p; moving.add(o); }
  n.hook = h; n.t = h.p; moving.add(n);
}
const moving = new Set();
const HINT_MAX = 3; // 1プレイの上限。連打だけで解けないようにする
const canHint = () => G.left > 10 && (G.hints || 0) < HINT_MAX;
const locked = n => n.pin || n.ice > 0;
function hint() {
  if (!playing() || !canHint()) return;
  drop(true);
  // いちばん交差が減る電球を、正解の場所へ
  let best = null, score = 1e9;
  for (const n of G.nodes) {
    if (n.hook === n.home) continue;
    const from = n.hook, o = G.nodes.find(k => k.hook === n.home);
    if (o && o.pin) continue;
    n.hook = n.home; if (o) o.hook = from;
    const c = crossings(G).hits.length;
    n.hook = from; if (o) o.hook = n.home;
    if (c < score) { score = c; best = n; }
  }
  if (!best) return;
  removeSq(); G.hints = (G.hints || 0) + 1; G.left -= 10; best.ice = 0; moveTo(best, best.home); best.pin = true; badge(best);
  Sound.play('hint'); tickClock(true); check();
}
let shown = -1;
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function tickClock(force) {
  const s = Math.max(0, Math.ceil(G.left));
  if (s === shown && !force) return;
  shown = s; $('clock').textContent = fmt(s);
  $('clock').classList.toggle('low', s <= 15);
  $('hintb').disabled = !canHint(); $('hintn').textContent = '×' + (HINT_MAX - (G.hints || 0));
}
function spawnSq() {
  const pool = G.nodes.filter(n => !locked(n) && !(drag && drag.n === n));
  if (pool.length < 2) return;
  shuffle(pool); G.sq = { n: pool[0], o: pool[1], left: 4 };
  const e = $('sq'); e.hidden = true; void e.offsetWidth; e.style.setProperty('--d', '4s'); e.hidden = false; placeSq();
}
function placeSq() {
  if (!G || !G.sq) return;
  const e = $('sq'), k = Math.max(46, unit * .95), p = toScreen(G.sq.n.g.position);
  e.style.width = e.style.height = k + 'px'; e.style.left = p.x - k / 2 + 'px'; e.style.top = p.y - k * .6 + 'px';
}
function removeSq() { if (G) G.sq = null; $('sq').hidden = true; }

let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // 眺めている間のスマホは約30fpsに抑える
  if (MOBILE && (autoSpin) && now - acc < 30) return;
  acc = now;
  const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
  if (playing()) {
    G.left -= dt; G.used += dt; tickClock();
    if (G.cfg.sq) {
      if (G.sq) { if ((G.sq.left -= dt) <= 0) { const { n, o } = G.sq; removeSq(); G.sqAt = G.cfg.sq; if (!locked(n) && !locked(o) && !(drag && (drag.n === n || drag.n === o))) { Sound.play('bad'); moveTo(n, o.hook); check(); } } }
      else if ((G.sqAt -= dt) <= 0) { G.sqAt = G.cfg.sq; spawnSq(); }
    }
    if (!G.over && G.left <= 0) lose();
  }
  if (moving.size && V3) {
    const ss = new Set();
    for (const n of moving) {
      n.g.position.lerp(n.t, CALM ? 1 : 1 - Math.exp(-dt * 18)); ss.add(n.s);
      if (n.g.position.distanceTo(n.t) < .01) { n.g.position.copy(n.t); moving.delete(n); }
    }
    ss.forEach(updateCord); cordDirty = true; placeSq();
  }
  if (autoSpin && !turning) {
    setYaw(yaw + dt * (MOBILE ? .7 : .4));
    if (MOBILE && yaw > 6.283) { setYaw(0); autoSpin = false; } // スマホは1周で止めて負荷と電池を抑える
  }
  if (treeDirty || cordDirty) render();
  if (snowing && !place.indoor) drawSnow(dt);
}

function win() {
  if (G.over) return;
  G.over = true; removeSq(); drag = null; V3.aim.visible = false;
  const g = G, q = G.left / G.cfg.t, n = g.more ? 1 : q > .5 ? 3 : q > .25 ? 2 : 1; // 時間を足したら星は1つ
  if (idx < STAGES.length) { store.d.stars[idx] = Math.max(store.d.stars[idx] || 0, n); store.save(); }
  Sound.stopMusic();
  const lights = litSpots();
  setTimeout(() => { // 残りの飾りと星が付いて完成
    if (G !== g) return;
    decorate(1, true, lights); Sound.play('clear'); burst();
    cordRoot.children.forEach(o => { if (o.geometry === hookGeo) o.visible = false; });
    if (!CALM) autoSpin = true;
  }, 450);
  setTimeout(() => { if (G === g) finish(n); }, 2600);
}
function lose() { if (drag) drop(true); G.over = true; G.left = 0; treeDirty = true; removeSq(); Sound.stopMusic(); Sound.play('fail'); const g = G; canExtend() ? setTimeout(() => { if (G === g && screen === 'hud') offerTime(g); }, 2200) : setTimeout(() => { if (G === g) finish(0); }, 700); }
// 時間切れのとき、アプリ版では広告を見ると同じ盤面のまま30秒足せる(1プレイ3回まで)
const MORE_MAX = 3;
let offerT;
const canExtend = () => Ads.canReward && (G.more || 0) < MORE_MAX;
function offerTime(g) {
  show('cont');
  offerT = setTimeout(() => { if (G === g && screen === 'cont') finish(0); }, 8000);
}
async function extend() {
  if (adBusy || screen !== 'cont') return;
  clearTimeout(offerT); const g = G;
  adBusy = true; curtain(true);
  const r = await Ads.showRewarded();
  adBusy = false; curtain(false);
  if (G !== g) return;
  if (r !== 'rewarded') { finish(0); if (r === 'unavailable') toast(L.noad); return; }
  g.more = (g.more || 0) + 1; g.over = false; g.left = 30; g.sqAt = g.cfg.sq;
  treeDirty = true; last = performance.now(); tickClock(true); resume();
}
function giveUp() { if (adBusy || screen !== 'cont') return; clearTimeout(offerT); finish(0); }
let result = null;
function finish(n) {
  result = { n, label: label(), time: fmt(G.used), more: G.more ? L.more.replace('{n}', G.more) : '' };
  $('rttl').textContent = n ? L.clear : L.fail;
  $('rst').textContent = result.label + (result.more ? ' · ' + result.more : '');
  $('stars').hidden = $('rtime').hidden = !n;
  $('rtime').textContent = result.time;
  $('stars').innerHTML = [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}" style="animation-delay:${i * .15}s"><path stroke-linejoin="round" d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6l-6.200 3.500 1.400-7L2 9.300l7-.800z"/></svg>`).join('');
  $('next').hidden = !n;
  show('result'); layout();
  if (n) setTimeout(() => { if (screen === 'result') Sound.music('silent'); }, 5200);
}
function burst() {
  const b = $('burst');
  const p = toScreen(new THREE.Vector3(0, TOP + .4, 0));
  b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
  const N = MOBILE ? 12 : 26;
  b.innerHTML = Array.from({ length: N }, (_, i) => { const a = i / N * 6.283, d = 70 + Math.random() * 90; return `<i style="background:${COLORS[i % COLORS.length]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px"></i>`; }).join('');
  setTimeout(() => b.innerHTML = '', 1200);
}

/* ---------- 降雪(PCのみ) ---------- */
const snowing = !MOBILE && !CALM, flakes = [];
const N = snowing ? snowC.getContext('2d') : null;
if (snowing) for (let i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, v: .03 + Math.random() * .05 });
else snowC.remove();
function drawSnow(dt) {
  const W = innerWidth, H = innerHeight;
  if (snowC.width !== W || snowC.height !== H) { snowC.width = W; snowC.height = H; }
  N.clearRect(0, 0, W, H); N.fillStyle = 'rgba(255,255,255,.75)'; N.beginPath();
  for (const f of flakes) { f.y += f.v * dt; if (f.y > 1) { f.y = 0; f.x = Math.random(); } const x = f.x * W + Math.sin(f.y * 12 + f.r) * 14; N.moveTo(x + f.r, f.y * H); N.arc(x, f.y * H, f.r, 0, 7); }
  N.fill();
}

/* ---------- 画面 ---------- */
function show(s) {
  screen = s;
  $('gain').classList.remove('on'); $('toast').classList.remove('on'); // 前の画面の知らせを残さない
  for (const id of ['title', 'stages', 'how', 'pause', 'cont', 'result']) $(id).hidden = id !== s;
  $('hud').hidden = s !== 'hud';
  document.body.classList.toggle('paused', s === 'pause');
  Ads.setBanner(['title', 'how', 'pause', 'result'].includes(s)); // プレイ中とステージ選択では出さない
}
function goTitle() {
  removeSq(); clearView(); moving.clear(); G = null;
  setPlace(7); decorate(1, true); show('title'); setYaw(yaw); layout(); autoSpin = !CALM && !MOBILE; // スマホは止めておき、ドラッグで回せる
}
function goStages() {
  removeSq(); drag = null; autoSpin = false; Sound.music('silent'); if (G) G.over = true;
  const st = store.d.stars, done = STAGES.every((_, i) => st[i]);
  $('list').innerHTML = STAGES.map((_, i) => `<button data-i="${i}" ${i && !st[i - 1] ? 'disabled' : ''}><b>${i + 1}</b><span>${L.places.split('|')[i]}</span><i dir="ltr">${st[i] ? '★'.repeat(st[i]) + '☆'.repeat(3 - st[i]) : ''}</i></button>`).join('')
    + `<button data-i="8" ${done ? '' : 'disabled'}><b>∞</b><span>${L.endless}</span></button>`;
  show('stages');
}
function pause() { if (!playing()) return; if (drag) drop(true); show('pause'); Sound.stopMusic(); }
function resume() { show('hud'); Sound.music(idx % 2 ? 'wish' : 'jingle'); }
function soundLabel() { $('snd').textContent = L.snd + ': ' + (Sound.on ? 'ON' : 'OFF'); $('snd').setAttribute('aria-pressed', Sound.on); }
let toastT;
let gainT;
function gain() { const e = $('gain'); e.textContent = L.gain; e.classList.add('on'); clearTimeout(gainT); gainT = setTimeout(() => e.classList.remove('on'), 1500); } // 増えた秒数を時計のそばに出す
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1300); }

// 遊び方の挿絵
function starPath(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath();
}
const bulbSvg = (c, x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="none"><rect x="-4" y="-13" width="8" height="8" rx="2" fill="#123527"/><path d="M-6-6C-11 2-6 12 0 14 6 12 11 2 6-6z" fill="${c}"/><ellipse cx="-3" cy="0" rx="1.600" ry="3.500" fill="#fff" opacity=".7"/></g>`;
function buildRules() {
  const R = COLORS[0], Y = COLORS[1], B = COLORS[2], svg = s => `<svg viewBox="0 0 52 52">${s}</svg>`;
  const ln = (d, c) => `<path d="${d}" stroke="${c}" stroke-width="3"/>`;
  const pics = [
    svg(ln('M12 14L38 34', R) + ln('M20 40q8 4 14-2m-1 6l1-6-6-1', '#fff') + bulbSvg(R, 12, 16, .8) + bulbSvg(R, 39, 32, .95)),
    svg(ln('M8 14L44 14', Y) + ln('M8 38L44 38', B) + bulbSvg(Y, 9, 16, .8) + bulbSvg(Y, 43, 16, .8) + bulbSvg(B, 9, 39, .8) + bulbSvg(B, 43, 39, .8)),
    svg(bulbSvg(B, 15, 27) + '<rect x="3" y="11" width="24" height="31" rx="5" fill="#c9f3ff" fill-opacity=".6" stroke="#fff"/>' + bulbSvg(R, 38, 27) + '<circle cx="38" cy="26" r="11" stroke="#ffc62b" stroke-width="3.500"/>'),
    'sq',
    svg(`<path d="M26 8a13 13 0 0 1 7 24v5H19v-5A13 13 0 0 1 26 8z" fill="#ffd12e" stroke="none"/><path d="M20 41h12M22 46h8" stroke="#fff" stroke-width="3"/>`),
    svg('<path d="M26 8l11 17H15zM26 17l15 21H11z" fill="#3fae74" stroke="none"/><path d="M8 38c4 9 32 9 36 0m0 0l1 7m-1-7l-7 2" stroke="#fff" stroke-width="3"/>'),
    'star'];
  $('rules').innerHTML = pics.map(p => `<li>${p === 'star' ? '<canvas width="104" height="104"></canvas>' : p === 'sq' ? svg('') : p}<span></span></li>`).join('');
  [...$('rules').children].forEach((li, i) => {
    li.lastChild.textContent = L['h' + (i + 1)];
    if (pics[i] === 'sq') { const s = $('sq').firstElementChild.cloneNode(true); s.style.stroke = 'none'; li.firstChild.replaceWith(s); }
    if (pics[i] === 'star') { const c = li.firstChild.getContext('2d'); starPath(c, 52, 54, 42); c.fillStyle = '#ffd12e'; c.fill(); }
  });
  $('keys').hidden = MOBILE;
  $('keys').innerHTML = MOBILE ? '' : [['H', L.hint], ['P', L.pause]].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

/* ---------- アプリ版の広告 ---------- */
let adBusy = false, fromPlay = false;
const curtain = on => { $('wait').textContent = ''; $('wait').hidden = !on; };
// 全画面広告を出してから次へ進む。Web版と、読み込めないときは、そのまま進む
async function withAd(next) {
  if (adBusy) return;
  if (Ads.available) { adBusy = true; curtain(true); Ads.setBanner(false); await Ads.showInterstitial(3000); adBusy = false; curtain(false); last = performance.now(); }
  next();
}
Ads.onSpace = () => { if (screen === 'title' || screen === 'result') layout(); };

async function share() {
  const r = result, more = r.more ? ' (' + r.more + ')' : '', text = (r.n ? `${L.msg} ${r.label} ${'★'.repeat(r.n)}${'☆'.repeat(3 - r.n)} ${r.time}${more}` : `${plainTitle()} ${r.label}${more}`) + ' #techgym';
  const url = 'https://techgymjp.github.io/tree/';
  if (plugin('Share')) { try { await plugin('Share').share({ title: plainTitle(), text, url }); } catch (e) {} return; } // 閉じただけでも例外になる
  if (navigator.share && MOBILE) {
    try { await navigator.share({ title: plainTitle(), text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const all = text + '\n' + url;
  try { await navigator.clipboard.writeText(all); }
  catch (e) { const a = document.createElement('textarea'); a.value = all; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast(L.copied);
}

/* ---------- 入力 ---------- */
let drag = null, turning = null;
const near = (list, pos, e, max) => { let b = null, d = max; for (const n of list) { const p = toScreen(pos(n)), q = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (q < d) { d = q; b = n; } } return b; };
const usable = h => !G.nodes.some(n => n.hook === h && locked(n));
// 指の位置を、電球の奥行きでのツリー座標へ
function follow(e) {
  const p = new THREE.Vector3(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(camera).sub(camera.position);
  const axis = new THREE.Vector3(0, 1, 0), z = drag.n.hook.p.clone().applyAxisAngle(axis, yaw).z + .25;
  p.multiplyScalar((z - camera.position.z) / p.z).add(camera.position).applyAxisAngle(axis, -yaw);
  p.y = Math.max(.6, Math.min(TOP - .2, p.y));
  drag.n.g.position.copy(p); updateCord(drag.n.s);
  drag.h = near(G.hooks.filter(usable), h => h.p, e, unit * .95 + 12);
  V3.aim.visible = !!drag.h; if (drag.h) V3.aim.position.copy(surface(drag.h.x, drag.h.y, .3));
  cordDirty = true;
}
function drop(cancel) {
  if (!drag) return;
  const { n, h } = drag; drag = null; V3.aim.visible = false;
  if (!cancel && h && h !== n.hook) { moveTo(n, h); Sound.play('turn'); check(); }
  else { n.t = n.hook.p; moving.add(n); }
}
addEventListener('pointerdown', () => Sound.unlock(), true);
addEventListener('pointerup', () => Sound.unlock(), true); // iOSはpointerup側で許可される
glc.addEventListener('pointerdown', e => {
  if (drag || turning || !e.isPrimary) return;
  e.preventDefault(); try { glc.setPointerCapture(e.pointerId); } catch (x) {}
  if (playing()) {
    if (G.sq) { const p = toScreen(G.sq.n.g.position); if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < unit * .55 + 8) { removeSq(); G.sqAt = G.cfg.sq; G.left += 5; Sound.play('chase'); gain(); tickClock(true); return; } }
    const n = near(G.nodes, n => n.g.position, e, Math.max(26, unit * .5));
    if (n) {
      if (n.ice) { n.ice--; Sound.play('ice'); badge(n); return; }
      if (n.pin) return;
      moving.delete(n); drag = { n, h: null }; follow(e); return;
    }
  }
  turning = { x: e.clientX, yaw };
});
glc.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  if (drag) follow(e);
  else if (turning) {
    const v = turning.yaw + (e.clientX - turning.x) / (unit * 2.6);
    setYaw(playing() ? Math.max(-.6, Math.min(.6, v)) : v); still = 0; placeSq();
  }
});
for (const t of ['pointerup', 'pointercancel']) glc.addEventListener(t, e => { if (!e.isPrimary) return; turning = null; drop(t === 'pointercancel'); });
glc.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  Sound.unlock(); const k = e.key.toLowerCase();
  if (e.repeat) return;
  if (screen === 'pause' && (k === 'escape' || k === 'p')) unpause();
  else if (k === 'h') hint();
  else if (k === 'p' || k === 'escape') pause();
});
$('play').onclick = () => { fromPlay = false; goStages(); };
$('howb').onclick = () => { autoSpin = false; show('how'); };
// 背景づくりの間、固まって見えないよう幕を出す
function enter(i, keep) { $('wait').hidden = false; $('wait').textContent = i < STAGES.length ? L.places.split('|')[i] : L.endless; requestAnimationFrame(() => setTimeout(() => { begin(i, keep); render(); last = performance.now(); $('wait').hidden = true; }, 20)); }
$('list').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) withAd(() => enter(+b.dataset.i)); };
function toTitle() { if (placeId === 7) return goTitle(); $('wait').textContent = ''; $('wait').hidden = false; requestAnimationFrame(() => setTimeout(() => { goTitle(); $('wait').hidden = true; }, 20)); }
// 遊び方・プレイのあとからトップへ戻るときは広告を挟む。トップから開いたステージ選択をそのまま閉じるときは出さない
const back = () => (screen === 'how' || fromPlay ? withAd(toTitle) : toTitle());
document.querySelectorAll('[data-go]').forEach(b => b.onclick = back);
document.querySelectorAll('.again').forEach(b => b.onclick = () => withAd(() => enter(idx)));
document.querySelectorAll('.tostages').forEach(b => b.onclick = () => { fromPlay = true; goStages(); });
$('next').onclick = () => withAd(() => { if (idx < STAGES.length) enter(idx + 1); else { streak++; enter(idx, true); } });
$('pauseb').onclick = pause;
const unpause = () => withAd(resume);
$('resume').onclick = unpause;
$('contb').onclick = extend;
$('quitb').onclick = giveUp;
$('hintb').onclick = hint;
$('share').onclick = share;
$('snd').onclick = () => { Sound.on = !Sound.on; store.d.mute = !Sound.on; store.save(); soundLabel(); };
$('lang').onchange = e => { store.d.lang = e.target.value; store.save(); setLang(e.target.value); layout(); };
addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.suspend(); } else { last = performance.now(); treeDirty = true; Sound.unlock(); } });
glc.addEventListener('webglcontextrestored', () => { treeDirty = true; });

/* ---------- Androidアプリだけの処理 ---------- */
if (NATIVE) {
  $('ver').textContent = window.APP_VERSION || ''; $('appfoot').hidden = false;
  $('adset').onclick = () => Ads.showPrivacyOptions();
  Ads.initDone.then(() => { if (Ads.privacyOptionsRequired) { $('adset').hidden = false; if (screen === 'title') layout(); } });
  // 戻るボタン: プレイ中は一時停止、一時停止中は再開、遊び方とステージ選択はトップへ、トップと結果画面ではアプリを閉じる
  plugin('App')?.addListener('backButton', () => {
    if (adBusy || !$('wait').hidden) return;
    if (screen === 'hud') pause();
    else if (screen === 'pause') unpause();
    else if (screen === 'cont') giveUp();
    else if (screen === 'how' || screen === 'stages') back();
    else plugin('App').exitApp();
  });
}

/* ---------- 起動 ---------- */
$('lang').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
Sound.on = !store.d.mute;
setLang(pickLang());
goTitle();
requestAnimationFrame(t => { last = t; frame(t); });
Sound.load(p => $('load').style.transform = `scaleX(${p})`).catch(() => {}).then(() => {
  ready = true; $('play').disabled = false; $('playtxt').textContent = L.play;
});
// 自動テスト用(#test を付けたときだけ。アプリには入れない) @web-only
if (location.hash === '#test') window.game = { get G() { return G; }, get screen() { return screen; }, begin, setPlace, layout, toScreen, get place() { return place; }, camera, THREE, crossings, STAGES, spawnSq, build, renderer }; // @web-only
