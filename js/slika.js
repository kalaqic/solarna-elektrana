/* Čitanje uslikanog (ili skeniranog) računa: tekst čita Tesseract u pregledniku, slika se pri čitanju nikuda ne šalje.
   Vraća isti oblik kao procitajRacun u bill.js. */
import { broj, zavrsi } from './bill.js';
import { procitajCifre } from './cifre.js';

const T = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/';
let radnik = null;
async function tess() {
  return radnik ||= (async () => {
    const M = await import(T + 'tesseract.esm.min.js'), t = M.default || M;
    return t.createWorker('srp', 1, { workerPath: T + 'worker.min.js' });
  })().catch(e => { radnik = null; throw e; });
}
const platno = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* siva slika bez sjenki: svaki dio se podijeli sa bojom papira oko njega */
function ocisti(izvor, w, h, polja = 60) {
  const c = platno(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(izvor, 0, 0, w, h);
  const I = g.getImageData(0, 0, w, h), d = I.data, n = w * h, S = new Uint8Array(n); for (let i = 0; i < n; i++) S[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
  // papir: 85. percentil u kvadratima, pa zaglađeno
  const k = Math.max(16, Math.round(w / polja)), K = Math.ceil(w / k), R = Math.ceil(h / k), P = new Float32Array(K * R);
  for (let y = 0; y < R; y++) for (let x = 0; x < K; x++) {
    const H = new Uint32Array(256); let m = 0; for (let j = y * k; j < Math.min(h, (y + 1) * k); j += 2) for (let i = x * k; i < Math.min(w, (x + 1) * k); i += 2) { H[S[j * w + i]]++; m++; }
    let s = 0, v = 255; while (v > 0 && (s += H[v]) < m * .15) v--; P[y * K + x] = v;
  }
  const Z = new Float32Array(K * R); for (let y = 0; y < R; y++) for (let x = 0; x < K; x++) { const L = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < K && b < R) L.push(P[b * K + a]); } L.sort((a, b) => a - b); Z[y * K + x] = Math.max(30, L[Math.floor(L.length * .7)]); }
  const O = new Uint8Array(n);
  for (let y = 0; y < h; y++) { const v = Math.min(R - 1.001, Math.max(0, y / k - .5)), b = v | 0, fb = v - b, b2 = Math.min(R - 1, b + 1); for (let x = 0; x < w; x++) {
    const u = Math.min(K - 1.001, Math.max(0, x / k - .5)), a = u | 0, fa = u - a, a2 = Math.min(K - 1, a + 1);
    const p = (Z[b * K + a] * (1 - fa) + Z[b * K + a2] * fa) * (1 - fb) + (Z[b2 * K + a] * (1 - fa) + Z[b2 * K + a2] * fa) * fb, i = y * w + x, q = Math.min(255, S[i] / p * 255 * 1.04);
    O[i] = q; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = q;
  } }
  g.putImageData(I, 0, 0); return { c, w, h, O };
}
function okreni(izvor, w, h, k) { if (!k) return { c: izvor, w, h }; const c = platno(k % 2 ? h : w, k % 2 ? w : h), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(k * Math.PI / 2); g.drawImage(izvor, -w / 2, -h / 2, w, h); return { c, w: c.width, h: c.height }; }

async function citaj(c, psm, opcije = {}) {
  const t = await tess(); await t.setParameters({ tessedit_pageseg_mode: String(psm), tessedit_char_whitelist: '', ...opcije });
  const { data } = await t.recognize(c, {}, { text: false, blocks: true });
  const W = []; for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const r of l.words) if (r.text.trim()) W.push({ s: r.text.trim(), c: r.confidence, x: (r.bbox.x0 + r.bbox.x1) / 2, y: (r.bbox.y0 + r.bbox.y1) / 2, x0: r.bbox.x0, x1: r.bbox.x1, y0: r.bbox.y0, y1: r.bbox.y1 });
  return W;
}

