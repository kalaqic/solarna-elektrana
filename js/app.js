/* =====================================================================
   PODESI OVO  (sve cijene su PRIMJER – unesi svoje)
   ===================================================================== */
const CFG = {
  firma: "Sunčani krov",
  adresaFirme: "Sarajevo, Bosna i Hercegovina",
  telefon: "+387 61 000 000",
  email: "davidkalabic777@gmail.com",     // ovdje stižu prihvaćeni predračuni
  drzave: "ba,hr,rs,me",                  // pretraga adresa ograničena na ove države
  mapCentar: [43.92, 17.68], mapZoom: 7,
  maxMB: 5,
  racunObavezan: true,
  cijenaKwh: 0.21,                        // prosječna cijena struje KM/kWh
  cijenaViska: 0.0,                       // vrijednost viška struje KM/kWh (0 = ne računamo)
  prinos: 1250,                           // kWh godišnje po 1 kWp
  orijentacija: { "jug": 1, "jugoistok-jugozapad": 0.95, "istok-zapad": 0.85, "sjever": 0.65, "ne-znam": 0.9 },
  pdv: 0.17,
  panel: { w: 450, cijena: 230, m2: 2.0, naziv: "Fotonaponski panel" },
  minPanela: 6,
  dcAc: 1.2,
  maxMonofazni: 6,
  inverteri: [
    { kw: 3, faze: 1, cijena: 1500 }, { kw: 5, faze: 1, cijena: 1900 }, { kw: 6, faze: 1, cijena: 2200 },
    { kw: 5, faze: 3, cijena: 2300 }, { kw: 8, faze: 3, cijena: 2800 }, { kw: 10, faze: 3, cijena: 3200 },
    { kw: 12, faze: 3, cijena: 3700 }, { kw: 15, faze: 3, cijena: 4300 }, { kw: 20, faze: 3, cijena: 5200 }
  ],
  konstrukcija: { "kosi-crijep": 65, "kosi-lim": 50, "ravni": 90 },
  zastita: { osnovno: 450, poKwp: 60 },
  montazaPoKwp: 250,
  dokumentacija: 900,
  vaziDana: 15,
  varijante: [{ id: "manja", naziv: "Manja", k: 0.7 }, { id: "prep", naziv: "Preporučena", k: 1 }, { id: "veca", naziv: "Veća", k: 1.3 }],
  dodaci: [
    { id: "baterija", naziv: "Kućna baterija 10 kWh", opis: "Struja i kad nestane mreže, više vlastite struje uveče", cijena: 7800 },
    { id: "punjac", naziv: "Punjač za električni auto 11 kW", opis: "Punite auto strujom sa svog krova", cijena: 1650 }
  ],
  faq: [
    ["Koliko traje ugradnja?", "Sama montaža na kući obično traje 1 do 2 dana. Duže traje papirologija i priključenje kod elektrodistribucije, a to zavisi od njih. Mi vodimo papirologiju umjesto vas."],
    ["Radi li elektrana kad je oblačno ili zimi?", "Radi, ali proizvodi manje. Ljeti proizvodi najviše, zimi i po oblačnom vremenu manje. U predračunu je procjena za cijelu godinu, sa svim tim uračunatim."],
    ["Koliko mi prostora na krovu treba?", "Otprilike 2 m² po panelu, odnosno oko 4,5 m² za svaki kW snage. U predračunu piše koliko je površine potrebno za izabranu elektranu."],
    ["Da li mi treba baterija?", "Ne mora. Elektrana radi i bez baterije. Bateriju ima smisla dodati ako želite struju kad nestane mreže ili ako želite koristiti više vlastite struje uveče. U kalkulatoru je možete dodati jednim klikom."],
    ["Je li predračun konačna cijena?", "Ne. Predračun je informativan i pravi se na osnovu vaših podataka. Konačnu ponudu dajemo nakon izlaska na teren, kad vidimo krov, ormar i priključak."],
    ["Šta je sa viškom struje koji ne potrošim?", "Zavisi od propisa i vašeg elektrodistributera. Pomažemo oko statusa kupca-proizvođača i papirologije, pa ćemo vam na terenu objasniti šta važi za vas."],
    ["Koliko traju paneli i kakva je garancija?", "Proizvođači kvalitetnih panela obično daju 25 do 30 godina garancije na snagu panela. Tačne garancije za opremu koju ugrađujemo dobijate u konačnoj ponudi."],
    ["Šta trebam pripremiti?", "Račun za struju, pristup krovu i razvodnom ormaru. Sve ostalo pitamo na terenu."]
  ]
};
/* ===================================================================== */

