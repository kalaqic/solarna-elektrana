/* Poravnanje obrisa zgrada sa satelitskim snimkom.
   Obrisi (OpenStreetMap) i snimak (Esri) su često razmaknuti po nekoliko metara. Ovdje se iz samog snimka
   čitaju ivice krovova, pa se obris pomjeri tamo gdje se ivice najbolje poklapaju. Radi u metrima (x istok, y sjever). */

const PLOCICA = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const slika = url => new Promise((ok, ne) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ne(new Error('snimak')); i.src = url; });

/* snimak oko tačke, r metara na svaku stranu; vraća funkciju koja daje boju u tački (metri od centra) */
export async function snimak(ll, z, r) {
  const n = 256 * 2 ** z, s = Math.sin(ll.lat * Math.PI / 180), X = (ll.lng + 180) / 360 * n, Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const mpp = 40075016.686 * Math.cos(ll.lat * Math.PI / 180) / n, R = r / mpp;
  const x0 = Math.floor((X - R) / 256), x1 = Math.floor((X + R) / 256), y0 = Math.floor((Y - R) / 256), y1 = Math.floor((Y + R) / 256);
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), posao = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) posao.push(slika(PLOCICA(z, x, y)).then(i => g.drawImage(i, (x - x0) * 256, (y - y0) * 256)));
  await Promise.all(posao);
  return uzorak(g.getImageData(0, 0, W, H).data, W, H, X - x0 * 256, Y - y0 * 256, mpp);
}
/* d: RGBA, (cx, cy): piksel u kojem je centar */
function uzorak(d, W, H, cx, cy, mpp) {
  // blago zamućenje (oko 0,5 m) da šum i crijep ne glume ivice
  const k = Math.max(1, Math.round(.45 / mpp)), F = [0, 1, 2].map(q => {
    let A = new Float32Array(W * H); for (let i = 0; i < A.length; i++) A[i] = d[i * 4 + q];
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const B = new Float32Array(W * H), st = dx + dy * W;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, m = 0; for (let t = -k; t <= k; t++) { const u = x + dx * t, v = y + dy * t; if (u >= 0 && v >= 0 && u < W && v < H) { s += A[y * W + x + st * t]; m++; } } B[y * W + x] = s / m; }
      A = B;
    }
    return A;
  });
  const boja = (x, y, o) => {
    let px = cx + x / mpp - .5, py = cy - y / mpp - .5; px = px < 0 ? 0 : px > W - 1.01 ? W - 1.01 : px; py = py < 0 ? 0 : py > H - 1.01 ? H - 1.01 : py;
    const i = px | 0, j = py | 0, a = px - i, b = py - j, t = j * W + i;
    for (let q = 0; q < 3; q++) { const f = F[q]; o[q] = (f[t] * (1 - a) + f[t + 1] * a) * (1 - b) + (f[t + W] * (1 - a) + f[t + W + 1] * a) * b; }
  };
  return { boja };
}

const D = .7, u = [0, 0, 0], v = [0, 0, 0];
/* koliko je duž a–b (pomjerena za dx, dy) prava ivica: razlika boje s jedne i druge strane, ista cijelom dužinom */
function ivica(S, a, b, dx, dy) {
  const ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey); if (l < .8) return 0;
  const nx = -ey / l * D, ny = ex / l * D, n = Math.max(3, Math.min(60, Math.round(l / .5))); let r = 0, g = 0, p = 0, m = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, x = a.x + ex * t + dx, y = a.y + ey * t + dy; S.boja(x + nx, y + ny, u); S.boja(x - nx, y - ny, v);
    const A = u[0] - v[0], B = u[1] - v[1], C = u[2] - v[2]; r += A; g += B; p += C; m += Math.sqrt(A * A + B * B + C * C);
  }
  const z = Math.sqrt(r * r + g * g + p * p) / n;
  return Math.min(z, 70) * (.5 + .5 * Math.sqrt(r * r + g * g + p * p) / (m || 1));
}
function ocjena(S, P, dx = 0, dy = 0) {
  let s = 0, L = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.y - a.y); s += ivica(S, a, b, dx, dy) * l; L += l; }
  return s / (L || 1);
}

