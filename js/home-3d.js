import * as THREE from 'three';

const mobile = innerWidth < 760;
const lowEnd = mobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('scene');
const loaderBar = document.getElementById('loader-bar');
const loaderPct = document.getElementById('loader-pct');
const loader = document.getElementById('breeze-loader');
const setProgress = (p) => {
  if (!loader || loader.classList.contains('done')) return;
  const cur = parseInt((loaderPct && loaderPct.textContent) || '0', 10) || 0;
  const pct = Math.max(cur, Math.min(100, Math.round(p)));
  if (loaderBar) loaderBar.style.width = `${pct}%`;
  if (loaderPct) loaderPct.textContent = `${pct}%`;
};
setProgress(28);
const skipBtn = document.getElementById('loader-skip');
if (skipBtn) skipBtn.addEventListener('click', () => { setProgress(100); loader && loader.classList.add('done'); });

// ---------- WebGL Renderer (High-DPI / 4K-Ready) ----------
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: !lowEnd, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = !lowEnd;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070c');
scene.fog = new THREE.Fog('#06070c', 22, 52);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.08, 90);

// Direct renderer.render() pipeline (removes 4 full-screen HDR bloom render targets per frame!)

const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
const _geoCache = new Map();
const _matCache = new Map();
const _texCache = [];

function getBoxGeo(w, h, d) {
  const k = w + '_' + h + '_' + d;
  let g = _geoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); _geoCache.set(k, g); }
  return g;
}
function getCylGeo(rt, rb, h, seg = 10) {
  const k = 'c_' + rt + '_' + rb + '_' + h + '_' + seg;
  let g = _geoCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); _geoCache.set(k, g); }
  return g;
}
function getSphGeo(r, ws = 8, hs = 6) {
  const k = 's_' + r + '_' + ws + '_' + hs;
  let g = _geoCache.get(k);
  if (!g) { g = new THREE.SphereGeometry(r, ws, hs); _geoCache.set(k, g); }
  return g;
}
function mat(color, extra = {}) {
  const k = color + '|' + (extra.roughness ?? 0.58) + '|' + (extra.metalness ?? 0.05) + '|' + (extra.transparent ? extra.opacity : 1) + '|' + (extra.map ? extra.map.uuid : '') + '|' + (extra.bumpMap ? extra.bumpMap.uuid : '');
  let m = _matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.05, ...extra });
    _matCache.set(k, m);
  }
  return m;
}
function emissiveMat(color, intensity = 1.4) {
  const k = 'em|' + color + '|' + intensity;
  let m = _matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.25, toneMapped: true });
    _matCache.set(k, m);
  }
  return m;
}

function addMesh(geo, material, x, y, z, parent = scene, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow && !mobile;
  m.receiveShadow = shadow;
  parent.add(m);
  return m;
}
const box = (w, h, d, material, x, y, z, parent = scene, shadow = true) =>
  addMesh(getBoxGeo(w, h, d), material, x, y, z, parent, shadow);

// ---------- Procedural PBR Textures ----------
function createPaverMaps() {
  const S = lowEnd ? 256 : 512;
  const col = document.createElement('canvas'); col.width = S; col.height = S;
  const bmp = document.createElement('canvas'); bmp.width = S; bmp.height = S;
  const cg = col.getContext('2d'), bg = bmp.getContext('2d');
  cg.fillStyle = '#2d2f34'; cg.fillRect(0, 0, S, S);
  bg.fillStyle = '#181818'; bg.fillRect(0, 0, S, S);
  const cols = 4, rows = 8, pw = S / cols, ph = S / rows;
  const shades = ['#828386', '#5e6065', '#929396', '#505257', '#75767b', '#898a8e'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (pw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * pw + off + 4, y = r * ph + 4, w = pw - 8, h = ph - 8;
      cg.fillStyle = shades[(r * 5 + c + 11) % shades.length]; cg.fillRect(x, y, w, h);
      for (let s = 0; s < 16; s++) {
        cg.fillStyle = s % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        cg.fillRect(x + ((s * 53 + r * 17) % w), y + ((s * 31 + c * 19) % h), 6, 4);
      }
      bg.fillStyle = '#d4d4d4'; bg.fillRect(x, y, w, h);
    }
  }
  const map = new THREE.CanvasTexture(col), bumpMap = new THREE.CanvasTexture(bmp);
  [map, bumpMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 4); t.anisotropy = maxAniso; });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

function createFlutedWoodMaps(repX = 2.0) {
  const S = lowEnd ? 256 : 512;
  const col = document.createElement('canvas'); col.width = S; col.height = S;
  const bmp = document.createElement('canvas'); bmp.width = S; bmp.height = S;
  const cg = col.getContext('2d'), bg = bmp.getContext('2d');
  const slats = 28, sw = S / slats;
  for (let i = 0; i < slats; i++) {
    const g = cg.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    g.addColorStop(0.0, '#3e2d1b'); g.addColorStop(0.14, '#7d5f3c'); g.addColorStop(0.36, '#bc986c');
    g.addColorStop(0.62, '#c8a67b'); g.addColorStop(0.84, '#8d6c45'); g.addColorStop(1.0, '#312314');
    cg.fillStyle = g; cg.fillRect(i * sw, 0, sw, S);
    const b = bg.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    b.addColorStop(0.0, '#101010'); b.addColorStop(0.2, '#b0b0b0'); b.addColorStop(0.5, '#ffffff'); b.addColorStop(0.8, '#b0b0b0'); b.addColorStop(1.0, '#101010');
    bg.fillStyle = b; bg.fillRect(i * sw, 0, sw, S);
  }
  const map = new THREE.CanvasTexture(col), bumpMap = new THREE.CanvasTexture(bmp);
  [map, bumpMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX, 1); t.anisotropy = maxAniso; });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

function createCreamTileTexture(repX = 4, repY = 7) {
  const S = 512, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#c2b8a8'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#e6ded0' : '#dfd7c8';
      g.fillRect(x * 256 + 2, y * 256 + 2, 252, 252);
      g.strokeStyle = 'rgba(170,155,135,0.22)'; g.lineWidth = 2; g.beginPath();
      g.moveTo(x * 256 + 20, y * 256 + 80);
      g.bezierCurveTo(x * 256 + 90, y * 256 + 110, x * 256 + 150, y * 256 + 160, x * 256 + 235, y * 256 + 210);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repX, repY);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
  return tex;
}

function createCraftShelfBackdrop(variant = 'left') {
  const W = lowEnd ? 384 : 512, H = lowEnd ? 192 : 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#dcd4c6'; g.fillRect(0, 0, W, H);
  const cols = variant === 'left'
    ? ['#ea98ad', '#6db896', '#f2cf66', '#a88fd8', '#dd4e5e', '#76b6e6', '#eee8dd', '#1d1d22', '#e58042']
    : ['#cca66c', '#1c1b20', '#d898a6', '#ebe3d8', '#8eb69a', '#ba7282', '#7e6048', '#dfc7cb'];
  const rows = 5, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = '#bfb5a6'; g.fillRect(0, r * rh, W, 6);
    let x = 8;
    while (x < W - 18) {
      const w = 18 + ((r * 13 + x) % 44), h = rh * (0.48 + ((r * 7 + x) % 34) / 100);
      g.fillStyle = cols[(x + r * 3) % cols.length];
      g.fillRect(x, (r + 1) * rh - h - 4, w, h);
      g.fillStyle = 'rgba(255,255,255,0.24)'; g.fillRect(x + 3, (r + 1) * rh - h + 4, w - 6, 4);
      if (w > 34) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 6, (r + 1) * rh - h + 14, w - 12, h * 0.45); }
      x += w + 5;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
}

