/* =====================================================================
   3D kuća – konfigurator solarne elektrane (Three.js)
   Sve je proceduralno (bez vanjskih slika): kuća, krovovi, paneli,
   inverter, baterija, auto s punjačem, dvorište, putanja sunca.
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const D = Math.PI / 180;
const E = {
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; }
};
const lerp = (a, b, k) => a + (b - a) * k;

/* ---------- dimenzije ---------- */
const H = 6.0;            // visina zidova (prizemlje + sprat)
const HW = 5.5, HD = 4.5; // pola širine / dubine kuće
const OH = 0.5;           // prepust krova
const PITCH = 33 * D;
const RIDGE = H + HD * Math.tan(PITCH);
const SLOPE_L = (HD + OH) / Math.cos(PITCH);
const RT = 0.2;           // debljina krova
const PLOT_R = 14;
const PW = 1.134, PL = 1.722, GAP = 0.025; // panel 450 W
const HOUSE_X = -2;       // pomak kuće na placu (zbog garaže)
const GAR = { x0: 5.5, x1: 9.5, z0: -4.5, z1: 1.5, hf: 3.0, pitch: 8 * D };
GAR.hb = GAR.hf + (GAR.z1 - GAR.z0) * Math.tan(GAR.pitch);

/* ---------- pomoćne funkcije za teksture ---------- */
function rng(seed) { let s = seed; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvas(w, h, draw, seed = 7) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(seed)); return c; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function gray(c) {
  const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d');
  x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, g.width, g.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = p[i + 1] = p[i + 2] = l; }
  x.putImageData(d, 0, 0); return g;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function makeTextures() {
  const T = {};
  const grass = canvas(512, 512, (g, w, h, r) => {
    g.fillStyle = '#6b9446'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) { g.fillStyle = hsl(80 + r() * 30, 30 + r() * 25, 28 + r() * 20, .28); g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 22, 0, 7); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 16000; i++) { const x = r() * w, y = r() * h; g.strokeStyle = hsl(78 + r() * 38, 38 + r() * 25, 26 + r() * 32, .75); g.lineWidth = .8 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 6); g.stroke(); }
  }, 11);
  T.grass = tex(grass, [9, 9]); T.grassB = tex(gray(grass), [9, 9], false);

  T.soil = tex(canvas(1024, 128, (g, w, h, r) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f5a2a'); gr.addColorStop(.12, '#4b3826'); gr.addColorStop(.5, '#6b4b33'); gr.addColorStop(1, '#55392a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = hsl(22 + r() * 18, 20 + r() * 25, 22 + r() * 30, .5); g.beginPath(); g.ellipse(r() * w, 18 + r() * (h - 18), 1 + r() * 3.5, 1 + r() * 2.5, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { g.strokeStyle = hsl(90, 30, 25, .6); g.beginPath(); const x = r() * w; g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 8, 6 + r() * 14); g.stroke(); }
  }, 3), [12, 1]);

  const plaster = canvas(512, 512, (g, w, h, r) => {
    g.fillStyle = '#f2eee7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(90,80,70,.05)'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  }, 5);
  T.plaster = tex(plaster, [.33, .33]); T.plasterBox = tex(plaster, [1, 1]);

  T.stone = tex(canvas(512, 256, (g, w, h, r) => {
    g.fillStyle = '#5d5a55'; g.fillRect(0, 0, w, h);
    let y = 0; while (y < h) { const rh = 26 + r() * 26; let x = -r() * 40; while (x < w) { const rw = 40 + r() * 70; g.fillStyle = hsl(30 + r() * 20, 6 + r() * 8, 46 + r() * 20); g.beginPath(); g.roundRect(x + 2, y + 2, rw - 4, rh - 4, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 4, y + 3, rw - 10, 3); x += rw; } y += rh; }
  }, 9), [4, 1]);

  const tiles = canvas(512, 512, (g, w, h, r) => {
    const tw = 64, th = 85.33;
    for (let row = 0; row < 6; row++) for (let col = 0; col < 8; col++) {
      const x = col * tw, y = row * th, hue = 10 + r() * 9, l = 36 + r() * 9;
      const gx = g.createLinearGradient(x, 0, x + tw, 0);
      gx.addColorStop(0, hsl(hue, 55, l - 12)); gx.addColorStop(.45, hsl(hue, 62, l + 8)); gx.addColorStop(.6, hsl(hue, 60, l + 4)); gx.addColorStop(1, hsl(hue, 55, l - 14));
      g.fillStyle = gx; g.fillRect(x, y, tw, th);
      const gy = g.createLinearGradient(0, y, 0, y + th); gy.addColorStop(0, 'rgba(255,240,220,.10)'); gy.addColorStop(.75, 'rgba(0,0,0,0)'); gy.addColorStop(1, 'rgba(30,8,0,.45)');
      g.fillStyle = gy; g.fillRect(x, y, tw, th);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() > .5 ? '255,230,200' : '40,15,5'},.08)`; g.fillRect(x + r() * tw, y + r() * th, 2, 2); }
      g.fillStyle = 'rgba(25,8,2,.55)'; g.fillRect(x, y + th - 3, tw, 3);
    }
  }, 21);
  T.tile = tex(tiles, [5, 2.6]); T.tileB = tex(gray(tiles), [5, 2.6], false);

  const seam = canvas(512, 256, (g, w, h, r) => {
    g.fillStyle = '#3c4148'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(255,255,255,${r() * .035})`; g.fillRect(r() * w, r() * h, 2, 1); }
    for (let x = 0; x < w; x += 64) { g.fillStyle = '#5d636b'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 3, 0, 4, h); }
  }, 4);
  T.seam = tex(seam, [3, 2]); T.seamB = tex(gray(seam), [3, 2], false);

  T.gravel = tex(canvas(256, 256, (g, w, h, r) => {
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.fillStyle = hsl(30, 4 + r() * 6, 40 + r() * 40); g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 2, 1 + r() * 1.6, r() * 3, 0, 7); g.fill(); }
  }, 6), [8, 6]);

  const pav = canvas(512, 512, (g, w, h, r) => {
    g.fillStyle = '#6f6c68'; g.fillRect(0, 0, w, h);
    const pw = 64, ph = 32;
    for (let y = 0, row = 0; y < h; y += ph, row++) for (let x = -(row % 2) * pw / 2; x < w; x += pw) { g.fillStyle = hsl(30, 4, 52 + r() * 16); g.fillRect(x + 2, y + 2, pw - 4, ph - 4); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 3, y + 3, pw - 6, 3); }
  }, 8);
  T.pavers = tex(pav, [2, 6]); T.paversB = tex(gray(pav), [2, 6], false);

  const planks = canvas(512, 512, (g, w, h, r) => {
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = hsl(28 + r() * 6, 38 + r() * 10, 40 + r() * 8); g.fillRect(0, y, w, 32);
      for (let k = 0; k < 14; k++) { g.strokeStyle = 'rgba(60,30,10,.18)'; g.beginPath(); const yy = y + 3 + r() * 26; g.moveTo(0, yy); g.bezierCurveTo(w * .3, yy + (r() - .5) * 6, w * .6, yy + (r() - .5) * 6, w, yy); g.stroke(); }
      g.fillStyle = 'rgba(30,15,5,.6)'; g.fillRect(0, y + 30, w, 2);
      g.fillRect(r() * w, y, 2, 32);
    }
  }, 12);
  T.deck = tex(planks, [2, 2]);
  const cladC = canvas(512, 512, (g, w, h, r) => {
    for (let x = 0; x < w; x += 24) {
      g.fillStyle = hsl(26 + r() * 6, 35 + r() * 10, 34 + r() * 10); g.fillRect(x, 0, 24, h);
      for (let k = 0; k < 8; k++) { g.strokeStyle = 'rgba(50,25,10,.2)'; g.beginPath(); const xx = x + 2 + r() * 20; g.moveTo(xx, 0); g.bezierCurveTo(xx + (r() - .5) * 5, h * .3, xx + (r() - .5) * 5, h * .7, xx, h); g.stroke(); }
      g.fillStyle = 'rgba(20,10,5,.55)'; g.fillRect(x + 22, 0, 2, h);
    }
  }, 13);
  T.clad = tex(cladC, [.42, .42]);

  T.brick = tex(canvas(256, 256, (g, w, h, r) => {
    g.fillStyle = '#8f8578'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 21.33, row++) for (let x = -(row % 2) * 32; x < w; x += 64) { g.fillStyle = hsl(10 + r() * 10, 45 + r() * 15, 32 + r() * 12); g.fillRect(x + 2, y + 2, 60, 17.3); }
  }, 14), [1, 2]);

  T.gdoor = tex(canvas(256, 256, (g, w, h, r) => {
    g.fillStyle = '#3a3f45'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${r() * .04})`; g.fillRect(r() * w, r() * h, 1, 1); }
    for (let y = 0; y < h; y += 51.2) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 3, w, 1.5); }
  }, 15));

  T.door = tex(canvas(256, 512, (g, w, h, r) => {
    g.fillStyle = '#6b4428'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(${r() > .5 ? '120,80,45' : '50,28,14'},${.15 + r() * .2})`; g.fillRect(x, 0, 1, h); }
    for (let x = 42; x < w; x += 42) { g.fillStyle = 'rgba(20,10,4,.75)'; g.fillRect(x, 0, 3, h); }
  }, 16));

  const cells = canvas(256, 400, (g, w, h, r) => {
    g.fillStyle = '#08142a'; g.fillRect(0, 0, w, h);
    const cols = 6, rows = 20, m = 6, cw = (w - 2 * m) / cols, ch = (h - 2 * m - 6) / rows;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = m + col * cw, y = m + row * ch + (row >= rows / 2 ? 6 : 0);
      const gr = g.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, '#1c3b6b'); gr.addColorStop(1, '#122a52');
      g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      g.fillStyle = 'rgba(190,205,225,.22)'; for (let b = 1; b < 4; b++) g.fillRect(x + b * cw / 4, y + 1, .8, ch - 2);
    }
  }, 17);
  T.cells = tex(cells, [1, 1]);

  T.glow = tex(canvas(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(.18, 'rgba(255,214,120,.85)'); gr.addColorStop(.5, 'rgba(255,190,80,.18)'); gr.addColorStop(1, 'rgba(255,180,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
  T.blob = tex(canvas(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, w * .3, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(20,30,45,.38)'); gr.addColorStop(1, 'rgba(20,30,45,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));

  T.compass = tex(canvas(1024, 1024, (g, w) => {
    const c = w / 2; g.translate(c, c);
    g.strokeStyle = 'rgba(19,32,45,.28)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, c * .87, 0, 7); g.stroke();
    g.beginPath(); g.arc(0, 0, c * .97, 0, 7); g.stroke();
    for (let a = 0; a < 360; a += 5) { const big = a % 45 === 0; g.save(); g.rotate(a * D); g.strokeStyle = big ? 'rgba(19,32,45,.55)' : 'rgba(19,32,45,.25)'; g.lineWidth = big ? 4 : 2; g.beginPath(); g.moveTo(0, -c * .87); g.lineTo(0, -c * (big ? .925 : .9)); g.stroke(); g.restore(); }
    g.font = '800 58px "Plus Jakarta Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['S', 0], ['I', 90], ['J', 180], ['Z', 270]].forEach(([t, a]) => { g.save(); g.rotate(a * D); g.translate(0, -c * .93); g.rotate(-a * D); g.fillStyle = t === 'J' ? '#d99a00' : 'rgba(19,32,45,.72)'; g.fillText(t, 0, 2); g.restore(); });
    g.save(); g.rotate(180 * D); g.translate(0, -c * .79); g.fillStyle = '#f5b301';
    g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { g.rotate(45 * D); g.fillRect(-2, 18, 4, 10); } g.restore();
  }), [1, 1]);
  return T;
}

/* ---------- glavna klasa ---------- */
export function createHouse(host, opts = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D model kuće sa solarnom elektranom');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = .55;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  camera.position.set(24, 14, 27);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .07; controls.enablePan = false;
  controls.minDistance = 14; controls.maxDistance = 70; controls.maxPolarAngle = 1.42; controls.minPolarAngle = .18;
  controls.target.set(0, 3.2, 0); controls.autoRotateSpeed = .55;

  const T = makeTextures();
  const max = renderer.capabilities.getMaxAnisotropy(); Object.values(T).forEach(t => t.anisotropy = Math.min(8, max));

  /* ---------- materijali ---------- */
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    plaster: std({ map: T.plaster, color: 0xffffff, roughness: .93 }),
    plasterBox: std({ map: T.plasterBox, roughness: .93 }),
    stone: std({ map: T.stone, roughness: .95 }),
    frame: std({ color: 0x2c3136, roughness: .45, metalness: .35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1b2733, roughness: .03, metalness: .1, envMapIntensity: 2.2, emissive: 0xffc27a, emissiveIntensity: 0 }),
    sill: std({ color: 0xd9d5cd, roughness: .6 }),
    tile: std({ map: T.tile, bumpMap: T.tileB, bumpScale: 2.2, roughness: .78 }),
    seam: std({ map: T.seam, bumpMap: T.seamB, bumpScale: 1.2, roughness: .38, metalness: .55 }),
    membrane: std({ color: 0x4a4f55, roughness: .7, metalness: .2 }),
    fascia: std({ color: 0x353a40, roughness: .5, metalness: .3 }),
    soffit: std({ color: 0x8a6a4c, roughness: .8 }),
    gutter: std({ color: 0x40454b, roughness: .35, metalness: .6 }),
    concrete: std({ color: 0xbdb8ae, roughness: .9 }),
    gravel: std({ map: T.gravel, roughness: 1 }),
    grass: std({ map: T.grass, bumpMap: T.grassB, bumpScale: 1.5, roughness: 1 }),
    soil: std({ map: T.soil, roughness: 1 }),
    pavers: std({ map: T.pavers, bumpMap: T.paversB, bumpScale: 1, roughness: .9 }),
    deck: std({ map: T.deck, roughness: .8 }),
    clad: std({ map: T.clad, roughness: .8 }),
    brick: std({ map: T.brick, roughness: .9 }),
    gdoor: std({ map: T.gdoor, roughness: .5, metalness: .4 }),
    door: std({ map: T.door, roughness: .6 }),
    alu: std({ color: 0xc8cdd3, roughness: .28, metalness: .9 }),
    chrome: std({ color: 0xe6e8ea, roughness: .12, metalness: 1 }),
    cells: new THREE.MeshPhysicalMaterial({ map: T.cells, roughness: .22, metalness: .25, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.6 }),
    white: std({ color: 0xf2f3f4, roughness: .35, metalness: .05 }),
    dark: std({ color: 0x1f2328, roughness: .5 }),
    screen: std({ color: 0x0c1a12, emissive: 0x39d98a, emissiveIntensity: .9 }),
    led: std({ color: 0x0c1a12, emissive: 0x2ee07a, emissiveIntensity: 1.4 }),
    railGlass: new THREE.MeshPhysicalMaterial({ color: 0xcfe3ef, roughness: .05, transparent: true, opacity: .28, envMapIntensity: 1.5, depthWrite: false }),
    leaf1: std({ color: 0x4f8034, roughness: .9, flatShading: true }),
    leaf2: std({ color: 0x3d6a29, roughness: .9, flatShading: true }),
    leaf3: std({ color: 0x5f8f3b, roughness: .9, flatShading: true }),
    conifer: std({ color: 0x2f5a35, roughness: .9, flatShading: true }),
    trunk: std({ color: 0x6b4a32, roughness: 1 }),
    hedge: std({ color: 0x4a7a32, roughness: 1, bumpMap: T.grassB, bumpScale: 3 }),
    fence: std({ color: 0xe9e4da, roughness: .7 }),
    car: new THREE.MeshPhysicalMaterial({ color: 0x8e1b22, roughness: .32, metalness: .55, clearcoat: 1, clearcoatRoughness: .05 }),
    carGlass: new THREE.MeshPhysicalMaterial({ color: 0x10161c, roughness: .05, metalness: .2, envMapIntensity: 2 }),
    tire: std({ color: 0x18191b, roughness: .92 }),
    headl: std({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: .6 }),
    taill: std({ color: 0x5a0d10, emissive: 0xff2a2a, emissiveIntensity: .5 }),
    lamp: std({ color: 0xfff1d6, emissive: 0xffc56b, emissiveIntensity: 0 }),
    pinY: new THREE.MeshPhysicalMaterial({ color: 0xf5b301, roughness: .3, clearcoat: 1 }),
    flow: new THREE.MeshBasicMaterial({ color: 0xffd24a }),
    soilBed: std({ color: 0x4a3526, roughness: 1 }),
    pot: std({ color: 0xb8735a, roughness: .8 })
  };

  const lamps = [];
  /* ---------- pomoćnici za geometriju ---------- */
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; if (parent) parent.add(m); return m; };
  const box = (w, h, d, mat, parent, x, y, z, cast) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z, cast);
  const cyl = (rt, rb, h, seg, mat, parent, x, y, z) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, x, y, z);
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
  function shapeFrom(pts, holes = []) {
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
    holes.forEach(([x0, y0, x1, y1]) => { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.closePath(); s.holes.push(p); });
    return s;
  }
  const extrude = (shape, depth, mat, parent) => mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat, parent);

  /* ---------- scena: svjetla ---------- */
  const hemi = new THREE.HemisphereLight(0xe4f0ff, 0x8a7a60, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 5, far: 90 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);

  /* pod studija: sjena + zamućena mrlja + kompas */
  const floor = mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShadowMaterial({ opacity: .16 }), scene, 0, -0.82, 0, false);
  floor.rotation.x = -Math.PI / 2;
  const blob = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: T.blob, transparent: true, depthWrite: false }), scene, 0, -0.815, 0, false);
  blob.rotation.x = -Math.PI / 2; blob.receiveShadow = false;
  const compass = mesh(new THREE.PlaneGeometry(37, 37), new THREE.MeshBasicMaterial({ map: T.compass, transparent: true, depthWrite: false }), scene, 0, -0.81, 0, false);
  compass.rotation.x = -Math.PI / 2; compass.receiveShadow = false;

  /* putanja sunca (istok → jug → zapad) */
  const sunDir = h => { const az = h * 100 * D, el = (8 + 52 * Math.cos(h * Math.PI / 2)) * D; return new THREE.Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); };
  const arcPts = []; for (let i = 0; i <= 80; i++) arcPts.push(sunDir(-1 + i / 40).multiplyScalar(26));
  const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
  const arc = new THREE.Line(arcGeo, new THREE.LineDashedMaterial({ color: 0xe0a000, dashSize: .6, gapSize: .5, transparent: true, opacity: .75 }));
  arc.computeLineDistances(); scene.add(arc);
  const sunBall = mesh(new THREE.SphereGeometry(.9, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffd15c }), scene, 0, 0, 0, false);
  sunBall.receiveShadow = false;
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sunGlow.scale.set(7, 7, 1); sunBall.add(sunGlow);

  /* ---------- plac (rotira se zajedno s kućom) ---------- */
  const plot = group(scene);
  const disk = mesh(new THREE.CylinderGeometry(PLOT_R, PLOT_R - .25, .8, 128, 1), [M.soil, M.grass, M.soil], plot, 0, -.4, 0);
  disk.castShadow = true;
  const house = group(plot, HOUSE_X, 0, 0);

  /* ---------- KUĆA ---------- */
  // temeljna ploča
  box(HW * 2 + .3, .14, HD * 2 + .3, M.concrete, house, 0, .07, 0);

  // fasade: grupa postavljena na vanjsko lice zida, lokalno +z gleda van
  function facade(side) {
    const g = group(house);
    if (side === 'S') { g.position.set(0, 0, HD); }
    if (side === 'N') { g.position.set(0, 0, -HD); g.rotation.y = Math.PI; }
    if (side === 'W') { g.position.set(-HW, 0, 0); g.rotation.y = -Math.PI / 2; }
    if (side === 'E') { g.position.set(HW, 0, 0); g.rotation.y = Math.PI / 2; }
    return g;
  }
  function wall(g, half, holes, height = H) {
    const m = extrude(shapeFrom([[-half, 0], [half, 0], [half, height], [-half, height]], holes), .3, M.plaster, g);
    m.position.z = -.3; return m;
  }
  function windowAt(g, [x0, y0, x1, y1], o = {}) {
    const w = x1 - x0, h = y1 - y0, f = .07, wg = group(g, (x0 + x1) / 2, (y0 + y1) / 2, -.09);
    box(w, f, .1, M.frame, wg, 0, h / 2 - f / 2, 0); box(w, f, .1, M.frame, wg, 0, -h / 2 + f / 2, 0);
    box(f, h, .1, M.frame, wg, -w / 2 + f / 2, 0, 0); box(f, h, .1, M.frame, wg, w / 2 - f / 2, 0, 0);
    box(w - f, h - f, .02, M.glass, wg, 0, 0, -.02, false);
    const n = o.panes || (w > 1.3 ? 2 : 1);
    for (let i = 1; i < n; i++) box(.06, h - f, .09, M.frame, wg, -w / 2 + w * i / n, 0, 0);
    if (o.transom) box(w - f, .06, .09, M.frame, wg, 0, h / 2 - .45, 0);
    if (!o.door) { box(w + .18, .05, .3, M.sill, g, (x0 + x1) / 2, y0 - .025, .06); }
    else box(w + .1, .04, .2, M.sill, g, (x0 + x1) / 2, y0 - .02, .02);
    // kutija roletne iznad prozora
    box(w + .04, .16, .05, M.frame, g, (x0 + x1) / 2, y1 - .08, -.06);
    return wg;
  }

  // JUG (prednja fasada)
  const S = facade('S');
  const sH = { w1: [-4.7, .9, -3.0, 2.3], door: [-1.42, .14, -.3, 2.38], slide: [.9, .14, 4.6, 2.48], u1: [-4.7, 3.9, -3.0, 5.3], u2: [-2.1, 3.9, -.6, 5.3], bal: [1.2, 3.2, 4.3, 5.45] };
  wall(S, HW, Object.values(sH));
  windowAt(S, sH.w1); windowAt(S, sH.u1); windowAt(S, sH.u2);
  windowAt(S, sH.slide, { door: true, panes: 3 }); windowAt(S, sH.bal, { door: true, panes: 2 });
  // ulazna vrata
  {
    const [x0, y0, x1, y1] = sH.door, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, f = .08;
    box(w, f, .12, M.frame, S, cx, y1 - f / 2, -.08); box(f, h, .12, M.frame, S, x0 + f / 2, cy, -.08); box(f, h, .12, M.frame, S, x1 - f / 2, cy, -.08);
    box(w - 2 * f - .22, h - f, .06, M.door, S, cx - .11, cy - f / 2, -.13);
    box(.22, h - f, .03, M.glass, S, x1 - f - .11, cy - f / 2, -.13, false);
    box(.035, .7, .035, M.chrome, S, x1 - f - .34, cy, -.07);
    // nadstrešnica
    box(w + 1.0, .08, 1.2, M.frame, S, cx, y1 + .35, .6);
    for (const sx of [-1, 1]) { const rod = cyl(.015, .015, 1.0, 6, M.chrome, S, cx + sx * (w / 2 + .3), y1 + .7, .45); rod.rotation.x = -.9; }
    // stepenice
    box(1.9, .14, 1.0, M.concrete, S, cx, .07, .55); box(1.6, .14, .55, M.concrete, S, cx, .21, .32);
    // zidna lampa + kućni broj
    box(.12, .28, .1, M.frame, S, x0 - .32, 2.0, .05); lamps.push(box(.08, .2, .02, M.lamp, S, x0 - .32, 2.0, .11, false));
  }
  // balkon
  {
    const bx = 2.75, bw = 3.8, bd = 1.5;
    box(bw, .18, bd, M.concrete, S, bx, 3.03, bd / 2);
    box(bw, .04, bd, M.deck, S, bx, 3.14, bd / 2, false);
    box(bw, .95, .02, M.railGlass, S, bx, 3.65, bd - .05, false);
    for (const sx of [-1, 1]) box(.02, .95, bd - .1, M.railGlass, S, bx + sx * (bw / 2 - .03), 3.65, bd / 2, false);
    box(bw + .04, .05, .06, M.alu, S, bx, 4.14, bd - .05); for (const sx of [-1, 1]) box(.05, .05, bd, M.alu, S, bx + sx * (bw / 2 - .03), 4.14, bd / 2);
    for (let i = 0; i <= 4; i++) box(.04, 1.0, .04, M.alu, S, bx - bw / 2 + .04 + i * (bw - .08) / 4, 3.63, bd - .05);
  }
  // terasa ispod balkona + namještaj
  {
    const tx = 2.75;
    box(4.4, .16, 2.8, M.deck, S, tx, .08, 1.4);
    const tb = group(S, tx + .3, .16, 1.6);
    cyl(.55, .55, .05, 32, M.white, tb, 0, .74, 0); cyl(.05, .05, .72, 8, M.frame, tb, 0, .37, 0); cyl(.28, .28, .03, 16, M.frame, tb, 0, .02, 0);
    for (const a of [0, 2.3, 4.2]) { const c = group(tb, Math.sin(a) * 1.0, 0, Math.cos(a) * 1.0); c.rotation.y = a + Math.PI; box(.46, .06, .46, M.frame, c, 0, .45, 0); box(.46, .45, .05, M.frame, c, 0, .68, -.21); for (const lx of [-.2, .2]) for (const lz of [-.2, .2]) box(.03, .45, .03, M.alu, c, lx, .22, lz); }
  }
  // kameni sokl
  box(4.0, .5, .05, M.stone, S, -3.5, .29, .025); box(.85, .5, .05, M.stone, S, 5.07, .29, .025);

  // SJEVER
  const N = facade('N');
  const nH = [[-4.4, 1.0, -2.6, 2.3], [-.6, 1.4, .4, 2.2], [2.0, 1.0, 4.4, 2.3], [-4.4, 3.9, -2.6, 5.2], [-.6, 4.3, .4, 5.1], [2.0, 3.9, 3.8, 5.2]];
  wall(N, HW, nH); nH.forEach(h => windowAt(N, h));
  box(HW * 2, .5, .05, M.stone, N, 0, .29, .025);
  // ZAPAD
  const Wf = facade('W');
  const wHl = [[-2.8, 1.0, -1.2, 2.3], [1.4, 1.0, 3.0, 2.3], [-2.8, 3.9, -1.2, 5.2], [1.4, 3.9, 3.0, 5.2]];
  wall(Wf, HD - .3, wHl); wHl.forEach(h => windowAt(Wf, h));
  box(HD * 2 - .6, .5, .05, M.stone, Wf, 0, .29, .025);
  { // klima uređaj
    const ac = group(Wf, -.3, .55, .2); box(.85, .58, .3, M.white, ac, 0, 0, 0);
    const fan = cyl(.2, .2, .02, 24, M.dark, ac, -.12, 0, .155); fan.rotation.x = Math.PI / 2;
    box(.04, .04, .2, M.white, ac, -.35, -.31, -.05); box(.04, .04, .2, M.white, ac, .35, -.31, -.05);
  }
  // ISTOK
  const Ef = facade('E');
  const eHl = [[-3.6, 1.0, -2.2, 2.3], [-3.2, 3.9, -1.6, 5.2], [1.0, 3.9, 2.6, 5.2]];
  wall(Ef, HD - .3, eHl); eHl.forEach(h => windowAt(Ef, h));

  // gornji vijenac (razdvaja zid i krov)
  box(HW * 2 + .08, .12, HD * 2 + .08, M.fascia, house, 0, H - .06, 0);

  /* ---------- GARAŽA ---------- */
  const gar = group(house);
  {
    const { x0, x1, z0, z1, hf, hb } = GAR, gw = x1 - x0;
    // prednji zid (U oblik oko vrata), drvena obloga
    const gf = group(gar, 0, 0, z1);
    const dx0 = 6.35, dx1 = 9.05, dh = 2.4;
    const fw = extrude(shapeFrom([[x0, 0], [dx0, 0], [dx0, dh], [dx1, dh], [dx1, 0], [x1, 0], [x1, hf], [x0, hf]]), .3, M.clad, gf); fw.position.z = -.3;
    box(dx1 - dx0, dh, .06, M.gdoor, gf, (dx0 + dx1) / 2, dh / 2, -.2);
    box(dx1 - dx0 + .14, .07, .1, M.frame, gf, (dx0 + dx1) / 2, dh + .035, -.05);
    // istočni zid (trapez)
    const ge = group(gar, x1, 0, 0); ge.rotation.y = Math.PI / 2;
    const ew = extrude(shapeFrom([[-z1, 0], [-z0, 0], [-z0, hb], [-z1, hf]], [[2.8, 1.2, 4.0, 2.0]]), .3, M.clad, ge); ew.position.z = -.3;
    windowAt(ge, [2.8, 1.2, 4.0, 2.0]);
    // sjeverni zid
    box(gw, hb, .3, M.clad, gar, (x0 + x1) / 2, hb / 2, z0 + .15);
    box(gw + .02, .3, (z1 - z0) + .02, M.concrete, gar, (x0 + x1) / 2, .02, (z0 + z1) / 2, false);
    gar.userData.front = gf; gar.userData.east = ge;
  }
  // krov garaže (jednovodan, prema jugu)
  const garSlope = group(gar, (GAR.x0 + GAR.x1) / 2, GAR.hb, GAR.z0 - .3 * Math.cos(GAR.pitch));
  garSlope.rotation.x = GAR.pitch;
  const GL = (GAR.z1 - GAR.z0 + .6) / Math.cos(GAR.pitch);
  {
    const gw = GAR.x1 - GAR.x0 + .5;
    mesh(new THREE.BoxGeometry(gw, .18, GL), [M.fascia, M.fascia, M.membrane, M.soffit, M.fascia, M.fascia], garSlope, 0, .09, GL / 2);
    const fb = box(gw + .04, .26, .05, M.fascia, garSlope, 0, .05, GL); fb.rotation.x = -GAR.pitch;
    box(.05, .26, GL, M.fascia, garSlope, gw / 2, .1, GL / 2); box(.05, .26, GL, M.fascia, garSlope, -gw / 2, .1, GL / 2);
    const gut = cyl(.07, .07, gw, 12, M.gutter, gar, (GAR.x0 + GAR.x1) / 2, GAR.hf - .25, GAR.z1 + .38); gut.rotation.z = Math.PI / 2;
    cyl(.05, .05, GAR.hf - .25, 10, M.gutter, gar, GAR.x1 + .05, (GAR.hf - .25) / 2, GAR.z1 + .32);
  }

  /* ---------- KROVOVI (3 tipa) ---------- */
  const roofs = {};
  function pitched(type) {
    const g = group(house); g.visible = false;
    const cover = type === 'kosi-crijep' ? M.tile : M.seam;
    // zabati
    for (const side of ['W', 'E']) {
      const f = facade(side); g.add(f);
      const m = extrude(shapeFrom([[-HD, 0], [HD, 0], [0, RIDGE - H]]), .3, M.plaster, f); m.position.set(0, H, -.3);
      if (side === 'W') { // okrugli prozorčić u zabatu
        const r = cyl(.32, .32, .1, 32, M.frame, f, 0, H + 1.15, -.04); r.rotation.x = Math.PI / 2;
        const gl = cyl(.26, .26, .1, 32, M.glass, f, 0, H + 1.15, -.02); gl.rotation.x = Math.PI / 2;
      }
    }
    const slopes = [];
    for (const dir of [1, -1]) {
      const s = group(g, 0, RIDGE, 0); s.rotation.order = 'YXZ'; s.rotation.y = dir > 0 ? 0 : Math.PI; s.rotation.x = PITCH;
      const len = HW * 2 + OH * 2;
      mesh(new THREE.BoxGeometry(len, RT, SLOPE_L), [M.fascia, M.fascia, cover, M.soffit, M.fascia, M.fascia], s, 0, RT / 2, SLOPE_L / 2);
      const fb = box(len + .06, .26, .05, M.fascia, s, 0, RT / 2 - .06, SLOPE_L); fb.rotation.x = -PITCH;
      for (const sx of [-1, 1]) box(.06, .28, SLOPE_L + .02, M.fascia, s, sx * (len / 2 + .03), RT / 2 - .02, SLOPE_L / 2);
      slopes.push(s);
      // oluk + vertikale
      const ez = dir * (HD + OH + .06), ey = RIDGE - (HD + OH) * Math.tan(PITCH) - .12;
      const gut = cyl(.08, .08, len, 14, M.gutter, g, 0, ey, ez); gut.rotation.z = Math.PI / 2;
      for (const sx of dir > 0 ? [-1] : [-1, 1]) {
        const px = sx * (HW + .1), pz = dir * (HD + .1);
        cyl(.055, .055, ey, 10, M.gutter, g, px, ey / 2, pz);
        const el = cyl(.055, .055, .55, 10, M.gutter, g, px, ey - .12, (pz + ez) / 2); el.rotation.x = Math.PI / 2;
      }
    }
    // sljeme
    if (type === 'kosi-crijep') { const r = cyl(.17, .17, HW * 2 + OH * 2 + .1, 16, M.tile, g, 0, RIDGE + RT + .02, 0); r.rotation.z = Math.PI / 2; }
    else { const r = cyl(.26, .26, HW * 2 + OH * 2 + .1, 3, M.seam, g, 0, RIDGE + RT - .02, 0); r.rotation.z = Math.PI / 2; r.rotation.x = Math.PI / 2; }
    // dimnjak na sjevernoj strani
    {
      const cz = -1.7, top = RIDGE + .9, bottom = RIDGE - 1.7 * Math.tan(PITCH) - .3;
      box(.72, top - bottom, .72, M.brick, g, -2.8, (top + bottom) / 2, cz);
      box(.9, .08, .9, M.concrete, g, -2.8, top + .04, cz); box(.45, .22, .45, M.dark, g, -2.8, top + .19, cz); box(.62, .06, .62, M.concrete, g, -2.8, top + .33, cz);
    }
    // krovni prozor na sjeveru
    {
      const s = slopes[1]; box(1.0, .12, 1.3, M.frame, s, -2.2, RT + .05, 1.6); box(.86, .04, 1.16, M.glass, s, -2.2, RT + .12, 1.6, false);
    }
    g.userData.anchor = slopes[0]; g.userData.top = RIDGE + RT;
    return g;
  }
  function flat() {
    const g = group(house); g.visible = false;
    box(HW * 2 + .3, .3, HD * 2 + .3, M.concrete, g, 0, H + .15, 0);
    box(HW * 2 - .2, .02, HD * 2 - .2, M.gravel, g, 0, H + .31, 0, false);
    const ph = .7, t = .25;
    box(HW * 2 + .3, ph, t, M.plasterBox, g, 0, H + .3 + ph / 2, HD + .15 - t / 2); box(HW * 2 + .3, ph, t, M.plasterBox, g, 0, H + .3 + ph / 2, -HD - .15 + t / 2);
    box(t, ph, HD * 2 + .3, M.plasterBox, g, -HW - .15 + t / 2, H + .3 + ph / 2, 0); box(t, ph, HD * 2 + .3, M.plasterBox, g, HW + .15 - t / 2, H + .3 + ph / 2, 0);
    // limeni opšav na atici
    box(HW * 2 + .38, .05, t + .08, M.alu, g, 0, H + .3 + ph + .025, HD + .15 - t / 2); box(HW * 2 + .38, .05, t + .08, M.alu, g, 0, H + .3 + ph + .025, -HD - .15 + t / 2);
    box(t + .08, .05, HD * 2 + .38, M.alu, g, -HW - .15 + t / 2, H + .3 + ph + .025, 0); box(t + .08, .05, HD * 2 + .38, M.alu, g, HW + .15 - t / 2, H + .3 + ph + .025, 0);
    box(.9, 1.0, .9, M.brick, g, -3.8, H + .8, -3.4); box(1.0, .08, 1.0, M.concrete, g, -3.8, H + 1.34, -3.4);
    box(1.0, .35, 1.0, M.membrane, g, 3.6, H + .48, -3.3);
    cyl(.06, .06, H + .2, 10, M.gutter, g, -HW - .08, (H + .2) / 2, HD + .08);
    g.userData.anchor = g; g.userData.top = H + 1.0;
    return g;
  }
  roofs['kosi-crijep'] = pitched('kosi-crijep');
  roofs['kosi-lim'] = pitched('kosi-lim');
  roofs['ravni'] = flat();
  let roofType = 'kosi-crijep'; roofs[roofType].visible = true;

  /* ---------- tehnika na istočnom zidu garaže ---------- */
  const tech = group(gar.userData.east); // lokalno: x = -z, +z van
  const inverter = group(tech, .4, 0, 0);
  {
    const b = mesh(new RoundedBoxGeometry(.52, .66, .2, 3, .04), M.white, inverter, 0, 1.65, .1);
    box(.3, .14, .01, M.screen, inverter, 0, 1.78, .205, false);
    for (let i = 0; i < 6; i++) box(.48, .015, .03, M.alu, inverter, 0, 1.4 + i * .02, .2, false);
    box(.18, .26, .12, M.white, inverter, .45, 1.6, .06); box(.06, .06, .03, M.dark, inverter, .45, 1.62, .13);
    inverter.visible = false; b.userData.k = 1;
  }
  const conduitCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, GAR.hf + .55, .06), new THREE.Vector3(0, 2.6, .06), new THREE.Vector3(0, 2.02, .08), new THREE.Vector3(0, 1.98, .1)]);
  const conduit = mesh(new THREE.TubeGeometry(conduitCurve, 20, .025, 8), M.gutter, inverter, 0, 0, 0);
  const battery = group(tech, 1.6, 0, 0);
  {
    mesh(new RoundedBoxGeometry(.62, 1.35, .24, 3, .05), M.white, battery, 0, .82, .12);
    box(.03, .9, .01, M.led, battery, .2, .85, .245, false);
    const bc = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.5, .1), new THREE.Vector3(-.4, 1.62, .08), new THREE.Vector3(-1.05, 1.62, .08), new THREE.Vector3(-1.2, 1.45, .1)]), 16, .018, 6), M.dark, battery);
    battery.visible = false;
  }

  /* ---------- auto + punjač ---------- */
  const wallbox = group(gar.userData.front, 5.92, 0, 0);
  {
    mesh(new RoundedBoxGeometry(.32, .42, .14, 3, .04), M.white, wallbox, 0, 1.25, .07);
    const ring = mesh(new THREE.TorusGeometry(.07, .012, 8, 24), M.led, wallbox, 0, 1.3, .145, false);
    wallbox.userData.ring = ring; wallbox.visible = false;
  }
  const car = group(house, 7.7, 0, 5.6);
  {
    const body = new THREE.Shape(); [[2.25, .34], [-2.25, .34], [-2.32, .62], [-2.2, .78], [-1.25, .92], [-.85, .98], [-.25, 1.42], [.95, 1.42], [1.75, 1.04], [2.25, .96], [2.32, .62]].forEach(([x, y], i) => i ? body.lineTo(x, y) : body.moveTo(x, y));
    const bm = mesh(new THREE.ExtrudeGeometry(body, { depth: 1.62, bevelEnabled: true, bevelThickness: .09, bevelSize: .08, bevelSegments: 4 }), M.car, car);
    bm.rotation.y = -Math.PI / 2; bm.position.x = .81;
    const gls = new THREE.Shape(); [[-.86, 1.0], [-.27, 1.385], [.93, 1.385], [1.66, 1.03]].forEach(([x, y], i) => i ? gls.lineTo(x, y) : gls.moveTo(x, y));
    const gm = mesh(new THREE.ExtrudeGeometry(gls, { depth: 1.84, bevelEnabled: false }), M.carGlass, car); gm.rotation.y = -Math.PI / 2; gm.position.x = .92;
    for (const sx of [-1, 1]) for (const sz of [-1.38, 1.42]) {
      const w = group(car, sx * .86, .36, sz);
      const t = cyl(.36, .36, .26, 24, M.tire, w); t.rotation.z = Math.PI / 2;
      const r = cyl(.23, .23, .27, 18, M.alu, w); r.rotation.z = Math.PI / 2;
    }
    for (const sx of [-1, 1]) { box(.42, .1, .05, M.headl, car, sx * .55, .74, -2.36, false); box(.4, .1, .05, M.taill, car, sx * .55, .82, 2.38, false); }
    box(1.5, .14, .05, M.dark, car, 0, .5, -2.38, false);
    car.visible = false;
  }
  const carCable = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(5.92, 1.05, GAR.z1 + .1), new THREE.Vector3(6.0, .25, GAR.z1 + .9), new THREE.Vector3(6.4, .2, 3.2), new THREE.Vector3(6.82, .8, 3.75)]), 30, .022, 6), M.dark, house);
  carCable.visible = false;

  /* ---------- dvorište ---------- */
  // prilaz garaži
  const dzr = Math.sqrt((PLOT_R - .4) ** 2 - (7.7 + HOUSE_X) ** 2);
  const drive = box(3.2, .04, dzr - GAR.z1, M.pavers, house, 7.7, .02, (GAR.z1 + dzr) / 2, false);
  M.pavers.map.repeat.set(2, (dzr - GAR.z1) / 1.6); M.pavers.bumpMap.repeat.copy(M.pavers.map.repeat);
  // staza od vrata
  const doorX = (sH.door[0] + sH.door[2]) / 2;
  const pzr = Math.sqrt((PLOT_R - .3) ** 2 - (doorX + HOUSE_X) ** 2);
  for (let z = HD + 1.35; z < pzr - .3; z += .78) { const st = box(1.15, .05, .58, M.concrete, house, doorX + (Math.sin(z * 1.7) * .06), .025, z, false); st.rotation.y = Math.sin(z) * .05; }
  // gredice sa cvijećem
  {
    box(3.5, .12, .7, M.soilBed, house, -3.6, .06, HD + .4, false);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), std({ roughness: .8 }), 70); const mtx = new THREE.Matrix4(), col = new THREE.Color(), r = rng(31);
    const cols = [0xe8496b, 0xf5d042, 0xffffff, 0xb06be0, 0xff8a3d];
    for (let i = 0; i < 70; i++) { mtx.makeTranslation(-5.25 + r() * 3.4, .18 + r() * .14, HD + .12 + r() * .56); fl.setMatrixAt(i, mtx); fl.setColorAt(i, col.setHex(cols[i % 5])); }
    fl.castShadow = true; house.add(fl);
    const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.22, 1), M.hedge, 15);
    for (let i = 0; i < 15; i++) { mtx.makeTranslation(-5.3 + i * .22, .2, HD + .42 + (i % 2) * .1); bush.setMatrixAt(i, mtx); }
    bush.castShadow = true; house.add(bush);
    for (const sx of [-1, 1]) { const p = group(house, doorX + sx * 1.25, 0, HD + .45); cyl(.2, .15, .45, 16, M.pot, p, 0, .22, 0); mesh(new THREE.IcosahedronGeometry(.3, 1), M.leaf1, p, 0, .62, 0); }
  }
  // svjetiljke uz stazu
  for (const z of [8.4, 11.2]) { const l = group(house, doorX - .95, 0, z); cyl(.07, .08, .7, 12, M.frame, l, 0, .35, 0); lamps.push(cyl(.075, .075, .14, 12, M.lamp, l, 0, .64, 0)); box(.2, .03, .2, M.frame, l, 0, .73, 0); }

  // ograda po obodu placa sa otvorima za stazu i prilaz
  {
    const R = PLOT_R - .35;
    const gaps = [[Math.atan2(doorX + HOUSE_X, pzr), 3.4 * D], [Math.atan2(7.7 + HOUSE_X, dzr), 8.2 * D]];
    const inGap = a => gaps.some(([c, w]) => Math.abs(a - c) < w);
    const slatGeo = new THREE.BoxGeometry(.08, .95, .03), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    const angles = []; const step = .17 / R;
    for (let a = -Math.PI; a < Math.PI; a += step) if (!inGap(a)) angles.push(a);
    const slats = new THREE.InstancedMesh(slatGeo, M.fence, angles.length);
    angles.forEach((a, i) => { q.setFromAxisAngle(up, a); v.set(Math.sin(a) * R, .52, Math.cos(a) * R); mtx.compose(v, q, sc); slats.setMatrixAt(i, mtx); });
    slats.castShadow = true; slats.receiveShadow = true; plot.add(slats);
    const posts = angles.filter((_, i) => i % 12 === 0), pm = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, 1.08, .11), M.fence, posts.length);
    posts.forEach((a, i) => { q.setFromAxisAngle(up, a); v.set(Math.sin(a) * R, .54, Math.cos(a) * R); mtx.compose(v, q, sc); pm.setMatrixAt(i, mtx); });
    pm.castShadow = true; plot.add(pm);
    // šine ograde kao lukovi
    const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
    const segs = [[sorted[0][0] + sorted[0][1], sorted[1][0] - sorted[1][1]], [sorted[1][0] + sorted[1][1], sorted[0][0] - sorted[0][1] + Math.PI * 2]];
    for (const [a0, a1] of segs) for (const y of [.3, .78]) {
      const t = mesh(new THREE.TorusGeometry(R - .03, .025, 6, 160, a1 - a0), M.fence, plot, 0, y, 0);
      t.rotation.x = Math.PI / 2; t.rotation.z = Math.PI / 2 - a1;
    }
  }
  // poštansko sanduče s imenom
  const mailbox = group(plot, doorX + HOUSE_X + 1.25, 0, pzr - .25);
  const plate = { canvas: document.createElement('canvas') }; plate.canvas.width = 512; plate.canvas.height = 128;
  plate.tex = new THREE.CanvasTexture(plate.canvas); plate.tex.colorSpace = THREE.SRGBColorSpace; plate.tex.anisotropy = 8;
  {
    cyl(.05, .05, 1.0, 10, M.frame, mailbox, 0, .5, 0);
    mesh(new RoundedBoxGeometry(.48, .36, .3, 3, .04), M.frame, mailbox, 0, 1.12, 0);
    box(.36, .02, .01, M.dark, mailbox, 0, 1.2, .152, false);
    const p = mesh(new THREE.PlaneGeometry(.42, .105), new THREE.MeshStandardMaterial({ map: plate.tex, roughness: .4, metalness: .2 }), mailbox, 0, 1.03, .152, false);
  }
  function drawPlate(name, no) {
    const g = plate.canvas.getContext('2d'), w = 512, h = 128;
    g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a7b55'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#1d232a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 56; const txt = (name || 'Vaše ime').trim().slice(0, 34) + (no ? '  ' + no : '');
    do { g.font = `700 ${fs}px "Plus Jakarta Sans", Arial, sans-serif`; fs -= 2; } while (g.measureText(txt).width > w - 50 && fs > 18);
    g.fillText(txt, w / 2, h / 2 + 2); plate.tex.needsUpdate = true;
  }
  drawPlate('', '');
  // ormarić brojila
  { const k = group(plot, 3.2, 0, 12.55); box(.7, .25, .4, M.concrete, k, 0, .12, 0); box(.62, .95, .32, M.plasterBox, k, 0, .72, 0); box(.5, .7, .02, M.frame, k, 0, .74, .165); box(.18, .12, .01, M.glass, k, 0, .9, .177, false); }

  // drveće
  function tree(x, z, s = 1, seed = 1) {
    const t = group(plot, x, 0, z), r = rng(seed); t.scale.setScalar(s);
    cyl(.16, .24, 2.6, 10, M.trunk, t, 0, 1.3, 0);
    const mats = [M.leaf1, M.leaf2, M.leaf3];
    for (let i = 0; i < 7; i++) {
      const geo = new THREE.IcosahedronGeometry(1 + r() * .7, 1), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (1 + (r() - .5) * .25), p.getY(k) * (1 + (r() - .5) * .25), p.getZ(k) * (1 + (r() - .5) * .25));
      geo.computeVertexNormals();
      mesh(geo, mats[i % 3], t, (r() - .5) * 2.2, 3.1 + r() * 1.8, (r() - .5) * 2.2);
    }
    return t;
  }
  function conifer(x, z, s = 1) { const t = group(plot, x, 0, z); t.scale.setScalar(s); cyl(.12, .18, 1.2, 8, M.trunk, t, 0, .6, 0); for (let i = 0; i < 4; i++) { const c = mesh(new THREE.ConeGeometry(1.5 - i * .3, 1.9, 9), M.conifer, t, 0, 1.6 + i * .9, 0); c.rotation.y = i; } return t; }
  tree(-9.2, -7.0, 1.05, 3); tree(8.4, -8.3, .95, 5); conifer(-11.2, 2.6, 1); conifer(-10.6, -1.4, .8); tree(-10.1, 7.4, .6, 9);
  { const hg = mesh(new RoundedBoxGeometry(.9, 1.1, 7.5, 3, .3), M.hedge, plot, 12.2, .55, -2.2); hg.rotation.y = .18; }

  /* ---------- PANELI ---------- */
  const panelGeo = { frame: new THREE.BoxGeometry(PW, .04, PL), cells: new THREE.PlaneGeometry(PW - .03, PL - .03), rail: new THREE.BoxGeometry(PW + GAP, .04, .045), leg: new THREE.BoxGeometry(.04, 1, .04) };
  panelGeo.cells.rotateX(-Math.PI / 2);
  function makePanel() {
    const p = new THREE.Group();
    const f = new THREE.Mesh(panelGeo.frame, M.alu); f.castShadow = true; f.receiveShadow = true; p.add(f);
    const c = new THREE.Mesh(panelGeo.cells, M.cells); c.position.y = .0205; c.receiveShadow = true; p.add(c);
    for (const z of [-.45, .45]) { const r = new THREE.Mesh(panelGeo.rail, M.alu); r.position.set(0, -.05, z * PL / 1); r.castShadow = true; p.add(r); }
    const legs = new THREE.Group(); p.add(legs); p.userData.legs = legs;
    for (const x of [-.45, .45]) { const a = new THREE.Mesh(panelGeo.leg, M.alu); a.position.set(x, -.22, -.62); a.scale.y = .5; legs.add(a); const b = new THREE.Mesh(panelGeo.leg, M.alu); b.position.set(x, -.12, .62); b.scale.y = .22; legs.add(b); }
    return p;
  }
  function slots(type) {
    const out = [];
    const flatRoof = type === 'ravni';
    const per = 9;
    const rowsX = n => { const w = n * PW + (n - 1) * GAP; return Array.from({ length: n }, (_, i) => -w / 2 + PW / 2 + i * (PW + GAP)); };
    if (!flatRoof) {
      const zs = [SLOPE_L - .45 - PL / 2]; zs.push(zs[0] - PL - GAP); zs.push(zs[1] - PL - GAP);
      return { main: { zs, per, flat: false }, rowsX };
    }
    return { main: { zs: [2.55, .25, -2.05], per, flat: true }, rowsX };
  }
  function layout(n, type) {
    const { main, rowsX } = slots(type);
    const cap = main.per * main.zs.length, nm = Math.min(n, cap), ng = Math.min(Math.max(0, n - cap), 9);
    const res = [];
    if (nm > 0) {
      const rows = Math.ceil(nm / main.per), base = Math.floor(nm / rows), extra = nm % rows;
      for (let r = 0; r < rows; r++) {
        const cnt = base + (r < extra ? 1 : 0);
        rowsX(cnt).forEach(x => res.push(main.flat
          ? { where: 'main', pos: new THREE.Vector3(x, H + .3 + .62, main.zs[r]), rx: 15 * D, legs: true }
          : { where: 'main', pos: new THREE.Vector3(x, RT + .11, main.zs[r]), rx: 0, legs: false }));
      }
    }
    if (ng > 0) {
      const rows = Math.ceil(ng / 3);
      for (let r = 0; r < rows; r++) { const cnt = Math.min(3, ng - r * 3); rowsX(cnt).forEach(x => res.push({ where: 'gar', pos: new THREE.Vector3(x, .18 + .11, GL - .4 - PL / 2 - r * (PL + GAP)), rx: 0, legs: false })); }
    }
    return { list: res, cap: cap + 9 };
  }
  const panels = []; let panelTarget = 0;

  /* ---------- animacije ---------- */
  const tweens = [];
  const tween = (dur, fn, delay = 0, done) => { tweens.push({ t0: performance.now() + delay, dur, fn, done }); };
  function runTweens(now) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; if (now < tw.t0) continue;
      const k = Math.min(1, (now - tw.t0) / tw.dur); tw.fn(k);
      if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
  }

  function applyPanels(n, instant = false) {
    panelTarget = n;
    const { list } = layout(n, roofType);
    const anchors = { main: roofs[roofType].userData.anchor, gar: garSlope };
    let delay = 0;
    list.forEach((s, i) => {
      let p = panels[i];
      const anchor = anchors[s.where];
      if (!p) {
        p = makePanel(); panels.push(p); anchor.add(p);
        p.position.copy(s.pos); p.rotation.x = s.rx; p.userData.legs.visible = s.legs;
        if (instant || reduced) { p.scale.setScalar(1); }
        else {
          const from = s.pos.y + 3.2, to = s.pos.y; p.position.y = from; p.scale.setScalar(.001);
          tween(520, k => { p.position.y = lerp(from, to, E.back(k)); p.scale.setScalar(Math.max(.001, E.out(Math.min(1, k * 1.6)))); }, delay);
          delay += 45;
        }
      } else {
        if (p.parent !== anchor) { anchor.add(p); p.position.copy(s.pos); p.rotation.x = s.rx; p.userData.legs.visible = s.legs; p.scale.setScalar(1); }
        else { const from = p.position.clone(); const to = s.pos.clone(); p.rotation.x = s.rx; p.userData.legs.visible = s.legs; tween(instant ? 1 : 420, k => p.position.lerpVectors(from, to, E.inOut(k))); }
      }
    });
    // višak panela odlazi
    const extra = panels.splice(list.length);
    extra.reverse().forEach((p, i) => {
      if (instant || reduced) { p.parent && p.parent.remove(p); return; }
      const y0 = p.position.y;
      tween(380, k => { p.position.y = y0 + E.inOut(k) * 2.5; p.scale.setScalar(Math.max(.001, 1 - k)); }, i * 30, () => p.parent && p.parent.remove(p));
    });
  }

  function setRoof(type, instant = false) {
    if (!roofs[type] || type === roofType) return;
    const old = roofs[roofType], neu = roofs[type];
    roofType = type;
    // skini panele odmah, vrati ih na novi krov
    const n = panelTarget; panels.splice(0).forEach(p => p.parent && p.parent.remove(p));
    if (instant || reduced) { old.visible = false; neu.visible = true; applyPanels(n, true); updatePin(); return; }
    tween(320, k => { old.position.y = E.inOut(k) * 4; old.scale.setScalar(1 - k * .15); }, 0, () => { old.visible = false; old.position.y = 0; old.scale.setScalar(1); });
    neu.visible = true; neu.position.y = 7; neu.scale.setScalar(1);
    tween(650, k => { neu.position.y = 7 * (1 - E.bounce(k)); }, 260, () => applyPanels(panelTarget));
    updatePin();
  }

  /* ---------- pin (lokacija) ---------- */
  const pin = group(house, 0, 0, 0); pin.scale.setScalar(1.6);
  {
    const head = mesh(new THREE.SphereGeometry(.62, 32, 16), M.pinY, pin, 0, 1.55, 0);
    const tip = mesh(new THREE.ConeGeometry(.42, 1.25, 24), M.pinY, pin, 0, .72, 0); tip.rotation.x = Math.PI;
    mesh(new THREE.SphereGeometry(.24, 16, 12), M.dark, pin, 0, 1.6, .5, false);
    pin.visible = false; pin.userData.s = 1.6;
  }
  const ripple = mesh(new THREE.RingGeometry(.8, 1.0, 64), new THREE.MeshBasicMaterial({ color: 0xf5b301, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), scene, 0, -.79, 0, false);
  ripple.rotation.x = -Math.PI / 2; ripple.receiveShadow = false;
  let pinOn = false, rippleT = -1;
  function updatePin() { pin.position.y = roofs[roofType].userData.top + .5; }
  function setPin(on) {
    if (on === pinOn) return; pinOn = on; updatePin();
    if (on) {
      pin.visible = true; const top = pin.position.y;
      tween(reduced ? 1 : 900, k => { pin.position.y = top + 12 * (1 - E.bounce(k)); }, 0, () => { rippleT = performance.now(); });
    } else {
      const y0 = pin.position.y; tween(300, k => { pin.scale.setScalar(1.6 * (1 - k) + .001); }, 0, () => { pin.visible = false; pin.scale.setScalar(1.6); pin.position.y = y0; });
    }
  }

  /* ---------- tok energije ---------- */
  const flowDots = [];
  const dotGeo = new THREE.SphereGeometry(.05, 8, 6);
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(dotGeo, M.flow); d.visible = false; inverter.add(d); flowDots.push({ m: d, curve: conduitCurve, o: i / 6 }); }
  const carCurve = carCable.geometry.parameters.path;
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(dotGeo, M.flow); d.visible = false; house.add(d); flowDots.push({ m: d, curve: carCurve, o: i / 6, car: true }); }
  let flowOn = false;

  /* ---------- stanje ---------- */
  const state = { mode: 'hero', step: 0, orient: 0, night: 0, nightTarget: 0, shift: 0, shiftTarget: 0, batt: false, ev: false, inv: false };
  function setOrientation(key) {
    const map = { 'jug': 0, 'jugoistok-jugozapad': 45 * D, 'istok-zapad': 90 * D, 'sjever': 180 * D, 'ne-znam': 20 * D };
    state.orient = map[key] ?? 0;
  }
  function show(obj, on, from = .001) {
    if (on === obj.visible && !obj.userData.hiding) return;
    if (on) { obj.visible = true; obj.userData.hiding = false; obj.scale.setScalar(from); tween(reduced ? 1 : 480, k => obj.scale.setScalar(Math.max(.001, E.back(k)))); }
    else { obj.userData.hiding = true; tween(reduced ? 1 : 260, k => obj.scale.setScalar(Math.max(.001, 1 - k)), 0, () => { if (obj.userData.hiding) { obj.visible = false; obj.scale.setScalar(1); obj.userData.hiding = false; } }); }
  }
  function setInverter(on) { if (state.inv === on) return; state.inv = on; show(inverter, on); }
  function setBattery(on) { if (state.batt === on) return; state.batt = on; show(battery, on); }
  function setEV(on) {
    if (state.ev === on) return; state.ev = on;
    show(wallbox, on);
    if (on) {
      car.visible = true; carCable.visible = false;
      if (reduced) { car.position.z = 5.6; carCable.visible = true; return; }
      tween(1400, k => { car.position.z = lerp(12.5, 5.6, E.out(k)); car.scale.setScalar(Math.max(.001, Math.min(1, k * 3))); }, 0, () => { carCable.visible = state.ev; });
    } else {
      carCable.visible = false;
      tween(reduced ? 1 : 900, k => { car.position.z = lerp(5.6, 12.5, E.inOut(k)); car.scale.setScalar(Math.max(.001, Math.min(1, (1 - k) * 3))); }, 0, () => { if (!state.ev) { car.visible = false; car.scale.setScalar(1); } });
    }
  }
  function setName(name, no) { drawPlate(name, no); }
  function setFlow(on) { flowOn = on; }
  function setNight(on) { state.nightTarget = on ? 1 : 0; }

  /* ---------- kamera ---------- */
  const VIEWS = {
    hero: { pos: [26.5, 15, 31], tgt: [0, 2.2, 0], local: false },
    1: { pos: [29, 30, 38], tgt: [0, 1.2, 0], local: false },
    2: { pos: [27.5, 25, 37.5], tgt: [0, 4, 0], local: false },
    3: { pos: [7, 7.5, 34], tgt: [-1.2, 2, 6.5], local: true },
    4: { pos: [36, 16, 30.5], tgt: [1, 3, 0], local: true },
    done: { pos: [27.5, 10.5, 36], tgt: [0, 3, 0], local: true }
  };
  let camTw = null;
  function viewVec(v, arr) {
    const p = new THREE.Vector3(...arr);
    if (v.local) p.applyAxisAngle(new THREE.Vector3(0, 1, 0), state.orient);
    return p;
  }
  function goView(name, dur = 1500) {
    const v = VIEWS[name]; if (!v) return;
    const tgt = viewVec(v, v.tgt), pos = viewVec(v, v.pos);
    // šire kadriranje na uskim ekranima
    const asp = (host.clientWidth || 1) / (host.clientHeight || 1);
    if (asp < 1.25) { const f = Math.min(2.1, Math.pow(1.25 / asp, .85)); pos.sub(tgt).multiplyScalar(f).add(tgt); }
    camTw = { from: camera.position.clone(), fromT: controls.target.clone(), pos, tgt, t0: performance.now(), dur: reduced ? 1 : dur };
    controls.enabled = false;
  }

  function setMode(mode) {
    state.mode = mode;
    const touch = matchMedia('(pointer: coarse)').matches;
    controls.autoRotate = mode === 'hero' && !reduced;
    controls.enableZoom = mode !== 'hero';
    controls.userEnabled = !(mode === 'hero' && touch);
    renderer.domElement.style.touchAction = mode === 'hero' ? 'pan-y' : 'none';
    if (mode === 'hero') goView('hero', 1400);
  }
  function setStep(step) { state.step = step; goView(step, 1500); }
  function setViewShift(px) { state.shiftTarget = px; }

  /* ---------- veličina i petlja ---------- */
  let W = 1, Hh = 1;
  function resize() {
    W = Math.max(1, host.clientWidth); Hh = Math.max(1, host.clientHeight);
    renderer.setSize(W, Hh, false);
  }
  new ResizeObserver(resize).observe(host); resize();

  let running = true, last = performance.now(), sunH = .2, time = 0;
  const tmpV = new THREE.Vector3();
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    runTweens(now);

    // rotacija placa (orijentacija)
    let d = state.orient - plot.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    plot.rotation.y += d * Math.min(1, dt * 3.2);

    // sunce putuje istok→zapad
    sunH = reduced ? .25 : Math.sin(time * .12) * .82;
    const sd = sunDir(sunH);
    sunBall.position.copy(sd).multiplyScalar(26);
    sun.position.copy(sd).multiplyScalar(45); sun.target.position.set(0, 0, 0);

    // noć
    state.night += (state.nightTarget - state.night) * Math.min(1, dt * 1.6);
    const n = state.night;
    hemi.intensity = lerp(1.25, .22, n); sun.intensity = lerp(3.1, .12, n);
    scene.environmentIntensity = lerp(.55, .12, n);
    M.glass.emissiveIntensity = lerp(0, 1.5, n);
    M.lamp.emissiveIntensity = lerp(0, 3, n);
    sunBall.visible = n < .5; arc.material.opacity = .75 * (1 - n);

    // pin lebdi
    if (pin.visible && rippleT > 0) {
      pin.position.y = roofs[roofType].userData.top + .5 + Math.sin(now / 420) * .25;
      pin.rotation.y += dt * .8;
      const k = ((now - rippleT) % 1800) / 1800;
      house.getWorldPosition(tmpV); ripple.position.set(tmpV.x, .04, tmpV.z);
      ripple.scale.setScalar(1 + k * 9); ripple.material.opacity = pinOn ? (1 - k) * .7 : 0;
    } else ripple.material.opacity = 0;

    // tok energije
    for (const f of flowDots) {
      const on = flowOn && state.inv && (!f.car || (state.ev && carCable.visible));
      f.m.visible = on;
      if (on) { const t = (time * .45 + f.o) % 1; f.m.position.copy(f.curve.getPointAt(t)); }
    }
    if (wallbox.visible) wallbox.userData.ring.material.emissiveIntensity = 1 + Math.sin(now / 300) * .6;

    // kamera
    if (camTw) {
      const k = Math.min(1, (now - camTw.t0) / camTw.dur), e = E.inOut(k);
      camera.position.lerpVectors(camTw.from, camTw.pos, e); controls.target.lerpVectors(camTw.fromT, camTw.tgt, e);
      if (k >= 1) { camTw = null; controls.enabled = controls.userEnabled !== false; }
    }
    controls.update();

    // pomak slike (kad je panel desno)
    state.shift += (state.shiftTarget - state.shift) * Math.min(1, dt * 5);
    const s = state.shift;
    if (s > .5) { camera.aspect = (W + s) / Hh; camera.setViewOffset(W + s, Hh, s, 0, W, Hh); }
    else { camera.aspect = W / Hh; camera.clearViewOffset(); }
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { const v = !document.hidden; if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } else if (!v) running = false; });

  // početno stanje: prikaz s panelima
  setOrientation('jug');
  applyPanels(opts.panels ?? 18, true);
  setInverter(true); inverter.scale.setScalar(1);
  setMode('hero');
  camera.position.set(...VIEWS.hero.pos); controls.target.set(...VIEWS.hero.tgt); camTw = null; controls.enabled = controls.userEnabled !== false;

  return {
    setMode, setStep, setRoof, setOrientation, setPanels: n => applyPanels(Math.max(0, Math.round(n))), setPin, setName,
    setInverter, setBattery, setEV, setFlow, setNight, setViewShift, resize,
    capacity: () => layout(999, roofType).cap,
    reset() { setPin(false); setBattery(false); setEV(false); setFlow(false); setNight(false); applyPanels(0); setInverter(false); }
  };
}