/* svjetlina u bilo kojoj tački slike */
function siva(c) {
  const w = c.width || c.naturalWidth, h = c.height || c.naturalHeight; let k = c; if (!c.getContext) { k = platno(w, h); k.getContext('2d').drawImage(c, 0, 0); }
  const d = k.getContext('2d').getImageData(0, 0, w, h).data, S = new Uint8Array(w * h); for (let i = 0; i < S.length; i++) S[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
  return (x, y) => { x -= .5; y -= .5; x = x < 0 ? 0 : x > w - 1.01 ? w - 1.01 : x; y = y < 0 ? 0 : y > h - 1.01 ? h - 1.01 : y; const i = x | 0, j = y | 0, a = x - i, b = y - j, t = j * w + i; return (S[t] * (1 - a) + S[t + 1] * a) * (1 - b) + (S[t + w] * (1 - a) + S[t + w + 1] * a) * b; };
}

/* riječi u redove, i kad je papir uslikan ukoso: red se prati od riječi do riječi */
function redovi(W) {
  const L = W.slice().sort((a, b) => a.x0 - b.x0), R = [];
  for (const w of L) {
    const h = Math.max(8, w.y1 - w.y0); let naj = null, nd = .55;
    for (const r of R) { const z = r[r.length - 1], hh = Math.max(h, z.y1 - z.y0); if (w.x0 < z.x1 - hh * .5) continue; const p = r.length > 1 ? r[Math.max(0, r.length - 4)] : null, sl = p && z.x - p.x > hh * 3 ? Math.max(-.15, Math.min(.15, (z.y - p.y) / (z.x - p.x))) : NAKOS; const d = Math.abs(w.y - (z.y + sl * (w.x - z.x))) / hh + (w.x0 - z.x1) / 1e5; if (d < nd) { nd = d; naj = r; } }
    naj ? naj.push(w) : R.push([w]);
  }
  return R.sort((a, b) => a[0].y - b[0].y).map(r => r.map(w => w.s).join(' '));
}
let NAKOS = 0;
/* prosječan nagib redova, iz parova susjednih riječi */
function nagib(W) { const N = []; for (const a of W) { let b = null; for (const w of W) if (w.x0 > a.x1 && w.x0 - a.x1 < (a.y1 - a.y0) * 1.5 && Math.abs(w.y - a.y) < (a.y1 - a.y0) * .7 && (!b || w.x0 < b.x0)) b = w; if (b) N.push((b.y - a.y) / (b.x - a.x)); } N.sort((a, b) => a - b); return N.length ? N[N.length >> 1] : 0; }

/* ---------- grafikon ---------- */
// ćirilična i latinična slova koja isto izgledaju svedena su na isto, jer ih čitač miješa
const ISTO = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'К': 'K', 'М': 'M', 'О': 'O', '0': 'O', 'Р': 'P', 'Т': 'T', 'Ј': 'J', 'У': 'Y', 'Х': 'X', 'З': '3' };
const svedi = s => s.toUpperCase().replace(/[^A-ZА-ЯЈЉЊЂЋЏ0-9]/g, '').replace(/./g, z => ISTO[z] || z);
const MJ = {}; [['ЈАН', 'JAN'], ['ФЕБ', 'FEB'], ['МАР', 'MAR'], ['АПР', 'APR'], ['МАЈ', 'MAJ'], ['ЈУН', 'JUN'], ['ЈУЛ', 'JUL'], ['АВГ', 'AVG', 'AUG'], ['СЕП', 'SEP'], ['ОКТ', 'OKT'], ['НОВ', 'NOV'], ['ДЕЦ', 'DEC']].forEach((L, i) => L.forEach(s => { MJ[svedi(s)] = i; }));

