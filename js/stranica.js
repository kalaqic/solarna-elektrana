/* Stranice O firmi, Projekti i Recenzije */
import { API } from './config.js';
import { $, $$, esc, api, javno, turnstile, upisiFirmu } from './veza.js';

const zvijezde = n => `<span class="zv" role="img" aria-label="Ocjena ${n} od 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
function recenzije(R) {
  if (R.length) $('#recLista').innerHTML = R.map(r => `<article>${zvijezde(r.ocjena)}<p>${esc(r.tekst)}</p><b>${esc(r.ime)}</b>${r.mjesto ? `<small>${esc(r.mjesto)}</small>` : ''}</article>`).join('');
}
function projekti(R) {
  if (!R.length) return;
  $('#projLista').innerHTML = R.map(p => `<article data-id="${esc(p.id)}"><div class="ps">${p.slika ? '' : '<img src="img/logo.png" alt="" class="nema">'}</div><b>${esc(p.naziv)}</b><small>${esc([p.mjesto, p.kwp && String(p.kwp).replace('.', ',') + ' kWp'].filter(Boolean).join(' · '))}</small>${p.opis ? `<p>${esc(p.opis)}</p>` : ''}</article>`).join('');
  // fotografije se učitavaju tek kad dođu na ekran
  const io = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const id = e.target.dataset.id, x = R.find(p => String(p.id) === id);
    if (!x || !x.slika) return;
    try { const r = await (await fetch(`${API}?a=slika&id=${encodeURIComponent(id)}`)).json(); if (r.ok && /^data:image\/(jpeg|png);base64,/.test(r.slika)) { const im = new Image(); im.alt = ['Solarna elektrana', x.naziv, x.mjesto, x.kwp && String(x.kwp).replace('.', ',') + ' kWp'].filter(Boolean).join(', '); im.src = r.slika; e.target.querySelector('.ps').replaceChildren(im); } } catch (g) {}
  }), { rootMargin: '300px' });
  $$('#projLista article').forEach(a => io.observe(a));
}
(async () => {
  if (!API) return;
  try { const j = await javno(); if (!j.ok) return; upisiFirmu(j.firma); if ($('#projLista')) projekti(j.projekti); if ($('#recLista')) { recenzije(j.recenzije); turnstile(j.turnstile); } }
  catch (e) { console.warn('Server se ne javlja.', e); }
})();
const forma = $('#recForm');
if (forma) forma.addEventListener('submit', async e => {
  e.preventDefault(); const f = forma, er = $('#recErr'), b = f.querySelector('button'), oc = f.querySelector('input[name=ocjena]:checked');
  er.textContent = !oc ? 'Izaberite ocjenu.' : f.ime.value.trim().length < 2 ? 'Upišite ime.' : f.tekst.value.trim().length < 5 ? 'Napišite nekoliko riječi.' : '';
  if (er.textContent) return;
  b.disabled = true;
  try { await api('recenzija', { ime: f.ime.value, mjesto: f.mjesto.value, tekst: f.tekst.value, ocjena: +oc.value, zamka: f.zamka.value }); f.innerHTML = '<h2>Hvala na recenziji!</h2><p class="muted">Objavićemo je čim je pregledamo.</p>'; }
  catch (g) { er.textContent = g.message; b.disabled = false; }
});
