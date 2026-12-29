import { projekcija, povrsina, unutra, udaljenostDoIvice, pravougaonik, rasporedKrov, strana, NAGIB } from './geo.js';
import { procitajRacun } from './bill.js';
import { zgradeOkolo } from './vt.js';
import { snimak, pomak, dotjeraj, uklopi, nadjiKrov } from './poravnaj.js';
import { crtez } from './crtez.js';
import { izracunaj, kapacitet, MJESECNO } from './obracun.js';
import { TABELA } from './pocetna-tabela.js';
import { API } from './config.js';
import { $, $$, esc, firma, api, javno, turnstile, upisiFirmu, pokaziMejl } from './veza.js';

/* Cijene, paneli na lageru i podaci o firmi mijenjaju se u admin panelu (admin.html). */
const CFG = { drzave: 'ba,rs,hr,me', cijenaStruje: 0.20 };

main();

function main() {
  const body = document.body;
  const fmt = (v, d = 0) => { const s = Math.abs(v).toFixed(d); let [i, f] = s.split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (v < 0 ? '-' : '') + i + (f && +f ? ',' + f.replace(/0+$/, '') : ''); };
  const KM = v => fmt(Math.round(v)) + ' KM';
  const MJ = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));

  const S = { adresa: '', ll: null, roof: null, swap: false, T: TABELA, F: firma, pokrov: '', oblik: 'kosi', racun: null, fajl: null, godisnje: 0, mjesecno: null, cijena: CFG.cijenaStruje, mode: 'pokri', step: 0, rez: null };

  /* ================= SERVER ================= */
  const slikaLogo = fetch('img/logo.png').then(r => r.blob()).then(b => new Promise(k => { const f = new FileReader(); f.onload = () => k(f.result); f.readAsDataURL(b); })).catch(() => '');
  let LOGO = ''; slikaLogo.then(v => { LOGO = v; if (S.step === 3 && S.rez) nacrtaj(S.rez); });
  (async () => {
    if (!API) return;
    try {
      const j = await javno(); if (!j.ok) return;
      turnstile(j.turnstile); upisiFirmu(j.firma);
      if (j.tabela && j.tabela.paneli.length) S.T = j.tabela;
      if (S.step === 1 && S.roof) racunajKrov(); if (S.step === 3) prikaziRezultat();
    } catch (e) { console.warn('Server se ne javlja, koristim zadnje poznate iznose.', e); }
  })();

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
  // uvod se vrti pri svakom otvaranju sajta; preskače se samo kad se vraćate sa druge stranice ovog sajta
  if (location.hash === '#adresa') pokaziStart(); else uvod();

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
    S.ll = ll; S.adresa = naziv; S.roof = null; S.kapKrov = 0; P = null;
    if (map) { ukloni('roof'); if (lyr.ridge) { map.removeLayer(lyr.ridge); lyr.ridge = null; } lyr.panels.clearLayers(); }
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
  let map = null, P = null, lyr = {}, sat = null, snimakSpreman = Promise.resolve();
  function initMap() {
    if (map) return;
    map = L.map('map', { zoomControl: false, preferCanvas: true, maxZoom: 21, zoomSnap: .5, tap: false });
    const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
    sat = L.tileLayer(ESRI + '/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 18, attribution: 'Snimak © Esri' }).addTo(map);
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
    map.on('moveend', () => { const p = najboljiSnimak(); if (map.getZoom() >= 16) snimakSpreman = Promise.all([snimakSpreman, p]); });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    lyr.panels = L.layerGroup().addTo(map);
    map.on('click', e => { if (S.step === 1) klikNaMapu(e.latlng); });
    new ResizeObserver(() => map.invalidateSize({ pan: false })).observe($('#map'));
  }
  const proj = () => (P ||= projekcija(S.ll.lat, S.ll.lng));
  const uXY = Q => Q.map(proj().xy);
  const uLL = Q => Q.map(proj().ll);
  const hint = t => { $('#maphint').textContent = t || ''; };

  const rok = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('rok')), ms))]);
  let trazenje = 0;
  async function nadjiKucu(ll, prvi) {
    const ja = ++trazenje; hint('Tražim vašu kuću na snimku…');
    let Q = null;
    try { Q = await prepoznajKrov(ll, prvi); } catch (e) { console.warn(e); }
    if (ja !== trazenje || S.step !== 1) return;   // u međuvremenu je dodirnuta druga kuća
    if (!Q) {
      const c = proj().xy(ll), w = 5.5, h = 4.5;
      Q = uLL([{ x: c.x - w, y: c.y - h }, { x: c.x + w, y: c.y - h }, { x: c.x + w, y: c.y + h }, { x: c.x - w, y: c.y + h }]);
      hint(prvi ? 'Postavite krugove na uglove svog krova' : 'Povucite krugove na uglove krova');
    } else hint('Provjerite da se oznaka poklapa sa krovom');
    S.roof = Q; crtajKrov(); racunajKrov();
    map.fitBounds(L.latLngBounds(Q.map(p => [p.lat, p.lng])).pad(1.4), { maxZoom: 20, animate: true });
    setTimeout(() => { if (ja === trazenje) hint(''); }, 4500);
  }
  async function obrisi(ll) {
    // 1) OSM obrisi iz vektorskih pločica (brzo, keširano na CDN-u)
    try { return await rok(zgradeOkolo(ll.lat, ll.lng), 6000); }
    catch (e) {
      // 2) rezerva: Overpass
      try {
        const q = `[out:json][timeout:10];way["building"](around:60,${ll.lat},${ll.lng});out geom;`;
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        clearTimeout(t); const j = await r.json();
        return (j.elements || []).filter(e => e.geometry).map(e => e.geometry.map(g => ({ lat: g.lat, lng: g.lon })));
      } catch (e2) { return []; }
    }
  }
  /* krov oko tačke: obris iz karte, pa poravnanje sa ivicama krovova na snimku */
  async function prepoznajKrov(ll, prvi) {
    const px = projekcija(ll.lat, ll.lng);   // tačka je (0, 0)
    const [G, S0] = await Promise.all([obrisi(ll),
      rok(snimakSpreman, 2500).catch(() => {}).then(() => rok(snimak(ll, sat.options.maxNativeZoom, 80), 6000)).catch(() => null)]);
    const O = { x: 0, y: 0 }, zg = G.filter(g => g.length >= 4).map(g => {
      const pts = g.map(px.xy).filter((p, i, a) => i === 0 || Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) > .05), n = pts.length;
      return { pts, a: povrsina(pts), d: Math.hypot(pts.reduce((s, p) => s + p.x, 0) / n, pts.reduce((s, p) => s + p.y, 0) / n) };
    }).filter(z => z.a > 25 && z.a < 5000 && z.d < 160);
    const nadji = (c, max) => {
      const u = zg.filter(z => unutra(c, z.pts)).sort((a, b) => a.a - b.a)[0]; if (u) return u;
      const b = zg.map(z => ({ z, d: udaljenostDoIvice(c, z.pts) })).sort((a, b) => a.d - b.d)[0];
      return b && b.d < max ? b.z : null;
    };
    const okolo = cilj => { const L = zg.filter(z => z.a > 40 && z.d < 60).sort((a, b) => a.d - b.d).slice(0, 12).map(z => z.pts); if (cilj && !L.includes(cilj.pts)) L.push(cilj.pts); return L; };
    // adresa je u koordinatama karte, a dodir prstom u koordinatama snimka, pa se kod dodira prvo oduzme pomak snimka
    let z;
    if (prvi) z = nadji(O, 20);
    else { const p = S0 && zg.length ? pomak(S0, okolo(), null) : O; z = nadji({ x: -p.x, y: -p.y }, 3); }
    if (z && !S0) return pravougaonik(z.pts).map(px.ll);
    if (z) {
      const p = pomak(S0, okolo(z), z.pts), d = dotjeraj(S0, z.pts, p.x, p.y);
      return uklopi(S0, pravougaonik(z.pts.map(q => ({ x: q.x + d.x, y: q.y + d.y })))).map(px.ll);
    }
    if (!S0) return null;
    const n = nadjiKrov(S0, O);   // kuća nije ucrtana u kartu
    return n.v > (prvi ? 90 : 60) ? n.Q.map(px.ll) : null;
  }
  function klikNaMapu(ll) {
    $('#roofNote').textContent = 'Krugovi pomjeraju uglove, a bijela linija cijelu oznaku. Ako nije označena vaša kuća, dodirnite je na snimku.';
    if (S.roof && unutra(proj().xy(ll), uXY(S.roof))) return;
    nadjiKucu(ll, false);
  }

  /* povlačenje bijele linije pomjera cijelu oznaku; linija za hvatanje je šira od nacrtane, da se lako pogodi i prstom */
  let crtac = null;
  function pomjeranje(kljuc) {
    if (!crtac) { map.createPane('pomjeri').style.zIndex = 450; crtac = L.svg({ pane: 'pomjeri', padding: .5 }); }
    const l = L.polygon(S[kljuc], { renderer: crtac, pane: 'pomjeri', className: 'vuci', color: '#fff', weight: 26, opacity: 0, fill: false, bubblingMouseEvents: false });
    l.on('add', () => {
      const el = l.getElement(); if (el.dataset.ok) return; el.dataset.ok = 1;
      L.DomEvent.disableClickPropagation(el);
      let od = null, Q0 = null, raf = 0;
      el.addEventListener('pointerdown', e => {
        if (e.button || S.step !== 1 || od) return; e.preventDefault(); el.setPointerCapture(e.pointerId);
        od = { id: e.pointerId, ll: map.mouseEventToLatLng(e) }; Q0 = S[kljuc].map(p => ({ lat: p.lat, lng: p.lng })); el.classList.add('drzi'); trazenje++; hint('');
      });
      el.addEventListener('pointermove', e => {
        if (!od || e.pointerId !== od.id) return; const t = map.mouseEventToLatLng(e), a = t.lat - od.ll.lat, b = t.lng - od.ll.lng;
        S[kljuc] = Q0.map(p => ({ lat: p.lat + a, lng: p.lng + b })); cetvorougao(kljuc); cancelAnimationFrame(raf); raf = requestAnimationFrame(racunajKrov);
      });
      const kraj = e => { if (!od || e.pointerId !== od.id) return; od = null; el.classList.remove('drzi'); racunajKrov(); };
      el.addEventListener('pointerup', kraj); el.addEventListener('pointercancel', kraj);
    });
    return l.addTo(map);
  }
  /* četvorougao sa 4 okrugla ugla */
  function cetvorougao(kljuc, boja) {
    const Q = S[kljuc];
    const o = lyr[kljuc] ||= { poly: null, h: [], tag: null };
    if (!o.poly) {
      o.poly = L.polygon(Q, { color: boja, weight: 2, fillColor: boja, fillOpacity: .14, interactive: false }).addTo(map);
      o.h = Q.map((p, i) => {
        const m = L.marker(p, { draggable: true, icon: L.divIcon({ className: 'hnd', html: '<i></i>', iconSize: [44, 44], iconAnchor: [22, 22] }), keyboard: false, autoPan: true }).addTo(map);
        let raf = 0;
        m.on('drag', () => { S[kljuc][i] = m.getLatLng(); o.poly.setLatLngs(S[kljuc]); o.linija.setLatLngs(S[kljuc]); cancelAnimationFrame(raf); raf = requestAnimationFrame(racunajKrov); });
        m.on('dragend', racunajKrov);
        return m;
      });
      o.linija = pomjeranje(kljuc);
      o.tag = L.tooltip({ permanent: true, direction: 'top', offset: [0, -10], className: 'tag', interactive: false });
    } else {
      o.poly.setLatLngs(Q); o.linija.setLatLngs(Q); o.h.forEach((m, i) => m.setLatLng(Q[i]));
    }
    return o;
  }
  function ukloni(kljuc) { const o = lyr[kljuc]; if (!o) return; o.poly && map.removeLayer(o.poly); o.linija && map.removeLayer(o.linija); o.h.forEach(m => map.removeLayer(m)); o.tag && map.removeLayer(o.tag); delete lyr[kljuc]; }
  function rucke(vidljive) { if (lyr.roof) [lyr.roof.linija, ...lyr.roof.h].forEach(m => vidljive ? m.addTo(map) : map.removeLayer(m)); }
  function centar(Q) { const c = Q.reduce((s, p) => ({ lat: s.lat + p.lat / Q.length, lng: s.lng + p.lng / Q.length }), { lat: 0, lng: 0 }); return c; }
  function tag(kljuc, html) { const o = lyr[kljuc]; if (!o) return; const Q = S[kljuc], vrh = Q.reduce((a, p) => p.lat > a.lat ? p : a, Q[0]); o.tag.setLatLng({ lat: vrh.lat, lng: centar(Q).lng }).setContent(html); if (!map.hasLayer(o.tag)) o.tag.addTo(map); }

  function crtajKrov() { cetvorougao('roof', '#ffffff'); }

  /* ================= KROV ================= */
  function racunajKrov() {
    if (!S.roof) return;
    const Q = uXY(S.roof), a = povrsina(Q), ravan = S.oblik === 'ravan', kap = kapacitet(S.T, Q, S.swap, ravan), r = kap ? kap.rk : rasporedKrov(Q, S.swap, { l: 2.3, w: 1.13 }, ravan);
    S.kapKrov = kap ? kap.n : 0;
    const lica = r.lica.filter(l => l.p.length);
    $('#roofArea').textContent = fmt(a) + ' m²';
    $('#roofCap').textContent = S.kapKrov;
    $('#roofDir').textContent = lica.map(l => strana(l.az)).join(' i ') || '–';
    $('#roofSurf').textContent = ravan ? fmt(a) + ' m²' : fmt(a / Math.cos(NAGIB * Math.PI / 180)) + ` m² (nagib ${NAGIB}°)`;
    $('#swapRow').hidden = ravan;
    tag('roof', `<i></i>Krov · ${fmt(a)} m²`);
    // sljeme kao isprekidana linija
    if (lyr.ridge) { map.removeLayer(lyr.ridge); lyr.ridge = null; }
    if (!ravan) {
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
  $$('input[name=pokrov]').forEach(r => r.addEventListener('change', () => { S.pokrov = r.value; $('#err').textContent = ''; }));
  $$('input[name=oblik]').forEach(r => r.addEventListener('change', () => { S.oblik = r.value; $('#err').textContent = ''; racunajKrov(); }));
  function okreniSljeme(e) {
    if (e && e.originalEvent) L.DomEvent.stop(e.originalEvent);
    S.swap = !S.swap; racunajKrov();
    if (S.step === 3) prikaziRezultat();
  }
  $('#swap').addEventListener('click', () => okreniSljeme());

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
  for (const ulaz of ['#racun', '#kamera']) $(ulaz).addEventListener('change', async () => {
    const f = $(ulaz).files[0]; if (!f) return;
    S.godisnje = 0; $('#mAvg').value = ''; S.fajl = f; S.racun = null; S.mjesecno = null;
    $('#drop').classList.add('has');
    $('#dropTxt').innerHTML = `<b>${esc(f.name)}</b><small>${fmt(f.size / 1048576, 1)} MB · dodirnite za drugi fajl</small>`;
    $('#err').textContent = '';
    const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    $('#reading').hidden = false; $('#readTxt').textContent = 'Čitam račun…'; $('#billOut').hidden = true;
    $('#manual').hidden = true; $('#manualBtn').hidden = false; $(ulaz).value = '';
    const jos = () => S.fajl === f;   // u međuvremenu je izabran drugi fajl
    const sSlike = async x => {
      $('#readTxt').textContent = 'Čitam sliku računa. Traje oko pola minute…';
      const { procitajSliku } = await import('./slika.js'); return procitajSliku(x);
    };
    try {
      let r;
      if (pdf) {
        const lib = await pdfjs(); r = await procitajRacun(f, lib);
        if (!r.ok && jos()) {   // skeniran PDF nema teksta u sebi, pa se čita kao slika
          const st = await (await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), verbosity: 0, isEvalSupported: false }).promise).getPage(1), v0 = st.getViewport({ scale: 1 }), vp = st.getViewport({ scale: 2800 / Math.max(v0.width, v0.height) });
          const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); await st.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise; r = await sSlike(c);
        }
      } else r = await sSlike(f);
      if (!jos()) return;
      $('#reading').hidden = true;
      if (!r.ok) { rucno(pdf ? 'Na ovom računu nismo pronašli potrošnju. Upišite je ručno.' : 'Sa ove slike nismo uspjeli pročitati potrošnju. Uslikajte cijeli račun odozgo, po dobrom svjetlu, ili upišite potrošnju ručno.'); return; }
      S.racun = r; S.godisnje = r.godisnje; if (r.cijena && r.cijena > .05 && r.cijena < 1) S.cijena = r.cijena;
      S.mjesecno = kalendar(r);
      prikaziRacun(r);
    } catch (e) { console.error(e); if (!jos()) return; $('#reading').hidden = true; rucno((pdf ? 'Ovaj PDF' : 'Ovu sliku') + ' nismo uspjeli pročitati. Upišite potrošnju ručno.'); }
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
    $('#billSrc').textContent = [r.period ? `${String(r.period.mjesec).padStart(2, '0')}/${r.period.godina}` : '', r.izvor].filter(Boolean).join(' · ') || (r.slika ? 'Slika' : 'PDF');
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
  const ulaz = mode => ({ roof: uXY(S.roof), swap: S.swap, ravan: S.oblik === 'ravan', pokrov: S.pokrov, lat: S.ll.lat, godisnje: S.godisnje, cijena: S.cijena, mode });
  function crtajPanele(R) {
    lyr.panels.clearLayers();
    const stil = { color: '#9fb2cf', weight: .6, fillColor: '#16243d', fillOpacity: .95, interactive: false };
    R.sel.forEach((k, i) => {
      const pol = L.polygon(uLL(k.C).map(p => [p.lat, p.lng]), stil);
      if (reduced || R.sel.length > 140) pol.addTo(lyr.panels);
      else setTimeout(() => { if (S.rez === R) pol.addTo(lyr.panels); }, 120 + i * 18);
    });
    tag('roof', `<i></i>${R.n} ${panela(R.n)} · ${fmt(R.kwp, 1)} kWp`);
  }
  function prikaziRezultat() {
    const M = izracunaj(S.T, ulaz('max')), O = izracunaj(S.T, ulaz('pokri')), vise = M.n > O.n;
    $('#modeSeg').hidden = !vise;
    if (!vise) S.mode = 'pokri';
    $$('input[name=mode]').forEach(r => { r.checked = r.value === S.mode; });
    const R = S.mode === 'max' ? M : O; S.rez = R;
    $('#kwp').textContent = fmt(R.kwp, 1) + ' kWp';
    const pct = Math.round(R.pokriva * 100);
    $('#cov').textContent = Math.min(pct, 999) + '%';
    $('#cov').className = 'mid ' + (pct >= 95 ? 'ok' : 'warn');
    const gr = fmt(S.T.granica, 1) + ' kW';
    let nota = S.mode === 'max' ? (R.prag ? `Elektrana je zadržana na ${gr}. Za jaču treba projekat i elektro ormar, pa se nekoliko dodatnih panela ne isplati.` : R.granica30 ? `Elektrana daje ${pct - 100}% više struje nego što trošite.` : `Iskorišten je sav odgovarajući prostor na krovu, što pokriva ${pct}% potrošnje.`)
      : pct < 95 ? (R.prag ? `Elektrana je zadržana na ${gr} i pokriva ${pct}% potrošnje. Za jaču treba projekat i elektro ormar, pa se zbog razlike ne isplati.`
        : `Na krov ${stane(R.kand.length)} ${R.kand.length} ${panela(R.kand.length)}, što pokriva ${pct}% vaše potrošnje.`)
      : 'Elektrana pravljena tačno po vašoj potrošnji.';
    $('#sysNote').textContent = nota;
    $('#vise').hidden = !(S.mode === 'max' && R.granica30 && !R.prag);
    $('#rPan').textContent = `${R.n} × ${R.panel.wp} W`;
    $('#rInv').textContent = R.inv.naziv;
    $('#rProd').textContent = fmt(R.prod) + ' kWh';
    $('#rCons').textContent = fmt(R.E) + ' kWh';
    $('#rSave').textContent = KM(R.usteda);
    $('#rSellRow').hidden = R.visak < 50; $('#rSell').textContent = `${KM(R.prodaja)} (${fmt(R.visak)} kWh)`;
    $('#rCost').textContent = KM(R.uk);
    $('#rPay').textContent = R.povrat ? '~' + fmt(R.povrat, 1) + ' god.' : (R.usteda + R.prodaja > 0 ? 'preko 25 god.' : '–');
    god25(R);
    // mjesečni grafikon
    const pot = S.mjesecno || new Array(12).fill(R.E / 12);
    const pro = MJESECNO.map(f => f * R.prod), mx = Math.max(1, ...pot.map(v => v || 0), ...pro);
    $('#moBars').innerHTML = MJ.map((m, i) => `<div class="b"><i style="height:${Math.max(2, (pot[i] || 0) / mx * 100)}%;--i:${i}"></i><i class="p" style="height:${Math.max(2, pro[i] / mx * 100)}%;--i:${i}"></i><em>${m}</em></div>`).join('');
    crtajPanele(R);
    nacrtaj(R);
  }
  const stane = n => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'stanu' : 'stane';
  $('#treba').addEventListener('click', () => kontakt('Treba jača elektrana', `Trenutni proračun je ${fmt(S.rez.kwp, 1)} kWp. Napišite nam koliko jaču elektranu trebate i za šta, pa ćemo se dogovoriti.`));
  function panela(n) { const j = n % 10, d = n % 100; return j === 1 && d !== 11 ? 'panel' : 'panela'; }

  /* ================= 25 GODINA ================= */
  const G = { W: 340, H: 200, pl: 8, pr: 10, pt: 24, pb: 24 };
  let g25Anim = 0, g25R = null, g25Vidljiv = false;
  function god25(R) {
    const blok = $('#god25'), G25 = R.godine, kraj = G25[25];
    blok.hidden = !R.n || !(R.usteda + R.prodaja > 0);
    if (blok.hidden) return;
    g25R = R;
    const max = Math.max(kraj.u, kraj.l) * 1.06;
    const X = t => G.pl + t / 25 * (G.W - G.pl - G.pr), Y = v => G.pt + (1 - v / max) * (G.H - G.pt - G.pb);
    const pts = G25.map(g => `${X(g.t).toFixed(1)},${Y(g.u).toFixed(1)}`);
    // uloženo: stepenasta linija (skok kad se mijenja inverter)
    const lin = []; G25.forEach((g, i) => { if (i && g.l !== G25[i - 1].l) lin.push(`${X(g.t).toFixed(1)},${Y(G25[i - 1].l).toFixed(1)}`); lin.push(`${X(g.t).toFixed(1)},${Y(g.l).toFixed(1)}`); });
    // mreža: 3 okrugle vrijednosti
    const korak = [1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000].find(k => max / k <= 4) || 200000;
    let mreza = '';
    for (let v = korak; v < max; v += korak) mreza += `<line x1="${G.pl}" x2="${G.W - G.pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${G.pl}" y="${(Y(v) - 3).toFixed(1)}" class="ax">${v >= 1000 ? fmt(v / 1000, 1) + 'k' : v}</text>`;
    const osX = [0, 5, 10, 15, 20, 25].map(t => `<text x="${X(t).toFixed(1)}" y="${G.H - 6}" class="ax" text-anchor="${t === 0 ? 'start' : t === 25 ? 'end' : 'middle'}">${t ? t + '.' : 'danas'}</text>`).join('');
    // zarada: površina između linija od tačke isplate do kraja
    let zarada = '', tacka = '';
    const ti = R.povrat;
    if (ti) {
      const t0 = Math.floor(ti), f = ti - t0, a = G25[t0], b = G25[Math.min(25, t0 + 1)];
      const ux = X(ti), uy = Y(a.u + (b.u - a.u) * f);
      const gore = [`${ux.toFixed(1)},${uy.toFixed(1)}`, ...G25.filter(g => g.t > ti).map(g => `${X(g.t).toFixed(1)},${Y(g.u).toFixed(1)}`)];
      const dole = G25.filter(g => g.t > ti).reverse().map(g => `${X(g.t).toFixed(1)},${Y(g.l).toFixed(1)}`);
      zarada = `<polygon class="zar" id="g25Zar" points="${gore.concat(dole, [`${ux.toFixed(1)},${uy.toFixed(1)}`]).join(' ')}"/>`;
      const lab = `Isplaćeno za ${fmt(ti, 1)} god.`, lw = lab.length * 5.6 + 16, lx = Math.min(Math.max(ux - lw / 2, 2), G.W - lw - 2), ly = Math.max(uy - 34, 2);
      tacka = `<g id="g25Tacka" class="tck" style="transform-origin:${ux.toFixed(1)}px ${uy.toFixed(1)}px">
        <line x1="${ux.toFixed(1)}" x2="${ux.toFixed(1)}" y1="${(ly + 20).toFixed(1)}" y2="${(uy - 5).toFixed(1)}" class="ld"/>
        <rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="20" rx="10" class="pill"/>
        <text x="${(lx + lw / 2).toFixed(1)}" y="${(ly + 13.6).toFixed(1)}" text-anchor="middle" class="pt">${lab}</text>
        <circle cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="5" class="dot"/></g>`;
    }
    const neto = kraj.u - kraj.l;
    // razlika na kraju: zagrada između linija
    const ex = X(25) - 1, ey1 = Y(kraj.u), ey2 = Y(kraj.l);
    const zagrada = neto > 0 ? `<g id="g25Kraj" class="tck"><line x1="${ex}" x2="${ex}" y1="${ey1.toFixed(1)}" y2="${ey2.toFixed(1)}" class="br"/><line x1="${ex - 4}" x2="${ex}" y1="${ey1.toFixed(1)}" y2="${ey1.toFixed(1)}" class="br"/><line x1="${ex - 4}" x2="${ex}" y1="${ey2.toFixed(1)}" y2="${ey2.toFixed(1)}" class="br"/></g>` : '';
    $('#g25Chart').innerHTML = `<svg viewBox="0 0 ${G.W} ${G.H}" role="img" aria-label="Ušteđeno i uloženo kroz 25 godina">
      <defs><linearGradient id="g25g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e8540" stop-opacity=".22"/><stop offset="1" stop-color="#2e8540" stop-opacity="0"/></linearGradient></defs>
      ${mreza}${osX}
      <polygon id="g25Pov" class="pov" points="${pts.join(' ')} ${X(25).toFixed(1)},${Y(0).toFixed(1)} ${X(0).toFixed(1)},${Y(0).toFixed(1)}"/>
      ${zarada}
      <polyline class="ul" points="${lin.join(' ')}"/>
      <polyline id="g25Lin" class="us" pathLength="1" points="${pts.join(' ')}"/>
      ${zagrada}${tacka}
      <line id="g25Vl" class="vl" y1="${G.pt - 6}" y2="${G.H - G.pb}" x1="0" x2="0"/>
    </svg><div class="g25tip" id="g25Tip" hidden></div>`;
    $('#g25Sub').textContent = `Ušteđeno ${KM(kraj.u)}, uloženo ${KM(kraj.l)}`;
    $('#g25Note').textContent = `Pretpostavke: struja poskupljuje ${fmt(S.T.rast * 100, 1)}% godišnje, paneli gube ${fmt(S.T.degradacija * 100, 1)}% snage godišnje, a inverter se mijenja jednom, u ${S.T.zamjenaGod}. godini (uračunato u uloženo). Stvarni iznos zavisi od cijene struje i vaše potrošnje.`;
    if (g25Vidljiv) animiraj25(); else postavi25(0);
  }
  // stanje animacije za p od 0 do 1 (radi i kad je na telefonu uključeno „smanji pokrete“)
  function postavi25(p) {
    const R = g25R; if (!R) return;
    const G25 = R.godine, t = p * 25, t0 = Math.min(24, Math.floor(t)), f = t - t0, a = G25[t0], b = G25[t0 + 1];
    const v = (a.u + (b.u - a.u) * f) - (t >= S.T.zamjenaGod ? b.l : a.l);
    const n = $('#g25Num'); n.textContent = (v < 0 ? '−' : '') + KM(Math.abs(v)); n.classList.toggle('neg', v < 0);
    const lin = $('#g25Lin'); if (lin) lin.style.strokeDashoffset = 1 - p;
    const pov = $('#g25Pov'); if (pov) pov.style.opacity = p;
    const ti = R.povrat ? R.povrat / 25 : 2, tk = $('#g25Tacka');
    if (tk) { const q = Math.min(1, Math.max(0, (p - ti) / .12)); tk.style.opacity = q; tk.style.transform = `scale(${.6 + .4 * (1 - Math.pow(1 - q, 3))})`; }
    const z = $('#g25Zar'); if (z) z.style.opacity = Math.min(1, Math.max(0, (p - ti) / (1 - ti + 1e-6)));
    const kr = $('#g25Kraj'); if (kr) kr.style.opacity = p > .97 ? 1 : 0;
  }
  function animiraj25() {
    cancelAnimationFrame(g25Anim);
    const t0 = performance.now(), T = 2200;
    const korak = now => { const x = Math.min(1, (now - t0) / T), p = 1 - Math.pow(1 - x, 3); postavi25(p); if (x < 1) g25Anim = requestAnimationFrame(korak); };
    g25Anim = requestAnimationFrame(korak);
  }
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { if (!g25Vidljiv) { g25Vidljiv = true; animiraj25(); } }
    else g25Vidljiv = false;
  }), { threshold: .45 }).observe($('#g25Chart'));
  // prstom ili mišem preko grafikona: vrijednosti za tu godinu
  (() => {
    const box = $('#g25Chart');
    const pokazi = e => {
      const R = g25R, sv = box.querySelector('svg'); if (!R || !sv) return;
      const r = sv.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * G.W;
      const t = Math.round(Math.min(25, Math.max(0, (sx - G.pl) / (G.W - G.pl - G.pr) * 25))), g = R.godine[t];
      const x = G.pl + t / 25 * (G.W - G.pl - G.pr), vl = $('#g25Vl');
      vl.setAttribute('x1', x); vl.setAttribute('x2', x); vl.style.opacity = 1;
      const tip = $('#g25Tip'), raz = g.u - g.l;
      tip.innerHTML = `<b>${t ? t + '. godina' : 'Danas'}</b><span><i class="k p"></i>ušteđeno ${KM(g.u)}</span><span><i class="k inv"></i>uloženo ${KM(g.l)}</span><span class="${raz >= 0 ? 'ok' : ''}">${raz >= 0 ? 'u plusu ' + KM(raz) : 'još ' + KM(-raz) + ' do povrata'}</span>`;
      tip.hidden = false;
      const px = x / G.W * r.width, tw = tip.offsetWidth;
      tip.style.left = Math.min(Math.max(px - tw / 2, 0), r.width - tw) + 'px';
    };
    const sakrij = () => { $('#g25Tip').hidden = true; const vl = $('#g25Vl'); if (vl) vl.style.opacity = 0; };
    box.addEventListener('pointermove', pokazi);
    box.addEventListener('pointerdown', pokazi);
    box.addEventListener('pointerleave', sakrij);
    box.addEventListener('pointercancel', sakrij);
  })();

  /* ================= TEHNIČKI CRTEŽ ================= */
  let crtezSvg = '';
  function nacrtaj(R) {
    crtezSvg = crtez({
      roof: uXY(S.roof), rk: R.rk, panel: R.panel, pokrov: S.pokrov, paneli: R.sel.map(k => ({ C: k.C, li: k.li, r: k.r })),
      adresa: S.adresa, n: R.n, kwp: R.kwp, inv: R.inv.naziv, firma: { naziv: S.F.naziv, adresa: S.F.adresa, logo: LOGO }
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
  const NASLOV = { 1: 'Krov', 2: 'Račun za struju', 3: 'Solarna elektrana', 4: 'Zatražite ponudu', 5: 'Poslano', 6: 'Kontakt' };
  const DUGME = { 1: 'Dalje', 2: 'Izračunaj elektranu', 3: 'Zatraži ponudu', 4: 'Pošalji mi ponudu', 6: 'Pošalji poruku' };
  function idiNa(k, push = true) {
    if (k === 0) { nazadNaAdresu(); return; }
    if (S.step === 0) otvoriApp();
    S.step = k;
    body.className = 's' + k;
    $$('.step').forEach(s => s.hidden = +s.dataset.s !== k);
    $('#title').textContent = NASLOV[k];
    $('#stepno').textContent = k > 4 ? '' : (k + 1) + '/5';
    $('#progBar').style.width = (k > 4 ? 100 : (k + 1) / 5 * 100) + '%';
    $('#next').textContent = DUGME[k] || ''; $('#foot').hidden = k === 5; $('#err').textContent = '';
    $('#back').hidden = k === 5;
    $('#scroll').scrollTop = 0; window.scrollTo(0, 0);
    if (map) {
      rucke(k === 1);
      // na telefonu, kad mapa samo prikazuje rezultat, prst po mapi skroluje stranicu
      const samoPrikaz = k !== 1 && matchMedia('(max-width:899px)').matches;
      ['dragging', 'touchZoom'].forEach(h => samoPrikaz ? map[h].disable() : map[h].enable());
      if (k < 3 || k === 6) lyr.panels.clearLayers();
      if (k === 1 && S.roof) racunajKrov();
      setTimeout(() => {
        map.invalidateSize();
        if (k >= 3 && S.roof) map.fitBounds(L.latLngBounds(S.roof.map(p => [p.lat, p.lng])).pad(.15), { maxZoom: 20.5 });
      }, 520);
    }
    if (k === 3) prikaziRezultat();
    if (k === 4) $('#sazetak').innerHTML = `<span>${fmt(S.rez.kwp, 1)} kWp · ${S.rez.n} ${panela(S.rez.n)}</span><b>${KM(S.rez.uk)}</b><small>okvirno, sa PDV-om</small>`;
    if (push) history.pushState({ s: k }, '');
  }
  history.replaceState({ s: 0 }, '');
  addEventListener('popstate', e => { if (!ov.hidden) { zatvoriCrtez(); return; } let s = e.state ? e.state.s : 0; if (s === 5) s = 0; if (S.step === 5) { history.pushState({ s: S.step }, ''); return; } idiNa(s, false); });
  $('#back').addEventListener('click', () => history.back());

  $('#next').addEventListener('click', () => {
    const err = $('#err');
    if (S.step === 1) {
      if (!S.roof) { err.textContent = 'Označite svoj krov na snimku.'; return; }
      if (!S.pokrov) { err.textContent = 'Označite čime je krov pokriven.'; return; }
      if (S.kapKrov < S.T.minPanela) { kontakt('Krov nema dovoljno mjesta', 'Na označeni krov ne stane dovoljno panela na južnoj, istočnoj ili zapadnoj strani. To ne znači da elektrana nije moguća. Ostavite nam poruku pa ćemo vidjeti drugo rješenje.'); return; }
      idiNa(2);
    } else if (S.step === 2) {
      if (!(S.godisnje >= 100)) { err.textContent = $('#manual').hidden ? 'Priložite račun za struju ili upišite potrošnju ručno.' : 'Upišite prosječnu mjesečnu potrošnju u kWh.'; return; }
      idiNa(3);
    } else if (S.step === 3) idiNa(4);
    else if (S.step === 4) posalji();
    else if (S.step === 6) posaljiKontakt();
  });

  /* ================= SLANJE ================= */
  const uB64 = f => new Promise((ok, ne) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ne; r.readAsDataURL(f); });
  const mejlOk = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);
  $$('input[name=dozvola]').forEach(r => r.addEventListener('change', () => { $('#dozNota').hidden = r.value !== 'ne'; $('#err').textContent = ''; }));
  let salje = false;
  async function posalji() {
    const err = $('#err'), ime = $('#ime').value.trim(), tel = $('#tel').value.trim(), email = $('#email').value.trim(), doz = $('input[name=dozvola]:checked');
    const stop = (t, el) => { err.textContent = t; if (el) $(el).focus(); };
    if (salje) return;
    if (!doz) { $('#dozLbl').scrollIntoView({ block: 'center' }); return stop('Označite da li objekat ima dozvolu.'); }
    if (ime.length < 3) return stop('Upišite ime i prezime.', '#ime');
    if (!mejlOk(email)) return stop('Upišite ispravan email, na njega stiže ponuda.', '#email');
    if (tel.replace(/\D/g, '').length < 6) return stop('Upišite broj telefona.', '#tel');
    err.textContent = ''; salje = true; $('#saljeTxt').textContent = 'Pravim vašu ponudu…'; $('#salje').hidden = false;
    try {
      const f = S.fajl, sFajlom = f && f.size < 8e6 && /^(application\/pdf|image\/(jpeg|png))$/.test(f.type);
      const racun = sFajlom ? await uB64(f).catch(() => null) : null;
      await api('ponuda', { ime, tel, email, adresa: S.adresa, dozvola: doz.value === 'da', napomena: $('#nap').value, ll: { lat: S.ll.lat, lng: S.ll.lng }, krov: S.roof.map(p => ({ lat: p.lat, lng: p.lng })), swap: S.swap, ravan: S.oblik === 'ravan', pokrov: S.pokrov, godisnje: S.godisnje, cijena: S.cijena, mode: S.mode, mjesecno: S.mjesecno, izRacuna: !!S.racun, racun, zamka: $('#zamka').value });
      $('#poNaslov').textContent = 'Ponuda je na vašem emailu';
      $('#poTxt').innerHTML = `Poslali smo je na <b>${esc(email)}</b>. Pregledajte je, i ako vam odgovara, u mejlu kliknite <b>„Potvrdi ponudu“</b>. Nakon potvrde ćemo vas kontaktirati u najkraćem mogućem roku. Ako mejla nema za nekoliko minuta, pogledajte neželjenu poštu.`;
      idiNa(5);
    } catch (e) { err.textContent = e.message; }
    salje = false; $('#salje').hidden = true;
  }
  let razlog = '';
  function kontakt(r, tekst) { razlog = r; $('#koTxt').textContent = tekst; pokaziMejl(); idiNa(6); }
  async function posaljiKontakt() {
    const err = $('#err'), ime = $('#koIme').value.trim(), email = $('#koEmail').value.trim();
    if (salje) return;
    if (ime.length < 3) { err.textContent = 'Upišite ime i prezime.'; $('#koIme').focus(); return; }
    if (!mejlOk(email)) { err.textContent = 'Upišite ispravan email.'; $('#koEmail').focus(); return; }
    err.textContent = ''; salje = true; $('#saljeTxt').textContent = 'Šaljem poruku…'; $('#salje').hidden = false;
    try {
      await api('kontakt', { razlog, ime, email, adresa: S.adresa, ll: S.ll && { lat: S.ll.lat, lng: S.ll.lng }, poruka: $('#koPoruka').value, zamka: $('#zamka').value });
      $('#poNaslov').textContent = 'Poruka je poslana'; $('#poTxt').textContent = `Odgovorićemo vam na ${email} u najkraćem mogućem roku.`; idiNa(5);
    } catch (e) { err.textContent = e.message; }
    salje = false; $('#salje').hidden = true;
  }
  $('#novo').addEventListener('click', () => { S.step = 0; history.pushState({ s: 0 }, ''); nazadNaAdresu(); });
  $('#f').addEventListener('submit', e => e.preventDefault());
  $('#f').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });
}