if (!window.__uOkviru) main();

function main() {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const fmt = (v, d, fixed) => { let s = Math.abs(v).toFixed(d), [i, f] = s.split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); if (f && !fixed) f = f.replace(/0+$/, ''); return (v < 0 ? '-' : '') + i + (f ? ',' + f : ''); };
  const n2 = { format: v => fmt(v, 2, true) }, n1 = { format: v => fmt(v, 1, false) }, n0 = { format: v => fmt(v, 0, false) };
  const datum = x => `${x.getDate()}. ${x.getMonth() + 1}. ${x.getFullYear()}.`;
  const KM = v => n2.format(v) + ' KM';
  const KM0 = v => n0.format(v) + ' KM';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const broj = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
  const form = $('#f');
  const val = name => (form.querySelector(`input[name="${name}"]:checked`) || {}).value;
  const wide = () => innerWidth > 900;
  const body = document.body;

  /* ---------- podaci firme ---------- */
  $$('[data-firma]').forEach(e => e.textContent = CFG.firma);
  $$('[data-adresa]').forEach(e => e.textContent = CFG.adresaFirme);
  $$('[data-tel]').forEach(e => { e.textContent = CFG.telefon; e.href = 'tel:' + CFG.telefon.replace(/\s/g, ''); });
  $$('[data-mail]').forEach(e => { e.textContent = CFG.email; e.href = 'mailto:' + CFG.email; });
  $$('[data-maxmb]').forEach(e => e.textContent = CFG.maxMB);
  $('#faq').innerHTML = CFG.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  $('#extras').innerHTML = CFG.dodaci.map(d => `<label class="extra"><input type="checkbox" data-dodatak="${esc(d.id)}"><span class="sw"></span><span class="t"><b>${esc(d.naziv)}</b><small>${esc(d.opis)}</small></span><span class="c">+ ${KM0(d.cijena)}</span></label>`).join('');

  /* ---------- 3D kuća (učitava se zasebno, sajt radi i bez nje) ---------- */
  const noop = new Proxy({}, { get: () => () => 0 });
  let house = noop;
  const stage = $('#stage'), slot = $('#slot'), builder = $('#builder');
  import('./house.js').then(m => {
    try { house = m.createHouse(stage, { panels: 18 }); $('#stageLoad').classList.add('gone'); afterHouse(); }
    catch (e) { console.error(e); stageFail(); }
  }).catch(e => { console.error(e); stageFail(); });
  function stageFail() { $('#stageLoad').remove(); const d = document.createElement('div'); d.className = 'stage-fail'; d.textContent = '3D prikaz nije dostupan na ovom uređaju, ali kalkulator radi normalno.'; stage.appendChild(d); afterHouse(); }

  function setRect(pos, l, t, w, h) { Object.assign(stage.style, { position: pos, left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' }); }
  function placeStage() {
    if (body.classList.contains('building')) { const r = fullRect(); setRect('fixed', r.l, r.t, r.w, r.h); house.setViewShift(wide() ? panelShift() : 0); return; }
    const r = slot.getBoundingClientRect(); setRect('absolute', r.left + scrollX, r.top + scrollY, r.width, r.height);
  }
  const fullRect = () => wide() ? { l: 0, t: 0, w: innerWidth, h: innerHeight } : { l: 0, t: 0, w: innerWidth, h: Math.round(innerHeight * .46) };
  const panelShift = () => $('#panel').offsetWidth + 24;
  new ResizeObserver(() => { if (!animating) placeStage(); }).observe(slot);
  addEventListener('resize', () => { if (!animating) placeStage(); });
  placeStage();
  document.fonts && document.fonts.ready.then(placeStage);

  /* ---------- otvaranje / zatvaranje konfiguratora ---------- */
  let animating = false, pushed = false;
  function openBuilder(push = true) {
    if (body.classList.contains('building')) return;
    animating = true;
    const r = slot.getBoundingClientRect();
    stage.style.transition = 'none'; setRect('fixed', r.left, r.top, r.width, r.height);
    void stage.offsetWidth;
    body.classList.add('building'); builder.setAttribute('aria-hidden', 'false');
    stage.style.transition = 'left 1s var(--ease), top 1s var(--ease), width 1s var(--ease), height 1s var(--ease)';
    const t = fullRect(); setRect('fixed', t.l, t.t, t.w, t.h);
    house.setMode('builder');
    house.setViewShift(wide() ? panelShift() : 0);
    idiNa(korak, false);
    setTimeout(() => { stage.style.transition = 'none'; animating = false; placeStage(); initMap(); if (map) map.invalidateSize(); }, 1050);
    if (push) { history.pushState({ b: 1 }, '', '#kalkulator'); pushed = true; }
  }
  function closeBuilder(fromPop = false) {
    if (!body.classList.contains('building')) return;
    animating = true;
    const r = slot.getBoundingClientRect();
    stage.style.transition = 'left .9s var(--ease), top .9s var(--ease), width .9s var(--ease), height .9s var(--ease)';
    setRect('fixed', r.left, r.top, r.width, r.height);
    body.classList.remove('building', 'night'); builder.setAttribute('aria-hidden', 'true');
    house.setMode('hero'); house.setViewShift(0);
    house.setPin(false); house.setFlow(false); house.setNight(false); house.setBattery(false); house.setEV(false);
    house.setOrientation('jug'); house.setPanels(18); house.setInverter(true);
    setTimeout(() => { stage.style.transition = 'none'; animating = false; placeStage(); }, 950);
    if (!fromPop) { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', location.pathname); }
    if (gotovo) resetPoslije();
  }
  $$('[data-open]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openBuilder(); }));
  $$('[data-close]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeBuilder(); }));
  addEventListener('popstate', () => {
    if (location.hash === '#kalkulator') openBuilder(false);
    else { pushed = false; closeBuilder(true); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('building') && !document.querySelector('.leaflet-container:focus')) closeBuilder(); });

  function afterHouse() {
    const p = new URLSearchParams(location.search);
    if (p.get('poslano') === '1') { history.replaceState(null, '', location.pathname); korak = 4; openBuilder(false); prikaziHvala(); return; }
    if (location.hash === '#kalkulator') setTimeout(() => openBuilder(false), 350);
  }

  /* ---------- MAPA ---------- */
  let map = null, pin = null, adresaRucno = false, naSatelit = () => {};
  function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map('map', { zoomControl: true }).setView(CFG.mapCentar, CFG.mapZoom);
    const ulice = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const sat = L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19, attribution: 'Snimak © Esri' }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19 })
    ]);
    L.control.layers({ 'Mapa': ulice, 'Satelit': sat }, null, { position: 'topright' }).addTo(map);
    naSatelit = () => { if (!map.hasLayer(sat)) { map.removeLayer(ulice); sat.addTo(map); } };
    map.on('click', e => postaviPin(e.latlng));
  }
  const ikona = () => L.divIcon({ className: 'pin', iconSize: [34, 44], iconAnchor: [17, 43], html: '<svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43C17 43 32 27 32 16A15 15 0 0 0 2 16C2 27 17 43 17 43Z" fill="#f5b301" stroke="#0f1c2b" stroke-width="2"/><circle cx="17" cy="16" r="6" fill="#0f1c2b"/></svg>' });
  function postaviPin(ll) {
    if (!pin) { pin = L.marker(ll, { draggable: true, icon: ikona() }).addTo(map); pin.on('dragend', () => { pokaziKoord(); obrnuto(pin.getLatLng()); }); }
    else pin.setLatLng(ll);
    pokaziKoord(); obrnuto(ll); $('#eStep').textContent = '';
    house.setPin(true);
  }
  function pokaziKoord() { const p = pin.getLatLng(); $('#koord').textContent = `Pin je na krovu: ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`; }
  function kratkaAdresa(j) {
    const a = j.address || {};
    const ulica = [a.road || a.pedestrian || a.hamlet, a.house_number].filter(Boolean).join(' ');
    const mjesto = a.city || a.town || a.village || a.municipality || a.county || '';
    return [ulica, [a.postcode, mjesto].filter(Boolean).join(' ')].filter(Boolean).join(', ') || j.display_name || '';
  }
  async function obrnuto(ll) {
    if (adresaRucno) return;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=bs&lat=${ll.lat}&lon=${ll.lng}`);
      const j = await r.json(); if (!adresaRucno) { $('#adresa').value = kratkaAdresa(j); syncName(); }
    } catch (e) { /* adresu može upisati ručno */ }
  }
  $('#adresa').addEventListener('input', () => { adresaRucno = $('#adresa').value.trim() !== ''; syncName(); });
  async function trazi() {
    initMap();
    const q = $('#trazi').value.trim(), ul = $('#rez'); if (q.length < 3) return;
    ul.innerHTML = '<li><button type="button" disabled>Tražim…</button></li>';
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=bs&countrycodes=${CFG.drzave}&q=${encodeURIComponent(q)}`);
      const lista = await r.json();
      if (!lista.length) { ul.innerHTML = '<li><button type="button" disabled>Nema rezultata. Upišite samo mjesto pa nađite kuću na mapi.</button></li>'; return; }
      ul.innerHTML = lista.map((x, i) => `<li><button type="button" data-i="${i}">${esc(x.display_name)}</button></li>`).join('');
      ul.querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => {
        const x = lista[+b.dataset.i]; naSatelit(); map.setView([+x.lat, +x.lon], 18); ul.innerHTML = '';
        $('#koord').textContent = 'Sad kliknite tačno na krov vaše kuće.';
      }));
    } catch (e) { ul.innerHTML = '<li><button type="button" disabled>Pretraga trenutno ne radi. Pronađite kuću pomjeranjem mape.</button></li>'; }
  }
  $('#traziBtn').addEventListener('click', trazi);
  $('#trazi').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); trazi(); } });
  $('#gps').addEventListener('click', () => {
    initMap(); if (!navigator.geolocation) return;
    $('#koord').textContent = 'Tražim vašu lokaciju…';
    navigator.geolocation.getCurrentPosition(p => {
      naSatelit(); const ll = L.latLng(p.coords.latitude, p.coords.longitude); map.setView(ll, 19); postaviPin(ll);
      $('#koord').textContent += '. Provjerite je li pin tačno na krovu.';
    }, () => { $('#koord').textContent = 'Lokacija nije dostupna. Upišite adresu ili nađite kuću na mapi.'; }, { enableHighAccuracy: true, timeout: 10000 });
  });

  /* ---------- račun ---------- */
  $('#racun').addEventListener('change', () => {
    const f = $('#racun').files[0], img = $('#prev'); img.hidden = true;
    if (!f) { $('#drop').classList.remove('has'); return; }
    $('#drop').classList.add('has');
    $('#dropTxt').querySelector('span').innerHTML = `<b>${esc(f.name)}</b><br><small>${n1.format(f.size / 1048576)} MB · kliknite za drugi fajl</small>`;
    if (f.type.startsWith('image/')) { img.src = URL.createObjectURL(f); img.hidden = false; }
    $('#eStep').textContent = '';
  });

  /* ---------- proračun ---------- */
  function mjesecno() { const k = broj($('#kwh').value); return k || broj($('#iznos').value) / CFG.cijenaKwh; }
  function sistem(kwpCilj, krov, faza) {
    const napomene = [];
    const dozv = CFG.inverteri.filter(i => faza === 'monofazni' ? i.faze === 1 : faza === 'trofazni' ? i.faze === 3 : true);
    const maxKwp = Math.max(...dozv.map(i => i.kw)) * CFG.dcAc;
    let n = Math.max(CFG.minPanela, Math.ceil(kwpCilj * 1000 / CFG.panel.w));
    if (n * CFG.panel.w / 1000 > maxKwp) {
      n = Math.floor(maxKwp * 1000 / CFG.panel.w);
      napomene.push(faza === 'monofazni' ? `Na monofaznom priključku ograničeno je na oko ${CFG.maxMonofazni} kW invertera. Za veću elektranu potreban je trofazni priključak.` : 'Za ovoliku potrošnju pravimo individualnu ponudu. Predračun je za najveći standardni sistem.');
    }
    const kwp = n * CFG.panel.w / 1000;
    const inv = dozv.filter(i => i.kw * CFG.dcAc >= kwp).sort((a, b) => a.kw - b.kw || a.faze - b.faze)[0] || dozv[dozv.length - 1];
    if (faza === 'ne-znam' && inv.faze === 3) napomene.push('Ova snaga traži trofazni priključak. Provjerićemo vaš priključak na terenu.');
    const krovNaziv = { "kosi-crijep": "kosi krov, crijep", "kosi-lim": "kosi krov, lim", "ravni": "ravni krov" }[krov];
    const stavke = [
      { opis: `${CFG.panel.naziv} ${CFG.panel.w} W`, kol: n, jm: 'kom', cijena: CFG.panel.cijena },
      { opis: `Inverter ${inv.kw} kW, ${inv.faze === 1 ? 'monofazni' : 'trofazni'}`, kol: 1, jm: 'kom', cijena: inv.cijena },
      { opis: `Nosiva konstrukcija (${krovNaziv})`, kol: n, jm: 'kom', cijena: CFG.konstrukcija[krov] },
      { opis: 'Kablovi, DC/AC zaštita i razvodni ormar', kol: 1, jm: 'kpl', cijena: Math.round(CFG.zastita.osnovno + CFG.zastita.poKwp * kwp) },
      { opis: 'Montaža i puštanje u rad', kol: kwp, jm: 'kWp', cijena: CFG.montazaPoKwp },
      { opis: 'Projektna dokumentacija i priključenje na mrežu', kol: 1, jm: 'kpl', cijena: CFG.dokumentacija }
    ];
    return { n, kwp, inv, stavke, napomene };
  }
  const zbir = st => { st.forEach(s => s.iznos = Math.round(s.kol * s.cijena * 100) / 100); const neto = st.reduce((a, s) => a + s.iznos, 0); return { neto, pdv: neto * CFG.pdv, ukupno: neto * (1 + CFG.pdv) }; };

  let izabrana = 'prep', varijante = [], godPotr = 0, brojPR = '';
  const dodaci = new Set();
  function racunaj() {
    const m = mjesecno(); godPotr = m * 12;
    if (!m) { varijante = []; return; }
    const prinos = CFG.prinos * (CFG.orijentacija[val('Orijentacija krova')] || .9);
    const potrebno = godPotr / prinos;
    varijante = CFG.varijante.map(v => {
      const s = sistem(potrebno * v.k, val('Tip krova'), val('Priključak'));
      const baza = zbir(s.stavke);
      s.proiz = s.kwp * prinos;
      s.usteda = Math.min(s.proiz, godPotr) * CFG.cijenaKwh + Math.max(0, s.proiz - godPotr) * CFG.cijenaViska;
      s.povrat = s.usteda > 0 ? baza.ukupno / s.usteda : 0;
      s.pokrivenost = godPotr ? Math.min(100, s.proiz / godPotr * 100) : 0;
      return { ...v, s, baza };
    });
  }
  const trenutna = () => varijante.find(v => v.id === (korak >= 4 ? izabrana : 'prep')) || varijante[1];
  function ponuda(v) {
    const st = v.s.stavke.map(x => ({ ...x }));
    CFG.dodaci.filter(d => dodaci.has(d.id)).forEach(d => st.push({ opis: d.naziv, kol: 1, jm: 'kom', cijena: d.cijena }));
    return { stavke: st, ...zbir(st) };
  }

  /* ---------- HUD + kuća uživo ---------- */
  function hud() {
    const v = trenutna(), h = $('#hud');
    if (!v || korak < 2) { h.classList.add('empty'); return; }
    h.classList.remove('empty');
    $('#hKwp').textContent = n1.format(v.s.kwp) + ' kWp';
    $('#hPan').textContent = v.s.n;
    $('#hProiz').textContent = n0.format(v.s.proiz);
    $('#hUst').textContent = KM0(v.s.usteda);
  }
  function kucniBroj() { const m = ($('#adresa').value.split(',')[0] || '').match(/\b(\d+[a-zA-Z]?)\b/); return m ? m[1] : ''; }
  function syncName() { house.setName($('#ime').value.trim(), kucniBroj()); }
  function syncHouse() {
    house.setRoof(val('Tip krova'));
    house.setOrientation(val('Orijentacija krova'));
    house.setPin(korak === 1 && !!pin);
    const v = trenutna(), n = korak >= 2 && v ? v.s.n : 0;
    house.setPanels(n);
    house.setInverter(n > 0);
    house.setBattery(korak >= 4 && dodaci.has('baterija'));
    house.setEV(korak >= 4 && dodaci.has('punjac'));
    house.setFlow(korak >= 4);
    syncName();
    hud();
  }
  let tmr = 0;
  const kasnije = () => { clearTimeout(tmr); tmr = setTimeout(() => { racunaj(); syncHouse(); }, 260); };
  ['#kwh', '#iznos'].forEach(s => $(s).addEventListener('input', kasnije));
  form.addEventListener('change', e => { if (e.target.type === 'radio') { racunaj(); syncHouse(); if (korak === 4) prikaziPonudu(); } });
  $('#ime').addEventListener('input', syncName);

  /* ---------- koraci ---------- */
  let korak = 1;
  function provjeri(k) {
    if (k === 1) {
      if (!pin) return 'Postavite pin na krov vaše kuće (kliknite na mapu).';
      if (!$('#adresa').value.trim()) return 'Upišite adresu kuće.';
    }
    if (k === 2) {
      if (!mjesecno()) return 'Upišite mjesečnu potrošnju u kWh ili iznos računa u KM.';
      const f = $('#racun').files[0];
      if (CFG.racunObavezan && !f) return 'Priložite sliku ili PDF računa za struju.';
      if (f && f.size > CFG.maxMB * 1048576) return `Fajl je veći od ${CFG.maxMB} MB. Uslikajte račun ponovo ili pošaljite manji PDF.`;
    }
    if (k === 3) {
      if ($('#ime').value.trim().length < 3) return 'Upišite ime i prezime.';
      if ($('#telefon').value.replace(/\D/g, '').length < 6) return 'Upišite ispravan broj telefona.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#email').value.trim())) return 'Upišite ispravan email.';
    }
    return '';
  }
  const nextLbl = { 1: 'Dalje: potrošnja i krov', 2: 'Dalje: kontakt', 3: 'Prikaži predračun' };
  function idiNa(k, kamera = true) {
    korak = k;
    $$('.step').forEach(s => s.hidden = +s.dataset.k !== k);
    $$('#prog li').forEach((d, i) => { d.classList.toggle('on', i + 1 === k); d.classList.toggle('done', i + 1 < k); });
    $('#bBack').hidden = k === 1;
    $('#bNext').hidden = k === 4; $('#bNext').textContent = nextLbl[k] || '';
    $('#bFoot').hidden = false; $('#eStep').textContent = '';
    if (k === 4) { if (!brojPR) brojPR = noviBroj(); prikaziPonudu(); }
    racunaj(); syncHouse();
    house.setStep(k);
    $('#bScroll').scrollTop = 0;
    if (k === 1 && map) setTimeout(() => map.invalidateSize(), 60);
    if (k === 1) initMap();
  }
  $('#bNext').addEventListener('click', () => { const g = provjeri(korak); $('#eStep').textContent = g; if (!g) idiNa(korak + 1); });
  $('#bBack').addEventListener('click', () => idiNa(Math.max(1, korak - 1)));
  form.addEventListener('submit', e => { if (!form.dataset.salje) e.preventDefault(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') e.preventDefault(); });
  const noviBroj = () => { const d = new Date(); return `PR-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`; };

  /* ---------- korak 4: ponuda ---------- */
  function prikaziPonudu() {
    racunaj();
    if (!varijante.length) return;
    $('#vars').innerHTML = varijante.map(v => `<button type="button" class="var" data-v="${v.id}" aria-pressed="${v.id === izabrana}">
      <span class="r"></span><b>${n1.format(v.s.kwp)} kWp${v.id === 'prep' ? '<span class="tag">Preporuka</span>' : ''}</b>
      <span class="p">${KM0(v.baza.ukupno)}</span><small>${esc(v.naziv)} · ${v.s.n} panela · pokriva ~${n0.format(v.s.pokrivenost)}% potrošnje</small></button>`).join('');
    $$('.var').forEach(b => b.addEventListener('click', () => { izabrana = b.dataset.v; prikaziPonudu(); syncHouse(); }));
    const v = trenutna(), s = v.s, p = ponuda(v);
    $('#total').innerHTML = `<div class="row1"><span>Ukupno sa PDV-om</span><span class="big">${KM(p.ukupno)}</span></div>
      <dl><div><dt>Snaga</dt><dd>${n1.format(s.kwp)} kWp · ${s.n} panela</dd></div>
      <div><dt>Proizvodnja godišnje</dt><dd>${n0.format(s.proiz)} kWh</dd></div>
      <div><dt>Ušteda godišnje</dt><dd>${KM0(s.usteda)}</dd></div>
      <div><dt>Povrat ulaganja u elektranu</dt><dd>~${n1.format(s.povrat)} godina</dd></div></dl>`;
    $('#upoz').textContent = s.napomene.join(' ');
    $('#pr').innerHTML = predracunHTML(v, p);
  }
  function predracunHTML(v, p) {
    const s = v.s, d = new Date(), vazi = new Date(Date.now() + CFG.vaziDana * 864e5), dat = datum;
    return `<p class="prmeta">Broj ${esc(brojPR)} · ${dat(d)} · važi do ${dat(vazi)}<br>Kupac: ${esc($('#ime').value)}, ${esc($('#adresa').value)}</p>
      <table><thead><tr><th>Stavka</th><th class="n">Kol.</th><th class="n">Iznos</th></tr></thead>
      <tbody>${p.stavke.map(x => `<tr><td>${esc(x.opis)}<br><small>${KM(x.cijena)} / ${x.jm}</small></td><td class="n">${n1.format(x.kol)} ${x.jm}</td><td class="n">${KM(x.iznos)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">Osnovica</td><td class="n">${KM(p.neto)}</td></tr><tr><td colspan="2">PDV ${n0.format(CFG.pdv * 100)}%</td><td class="n">${KM(p.pdv)}</td></tr>
      <tr class="tot"><td colspan="2">Ukupno</td><td class="n">${KM(p.ukupno)}</td></tr></tfoot></table>
      <p class="hint">Informativni predračun na osnovu podataka koje ste unijeli. Konačna cijena se potvrđuje nakon izlaska na teren. Ušteda je procjena po cijeni struje od ${n2.format(CFG.cijenaKwh)} KM/kWh. Potrebna površina krova: oko ${n0.format(s.n * CFG.panel.m2)} m².</p>`;
  }
  $('#extras').addEventListener('change', e => {
    const id = e.target.dataset.dodatak; if (!id) return;
    e.target.checked ? dodaci.add(id) : dodaci.delete(id);
    prikaziPonudu(); syncHouse();
  });
  $('#print').addEventListener('click', () => {
    const v = trenutna(); if (!v) return;
    $('#printArea').innerHTML = `<div class="head"><div><h1>Predračun</h1>Solarna elektrana ${n1.format(v.s.kwp)} kWp</div><div><b>${esc(CFG.firma)}</b><br>${esc(CFG.adresaFirme)}<br>${esc(CFG.telefon)}<br>${esc(CFG.email)}</div></div>${predracunHTML(v, ponuda(v))}`;
    window.print();
  });

  /* ---------- prihvati / odbij ---------- */
  let gotovo = false, cekanje = 0, okvirTimer = 0;
  function popuniSkrivena() {
    const v = trenutna(), s = v.s, p = ponuda(v), ll = pin.getLatLng(), ime = $('#ime').value.trim();
    const set = (id, x) => { $('#' + id).value = x; };
    set('h_broj', brojPR); set('h_var', v.naziv); set('h_kwp', n1.format(s.kwp));
    set('h_pan', `${s.n} × ${CFG.panel.w} W`); set('h_inv', `${s.inv.kw} kW ${s.inv.faze === 1 ? 'monofazni' : 'trofazni'}`);
    set('h_dod', CFG.dodaci.filter(d => dodaci.has(d.id)).map(d => d.naziv).join(', ') || 'Nema');
    set('h_uk', `${KM(p.ukupno)} (osnovica ${KM(p.neto)} + PDV ${KM(p.pdv)})`);
    set('h_stavke', p.stavke.map(x => `${x.opis}: ${n1.format(x.kol)} ${x.jm} × ${KM(x.cijena)} = ${KM(x.iznos)}`).join('\n'));
    set('h_god', n0.format(godPotr)); set('h_proiz', n0.format(s.proiz));
    set('h_map', `https://www.google.com/maps?q=${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}&t=k`);
    set('h_koord', `${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}`);
    set('h_subj', `Prihvaćen predračun ${brojPR} – ${ime}, ${n1.format(s.kwp)} kWp, ${KM(p.ukupno)}`);
    set('h_next', location.origin + location.pathname + '?poslano=1');
    set('h_auto', `Poštovani/a ${ime}, hvala što ste prihvatili predračun ${brojPR} za solarnu elektranu ${n1.format(s.kwp)} kWp (${KM(p.ukupno)} sa PDV-om). Javit ćemo vam se uskoro radi izlaska na teren. ${CFG.firma}, ${CFG.telefon}`);
  }
  function posalji(target) {
    form.action = 'https://formsubmit.co/' + encodeURIComponent(CFG.email);
    form.target = target; form.dataset.salje = '1';
    try { form.submit(); } finally { delete form.dataset.salje; }
  }
  $('#prihvati').addEventListener('click', () => {
    const e4 = $('#e4');
    for (const k of [1, 2, 3]) { const g = provjeri(k); if (g) { e4.textContent = g; return; } }
    if (!$('#saglasan').checked) { e4.textContent = 'Označite kvadratić da prihvatate predračun.'; return; }
    if (!/^https?:$/.test(location.protocol)) { e4.textContent = 'Slanje radi samo kad je sajt postavljen na internet (adresa počinje sa https://).'; return; }
    e4.textContent = ''; popuniSkrivena();
    $('#salje').hidden = false;
    const fail = () => {
      clearTimeout(cekanje); clearTimeout(okvirTimer); if (gotovo) return; $('#salje').hidden = true;
      e4.innerHTML = `Nismo dobili potvrdu da je predračun stigao. <button type="button" class="btn link" id="ponovo">Pošalji ponovo</button> ili nas nazovite na ${esc(CFG.telefon)}.`;
      $('#ponovo').addEventListener('click', () => { e4.textContent = ''; $('#salje').hidden = false; posalji('_self'); });
    };
    cekanje = setTimeout(fail, 45000);
    const okvir = $('#slanje');
    okvir.onload = () => { clearTimeout(okvirTimer); okvirTimer = setTimeout(fail, 2500); };
    posalji('slanje');
  });
  addEventListener('message', e => { if (e.origin === location.origin && e.data === 'solar-poslano') prikaziHvala(); });
  function prikaziHvala() {
    clearTimeout(cekanje); clearTimeout(okvirTimer); gotovo = true;
    $('#salje').hidden = true; form.hidden = true; $('#bFoot').hidden = true; $('#odbijeno').hidden = true;
    const ime = $('#ime').value.trim(); $('#hvalaIme').textContent = ime ? ', ' + ime : '';
    $('#hvala').hidden = false;
    body.classList.add('night'); house.setNight(true); house.setFlow(true); house.setStep('done');
    $$('#prog li').forEach(d => { d.classList.remove('on'); d.classList.add('done'); });
  }
  function resetPoslije() { gotovo = false; form.hidden = false; $('#hvala').hidden = true; $('#saglasan').checked = false; brojPR = ''; korak = 4; }
  $('#odbij').addEventListener('click', () => { form.hidden = true; $('#bFoot').hidden = true; $('#odbijeno').hidden = false; house.setFlow(false); });
  $('#izmijeni').addEventListener('click', () => { $('#odbijeno').hidden = true; form.hidden = false; idiNa(4); });
}