async function grafikon(P, W, puna) {   // puna: ista slika u punoj veličini { c, q }, q = koliko je puta veća od P
  // red sa oznakama mjeseci: bar 4 oznake na jednakom razmaku
  const blizu = s => { if (s.length < 2 || s.length > 4) return []; const o = new Set(); for (const k in MJ) { if (s === k) return [MJ[k]]; let r = 9; if (s.length === 3) r = [0, 1, 2].filter(i => s[i] !== k[i]).length; else if (s.length === 2) r = [0, 1, 2].some(i => k.slice(0, i) + k.slice(i + 1) === s) ? 1 : 9; else r = [0, 1, 2, 3].some(i => s.slice(0, i) + s.slice(i + 1) === k) ? 1 : 9; if (r === 1) o.add(MJ[k]); } return [...o]; };
  const M = W.flatMap(w => { const s = svedi(w.s), t = MJ[s] != null; return blizu(s).map(m => ({ ...w, m, t })); });   // t: oznaka pročitana tačno; ostale mogu imati jedno pogrešno slovo
  let best = null;
  for (const a of M) for (const b of M) {
    const kor = (b.m - a.m + 12) % 12; if (a === b || b.x <= a.x || !kor || !a.t || !b.t) continue;
    const dx = (b.x - a.x) / kor, dy = (b.y - a.y) / kor; if (dx < P.w * .015 || dx > P.w * .14 || Math.abs(dy) > dx * .25) continue;
    const U = M.map(w => { const i = Math.round((w.x - a.x) / dx); return { w, i, ok: (a.m + i + 120) % 12 === w.m && Math.abs(w.x - a.x - i * dx) < dx * .25 && Math.abs(w.y - a.y - i * dy) < dx * .3 }; }).filter(u => u.ok);
    if (!best || U.length > best.U.length) best = { U, a };
  }
  if (!best || best.U.length < 4) return null;
  const U = best.U, n = U.length, si = U.reduce((s, u) => s + u.i, 0) / n, sii = U.reduce((s, u) => s + (u.i - si) ** 2, 0), prava = f => { const sr = U.reduce((s, u) => s + f(u.w), 0) / n, k = U.reduce((s, u) => s + (u.i - si) * (f(u.w) - sr), 0) / sii; return i => sr + k * (i - si); };
  const X = prava(w => w.x), Y = prava(w => w.y0), dx = X(1) - X(0), vh = U.reduce((s, u) => s + u.w.y1 - u.w.y0, 0) / n;
  // stubić: tamna površina iznad oznake, široka bar trećinu koraka
  const stub = i => {
    const x = X(i), y = Y(i), pola = Math.max(2, Math.round(dx * .17)), pun = yy => { let t = 0; const j = Math.round(yy); if (j < 0 || j >= P.h) return false; for (let q = -pola; q <= pola; q++) { const xx = Math.round(x + q); if (xx >= 0 && xx < P.w && P.O[j * P.w + xx] < 185) t++; } return t > pola * 2 * .85; };
    if (x < 0 || x >= P.w) return null;
    let d = null; for (let j = y - vh * .3; j > y - vh * 4; j--) if (pun(j) && pun(j - 1) && pun(j - 2)) { d = j; break; }
    if (d == null) return { h: 0 }; let g = d, rupa = 0; for (let j = d; j > d - dx * 9; j--) { if (pun(j)) { g = j; rupa = 0; } else if (++rupa > 2) break; }
    return { h: d - g + 1, d, g };
  };
  const sl = []; for (let i = -12; i <= 12; i++) { const s = stub(i); if (s) sl.push({ i, ...s }); }
  // najduži niz stubića koji obuhvata prepoznate oznake (najviše 12)
  let a = Math.min(...U.map(u => u.i)), b = Math.max(...U.map(u => u.i)); const im = i => { const s = sl.find(s => s.i === i); return s && s.h > vh * .3; };
  while (b - a < 11 && (im(a - 1) || im(b + 1))) { if (im(b + 1)) b++; else a--; }
  const niz = []; for (let i = a; i <= b; i++) niz.push(sl.find(s => s.i === i) || { h: 0, i }); if (niz.length < 6) return null;
  const q = puna.q, g0 = puna.siva ||= siva(puna.c), pt = i => (X(i + .5) - X(i - .5)) * q / 19.358, nk = (Y(b) - Y(a)) / (X(b) - X(a)), ck = 1 / Math.hypot(1, nk);
  const hv = dx * q / 19.358 / ck, ex = niz.map(() => ({ x: hv * ck, y: hv * nk * ck })), ey = ex.map(e => ({ x: e.y, y: -e.x }));
  const baza = niz.map((s, j) => { const x = X(s.i) * q + (puna.x || 0), y = Y(s.i) * q + (puna.y || 0); return { x: x + ey[j].x * 6.74, y: y + ey[j].y * 6.74 }; });
  const C = procitajCifre(g0, baza, ex, ey, niz.map(s => !s.h));
  const mjesec = i => ((best.a.m + i) % 12 + 12) % 12;
  if (!C) return null;
  return { vr: C.rez.map(r => r.v), prvi: mjesec(a), nesigurni: C.rez.map((r, j) => r.siguran ? -1 : j).filter(j => j >= 0) };
}