function createShoeBoxBackdrop() {
  const W = lowEnd ? 384 : 512, H = lowEnd ? 192 : 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#cac4ba'; g.fillRect(0, 0, W, H);
  const cols = ['#e6bd42', '#2990cc', '#dc4e4e', '#ece7de', '#e58e42', '#9acba9', '#ce8e9a', '#393c44'];
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 14; k++) {
      const x = k * (W / 14) + 3, y = r * (H / 6) + 3, w = W / 14 - 6, h = H / 6 - 6;
      g.fillStyle = cols[(r * 5 + k * 3) % cols.length]; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.62)'; g.fillRect(x + 6, y + h * 0.42, w - 12, 8);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, y + 10, w, 3);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
}

function createFasciaTexture() {
  const W = 2560, H = 312, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, '#461a16'); bg.addColorStop(0.26, '#18100e'); bg.addColorStop(1.0, '#0b0807');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const tg = g.createLinearGradient(0, 0, 0, 74);
  tg.addColorStop(0, 'rgba(255, 96, 68, 0.34)'); tg.addColorStop(1, 'rgba(255, 96, 68, 0)');
  g.fillStyle = tg; g.fillRect(0, 0, W, 74);

  function glowText(text, fontFamily, weight, maxPx, cx, cy, maxW, blur, glowCol = '#ffd086') {
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    let sz = maxPx; g.font = `${weight} ${sz}px ${fontFamily}`;
    const mw = g.measureText(text).width;
    if (mw > maxW) { sz = Math.floor((sz * maxW) / mw); g.font = `${weight} ${sz}px ${fontFamily}`; }
    g.shadowColor = glowCol; g.shadowBlur = blur; g.fillStyle = '#fff8ea'; g.fillText(text, cx, cy);
    g.shadowBlur = blur * 0.25; g.fillStyle = '#ffffff'; g.fillText(text, cx, cy); g.restore();
  }

  g.shadowColor = '#ff2638'; g.shadowBlur = 22; g.fillStyle = '#e01b2c'; g.fillRect(622, 42, 12, 224); g.shadowBlur = 0;

  g.save(); g.translate(310, 82); g.scale(1.38, 1.38);
  g.shadowColor = '#ff2436'; g.shadowBlur = 22; g.fillStyle = '#df1626';
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(-36, -28, -58, -8, -46, 12); g.bezierCurveTo(-34, 24, -14, 12, 0, 6);
  g.bezierCurveTo(14, 12, 34, 24, 46, 12); g.bezierCurveTo(58, -8, 36, -28, 0, 0); g.fill();
  g.beginPath(); g.moveTo(-6, 6); g.lineTo(-26, 34); g.lineTo(-12, 32); g.lineTo(-2, 12);
  g.moveTo(6, 6); g.lineTo(26, 34); g.lineTo(12, 32); g.lineTo(2, 12); g.fill(); g.restore();

  glowText('CRAFT HOUSE', '"Jost", sans-serif', 700, 74, 310, 208, 520, 26);
  glowText('BREEZE', '"Syne", sans-serif', 800, 182, 1140, 166, 920, 38, '#ffd48c');
  glowText('FOOTWEAR & FANCY', '"Jost", sans-serif', 700, 72, 1985, 190, 620, 26);

  g.save(); g.translate(2406, 78); g.scale(1.42, 1.42);
  g.shadowColor = '#ff2436'; g.shadowBlur = 22; g.fillStyle = '#eb192c';
  g.beginPath(); g.moveTo(-44, 24); g.bezierCurveTo(-22, 26, 4, 20, 26, -12);
  g.bezierCurveTo(32, -18, 42, -10, 42, 4); g.lineTo(42, 34); g.lineTo(35, 34); g.lineTo(33, 6);
  g.bezierCurveTo(22, 22, 0, 32, -40, 30); g.closePath(); g.fill(); g.restore();

  g.fillStyle = '#d9b36c'; g.fillRect(0, H - 7, W, 7);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso; return tex;
}

function makeFallbackCraft() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(256, 256, 254, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#111'; g.font = '800 84px Syne, sans-serif'; g.textAlign = 'center'; g.fillText('BREEZE', 256, 286);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeFallbackFootwear() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#050507'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#fff'; g.font = '800 128px Syne, sans-serif'; g.fillText('BREEZE', 60, 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Lighting Setup (Balanced Photographic Night Contrast) ----------
scene.add(new THREE.HemisphereLight('#6f7ca6', '#211b17', 0.42));
const streetDir = new THREE.DirectionalLight('#ffebd0', 0.55);
streetDir.position.set(2, 9, 12);
if (!mobile) {
  streetDir.castShadow = true; streetDir.shadow.mapSize.set(512, 512);
  Object.assign(streetDir.shadow.camera, { left: -9, right: 9, top: 8, bottom: -4 });
}
scene.add(streetDir);
const spillMain = new THREE.PointLight('#ffe8c4', 5.4, 12); spillMain.position.set(0, 2.8, 2.4); scene.add(spillMain);

// ---------- Shared Materials ----------
const paverMaps = createPaverMaps();
const flutedMaps = createFlutedWoodMaps(2.0);
const flutedSideMaps = createFlutedWoodMaps(3.8);
const creamTileTex = createCreamTileTexture(4, 7);

const flutedMat = mat('#fff', { map: flutedMaps.map, bumpMap: flutedMaps.bumpMap, bumpScale: 0.055, roughness: 0.52 });
const flutedSideMat = mat('#fff', { map: flutedSideMaps.map, bumpMap: flutedSideMaps.bumpMap, bumpScale: 0.055, roughness: 0.52 });
const whiteWallMat = mat('#cfc9be', { roughness: 0.62 });
const frameWhiteMat = mat('#d9d4cb', { roughness: 0.34, metalness: 0.16 });
const creamRackMat = mat('#c8bfa8', { roughness: 0.44, metalness: 0.28 });
const steelDarkMat = mat('#18191f', { roughness: 0.38, metalness: 0.8 });
const goldMetalMat = mat('#d4aa5b', { roughness: 0.24, metalness: 0.88 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#dceeff', transparent: true, opacity: 0.09, roughness: 0.04, metalness: 0.06, depthWrite: false });

// ---------- Exterior Ground & Building Shell ----------
box(28, 0.16, 16, mat('#909094', { map: paverMaps.map, bumpMap: paverMaps.bumpMap, bumpScale: 0.03, roughness: 0.72 }), 0, -0.08, 7.8, scene, true);
box(32, 0.16, 10, mat('#131419', { roughness: 0.9 }), 0, -0.11, 18.5, scene, false);
box(8.5, 0.08, 0.9, mat('#dcd6cb', { roughness: 0.28 }), 0, 0.04, 0.2, scene, true);
box(16, 4.4, 10.6, mat('#101116', { roughness: 0.88 }), 0, 6.25, -5.1, scene, false);
box(4.2, 3.3, 9.5, mat('#141c2b', { roughness: 0.55, metalness: 0.3 }), -6.25, 1.65, -4.75, scene, false);
box(4.2, 3.3, 9.5, mat('#201618', { roughness: 0.65 }), 6.25, 1.65, -4.75, scene, false);
box(3.8, 0.9, 0.18, emissiveMat('#7a1c22', 0.45), 6.25, 3.7, 0.08, scene, false);

// Glossy porcelain floor tile (removed full-scene planar Reflector pass — halves draw calls & GPU time!)
const floorTileMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(9.8, 10.8),
  new THREE.MeshStandardMaterial({ map: creamTileTex, roughness: 0.16, metalness: 0.14 })
);
floorTileMesh.rotation.x = -Math.PI / 2; floorTileMesh.position.set(0.8, 0.012, -5.1); floorTileMesh.receiveShadow = true; scene.add(floorTileMesh);

// Canopy & String Lights
box(8.5, 0.11, 2.02, mat('#bdb8af', { roughness: 0.58 }), 0, 3.22, 1.01, scene, true);
[-4.1, 0, 4.1].forEach((px) => box(0.065, 3.22, 0.065, steelDarkMat, px, 1.61, 1.98, scene, true));
[-3.0, -1.05, 1.05, 3.0].forEach((lx) => addMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), emissiveMat('#fff4de', 1.45), lx, 3.155, 0.95, scene, false));
const stringBulbs = [];
const bulbCols = ['#ffd166', '#ff595e', '#4cc9f0', '#80ed99', '#ffeaa7'];
for (let i = 0; i < 26; i++) {
  const bx = -4.1 + (i / 25) * 8.2, sag = Math.abs(Math.sin((i / 25) * Math.PI * 3)) * 0.06;
  const bm = emissiveMat(bulbCols[i % bulbCols.length], 1.45);
  addMesh(getSphGeo(0.026, 6, 5), bm, bx, 3.12 - sag, 2.06, scene, false);
  if (i < bulbCols.length) stringBulbs.push({ mat: bm, phase: i * 1.1 });
}

