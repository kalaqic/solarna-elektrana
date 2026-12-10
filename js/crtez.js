/* Tehnički crtež kao kod arhitekte: tlocrt krova s panelima, presjek A–A,
   kote u metrima, sjever, razmjernik i sastavnica. Jedinice crteža su milimetri
   na papiru A4 (210 mm širine), pa je mjerilo tačno kad se odštampa na A4. */
import { PANEL, strana } from './geo.js';

const SK = [50, 100, 200, 250, 500, 1000, 2000];
const FS = 2.5;                                   // visina slova kota (mm)
const m2 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const f = v => (Math.round(v * 100) / 100).toString();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hyp = (x, y) => Math.hypot(x, y);

export function crtez(d) {
  const o = [];
  const ln = (a, b, c = 't') => o.push(`<line class="${c}" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}"/>`);
  const pl = (P, c = 'o', zatvori = true) => o.push(`<${zatvori ? 'polygon' : 'polyline'} class="${c}" points="${P.map(p => f(p.x) + ',' + f(p.y)).join(' ')}"/>`);
  const tx = (x, y, s, { fs = 2.8, a = 'middle', rot = 0, w = 400, c = '' } = {}) =>
    o.push(`<text x="${f(x)}" y="${f(y)}" font-size="${fs}" text-anchor="${a}"${w !== 400 ? ` font-weight="${w}"` : ''}${c ? ` class="${c}"` : ''}${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''}>${esc(s)}</text>`);
  const sirina = (s, fs) => String(s).length * fs * .56;

  /* ---------- kota (lanac kota) ----------
     pts: tačke na jednoj pravoj (mm), off: pomak linije kote od tačaka (mm), k: mm po metru */
  function kota(pts, off, k, van = { p: true, k: true }) {
    if (pts.length < 2) return;
    const A = pts[0], B = pts[pts.length - 1], L = hyp(B.x - A.x, B.y - A.y);
    if (L < .3) return;
    const dx = (B.x - A.x) / L, dy = (B.y - A.y) / L, ol = hyp(off.x, off.y), on = { x: off.x / ol, y: off.y / ol };
    const Q = pts.map(p => ({ x: p.x + off.x, y: p.y + off.y }));
    ln({ x: Q[0].x - dx * 1.6, y: Q[0].y - dy * 1.6 }, { x: Q[Q.length - 1].x + dx * 1.6, y: Q[Q.length - 1].y + dy * 1.6 }, 'k');
    const t = { x: (dx - dy) / Math.SQRT2, y: (dy + dx) / Math.SQRT2 };
    pts.forEach((p, i) => {
      ln({ x: p.x + on.x * 1, y: p.y + on.y * 1 }, { x: Q[i].x + on.x * 1.5, y: Q[i].y + on.y * 1.5 }, 'k');
      ln({ x: Q[i].x - t.x * 1.1, y: Q[i].y - t.y * 1.1 }, { x: Q[i].x + t.x * 1.1, y: Q[i].y + t.y * 1.1 }, 'tk');
    });
    let ang = Math.atan2(dy, dx) * 180 / Math.PI;
    if (ang >= 90) ang -= 180; if (ang < -90) ang += 180;
    const ar = ang * Math.PI / 180, up = { x: Math.sin(ar), y: -Math.cos(ar) };
    const zadnji = Q.length - 2;
    let prosliUzak = false;
    for (let i = 0; i <= zadnji; i++) {
      const a = Q[i], b = Q[i + 1], l = hyp(b.x - a.x, b.y - a.y);
      if (l < .25) continue;
      const s = m2(l / k), tw = sirina(s, FS);
      let p = { x: (a.x + b.x) / 2 + up.x * .9, y: (a.y + b.y) / 2 + up.y * .9 };
      const uzak = l < tw + 1.2;
      if (uzak) {
        if ((zadnji === 0 || i === zadnji) && van.k) p = { x: b.x + dx * (tw / 2 + 2.4) + up.x * .9, y: b.y + dy * (tw / 2 + 2.4) + up.y * .9 };
        else if (i === 0 && van.p) p = { x: a.x - dx * (tw / 2 + 2.4) + up.x * .9, y: a.y - dy * (tw / 2 + 2.4) + up.y * .9 };
        else if (prosliUzak) p = { x: p.x + up.x * (2 * FS + .8), y: p.y + up.y * (2 * FS + .8) };
        else p = { x: p.x + up.x * (FS + .5), y: p.y + up.y * (FS + .5) };
      }
      prosliUzak = uzak;
      tx(p.x, p.y, s, { fs: FS, rot: ang });
    }
  }
  const uzLiniju = (vals, eps = .03) => vals.sort((a, b) => a - b).filter((v, i, s) => i === 0 || v - s[i - 1] > eps);

  /* ---------- osa crteža: sljeme vodoravno, južna strana dole ---------- */
  let u = d.rk.u, v = { x: -u.y, y: u.x };
  if (v.y < 0) { u = { x: -u.x, y: -u.y }; v = { x: -v.x, y: -v.y }; }
  const T = p => ({ X: p.x * u.x + p.y * u.y, Y: p.x * v.x + p.y * v.y });
  const roof = d.roof.map(T), yard = d.yard ? d.yard.map(T) : null;
  const kosi = d.tip === 'kosi', nagib = d.rk.nagib, tg = Math.tan(nagib * Math.PI / 180);
  const pan = d.paneli.map(p => ({ ...p, P: p.C.map(T) }));
  pan.forEach(p => { p.cx = p.P.reduce((s, q) => s + q.X, 0) / 4; p.cy = p.P.reduce((s, q) => s + q.Y, 0) / 4; });
  pan.sort((a, b) => ((a.li < 0 ? 99 : a.li) - (b.li < 0 ? 99 : b.li)) || (a.r - b.r) || (Math.abs(a.cx - b.cx) > .1 ? a.cx - b.cx : b.cy - a.cy));
  const bb = P => ({ x0: Math.min(...P.map(p => p.X)), x1: Math.max(...P.map(p => p.X)), y0: Math.min(...P.map(p => p.Y)), y1: Math.max(...P.map(p => p.Y)) });
  const rb = bb(roof), sve = bb(yard ? roof.concat(yard) : roof), ym = (rb.y0 + rb.y1) / 2;
  const lice = li => { const P = pan.filter(p => p.li === li).flatMap(p => p.P); return P.length ? bb(P) : null; };
  // koje je lice krova dole (jug) a koje gore
  const dole = [], gore = [];
  d.rk.lica.forEach((l, li) => { const nY = l.n.x * v.x + l.n.y * v.y; (nY <= 0 ? dole : gore).push(li); });
  const fD = kosi ? lice(dole[0]) : lice(0), fG = kosi && gore.length ? lice(gore[0]) : null;

  /* ---------- mjerilo ---------- */
  const SIR = 210, L0 = 10, R0 = 200;                       // okvir
  const W = sve.x1 - sve.x0, H = sve.y1 - sve.y0;
  const yardDole = yard && bb(yard).y1 < rb.y0 + .5;
  const prostorX = 150, prostorY = 112;
  const mj = SK.find(s => W * 1000 / s <= prostorX && H * 1000 / s <= prostorY) || SK[SK.length - 1];
  const k = 1000 / mj;

  /* ---------- zaglavlje ---------- */
  let y = L0 + 9;
  tx(L0 + 4, y, 'TLOCRT KROVA – RASPORED PANELA', { fs: 4, a: 'start', w: 700 });
  tx(R0 - 4, y, `M 1:${mj}`, { fs: 3.2, a: 'end' });
  y += 4;
  ln({ x: L0, y }, { x: R0, y }, 't');

  /* ---------- tlocrt ---------- */
  const gornjeKote = fG ? 13 : 4;
  const ox = L0 + 24 + (prostorX - W * k) / 2, oy = y + 8 + gornjeKote;
  const px = X => ox + (X - sve.x0) * k, py = Y => oy + (sve.y1 - Y) * k;
  const S = p => ({ x: px(p.X), y: py(p.Y) });

  // presjek poligona vodoravnom linijom Y
  const naY = (P, Y) => { const xs = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a.Y - Y) * (b.Y - Y) <= 0 && a.Y !== b.Y) xs.push(a.X + (b.X - a.X) * (Y - a.Y) / (b.Y - a.Y)); }); return xs.length ? [Math.min(...xs), Math.max(...xs)] : null; };

  // dvorište
  if (yard) {
    pl(yard.map(S), 'd');
    const c = bb(yard);
    tx(px((c.x0 + c.x1) / 2), py(c.y1) + 4.2, 'DVORIŠTE', { fs: 2.6, c: 'hl', w: 600 });
  }
  // krov
  pl(roof.map(S), 'o');
  if (kosi) {
    const r = naY(roof, ym);
    if (r) { ln(S({ X: r[0], Y: ym }), S({ X: r[1], Y: ym }), 'o2'); tx(px(r[1]) - 1.5, py(ym) - 1.2, 'sljeme', { fs: 2.2, a: 'end', c: 'hl' }); }
  }
  // paneli
  pan.forEach((p, i) => {
    const Q = p.P.map(S);
    pl(Q, 'p');
    const wmm = Math.min(hyp(Q[1].x - Q[0].x, Q[1].y - Q[0].y), hyp(Q[2].x - Q[1].x, Q[2].y - Q[1].y));
    if (wmm >= 5.5) tx(px(p.cx), py(p.cy) + .8, i + 1, { fs: Math.min(2.4, wmm * .32), c: 'pn' });
  });
  // strelice pada krova
  const strelica = (a, b, lab) => {
    ln(a, b, 'ar');
    const L = hyp(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    pl([b, { x: b.x - ux * 2.2 - uy * .9, y: b.y - uy * 2.2 + ux * .9 }, { x: b.x - ux * 2.2 + uy * .9, y: b.y - uy * 2.2 - ux * .9 }], 'af');
    tx(a.x + 2.6, (a.y + b.y) / 2 + 1, lab, { fs: 2.4, a: 'start', c: 'hl' });
  };
  if (kosi) {
    // strelicu stavi u slobodan dio krova (lijevo ili desno od panela), ako ga ima
    const gdje = fp => {
      if (!fp) return rb.x0 + Math.min(1.2, (rb.x1 - rb.x0) * .15);
      const lg = fp.x0 - rb.x0, dg = rb.x1 - fp.x1;
      if (Math.max(lg, dg) * k >= 7) return lg >= dg ? rb.x0 + lg / 2 - .25 : fp.x1 + dg / 2 - .25;
      return rb.x0 + Math.min(.9, (rb.x1 - rb.x0) * .1);
    };
    const d1 = Math.min(1.6, (ym - rb.y0) * .6);
    const XD = gdje(fD), XG = gdje(fG);
    strelica(S({ X: XG, Y: ym + .25 }), S({ X: XG, Y: ym + .25 + d1 }), `${nagib}°`);
    strelica(S({ X: XD, Y: ym - .25 }), S({ X: XD, Y: ym - .25 - d1 }), `${nagib}°`);
  } else {
    tx(px((rb.x0 + rb.x1) / 2), py(rb.y1) - 1.6, `RAVNI KROV · paneli na ${nagib}°`, { fs: 2.4, c: 'hl' });
  }

  // linija presjeka A–A
  let osaPresjeka = 'Y', smjer = 1;
  if (!kosi) { const n = d.rk.lica[0].n, nt = { X: n.x * u.x + n.y * u.y, Y: n.x * v.x + n.y * v.y }; if (Math.abs(nt.X) > Math.abs(nt.Y)) { osaPresjeka = 'X'; smjer = Math.sign(nt.X); } else smjer = Math.sign(nt.Y); }
  if (osaPresjeka === 'Y') {
    const X = fD ? (fD.x0 + fD.x1) / 2 : (rb.x0 + rb.x1) / 2;
    const a = { x: px(X), y: py(rb.y1) - 3 }, b = { x: px(X), y: py(rb.y0) + 3 };
    ln(a, b, 'h');
    [a, b].forEach(p => { pl([{ x: p.x, y: p.y }, { x: p.x - 3.2, y: p.y }], 'o', false); pl([{ x: p.x - 3.2, y: p.y }, { x: p.x - 2, y: p.y - .8 }, { x: p.x - 2, y: p.y + .8 }], 'af'); tx(p.x - 4.4, p.y + 1.1, 'A', { fs: 3, w: 700, a: 'end' }); });
  } else {
    const Y = fD ? (fD.y0 + fD.y1) / 2 : ym;
    const a = { x: px(rb.x0) - 3, y: py(Y) }, b = { x: px(rb.x1) + 3, y: py(Y) };
    ln(a, b, 'h');
    [a, b].forEach(p => { pl([p, { x: p.x, y: p.y - 3.2 }], 'o', false); pl([{ x: p.x, y: p.y - 3.2 }, { x: p.x - .8, y: p.y - 2 }, { x: p.x + .8, y: p.y - 2 }], 'af'); tx(p.x, p.y - 4.4, 'A', { fs: 3, w: 700 }); });
  }

  // kote tlocrta
  const dno = py(rb.y0), vrh = py(rb.y1), lijevo = px(rb.x0);
  const lanacX = (f0, Yref, smjerY) => {
    const xs = uzLiniju([rb.x0, rb.x1, ...(f0 ? [f0.x0, f0.x1] : [])]);
    kota(xs.map(X => ({ x: px(X), y: Yref })), { x: 0, y: smjerY * 7 }, k);
  };
  lanacX(fD, dno, 1);
  if (!yardDole) kota([{ x: px(rb.x0), y: dno }, { x: px(rb.x1), y: dno }], { x: 0, y: 14.5 }, k);
  if (fG) lanacX(fG, vrh, -1);
  const ys = uzLiniju([rb.y0, rb.y1, ...(kosi ? [ym] : []), ...(fD ? [fD.y0, fD.y1] : []), ...(fG ? [fG.y0, fG.y1] : [])]);
  kota(ys.map(Y => ({ x: lijevo, y: py(Y) })), { x: -7, y: 0 }, k, { k: true });
  kota([{ x: lijevo, y: dno }, { x: lijevo, y: vrh }], { x: -14.5, y: 0 }, k);
  if (yard) {
    const c = yard.reduce((s, p) => ({ X: s.X + p.X / 4, Y: s.Y + p.Y / 4 }), { X: 0, Y: 0 });
    const ivice = yard.map((a, i) => [a, yard[(i + 1) % 4]]);
    // dvije susjedne ivice: donja i desna
    const sr = e => ({ X: (e[0].X + e[1].X) / 2, Y: (e[0].Y + e[1].Y) / 2 });
    const i1 = ivice.reduce((b, e, i) => sr(e).Y < sr(ivice[b]).Y ? i : b, 0), i2 = (i1 + 1) % 4;
    [ivice[i1], ivice[i2]].forEach(e => {
      const a = S(e[0]), b = S(e[1]), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, cs = S(c);
      let nx = -(b.y - a.y), ny = b.x - a.x; const nl = hyp(nx, ny) || 1; nx /= nl; ny /= nl;
      if ((m.x - cs.x) * nx + (m.y - cs.y) * ny < 0) { nx = -nx; ny = -ny; }
      kota([a, b], { x: nx * 6, y: ny * 6 }, k);
    });
  }

  y = oy + H * k + (yardDole ? 13 : 21);
  // razmjernik
  const duz = [1, 2, 5, 10, 20, 50, 100].find(m => m * k >= 25) || 100, dio = duz / 5;
  for (let i = 0; i < 5; i++) o.push(`<rect class="${i % 2 ? 'o' : 'sb'}" x="${f(L0 + 6 + i * dio * k)}" y="${f(y)}" width="${f(dio * k)}" height="1.4"/>`);
  [0, duz].forEach(m => tx(L0 + 6 + m * k, y + 4.6, m, { fs: 2.3 }));
  tx(L0 + 6 + duz * k + 2, y + 1.4, 'm', { fs: 2.3, a: 'start' });
  tx(L0 + 6 + duz * k + 8, y + 1.6, 'kote u metrima · tlocrt je horizontalna projekcija', { fs: 2.3, a: 'start', c: 'mu' });
  // sjever
  const sjX = R0 - 10, sjY = y + .5;
  const sv = { x: u.y, y: -v.y }, sa = Math.atan2(sv.x, -sv.y) * 180 / Math.PI;
  o.push(`<circle class="t" cx="${f(sjX)}" cy="${f(sjY)}" r="5.5"/>`);
  o.push(`<g transform="rotate(${f(sa)} ${f(sjX)} ${f(sjY)})"><polygon class="af" points="${f(sjX)},${f(sjY - 5)} ${f(sjX - 2)},${f(sjY + 3)} ${f(sjX)},${f(sjY + 1.6)}"/><polygon class="o" points="${f(sjX)},${f(sjY - 5)} ${f(sjX + 2)},${f(sjY + 3)} ${f(sjX)},${f(sjY + 1.6)}"/></g>`);
  const sl = { x: sjX + Math.sin(sa * Math.PI / 180) * 8, y: sjY - Math.cos(sa * Math.PI / 180) * 8 + 1.1 };
  tx(sl.x, sl.y, 'S', { fs: 3, w: 700 });

  y += 9;
  ln({ x: L0, y }, { x: R0, y }, 't');

  /* ---------- presjek A–A ---------- */
  y += 8;
  tx(L0 + 4, y, 'PRESJEK A–A', { fs: 4, a: 'start', w: 700 });
  // raspon presjeka
  let s0, s1;
  if (osaPresjeka === 'Y') { s0 = rb.y0; s1 = rb.y1; } else { s0 = rb.x0; s1 = rb.x1; }
  const sm = (s0 + s1) / 2, Hs = kosi ? (sm - s0) * tg : .3;
  const mj2 = SK.find(s => (s1 - s0) * 1000 / s <= 150 && (Hs + 1.6) * 1000 / s <= 62) || SK[SK.length - 1];
  const k2 = 1000 / mj2;
  tx(R0 - 4, y, `M 1:${mj2}`, { fs: 3.2, a: 'end' });
  const sox = L0 + (190 - (s1 - s0) * k2) / 2, baza = y + 10 + Hs * k2 + 12;
  const sx = s => sox + (s - s0) * k2, sy = h => baza - h * k2;
  const zid = 1.1, ploca = .22;
  // ploča i zidovi
  o.push(`<rect class="sh" x="${f(sx(s0))}" y="${f(sy(0))}" width="${f((s1 - s0) * k2)}" height="${f(ploca * k2)}"/>`);
  [s0, s1 - .3].forEach(s => o.push(`<rect class="sh" x="${f(sx(s))}" y="${f(sy(-ploca))}" width="${f(.3 * k2)}" height="${f(zid * k2)}"/>`));
  ln({ x: sx(s0) - 3, y: sy(-ploca - zid) }, { x: sx(s1) + 3, y: sy(-ploca - zid) }, 'lom');

  // paneli po redovima: [od, do] duž ose presjeka
  const redovi = li => {
    const g = new Map();
    pan.filter(p => p.li === li).forEach(p => { const vals = p.P.map(q => osaPresjeka === 'Y' ? q.Y : q.X); const key = p.r; const r = g.get(key) || [Infinity, -Infinity]; g.set(key, [Math.min(r[0], ...vals), Math.max(r[1], ...vals)]); });
    return [...g.values()].sort((a, b) => a[0] - b[0]);
  };
  const panelNaKosini = (A, B) => {
    const L = hyp(B.x - A.x, B.y - A.y), dx = (B.x - A.x) / L, dy = (B.y - A.y) / L;
    let nx = -dy, ny = dx; if (ny > 0) { nx = -nx; ny = -ny; }
    const o1 = .1 * k2, o2 = .15 * k2;
    pl([{ x: A.x + nx * o1, y: A.y + ny * o1 }, { x: B.x + nx * o1, y: B.y + ny * o1 }, { x: B.x + nx * o2, y: B.y + ny * o2 }, { x: A.x + nx * o2, y: A.y + ny * o2 }], 'ps');
    [.15, .85].forEach(t => { const p = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; ln(p, { x: p.x + nx * o1, y: p.y + ny * o1 }, 't'); });
  };
  const ugao = (P, poc, kraj, lab, r = 9) => {
    const a0 = poc * Math.PI / 180, a1 = kraj * Math.PI / 180;
    o.push(`<path class="t" d="M${f(P.x + r * Math.cos(a0))},${f(P.y - r * Math.sin(a0))} A${r},${r} 0 0 ${a1 > a0 ? 0 : 1} ${f(P.x + r * Math.cos(a1))},${f(P.y - r * Math.sin(a1))}"/>`);
    const am = (a0 + a1) / 2;
    tx(P.x + (r + 3.2) * Math.cos(am), P.y - (r + 3.2) * Math.sin(am) + 1, lab, { fs: 2.5 });
  };

  if (kosi) {
    const E0 = { x: sx(s0), y: sy(0) }, Rg = { x: sx(sm), y: sy(Hs) }, E1 = { x: sx(s1), y: sy(0) };
    pl([E0, Rg, E1], 'o', false);
    const dr = .2 * k2 / Math.cos(nagib * Math.PI / 180);                  // debljina krovne konstrukcije
    pl([{ x: E0.x + dr / tg, y: E0.y }, { x: Rg.x, y: Rg.y + dr }, { x: E1.x - dr / tg, y: E1.y }], 't', false);
    // paneli – u presjeku se donje lice crta lijevo, gornje desno
    const hD = s => (s - s0) * tg, hG = s => (s1 - s) * tg;
    const tackeD = [s0], tackeG = [sm];
    if (dole.length) redovi(dole[0]).forEach(([a, b]) => { panelNaKosini({ x: sx(a), y: sy(hD(a)) }, { x: sx(b), y: sy(hD(b)) }); tackeD.push(a, b); });
    if (gore.length) redovi(gore[0]).forEach(([a, b]) => { panelNaKosini({ x: sx(a), y: sy(hG(a)) }, { x: sx(b), y: sy(hG(b)) }); tackeG.push(a, b); });
    tackeD.push(sm); tackeG.push(s1);
    // kote po kosini (prave dužine)
    const kD = uzLiniju(tackeD).map(s => ({ x: sx(s), y: sy(hD(s)) }));
    const kG = uzLiniju(tackeG).map(s => ({ x: sx(s), y: sy(hG(s)) }));
    const c = Math.cos(nagib * Math.PI / 180), sn = Math.sin(nagib * Math.PI / 180);
    kota(kD, { x: -sn * 8, y: -c * 8 }, k2);
    kota(kG, { x: sn * 8, y: -c * 8 }, k2);
    // horizontalne kote i visina
    kota([s0, sm, s1].map(s => ({ x: sx(s), y: sy(-ploca - zid) })), { x: 0, y: 6 }, k2);
    kota([{ x: E1.x, y: E1.y }, { x: E1.x, y: Rg.y }], { x: 15, y: 0 }, k2);
    ln(Rg, { x: E1.x + 2, y: Rg.y }, 'k');
    ugao(E0, 0, nagib, `${nagib}°`); ugao(E1, 180, 180 - nagib, `${nagib}°`);
  } else {
    const h0 = .12, hp = PANEL.l * Math.sin(nagib * Math.PI / 180);
    // atika
    [s0, s1 - .25].forEach(s => o.push(`<rect class="sh" x="${f(sx(s))}" y="${f(sy(.35))}" width="${f(.25 * k2)}" height="${f(.35 * k2)}"/>`));
    const tacke = [s0, s1];
    redovi(0).forEach(([a, b]) => {
      const nisko = smjer > 0 ? b : a, visoko = smjer > 0 ? a : b;
      const A = { x: sx(nisko), y: sy(h0) }, B = { x: sx(visoko), y: sy(h0 + hp) };
      const L = hyp(B.x - A.x, B.y - A.y), nx = -(B.y - A.y) / L * (smjer > 0 ? 1 : -1), ny = (B.x - A.x) / L * (smjer > 0 ? 1 : -1);
      const t = .04 * k2;
      pl([A, B, { x: B.x + nx * t, y: B.y + ny * t }, { x: A.x + nx * t, y: A.y + ny * t }], 'ps');
      ln({ x: B.x, y: B.y }, { x: B.x, y: sy(0) }, 't'); ln({ x: A.x, y: A.y }, { x: A.x, y: sy(0) }, 't');
      tacke.push(a, b);
    });
    kota(uzLiniju(tacke).map(s => ({ x: sx(s), y: sy(-ploca - zid) })), { x: 0, y: 6 }, k2);
    const r0 = redovi(0)[0];
    if (r0) {
      const nisko = smjer > 0 ? r0[1] : r0[0], visoko = smjer > 0 ? r0[0] : r0[1];
      kota([{ x: sx(visoko), y: sy(0) }, { x: sx(visoko), y: sy(h0 + hp) }], { x: smjer > 0 ? -6 : 6, y: 0 }, k2);
      ugao({ x: sx(nisko), y: sy(h0) }, smjer > 0 ? 180 : 0, smjer > 0 ? 180 - nagib : nagib, `${nagib}°`, 7);
    }
  }
  y = sy(-ploca - zid) + 15;
  ln({ x: L0, y }, { x: R0, y }, 't');

  /* ---------- legenda ---------- */
  y += 6.5;
  let lx = L0 + 4;
  o.push(`<rect class="p" x="${f(lx)}" y="${f(y - 2.6)}" width="5" height="3.4"/>`); tx(lx + 7, y, `panel ${PANEL.wp} W, ${Math.round(PANEL.l * 1000)} × ${Math.round(PANEL.w * 1000)} mm (broj = redni broj)`, { fs: 2.4, a: 'start' });
  lx = L0 + 112; ln({ x: lx, y: y - 1 }, { x: lx + 7, y: y - 1 }, 'h'); tx(lx + 9, y, 'linija presjeka', { fs: 2.4, a: 'start' });
  lx = L0 + 150; if (kosi) { ln({ x: lx, y: y - 1 }, { x: lx + 7, y: y - 1 }, 'o2'); tx(lx + 9, y, 'sljeme', { fs: 2.4, a: 'start' }); }
  y += 5;

  /* ---------- sastavnica ---------- */
  const red = 6.6, k1 = 24, k3 = 24, kv = (190 - k1 - k3) / 2;
  const lica = d.rk.lica.map((l, li) => ({ l, li })).filter(x => pan.some(p => p.li === x.li));
  const orij = [...lica.map(x => `${strana(x.l.az)} ${Math.round(x.l.az)}°`), ...(d.nTlo ? ['dvorište: jug 180°'] : [])].join(', ') || '–';
  const polozeno = lica.some(x => x.l.lezece), danas = new Date();
  const pov = (() => { const P = roof; return Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.X * q.Y - q.X * p.Y; }, 0)) / 2; })();
  const redovi2 = [
    [['Objekat', d.adresa || '–']],
    [['Sadržaj', 'Tlocrt krova i presjek A–A, raspored fotonaponskih panela']],
    [['Elektrana', `${d.n} × ${PANEL.wp} W = ${m2(d.kwp)} kWp`], ['Inverter', `${d.inv.kw} kW, ${d.inv.faze === 1 ? 'monofazni' : 'trofazni'}`]],
    [['Krov', `${kosi ? 'kosi' : 'ravni'}, ${Math.round(pov)} m² tlocrtno`], ['Nagib', kosi ? `${nagib}°` : `paneli ${nagib}°`]],
    [['Paneli', `${d.n - d.nTlo} na krovu${d.nTlo ? `, ${d.nTlo} na tlu` : ''}${polozeno ? ' · položeno' : ' · uspravno'}`], ['Mjerilo', `1:${mj} / 1:${mj2} (A4)`]],
    [['Orijentacija', orij], ['Datum', `${danas.getDate()}. ${danas.getMonth() + 1}. ${danas.getFullYear()}.`]],
    [['Napomena', 'Idejni prikaz. Mjere su sa satelitskog snimka i provjeravaju se na terenu.']]
  ];
  const y0 = y;
  ln({ x: L0, y: y0 }, { x: R0, y: y0 }, 't');
  redovi2.forEach((r, i) => {
    const yy = y0 + i * red;
    if (i) ln({ x: L0, y: yy }, { x: R0, y: yy }, 't');
    const pisi = (lab, val, x, wv) => {
      tx(x + 1.6, yy + 4.4, lab, { fs: 2.2, a: 'start', c: 'mu' });
      let fs = 2.7, s = String(val);
      while (sirina(s, fs) > wv - 3 && fs > 2.1) fs -= .1;
      while (sirina(s, fs) > wv - 3 && s.length > 4) s = s.slice(0, -2) + '…';
      tx(x + (lab === r[0][0] ? k1 : k3) + 1.4, yy + 4.5, s, { fs, a: 'start', w: 500 });
    };
    if (r.length === 1) { pisi(r[0][0], r[0][1], L0, 190 - k1); ln({ x: L0 + k1, y: yy }, { x: L0 + k1, y: yy + red }, 't'); }
    else {
      pisi(r[0][0], r[0][1], L0, kv); pisi(r[1][0], r[1][1], L0 + k1 + kv, kv);
      [L0 + k1, L0 + k1 + kv, L0 + k1 + kv + k3].forEach(x => ln({ x, y: yy }, { x, y: yy + red }, 't'));
    }
  });
  y = y0 + redovi2.length * red;
  const visina = y + 10;

  const stil = `<style>
    .o{fill:none;stroke:#111;stroke-width:.5;stroke-linejoin:round}
    .o2{fill:none;stroke:#111;stroke-width:.35}
    .t{fill:none;stroke:#111;stroke-width:.18}
    .k{fill:none;stroke:#111;stroke-width:.13}
    .tk{fill:none;stroke:#111;stroke-width:.3}
    .ar{fill:none;stroke:#111;stroke-width:.25}
    .af{fill:#111;stroke:none}
    .h{fill:none;stroke:#111;stroke-width:.3;stroke-dasharray:4 1 .6 1}
    .d{fill:none;stroke:#2e8540;stroke-width:.3;stroke-dasharray:2 1.2}
    .p{fill:#e4ebf6;stroke:#1d2a44;stroke-width:.2}
    .ps{fill:#1d2a44;stroke:#1d2a44;stroke-width:.15}
    .sh{fill:url(#srafura);stroke:#111;stroke-width:.3}
    .sb{fill:#111;stroke:#111;stroke-width:.2}
    .lom{fill:none;stroke:#111;stroke-width:.15;stroke-dasharray:1.5 1}
    text{font-family:Inter,"Helvetica Neue",Arial,sans-serif;fill:#111}
    .hl{paint-order:stroke;stroke:#fff;stroke-width:.9;stroke-linejoin:round}
    .pn{fill:#1d2a44}
    .mu{fill:#55555a}
  </style>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIR} ${f(visina)}" width="${SIR}mm" height="${f(visina)}mm">${stil}
<defs><pattern id="srafura" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="1.6" stroke="#111" stroke-width=".15"/></pattern></defs>
<rect x="0" y="0" width="${SIR}" height="${f(visina)}" fill="#fff"/>
<rect class="o" x="${L0}" y="${L0}" width="${R0 - L0}" height="${f(visina - 2 * L0)}"/>
${o.join('\n')}
</svg>`;
}
