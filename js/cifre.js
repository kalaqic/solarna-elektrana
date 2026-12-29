/* Tačno čitanje brojeva iznad stubića na ERS grafikonu.
   Račun se uvijek štampa istim fontom (DejaVu Sans, 4 pt), na istom mjestu iznad stubića, pa se svaki broj poredi
   sa pravim oblikom cifara. Visina stubića samo provjerava izbor. Sve mjere su u tačkama (pt) kao na papiru. */
const GLIF = {
  '0': 'M651 1360Q495 1360 416 1206Q338 1053 338 745Q338 438 416 284Q495 131 651 131Q808 131 886 284Q965 438 965 745Q965 1053 886 1206Q808 1360 651 1360ZM651 1520Q902 1520 1034 1322Q1167 1123 1167 745Q1167 368 1034 170Q902 -29 651 -29Q400 -29 268 170Q135 368 135 745Q135 1123 268 1322Q400 1520 651 1520Z',
  '1': 'M254 170H584V1309L225 1237V1421L582 1493H784V170H1114V0H254Z',
  '2': 'M393 170H1098V0H150V170Q265 289 464 490Q662 690 713 748Q810 857 848 932Q887 1008 887 1081Q887 1200 804 1275Q720 1350 586 1350Q491 1350 386 1317Q280 1284 160 1217V1421Q282 1470 388 1495Q494 1520 582 1520Q814 1520 952 1404Q1090 1288 1090 1094Q1090 1002 1056 920Q1021 837 930 725Q905 696 771 558Q637 419 393 170Z',
  '3': 'M831 805Q976 774 1058 676Q1139 578 1139 434Q1139 213 987 92Q835 -29 555 -29Q461 -29 362 -10Q262 8 156 45V240Q240 191 340 166Q440 141 549 141Q739 141 838 216Q938 291 938 434Q938 566 846 640Q753 715 588 715H414V881H596Q745 881 824 940Q903 1000 903 1112Q903 1227 822 1288Q740 1350 588 1350Q505 1350 410 1332Q315 1314 201 1276V1456Q316 1488 416 1504Q517 1520 606 1520Q836 1520 970 1416Q1104 1311 1104 1133Q1104 1009 1033 924Q962 838 831 805Z',
  '4': 'M774 1317 264 520H774ZM721 1493H975V520H1188V352H975V0H774V352H100V547Z',
  '5': 'M221 1493H1014V1323H406V957Q450 972 494 980Q538 987 582 987Q832 987 978 850Q1124 713 1124 479Q1124 238 974 104Q824 -29 551 -29Q457 -29 360 -13Q262 3 158 35V238Q248 189 344 165Q440 141 547 141Q720 141 821 232Q922 323 922 479Q922 635 821 726Q720 817 547 817Q466 817 386 799Q305 781 221 743Z',
  '6': 'M676 827Q540 827 460 734Q381 641 381 479Q381 318 460 224Q540 131 676 131Q812 131 892 224Q971 318 971 479Q971 641 892 734Q812 827 676 827ZM1077 1460V1276Q1001 1312 924 1331Q846 1350 770 1350Q570 1350 464 1215Q359 1080 344 807Q403 894 492 940Q581 987 688 987Q913 987 1044 850Q1174 714 1174 479Q1174 249 1038 110Q902 -29 676 -29Q417 -29 280 170Q143 368 143 745Q143 1099 311 1310Q479 1520 762 1520Q838 1520 916 1505Q993 1490 1077 1460Z',
  '7': 'M168 1493H1128V1407L586 0H375L885 1323H168Z',
  '8': 'M651 709Q507 709 424 632Q342 555 342 420Q342 285 424 208Q507 131 651 131Q795 131 878 208Q961 286 961 420Q961 555 878 632Q796 709 651 709ZM449 795Q319 827 246 916Q174 1005 174 1133Q174 1312 302 1416Q429 1520 651 1520Q874 1520 1001 1416Q1128 1312 1128 1133Q1128 1005 1056 916Q983 827 854 795Q1000 761 1082 662Q1163 563 1163 420Q1163 203 1030 87Q898 -29 651 -29Q404 -29 272 87Q139 203 139 420Q139 563 221 662Q303 761 449 795ZM375 1114Q375 998 448 933Q520 868 651 868Q781 868 854 933Q928 998 928 1114Q928 1230 854 1295Q781 1360 651 1360Q520 1360 448 1295Q375 1230 375 1114Z',
  '9': 'M225 31V215Q301 179 379 160Q457 141 532 141Q732 141 838 276Q943 410 958 684Q900 598 811 552Q722 506 614 506Q390 506 260 642Q129 777 129 1012Q129 1242 265 1381Q401 1520 627 1520Q886 1520 1022 1322Q1159 1123 1159 745Q1159 392 992 182Q824 -29 541 -29Q465 -29 387 -14Q309 1 225 31ZM627 664Q763 664 842 757Q922 850 922 1012Q922 1173 842 1266Q763 1360 627 1360Q491 1360 412 1266Q332 1173 332 1012Q332 850 412 757Q491 664 627 664Z',
  '.': 'M219 254H430V0H219Z'
};
const EM = 4, SIR = z => z === '.' ? .318 * EM : .6362 * EM, KORAK = 19.358, IZNAD = 2.94, REZ = 8;   // REZ: piksela po tački u radnoj mreži
const VIS0 = -.7, VIS1 = 3.7, VN = Math.round((VIS1 - VIS0) * REZ);                                      // visina polja oko cifre