// Backlit Dual-Brand Fascia Sign
const fasciaMat = new THREE.MeshBasicMaterial({ map: createFasciaTexture(), toneMapped: true });
box(8.35, 1.06, 0.22, steelDarkMat, 0, 3.88, 0.1, scene, false);
addMesh(new THREE.PlaneGeometry(8.22, 1.0), fasciaMat, 0, 3.88, 0.22, scene, false);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { const f = createFasciaTexture(); fasciaMat.map.dispose(); fasciaMat.map = f; fasciaMat.needsUpdate = true; });
}

// Ceilings & Walls
box(9.8, 0.18, 10.6, whiteWallMat, 0.8, 3.3, -5.2, scene, false);
box(0.18, 3.35, 7.8, whiteWallMat, -4.08, 1.68, -3.9, scene, true);
box(0.18, 3.35, 10.6, whiteWallMat, 0, 1.68, -5.2, scene, true);
box(0.18, 3.35, 10.6, whiteWallMat, 4.08, 1.68, -5.2, scene, true);
box(4.0, 3.35, 0.18, flutedMat, -2.04, 1.68, -7.7, scene, true);
box(0.06, 1.05, 7.6, flutedSideMat, -3.98, 2.75, -3.9, scene, false);
box(0.06, 1.05, 7.6, flutedSideMat, -0.1, 2.75, -3.9, scene, false);
box(4.1, 3.35, 0.18, whiteWallMat, 2.05, 1.68, -10.3, scene, true);

// ---------- Doors & Prop Helpers ----------
const doors = { craft: { group: null, open: 0, target: 0 }, footwear: { group: null, open: 0, target: 0 } };
const interactives = [];
function createGlassDoor(pivotX, width, side, key, label) {
  const g = new THREE.Group(); g.position.set(pivotX, 0, 0);
  const s = side === 'left' ? 1 : -1;
  box(width, 2.68, 0.04, glassMat, s * width / 2, 1.38, 0, g, false);
  box(0.045, 2.72, 0.06, frameWhiteMat, s * 0.02, 1.38, 0, g, false);
  box(0.045, 2.72, 0.06, frameWhiteMat, s * (width - 0.02), 1.38, 0, g, false);
  box(width, 0.055, 0.06, frameWhiteMat, s * width / 2, 2.72, 0, g, false);
  box(0.03, 0.48, 0.04, steelDarkMat, s * (width - 0.12), 1.28, 0.04, g, false);
  scene.add(g);
  doors[key].group = g; doors[key].dir = s; doors[key].open = 0.25;
  const hit = addMesh(new THREE.PlaneGeometry(3.8, 3.1), new THREE.MeshBasicMaterial({ visible: false }), key === 'craft' ? -2.05 : 2.05, 1.55, 0.15, scene, false);
  hit.userData = { shopId: key, label }; interactives.push(hit);
}

function addPottedPlant(x, y, z, scale = 1, parent = scene, flowerCol = null) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
  addMesh(getCylGeo(0.11, 0.08, 0.18, 8), frameWhiteMat, 0, 0.09, 0, g, false);
  const f1 = mat('#204a2b', { roughness: 0.62 }), f2 = mat('#356a41', { roughness: 0.56 });
  for (let i = 0; i < (lowEnd ? 5 : 7); i++) {
    const a = (i / 9) * Math.PI * 2;
    const lf = addMesh(getSphGeo(0.068, 6, 5), i % 2 ? f1 : f2, Math.cos(a) * 0.072, 0.24 + (i % 3) * 0.04, Math.sin(a) * 0.072, g, false);
    lf.scale.set(0.65, 1.5, 0.42);
    lf.rotation.set(Math.sin(a) * 0.45, a, Math.cos(a) * 0.45);
  }
  if (flowerCol) {
    // Layered velvety rose bloom cluster (never a plain ball!)
    const petalMat = mat(flowerCol, { roughness: 0.42 });
    const coreMat = mat(flowerCol, { roughness: 0.55 });
    [[0, 0.36, 0], [0.055, 0.32, 0.04], [-0.05, 0.33, -0.03]].forEach(([bx, by, bz]) => {
      addMesh(new THREE.TorusGeometry(0.026, 0.014, 7, 12), petalMat, bx, by, bz, g, false).rotation.x = Math.PI / 2;
      addMesh(getSphGeo(0.02, 6, 5), coreMat, bx, by + 0.008, bz, g, false);
    });
  }
  parent.add(g);
}

function buildHeelShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.11, 0.09); s.quadraticCurveTo(-0.02, 0.09, 0.06, 0.015); s.lineTo(0.14, 0.015);
  s.quadraticCurveTo(0.15, 0.045, 0.09, 0.05); s.quadraticCurveTo(0.02, 0.07, -0.06, 0.14);
  s.lineTo(-0.11, 0.13); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.062, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
}
const heelGeo = buildHeelShape(); heelGeo.translate(0, 0, -0.031);

