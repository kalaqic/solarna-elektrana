import { PANEL, projekcija, povrsina, unutra, pravougaonik, rasporedKrov, rasporedTlo, faktorOrijentacije, strana } from './geo.js';
import { procitajRacun } from './bill.js';
import { zgradeOkolo } from './vt.js';
import { crtez } from './crtez.js';

/* =====================================================================
   PODEŠAVANJA (cijene su primjer – unesi svoje, u KM)
   ===================================================================== */
const CFG = {
  email: 'davidkalabic777@gmail.com',   // ovdje stižu upiti
  telefon: '',                           // opciono, ispisuje se u potvrdi
  drzave: 'ba,rs,hr,me',
  cijenaStruje: 0.20,                    // KM/kWh ako račun nije pročitan
  cijenaProdaje: 0.10,                   // KM/kWh koliko vrijedi prodat višak
  pdv: 0.17,
  panel: 230,                            // KM po panelu 450 W
  inverteri: [
    { kw: 3, faze: 1, c: 1500 }, { kw: 5, faze: 1, c: 1900 }, { kw: 6, faze: 1, c: 2200 },
    { kw: 8, faze: 3, c: 2800 }, { kw: 10, faze: 3, c: 3200 }, { kw: 12, faze: 3, c: 3700 },
    { kw: 15, faze: 3, c: 4300 }, { kw: 20, faze: 3, c: 5200 }, { kw: 25, faze: 3, c: 6100 },
    { kw: 30, faze: 3, c: 7000 }, { kw: 40, faze: 3, c: 8900 }, { kw: 50, faze: 3, c: 10500 }
  ],
  maksKwp: 10.8,                         // najveća elektrana za domaćinstvo (kupac-proizvođač); 24 × 450 W
  dcAc: 1.2,
  konstrukcija: { kosi: 65, ravni: 95, tlo: 130 },  // KM po panelu
  zastita: { osnovno: 450, poKwp: 60 },
  montazaPoKwp: 250,
  dokumentacija: 900,
  // udio godišnje proizvodnje po mjesecima (BiH)
  mjesecno: [.035, .05, .085, .105, .12, .125, .135, .12, .09, .065, .04, .03]
};
/* ===================================================================== */

if (!window.__okvir) main();