const MAXP = 9, KOR = .5, N = Math.round(2 * MAXP / KOR) + 1;
function polje(S, P) { const M = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) M[j * N + i] = ocjena(S, P, i * KOR - MAXP, j * KOR - MAXP); return M; }
/* zajednički pomak snimka: svi obrisi u komšiluku glasaju, tražena zgrada (cilj) najviše */
export function pomak(S, zgrade, cilj) {
  const T = new Float32Array(N * N); let tez = 0;
  for (const P of zgrade) {
    const M = polje(S, P), w = P === cilj ? 3 : 1, sr = M.reduce((a, b) => a + b, 0) / M.length; let sd = 0; for (const x of M) sd += (x - sr) ** 2; sd = Math.sqrt(sd / M.length) || 1;
    for (let i = 0; i < T.length; i++) T[i] += w * (M[i] - sr) / sd; tez += w;
  }
  const kazna = .015 + .03 / Math.max(1, zgrade.length);   // što manje obrisa glasa, to se manje vjeruje velikom pomaku
  let best = { s: -Infinity, x: 0, y: 0 };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * KOR - MAXP, y = j * KOR - MAXP, s = T[j * N + i] / (tez || 1) - kazna * (x * x + y * y);
    if (s > best.s) best = { s, x, y };
  }
  return best;
}
/* fino dotjerivanje same zgrade oko zajedničkog pomaka */
export function dotjeraj(S, P, x0, y0, r = 1.5) {
  let b = { s: -Infinity, x: x0, y: y0 };
  for (let x = -r; x <= r + 1e-9; x += .25) for (let y = -r; y <= r + 1e-9; y += .25) { const s = ocjena(S, P, x0 + x, y0 + y) * (1 - .04 * (x * x + y * y)); if (s > b.s) b = { s, x: x0 + x, y: y0 + y }; }
  return b;
}

/* pravougaonik oko centra c, okrenut za ugao k; s: udaljenost svake stranice od centra */
const cetiri = (c, k, s) => { const e = { x: Math.cos(k), y: Math.sin(k) }, t = (a, b) => ({ x: c.x + e.x * a - e.y * b, y: c.y + e.y * a + e.x * b }); return [t(-s[0], -s[2]), t(s[1], -s[2]), t(s[1], s[3]), t(-s[0], s[3])]; };
/* svaka stranica pravougaonika se za još malo pomjeri na ivicu krova (najviše 2 m), a ugao za najviše 6° */
export function uklopi(S, Q) {
  const c = { x: (Q[0].x + Q[2].x) / 2, y: (Q[0].y + Q[2].y) / 2 }, k0 = Math.atan2(Q[1].y - Q[0].y, Q[1].x - Q[0].x);
  const a = Math.hypot(Q[1].x - Q[0].x, Q[1].y - Q[0].y) / 2, b = Math.hypot(Q[2].x - Q[1].x, Q[2].y - Q[1].y) / 2, s0 = [a, a, b, b];
  const vr = (k, s) => { let p = 0; for (let i = 0; i < 4; i++) p += (s[i] - s0[i]) ** 2; return ocjena(S, cetiri(c, k, s)) * (1 - .02 * p - ((k - k0) * 57.3) ** 2 * .003); };
  let k = k0, s = s0.slice(), m = vr(k, s);
  for (let krug = 0; krug < 3; krug++) {
    for (let d = -6; d <= 6; d++) { const kk = k0 + d / 57.3, x = vr(kk, s); if (x > m) { m = x; k = kk; } }
    for (let i = 0; i < 4; i++) { const g = Math.min(2, s0[i] * .35); for (let d = -g; d <= g + 1e-9; d += .25) { const t = s.slice(); t[i] = s0[i] + d; const x = vr(k, t); if (x > m) { m = x; s = t; } } }
  }
  return cetiri(c, k, s);
}
/* kuća koje nema u karti: iz samog snimka nađi pravougaonik oko tačke c sa četiri jasne ivice */
export function nadjiKrov(S, c) {
  let best = { v: -1 };
  const vr = (k, s) => {
    const Q = cetiri(c, k, s), e = Q.map((a, i) => ivica(S, a, Q[(i + 1) % 4], 0, 0)), l1 = s[0] + s[1], l2 = s[2] + s[3];
    return ((l2 * (e[1] + e[3]) + l1 * (e[0] + e[2])) / 2 / (l1 + l2) + Math.min(...e)) * (1 + .12 * Math.log(l1 * l2 / 100)) * (Math.max(l1, l2) / Math.min(l1, l2) > 2.6 ? .8 : 1);
  };
  for (let d = 0; d < 90; d += 5) for (const [a, b] of [[4, 4], [6, 4.5], [4.5, 6], [8, 6], [6, 8]]) {
    const k = d / 57.2958; let s = [a, a, b, b], m = vr(k, s);
    for (let krug = 0; krug < 3; krug++) {
      const pr = m;
      for (let i = 0; i < 4; i++) { const o = s[i]; for (let q = -3; q <= 3; q += .5) { const w = o + q; if (w < 2 || w > 14) continue; const t = s.slice(); t[i] = w; const x = vr(k, t); if (x > m) { m = x; s = t; } } }
      if (m === pr) break;
    }
    if (m > best.v) best = { v: m, k, s };
  }
  return { Q: cetiri(c, best.k, best.s), v: best.v };
}
