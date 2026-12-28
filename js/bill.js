/* Čitanje računa za struju (PDF) direktno u pregledniku.
   - tekst: period, ukupna potrošnja (kWh), iznos sa PDV-om
   - grafikon potrošnje za 12 mjeseci (ERS): stubići su vektorski pravougaonici,
     a brojevi iznad njih su vektorski glifovi koje prepoznajemo po obliku. */

export const MJ = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];

// potpis glifa (DejaVu Sans, kako ga crta generator računa) → cifra
const GLIF = {
  'MCCCCCCCCZ@2|MCCCCCCCCZ@2': '0',
  'MLLLLLLLLLLLZ@2': '1',
  'MLLLLCCCCCCCCLCCCCCCCCZ@2': '2',
  'MCCCCCCLCCCCCCLLLCCCCCCLCCCCCCZ@2': '3',
  'MLLLLLLLLLLLZ@2|MLLLZ@2': '4',
  'MLLLLCCCCCCCCLCCCCCCCCLZ@2': '5',
  'MCCCCCCCCZ@1|MLCCCCCCCCCCCCCCCCZ@2': '6',
  'MLLLLLLLZ@2': '7',
  'MCCCCCCCCCCCCCCCCZ@2|MCCCCCCCCZ@1|MCCCCCCCCZ@3': '8',
  'MCCCCCCCCZ@3|MLCCCCCCCCCCCCCCCCZ@2': '9',
  'MLLLLZ@2': '.'
};

export const broj = s => { if (s == null) return NaN; s = String(s).trim(); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}\b)/g, ''); return parseFloat(s); };

/* ---------- tekst u redove ---------- */
async function linije(page) {
  const tc = await page.getTextContent();
  const it = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5] }));
  it.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const i of it) { const r = rows.find(r => Math.abs(r.y - i.y) < 2.2); if (r) r.it.push(i); else rows.push({ y: i.y, it: [i] }); }
  return rows.map(r => r.it.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' '));
}

