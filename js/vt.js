/* Obrisi zgrada iz OpenStreetMap vektorskih pločica (OpenFreeMap, sloj "building").
   Mali dekoder Mapbox Vector Tile formata, bez dodatnih biblioteka. */

import { omotac, unutra } from './geo.js';

let tileUrl = null;
async function urlPlocica() {
  if (tileUrl) return tileUrl;
  const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json();
  return (tileUrl = tj.tiles[0]);
}

function citac(buf) {
  let p = 0;
  const v = () => { let r = 0, s = 0, b; do { b = buf[p++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80); return r; };
  const preskoci = w => { if (w === 0) v(); else if (w === 1) p += 8; else if (w === 2) { const l = v(); p += l; } else if (w === 5) p += 4; };
  return { v, preskoci, get p() { return p; }, set p(x) { p = x; } };
}
const td = new TextDecoder();

function slojevi(buf) {
  const r = citac(buf), out = [];
  while (r.p < buf.length) {
    const k = r.v(), f = k >> 3, w = k & 7;
    if (f === 3 && w === 2) { const len = r.v(), s = r.p; out.push(sloj(buf, s, s + len)); r.p = s + len; }
    else r.preskoci(w);
  }
  return out;
}
function sloj(buf, a, b) {
  const L = { name: '', extent: 4096, features: [] }, r = citac(buf); r.p = a;
  while (r.p < b) {
    const k = r.v(), f = k >> 3, w = k & 7;
    if (f === 1 && w === 2) { const len = r.v(); L.name = td.decode(buf.subarray(r.p, r.p + len)); r.p += len; }
    else if (f === 2 && w === 2) { const len = r.v(), s = r.p; L.features.push([s, s + len]); r.p = s + len; }
    else if (f === 5 && w === 0) L.extent = r.v();
    else r.preskoci(w);
  }
  return L;
}
function obiljezje(buf, a, b) {
  const F = { type: 0, geom: [] }, r = citac(buf); r.p = a;
  while (r.p < b) {
    const k = r.v(), f = k >> 3, w = k & 7;
    if (f === 3 && w === 0) F.type = r.v();
    else if (f === 4 && w === 2) { const len = r.v(), e = r.p + len; while (r.p < e) F.geom.push(r.v()); }
    else r.preskoci(w);
  }
  return F;
}
const zz = n => (n >>> 1) ^ -(n & 1);
function prstenovi(g) {
  const R = []; let x = 0, y = 0, i = 0, cur = null;
  while (i < g.length) {
    const c = g[i++], id = c & 7, n = c >> 3;
    if (id === 1 || id === 2) {
      for (let k = 0; k < n; k++) {
        x += zz(g[i++]); y += zz(g[i++]);
        if (id === 1) { cur = [[x, y]]; R.push(cur); } else if (cur) cur.push([x, y]);
      }
    }
  }
  return R;
}

/* vrati obrise zgrada (vanjski prstenovi) oko tačke, kao nizove {lat, lng} */
export async function zgradeOkolo(lat, lng) {
  const z = 14, n = 2 ** z;
  const fx = (lng + 180) / 360 * n, s = Math.sin(lat * Math.PI / 180);
  const fy = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const tx = Math.floor(fx), ty = Math.floor(fy);
  const plocice = [[tx, ty]];
  const dx = fx - tx, dy = fy - ty;           // tačka blizu ivice: uzmi i susjednu pločicu
  const R = .08, sx = dx < R ? -1 : dx > 1 - R ? 1 : 0, sy = dy < R ? -1 : dy > 1 - R ? 1 : 0;
  if (sx) plocice.push([tx + sx, ty]); if (sy) plocice.push([tx, ty + sy]); if (sx && sy) plocice.push([tx + sx, ty + sy]);
  const url = await urlPlocica();
  const out = [], rez = [];   // rez: zgrade presječene na granici pločice
  await Promise.all(plocice.map(async ([x, y]) => {
    const r = await fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    if (!r.ok) throw new Error('ploča ' + r.status);
    let buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const L = slojevi(buf).find(l => l.name === 'building'); if (!L) return;
    const ext = L.extent;
    for (const [a, b] of L.features) {
      const F = obiljezje(buf, a, b); if (F.type !== 3) continue;
      for (const ring of prstenovi(F.geom)) {
        let ar = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; ar += p[0] * q[1] - q[0] * p[1]; }
        if (ar <= 0 || ring.length < 3) continue;  // samo vanjski prstenovi
        const cijela = ring.every(p => p[0] > 0 && p[1] > 0 && p[0] < ext && p[1] < ext);
        (cijela ? out : rez).push(ring.map(([px, py]) => {
          const X = (x + px / ext) / n, Y = (y + py / ext) / n;
          return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI, lng: X * 360 - 180 };
        }));
      }
    }
  }));
  // presječeni komadi iste zgrade se preklapaju, pa se spoje u jednu
  const xy = P => P.map(p => ({ x: p.lng, y: p.lat }));
  const dodir = (A, B) => { const a = xy(A), b = xy(B), s = P => ({ x: P.reduce((t, p) => t + p.x, 0) / P.length, y: P.reduce((t, p) => t + p.y, 0) / P.length }); return a.some(p => unutra(p, b)) || b.some(p => unutra(p, a)) || unutra(s(a), b) || unutra(s(b), a); };
  while (rez.length) {
    let A = rez.pop(), i;
    while ((i = rez.findIndex(B => dodir(A, B))) >= 0) { A = A.concat(rez.splice(i, 1)[0]); A = omotac(xy(A)).map(p => ({ lat: p.y, lng: p.x })); }
    out.push(A);
  }
  return out;
}