/* ---------- brojevi iz teksta ---------- */
/* čitač nekad pogriješi cifru, pa se potrošnja uzima tek kad se na računu slaže sa svojim sabircima */
function izTeksta(C) {   // C: isti račun pročitan na dva načina, svaki daje svoje redove
  const L = C.flat();
  const B = l => (l.match(/\d[\d.]*(?:,\d+)?/g) || []).map(broj), T = L.join('\n'), G = {}, glas = (v, t) => { if (v >= 5 && v < 20000) G[Math.round(v)] = (G[Math.round(v)] || 0) + t; };
  const bl = (a, b) => Math.abs(a - b) < 1.5; let opsti = null;
  for (const l of L) {
    const n = B(l);
    // „Потрошња“: AVT %, AMT %, ukupno 100,00
    for (let i = 0; i + 5 < n.length; i++) if (bl(n[i] + n[i + 2], n[i + 4]) && Math.abs(n[i + 1] + n[i + 3] - 100) < .2 && n[i + 4] > 5) glas(n[i + 4], 4);
    // „Укупно Количина (kWh)“: tri zone i zbir
    if (/[КK]оли|Koli/i.test(l)) { const k = n.slice(-4); if (k.length === 4 && bl(k[0] + k[1] + k[2], k[3])) glas(k[3], /купн|kupn/i.test(l) ? 3 : 1); }
    const q = l.match(/(?:трошен|trošen|отрошњ|otrošnj)[^\n]*?([\d.]{2,7}(?:,\d+)?)\s*kWh/i); if (q && broj(q[1]) > 10) opsti ??= broj(q[1]);
  }
  // račun sa dvije tarife (АВТ i АМТ): broj koji se u redovima tarife ponavlja je njena potrošnja
  const tar = re => { const F = {}; for (const l of L) if (re.test(l)) for (const v of B(l)) if (v >= 5 && v < 20000 && v % 1 === 0) F[v] = (F[v] || 0) + 1; const k = Object.entries(F).sort((a, b) => b[1] - a[1])[0]; return k && k[1] >= 2 ? +k[0] : 0; };
  const VT = /(?:^|[^А-Яа-яA-Za-z])[АA][ВBV][ТT](?![А-Яа-яA-Za-z])/, NT = /(?:^|[^А-Яа-яA-Za-z])[АA][МMN][ТT](?![А-Яа-яA-Za-z])/, dvije = L.some(l => VT.test(l)) && L.some(l => NT.test(l)), t1 = tar(VT), t2 = tar(NT);
  if (dvije && t1 && t2 && t1 !== t2) glas(t1 + t2, 2);
  // očitanje brojila po tarifi: novo − staro = utrošeno, utrošeno + zaduženje = za obračun
  for (const X of C) {
    const st = new Set(); for (const l of X) { const n = B(l); for (let i = 0; i + 4 < n.length; i++) if (n[i + 2] >= 5 && bl(n[i + 1] - n[i], n[i + 2]) && bl(n[i + 2] + n[i + 3], n[i + 4])) st.add(n[i + 1] + '|' + n[i + 4]); }
    const v = [...st].map(x => +x.split('|')[1]); if (v.length === 2) glas(v[0] + v[1], 3); else if (v.length === 1 && !dvije) glas(v[0], 1);   // jedna tarifa od dvije nije cijela potrošnja
  }
  const K = Object.entries(G).sort((a, b) => b[1] - a[1])[0], r = { trenutni: K ? +K[0] : null, sigurno: !!K && K[1] >= 3 };
  if (!r.trenutni && opsti) r.trenutni = opsti;
  // iznos sa PDV-om: osnovica, PDV 17% i zbir moraju se slagati
  const N = [...new Set(L.filter(l => /,\d\d/.test(l)).flatMap(l => (l.match(/\d[\d.]*,\d\d(?!\d)/g) || []).map(broj)))].filter(v => v > 1), ima = v => N.some(x => Math.abs(x - v) < .015);
  const uk = L.map(l => l.match(/РАЧУН\S*\s*:?\s*([\d.]*\d,\d{2})(?!\d)/i) || l.match(/(?:знос|znos)\s*\([КK][МM]\)\s*:\s*([\d.]*\d,\d{2})(?!\d)/i)).filter(Boolean).map(m => broj(m[1])).filter(v => v > 5);
  const ukupno = uk.sort((a, b) => uk.filter(x => x === b).length - uk.filter(x => x === a).length)[0] || null;
  const sa = N.map(v => { const o = Math.round(v / .0117) / 100; return { v, t: (ima(o) ? 2 : 0) + (ima(Math.round(o * 17) / 100) ? 1 : 0) + (ukupno && v <= ukupno + .02 && v > ukupno * .93 ? 1 : 0) }; }).filter(x => x.t >= 3).sort((a, b) => b.t - a.t || b.v - a.v)[0];
  const red = L.map(l => l.match(/(?:знос\s*са|znos\s*sa?)\s*\S{2,4}-?\s*\S{1,3}\s*:?\s*([\d.]*\d,\d{2})/i)).find(Boolean);
  r.ukupno = ukupno; r.iznosSiguran = !!sa; r.iznos = sa ? sa.v : red ? broj(red[1]) : ukupno;
  const m = T.match(/(?:ериод|eriod)[^\d]{0,20}(\d{1,2})[.,]\s?(\d{1,2})[.,]?\s*[-–—]\s*(\d{1,2})[.,]\s?(\d{1,2})[.,]\s?(20\d{2})/i) || T.match(/(?:ериоду|eriodu)()()()[^\d]{0,4}(\d{1,2})\/(20\d{2})/i);
  if (m && +m[4] >= 1 && +m[4] <= 12) r.period = { mjesec: +m[4], godina: +m[5] };
  r.izvor = /Републике\s+Српске|ers[.,]ba/i.test(T) ? 'ERS' : /Elektroprivreda BiH|elektroprivreda[.,]ba/i.test(T) ? 'EP BiH' : /HZ HB|ephzhb/i.test(T) ? 'EP HZHB' : '';
  return r;
}

