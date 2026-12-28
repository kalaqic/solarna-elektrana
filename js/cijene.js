/* Pravila obračuna. Same cijene ovdje NISU upisane: one stoje u admin panelu (na serveru).
   P = postavke iz admin panela. Sajtu se šalje samo tabela gotovih iznosa po broju panela,
   tako da kupac nigdje ne vidi pojedinačne stavke. */
import { dimenzije } from './geo.js';

/* obračunska snaga: zaokruženo naniže na 0,5 kW (18 × 585 W = 10,53 → 10,5 kW; 86 × 585 W = 50,31 → 50 kW) */
export const obracunskiKw = kwp => Math.floor(kwp * 2 + 1e-6) / 2;
export const inverterZa = (P, kwp) => [...P.inverteri].sort((a, b) => a.kw - b.kw).find(i => i.kw * (1 + P.preopterecenje / 100) + 1e-9 >= kwp) || null;
export const najviseKwp = P => Math.max(0, ...P.inverteri.map(i => i.kw)) * (1 + P.preopterecenje / 100);

export function stavkeZa(P, panel, n, pokrov) {
  const kwp = n * panel.wp / 1000, kw = obracunskiKw(kwp), inv = inverterZa(P, kwp), S = P.stavke;
  if (!inv || n < 1) return null;
  const malo = kw <= P.granica + 1e-9;
  const st = [
    { o: `Solarni panel ${panel.wp} W`, k: n, j: 'kom', c: panel.c },
    { o: `Konstrukcija za krov s ${pokrov === 'lim' ? 'limom' : 'crijepom'}`, k: kw, j: 'kW', c: S[pokrov === 'lim' ? 'konstrukcija_lim' : 'konstrukcija_crijep'] },
    { o: `${inv.naziv} ${String(inv.kw).replace('.', ',')} kW`, k: 1, j: 'kom', c: inv.c },
    { o: 'Montaža', k: kw, j: 'kW', c: S.montaza },
    { o: 'Elektro faza', k: kw, j: 'kW', c: S.elektro_faza },
    { o: 'Ostali potrošni materijali', k: kw, j: 'kW', c: S.potrosni },
    ...(malo ? [
      { o: 'Generatorsko mjerno mjesto (GMM)', k: 1, j: 'kom', c: S.gmm },
      { o: 'Takse, idejni projekat i papirologija', k: 1, j: 'elektrana', c: S.takse }
    ] : [
      { o: 'Elektro ormar', k: 1, j: 'kom', c: S.ormar },
      { o: 'Projekat', k: 1, j: 'elektrana', c: S.projekat }
    ])
  ].filter(x => x.c > 0).map(x => ({ ...x, i: Math.round(x.k * x.c * 100) / 100 }));
  const neto = Math.round(st.reduce((s, x) => s + x.i, 0) * 100) / 100, pdv = Math.round(neto * P.pdv) / 100;
  return { st, neto, pdv, uk: Math.round((neto + pdv) * 100) / 100, inv, kw, kwp, malo };
}

/* javna tabela: gotovi iznosi sa PDV-om za svaki broj panela sa lagera */
export function javnaTabela(P) {
  const max = najviseKwp(P);
  const inverteri = [...P.inverteri].sort((a, b) => a.kw - b.kw);
  return {
    granica: P.granica, pdv: P.pdv, minPanela: P.minPanela, prodaja: P.prodaja,
    rast: P.rast / 100, degradacija: P.degradacija / 100, zamjenaGod: P.zamjenaGod,
    // trošak zamjene invertera zaokružen naviše na 500 KM
    inverteri: inverteri.map(i => ({ kw: i.kw, naziv: `${String(i.kw).replace('.', ',')} kW${/hibrid/i.test(i.naziv) ? ', hibridni' : ''}`, zamjena: Math.ceil(i.c * (1 + P.pdv / 100) / 500) * 500 })),
    paneli: P.paneli.filter(p => p.lager && p.wp > 0 && p.c > 0).map(p => {
      const nMax = Math.floor(max * 1000 / p.wp + 1e-9), red = { crijep: [0], lim: [0], inv: [0] };
      for (let n = 1; n <= nMax; n++) {
        const a = stavkeZa(P, p, n, 'crijep'), b = stavkeZa(P, p, n, 'lim');
        red.crijep.push(a.uk); red.lim.push(b.uk); red.inv.push(inverteri.findIndex(i => i.kw === a.inv.kw));
      }
      return { wp: p.wp, ...dimenzije(p.wp), ...red };
    })
  };
}