function addShoe(x, y, z, color, style = 'heel', rotY = 0, parent = scene) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
  const upper = mat(color, { roughness: style === 'heel' ? 0.24 : 0.4, metalness: color === '#d9b36c' ? 0.65 : 0.08 });
  const sole = mat('#1d1917', { roughness: 0.55 });
  if (style === 'heel') { addMesh(heelGeo, upper, 0, 0.005, 0, g, false); box(0.016, 0.095, 0.016, sole, -0.098, 0.048, 0, g, false); }
  else if (style === 'wedge') { box(0.22, 0.052, 0.066, mat('#b49065'), 0, 0.026, 0, g, false).rotation.z = -0.08; box(0.09, 0.035, 0.068, upper, 0.045, 0.062, 0, g, false); box(0.065, 0.055, 0.066, upper, -0.065, 0.072, 0, g, false); }
  else if (style === 'loafer') { box(0.24, 0.024, 0.082, sole, 0, 0.012, 0, g, false); box(0.21, 0.056, 0.078, upper, 0, 0.048, 0, g, false); addMesh(getSphGeo(0.04, 6, 5), upper, 0.09, 0.044, 0, g, false).scale.set(1.25, 0.7, 0.96); }
  else { box(0.22, 0.018, 0.074, sole, 0, 0.009, 0, g, false); box(0.06, 0.024, 0.076, upper, 0.04, 0.028, 0, g, false); box(0.04, 0.024, 0.076, upper, -0.04, 0.028, 0, g, false); }
  parent.add(g);
}
function addRedChair(x, y, z, rotY = 0, parent = scene) {
  const ch = new THREE.Group(); ch.position.set(x, y, z); ch.rotation.y = rotY;
  const red = mat('#b8252c', { roughness: 0.35 });
  box(0.42, 0.04, 0.42, red, 0, 0.44, 0, ch, false); box(0.42, 0.38, 0.04, red, 0, 0.64, -0.19, ch, false);
  [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([lx, lz]) => box(0.04, 0.44, 0.04, red, lx, 0.22, lz, ch, false));
  parent.add(ch);
}
function addACUnit(x, y, z, rotY = 0, parent = scene) {
  const ac = new THREE.Group(); ac.position.set(x, y, z); ac.rotation.y = rotY;
  box(0.95, 0.28, 0.22, frameWhiteMat, 0, 0, 0, ac, false); box(0.86, 0.04, 0.03, mat('#34363c'), 0, -0.1, 0.11, ac, false); parent.add(ac);
}

// ---------- 1. BREEZE CRAFT HOUSE ----------
const craft = new THREE.Group(); scene.add(craft);
box(1.38, 2.75, 0.04, glassMat, -3.32, 1.4, 0, craft, false);
box(1.38, 2.75, 0.04, glassMat, -0.78, 1.4, 0, craft, false);
[-4.0, -2.62, -1.48, -0.1].forEach((mx) => box(0.06, 3.18, 0.09, frameWhiteMat, mx, 1.6, 0, craft, true));
box(4.0, 0.07, 0.09, frameWhiteMat, -2.05, 2.76, 0, craft, true);
createGlassDoor(-2.62, 1.14, 'left', 'craft', 'Click to enter Breeze Craft House');

box(1.15, 0.018, 0.56, mat('#1c3c8a', { roughness: 0.96 }), -2.05, 0.088, 0.34, craft, false);
box(1.15, 0.02, 0.12, mat('#a81b25', { roughness: 0.96 }), -2.05, 0.09, 0.22, craft, false);
box(1.15, 0.02, 0.12, mat('#a81b25', { roughness: 0.96 }), -2.05, 0.09, 0.46, craft, false);

const arch = new THREE.Group(); arch.position.set(-3.88, 0.08, 1.35); arch.rotation.y = 0.55;
addMesh(new THREE.TorusGeometry(0.62, 0.018, 8, 32, Math.PI * 1.1), goldMetalMat, 0, 1.05, 0, arch, false).rotation.z = -0.16;
box(0.025, 1.0, 0.025, goldMetalMat, -0.58, 0.5, 0, arch, false); box(0.025, 1.0, 0.025, goldMetalMat, 0.58, 0.5, 0, arch, false); craft.add(arch);

for (let t = 0; t < 4; t++) {
  const sy = 0.52 + t * 0.56;
  box(1.3, 0.035, 0.38, frameWhiteMat, -3.32, sy, -0.26, craft, false);
  box(1.3, 0.035, 0.38, frameWhiteMat, -0.78, sy, -0.26, craft, false);
  for (let k = -1; k <= 1; k++) {
    addPottedPlant(-3.32 + k * 0.38, sy + 0.02, -0.26, 0.85, craft, t === 2 && k === 0 ? '#e85b6a' : null);
    if (t === 1) addPottedPlant(-0.78 + k * 0.38, sy + 0.02, -0.26, 0.82, craft, '#f4c430');
    else box(0.28, 0.24, 0.24, mat(['#e3dcd0', '#b999d0', '#e4a8b6', '#d3ae66'][(t + k + 4) % 4]), -0.78 + k * 0.38, sy + 0.14, -0.26, craft, false);
  }
}
addPottedPlant(-3.72, 0.08, 0.35, 1.45, craft); addPottedPlant(-0.42, 0.08, 0.35, 1.38, craft);

box(0.05, 0.03, 5.4, emissiveMat('#fff6e5', 1.35), -3.02, 3.2, -3.9, craft, false);
box(0.05, 0.03, 5.4, emissiveMat('#fff6e5', 1.35), -1.08, 3.2, -3.9, craft, false);
box(2.1, 0.03, 0.05, emissiveMat('#fff6e5', 1.35), -2.05, 3.2, -6.4, craft, false);
const craftL = new THREE.PointLight('#ffebd0', 7.2, 11.5); craftL.position.set(-2.05, 2.65, -4.3); scene.add(craftL);

const fan = new THREE.Group(); fan.position.set(-2.05, 3.04, -3.3);
addMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), creamRackMat, 0, 0.12, 0, fan, false);
addMesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 16), creamRackMat, 0, -0.02, 0, fan, false);
for (let i = 0; i < 3; i++) { const b = box(0.62, 0.015, 0.09, creamRackMat, 0, -0.02, 0, fan, false); b.rotation.y = (i * Math.PI * 2) / 3; b.translateX(0.35); }
craft.add(fan);

addMesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 48), emissiveMat('#ffd98a', 1.15), -2.05, 1.98, -7.56, craft, false).rotation.x = Math.PI / 2;
const craftLogoMat = new THREE.MeshBasicMaterial({ map: makeFallbackCraft(), toneMapped: true });
addMesh(new THREE.CircleGeometry(0.54, 48), craftLogoMat, -2.05, 1.98, -7.52, craft, false);
addMesh(new THREE.RingGeometry(0.55, 0.72, 48), new THREE.MeshBasicMaterial({ color: '#ffe196', transparent: true, opacity: 0.26, side: THREE.DoubleSide }), -2.05, 1.98, -7.59, craft, false);
box(0.24, 0.28, 0.03, steelDarkMat, -2.05, 2.74, -7.57, craft, false);
box(0.18, 0.22, 0.035, mat('#c8b79f'), -2.05, 2.74, -7.57, craft, false);

box(2.05, 0.045, 0.68, mat('#dfd7ca', { roughness: 0.34 }), -2.05, 0.88, -6.58, craft, true);
box(2.08, 0.05, 0.025, steelDarkMat, -2.05, 0.88, -6.24, craft, false);
[[-3.02, -6.28], [-1.08, -6.28], [-3.02, -6.88], [-1.08, -6.88]].forEach(([tx, tz]) => box(0.035, 0.88, 0.035, steelDarkMat, tx, 0.44, tz, craft, false));
const binMat = mat('#b4bac4', { transparent: true, opacity: 0.74, roughness: 0.32 });
for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) box(0.42, 0.32, 0.42, binMat, -2.74 + i * 0.46, 0.18 + r * 0.35, -6.48, craft, false);

