import { API } from './config.js';
import { stavkeZa } from './cijene.js';
import { dimenzije } from './geo.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = v => { const [i, d] = (Math.abs(v) + 1e-9).toFixed(2).split('.'); return (v < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d; };
const f0 = v => f2(Math.round(v)).slice(0, -3), kr = v => String(v).replace('.', ',');
/* 1.234,56 · 1234,56 · 1234.56 → broj */
const uBroj = s => { s = String(s).trim().replace(/\s/g, ''); if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; };
const dat = s => { const d = new Date(s); if (!s || isNaN(d)) return ''; const n = v => String(v).padStart(2, '0'); return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}. u ${n(d.getHours())}:${n(d.getMinutes())}`; };
let token = ''; try { token = localStorage.getItem('ts_admin') || ''; } catch (e) {}
const zapamti = t => { token = t; try { t ? localStorage.setItem('ts_admin', t) : localStorage.removeItem('ts_admin'); } catch (e) {} };
let D = null, C = null, kartica = 'cijene', proba = { n: 18, wp: 0, pokrov: 'crijep' };

function javi(t, lose) { const o = $('#obav'); o.textContent = t; o.className = 'obav on' + (lose ? ' lose' : ''); clearTimeout(javi.t); javi.t = setTimeout(() => { o.className = 'obav'; }, 3500); }
async function api(a, d = {}) {
  if (!API) throw new Error('Server još nije povezan. Pogledajte uputstvo.');
  let r; try { r = await (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a, token, ...d }) })).json(); } catch (e) { throw new Error('Nema veze sa serverom. Probajte ponovo.'); }
  if (r.prijava) { zapamti(''); prikaziPrijavu(); }
  if (!r.ok) throw new Error(r.greska); return r;
}
const radi = async (b, f) => { if (b) b.disabled = true; try { await f(); } catch (e) { javi(e.message, true); } if (b) b.disabled = false; };

function prikaziPrijavu() { $('#panel').hidden = true; $('#traka').hidden = true; $('#prijava').hidden = false; $('#loz').focus(); }
$('#prijava').addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('button'); $('#pErr').textContent = ''; b.disabled = true;
  try { zapamti((await api('prijava', { lozinka: $('#loz').value })).token); $('#loz').value = ''; await ucitaj(); } catch (g) { $('#pErr').textContent = g.message; }
  b.disabled = false;
});
$('#odjava').addEventListener('click', () => { api('admin_odjava').catch(() => {}); zapamti(''); prikaziPrijavu(); });
async function ucitaj() { D = await api('admin_podaci'); C = kopija(D.cijene); $('#prijava').hidden = true; $('#panel').hidden = false; otvori(kartica); }
const kopija = o => JSON.parse(JSON.stringify(o));
$('#kartice').addEventListener('click', e => { const b = e.target.closest('button'); if (b) otvori(b.dataset.k); });
function otvori(k) {
  kartica = k; $$('#kartice button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  const n = D.recenzije.filter(r => r.status !== 'odobrena').length; $('#nRec').hidden = !n; $('#nRec').textContent = n;
  ({ cijene, ponude, recenzije, projekti, firma })[k](); izmjene(); scrollTo(0, 0);
}

/* ================= CJENOVNIK ================= */
const RED = { konstrukcija_crijep: ['Konstrukcija za krov s crijepom', 'kW'], konstrukcija_lim: ['Konstrukcija za krov s limom', 'kW'], montaza: ['Montaža', 'kW'], elektro_faza: ['Elektro faza', 'kW'], potrosni: ['Ostali potrošni materijali', 'kW'], gmm: ['Generatorsko mjerno mjesto (GMM)', 'kom'], takse: ['Takse, idejni projekat i papirologija', 'elektrana'], ormar: ['Elektro ormar', 'kom'], projekat: ['Projekat', 'elektrana'] };
const polje = (put, v, kl = '') => `<input type="text" inputmode="decimal" class="${kl}" data-p="${put}" value="${typeof v === 'number' ? (kl ? kr(v) : f2(v)) : esc(v)}">`;
const zag = (a = 'Opis') => `<tr><th>${a}</th><th class="je">Jedinica</th><th>Bez PDV-a</th><th class="pd">PDV ${kr(C.pdv)}%</th><th>Sa PDV-om</th>`;
const iznosi = (put, v) => `<td>${polje(put, v)}</td><td class="pd" data-pdv="${put}">${f2(v * C.pdv / 100)}</td><td class="sa" data-sa="${put}">${f2(v * (1 + C.pdv / 100))}</td>`;
const tabela = kl => `<table class="tb"><thead>${zag()}</tr></thead><tbody>${kl.map(k => `<tr><td>${RED[k][0]}</td><td class="je">${RED[k][1]}</td>${iznosi('stavke.' + k, C.stavke[k])}</tr>`).join('')}</tbody></table>`;
function cijene() {
  const g = kr(C.granica);
  $('#tijelo').innerHTML = `<h1>Cjenovnik</h1><p class="muted">Sajt računa ponude po ovim cijenama. Izmjene važe čim ih sačuvate. Kupac vidi samo ukupan iznos.</p>
  <div class="gr"><h2>Paneli</h2><small>Koriste se samo paneli koji su na lageru. Ako ih ima više, sajt bira bolji za taj krov i ne miješa ih.</small></div>
  <table class="tb"><thead><tr><th>Panel, W</th><th>Na lageru</th><th>Bez PDV-a</th><th class="pd">PDV ${kr(C.pdv)}%</th><th>Sa PDV-om</th><th></th></tr></thead><tbody>
  ${C.paneli.map((p, i) => `<tr><td>${polje(`paneli.${i}.wp`, p.wp, 'kr')}<small data-dim="${i}">${dim(p.wp)}</small></td><td><label class="lag"><input type="checkbox" class="kvad" data-lager="${i}"${p.lager ? ' checked' : ''} aria-label="Na lageru"></label></td>${iznosi(`paneli.${i}.c`, p.c)}<td><button class="x" data-brisi="paneli.${i}" aria-label="Ukloni panel">×</button></td></tr>`).join('')}</tbody></table>
  <button class="link sm" data-novi="paneli">+ Dodaj panel</button>
  <div class="gr"><h2>Inverteri</h2><small>Bira se najmanji koji odgovara snazi elektrane.</small></div>
  <table class="tb"><thead><tr><th>Inverter</th><th>Snaga, kW</th><th>Bez PDV-a</th><th class="pd">PDV ${kr(C.pdv)}%</th><th>Sa PDV-om</th><th></th></tr></thead><tbody>
  ${C.inverteri.map((p, i) => `<tr><td><input type="text" class="dg" data-t="inverteri.${i}.naziv" value="${esc(p.naziv)}"></td><td>${polje(`inverteri.${i}.kw`, p.kw, 'kr')}</td>${iznosi(`inverteri.${i}.c`, p.c)}<td><button class="x" data-brisi="inverteri.${i}" aria-label="Ukloni inverter">×</button></td></tr>`).join('')}</tbody></table>
  <button class="link sm" data-novi="inverteri">+ Dodaj inverter</button>
  <div class="gr"><h2>Konstrukcija, montaža i materijal</h2><small>Množi se sa snagom elektrane u kW.</small></div>${tabela(['konstrukcija_crijep', 'konstrukcija_lim', 'montaza', 'elektro_faza', 'potrosni'])}
  <div class="gr"><h2>Do i uključujući ${g} kW</h2><small>Dodaje se jednom po elektrani.</small></div>${tabela(['gmm', 'takse'])}
  <div class="gr"><h2>Preko ${g} kW</h2><small>Umjesto GMM-a i taksi.</small></div>${tabela(['ormar', 'projekat'])}
  <div class="gr"><h2>Pravila obračuna</h2></div>
  <table class="tb"><tbody>${[['granica', 'Granica između male i velike elektrane', 'kW'], ['pdv', 'PDV', '%'], ['preopterecenje', 'Koliko paneli smiju biti jači od invertera', '%'], ['minPanela', 'Najmanje panela za automatsku ponudu', 'kom', 'Za manje od toga sajt traži da vas kupac kontaktira.'], ['prodaja', 'Cijena po kojoj se prodaje višak struje', 'KM/kWh'], ['rast', 'Poskupljenje struje godišnje', '%', 'Za prikaz 25 godina.'], ['degradacija', 'Gubitak snage panela godišnje', '%', 'Za prikaz 25 godina.'], ['zamjenaGod', 'Godina zamjene invertera', 'god.', 'Za prikaz 25 godina.']].map(r => `<tr><td>${r[1]}${r[3] ? `<small>${r[3]}</small>` : ''}</td><td>${polje(r[0], C[r[0]], 'kr')} ${r[2]}</td></tr>`).join('')}</tbody></table>
  <section class="proba"><h2 style="font-size:18px">Probni obračun</h2><p class="muted" style="margin:4px 0 0">Provjerite cijenu prije nego što sačuvate izmjene.</p>
    <div class="ul"><label class="fld"><span>Broj panela</span><input type="text" inputmode="numeric" id="prN" value="${proba.n}"></label><label class="fld"><span>Panel</span><select id="prW">${C.paneli.map(p => `<option${p.wp === proba.wp ? ' selected' : ''} value="${p.wp}">${p.wp} W</option>`).join('')}</select></label>
    <div class="seg"><label><input type="radio" name="prK" value="crijep"${proba.pokrov === 'crijep' ? ' checked' : ''}><span>Crijep</span></label><label><input type="radio" name="prK" value="lim"${proba.pokrov === 'lim' ? ' checked' : ''}><span>Lim</span></label></div></div><div id="prOut"></div></section>`;
  probaj();
}
const dim = wp => { const d = dimenzije(wp || 0); return `${f2(d.l)} × ${f2(d.w)} m`; };
function probaj() {
  if (!$('#prOut')) return; proba = { n: Math.round(uBroj($('#prN').value)) || 0, wp: +$('#prW').value, pokrov: $('input[name=prK]:checked').value };
  const p = C.paneli.find(x => x.wp === proba.wp), r = p && proba.n ? stavkeZa(C, p, proba.n, proba.pokrov) : null;
  $('#prOut').innerHTML = r ? `<p class="muted" style="margin:0 0 8px">${kr(+r.kwp.toFixed(2))} kWp, za obračun ${kr(r.kw)} kW (zaokruženo naniže na pola kW)</p><table class="tb"><tbody>${r.st.map(s => `<tr><td>${esc(s.o)}<small>${kr(s.k)} ${s.j} × ${f2(s.c)}</small></td><td>${f2(s.i)}</td></tr>`).join('')}<tr><td>Bez PDV-a</td><td>${f2(r.neto)}</td></tr><tr><td>PDV</td><td>${f2(r.pdv)}</td></tr><tr class="s"><td>Sa PDV-om</td><td>${f2(r.uk)} KM</td></tr></tbody></table>` : '<p class="muted">Za ovoliko panela nema dovoljno jakog invertera.</p>';
}
const postavi = (put, v) => { const d = put.split('.'), z = d.pop(); d.reduce((o, k) => o[k], C)[z] = v; };
$('#tijelo').addEventListener('input', e => {
  const t = e.target, p = t.dataset.p;
  if (t.id === 'prN' || t.id === 'prW' || t.name === 'prK') return probaj();
  if (p) {
    const v = uBroj(t.value); t.classList.toggle('lose', isNaN(v)); postavi(p, v);
    if (!isNaN(v)) { const a = $(`[data-pdv="${p}"]`); if (a) { a.textContent = f2(v * C.pdv / 100); $(`[data-sa="${p}"]`).textContent = f2(v * (1 + C.pdv / 100)); } const m = /^paneli\.(\d+)\.wp$/.exec(p); if (m) $(`[data-dim="${m[1]}"]`).textContent = dim(v); probaj(); }
  } else if (t.dataset.t) postavi(t.dataset.t, t.value);
  else if (t.dataset.lager) C.paneli[+t.dataset.lager].lager = t.checked; else return;
  izmjene();
});
/* osvježi iznose i listu panela bez ponovnog crtanja, da se ne izgubi polje u kojem se kuca */
$('#tijelo').addEventListener('change', e => {
  const p = e.target.dataset.p || ''; if (isNaN(uBroj(e.target.value))) return;
  if (p === 'pdv') {
    const daj = put => put.split('.').reduce((o, k) => o[k], C);
    $$('[data-pdv]').forEach(c => { const v = daj(c.dataset.pdv); if (!isNaN(v)) { c.textContent = f2(v * C.pdv / 100); $(`[data-sa="${c.dataset.pdv}"]`).textContent = f2(v * (1 + C.pdv / 100)); } });
    $$('th.pd').forEach(t => { t.textContent = `PDV ${kr(C.pdv)}%`; });
  } else if (/^paneli\.\d+\.wp$/.test(p)) { const w = $('#prW'), v = w.value; w.innerHTML = C.paneli.map(x => `<option value="${x.wp}">${x.wp} W</option>`).join(''); w.value = v; if (w.selectedIndex < 0) w.selectedIndex = 0; probaj(); }
});
const izmijenjeno = () => C && D && JSON.stringify(C) !== JSON.stringify(D.cijene);
function izmjene() { $('#traka').hidden = kartica !== 'cijene' || !izmijenjeno(); }
$('#odbaci').addEventListener('click', () => { C = kopija(D.cijene); cijene(); izmjene(); });
$('#sacuvaj').addEventListener('click', e => {
  const l = $('#tijelo .lose'); if (l) { l.focus(); return javi('Jedno polje nema ispravan broj.', true); }
  if (C.paneli.some(p => p.lager && !(p.c > 0))) return javi('Panel na lageru mora imati cijenu.', true);
  radi(e.currentTarget, async () => { D.cijene = (await api('admin_cijene', { cijene: C })).cijene; C = kopija(D.cijene); const y = scrollY; cijene(); scrollTo(0, y); izmjene(); javi('Cijene su sačuvane. Sajt već računa po njima.'); });
});
addEventListener('beforeunload', e => { if (izmijenjeno()) e.preventDefault(); });

/* ================= PONUDE ================= */
function ponude() {
  $('#tijelo').innerHTML = `<h1>Ponude</h1><p class="muted">Sve ponude koje je sajt poslao kupcima. Na mejl vam stiže samo ona koju kupac potvrdi.</p>` + (D.ponude.map(o => `<article class="kar"><div class="gl"><b>${esc(o.k.ime)}</b><b>${f0(o.R.uk)} KM</b></div>
    <p class="m"><span class="zn ${o.status === 'potvrđena' ? 'ok' : ''}">${o.status === 'potvrđena' ? 'Potvrđena ' + dat(o.potvrdjeno) : 'Čeka potvrdu kupca'}</span> &nbsp;${esc(o.broj)} · ${dat(o.datum)}</p>
    <p>${kr(+o.R.kwp.toFixed(2))} kWp, ${o.R.n} × ${o.R.wp} W, ${esc(o.pokrov)}, ${o.oblik === 'ravan' ? 'ravan' : 'kosi'} krov. Dozvola: ${o.k.dozvola ? 'ima' : 'nema'}.</p>
    <p><a class="mejl" href="tel:${esc(o.k.tel.replace(/[^\d+]/g, ''))}">${esc(o.k.tel)}</a> · <a class="mejl" href="mailto:${esc(o.k.email)}">${esc(o.k.email)}</a> · <a class="mejl" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${+o.ll.lat},${+o.ll.lng}&t=k">${esc(o.k.adresa)}</a></p>
    ${o.visak ? `<p>Višak ${f0(o.R.visak)} kWh godišnje: ${o.potrosaci.length ? esc(o.potrosaci.map(p => p.o).join(', ')) : 'kupac nije naveo potrošače'}.</p>` : ''}${o.k.napomena ? `<p>Napomena: ${esc(o.k.napomena)}</p>` : ''}
    <details><summary>Obračun po stavkama</summary><table class="tb"><tbody>${o.obracun.st.map(s => `<tr><td>${esc(s.o)}</td><td>${f2(s.i)}</td></tr>`).join('')}<tr><td>Bez PDV-a</td><td class="sa">${f2(o.obracun.neto)}</td></tr></tbody></table></details>
    ${o.pdf ? `<div class="dg"><button class="btn ghost" data-pdf="${esc(o.broj)}">Preuzmi PDF</button></div>` : ''}</article>`).join('') || '<p class="muted" style="margin-top:24px">Još nema ponuda.</p>');
}

/* ================= RECENZIJE ================= */
function recenzije() {
  const R = [...D.recenzije].sort((a, b) => (a.status === 'odobrena') - (b.status === 'odobrena'));
  $('#tijelo').innerHTML = `<h1>Recenzije</h1><p class="muted">Na sajtu se vide samo recenzije koje odobrite.</p>` + (R.map(r => `<article class="kar"><div class="gl"><b>${esc(r.ime)}${r.mjesto ? ', ' + esc(r.mjesto) : ''}</b><span class="zv">${'★'.repeat(r.ocjena)}<i>${'★'.repeat(5 - r.ocjena)}</i></span></div><p>${esc(r.tekst)}</p><p class="m"><span class="zn ${r.status === 'odobrena' ? 'ok' : 'ce'}">${r.status === 'odobrena' ? 'Objavljena' : 'Čeka odobrenje'}</span> &nbsp;${dat(r.datum)}</p><div class="dg">${r.status === 'odobrena' ? `<button class="btn ghost" data-rec="${esc(r.id)}" data-r="sakrij">Skini sa sajta</button>` : `<button class="btn" data-rec="${esc(r.id)}" data-r="odobri">Prihvati</button>`}<button class="btn ghost crv" data-rec="${esc(r.id)}" data-r="obrisi">Obriši</button></div></article>`).join('') || '<p class="muted" style="margin-top:24px">Još nema recenzija.</p>');
}

/* ================= PROJEKTI ================= */
function projekti() {
  $('#tijelo').innerHTML = `<h1>Prošli projekti</h1><p class="muted">Prikazuju se na početnoj strani sajta.</p>
  <form class="kar" id="prForma"><b>Dodaj projekat</b><div class="dvije"><label class="fld"><span>Naziv</span><input type="text" name="naziv" maxlength="80" placeholder="Porodična kuća"></label><label class="fld"><span>Mjesto</span><input type="text" name="mjesto" maxlength="60" placeholder="Gradiška"></label><label class="fld"><span>Snaga u kWp</span><input type="text" name="kwp" inputmode="decimal" maxlength="10" placeholder="10,5"></label><label class="fld"><span>Fotografija</span><input type="file" name="slika" accept="image/*" style="padding:12px 0"></label></div><label class="fld"><span>Opis <small>nije obavezno</small></span><textarea name="opis" rows="2" maxlength="400"></textarea></label><div class="dg"><button class="btn">Dodaj na sajt</button></div></form>` +
    D.projekti.map(p => `<article class="kar"><div class="gl"><b>${esc(p.naziv)}</b><span class="m">${esc([p.mjesto, p.kwp && kr(p.kwp) + ' kWp'].filter(Boolean).join(' · '))}</span></div>${p.opis ? `<p>${esc(p.opis)}</p>` : ''}${p.slika ? `<img data-sl="${esc(p.id)}" alt="" hidden>` : ''}<div class="dg"><button class="btn ghost crv" data-pro="${esc(p.id)}">Obriši</button></div></article>`).join('');
  $$('[data-sl]').forEach(async i => { try { const r = await (await fetch(`${API}?a=slika&id=${encodeURIComponent(i.dataset.sl)}`)).json(); if (r.ok) { i.src = r.slika; i.hidden = false; } } catch (e) {} });
  $('#prForma').addEventListener('submit', e => { e.preventDefault(); const f = e.target; radi(f.querySelector('.btn'), async () => { const sl = f.slika.files[0]; D.projekti = (await api('admin_projekat', { projekat: { naziv: f.naziv.value, mjesto: f.mjesto.value, kwp: f.kwp.value, opis: f.opis.value }, slika: sl ? await smanji(sl) : '' })).projekti; projekti(); javi('Projekat je na sajtu.'); }); });
}
/* fotografija sa telefona ima više MB: smanji na 1400 px */
async function smanji(f) { let b; try { b = await createImageBitmap(f); } catch (e) { throw new Error('Ova slika se ne može pročitati. Koristite JPG ili PNG.'); } const m = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * m); c.height = Math.round(b.height * m); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82).split(',')[1]; }

/* ================= FIRMA ================= */
function firma() {
  const P = { naziv: 'Naziv firme', adresa: 'Adresa', email: 'Email na koji stižu potvrđene ponude', telefon: 'Telefon (samo u PDF ponudi)', jib: 'JIB', mb: 'Matični broj', pdv: 'PDV broj', racuni: 'Žiro računi' };
  $('#tijelo').innerHTML = `<h1>Firma</h1><p class="muted">Ovi podaci stoje na sajtu, u mejlovima i u PDF ponudi.</p><form class="kar" id="fForma"><div class="dvije">${Object.keys(P).map(k => `<label class="fld"><span>${P[k]}</span><input type="text" name="${k}" maxlength="160" value="${esc(D.firma[k])}"></label>`).join('')}</div><label class="fld"><span>Tekst „O firmi“</span><textarea name="opis" rows="5" maxlength="1500">${esc(D.firma.opis)}</textarea></label><div class="dg"><button class="btn">Sačuvaj</button></div></form>
  <form class="kar" id="lForma"><b>Promjena lozinke</b><div class="dvije"><label class="fld"><span>Stara lozinka</span><input type="password" name="stara" autocomplete="current-password"></label><label class="fld"><span>Nova lozinka <small>bar 8 znakova</small></span><input type="password" name="nova" autocomplete="new-password"></label></div><div class="dg"><button class="btn">Promijeni lozinku</button></div></form>`;
  $('#fForma').addEventListener('submit', e => { e.preventDefault(); const f = e.target; radi(f.querySelector('.btn'), async () => { D.firma = (await api('admin_firma', { firma: Object.fromEntries(new FormData(f)) })).firma; javi('Podaci su sačuvani.'); }); });
  $('#lForma').addEventListener('submit', e => { e.preventDefault(); const f = e.target; radi(f.querySelector('.btn'), async () => { zapamti((await api('admin_lozinka', { stara: f.stara.value, nova: f.nova.value })).token); f.reset(); javi('Lozinka je promijenjena.'); }); });
}

$('#tijelo').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if (s.novi) { const y = scrollY; C[s.novi].push(s.novi === 'paneli' ? { wp: 0, c: 0, lager: true } : { naziv: 'Inverter', kw: 0, c: 0 }); cijene(); scrollTo(0, y); izmjene(); const p = $$(`[data-p^="${s.novi}."]`); const i = p[p.length - 2]; i.select(); }
  else if (s.brisi) { const y = scrollY, [k, i] = s.brisi.split('.'); if (C[k].length < 2) return javi('Mora ostati bar jedan.', true); C[k].splice(+i, 1); cijene(); scrollTo(0, y); izmjene(); }
  else if (s.pdf) radi(b, async () => {
    const t = atob((await api('admin_pdf', { broj: s.pdf })).pdf), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Uint8Array.from(t, c => c.charCodeAt(0))], { type: 'application/pdf' })); a.download = `Ponuda ${s.pdf}.pdf`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  else if (s.rec) { if (s.r === 'obrisi' && !confirm('Obrisati ovu recenziju? Ne može se vratiti.')) return; radi(b, async () => { D.recenzije = (await api('admin_recenzija', { id: s.rec, radnja: s.r })).recenzije; otvori('recenzije'); }); }
  else if (s.pro) { if (!confirm('Obrisati ovaj projekat sa sajta?')) return; radi(b, async () => { D.projekti = (await api('admin_projekat_obrisi', { id: s.pro })).projekti; projekti(); }); }
});
if (token) ucitaj().catch(e => { prikaziPrijavu(); if (token) $('#pErr').textContent = e.message; }); else prikaziPrijavu();
