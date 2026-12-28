/* Veza sa serverom: zajednička za sve stranice */
import { API, FIRMA } from './config.js';
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const firma = { ...FIRMA };
/* mejl se ne vidi nigdje dok ga kupac ne zatreba (kontakt ili slanje ponude) */
export const MEJL = () => atob([...firma.m].reverse().join(''));
let zeton = '';                                  // potpisano vrijeme otvaranja stranice, zaštita od botova
export async function javno() { const j = await (await fetch(API + '?a=javno')).json(); if (j.zeton) zeton = j.zeton; return j; }
/* Cloudflare Turnstile: pojavi se tek kad su na serveru upisani ključevi */
export function turnstile(kljuc) {
  if (!kljuc) return;
  window.cfSpreman = () => $$('[data-cf]').forEach(el => { el.dataset.w = window.turnstile.render(el, { sitekey: kljuc, language: 'bs', callback: t => { el.dataset.t = t; }, 'expired-callback': () => { el.dataset.t = ''; } }); });
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=cfSpreman'; s.async = true; document.head.appendChild(s);
}
export async function api(a, d = {}) {
  if (!API) throw new Error(`Slanje još nije uključeno. Pišite nam na ${MEJL()}`);
  let r;
  const cf = $(`[data-cf="${a}"]`);
  try {
    if (!zeton) { await javno(); await new Promise(k => setTimeout(k, 5000)); }
    const salji = async () => (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a, ...d, z: zeton, cf: (cf && cf.dataset.t) || '' }) })).json();
    r = await salji();
    // stranica je bila predugo otvorena: uzmi novo vrijeme, sačekaj i pošalji još jednom
    if (r.zeton) { zeton = r.zeton; await new Promise(k => setTimeout(k, 5000)); r = await salji(); }
  } catch (e) { throw new Error(`Nema veze sa serverom. Probajte ponovo ili nam pišite na ${MEJL()}`); }
  if (cf && cf.dataset.w && window.turnstile) { cf.dataset.t = ''; window.turnstile.reset(cf.dataset.w); }
  if (!r.ok) throw new Error(r.greska || 'Nešto nije uspjelo. Probajte ponovo.');
  return r;
}
/* podaci o firmi u dnu stranice */
export function upisiFirmu(f) {
  if (f) Object.assign(firma, f); const F = firma;
  const d = $('#dno'); if (d) d.textContent = [F.naziv, F.adresa, F.jib && 'JIB ' + F.jib].filter(Boolean).join(' · ');
  $$('[data-firma]').forEach(e => { if (F[e.dataset.firma]) e.textContent = F[e.dataset.firma]; });
}
export function pokaziMejl() { $$('[data-mejl]').forEach(a => { a.textContent = MEJL(); a.href = 'mailto:' + MEJL(); }); }
upisiFirmu();
