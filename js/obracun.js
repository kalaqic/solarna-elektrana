/* Proračun elektrane. Isti kod radi na sajtu (prikaz) i na serveru (zvanična ponuda). */
import { rasporedKrov, faktorOrijentacije } from './geo.js';
import { obracunskiKw } from './cijene.js';

export const MJESECNO = [.035, .05, .085, .105, .12, .125, .135, .12, .09, .065, .04, .03];
export const prinos = lat => Math.max(1150, Math.min(1450, 1350 - 40 * (lat - 43)));

/* na šta višak struje može da ode; kWh godišnje su okvirne vrijednosti */
export const POTROSACI = [
  { id: 'auto', o: 'Punjač za električni auto', m: 'oko 15.000 km godišnje', kwh: 2700 },
  { id: 'pumpa', o: 'Toplotna pumpa za grijanje', m: 'kuća oko 120 m²', kwh: 4000 },
  { id: 'bojler', o: 'Električni bojler', m: 'topla voda za porodicu', kwh: 2000 },
  { id: 'klima', o: 'Klima uređaji', m: 'dva uređaja, ljeti i u prelaznim mjesecima', kwh: 1000 },
  { id: 'bazen', o: 'Bazen', m: 'pumpa i filter tokom sezone', kwh: 1500 },
  { id: 'kotao', o: 'Električno podno grijanje', m: 'dvije do tri prostorije', kwh: 3000 },
  { id: 'radionica', o: 'Radionica, hladnjača ili mašine', m: 'mali kućni posao', kwh: 2500 }
];

/* koliko panela staje na krov, za format s kojim se dobija najviše snage */
export function kapacitet(T, roof, swap, ravan) {
  let best = null;
  for (const p of T.paneli) {
    const rk = rasporedKrov(roof, swap, p, ravan), n = rk.lica.reduce((s, l) => s + l.p.length, 0);
    if (!best || n * p.wp > best.n * best.panel.wp) best = { n, rk, panel: p };
  }
  return best;
}

/* u = { roof, swap, ravan, pokrov, lat, godisnje, cijena, mode } */
export function izracunaj(T, u) {
  let best = null;
  for (const p of T.paneli) {
    const r = zaPanel(T, u, p);
    if (!best || bolji(r, best, u)) best = r;
  }
  return best && ekonomija(T, u, best);
}
function bolji(a, b, u) {
  if (!a.n || !b.n) return a.n > b.n;
  if (u.mode === 'max') return Math.abs(a.kwp - b.kwp) < .02 * b.kwp ? a.uk < b.uk : a.kwp > b.kwp;
  const da = a.prod >= .97 * u.godisnje, db = b.prod >= .97 * u.godisnje;
  if (da !== db) return da;
  return da ? a.uk < b.uk : a.prod > b.prod;
}
function zaPanel(T, u, p) {
  const Y0 = prinos(u.lat), kWp1 = p.wp / 1000, rk = rasporedKrov(u.roof, u.swap, p, u.ravan), kand = [], tF = rk.ravan ? .97 : 1;   // manji nagib daje oko 3% manje
  rk.lica.forEach((l, li) => l.p.forEach(q => kand.push({ C: q.C, r: q.r, li, az: l.az, e: kWp1 * Y0 * faktorOrijentacije(l.dev) * tF })));
  const nMax = p.crijep.length - 1, dost = Math.min(kand.length, nMax), E = u.godisnje;
  let nPrag = 0; while (nPrag < nMax && obracunskiKw((nPrag + 1) * kWp1) <= T.granica + 1e-9) nPrag++;
  const suma = n => kand.slice(0, n).reduce((s, k) => s + k.e, 0);
  let n = dost, prag = false;
  if (u.mode !== 'max') { let s = 0; n = 0; while (n < dost && s < E) s += kand[n++].e; n = Math.max(Math.min(T.minPanela, dost), n); }
  // preko praga (10,5 kW) cijena skače zbog projekta i ormara: zbog par panela viška se ne isplati prelaziti
  if (n > nPrag && nPrag > 0 && (u.mode === 'max' ? n * kWp1 < T.granica * 1.2 : suma(nPrag) >= .9 * E)) { n = nPrag; prag = true; }
  const sel = kand.slice(0, n), kwp = n * kWp1;
  return { panel: { wp: p.wp, l: p.l, w: p.w }, rk, kand, sel, n, kwp, prod: suma(n), kapE: suma(dost), uk: n ? p[u.pokrov === 'lim' ? 'lim' : 'crijep'][n] : 0, inv: T.inverteri[p.inv[n]], prag, ograniceno: kand.length > nMax && n === nMax };
}
function ekonomija(T, u, r) {
  const E = u.godisnje, vlastito = Math.min(r.prod, E), visak = Math.max(0, r.prod - E);
  const usteda = vlastito * u.cijena, prodaja = visak * T.prodaja;
  const godine = [{ t: 0, u: 0, l: r.uk }];
  let kum = 0, ulog = r.uk, povrat = 0;
  for (let t = 1; t <= 25; t++) {
    kum += (usteda + prodaja) * Math.pow(1 - T.degradacija, t - 1) * Math.pow(1 + T.rast, t - 1);
    if (t === T.zamjenaGod) ulog += r.inv.zamjena;
    godine.push({ t, u: kum, l: ulog });
  }
  for (let t = 1; t <= 25 && r.n; t++) {
    const a = godine[t - 1], b = godine[t];
    if (b.u >= b.l) { const da = a.l - a.u, db = b.l - b.u; povrat = t - 1 + da / (da - db); break; }
  }
  return { ...r, E, visak, usteda, prodaja, pokriva: E ? r.prod / E : 0, godine, povrat, neto: r.uk / (1 + T.pdv / 100) };
}
/* višak koji treba opravdati: sve preko 10% iznad potrošnje */
export const imaVisak = R => R.n > 0 && R.prod > R.E * 1.1;
