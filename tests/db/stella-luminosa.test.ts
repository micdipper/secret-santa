import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

// Gruppo con i 25 giochi già finiti (tutti nel passato). `punteggi[m][k]` = punteggio del membro m al gioco k+1 (null = non ha giocato).
function gruppoFinito(punteggi: (number | null)[][], giochiDecisi = 25) {
  const g = gruppoConMembri(punteggi.length);
  admin(`update public.groups set exchange_date = current_date + 60 where id='${g.gruppo}'`);
  admin(`update public.group_games set day = current_date - 40 + game where group_id='${g.gruppo}' and game <= ${giochiDecisi}`);
  if (giochiDecisi < 25) admin(`update public.group_games set day = current_date + 10 + game where group_id='${g.gruppo}' and game > ${giochiDecisi}`);
  const membri = g.utenti.map((u) => idMembroDi(g.gruppo, u));
  punteggi.forEach((riga, m) =>
    riga.forEach((s, k) => {
      if (s === null) return;
      admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
             values ('${g.gruppo}', '${membri[m]}', ${k + 1}, 1, 1, now() - interval '30 days', now() - interval '30 days' + interval '1 minute', ${s})`);
    }),
  );
  return { ...g, membri };
}
const stella = (utente: string | null, gruppo: string) => come(utente, `select public.stella_luminosa('${gruppo}')`);
const tutti = (f: (k: number) => number | null) => Array.from({ length: 25 }, (_, k) => f(k));

describe("stella luminosa", () => {
  it("va a chi ha giocato tutti i giochi con la somma delle posizioni più alta", () => {
    // Uno sempre 1°, Due sempre 2°, Tre sempre 3° → il peggiore è Tre (somma 75)
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200), tutti(() => 100)]);
    const r = JSON.parse(stella(g.utenti[0], g.gruppo).out);
    expect(r.pronta).toBe(true);
    expect(r.member_id).toBe(g.membri[2]);
    expect(r.somma).toBe(75);
  });
  it("chi non ha giocato tutti i giochi non può averla, anche se è sempre ultimo", () => {
    const g = gruppoFinito([tutti(() => 300), tutti((k) => (k === 0 ? null : 200)), tutti(() => 100)]);
    const r = JSON.parse(stella(g.utenti[0], g.gruppo).out);
    expect(r.member_id).toBe(g.membri[2]); // Due ha saltato il gioco 1
    expect(r.somma).toBe(74); // Tre: 2° al gioco 1 (Due non c'è), 3° negli altri 24
  });
  it("nessuno ha giocato tutto: la stella è accesa ma senza proprietario", () => {
    const g = gruppoFinito([tutti((k) => (k === 0 ? null : 300)), tutti((k) => (k === 1 ? null : 200))]);
    const r = JSON.parse(stella(g.utenti[0], g.gruppo).out);
    expect(r).toEqual({ pronta: true, member_id: null, somma: null });
  });
  it("con due sole persone la somma più alta è di chi è stato più spesso ultimo", () => {
    // Uno è 1° ai giochi dispari e 2° ai pari (13 pari… i giochi sono 1-25: 13 dispari, 12 pari)
    const g = gruppoFinito([tutti((k) => (k % 2 === 0 ? 300 : 200)), tutti((k) => (k % 2 === 0 ? 200 : 290))]);
    const r = JSON.parse(stella(g.utenti[0], g.gruppo).out);
    expect(r.member_id).toBe(g.membri[1]); // Due: 13×2 + 12×1 = 38; Uno: 13×1 + 12×2 = 37
    expect(r.somma).toBe(38);
  });
  it("finché manca anche un solo gioco non è pronta", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200), tutti(() => 100)], 24);
    expect(JSON.parse(stella(g.utenti[0], g.gruppo).out)).toEqual({ pronta: false, member_id: null, somma: null });
  });
  it("la vedono solo i membri del gruppo", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200), tutti(() => 100)]);
    expect(stella(nuovoUtente(), g.gruppo).err).toContain("Non fai parte");
    expect(stella(null, g.gruppo).ok).toBe(false);
  });
});