/* ERS račun ima uvijek isti raspored. Riječi obrasca i njihovo mjesto na papiru (pt); kad se nađu na slici,
   zna se gdje je šta: grafikon, osnovica, iznos sa PDV-om, tabela potrošnje. */
const SIDRA = 'ДИРКЦИЈА 95 46,ЈАВНО 142 46,СНАБДИЈВАЊ 185 46,НРГИЈОМ 254 46,СТЕПЕ 86 56,СТЕПАНОВИЋА 129 56,ДОДАТН 431 71,ИНФОРМАЦИЈ 469 71,БСПЛАТНА 389 78,ЛИНИЈА 437 78,ПРИЈАВА 501 78,КВАРА 526 78,ПЕРИОД 75 144,УГОВОР 34 172,ПОТПУНОМ 79 172,СНАБДИЈЕВАЊУ 131 172,ОЧИТАНЕ 47 214,ВРИЈЕДНОСТИ 91 214,НАЗИВ 31 228,АДРЕСА 33 242,ДОМАЋИНСТВА 64 256,СТАЊЕ 237 256,ЗАДУЖЕЊЕ 464 261,УТРОШЕНО 392 265,ПРЕТХОДНО 232 269,ОДОБРЕЊЕ 464 269,КОНСТАНТА 106 273,ПРЕНОСНА 268 321,ДИСТРИБУТИВНА 366 321,МЈЕРНО 92 325,НАКНАДЕ 443 325,ЕЛЕКТРИЧНЕ 180 427,УСЛУГУ 411 426,СНАБДИЈЕВАЊА 455 426,ЗАЈЕДНИЧКА 372 440,БИЈЕЛА 146 477,ПЛАВА 201 477,ЦРВЕНА 256 477,ПДВОМ 388 474,УКУПАН 356 496,ФИНАНСИЈСКЕ 362 510,ПРОМЈЕНЕ 405 510,ОБРАЧУНСКОМ 454 510,ПЕРИОДУ 496 510,ПРЕТХОДНИ 359 521,КОРЕКЦИЈЕ 358 532,РЕДОВНОЈ 460 566,ПОТРОШЊИ 494 566,ОСТАЛИМ 459 579,КАРТИЦАМА 492 579,ЗАКЉУЧНИ 359 591,НАПОМЕНА 357 606,ПУНОВАЖАН 419 606,ПОТПИСА 460 606,ПЕЧАТА 491 606,КАШЊЕЊЕ 526 606,ПЛАЋАЊУ 560 606,ОБРАЧУНАВА 376 612,ГЛАВНОГ 479 612,КАМАТНОЈ 525 612,СТОПИ 547 612,ДНЕВНО 350 618,ЗАКОНОМ 410 618,ЗАТЕЗНОЈ 439 618,КАМАТИ 461 618,ОБНОВЉИВЕ 363 630,ИЗВОРЕ 389 630,ПОРЕСКА 473 635,ОСНОВИЦА 499 635,УТВРЂЕНА 526 635,ОДРЕДБАМА 355 641,ЧЛАНА 380 641,ЗАКОНА 434 641,МОЖЕТЕ 430 647,УЛОЖИТИ 455 647,ПРИЗНАНИЦА 94 665,УПЛАТНИЦА 321 664,ГОТОВИНСКО 395 664,БРОЈЕВИ 350 673,УПИСАТИ 354 750,ЈЕДАН 379 750,ПОЗИВ 353 792'.split(',').map(s => { const [r, x, y] = s.split(' '); return { r, x: +x, y: +y }; });
/* papir → slika oko tačke (x0, y0) na papiru: { O, e, f } pa je slika = O + e·(x − x0) + f·(y − y0) */
function smjesti(R, x0, y0) {
  const K = []; for (const w of R) { const s = w.s.replace(/[^А-ЯЈЉЊЂЋЏа-яјљњђћџ]/g, '').toUpperCase(); if (s.length < 5) continue; const a = SIDRA.find(q => q.r === s); if (a) K.push({ a, x: w.x, y: w.y }); }
  if (K.length < 4) return null; let best = null;
  for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {   // sličnost iz dvije riječi, pa se broji ko se slaže
    const p = K[i], q = K[j], dx = q.a.x - p.a.x, dy = q.a.y - p.a.y, d = dx * dx + dy * dy; if (d < 3600) continue; const X = q.x - p.x, Y = q.y - p.y, c = (X * dx + Y * dy) / d, s = (Y * dx - X * dy) / d; if (!(c > .5)) continue;
    const L = K.filter(k => { const u = k.a.x - p.a.x, v = k.a.y - p.a.y; return Math.hypot(p.x + c * u - s * v - k.x, p.y + s * u + c * v - k.y) < c * (4 + Math.hypot(u, v) * .05); }); if (!best || L.length > best.length) best = L;
  }
  if (!best || best.length < 4) return null;
  const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], bx = [0, 0, 0], by = [0, 0, 0];   // najbliže riječi vrijede najviše, jer je papir slikan ukoso
  for (const k of best) { const v = [1, k.a.x - x0, k.a.y - y0], w = Math.exp(-(v[1] ** 2 + v[2] ** 2) / 45000) + .01; for (let i = 0; i < 3; i++) { bx[i] += w * v[i] * k.x; by[i] += w * v[i] * k.y; for (let j = 0; j < 3; j++) A[i * 3 + j] += w * v[i] * v[j]; } }
  const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]), D = det(A), kr = b => [0, 1, 2].map(q => det(A.map((z, i) => i % 3 === q ? b[i / 3 | 0] : z)) / D), a = kr(bx), b = kr(by), e = { x: a[1], y: b[1] }, f = { x: a[2], y: b[2] };
  const o = Math.hypot(e.x, e.y) / Math.hypot(f.x, f.y); return o > .8 && o < 1.25 ? { O: { x: a[0], y: b[0] }, e, f, n: best.length } : null;
}
/* grafikon po mjestu na obrascu: 12 stubića na poznatim razmacima, mjeseci slijede iz perioda računa */
function poObrascu(R, puna, period) {
  const M = period && smjesti(R, 185, 615); if (!M || M.n < 8) return null; const q = puna.q, sv = puna.siva ||= siva(puna.c), T = (x, y) => ({ x: (M.O.x + M.e.x * (x - 185) + M.f.x * (y - 615)) * q, y: (M.O.y + M.e.y * (x - 185) + M.f.y * (y - 615)) * q });
  // osa grafikona: tamna linija između stubića (tamo iznad i ispod nje nema ničega); traži se visina i nagib
  let b = { v: -1 }; for (let a = -.02; a <= .0201; a += .005) for (let y = 622; y <= 642; y += .25) { let v = 0; for (let i = 0; i < 11; i++) { const x = 79.03 + 19.358 * (i + .5), yy = y + a * (x - 185), s = u => { const p = T(x, yy + u); return sv(p.x, p.y); }; v += Math.min(60, Math.max(0, Math.min(s(-1.6), s(1.6)) - s(0))); } if (v > b.v) b = { v, a, y }; }
  // vodoravno: stubići tamni, razmaci svijetli
  let c = { v: -1e9 }; for (let d = -9; d <= 9; d += .25) { let v = 0; for (let i = 0; i < 12; i++) for (const h of [.9, 1.5]) { const s = u => { const x = 79.03 + 19.358 * i + d + u, p = T(x, b.y + b.a * (x - 185) - h); return sv(p.x, p.y); }; v += s(-9.68) + s(9.68) - s(-5) - s(5); } if (v > c.v) c = { v, d }; }
  const baza = [], ex = [], ey = []; for (let i = 0; i < 12; i++) { const x = 79.03 + 19.358 * i + c.d; baza.push(T(x, b.y + b.a * (x - 185))); const e = { x: (M.e.x + M.f.x * b.a) * q, y: (M.e.y + M.f.y * b.a) * q }; ex.push(e); ey.push({ x: -M.f.x * q, y: -M.f.y * q }); }
  const C = procitajCifre(sv, baza, ex, ey, baza.map(() => false));
  return C && { vr: C.rez.map(r => r.v), prvi: period.mjesec - 1, nesigurni: C.rez.map((r, j) => r.siguran ? -1 : j).filter(j => j >= 0) };
}
/* Osnovica, iznos sa PDV-om i tabela potrošnje izrežu se iz originalne slike i čitaju posebno. Vrijedi samo ono što se računski slaže. */
async function provjeriRedove(R, puna, t) {
  const M = smjesti(R, 450, 470); if (!M) return; const q = puna.q, z0 = v => ({ x: v.x * q, y: v.y * q }), e = z0(M.e), f = z0(M.f), O = z0(M.O), sv = puna.siva ||= siva(puna.c);
  const traka = async (x0, x1, y, h) => {
    const z = 6, w = Math.round((x1 - x0) * z), H = Math.round(h * z), c = platno(w + 40, H + 30), g = c.getContext('2d'), V = new Float32Array(w * H); for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const u = x0 + i / z - 450, v = y - 470 + (j - H / 2) / z; V[j * w + i] = sv(O.x + e.x * u + f.x * v, O.y + e.y * u + f.y * v); }
    const P = V.slice().sort(), pap = P[Math.floor(P.length * .8)], tam = P[Math.floor(P.length * .01)], I = g.createImageData(w, H); for (let i = 0; i < V.length; i++) { const v = Math.max(0, Math.min(255, (V[i] - tam) / Math.max(10, pap * .97 - tam) * 255)); I.data[i * 4] = I.data[i * 4 + 1] = I.data[i * 4 + 2] = v; I.data[i * 4 + 3] = 255; }
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.putImageData(I, 20, 15); return (await citaj(c, 7, { tessedit_char_whitelist: '0123456789,' })).map(w => w.s).join(' ');
  };
  const N = s => (s.match(/\d[\d.]*(?:,\d+)?/g) || []).map(broj);
  // red se čita na više visina, a iznos vrijedi tek kad ga potvrde bar dva druga broja sa računa, tačno u cent:
  // osnovica (iznos = osnovica + 17%), sam red iznosa, PDV, i zatezna kamata (ukupno − kamata = iznos)
  const BZ = [], PD = [], SA = [], KA = [], C = [[], [], [], [], [], []], cent = s => (s.match(/\d+,\d\d(?!\d)|\d{3,6}/g) || []).flatMap(x => { const v = +x.replace(',', ''); return [...new Set([v, v % 100000, v % 10000])]; }), uk = t.ukupno ? Math.round(t.ukupno * 100) : 0;
  for (const dy of [0, 1.6, -1.6, .8, -.8]) {
    for (const [L, y] of [[BZ, 452.1], [PD, 463.1], [SA, 474.1], [KA, 485.1]]) L.push(...cent(await traka(520, 576, y + dy, 9.6)));
    const O = new Map(); for (const s of new Set([...BZ.map(b => b + Math.round(b * .17)), ...SA])) { if (s < 500 || uk && (s > uk || s < uk * .85)) continue; let o = 0; if (BZ.some(b => b + Math.round(b * .17) === s)) o += 2; if (SA.includes(s)) o += 2; if (uk && KA.includes(uk - s)) o += 2; if (PD.some(p => Math.round((s - p) * .17) === p)) o++; O.set(s, o); }
    const K = [...O].sort((a, b) => b[1] - a[1]); if (K.length && K[0][1] >= (dy === -.8 ? 4 : 5) && !(K[1] && K[1][1] === K[0][1])) { t.iznos = K[0][0] / 100; t.iznosSiguran = true; break; }
  }
  if (!t.sigurno) for (const dy of [0, 1.6, -1.6, .8, -.8]) {
    for (const [k, [a, b]] of [[24, 71], [75, 120], [124, 175], [179, 226], [229, 280]].entries()) C[k].push(...N(await traka(a, b, 460.1 + dy, 9.6)));
    const x = C[4].find(u => u >= 5 && u % 1 === 0 && C[0].some(a => C[2].some(b => a + b === u && C[1].some(p => Math.abs(a / u * 100 - p) < .011)))); if (x) { t.trenutni = x; t.sigurno = true; break; }
  }
}