// Replace geometric flower balls with photorealistic botanical rose & foliage wall panels + real bouquet on counter!
function createRoseWallTexture(variant = 'red') {
  const c = document.createElement('canvas'); c.width = lowEnd ? 256 : 384; c.height = lowEnd ? 512 : 768;
  const g = c.getContext('2d');
  // Deep natural botanical foliage shadow backing
  g.fillStyle = '#182b1d'; g.fillRect(0, 0, 512, 1024);
  const drawLeaf = (x, y, rx, ry, ang, col) => {
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -ry * 0.8); g.lineTo(0, ry * 0.8); g.stroke();
    g.restore();
  };
  const drawRose = (x, y, r, outer, mid, inner) => {
    g.save(); g.translate(x, y);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillStyle = outer;
      g.beginPath(); g.ellipse(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.56, r * 0.42, a, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      g.fillStyle = mid;
      g.beginPath(); g.ellipse(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, r * 0.38, r * 0.28, a, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = inner; g.beginPath(); g.arc(0, 0, r * 0.2, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const leafCols = variant === 'red' ? ['#1f4528', '#2c5c36', '#3a6e43', '#16351e'] : ['#4a6b59', '#5c7f6b', '#3a5948', '#6f8f7c'];
  for (let i = 0; i < 190; i++) {
    drawLeaf((i * 97) % 512, (i * 61) % 1024, 18 + (i % 16), 34 + (i % 24), (i * 1.1) % 6.28, leafCols[i % leafCols.length]);
  }
  const roseCount = variant === 'red' ? 38 : 32;
  for (let i = 0; i < roseCount; i++) {
    const rx = 56 + ((i * 139) % 400), ry = 48 + ((i * 89) % 928), rr = 26 + (i % 14);
    if (variant === 'red') {
      if (i % 5 === 0) drawRose(rx, ry, rr * 0.88, '#e8dfd2', '#f3ede2', '#fffdf8'); // accent ivory rose
      else drawRose(rx, ry, rr, '#7e0a16', '#b81122', '#e01d32'); // deep velvety crimson rose
    } else {
      if (i % 4 === 0) drawRose(rx, ry, rr * 0.85, '#920e1b', '#c61829', '#e22a3d'); // romantic crimson accent
      else drawRose(rx, ry, rr, '#ddd4c4', '#efe8da', '#fffdf8'); // creamy ivory rose
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
}

const leftRoseTex = createRoseWallTexture('red');
const rightRoseTex = createRoseWallTexture('ivory');
// Lush curved vertical rose columns flanking the glowing circular logo (zero geometric balls!)
const colL = addMesh(new THREE.CylinderGeometry(0.32, 0.34, 2.85, 24, 1, false, -Math.PI * 0.5, Math.PI), mat('#fff', { map: leftRoseTex, roughness: 0.72 }), -3.2, 1.55, -7.6, craft, false);
colL.rotation.y = Math.PI * 0.5;
const colR = addMesh(new THREE.CylinderGeometry(0.32, 0.34, 2.85, 24, 1, false, -Math.PI * 0.5, Math.PI), mat('#fff', { map: rightRoseTex, roughness: 0.72 }), -0.9, 1.55, -7.6, craft, false);
colR.rotation.y = Math.PI * 0.5;

// Real photo textures for framed floral bouquet prints on counter!
const bouquetCardTexL = new THREE.TextureLoader().load('assets/ref-red-roses.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; });
const bouquetCardTexR = new THREE.TextureLoader().load('assets/ref-ivory-roses.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; });
box(0.56, 0.38, 0.03, steelDarkMat, -2.6, 1.09, -6.58, craft, false);
addMesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshBasicMaterial({ map: bouquetCardTexL }), -2.6, 1.09, -6.56, craft, false);
box(0.36, 0.48, 0.03, steelDarkMat, -1.5, 1.14, -6.58, craft, false);
addMesh(new THREE.PlaneGeometry(0.31, 0.43), new THREE.MeshBasicMaterial({ map: bouquetCardTexR }), -1.5, 1.14, -6.56, craft, false);

addACUnit(-3.84, 2.55, -2.4, Math.PI / 2, craft);
addMesh(new THREE.PlaneGeometry(6.3, 2.2), mat('#fff', { map: createCraftShelfBackdrop('left'), roughness: 0.72 }), -3.93, 1.15, -3.9, craft, false).rotation.y = Math.PI / 2;
addMesh(new THREE.PlaneGeometry(6.3, 2.2), mat('#fff', { map: createCraftShelfBackdrop('right'), roughness: 0.72 }), -0.17, 1.15, -3.9, craft, false).rotation.y = -Math.PI / 2;
const giftCols = ['#dc7e8e', '#1d1c22', '#c81e2b', '#e28040', '#ebe3d6', '#caa460', '#b898d0', '#76b6e0'];
for (let t = 0; t < 5; t++) {
  const sy = 0.42 + t * 0.46;
  box(0.42, 0.03, 6.2, creamRackMat, -3.76, sy, -3.9, craft, false);
  box(0.42, 0.03, 6.2, creamRackMat, -0.34, sy, -3.9, craft, false);
  for (let i = 0; i < 12; i++) {
    const iz = -1.1 - i * 0.5, cl = giftCols[(i + t * 3) % giftCols.length];
    if (t === 4) { addMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14 + (i % 2) * 0.06, 14), mat(cl), -3.74, sy + 0.1, iz, craft, false); box(0.18, 0.24, 0.22, mat(giftCols[(i + 2) % giftCols.length]), -0.36, sy + 0.14, iz, craft, false); }
    else if (t === 2) { for (let p = 0; p < 4; p++) box(0.08, 0.16, 0.04, mat(giftCols[(i + p) % giftCols.length]), -3.7, sy + 0.095, iz + p * 0.07 - 0.1, craft, false); box(0.18, 0.18, 0.26, mat(cl), -0.36, sy + 0.11, iz, craft, false); }
    else { box(0.2, 0.22, 0.24, mat(cl, { roughness: 0.4 }), -3.74, sy + 0.13, iz, craft, false); box(0.2, 0.2, 0.26, mat(giftCols[(i + t + 1) % giftCols.length], { roughness: 0.36 }), -0.36, sy + 0.12, iz, craft, false); }
  }
}
box(0.12, 0.18, 0.26, mat('#edd892', { roughness: 0.34 }), -0.5, 1.54, -4.1, craft, false);
addMesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20, Math.PI), mat('#e098a8'), -0.5, 1.65, -4.1, craft, false).rotation.y = Math.PI / 2;
addRedChair(-0.72, 0.015, -1.9, -2.1, craft);

// ---------- 2. BREEZE FOOTWEAR & FANCY ----------
const shoe = new THREE.Group(); scene.add(shoe);
box(1.98, 2.75, 0.04, glassMat, 3.04, 1.4, 0, shoe, false);
[0.1, 1.98, 4.0].forEach((mx) => box(0.06, 3.18, 0.09, frameWhiteMat, mx, 1.6, 0, shoe, true));
box(4.0, 0.07, 0.09, frameWhiteMat, 2.05, 2.76, 0, shoe, true);
createGlassDoor(0.14, 1.78, 'left', 'footwear', 'Click to enter Breeze Footwear & Fancy');

box(1.1, 0.018, 0.52, mat('#4e382e', { roughness: 0.96 }), 1.05, 0.088, 0.34, shoe, false);
[2.75, 3.42].forEach((cx, ci) => {
  box(0.56, 0.14, 0.44, mat('#25824f', { roughness: 0.58 }), cx, 0.07, 0.65, shoe, true);
  addShoe(cx - 0.12, 0.14, 0.65, ci ? '#c81e2b' : '#262426', 'flat', 0.25, shoe);
  addShoe(cx + 0.12, 0.14, 0.65, ci ? '#d9b36c' : '#8b5e3c', 'flat', -0.2, shoe);
});

const shoePal = ['#1e1c21', '#d9b36c', '#c81e2b', '#e0bcc0', '#ebe0d0', '#8b5b3e', '#c9a690', '#4d3629'];
for (let t = 0; t < 6; t++) {
  const sy = 0.42 + t * 0.42;
  box(1.86, 0.025, 0.32, glassMat, 3.04, sy, -0.32, shoe, false);
  box(1.84, 0.016, 0.022, emissiveMat('#ffd97a', 1.3), 3.04, sy - 0.015, -0.18, shoe, false);
  for (let k = 0; k < 6; k++) addShoe(2.26 + k * 0.3, sy + 0.015, -0.32, shoePal[(k + t * 2) % shoePal.length], t % 2 ? 'wedge' : 'heel', -0.45, shoe);
}
[1.15, 2.95].forEach((lx) => [-1.2, -3.1, -5.0, -6.9, -8.8].forEach((lz) => box(0.32, 0.02, 0.32, emissiveMat('#fff8ec', 1.45), lx, 3.2, lz, shoe, false)));
box(0.06, 0.04, 5.2, frameWhiteMat, 2.32, 3.16, -4.6, shoe, false);
[-2.6, -3.9, -5.2, -6.5].forEach((sz) => { addMesh(new THREE.CylinderGeometry(0.04, 0.045, 0.14, 12), frameWhiteMat, 2.32, 3.08, sz, shoe, false).rotation.x = 0.4; });

const shoeL = new THREE.PointLight('#fff0d2', 7.6, 13.5); shoeL.position.set(2.05, 2.75, -5.2); scene.add(shoeL);

const shoeLogoFrame = box(1.9, 1.32, 0.05, mat('#060608', { roughness: 0.2 }), 0.14, 2.32, -2.6, shoe, false); shoeLogoFrame.rotation.y = Math.PI / 2;
const shoeLogoGlow = box(1.98, 1.4, 0.02, emissiveMat('#c81e2b', 0.9), 0.11, 2.32, -2.6, shoe, false); shoeLogoGlow.rotation.y = Math.PI / 2;
const shoeLogoMat = new THREE.MeshBasicMaterial({ map: makeFallbackFootwear(), toneMapped: true });
const shoeLogoPlane = addMesh(new THREE.PlaneGeometry(1.76, 1.24), shoeLogoMat, 0.175, 2.32, -2.6, shoe, false); shoeLogoPlane.rotation.y = Math.PI / 2;

for (let t = 0; t < 5; t++) {
  const sy = 0.56 + t * 0.42;
  box(0.32, 0.024, 6.4, glassMat, 3.82, sy, -4.1, shoe, false);
  box(0.018, 0.018, 6.38, emissiveMat('#ffd97a', 1.3), 3.68, sy - 0.014, -4.1, shoe, false);
  for (let i = 0; i < 18; i++) addShoe(3.8, sy + 0.015, -1.15 - i * 0.34, shoePal[(i + t * 3) % shoePal.length], t >= 3 ? 'heel' : t === 2 ? 'wedge' : t === 1 ? 'flat' : 'loafer', Math.PI - 0.35, shoe);
}
const boxTex = createShoeBoxBackdrop();
box(0.42, 0.48, 6.4, mat('#fff', { map: boxTex, roughness: 0.52 }), 3.78, 0.24, -4.1, shoe, false);
box(0.36, 0.03, 6.4, frameWhiteMat, 3.82, 2.66, -4.1, shoe, false);
for (let p = 0; p < 10; p++) addPottedPlant(3.8, 2.68, -1.2 - p * 0.62, 0.88 + (p % 2) * 0.14, shoe, p % 3 === 0 ? '#f4a4b8' : p % 4 === 1 ? '#ffd166' : null);

const orangeFan = new THREE.Group(); orangeFan.position.set(3.86, 2.74, -5.2); orangeFan.rotation.y = -Math.PI / 2;
addMesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24), mat('#e07b18'), 0, 0, 0, orangeFan, false);
const orangeBlades = new THREE.Group();
for (let i = 0; i < 3; i++) { const ob = box(0.18, 0.07, 0.015, mat('#f39c12'), 0, 0, 0, orangeBlades, false); ob.rotation.z = (i * Math.PI * 2) / 3; ob.translateX(0.1); }
orangeFan.add(orangeBlades); shoe.add(orangeFan);