function main() {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const body = document.body;
  const fmt = (v, d = 0) => { const s = Math.abs(v).toFixed(d); let [i, f] = s.split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (v < 0 ? '-' : '') + i + (f && +f ? ',' + f.replace(/0+$/, '') : ''); };
  const KM = v => fmt(Math.round(v)) + ' KM';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MJ = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));

  const S = { adresa: '', ll: null, roof: null, tip: 'kosi', swap: false, yard: null, racun: null, godisnje: 0, mjesecno: null, cijena: CFG.cijenaStruje, mode: 'pokri', step: 0, rez: null };

  /* ================= UVOD ================= */
  const LINIJE = [
    'Želite račun za struju od 0 KM?',
    'Ili da višak struje prodajete i od toga zarađujete?',
    'A ne znate koliko elektrana stane na vaš krov, ni koliko košta?'
  ];
  let preskoceno = false;
  const lines = $('#lines');
  const pauza = ms => new Promise(r => setTimeout(r, ms));   // uvod se uvijek odvrti do kraja (osim na „Preskoči“)
  async function uvod() {
    for (const t of LINIJE) {
      if (preskoceno) return;
      const p = document.createElement('p'); p.className = 'line';
      p.innerHTML = t.split(' ').map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ');
      lines.replaceChildren(p);
      await pauza(40); p.classList.add('on');
      await pauza(900 + t.split(' ').length * 70 + 1200);
      if (preskoceno) return;
      p.classList.add('off'); await pauza(480);
    }
    pokaziStart();
  }
  function pokaziStart() {
    preskoceno = true;
    $('#intro').classList.add('done'); $('#start').classList.add('on');
    setTimeout(() => { if (matchMedia('(pointer:fine)').matches) $('#addr').focus(); }, 300);
  }
  $('#skip').addEventListener('click', pokaziStart);
  uvod();

  /* ================= ADRESA ================= */
  async function trazi(q) {
    const ul = $('#rez'); ul.innerHTML = '<li class="msg">Tražim…</li>';
    try {
      const nadji = async t => (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=bs&countrycodes=${CFG.drzave}&q=${encodeURIComponent(t)}`)).json();
      let L = await nadji(q);
      if (!L.length && /,/.test(q)) L = await nadji(q.split(',')[0]);
      if (!L.length) { const bez = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'dj'); if (bez !== q) L = await nadji(bez); }
      if (!L.length) { ul.innerHTML = '<li class="msg">Nismo našli tu adresu. Upišite samo mjesto, pa pronađite kuću na snimku.</li>'; return; }
      ul.innerHTML = L.map((x, i) => { const a = kratko(x), b = x.display_name.split(', ').filter(t => !a.includes(t)); return `<li><button type="button" data-i="${i}">${esc(a)}<small>${esc(b.slice(0, 3).join(', '))}</small></button></li>`; }).join('');
      ul.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const x = L[+b.dataset.i]; izaberi({ lat: +x.lat, lng: +x.lon }, kratko(x), (x.address && x.address.house_number) || x.category === 'building' ? 'house' : x.type); }));
    } catch (e) { ul.innerHTML = '<li class="msg">Pretraga trenutno ne radi. Probajte ponovo za trenutak.</li>'; }
  }
  function kratko(x) { const a = x.address || {}; const u = [a.road || a.hamlet || a.village || a.suburb, a.house_number].filter(Boolean).join(' '); const m = a.city || a.town || a.village || a.municipality || ''; return [u, m].filter(Boolean).filter((v, i, s) => s.indexOf(v) === i).join(', ') || x.display_name.split(',').slice(0, 2).join(','); }
  $('#addrForm').addEventListener('submit', e => { e.preventDefault(); const q = $('#addr').value.trim(); if (q.length > 2) trazi(q); });
  $('#gps').addEventListener('click', () => {
    if (!navigator.geolocation) return;
    $('#rez').innerHTML = '<li class="msg">Tražim vašu lokaciju…</li>';
    navigator.geolocation.getCurrentPosition(async p => {
      const ll = { lat: p.coords.latitude, lng: p.coords.longitude }; let naziv = 'Moja lokacija';
      try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=bs&lat=${ll.lat}&lon=${ll.lng}`); naziv = kratko(await r.json()) || naziv; } catch (e) {}
      $('#rez').innerHTML = ''; izaberi(ll, naziv, 'house');
    }, () => { $('#rez').innerHTML = '<li class="msg">Lokacija nije dostupna. Upišite adresu.</li>'; }, { enableHighAccuracy: true, timeout: 10000 });
  });

  function izaberi(ll, naziv, tip) {
    S.ll = ll; S.adresa = naziv; S.roof = null; S.yard = null; S.kapKrov = 0; S.kapTlo = 0; P = null;
    if (map) { ukloni('roof'); ukloni('yard'); if (lyr.ridge) { map.removeLayer(lyr.ridge); lyr.ridge = null; } lyr.panels.clearLayers(); }
    $('#yardAdd').hidden = false; $('#yardRows').hidden = true;
    $('#whereTxt').textContent = naziv;
    otvoriApp();
    idiNa(1);
    initMap();
    const kuca = /house|building|residential|apartments|detached|yes|semidetached_house|terrace/.test(tip || '');
    map.setView([ll.lat, ll.lng], kuca ? 20 : 17, { animate: false });
    setTimeout(() => {
      map.invalidateSize();
      if (kuca) nadjiKucu(ll, true);
      else { hint('Pronađite svoju kuću na snimku i dodirnite je'); $('#roofNote').textContent = 'Približite snimak i dodirnite krov svoje kuće. Označićemo ga automatski.'; }
    }, 80);
  }
  function otvoriApp() {
    $('#app').hidden = false; requestAnimationFrame(() => $('#app').classList.add('on'));
    $('#intro').classList.add('gone');
  }
  function nazadNaAdresu() {
    $('#intro').classList.remove('gone'); $('#app').classList.remove('on');
    setTimeout(() => { $('#app').hidden = true; }, 500);
    S.step = 0;
  }
  $('#where').addEventListener('click', () => { history.pushState({ s: 0 }, ''); nazadNaAdresu(); });

  /* ================= MAPA ================= */
  let map = null, P = null, lyr = {};
  function initMap() {
    if (map) return;
    map = L.map('map', { zoomControl: false, preferCanvas: true, maxZoom: 21, zoomSnap: .5, tap: false });
    const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
    const sat = L.tileLayer(ESRI + '/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 18, attribution: 'Snimak © Esri' }).addTo(map);
    // Esri na nekim mjestima ima oštrije snimke (z19/z20). Provjeri za trenutni kraj i koristi najbolji koji postoji.
    let nzKljuc = '';
    const plocica = (ll, z) => {
      const n = 2 ** z, r = ll.lat * Math.PI / 180;
      return [Math.floor((ll.lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)];
    };
    async function najboljiSnimak() {
      if (map.getZoom() < 16) return;
      const c = map.getCenter(), k = plocica(c, 15).join('/');
      if (k === nzKljuc) return;
      nzKljuc = k;
      let z = 18;
      for (const t of [20, 19]) {
        const [x, y] = plocica(c, t);
        try {
          const j = await fetch(`${ESRI}/tilemap/${t}/${y}/${x}/1/1`).then(r => r.json());
          if (j && j.data && j.data[0]) { z = t; break; }
        } catch (e) { break; }
      }
      if (k === nzKljuc && sat.options.maxNativeZoom !== z) { map.removeLayer(sat); sat.options.maxNativeZoom = z; sat.addTo(map); }
    }
    map.on('moveend', najboljiSnimak);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    lyr.panels = L.layerGroup().addTo(map);
    map.on('click', e => { if (S.step === 1) klikNaMapu(e.latlng); });
    new ResizeObserver(() => map.invalidateSize({ pan: false })).observe($('#map'));
  }
  const proj = () => (P ||= projekcija(S.ll.lat, S.ll.lng));
  const uXY = Q => Q.map(proj().xy);
  const uLL = Q => Q.map(proj().ll);
  const hint = t => { $('#maphint').textContent = t || ''; };

  async function nadjiKucu(ll, prvi) {
    hint('Tražim vašu kuću na snimku…');
    let Q = null;
    try { Q = await zgradaOSM(ll); } catch (e) { Q = null; }
    if (!Q) {
      const c = proj().xy(ll), w = 5.5, h = 4.5;
      Q = uLL([{ x: c.x - w, y: c.y - h }, { x: c.x + w, y: c.y - h }, { x: c.x + w, y: c.y + h }, { x: c.x - w, y: c.y + h }]);
      hint(prvi ? 'Postavite krugove na uglove svog krova' : 'Povucite krugove na uglove krova');
    } else hint('Provjerite da se oznaka poklapa sa krovom');
    S.roof = Q; crtajKrov(); racunajKrov();
    map.fitBounds(L.latLngBounds(Q.map(p => [p.lat, p.lng])).pad(1.4), { maxZoom: 20, animate: true });
    setTimeout(() => hint(''), 4500);
  }
  async function zgradaOSM(ll) {
    // 1) OSM obrisi iz vektorskih pločica (brzo, keširano na CDN-u)
    let poligoni = null;
    try { poligoni = await Promise.race([zgradeOkolo(ll.lat, ll.lng), new Promise((_, r) => setTimeout(() => r(new Error('rok')), 6000))]); }
    catch (e) {
      // 2) rezerva: Overpass
      try {
        const q = `[out:json][timeout:10];way["building"](around:40,${ll.lat},${ll.lng});out geom;`;
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        clearTimeout(t); const j = await r.json();
        poligoni = (j.elements || []).filter(e => e.geometry).map(e => e.geometry.map(g => ({ lat: g.lat, lng: g.lon })));
      } catch (e2) { return null; }
    }
    const c = proj().xy(ll);
    const zg = poligoni.filter(g => g.length >= 4).map(g => {
      const pts = g.map(proj().xy);
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      return { pts, in: unutra(c, pts), d: Math.hypot(cx - c.x, cy - c.y), a: povrsina(pts) };
    }).filter(z => z.a > 25 && z.a < 2500 && z.d < 120);
    if (!zg.length) return null;
    const z = zg.filter(z => z.in).sort((a, b) => a.a - b.a)[0] || zg.sort((a, b) => a.d - b.d)[0];
    if (!z.in && z.d > 25) return null;
    return uLL(pravougaonik(z.pts));
  }
  function klikNaMapu(ll) {
    $('#roofNote').textContent = 'Povucite bijele krugove na uglove svog krova. Ako nije označena vaša kuća, dodirnite je na snimku.';
    if (S.roof && unutra(proj().xy(ll), uXY(S.roof))) return;
    if (S.yard && unutra(proj().xy(ll), uXY(S.yard))) return;
    nadjiKucu(ll, false);
  }

  /* četvorougao sa 4 okrugla ugla */
  function cetvorougao(kljuc, boja) {
    const Q = S[kljuc];
    const o = lyr[kljuc] ||= { poly: null, h: [], tag: null };
    if (!o.poly) {
      o.poly = L.polygon(Q, { color: boja, weight: 2, fillColor: boja, fillOpacity: .14, interactive: false }).addTo(map);
      o.h = Q.map((p, i) => {
        const m = L.marker(p, { draggable: true, icon: L.divIcon({ className: 'hnd' + (kljuc === 'yard' ? ' yd' : ''), html: '<i></i>', iconSize: [44, 44], iconAnchor: [22, 22] }), keyboard: false, autoPan: true }).addTo(map);
        let raf = 0;
        m.on('drag', () => { S[kljuc][i] = m.getLatLng(); o.poly.setLatLngs(S[kljuc]); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => kljuc === 'roof' ? racunajKrov() : racunajDvoriste()); });
        m.on('dragend', () => kljuc === 'roof' ? racunajKrov() : racunajDvoriste());
        return m;
      });
      o.tag = L.tooltip({ permanent: true, direction: 'top', offset: [0, -10], className: 'tag' + (kljuc === 'yard' ? ' gr' : ''), interactive: false });
    } else {
      o.poly.setLatLngs(Q); o.h.forEach((m, i) => m.setLatLng(Q[i]));
    }
    return o;
  }
  function ukloni(kljuc) { const o = lyr[kljuc]; if (!o) return; o.poly && map.removeLayer(o.poly); o.h.forEach(m => map.removeLayer(m)); o.tag && map.removeLayer(o.tag); delete lyr[kljuc]; }
  function rucke(vidljive) { ['roof', 'yard'].forEach(k => lyr[k] && lyr[k].h.forEach(m => vidljive ? m.addTo(map) : map.removeLayer(m))); }
  function centar(Q) { const c = Q.reduce((s, p) => ({ lat: s.lat + p.lat / Q.length, lng: s.lng + p.lng / Q.length }), { lat: 0, lng: 0 }); return c; }
  function tag(kljuc, html) { const o = lyr[kljuc]; if (!o) return; const Q = S[kljuc], vrh = Q.reduce((a, p) => p.lat > a.lat ? p : a, Q[0]); o.tag.setLatLng({ lat: vrh.lat, lng: centar(Q).lng }).setContent(html); if (!map.hasLayer(o.tag)) o.tag.addTo(map); }

  function crtajKrov() { cetvorougao('roof', '#ffffff'); if (S.yard) cetvorougao('yard', '#34c759'); }

  /* ================= KROV ================= */
  function racunajKrov() {
    if (!S.roof) return;
    const Q = uXY(S.roof), a = povrsina(Q), r = rasporedKrov(Q, S.tip, S.swap);
    const cap = r.lica.reduce((s, l) => s + l.p.length, 0), best = r.lica[0];
    S.kapKrov = cap;
    $('#roofArea').textContent = fmt(a) + ' m²';
    $('#roofCap').textContent = cap;
    $('#roofDir').textContent = best ? strana(best.az) + (r.lica[1] && r.lica[1].p.length ? ' i ' + strana(r.lica[1].az) : '') : '–';
    $('#roofSurf').textContent = fmt(S.tip === 'kosi' ? a / Math.cos(30 * Math.PI / 180) : a) + ' m²' + (S.tip === 'kosi' ? ' (nagib 30°)' : '');
    $('#swapRow').hidden = S.tip !== 'kosi';
    tag('roof', `<i></i>Krov · ${fmt(a)} m²`);
    // sljeme kao isprekidana linija
    if (lyr.ridge) map.removeLayer(lyr.ridge);
    if (S.tip === 'kosi') {
      const u = r.u, v = { x: -u.y, y: u.x }, V = Q.map(p => p.x * v.x + p.y * v.y), U = Q.map(p => p.x * u.x + p.y * u.y);
      const vm = (Math.min(...V) + Math.max(...V)) / 2, a0 = Math.min(...U) + .3, a1 = Math.max(...U) - .3;
      const pt = s => proj().ll({ x: u.x * s + v.x * vm, y: u.y * s + v.y * vm });
      // sljeme: klik na liniju (ili dugme na sredini) okreće smjer krova
      const A = pt(a0), B = pt(a1), M = pt((a0 + a1) / 2);
      lyr.ridge = L.layerGroup([
        L.polyline([A, B], { color: '#fff', weight: 2, dashArray: '6 5', interactive: false }),
        L.polyline([A, B], { color: '#fff', weight: 26, opacity: 0, bubblingMouseEvents: false }).on('click', okreniSljeme),
        L.marker(M, { icon: L.divIcon({ className: 'rbtn', html: '<i><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6.5h9.5L10 4M13 9.5H3.5L6 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i>', iconSize: [36, 36] }), title: 'Okreni smjer sljemena', keyboard: true, bubblingMouseEvents: false }).on('click', okreniSljeme)
      ]).addTo(map);
    }
  }
  function racunajDvoriste() {
    if (!S.yard) return;
    const Q = uXY(S.yard), a = povrsina(Q), n = rasporedTlo(Q).lica[0].p.length;
    S.kapTlo = n;
    $('#yardArea').textContent = fmt(a) + ' m²'; $('#yardCap').textContent = n;
    tag('yard', `<i></i>Dvorište · ${fmt(a)} m²`);
  }
  $$('input[name="Tip krova"]').forEach(r => r.addEventListener('change', () => { S.tip = r.value; racunajKrov(); }));
  function okreniSljeme(e) {
    if (e && e.originalEvent) L.DomEvent.stop(e.originalEvent);
    S.swap = !S.swap; racunajKrov();
    if (S.step === 3) prikaziRezultat();
  }
  $('#swap').addEventListener('click', () => okreniSljeme());
  $('#yardAdd').addEventListener('click', () => {
    const Q = uXY(S.roof), x0 = Math.min(...Q.map(p => p.x)), x1 = Math.max(...Q.map(p => p.x)), y0 = Math.min(...Q.map(p => p.y));
    const cx = (x0 + x1) / 2, top = y0 - 3, w = 7, h = 9;
    S.yard = uLL([{ x: cx - w, y: top - h }, { x: cx + w, y: top - h }, { x: cx + w, y: top }, { x: cx - w, y: top }]);
    cetvorougao('yard', '#34c759'); racunajDvoriste();
    $('#yardAdd').hidden = true; $('#yardRows').hidden = false;
    map.fitBounds(L.latLngBounds([...S.roof, ...S.yard].map(p => [p.lat, p.lng])).pad(.3), { maxZoom: 20 });
    hint('Povucite zelene krugove na uglove dvorišta'); setTimeout(() => hint(''), 4000);
  });
  $('#yardDel').addEventListener('click', () => { ukloni('yard'); S.yard = null; S.kapTlo = 0; $('#yardAdd').hidden = false; $('#yardRows').hidden = true; });

  /* ================= RAČUN ================= */
  let pdfLib = null;
  async function pdfjs() {
    if (pdfLib) return pdfLib;
    try {
      pdfLib = await import('./vendor/pdf.min.mjs');
      pdfLib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
    } catch (e) {
      pdfLib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/legacy/build/pdf.min.mjs');
      pdfLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/legacy/build/pdf.worker.min.mjs';
    }
    return pdfLib;
  }
  $('#racun').addEventListener('change', async () => {
    const f = $('#racun').files[0]; if (!f) return;
    $('#drop').classList.add('has');
    $('#dropTxt').innerHTML = `<b>${esc(f.name)}</b><small>${fmt(f.size / 1048576, 1)} MB · dodirnite za drugi fajl</small>`;
    $('#err').textContent = '';
    const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!pdf) { $('#billOut').hidden = true; rucno('Sliku računa ne možemo pročitati automatski. Upišite potrošnju sa računa, a sliku šaljemo uz upit.'); return; }
    $('#reading').hidden = false; $('#readTxt').textContent = 'Čitam račun…'; $('#billOut').hidden = true;
    try {
      const lib = await pdfjs();
      const r = await procitajRacun(f, lib);
      $('#reading').hidden = true;
      if (!r.ok) { rucno('Na ovom računu nismo pronašli potrošnju. Upišite je ručno.'); return; }
      S.racun = r; S.godisnje = r.godisnje; if (r.cijena && r.cijena > .05 && r.cijena < 1) S.cijena = r.cijena;
      S.mjesecno = kalendar(r);
      prikaziRacun(r);
    } catch (e) { console.error(e); $('#reading').hidden = true; rucno('Ovaj PDF nismo uspjeli pročitati. Upišite potrošnju ručno.'); }
  });
  function kalendar(r) {
    // potrošnja po mjesecima u kalendaru (jan…dec): zadnjih 11 sa grafikona + tekući mjesec
    if (!r.mjeseci || r.mjeseci.length < 11 || !r.period) return null;
    const out = new Array(12).fill(null), kraj = r.period.mjesec - 1;
    r.mjeseci.forEach((v, j) => { out[((kraj - (r.mjeseci.length - j)) % 12 + 12) % 12] = v; });
    if (r.trenutni) out[kraj] = r.trenutni;
    return out;
  }
  function prikaziRacun(r) {
    $('#billOut').hidden = false; $('#manual').hidden = true; $('#manualBtn').hidden = false; $('#manualBtn').textContent = 'Ispravi potrošnju ručno';
    $('#billOut').querySelectorAll('.head,.bars,.rows').forEach(e => e.hidden = false);
    $('#avg').textContent = fmt(S.godisnje / 12) + ' kWh';
    $('#year').textContent = fmt(S.godisnje) + ' kWh';
    $('#price').textContent = fmt(S.cijena, 2) + ' KM/kWh';
    $('#billSrc').textContent = [r.period ? `${String(r.period.mjesec).padStart(2, '0')}/${r.period.godina}` : '', r.izvor].filter(Boolean).join(' · ') || 'PDF';
    const vr = r.mjeseci.length ? [...r.mjeseci.slice(-11), r.trenutni || 0] : [];
    const ozn = r.mjeseci.length ? [...(r.oznake || []).slice(-11), r.period ? MJ[r.period.mjesec - 1] : ''] : [];
    const mx = Math.max(1, ...vr);
    $('#billBars').innerHTML = vr.map((v, i) => `<div class="b${i === vr.length - 1 ? ' cur' : ''}" title="${fmt(v)} kWh"><i style="height:${Math.max(2, v / mx * 100)}%;--i:${i}"></i><em>${esc(ozn[i] || '')}</em></div>`).join('');
    $('#billBars').hidden = !vr.length;
    $('#billNote').hidden = !r.napomena; $('#billNote').textContent = r.napomena || '';
    $('#mAvg').value = Math.round(S.godisnje / 12); $('#mPrice').value = S.cijena.toFixed(2);
  }
  function rucno(poruka) {
    $('#manual').hidden = false; $('#manualBtn').hidden = true;
    const n = $('#billNote'); if (poruka) { $('#billOut').hidden = false; $('#billOut').querySelectorAll('.head,.bars,.rows').forEach(e => e.hidden = true); n.hidden = false; n.textContent = poruka; }
    if (!$('#mPrice').value) $('#mPrice').value = CFG.cijenaStruje.toFixed(2);
    setTimeout(() => $('#mAvg').focus(), 50);
  }
  $('#manualBtn').addEventListener('click', () => rucno(''));
  ['#mAvg', '#mPrice'].forEach(s => $(s).addEventListener('input', () => {
    const a = parseFloat($('#mAvg').value.replace(',', '.')), c = parseFloat($('#mPrice').value.replace(',', '.'));
    if (a > 0) { S.godisnje = a * 12; if (S.racun && S.racun.ok && Math.abs(a * 12 - S.racun.godisnje) > 12) S.mjesecno = null; }
    if (c > 0 && c < 2) S.cijena = c;
    if (!$('#billOut').querySelector('.head').hidden) { $('#avg').textContent = fmt(S.godisnje / 12) + ' kWh'; $('#year').textContent = fmt(S.godisnje) + ' kWh'; $('#price').textContent = fmt(S.cijena, 2) + ' KM/kWh'; }
  }));

  /* ================= PRORAČUN ================= */
  function prinos(lat) { return Math.max(1150, Math.min(1450, 1350 - 40 * (lat - 43))); }
  function izracunaj() {
    const Y0 = prinos(S.ll.lat), kWp1 = PANEL.wp / 1000;
    const rk = rasporedKrov(uXY(S.roof), S.tip, S.swap), tiltF = S.tip === 'ravni' ? .95 : 1;
    const kand = [];
    // redoslijed: južna/bočna strana krova, pa dvorište, pa sjeverna strana krova
    rk.lica.forEach((l, li) => l.p.forEach(p => kand.push({ C: p.C, r: p.r, li, e: kWp1 * Y0 * faktorOrijentacije(l.dev) * tiltF, gdje: S.tip, az: l.az, pr: l.sjever ? 2 : 0 })));
    if (S.yard) rasporedTlo(uXY(S.yard)).lica[0].p.forEach(p => kand.push({ C: p.C, r: p.r, li: -1, e: kWp1 * Y0, gdje: 'tlo', az: 180, pr: 1 }));
    kand.sort((a, b) => a.pr - b.pr);
    const nMax = Math.max(1, Math.floor(CFG.maksKwp / kWp1 + 1e-9)), dost = Math.min(kand.length, nMax);
    const E = S.godisnje, kapE = kand.slice(0, dost).reduce((s, k) => s + k.e, 0);
    let n = dost;
    if (S.mode === 'pokri') { let s = 0; n = 0; while (n < dost && s < E) s += kand[n++].e; n = Math.max(Math.min(6, dost), n); }
    const sel = kand.slice(0, n), kwp = n * kWp1, prod = sel.reduce((s, k) => s + k.e, 0);
    const ograniceno = kand.length > nMax && n === nMax, nSjever = sel.filter(k => k.pr === 2).length;
    const nTlo = sel.filter(k => k.gdje === 'tlo').length, nKrov = n - nTlo;
    const inv = CFG.inverteri.find(i => i.kw * CFG.dcAc >= kwp) || CFG.inverteri[CFG.inverteri.length - 1];
    const st = [
      { o: `Fotonaponski panel ${PANEL.wp} W`, k: n, j: 'kom', c: CFG.panel },
      { o: `Inverter ${inv.kw} kW, ${inv.faze === 1 ? 'monofazni' : 'trofazni'}`, k: 1, j: 'kom', c: inv.c },
      nKrov ? { o: `Konstrukcija za ${S.tip === 'kosi' ? 'kosi' : 'ravni'} krov`, k: nKrov, j: 'kom', c: CFG.konstrukcija[S.tip] } : null,
      nTlo ? { o: 'Konstrukcija na tlu (dvorište)', k: nTlo, j: 'kom', c: CFG.konstrukcija.tlo } : null,
      { o: 'Kablovi, zaštita i razvodni ormar', k: 1, j: 'kpl', c: Math.round(CFG.zastita.osnovno + CFG.zastita.poKwp * kwp) },
      { o: 'Montaža i puštanje u rad', k: +kwp.toFixed(2), j: 'kWp', c: CFG.montazaPoKwp },
      { o: 'Projekat i priključenje na mrežu', k: 1, j: 'kpl', c: CFG.dokumentacija }
    ].filter(Boolean).map(x => ({ ...x, i: Math.round(x.k * x.c) }));
    const neto = st.reduce((s, x) => s + x.i, 0), uk = neto * (1 + CFG.pdv);
    const vlastito = Math.min(prod, E), visak = Math.max(0, prod - E);
    const usteda = vlastito * S.cijena, prodaja = visak * CFG.cijenaProdaje;
    return { kand, sel, n, kwp, prod, E, kapE, inv, st, neto, uk, usteda, prodaja, visak, pokriva: E ? prod / E : 0, povrat: (usteda + prodaja) > 0 ? uk / (usteda + prodaja) : 0, Y0, nTlo, rk, ograniceno, nSjever };
  }
  function crtajPanele(R) {
    lyr.panels.clearLayers();
    const stil = { color: '#9fb2cf', weight: .6, fillColor: '#16243d', fillOpacity: .95, interactive: false };
    R.sel.forEach((k, i) => {
      const pol = L.polygon(uLL(k.C).map(p => [p.lat, p.lng]), stil);
      if (reduced || R.sel.length > 140) pol.addTo(lyr.panels);
      else setTimeout(() => { if (S.rez === R) pol.addTo(lyr.panels); }, 120 + i * 18);
    });
    tag('roof', R.nTlo ? `<i></i>${R.n - R.nTlo} na krovu` : `<i></i>${R.n} panela · ${fmt(R.kwp, 1)} kWp`);
    if (S.yard) tag('yard', `<i></i>${R.nTlo} na tlu`);
  }
  function prikaziRezultat() {
    const R = izracunaj(); S.rez = R;
    const viseOdPotrebe = R.kapE > R.E * 1.08;
    $('#modeSeg').hidden = !viseOdPotrebe;
    if (!viseOdPotrebe && S.mode === 'max') S.mode = 'pokri';
    $('#kwp').textContent = fmt(R.kwp, 1) + ' kWp';
    const pct = Math.round(R.pokriva * 100);
    $('#cov').textContent = Math.min(pct, 999) + '%';
    $('#cov').className = 'mid ' + (pct >= 95 ? 'ok' : 'warn');
    const maks = fmt(CFG.maksKwp, 1) + ' kWp';
    let nota = !R.kand.length ? 'Na označenu površinu ne stane nijedan panel. Vratite se i povećajte oznaku krova ili dodajte dvorište.'
      : pct < 95 ? (R.ograniceno ? `Elektrana je ograničena na ${maks}, koliko najviše smije imati domaćinstvo, i pokriva ${pct}% vaše potrošnje.`
        : `Na krov stane ${R.kand.length} ${panela(R.kand.length)}, što pokriva ${pct}% vaše potrošnje.${S.yard ? '' : ' Dodajte dvorište da pokrijete više.'}`)
      : S.mode === 'max' ? `Sav raspoloživi prostor${R.ograniceno ? ` do ${maks}, koliko najviše smije imati domaćinstvo` : ''}: ${fmt(R.visak)} kWh godišnje viška ide u mrežu na prodaju.` : `Elektrana pravljena tačno po vašoj potrošnji.`;
    if (R.nSjever) nota += ` ${R.nSjever} ${panela(R.nSjever)} ${R.nSjever % 10 >= 2 && R.nSjever % 10 <= 4 && (R.nSjever % 100 < 12 || R.nSjever % 100 > 14) ? 'su' : 'je'} na sjevernoj strani krova, koja daje oko 40% manje struje od južne.`;
    $('#sysNote').textContent = nota;
    $('#rPan').textContent = `${R.n} × ${PANEL.wp} W`;
    $('#rInv').textContent = `${R.inv.kw} kW`;
    $('#rProd').textContent = fmt(R.prod) + ' kWh';
    $('#rCons').textContent = fmt(R.E) + ' kWh';
    $('#rSave').textContent = KM(R.usteda);
    $('#rSellRow').hidden = R.visak < 50; $('#rSell').textContent = `${KM(R.prodaja)} (${fmt(R.visak)} kWh)`;
    $('#rCost').textContent = KM(R.uk);
    $('#rPay').textContent = R.povrat ? '~' + fmt(R.povrat, 1) + ' god.' : '–';
    // mjesečni grafikon
    const pot = S.mjesecno || new Array(12).fill(R.E / 12);
    const pro = CFG.mjesecno.map(f => f * R.prod), mx = Math.max(1, ...pot.map(v => v || 0), ...pro);
    $('#moBars').innerHTML = MJ.map((m, i) => `<div class="b"><i style="height:${Math.max(2, (pot[i] || 0) / mx * 100)}%;--i:${i}"></i><i class="p" style="height:${Math.max(2, pro[i] / mx * 100)}%;--i:${i}"></i><em>${m}</em></div>`).join('');
    $('#items').innerHTML = `<table>${R.st.map(x => `<tr><td>${esc(x.o)}<br><small>${fmt(x.k, 2)} ${x.j} × ${KM(x.c)}</small></td><td>${KM(x.i)}</td></tr>`).join('')}
      <tr class="s"><td>Ukupno bez PDV-a</td><td>${KM(R.neto)}</td></tr><tr><td>PDV ${Math.round(CFG.pdv * 100)}%</td><td>${KM(R.uk - R.neto)}</td></tr><tr class="s"><td>Ukupno sa PDV-om</td><td>${KM(R.uk)}</td></tr></table>`;
    crtajPanele(R);
    nacrtaj(R);
  }
  function panela(n) { const j = n % 10, d = n % 100; return j === 1 && d !== 11 ? 'panel' : 'panela'; }

  /* ================= TEHNIČKI CRTEŽ ================= */
  let crtezSvg = '';
  function nacrtaj(R) {
    crtezSvg = crtez({
      roof: uXY(S.roof), tip: S.tip, rk: R.rk, yard: S.yard ? uXY(S.yard) : null,
      paneli: R.sel.map(k => ({ C: k.C, li: k.li, r: k.r })),
      adresa: S.adresa, n: R.n, kwp: R.kwp, inv: R.inv, nTlo: R.nTlo
    });
    $('#crtez').innerHTML = crtezSvg;
    $('#crtezBlok').hidden = !R.n;
  }
  const ov = $('#crtezOv'), ovIn = $('#crtezIn');
  let zum = 1;
  function zumiraj(z, cx, cy) {
    const sv = ovIn.querySelector('svg'); if (!sv) return;
    const st = ovIn.getBoundingClientRect(), x = cx ?? st.width / 2, y = cy ?? st.height / 2;
    const fx = (ovIn.scrollLeft + x) / sv.clientWidth, fy = (ovIn.scrollTop + y) / sv.clientHeight;
    zum = Math.max(1, Math.min(5, z));
    sv.style.width = (osnova() * zum) + 'px';
    ovIn.scrollLeft = fx * sv.clientWidth - x; ovIn.scrollTop = fy * sv.clientHeight - y;
  }
  const osnova = () => Math.min(ovIn.clientWidth - 24, 1100);
  function otvoriCrtez() {
    ovIn.innerHTML = crtezSvg.replaceAll('srafura', 'srafuraOv'); ov.hidden = false; body.classList.add('ovon');
    zum = innerWidth < 700 ? 1.9 : 1; zumiraj(zum); ovIn.scrollLeft = 0; ovIn.scrollTop = 0;
    history.pushState({ s: S.step, ov: 1 }, '');
  }
  function zatvoriCrtez() { ov.hidden = true; body.classList.remove('ovon'); ovIn.innerHTML = ''; }
  $('#crtez').addEventListener('click', otvoriCrtez);
  $('#crtezOtvori').addEventListener('click', otvoriCrtez);
  $('#crtezX').addEventListener('click', () => history.back());
  $('#zPlus').addEventListener('click', () => zumiraj(zum * 1.4));
  $('#zMinus').addEventListener('click', () => zumiraj(zum / 1.4));
  let pinch = null;
  ovIn.addEventListener('touchstart', e => { if (e.touches.length === 2) { const [a, b] = e.touches; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zum }; } }, { passive: true });
  ovIn.addEventListener('touchmove', e => {
    if (!pinch || e.touches.length !== 2) return; e.preventDefault();
    const [a, b] = e.touches, r = ovIn.getBoundingClientRect();
    zumiraj(pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
  }, { passive: false });
  ovIn.addEventListener('touchend', () => { pinch = null; });
  ovIn.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = ovIn.getBoundingClientRect(); zumiraj(zum * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  $('#crtezPng').addEventListener('click', () => {
    const sv = new DOMParser().parseFromString(crtezSvg, 'image/svg+xml').documentElement;
    const vb = sv.getAttribute('viewBox').split(' ').map(Number), px = 12;   // 12 px po mm ≈ 300 dpi
    const img = new Image(), url = URL.createObjectURL(new Blob([crtezSvg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = Math.round(vb[2] * px); c.height = Math.round(vb[3] * px);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'crtez-solarne-elektrane.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
    };
    img.src = url;
  });
  $$('input[name="mode"]').forEach(r => r.addEventListener('change', () => { S.mode = r.value; prikaziRezultat(); }));

  /* ================= KORACI ================= */
  const NASLOV = { 1: 'Krov', 2: 'Račun za struju', 3: 'Vaša elektrana', 4: 'Poslano' };
  const DUGME = { 1: 'Dalje', 2: 'Izračunaj elektranu', 3: 'Pošalji upit' };
  function idiNa(k, push = true) {
    if (k === 0) { nazadNaAdresu(); return; }
    if (S.step === 0) otvoriApp();
    S.step = k;
    body.className = 's' + k;
    $$('.step').forEach(s => s.hidden = +s.dataset.s !== k);
    $('#title').textContent = NASLOV[k];
    $('#stepno').textContent = Math.min(k + 1, 4) + '/4';
    $('#progBar').style.width = (Math.min(k + 1, 4) / 4 * 100) + '%';
    $('#next').textContent = DUGME[k] || ''; $('#foot').hidden = k === 4; $('#err').textContent = '';
    $('#back').hidden = k === 4;
    $('#scroll').scrollTop = 0; window.scrollTo(0, 0);
    if (map) {
      rucke(k === 1);
      // na telefonu, kad mapa samo prikazuje rezultat, prst po mapi skroluje stranicu
      const samoPrikaz = k !== 1 && matchMedia('(max-width:899px)').matches;
      ['dragging', 'touchZoom'].forEach(h => samoPrikaz ? map[h].disable() : map[h].enable());
      if (k !== 3 && k !== 4) lyr.panels.clearLayers();
      if (k === 1 && S.roof) { racunajKrov(); racunajDvoriste(); }
      setTimeout(() => {
        map.invalidateSize();
        if ((k === 3 || k === 4) && S.roof) map.fitBounds(L.latLngBounds([...S.roof, ...(S.yard || [])].map(p => [p.lat, p.lng])).pad(.15), { maxZoom: 20.5 });
      }, 520);
    }
    if (k === 3) prikaziRezultat();
    if (push) history.pushState({ s: k }, '');
  }
  history.replaceState({ s: 0 }, '');
  addEventListener('popstate', e => { if (!ov.hidden) { zatvoriCrtez(); return; } const s = e.state ? e.state.s : 0; if (s === 4 || S.step === 4) { history.pushState({ s: S.step }, ''); return; } idiNa(s, false); });
  $('#back').addEventListener('click', () => history.back());

  $('#next').addEventListener('click', () => {
    const err = $('#err');
    if (S.step === 1) {
      if (!S.roof) { err.textContent = 'Označite svoj krov na snimku.'; return; }
      if ((S.kapKrov || 0) + (S.kapTlo || 0) < 1) { err.textContent = 'Na označenu površinu ne stane nijedan panel. Raširite oznaku do uglova krova.'; return; }
      idiNa(2);
    } else if (S.step === 2) {
      if (!S.godisnje) { err.textContent = $('#manual').hidden ? 'Priložite račun za struju ili upišite potrošnju ručno.' : 'Upišite prosječnu mjesečnu potrošnju u kWh.'; return; }
      idiNa(3);
    } else if (S.step === 3) posalji();
  });

  /* ================= SLANJE ================= */
  let cekanje = 0;
  function posalji() {
    const err = $('#err'), ime = $('#ime').value.trim(), tel = $('#tel').value.trim(), mail = $('#email').value.trim();
    if (ime.length < 3) { err.textContent = 'Upišite ime i prezime.'; $('#ime').focus(); return; }
    if (tel.replace(/\D/g, '').length < 6) { err.textContent = 'Upišite broj telefona.'; $('#tel').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { err.textContent = 'Upišite ispravan email.'; $('#email').focus(); return; }
    if (!/^https?:$/.test(location.protocol)) { err.textContent = 'Slanje radi tek kad je sajt postavljen na internet.'; return; }
    const R = S.rez, ll = S.ll, kor = Q => Q ? Q.map(p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join(' ; ') : 'nije označeno';
    const set = (id, v) => { $('#' + id).value = v; };
    set('h_adr', S.adresa);
    set('h_map', `https://www.google.com/maps?q=${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}&t=k`);
    set('h_roof', kor(S.roof)); set('h_yard', kor(S.yard));
    set('h_area', `krov ${fmt(povrsina(uXY(S.roof)))} m² (${S.tip === 'kosi' ? 'kosi' : 'ravni'})` + (S.yard ? `, dvorište ${fmt(povrsina(uXY(S.yard)))} m²` : ''));
    set('h_cons', `${fmt(R.E)} kWh godišnje (${fmt(R.E / 12)} kWh/mj), cijena ${fmt(S.cijena, 2)} KM/kWh` + (S.mjesecno ? ' · po mjesecima: ' + MJ.map((m, i) => `${m} ${S.mjesecno[i] ?? '-'}`).join(', ') : '') + (S.racun ? ` · izvor: račun ${S.racun.izvor || ''}` : ' · upisano ručno'));
    set('h_sys', `${fmt(R.kwp, 2)} kWp, ${R.n} × ${PANEL.wp} W (${R.n - R.nTlo} krov, ${R.nTlo} tlo), inverter ${R.inv.kw} kW, varijanta: ${S.mode === 'max' ? 'sav prostor' : 'pokrij potrošnju'}`);
    set('h_eco', `proizvodnja ${fmt(R.prod)} kWh/god, pokriva ${Math.round(R.pokriva * 100)}%, ušteda ${KM(R.usteda)}/god, prodaja viška ${KM(R.prodaja)}/god, povrat ~${fmt(R.povrat, 1)} god.`);
    set('h_cost', `${KM(R.uk)} sa PDV-om (${KM(R.neto)} + PDV)`);
    set('h_items', R.st.map(x => `${x.o}: ${fmt(x.k, 2)} ${x.j} × ${KM(x.c)} = ${KM(x.i)}`).join('\n'));
    set('h_subj', `Upit za solarnu elektranu – ${ime}, ${fmt(R.kwp, 1)} kWp, ${S.adresa}`);
    set('h_next', location.origin + location.pathname + '?poslano=1');
    set('h_auto', `Poštovani/a ${ime}, hvala na upitu za solarnu elektranu ${fmt(R.kwp, 1)} kWp (${R.n} panela) za adresu ${S.adresa}. Procijenjena investicija je ${KM(R.uk)} sa PDV-om. Javićemo vam se uskoro radi izlaska na teren.`);
    err.textContent = ''; $('#salje').hidden = false;
    const f = $('#f'); f.action = 'https://formsubmit.co/' + encodeURIComponent(CFG.email); f.target = 'slanje';
    const fail = () => { clearTimeout(cekanje); if (S.step === 4) return; $('#salje').hidden = true; err.innerHTML = 'Nismo dobili potvrdu da je upit stigao. <button type="button" class="link sm" id="ponovo">Pošalji ponovo</button>'; $('#ponovo').onclick = () => { $('#salje').hidden = false; f.target = '_self'; f.submit(); }; };
    cekanje = setTimeout(fail, 45000);
    $('#slanje').onload = () => { setTimeout(() => { if (S.step !== 4) fail(); }, 2500); };
    f.submit();
  }
  addEventListener('message', e => { if (e.origin === location.origin && e.data === 'solar-poslano') gotovo(); });
  function gotovo() { clearTimeout(cekanje); $('#salje').hidden = true; idiNa(4); }
  $('#f').addEventListener('submit', e => e.preventDefault());
  $('#f').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });

  if (new URLSearchParams(location.search).get('poslano') === '1') {
    history.replaceState(null, '', location.pathname);
    pokaziStart(); $('#start').querySelector('h1').textContent = 'Hvala, upit je poslan.';
    $('#start').querySelector('.muted').textContent = 'Javićemo vam se uskoro. Možete izračunati i za drugu adresu.';
  }
}