function zamuti(A, w, h, s) {
  if (s < .3) return A; const r = Math.ceil(s * 3), K = []; let u = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); K.push(v); u += v; }
  for (const [dx, dy] of [[1, 0], [0, 1]]) { const B = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let i = -r; i <= r; i++) { const a = x + dx * i, b = y + dy * i; if (a >= 0 && b >= 0 && a < w && b < h) t += A[b * w + a] * K[i + r]; } B[y * w + x] = t / u; } A = B; }
  return A;
}
const POLJE = 13, W = Math.round(POLJE * REZ), NP = W * VN;   // polje u kojem se broj traži (stane i 9.999)
/* raspored znakova: 2, 3 ili 4 cifre (četverocifren ima tačku iza hiljade) */
const RASP = ['dd', 'ddd', 'd.ddd'].map(o => { let x = (POLJE - [...o].reduce((a, z) => a + SIR(z), 0)) / 2; return [...o].map(z => { const p = { z, x }; x += SIR(z); return p; }); });
const kes = new Map();
/* oblik jednog znaka na datom mjestu: mastilo 0..1, plus zbir i zbir kvadrata za brzo poređenje */
function znak(z, x, mut) {
  const kl = z + '|' + x.toFixed(3) + '|' + mut; if (kes.has(kl)) return kes.get(kl);
  const x0 = Math.max(0, Math.floor((x - 1.2) * REZ)), x1 = Math.min(W, Math.ceil((x + SIR(z) + 1.2) * REZ)), w = x1 - x0, u = 4, c = document.createElement('canvas'); c.width = w * u; c.height = VN * u;
  const g = c.getContext('2d', { willReadFrequently: true }), k = EM / 2048 * REZ * u; g.setTransform(k, 0, 0, -k, (x * REZ - x0) * u, VIS1 * REZ * u); g.fill(new Path2D(GLIF[z]));
  const d = g.getImageData(0, 0, c.width, c.height).data; let A = new Float32Array(w * VN);
  for (let y = 0; y < VN; y++) for (let q = 0; q < w; q++) { let s = 0; for (let j = 0; j < u; j++) for (let i = 0; i < u; i++) s += d[((y * u + j) * c.width + q * u + i) * 4 + 3]; A[y * w + q] = s / (255 * u * u); }
  A = zamuti(A, w, VN, mut * REZ); let t1 = 0, t2 = 0; for (const v of A) { t1 += v; t2 += v * v; }
  const o = { A, x0, w, t1, t2 }; kes.set(kl, o); return o;
}
/* preklapanje dva susjedna znaka (bitno kad je slika mutna) */
function preklop(a, b) { const m = a.m ||= new Map(); if (m.has(b)) return m.get(b); let s = 0; const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x0 + a.w, b.x0 + b.w); for (let y = 0; y < VN; y++) for (let x = x0; x < x1; x++) s += a.A[y * a.w + x - a.x0] * b.A[y * b.w + x - b.x0]; m.set(b, 2 * s); return 2 * s; }
const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
const rijesi = (M, R) => { const D = det(M) || 1e-9; return [0, 1, 2].map(q => det(M.map((r, a) => r.map((v, b) => b === q ? R[a] : v))) / D); };
const upis = v => v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : String(v);
const MUT = [.12, .25, .4, .55, .75];