box(0.86, 0.88, 1.55, mat('#8b5c34', { roughness: 0.46 }), 0.56, 0.44, -4.65, shoe, true);
box(0.9, 0.04, 1.6, frameWhiteMat, 0.56, 0.89, -4.65, shoe, false);
const glassesSpinner = new THREE.Group(); glassesSpinner.position.set(0.75, 1.38, -4.15);
addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.86, 6), mat('#1f1f25', { roughness: 0.35 }), 0, 0, 0, glassesSpinner, false);
for (let r = 0; r < 5; r++) for (let a = 0; a < 6; a++) {
  const ang = (a / 6) * Math.PI * 2;
  const gl = box(0.1, 0.042, 0.02, mat(a % 2 ? '#111' : '#d9b36c'), Math.cos(ang) * 0.17, -0.28 + r * 0.14, Math.sin(ang) * 0.17, glassesSpinner, false);
  gl.rotation.y = -ang + Math.PI / 2;
}
shoe.add(glassesSpinner);

box(0.54, 0.44, 1.85, mat('#fff', { map: boxTex, roughness: 0.55 }), 0.44, 0.22, -2.55, shoe, false);
for (let s = 0; s < 5; s++) addShoe(0.46, 0.45, -1.85 - s * 0.34, shoePal[(s + 2) % shoePal.length], 'flat', 0.2, shoe);

box(1.5, 0.015, 2.2, mat('#24592a', { roughness: 0.96 }), 1.2, 0.02, -8.35, shoe, false);
addRedChair(1.05, 0.015, -7.4, 0.55, shoe);
addACUnit(2.05, 2.55, -10.1, 0, shoe);
for (let t = 0; t < 6; t++) {
  const sy = 0.35 + t * 0.34;
  box(3.75, 0.028, 0.38, frameWhiteMat, 2.05, sy, -10.02, shoe, false);
  for (let i = 0; i < 12; i++) addShoe(0.45 + i * 0.29, sy + 0.015, -10.02, shoePal[(i + t) % shoePal.length], i % 2 ? 'loafer' : 'flat', -0.25, shoe);
}
box(3.75, 0.62, 0.42, mat('#fff', { map: boxTex, roughness: 0.6 }), 2.05, 2.86, -10.02, shoe, false);

