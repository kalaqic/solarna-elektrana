/* Geometrija: lokalne koordinate u metrima (x = istok, y = sjever),
   površine, orijentacija krova i raspored panela. */

/* dimenzije panela po snazi (m): 500 W i jači su veći format */
export const dimenzije = wp => wp >= 500 ? { l: 2.30, w: 1.13 } : { l: 1.95, w: 1.13 };
/* paneli idu na jug, istok i zapad (azimut 67,5°–292,5°); sve sjevernije se ne koristi */
export const MAX_ODSTUPANJE = 112.5;
export const NAGIB = 30;

export function projekcija(lat0, lng0) {
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
  return {
    xy: ll => ({ x: (ll.lng - lng0) * kx, y: (ll.lat - lat0) * ky }),
    ll: p => ({ lat: lat0 + p.y / ky, lng: lng0 + p.x / kx })
  };
}

export const povrsina = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = a => Math.hypot(a.x, a.y);
const norm = a => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };

export function unutra(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
export function udaljenostDoIvice(p, P) {
  let d = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
    d = Math.min(d, Math.hypot(p.x - (a.x + ab.x * t), p.y - (a.y + ab.y * t)));
  }
  return d;
}

/* konveksni omotač + najmanji zarotirani pravougaonik → 4 ugla */
export function omotac(pts) {
  const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export function pravougaonik(pts) {
  const h = omotac(pts); let best = null;
  for (let i = 0; i < h.length; i++) {
    const e = norm(sub(h[(i + 1) % h.length], h[i])), n = { x: -e.y, y: e.x };
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of h) { const a = dot(q, e), b = dot(q, n); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const ar = (a1 - a0) * (b1 - b0);
    if (!best || ar < best.ar) best = { ar, e, n, a0, a1, b0, b1 };
  }
  const { e, n, a0, a1, b0, b1 } = best, pt = (a, b) => ({ x: e.x * a + n.x * b, y: e.y * a + n.y * b });
  return [pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)];
}

/* odsijecanje poligona poluravninom dot(p, n) >= c */
function odsijeci(P, n, c) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], da = dot(a, n) - c, db = dot(b, n) - c;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}

export const azimut = n => (Math.atan2(n.x, n.y) * 180 / Math.PI + 360) % 360; // 0 = sjever, 180 = jug
export const odstupanje = az => Math.abs(((az - 180 + 540) % 360) - 180);
export function faktorOrijentacije(dev) { const c = Math.cos(dev * Math.PI / 180); return 1 - .15 * (1 - c) - .1 * Math.max(0, -c); }
export function strana(az) { return ['sjever', 'sjeveroistok', 'istok', 'jugoistok', 'jug', 'jugozapad', 'zapad', 'sjeverozapad'][Math.round(az / 45) % 8]; }

/* raspored panela u jednoj površini (poligon u lokalnim metrima)
   u = smjer redova, n = smjer prema kojem paneli gledaju (nadole niz krov) */
function mreza(P, u, n, dubina, razmak, margina, w) {
  const U = P.map(p => dot(p, u)), V = P.map(p => dot(p, n));
  const u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V);
  const g = .02, kol = Math.floor((u1 - u0 - 2 * margina + g) / (w + g));
  if (kol < 1) return [];
  const start = u0 + (u1 - u0 - (kol * (w + g) - g)) / 2, sred = (u0 + u1) / 2;
  const out = [];
  for (let r = 0; ; r++) {
    const vHi = v1 - margina - r * razmak, vLo = vHi - dubina;
    if (vLo < v0 + margina - 1e-6) break;
    const red = [];
    for (let k = 0; k < kol; k++) {
      const a = start + k * (w + g), b = a + w;
      const C = [[a, vLo], [b, vLo], [b, vHi], [a, vHi]].map(([s, t]) => ({ x: u.x * s + n.x * t, y: u.y * s + n.y * t }));
      if (C.every(c => unutra(c, P) && udaljenostDoIvice(c, P) >= margina - .05)) red.push({ C, r, d: Math.round(Math.abs((a + b) / 2 - sred) * 1e6) });
    }
    red.sort((x, y) => x.d - y.d); out.push(...red);
  }
  return out;
}

/* ravan krov: redovi preko cijelog krova uz ivicu zgrade, paneli podignuti na 15° i okrenuti na stranu bližu jugu */
export const NAGIB_RAVAN = 15;
function rasporedRavan(Q, panel) {
  const ivice = Q.map((p, i) => sub(Q[(i + 1) % 4], p)), a = norm(ivice[ivice.map(len).reduce((b, l, i, x) => l > x[b] ? i : b, 0)]);
  const n = [{ x: -a.y, y: a.x }, { x: a.y, y: -a.x }, a, { x: -a.x, y: -a.y }].reduce((b, o) => odstupanje(azimut(o)) < odstupanje(azimut(b)) - 1e-9 ? o : b);
  const u = { x: -n.y, y: n.x }, c = Math.cos(NAGIB_RAVAN * Math.PI / 180), az = azimut(n);
  const A = mreza(Q, u, n, panel.l * c, panel.l * c + .75, .6, panel.w), B = mreza(Q, u, n, panel.w * c, panel.w * c + .5, .6, panel.l), lezece = B.length > A.length;
  return { lica: [{ n, az, dev: odstupanje(az), p: lezece ? B : A, lezece, sjever: false }], nagib: NAGIB_RAVAN, u, ravan: true };
}
/* Q: 4 ugla krova u metrima, panel: { l, w } */
export function rasporedKrov(Q, zamijeni, panel, ravan) {
  if (ravan) return rasporedRavan(Q, panel);
  const ivice = Q.map((p, i) => sub(Q[(i + 1) % 4], p));
  let iL = ivice.map(len).reduce((b, l, i, a) => l > a[b] ? i : b, 0);
  if (zamijeni) iL = (iL + 1) % 4;
  const u = norm(ivice[iL]), v = { x: -u.y, y: u.x };
  const V = Q.map(p => dot(p, v)), vm = (Math.min(...V) + Math.max(...V)) / 2, c = Math.cos(NAGIB * Math.PI / 180);
  const lica = [1, -1].map(s => {
    const n = { x: v.x * s, y: v.y * s }, az = azimut(n), dev = odstupanje(az);
    const l = { n, az, dev, p: [], lezece: false, sjever: dev > MAX_ODSTUPANJE + 1e-9 };
    if (l.sjever) return l;
    const pol = odsijeci(Q, n, vm * s + .15);           // polovina krova bez pojasa uz sljeme
    // probaj panele uspravno i položeno, uzmi ono gdje ih više stane
    const A = mreza(pol, u, n, panel.l * c, panel.l * c + .02, .35, panel.w);
    const B = mreza(pol, u, n, panel.w * c, panel.w * c + .02, .35, panel.l);
    l.lezece = B.length > A.length; l.p = l.lezece ? B : A;
    return l;
  }).sort((a, b) => a.dev - b.dev);
  return { lica, nagib: NAGIB, u };
}