/* siva(x, y): svjetlina slike; baza[i]: sredina osnovice stubića; ex[i], ey[i]: korak od 1 pt udesno i uvis na slici */
export function procitajCifre(siva, baza, ex, ey, prazan) {   // prazan[i]: na tom mjestu stvarno nema stubića
  const tac = (i, x, y) => { const b = baza[i], e = ex[i], f = ey[i]; return siva(b.x + e.x * x + f.x * y, b.y + e.y * x + f.y * y); };
  // stubić: vrh (prelaz sa sive na bijelo) i prava sredina i širina
  const S = baza.map((_, i) => {
    let sred = 0, r = 1; const red = y => { let s = 0; for (let x = -4; x <= 4; x += .5) s += tac(i, sred + x, y); return s / 17; };
    const mjeri = () => {
      const N = []; for (let y = -4; y < 50; y += .1) N.push(red(y));
      const papir = N.slice().sort((a, b) => a - b)[Math.floor(N.length * .93)]; let o = 25; for (let j = 20; j < 60; j++) if (N[j] < N[o]) o = j;   // osa je najtamnija
      let t = o, siv = 0, k = 0; for (let j = o + 7; j < N.length && N[j] < papir * .8; j++) { t = j; siv += N[j]; k++; }
      if (k < 2) return { h: 0, y: -4 + o * .1, os: -4 + o * .1 }; siv /= k; const pr = (papir + siv) / 2; let j = o + 7; while (j < N.length - 1 && N[j] < pr) j++;
      const y = -4 + (j - 1 + (pr - N[j - 1]) / ((N[j] - N[j - 1]) || 1)) * .1; return { h: y + 4 - o * .1, y, os: -4 + o * .1, papir, siv };
    };
    let m = mjeri(); if (m.h > 3) {
      const yy = m.y - Math.min(3, m.h * .4), P = []; for (let x = -11; x <= 11; x += .1) { let s = 0; for (let q = -1; q <= 1; q += .25) s += tac(i, x, yy + q); P.push(s / 9); }
      const pr = (m.papir + m.siv) / 2, sr = 110; let a = sr, b = sr; while (a > 0 && P[a] < pr) a--; while (b < P.length - 1 && P[b] < pr) b++; const sir = (b - a) * .1;
      if (sir > 12.5 && sir < 17.5) { sred = -11 + (a + b) / 2 * .1; r = sir / 14.76; m = mjeri(); }
    }
    // nagib papira na tom mjestu (talas, presavijanje): lijeva i desna strana vrha stubića
    let nag = 0; if (m.h > 3) { const kr = (a, b) => { const pr = (m.papir + m.siv) / 2; let z = null; for (let y = m.y - 1.6; y < m.y + 1.6; y += .1) { let s = 0, n = 0; for (let x = a; x <= b; x += .5) { s += tac(i, sred + x, y); n++; } s /= n; if (s >= pr) return z == null ? null : y - .1 + (pr - z) / ((s - z) || 1) * .1; z = s; } return null; }, L = kr(-6, -2.5), D = kr(2.5, 6); if (L != null && D != null && Math.abs(D - L) < 1.3) nag = (D - L) / 8.5; }
    return { ...m, sred, r, nag, mj: r !== 1 || sred !== 0 };
  });
  // papir slikan ukoso: razmjera se blago mijenja s lijeva nadesno, pa se izravna preko svih stubića
  let KOS = 0;   // koliko se grafikon naginje u stranu
  const MJ = S.map((s, i) => ({ i, ...s })).filter(s => s.mj), med = A => A.sort((a, b) => a - b)[A.length >> 1];
  if (MJ.length > 3) {
    const nag = []; for (const a of MJ) for (const b of MJ) if (b.i - a.i > 2) nag.push((b.r - a.r) / (b.i - a.i)); const n = nag.length ? med(nag) : 0, p = med(MJ.map(s => s.r - n * s.i));
const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [0, 0, 0]; for (const q of MJ) { const r = [1, q.y, q.i]; for (let a = 0; a < 3; a++) { R[a] += r[a] * q.sred; for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b]; } } M[2][2] += .1; const X = rijesi(M, R); KOS = Math.max(-.2, Math.min(.2, X[1]));
    S.forEach((s, i) => { s.r = p + n * i; const o = X[0] + X[1] * s.y + X[2] * i; if (!s.mj || Math.abs(s.sred - o) > .8) s.sred = o; });
  }
  // boja papira oko svakog broja (ravan kroz svijetle tačke), da sjenka preko broja ne smeta
  const papir = () => S.forEach((s, i) => {
    const T = []; for (let v = -2; v <= 5; v += .35) for (let u = -8; u <= 8; u += .5) T.push([u, v, tac(i, s.sred + u, s.y + IZNAD + v)]); let P = T, R = [0, 0, 0];
    for (let krug = 0; krug < 4; krug++) { const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], q = [0, 0, 0]; for (const [u, v, z] of P) { const r = [1, u, v]; for (let a = 0; a < 3; a++) { q[a] += r[a] * z; for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b]; } } R = rijesi(M, q); const od = P.map(([u, v, z]) => z - R[0] - R[1] * u - R[2] * v), sd = Math.sqrt(od.reduce((t, x) => t + x * x, 0) / od.length); P = P.filter((_, j) => od[j] > -sd); if (P.length < 60) break; }
    s.pap = R;
  });
  papir();
  // isječak iznad stubića; p: pomak, razmjera po širini i visini, nagib
  const isjecak = (i, p, st = 1) => { const A = new Float32Array(NP); let m = 0, q = 0, N = 0; for (let y = st >> 1; y < VN; y += st) { const v = VIS1 - (y + .5) / REZ, py = S[i].y + (IZNAD + v) * p.ry + p.ty; for (let x = st >> 1; x < W; x += st) { const u = (x + .5) / REZ - POLJE / 2, x1 = S[i].sred + u * p.rx + v * p.k + p.tx, y1 = py + u * p.n, z = 100 * (1 - tac(i, x1, y1) / Math.max(20, S[i].pap[0] + S[i].pap[1] * (x1 - S[i].sred) + S[i].pap[2] * (y1 - S[i].y - IZNAD))); A[y * W + x] = z; m += z; N++; } } m /= N; let n = 0; for (let y = st >> 1; y < VN; y += st) for (let x = st >> 1; x < W; x += st) { q = y * W + x; A[q] -= m; n += A[q] * A[q]; } A.st = st; n *= st * st; A.n = Math.sqrt(n) || 1; return A; };
  const dot = (A, z) => { const st = A.st, o = st >> 1, q0 = (o - z.x0 % st + st) % st; let s = 0; for (let y = o; y < VN; y += st) { const a = y * W + z.x0, b = y * z.w; for (let q = q0; q < z.w; q += st) s += A[a + q] * z.A[b + q]; } return s * st * st; };
  const ocj = (A, t, mut) => { const R = RASP[t.length === 2 ? 0 : t.length === 3 ? 1 : 2]; let s = 0, t1 = 0, t2 = 0, pq = null; [...t].forEach((z, j) => { const q = znak(z, R[j].x, mut); s += dot(A, q); t1 += q.t1; t2 += q.t2 + (pq ? preklop(pq, q) : 0); pq = q; }); return s / Math.sqrt(t2 - t1 * t1 / NP) / A.n; };
  // najbolji zapisi za jedan položaj: cifre se biraju po mjestima, pa se dobiju svi brojevi odjednom
  const z4 = R => R.length > 3 ? 4 : 6;
  const svi = (A, mut, M, sme) => RASP.forEach(R => {
    const D = R.map(({ z, x }) => z === '.' ? [['.', znak('.', x, mut)]].map(([c, q]) => ({ c, s: dot(A, q), q })) : [...'0123456789'].map(c => { const q = znak(c, x, mut); return { c, s: dot(A, q), q }; }).sort((a, b) => b.s * Math.abs(b.s) / b.q.t2 - a.s * Math.abs(a.s) / a.q.t2).slice(0, z4(R)));
    const ide = (j, t, s, t1, t2, pq) => { if (j === D.length) { const v = +t.replace('.', ''); if (sme && !sme(v)) return; const o = s / Math.sqrt(t2 - t1 * t1 / NP) / A.n; if (!(M.get(v)?.o >= o)) M.set(v, { o, p: A.p }); return; } for (const e of D[j]) if (j || e.c !== '0') ide(j + 1, t + e.c, s + e.s, t1 + e.q.t1, t2 + e.q.t2 + (pq ? preklop(pq, e.q) : 0), e.q); };
    ide(0, '', 0, 0, 0, null);
  });
  const grubo = (i, mut, sme) => { const M = new Map(), raz = S[i].h > 3 ? .8 : 2.4; for (const ry of [.93, 1, 1.07]) for (const rx of [.97, 1.03]) for (let ty = -raz; ty <= raz + .01; ty += .2) for (let tx = -.6; tx <= .61; tx += .2) { const p = { tx, ty, rx: rx * S[i].r, ry: ry * S[i].r, k: KOS, n: S[i].nag }, A = isjecak(i, p, 2); A.p = p; svi(A, mut, M, sme); } return [...M].map(([v, x]) => ({ v, ...x })).sort((a, b) => b.o - a.o); };
  /* završno poređenje na originalnim pikselima slike (bez uvećavanja): oblik broja se spušta na sliku, a ne obrnuto */
  const uz = new Map(), cijel = (t, m) => { const kl = t + m; if (uz.has(kl)) return uz.get(kl); const A = new Float32Array(NP); const R = RASP[t.length === 2 ? 0 : t.length === 3 ? 1 : 2]; [...t].forEach((z, j) => { const q = znak(z, R[j].x, m); for (let y = 0; y < VN; y++) for (let x = 0; x < q.w; x++) A[y * W + q.x0 + x] += q.A[y * q.w + x]; }); uz.set(kl, A); return A; };
  const pik = S.map(() => null), pikseli = i => pik[i] ||= (() => {   // pikseli oko broja, u tačkama papira
    const b = baza[i], e = ex[i], f = ey[i], D = e.x * f.y - e.y * f.x, s = S[i], cx = s.sred, cy = s.y + IZNAD + 1.5, X = b.x + e.x * cx + f.x * cy, Y = b.y + e.y * cx + f.y * cy, r = Math.ceil(10.5 * Math.hypot(e.x, e.y)), O = [];
    for (let y = Math.floor(Y - r) + .5; y < Y + r; y++) for (let x = Math.floor(X - r) + .5; x < X + r; x++) { const dx = x - b.x, dy = y - b.y, u = (dx * f.y - dy * f.x) / D, v = (e.x * dy - e.y * dx) / D; if (Math.abs(u - cx) < 9.5 && Math.abs(v - cy) < 5.5) O.push(u - s.sred, v - s.y - IZNAD, 100 * (1 - siva(x, y) / Math.max(20, s.pap[0] + s.pap[1] * (u - s.sred) + s.pap[2] * (v - s.y - IZNAD)))); }
    return Float32Array.from(O); })();
  const ocjP = (i, t, p, m) => {
    const T = cijel(t, m), P = pikseli(i); let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; const D = p.rx * p.ry - p.k * p.n;
    for (let q = 0; q < P.length; q += 3) {   // obrnuto od isjecak(): x = u·rx + v·k + tx, y = IZNAD·(ry−1) + v·ry + u·n + ty
      const x = P[q] - p.tx, y = P[q + 1] - p.ty - IZNAD * (p.ry - 1), u = (x * p.ry - y * p.k) / D, v = (y * p.rx - x * p.n) / D, gx = (u + POLJE / 2) * REZ - .5, gy = (VIS1 - v) * REZ - .5; if (gx < 0 || gy < 0 || gx >= W - 1 || gy >= VN - 1) continue;
      const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, c = y0 * W + x0, z = (T[c] * (1 - fx) + T[c + 1] * fx) * (1 - fy) + (T[c + W] * (1 - fx) + T[c + W + 1] * fx) * fy, w = P[q + 2]; n++; a += z; b += w; aa += z * z; bb += w * w; ab += z * w;
    }
    return n < 20 ? 0 : (ab - a * b / n) / Math.sqrt((aa - a * a / n) * (bb - b * b / n) || 1);
  };
  const fino = (i, c, mut) => [mut, mut * .5, mut * 1.4].map(m => fino1(i, c, +m.toFixed(2))).sort((a, b) => b.o - a.o)[0];
  const fino1 = (i, c, m) => {
    let p = { ...c.p }; const t = upis(c.v); let o = ocjP(i, t, p, m);
    for (const k of [1, .5, .25, .12]) for (let krug = 0; krug < 3; krug++) { const pr = o; for (const [n, d] of [['tx', .2], ['ty', .2], ['rx', .03], ['ry', .03], ['k', .06], ['n', .03]]) for (const z of [-1, 1]) for (let q = 0; q < 4; q++) { const r = { ...p, [n]: p[n] + z * d * k }; if (Math.abs(r.k) > .3 || Math.abs(r.n) > .2 || Math.abs(r.rx / S[i].r - 1) > .08 || Math.abs(r.ry / S[i].r - 1) > .13) break; const x = ocjP(i, t, r, m); if (x > o) { o = x; p = r; } else break; }
      for (const z of [-.05, .05]) { const q = +(m + z).toFixed(2); if (q < .1 || q > .9) continue; const x = ocjP(i, t, p, q); if (x > o) { o = x; m = q; } } if (o - pr < 1e-4) break; }
    return { v: c.v, o, p, m };
  };
  const ima = S.map((s, i) => i).filter(i => S[i].h > .8); if (ima.length < 3) return null;
  // zamućenost slike: ona sa kojom se cifre najbolje poklapaju
  const uzorci = ima.slice().sort((a, b) => S[b].h - S[a].h).slice(1, 4); let mut = MUT[1], naj = -1; for (const m of MUT) { let s = 0; for (const i of uzorci) s += grubo(i, m)[0].o; if (s > naj) { naj = s; mut = m; } }
  const G = S.map((s, i) => s.h > .8 ? grubo(i, mut).slice(0, 12) : []);
  // odnos visine i broja: v = k · (visina + c0 + c1 · redni broj); traži se pravac oko kojeg se složi najviše stubića
  // Broj stoji uvijek jednako iznad stubića, pa i on kaže gdje je vrh (kod niskih stubića samo on)
  const sred = (S.length - 1) / 2, vis = (i, c) => (S[i].h > 3 ? S[i].y + c.p.ty * .3 : S[i].y + c.p.ty) / S[i].r; let pr = null;
  const slaganje = (k, c0, c1, tol, n0) => { const L = []; for (const j of ima) { const u = G[j].slice(0, n0).find(x => Math.abs(x.v / k - vis(j, x) - c0 - c1 * (j - sred)) < tol); if (u) L.push({ j, v: u.v, o: u.o, y: vis(j, u) }); } return L; };
  for (const a of ima) for (const b of ima) for (const x of G[a].slice(0, 2)) for (const y of G[b].slice(0, 2)) {
    const dv = vis(b, y) - vis(a, x); if (dv < 4 || y.v <= x.v) continue;
    for (let c1 = -.36; c1 <= .361; c1 += .06) {
      const k = (y.v - x.v) / (dv + c1 * (b - a)); if (!(k > .5)) continue; const c0 = x.v / k - vis(a, x) - c1 * (a - sred); if (Math.abs(c0) > 2.5) continue;
      const L = slaganje(k, c0, c1, .4, 6), w = L.reduce((t, l) => t + Math.exp((l.o - G[l.j][0].o) * 60), 0) - Math.abs(c1) * .5; if (!pr || w > pr.w) pr = { k, c0, c1, w, L };
    }
  }
  if (!pr || pr.L.length < 4) return null;
  for (let krug = 0; krug < 3; krug++) {   // najmanji kvadrati: visina = v / k − c0 − c1 · i
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [0, 0, 0]; for (const l of pr.L) { const r = [l.v / 1000, 1, l.j - sred]; for (let a = 0; a < 3; a++) { R[a] += r[a] * l.y; for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b]; } } M[2][2] += .05;
    const X = rijesi(M, R), L = slaganje(1000 / X[0], -X[1], -X[2], .35, 6); if (L.length < pr.L.length) break; pr = { k: 1000 / X[0], c0: -X[1], c1: -X[2], L };
  }
  // konačan izbor: oblik cifara odlučuje, a visina stubića vuče ka broju koji joj odgovara
  const rez = S.map((s, i) => {
    if (!(s.h > .8) && !(s.y > .8)) return { v: 0, siguran: !!prazan[i] };
    const od = c => c.v / pr.k - vis(i, c) - pr.c0 - pr.c1 * (i - sred), kaz = c => .003 * Math.min(12, (od(c) / .3) ** 2), svih = grubo(i, mut).filter(c => Math.abs(od(c)) < 2.5);
    const L = [...svih.slice(0, 6), ...svih.filter(c => Math.abs(od(c)) < .6).slice(0, 6)].filter((c, j, a) => a.findIndex(q => q.v === c.v) === j).map(c => { const f = fino(i, c, mut); return { ...f, b: f.o - kaz(f) }; }).sort((a, b) => b.b - a.b);
    // svi brojevi koji odgovaraju visini stubića, u svim položajima, na originalnim pikselima
    const v0 = (vis(i, { p: { ty: 0 } }) + pr.c0 + pr.c1 * (i - sred)) * pr.k, dv = Math.max(4, pr.k * 1.5), R = [];
    for (let v = Math.max(10, Math.floor(v0 - dv)); v <= v0 + dv; v++) { let n = { o: -1 }; const t = upis(v); for (let ty = -1; ty <= 1.01; ty += .25) for (let tx = -1; tx <= 1.01; tx += .25) { const p = { tx, ty, rx: s.r, ry: s.r, k: KOS, n: s.nag }, o = ocjP(i, t, p, mut); if (o > n.o) n = { v, o, p }; } R.push(n); }
    for (const c of R.sort((a, b) => b.o - a.o).slice(0, 8)) { const f = fino(i, c, mut); f.b = f.o - kaz(f); const z = L.find(c => c.v === f.v); if (!z) L.push(f); else if (f.b > z.b) Object.assign(z, f); } L.sort((a, b) => b.b - a.b);
    if (L.length < 2) return { v: Math.max(0, Math.round(v0)), siguran: false };
    // u nađenom položaju probaj i sve ostale cifre, da ne ostane pogrešna zbog lošeg početka
    for (let krug = 0; krug < 2; krug++) { const M = new Map(), A = isjecak(i, L[0].p); A.p = L[0].p; svi(A, mut, M); const n = [...M].map(([v, x]) => ({ v, ...x })).filter(c => Math.abs(od(c)) < 2.5).sort((a, b) => b.o - a.o).slice(0, 4).map(c => { const f = fino(i, c, mut); return { ...f, b: f.o - kaz(f) }; }); for (const f of n) { const z = L.find(c => c.v === f.v); if (!z) L.push(f); else if (f.b > z.b) Object.assign(z, f); } L.sort((a, b) => b.b - a.b); }
    const naj = Math.max(...L.map(c => c.o)), d = L[0].b - L[1].b, o1 = od(L[0]);
    // siguran je samo broj koji ima i najbolji oblik cifara i odgovara visini stubića
    return { i, p: L[0].p, m: L[0].m, L: [...new Set([...L.slice(0, 4), ...L.slice().sort((a, b) => b.o - a.o).slice(0, 7)])], v: L[0].v, o: L[0].o, drugi: L[1].v, d, od: o1, siguran: L[0].o > .85 && d > .004 && naj - L[0].o < .004 && (Math.abs(o1) < .6 || L[0].o > .97 && L[0].o - Math.max(...L.slice(1).map(c => c.o)) > .015) };
  });
  // Gdje su dva broja skoro izjednačena: papir i font su isti za cijeli grafikon, pa nesiguran broj mora
  // odgovarati razmjeri, nagibu i oštrini koje su izmjerene na sigurnim brojevima.
  const sig = rez.filter(r => r.siguran && r.p); if (sig.length > 3) {
    const sr = f => med(sig.map(f)), Z = { rx: sr(r => r.p.rx / S[r.i].r), ry: sr(r => r.p.ry / S[r.i].r), k: sr(r => r.p.k), n: sr(r => r.p.n - S[r.i].nag), m: sr(r => r.m) };
    for (const r of rez) if (r.p && !r.siguran) {
      const s = S[r.i], L = r.L.map(c => { let b = { o: -1 }; for (const m of [Z.m, Z.m * .7, Z.m * 1.3]) for (let ty = -.4; ty <= .41; ty += .1) for (let tx = -.4; tx <= .41; tx += .1) { const p = { tx: c.p.tx + tx, ty: c.p.ty + ty, rx: Z.rx * s.r, ry: Z.ry * s.r, k: Z.k, n: Z.n + s.nag }, o = ocjP(r.i, upis(c.v), p, +m.toFixed(2)); if (o > b.o) b = { v: c.v, o, p }; } return b; }).sort((a, b) => b.o - a.o);
      r.pon = L.map(c => [c.v, +c.o.toFixed(4)]); const raz = L[0].o - L[1].o, o = L[0].v / pr.k - vis(r.i, L[0]) - pr.c0 - pr.c1 * (r.i - sred); if (raz > .003) { r.v = L[0].v; r.siguran = L[0].o > .9 && (Math.abs(o) < .5 && raz > .006 || Math.abs(o) < 1.3 && L[0].o > .97 && raz > .015); }
    }
  }
  return { rez, S, pr, mut };
}