// ---------- Load Real User Logos ----------
setProgress(65);
const texLoader = new THREE.TextureLoader();
let ready = 0;
function onAsset() {
  ready++;
  setProgress(60 + ready * 20);
  needsStaticRender = true;
}
texLoader.load('assets/opt/logo-craft-house.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
  tex.repeat.set(0.88, 0.88); tex.offset.set(0.06, 0.06);
  craftLogoMat.map = tex; craftLogoMat.needsUpdate = true; onAsset();
}, undefined, onAsset);
texLoader.load('assets/opt/logo-footwear-fancy.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
  if (tex.image && tex.image.width && tex.image.height) {
    const aspect = tex.image.width / tex.image.height;
    const h = Math.min(1.22, 1.82 / aspect), w = h * aspect;
    shoeLogoPlane.geometry.dispose(); shoeLogoPlane.geometry = new THREE.PlaneGeometry(w, h);
    shoeLogoFrame.geometry.dispose(); shoeLogoFrame.geometry = new THREE.BoxGeometry(w + 0.14, h + 0.12, 0.05);
    shoeLogoGlow.geometry.dispose(); shoeLogoGlow.geometry = new THREE.BoxGeometry(w + 0.24, h + 0.22, 0.02);
  }
  shoeLogoMat.map = tex; shoeLogoMat.needsUpdate = true; onAsset();
}, undefined, onAsset);
// Loader timing is smoothly driven by index.html (0% -> 100% + gold slide wipe); keep scene refreshed once ready
setTimeout(() => { needsStaticRender = true; }, 1800);

// ---------- Camera Choreography ----------
const scrollShots = [
  [new THREE.Vector3(-0.6, 2.35, 13.6), new THREE.Vector3(-2.6, 1.65, 0)],
  [new THREE.Vector3(0, 1.95, 7.2), new THREE.Vector3(0, 1.95, 0)],
  [new THREE.Vector3(-2.05, 1.55, 2.55), new THREE.Vector3(-2.05, 1.6, -5.5)],
  [new THREE.Vector3(1.75, 1.52, 2.65), new THREE.Vector3(2.25, 1.52, -6.5)],
  [new THREE.Vector3(0, 2.6, 10.6), new THREE.Vector3(0, 1.75, -0.5)],
];

const CINEMATIC_PATHS = {
  craft: {
    label: 'Cinematic Tour Â· Breeze Craft House', duration: 15,
    keyframes: [
      { pos: [-2.05, 1.68, 5.2], look: [-2.05, 1.75, -1.5], openCraft: 0.2 },
      { pos: [-2.05, 1.52, 1.9], look: [-2.05, 1.6, -6.2], openCraft: 1.0 },
      { pos: [-2.05, 1.48, -1.6], look: [-2.05, 1.58, -7.5], openCraft: 1.0 },
      { pos: [-1.85, 1.48, -3.4], look: [-3.7, 1.52, -3.9], openCraft: 1.0 },
      { pos: [-2.25, 1.48, -4.3], look: [-0.35, 1.48, -4.2], openCraft: 1.0 },
      { pos: [-2.05, 1.48, -4.2], look: [-2.05, 1.76, -7.52], openCraft: 1.0 },
      { pos: [-1.25, 1.58, -1.2], look: [-2.1, 1.55, -7.4], openCraft: 0.9 },
    ],
  },
  footwear: {
    label: 'Cinematic Tour Â· Breeze Footwear & Fancy', duration: 17,
    keyframes: [
      { pos: [1.55, 1.68, 5.4], look: [2.05, 1.75, -1.5], openFoot: 0.2 },
      { pos: [1.35, 1.52, 2.0], look: [2.15, 1.52, -6.5], openFoot: 1.0 },
      { pos: [1.55, 1.48, -1.8], look: [2.6, 1.42, -5.8], openFoot: 1.0 },
      { pos: [1.45, 1.48, -3.8], look: [3.8, 1.62, -4.2], openFoot: 1.0 },
      { pos: [2.45, 1.48, -5.2], look: [0.65, 1.28, -4.4], openFoot: 1.0 },
      { pos: [1.95, 1.52, -6.4], look: [2.05, 1.48, -10.0], openFoot: 1.0 },
      { pos: [1.45, 1.62, -1.4], look: [2.45, 1.45, -8.5], openFoot: 0.9 },
    ],
  },
};

const state = { p: 0 };
let mode = 'scroll', activeZone = 'exterior', tourTimer = 0;
const freeCam = { pos: new THREE.Vector3(0, 1.9, 9.5), targetPos: new THREE.Vector3(0, 1.9, 9.5), yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, dragging: false, lx: 0, ly: 0 };
const FREE_PRESETS = {
  exterior: { pos: [0, 2.1, 9.8], yaw: 0, pitch: -0.02, label: 'Free Look Â· Exterior' },
  craft: { pos: [-2.05, 1.48, -1.5], yaw: 0, pitch: 0.04, label: 'Free Look Â· Breeze Craft House (Drag 360Â°)' },
  footwear: { pos: [1.8, 1.48, -1.7], yaw: -0.1, pitch: 0.02, label: 'Free Look Â· Breeze Footwear & Fancy (Drag 360Â°)' },
};

let isHeroVisible = true;
let isTabVisible = !document.hidden;
let needsStaticRender = true;
let didFirstRender = false;
let mobileAnimUntil = 0;
let lastMobileDraw = 0;
let activeCamTween = null;

const dockBtns = document.querySelectorAll('[data-home-view]');
const setDock = (z) => dockBtns.forEach((b) => b.classList.toggle('active', b.dataset.homeView === z));

function switchHomeView(zone, instant = false) {
  needsStaticRender = true;
  mobileAnimUntil = performance.now() + 1800;
  if (zone === 'overview') {
    mode = 'scroll'; activeZone = 'exterior';
    doors.craft.target = 0.25; doors.footwear.target = 0.25;
    setDock('overview');
    return;
  }
  const p = FREE_PRESETS[zone] || FREE_PRESETS.exterior;
  activeZone = zone; mode = 'free';
  freeCam.targetPos.set(...p.pos); freeCam.targetYaw = p.yaw; freeCam.targetPitch = p.pitch;
  if (instant) {
    freeCam.pos.copy(freeCam.targetPos); freeCam.yaw = p.yaw; freeCam.pitch = p.pitch;
    camera.position.copy(freeCam.pos);
    doors.craft.open = doors.craft.target = zone === 'craft' ? 1.0 : 0.25;
    doors.footwear.open = doors.footwear.target = zone === 'footwear' ? 1.0 : 0.25;
  } else {
    freeCam.pos.copy(camera.position);
    if (window.gsap) {
      if (activeCamTween) activeCamTween.kill();
      activeCamTween = gsap.to(freeCam.pos, {
        x: freeCam.targetPos.x, y: freeCam.targetPos.y, z: freeCam.targetPos.z,
        duration: 1.15, ease: 'power3.inOut'
      });
    }
    doors.craft.target = zone === 'craft' ? 1.0 : 0.25;
    doors.footwear.target = zone === 'footwear' ? 1.0 : 0.25;
  }
  setDock(zone);
}

dockBtns.forEach((b) => b.addEventListener('click', () => switchHomeView(b.dataset.homeView, false)));