/* ---------- glavni ulaz ---------- */
export async function procitajSliku(izvor) {
  let bmp = izvor; if (izvor instanceof Blob) { try { bmp = await createImageBitmap(izvor, { imageOrientation: 'from-image' }); } catch (e) { bmp = await new Promise((ok, ne) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ne(new Error('slika')); i.src = URL.createObjectURL(izvor); }); } }
  const w0 = bmp.naturalWidth || bmp.width, h0 = bmp.naturalHeight || bmp.height;
  const dobro = W => W.filter(w => w.c > 40 && /рачун|енерги|износ|укупн|мјес|потрош|плаћ|račun|energ|iznos|ukupn|mjes|potroš|plać/i.test(w.s)).length;   // riječi kojih ima na svakom računu
  const priprema = (o, duza) => { const ok = okreni(bmp, w0, h0, o), sk = Math.min(2.5, duza / Math.max(ok.w, ok.h)); return ocisti(ok.c, Math.round(ok.w * sk), Math.round(ok.h * sk)); };
  let smjer = 0, prvo = priprema(0, 2800), W = await citaj(prvo.c, 6);
  if (dobro(W) < 6) {   // račun uslikan postrance ili naopako: smjer se bira na manjoj slici
    let naj = -1; for (const o of [0, 1, 3, 2]) { const n = dobro(await citaj(priprema(o, 1700).c, 6)); if (n > naj) { naj = n; smjer = o; } if (n >= 4) break; }
    if (smjer) { prvo = priprema(smjer, 2800); W = await citaj(prvo.c, 6); }
  }
  // drugo čitanje traži razbacan tekst (brojevi u tabelama i na grafikonu)
  const P = prvo, W2 = await citaj(P.c, 11); NAKOS = nagib(W);
  // sitan grafikon (slika manje rezolucije): nađi naslov „Dijagram“ i pročitaj uvećan isječak ispod njega
  const ok = okreni(bmp, w0, h0, smjer), puna = { c: ok.c, q: ok.w / P.w };
  const uvecan = async () => {
    const n = [...W, ...W2].find(w => /ијаграм|ijagram/i.test(w.s)), sm = smjesti([...W, ...W2], 177, 615); if (!n && !sm) return null;
    let x, y, w, h;
    if (sm) { const T = [[22, 577], [332, 577], [22, 652], [332, 652]].map(([a, b]) => ({ x: sm.O.x + sm.e.x * (a - 177) + sm.f.x * (b - 615), y: sm.O.y + sm.e.y * (a - 177) + sm.f.y * (b - 615) })); x = Math.max(0, Math.min(...T.map(p => p.x))); y = Math.max(0, Math.min(...T.map(p => p.y))); w = Math.min(P.w, Math.max(...T.map(p => p.x))) - x; h = Math.min(P.h, Math.max(...T.map(p => p.y))) - y; }
    else { const s = n.x1 - n.x0; x = Math.max(0, n.x0 - s * 3.2); y = n.y1; w = Math.min(P.w - x, s * 11.5); h = Math.min(P.h - y, s * 2.9); }
    const k = Math.min(4, 2600 / w), q = puna.q;
    const c = platno(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(ok.c, x * q, y * q, w * q, h * q, 0, 0, c.width, c.height);
    const I = ocisti(c, c.width, c.height, 9); return grafikon(I, await citaj(I.c, 11), { c: ok.c, siva: puna.siva, q: q / k, x: x * q, y: y * q });
  };
  const t = izTeksta([W, W2].map(X => redovi(X.filter(w => w.c > 15))));
  // grafikon: prvo po mjestu na obrascu, a ako neki broj nije siguran, još jednom po oznakama mjeseci
  let G = null; try {
    G = poObrascu([...W, ...W2], puna, t.period);
    if (!G || G.nesigurni.length) { const H = await grafikon(P, W2, puna) || await grafikon(P, W, puna) || await uvecan(); if (H && (!G || H.nesigurni.length < G.nesigurni.length)) G = H; }
  } catch (e) { console.warn(e); }
  try { await provjeriRedove([...W, ...W2], puna, t); } catch (e) { console.warn(e); }
  const res = { ok: false, izvor: t.izvor, mjeseci: G ? G.vr : [], trenutni: t.trenutni, iznos: t.iznos, cijena: null, period: t.period || null, napomena: '', slika: true };
  if (G) {   // mjesec računa je onaj poslije zadnjeg stubića
    const mj = (G.prvi + G.vr.length) % 12 + 1, sad = new Date();
    if (!res.period || res.period.mjesec !== mj) res.period = { mjesec: mj, godina: res.period ? res.period.godina : sad.getFullYear() - (mj > sad.getMonth() + 1 ? 1 : 0) };
  }
  if (res.iznos && res.trenutni) res.cijena = res.iznos / res.trenutni;
  zavrsi(res);
  const nesigurno = !t.sigurno || t.izvor === 'ERS' && !t.iznosSiguran || !G || G.nesigurni.length;
  if (res.ok && !res.napomena) res.napomena = nesigurno ? 'Sliku nismo mogli potpuno pročitati. Provjerite brojeve sa računom i ispravite ih ako treba.' : '';
  return res;
}