/* ---------- vektorski grafikon ---------- */
function podputanje(p) {
  const out = []; let cur = null;
  for (let k = 0; k < p.length;) {
    const op = p[k++];
    if (op === 0) { cur = { ops: 'M', pts: [[p[k], p[k + 1]]] }; out.push(cur); k += 2; }
    else if (op === 1) { cur.ops += 'L'; cur.pts.push([p[k], p[k + 1]]); k += 2; }
    else if (op === 2) { cur.ops += 'C'; cur.pts.push([p[k], p[k + 1]], [p[k + 2], p[k + 3]], [p[k + 4], p[k + 5]]); k += 6; }
    else if (op === 3) { cur.ops += 'Q'; cur.pts.push([p[k], p[k + 1]], [p[k + 2], p[k + 3]]); k += 4; }
    else if (cur) cur.ops += 'Z';
  }
  out.forEach(s => { const xs = s.pts.map(q => q[0]), ys = s.pts.map(q => q[1]); s.b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  return out;
}
function procitajBroj(p) {
  const sp = podputanje(p).sort((a, b) => a.b[0] - b.b[0]); const G = [];
  for (const s of sp) {
    const g = G.find(g => s.b[0] < g.b[2] - .15 && s.b[2] > g.b[0] + .15);
    if (g) { g.s.push(s); g.b = [Math.min(g.b[0], s.b[0]), Math.min(g.b[1], s.b[1]), Math.max(g.b[2], s.b[2]), Math.max(g.b[3], s.b[3])]; }
    else G.push({ s: [s], b: s.b.slice() });
  }
  G.sort((a, b) => a.b[0] - b.b[0]);
  let txt = '';
  for (const g of G) {
    const h = (g.b[3] - g.b[1]) || 1;
    const sig = g.s.map(s => s.ops + '@' + Math.round(((s.b[1] + s.b[3]) / 2 - g.b[1]) / h * 4)).sort().join('|');
    const c = GLIF[sig]; if (c == null) return NaN; txt += c;
  }
  txt = txt.replace(/\./g, '');
  return txt ? parseInt(txt, 10) : NaN;
}
function putanja(args) {
  // pdf.js 4+: [paintOp, [Float32Array], minMax]
  const raw = args && args[1] && args[1][0];
  if (!raw || typeof raw.length !== 'number') return null;
  const mm = args[2] ? Array.from(Object.values(args[2])).map(Number) : null;
  return { op: args[0], p: Array.from(raw), mm };
}
async function grafikon(page, OPS) {
  const ol = await page.getOperatorList();
  const P = []; let boja = '';
  for (let i = 0; i < ol.fnArray.length; i++) {
    const f = ol.fnArray[i], a = ol.argsArray[i];
    if (f === OPS.setFillRGBColor) { boja = typeof a[0] === 'string' ? a[0] : ''; continue; }
    if (f === OPS.paintFormXObjectBegin) { P.push({ forma: true }); continue; }
    if (f !== OPS.constructPath) continue;
    const pt = putanja(a); if (!pt || !pt.mm) continue;
    P.push({ i, boja, ...pt });
  }
  // stubići: ispunjeni pravougaonici iste širine na istoj osnovici, siva boja
  const kand = P.filter(x => !x.forma && /^#([7-9a-c][0-9a-f]){3}$/i.test(x.boja) && x.p.length <= 16 && x.mm[2] - x.mm[0] > 6 && x.mm[2] - x.mm[0] < 30);
  const grupe = {};
  for (const k of kand) { const key = (k.mm[2] - k.mm[0]).toFixed(1) + '|' + k.mm[1].toFixed(1); (grupe[key] ||= []).push(k); }
  const stubici = Object.values(grupe).sort((a, b) => b.length - a.length)[0];
  if (!stubici || stubici.length < 6) return null;
  stubici.sort((a, b) => a.mm[0] - b.mm[0]);
  const osnova = stubici[0].mm[1];
  // natpis iznad svakog stubića: prva crna putanja poslije njega
  const vr = stubici.map(s => {
    const idx = P.indexOf(s);
    const nat = P.slice(idx + 1, idx + 4).find(x => !x.forma && x.boja === '#000000' && x.mm[1] >= s.mm[3] - .5 && x.mm[0] >= s.mm[0] - 3 && x.mm[2] <= s.mm[2] + 3);
    return { h: s.mm[3] - osnova, val: nat ? procitajBroj(nat.p) : NaN };
  });
  const odnosi = vr.filter(v => v.h > 2 && isFinite(v.val) && v.val > 0).map(v => v.val / v.h).sort((a, b) => a - b);
  if (!odnosi.length) return null;
  const k = odnosi[Math.floor(odnosi.length / 2)];
  return vr.map(v => {
    const izVisine = Math.max(0, Math.round(v.h * k));
    // natpis vjerujemo ako se slaže sa visinom stubića
    return isFinite(v.val) && Math.abs(v.val - izVisine) <= Math.max(8, izVisine * .06) ? v.val : izVisine;
  });
}

/* ---------- glavni ulaz ---------- */
export async function procitajRacun(file, pdfjs) {
  const res = { ok: false, izvor: '', mjeseci: [], trenutni: null, iznos: null, cijena: null, period: null, napomena: '' };
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: buf, verbosity: 0, isEvalSupported: false }).promise;
  const page = await doc.getPage(1);
  const L = await linije(page);
  const T = L.join('\n');
  res.izvor = /Републике Српске|ers\.ba/i.test(T) ? 'ERS' : /Elektroprivreda BiH|elektroprivreda\.ba/i.test(T) ? 'EP BiH' : /HZ HB|ephzhb/i.test(T) ? 'EP HZHB' : '';

  // period računa
  let m = T.match(/(?:период|period)[^\d]{0,20}(\d{1,2})\.(\d{1,2})\.?\s*[-–]\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/i);
  if (m) res.period = { mjesec: +m[4], godina: +m[5] };

  // ukupna potrošnja u obračunskom periodu
  for (const l of L) {
    let q = l.match(/(?:Укупно|Ukupno)\s+(?:Количина|Količina)\s*\(kWh\)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)/i);
    if (q) { res.trenutni = broj(q[4]); break; }
  }
  if (!res.trenutni) {
    // ERS tabela "Потрошња": kWh % kWh % kWh 100,00
    for (const l of L) { const q = l.match(/^([\d.,]+)\s+[\d.,]+\s+([\d.,]+)\s+[\d.,]+\s+([\d.,]+)\s+100[,.]00$/); if (q) { res.trenutni = broj(q[3]); break; } }
  }
  if (!res.trenutni) {
    // opšti slučaj: "utrošeno/potrošnja ... 123 kWh"
    for (const l of L) { const q = l.match(/(?:утрошен|utrošen|potrošnj|потрошњ)[^\n]*?([\d.]{2,7}(?:,\d+)?)\s*kWh/i); if (q) { const v = broj(q[1]); if (v > 10 && v < 20000) { res.trenutni = v; break; } } }
  }

  // iznos sa PDV-om (bez starih dugova)
  m = T.match(/(?:Износ са ПДВ-ом|Iznos sa PDV-om|Iznos s PDV-om)\s*:?\s*([\d.]*\d,\d{2})/i);
  if (m) res.iznos = broj(m[1]);
  if (res.iznos && res.trenutni) res.cijena = res.iznos / res.trenutni;

  // grafikon 12 mjeseci
  try { const g = await grafikon(page, pdfjs.OPS); if (g && g.length >= 6) res.mjeseci = g; } catch (e) { console.warn(e); }

  return zavrsi(res);
}

/* iz pročitanih brojeva: oznake mjeseci i godišnja potrošnja (isto za PDF i za sliku) */
export function zavrsi(res) {
  // oznake mjeseci za grafikon (zadnji stubić = mjesec prije perioda računa)
  if (res.mjeseci.length) {
    const kraj = res.period ? res.period.mjesec - 1 : null;
    res.oznake = res.mjeseci.map((_, j) => kraj == null ? '' : MJ[((kraj - (res.mjeseci.length - j)) % 12 + 12) % 12]);
  }

  // godišnja potrošnja: zadnjih 11 mjeseci iz grafikona + tekući mjesec
  if (res.mjeseci.length >= 11 && res.trenutni) {
    const zadnjih = res.mjeseci.slice(-11);
    res.godisnje = zadnjih.reduce((a, b) => a + b, 0) + res.trenutni;
    res.nacin = 'zadnjih 12 mjeseci sa računa';
  } else if (res.mjeseci.length >= 6) {
    const s = res.mjeseci.reduce((a, b) => a + b, 0); res.godisnje = s / res.mjeseci.length * 12; res.nacin = 'prosjek sa grafikona';
  } else if (res.trenutni) {
    res.godisnje = res.trenutni * 12; res.nacin = 'samo tekući mjesec';
    res.napomena = 'Na računu nismo našli potrošnju za prethodne mjesece, pa računamo prema ovom mjesecu. Provjerite prosjek.';
  }
  res.ok = !!res.godisnje;
  return res;
}