canvas.addEventListener('pointerdown', (e) => { if (mode !== 'free') return; freeCam.dragging = true; freeCam.lx = e.clientX; freeCam.ly = e.clientY; canvas.setPointerCapture(e.pointerId); needsStaticRender = true; mobileAnimUntil = performance.now() + 1600; });
canvas.addEventListener('pointermove', (e) => {
  if (mode === 'free' && freeCam.dragging) {
    freeCam.targetYaw += (e.clientX - freeCam.lx) * 0.0045;
    freeCam.targetPitch = THREE.MathUtils.clamp(freeCam.targetPitch + (e.clientY - freeCam.ly) * 0.0032, -0.42, 0.42);
    freeCam.lx = e.clientX; freeCam.ly = e.clientY;
    needsStaticRender = true;
    mobileAnimUntil = performance.now() + 1600;
  }
});
canvas.addEventListener('pointerup', () => { freeCam.dragging = false; });
canvas.addEventListener('pointercancel', () => { freeCam.dragging = false; });

if (location.hash === '#craft') { setProgress(100); loader && loader.classList.add('done'); switchHomeView('craft', true); }
else if (location.hash === '#footwear') { setProgress(100); loader && loader.classList.add('done'); switchHomeView('footwear', true); }
else if (window.__BREEZE_INITIAL_VIEW && window.__BREEZE_INITIAL_VIEW !== 'overview') { setProgress(100); loader && loader.classList.add('done'); switchHomeView(window.__BREEZE_INITIAL_VIEW, false); }
else if (location.hash === '#skip') { setProgress(100); loader && loader.classList.add('done'); }

const stage3d = document.querySelector('.hero-stage-3d');
const heroSection = stage3d || document.querySelector('.hero-3d');

function resize() {
  const w = heroSection ? heroSection.clientWidth : innerWidth;
  const h = heroSection ? heroSection.clientHeight : innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = innerWidth <= 1060 ? (camera.aspect < 1.15 ? 58 : 50) : 46;
  camera.updateProjectionMatrix();
  if (innerWidth <= 1060) {
    scrollShots[0][0].set(0, 2.05, camera.aspect < 1.15 ? 16.5 : 14.0);
    scrollShots[0][1].set(0, 1.72, 0);
  } else {
    scrollShots[0][0].set(-0.6, 2.35, 13.6);
    scrollShots[0][1].set(-2.6, 1.65, 0);
  }
  needsStaticRender = true;
}
let resizeRaf = 0;
addEventListener('resize', () => {
  if (resizeRaf) return;
  resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
}, { passive: true });
addEventListener('scroll', () => {
  if (lowEnd && isHeroVisible) {
    needsStaticRender = true;
    mobileAnimUntil = performance.now() + 600;
  }
}, { passive: true });
resize();

// Pause 3D loop completely when hero scrolls off-screen or tab is hidden!
if ('IntersectionObserver' in window && heroSection) {
  new IntersectionObserver((entries) => {
    isHeroVisible = entries[0].isIntersecting;
    if (isHeroVisible) needsStaticRender = true;
  }, { threshold: 0.02 }).observe(heroSection);
}
document.addEventListener('visibilitychange', () => {
  isTabVisible = !document.hidden;
  if (isTabVisible) needsStaticRender = true;
});

// Clean GPU memory disposal on unload
addEventListener('pagehide', () => {
  renderer.setAnimationLoop(null);
  if (activeCamTween) activeCamTween.kill();
  _geoCache.forEach((g) => g.dispose());
  _matCache.forEach((m) => m.dispose());
  renderer.dispose();
});

const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpLookB = new THREE.Vector3();
let lastMs = performance.now();
renderer.setAnimationLoop((ms) => {
  if (!isHeroVisible || !isTabVisible) return;
  const loaderActive = loader && !loader.classList.contains('done');
  // Avoid starving mobile CPU while the opaque black launch screen is visible
  if (loaderActive && didFirstRender) return;
  if (prefersReduced && !needsStaticRender) return;
  // On mobile/low-end, render crisp frames on load + interactions (drastically cuts TBT & battery drain)
  if (lowEnd && didFirstRender && !needsStaticRender && ms > mobileAnimUntil) return;
  if (lowEnd && didFirstRender && (ms - lastMobileDraw) < 42) return;
  didFirstRender = true;
  needsStaticRender = false;
  lastMobileDraw = ms;
  const dt = Math.min(0.05, (ms - lastMs) / 1000); lastMs = ms;
  const t = prefersReduced ? 0 : ms * 0.001;
  fan.rotation.y = t * 4.5; orangeBlades.rotation.z = t * 5.2; glassesSpinner.rotation.y = t * 0.42;
  stringBulbs.forEach((b) => { b.mat.emissiveIntensity = 1.15 + Math.sin(t * 2.3 + b.phase) * 0.4; });

  if (mode === 'tour') {
    const path = CINEMATIC_PATHS[activeZone];
    tourTimer = Math.min(tourTimer + dt, path.duration);
    const kfs = path.keyframes, scaled = (tourTimer / path.duration) * (kfs.length - 1);
    const idx = Math.min(Math.floor(scaled), kfs.length - 2), f = THREE.MathUtils.smoothstep(scaled - idx, 0, 1);
    tmpP.set(...kfs[idx].pos).lerp(tmpD.set(...kfs[idx + 1].pos), f);
    tmpL.set(...kfs[idx].look).lerp(tmpLookB.set(...kfs[idx + 1].look), f);
    camera.position.lerp(tmpP, 0.08); camera.lookAt(tmpL);
    doors.craft.target = kfs[idx + 1].openCraft ?? 0.25; doors.footwear.target = kfs[idx + 1].openFoot ?? 0.25;
    if (tourTimer >= path.duration) enterFreeLook(activeZone);
  } else if (mode === 'free') {
    if (!activeCamTween || !activeCamTween.isActive()) freeCam.pos.lerp(freeCam.targetPos, 0.08);
    freeCam.yaw = THREE.MathUtils.lerp(freeCam.yaw, freeCam.targetYaw, 0.09);
    freeCam.pitch = THREE.MathUtils.lerp(freeCam.pitch, freeCam.targetPitch, 0.09);
    camera.position.copy(freeCam.pos);
    tmpD.set(-Math.sin(freeCam.yaw) * Math.cos(freeCam.pitch), Math.sin(freeCam.pitch), -Math.cos(freeCam.yaw) * Math.cos(freeCam.pitch));
    camera.lookAt(tmpL.copy(camera.position).add(tmpD));
  } else {
    const idx = Math.min(Math.floor(state.p), scrollShots.length - 2), f = THREE.MathUtils.smoothstep(state.p - idx, 0, 1);
    tmpP.lerpVectors(scrollShots[idx][0], scrollShots[idx + 1][0], f);
    tmpL.lerpVectors(scrollShots[idx][1], scrollShots[idx + 1][1], f);
    camera.position.copy(tmpP); camera.lookAt(tmpL);
    doors.craft.target = state.p > 1.3 && state.p < 2.8 ? 1.0 : 0.25;
    doors.footwear.target = state.p > 2.3 && state.p < 3.6 ? 1.0 : 0.25;
  }

  ['craft', 'footwear'].forEach((k) => {
    const d = doors[k]; if (!d.group) return;
    d.open = THREE.MathUtils.lerp(d.open, d.target, 0.06);
    d.group.rotation.y = d.dir * d.open * 1.15;
  });
  renderer.render(scene, camera);
  if (stage3d && !stage3d.classList.contains('stage-live')) stage3d.classList.add('stage-live');
});
