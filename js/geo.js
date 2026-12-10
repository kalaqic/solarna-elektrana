/* Geometrija: lokalne koordinate u metrima (x = istok, y = sjever),
   površine, orijentacija krova i raspored panela. */

export const PANEL = { w: 1.134, l: 1.722, wp: 450 };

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
function udaljenostDoIvice(p, P) {
  let d = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
    d = Math.min(d, Math.hypot(p.x - (a.x + ab.x * t), p.y - (a.y + ab.y * t)));
  }
  return d;
}

/* konveksni omotač + najmanji zarotirani pravougaonik → 4 ugla */
function omotac(pts) {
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
function mreza(P, u, n, dubina, razmak, margina, w = PANEL.w) {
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
      if (C.every(c => unutra(c, P) && udaljenostDoIvice(c, P) >= margina - .05)) red.push({ C, r, d: Math.abs((a + b) / 2 - sred) });
    }
    red.sort((x, y) => x.d - y.d); out.push(...red);
  }
  return out;
}

const NAGIB = { kosi: 30, ravni: 15, tlo: 25 };
export function rasporedKrov(Q, tip, zamijeni) {
  // Q: 4 ugla u metrima
  const ivice = Q.map((p, i) => sub(Q[(i + 1) % 4], p));
  let iL = ivice.map(len).reduce((b, l, i, a) => l > a[b] ? i : b, 0);
  if (zamijeni) iL = (iL + 1) % 4;
  const u = norm(ivice[iL]), v = { x: -u.y, y: u.x };
  const lica = [];
  if (tip === 'kosi') {
    const V = Q.map(p => dot(p, v)), vm = (Math.min(...V) + Math.max(...V)) / 2;
    for (const s of [1, -1]) {
      const n = { x: v.x * s, y: v.y * s };
      const pol = odsijeci(Q, n, vm * s + .15);           // polovina krova bez pojasa uz sljeme
      const az = azimut(n), dev = odstupanje(az);
      // probaj panele uspravno i položeno, uzmi ono gdje ih više stane
      const c = Math.cos(30 * Math.PI / 180);
      const A = mreza(pol, u, n, PANEL.l * c, PANEL.l * c + .02, .35);
      const B = mreza(pol, u, n, PANEL.w * c, PANEL.w * c + .02, .35, PANEL.l);
      const lezece = B.length > A.length;
      lica.push({ n, az, dev, pol, p: lezece ? B : A, lezece });
    }
    lica.sort((a, b) => a.dev - b.dev);
    lica.forEach(l => { l.sjever = l.dev > 100; });        // sjeverna strana: koristi se tek kad južna nije dovoljna
  } else {
    // ravni krov: redovi uz onu ivicu zgrade koja je bliža pravcu istok-zapad, paneli gledaju na južniju stranu
    const kand = [u, v].map(a => ({ a, n: { x: -a.y, y: a.x } }))
      .flatMap(o => [o, { a: o.a, n: { x: -o.n.x, y: -o.n.y } }]);
    const best = kand.reduce((b, o) => odstupanje(azimut(o.n)) < odstupanje(azimut(b.n)) ? o : b);
    const d = PANEL.l * Math.cos(15 * Math.PI / 180), az = azimut(best.n);
    lica.push({ n: best.n, az, dev: odstupanje(az), pol: Q, p: mreza(Q, best.a, best.n, d, d + .75, .6) });
  }
  return { lica, nagib: NAGIB[tip], u };
}
export function rasporedTlo(Q) {
  const n = { x: 0, y: -1 }, u = { x: 1, y: 0 }, d = PANEL.l * Math.cos(25 * Math.PI / 180);
  return { lica: [{ n, az: 180, dev: 0, pol: Q, p: mreza(Q, u, n, d, d + 1.9, .8) }], nagib: 25, u };
}
