/* Čitanje uslikanog (ili skeniranog) računa: tekst čita Tesseract u pregledniku, slika se pri čitanju nikuda ne šalje.
   Vraća isti oblik kao procitajRacun u bill.js. */
import { broj, zavrsi } from './bill.js';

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

async function grafikon(P, W) {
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
  // brojevi iznad stubića: uvećan isječak, samo cifre
  const vrh = Math.min(...niz.filter(s => s.h).map(s => s.g)) - vh * 3, dno = Math.max(...niz.map(s => s.d || 0)) || Y(a), lx = X(a) - dx * .75, sx = X(b) + dx * .75, uv = Math.min(4, Math.max(.8, 34 / vh));
  const isj = platno(Math.round((sx - lx) * uv), Math.round((dno - vrh) * uv)), g = isj.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, isj.width, isj.height); g.drawImage(P.c, lx, vrh, sx - lx, dno - vrh, 0, 0, isj.width, isj.height);
  g.fillStyle = '#fff'; for (const s of niz) if (s.h) g.fillRect((X(s.i) - dx * .45 - lx) * uv, (s.g - vh * .12 - vrh) * uv, dx * .9 * uv, isj.height);   // stubići se obrišu da ne smetaju
  const B = (await citaj(isj, 11, { tessedit_char_whitelist: '0123456789.' })).map(w => ({ v: broj(w.s.replace(/\.$/, '')), x: w.x / uv + lx, y1: w.y1 / uv + vrh, c: w.c })).filter(w => w.v > 0);
  for (const s of niz) if (s.h) { const k = B.filter(w => Math.abs(w.x - X(s.i)) < dx * .35 && s.g - w.y1 < vh * 1.6 && s.g - w.y1 > -vh * .8).sort((p, q) => q.c - p.c)[0]; s.v = k ? k.v : NaN; } else s.v = NaN;
  // brojevi koji nisu pročitani u nizu čitaju se jedan po jedan
  for (const s of niz) if (s.h && !(s.v > 0)) {
    const w = dx * .92, h = vh * 2.1, z = Math.min(4, Math.max(1, 40 / vh)), m = platno(Math.round(w * z) + 40, Math.round(h * z) + 30), t = m.getContext('2d'); t.fillStyle = '#fff'; t.fillRect(0, 0, m.width, m.height); t.imageSmoothingQuality = 'high';
    t.drawImage(P.c, X(s.i) - w / 2, s.g - vh * .15 - h, w, h, 20, 15, m.width - 40, m.height - 30);
    const c = (await citaj(m, 7, { tessedit_char_whitelist: '0123456789.' })).filter(q => q.c > 30); if (c.length === 1) s.v = broj(c[0].s.replace(/^\.|\.$/g, ''));
  }
  // visina i broj moraju da se slažu; razmjera je ona oko koje se složi najviše stubića
  const odn = niz.filter(s => s.h > 2 && s.v > 0).map(s => s.v / s.h); if (odn.length < 2) return null;
  const k = odn.map(o => ({ o, n: odn.filter(q => Math.abs(q / o - 1) < .07).length })).sort((p, q) => q.n - p.n)[0]; 
  // dovoljna su i dva broja ako se skoro savršeno slažu (mala slika), ostali se tada izmjere po visini
  if (k.n < 3 && !(k.n === 2 && niz.filter(s => s.h > vh * 2 && s.v >= 100 && Math.abs(s.v / s.h / k.o - 1) < .02).length === 2)) return null;
  const isti = odn.filter(q => Math.abs(q / k.o - 1) < .07), raz = isti.reduce((s, q) => s + q, 0) / isti.length;
  const mjesec = i => ((best.a.m + i) % 12 + 12) % 12;
  return { vr: niz.map(s => { const v = Math.round(s.h * raz); return s.v > 0 && Math.abs(s.v - v) <= Math.max(3 * raz, v * .07) ? s.v : v; }), prvi: mjesec(a), sig: isti.length / niz.length };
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
  r.iznos = sa ? sa.v : red ? broj(red[1]) : ukupno;
  const m = T.match(/(?:ериод|eriod)[^\d]{0,20}(\d{1,2})[.,]\s?(\d{1,2})[.,]?\s*[-–—]\s*(\d{1,2})[.,]\s?(\d{1,2})[.,]\s?(20\d{2})/i) || T.match(/(?:ериоду|eriodu)()()()[^\d]{0,4}(\d{1,2})\/(20\d{2})/i);
  if (m && +m[4] >= 1 && +m[4] <= 12) r.period = { mjesec: +m[4], godina: +m[5] };
  r.izvor = /Републике\s+Српске|ers[.,]ba/i.test(T) ? 'ERS' : /Elektroprivreda BiH|elektroprivreda[.,]ba/i.test(T) ? 'EP BiH' : /HZ HB|ephzhb/i.test(T) ? 'EP HZHB' : '';
  return r;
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
  const uvecan = async () => {
    const n = [...W, ...W2].find(w => /ијаграм|ijagram/i.test(w.s)); if (!n) return null;
    const s = n.x1 - n.x0, x = Math.max(0, n.x0 - s * 3.2), y = n.y1, w = Math.min(P.w - x, s * 11.5), h = Math.min(P.h - y, s * 2.9), k = Math.min(4, 2600 / w), ok = okreni(bmp, w0, h0, smjer), q = ok.w / P.w;
    const c = platno(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(ok.c, x * q, y * q, w * q, h * q, 0, 0, c.width, c.height);
    const I = ocisti(c, c.width, c.height, 9); return grafikon(I, await citaj(I.c, 11));
  };
  let G = null; try { G = await grafikon(P, W2) || await grafikon(P, W) || await uvecan(); } catch (e) { console.warn(e); }
  const t = izTeksta([W, W2].map(X => redovi(X.filter(w => w.c > 15))));
  const res = { ok: false, izvor: t.izvor, mjeseci: G ? G.vr : [], trenutni: t.trenutni, iznos: t.iznos, cijena: null, period: t.period || null, napomena: '', slika: true };
  if (G) {   // mjesec računa je onaj poslije zadnjeg stubića
    const mj = (G.prvi + G.vr.length) % 12 + 1, sad = new Date();
    if (!res.period || res.period.mjesec !== mj) res.period = { mjesec: mj, godina: res.period ? res.period.godina : sad.getFullYear() - (mj > sad.getMonth() + 1 ? 1 : 0) };
  }
  if (res.iznos && res.trenutni) res.cijena = res.iznos / res.trenutni;
  zavrsi(res);
  const nesigurno = !t.sigurno || !G || G.sig < .5;
  if (res.ok && !res.napomena) res.napomena = nesigurno ? 'Sliku nismo mogli potpuno pročitati. Provjerite brojeve sa računom i ispravite ih ako treba.' : '';
  return res;
}
