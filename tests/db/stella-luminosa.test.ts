import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

// Gruppo con i 25 giochi già finiti. `punteggi[m][k]` = punteggio del membro m al gioco k+1 (null = non ha giocato).
function gruppoFinito(punteggi: (number | null)[][], giochiDecisi = 25) {
  const g = gruppoConMembri(punteggi.length);
  admin(`update public.groups set exchange_date = current_date + 60 where id='${g.gruppo}'`);
  admin(`update public.group_games set day = current_date - 40 + game where group_id='${g.gruppo}' and game <= ${giochiDecisi}`);
  if (giochiDecisi < 25) admin(`update public.group_games set day = current_date + 10 + game where group_id='${g.gruppo}' and game > ${giochiDecisi}`);
  const membri = g.utenti.map((u) => idMembroDi(g.gruppo, u));
  admin(`insert into public.albero (group_id) values ('${g.gruppo}') on conflict do nothing`);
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
const leggi = (utente: string, gruppo: string) => JSON.parse(stella(utente, gruppo).out);
const tutti = (f: (k: number) => number | null) => Array.from({ length: 25 }, (_, k) => f(k));

describe("stella luminosa: a chi va", () => {
  it("va a chi ha la somma dei punteggi più alta, anche senza aver mai vinto un gioco", () => {
    // Uno vince 12 giochi con 300 ma ne perde 13 con 10 → 3730; Due arriva sempre secondo con 200 → 5000
    const g = gruppoFinito([tutti((k) => (k < 12 ? 300 : 10)), tutti((k) => (k < 12 ? 200 : 250))]);
    const r = leggi(g.utenti[0], g.gruppo);
    expect(r.pronta).toBe(true);
    expect(r.member_id).toBe(g.membri[1]);
    expect(Number(r.somma)).toBe(12 * 200 + 13 * 250);
  });
  it("chi non ha giocato a tutti i giochi passa dopo chi li ha giocati tutti, anche con più punti", () => {
    const g = gruppoFinito([tutti((k) => (k === 0 ? null : 900)), tutti(() => 100)]);
    expect(leggi(g.utenti[0], g.gruppo).member_id).toBe(g.membri[1]);
  });
  it("conta il migliore dei tentativi di ogni gioco", () => {
    const g = gruppoFinito([tutti(() => 100), tutti(() => 90)]);
    admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
           values ('${g.gruppo}', '${g.membri[1]}', 1, 2, 1, now() - interval '29 days', now() - interval '29 days' + interval '1 minute', 500)`);
    const r = leggi(g.utenti[0], g.gruppo);
    expect(r.member_id).toBe(g.membri[1]); // 500 + 24×90 = 2660 contro 2500
    expect(Number(r.somma)).toBe(500 + 24 * 90);
  });
  it("nessuno ha giocato niente: nessuna proprietaria e la stella è già a posto", () => {
    const g = gruppoFinito([[], []]);
    expect(leggi(g.utenti[0], g.gruppo)).toMatchObject({ pronta: true, member_id: null, messa: true });
  });
  it("finché manca anche un solo gioco non è pronta", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200), tutti(() => 100)], 24);
    expect(leggi(g.utenti[0], g.gruppo)).toMatchObject({ pronta: false, member_id: null, messa: false });
  });
  it("la vedono solo i membri del gruppo", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200)]);
    expect(stella(nuovoUtente(), g.gruppo).err).toContain("Non fai parte");
    expect(stella(null, g.gruppo).ok).toBe(false);
  });
});

describe("stella luminosa: la scena e la stella appesa", () => {
  const prepara = () => gruppoFinito([tutti(() => 300), tutti(() => 200), tutti(() => 100)]); // la stella è di Uno
  it("la scena parte una volta sola per tutto il gruppo, da chiunque", () => {
    const g = prepara();
    expect(leggi(g.utenti[1], g.gruppo).scena_secondi).toBeNull();
    expect(come(g.utenti[2], `select public.avvia_stella_scena('${g.gruppo}')`).ok).toBe(true);
    const primo = admin(`select stella_scena_il from public.albero where group_id='${g.gruppo}'`);
    expect(come(g.utenti[1], `select public.avvia_stella_scena('${g.gruppo}')`).ok).toBe(true);
    expect(admin(`select stella_scena_il from public.albero where group_id='${g.gruppo}'`)).toBe(primo);
    expect(leggi(g.utenti[1], g.gruppo).scena_secondi).not.toBeNull();
  });
  it("la scena non parte se la stella non è pronta e non parte per un estraneo", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200)], 24);
    expect(come(g.utenti[0], `select public.avvia_stella_scena('${g.gruppo}')`).err).toContain("non è pronta");
    const p = prepara();
    expect(come(nuovoUtente(), `select public.avvia_stella_scena('${p.gruppo}')`).ok).toBe(false);
  });
  it("la appende solo chi la riceve, dopo l'inizio della scena, una volta sola", () => {
    const g = prepara();
    expect(come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`).err).toContain("scena non è ancora partita");
    come(g.utenti[1], `select public.avvia_stella_scena('${g.gruppo}')`);
    expect(come(g.utenti[1], `select public.appendi_stella('${g.gruppo}')`).err).toContain("solo chi la riceve");
    expect(come(g.utenti[2], `select public.appendi_stella('${g.gruppo}')`).err).toContain("solo chi la riceve");
    expect(come(nuovoUtente(), `select public.appendi_stella('${g.gruppo}')`).ok).toBe(false);
    expect(leggi(g.utenti[1], g.gruppo).messa).toBe(false);
    expect(come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`).ok).toBe(true);
    expect(leggi(g.utenti[2], g.gruppo).messa).toBe(true);
    expect(come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`).err).toContain("già sull'albero");
  });
  it("dopo che la stella è sull'albero la scena non riparte", () => {
    const g = prepara();
    come(g.utenti[1], `select public.avvia_stella_scena('${g.gruppo}')`);
    come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`);
    expect(come(g.utenti[1], `select public.avvia_stella_scena('${g.gruppo}')`).err).toContain("non è pronta");
  });
});

describe("stella luminosa: si sblocca il giorno dopo l'ultimo gioco alle 18", () => {
  const prepara = (giorno25: string) => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200)]);
    admin(`update public.group_games set day = ${giorno25} where group_id='${g.gruppo}' and game = 25`);
    come(g.utenti[1], `select public.avvia_stella_scena('${g.gruppo}')`);
    return g;
  };
  const secondiAttesi = (g: { gruppo: string }) => Number(admin(`select greatest(0, ceil(extract(epoch from ((day + 1)::timestamp at time zone 'Europe/Rome') + interval '18 hours' - now()))) from public.group_games where group_id='${g.gruppo}' and game = 25`));
  it("già passate le 18 del giorno dopo: sbloccata e si può appendere", () => {
    const g = prepara("current_date - 10");
    expect(leggi(g.utenti[1], g.gruppo).sblocca_tra).toBe(0);
    expect(come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`).ok).toBe(true);
  });
  it("ultimo gioco ieri: il conto alla rovescia è quello esatto fino alle 18 di oggi e, prima, non si appende", () => {
    const g = prepara("current_date - 1");
    const attesi = secondiAttesi(g);
    const r = leggi(g.utenti[1], g.gruppo);
    expect(r.pronta).toBe(true);
    expect(Math.abs(r.sblocca_tra - attesi)).toBeLessThanOrEqual(3);
    const prima = come(g.utenti[0], `select public.appendi_stella('${g.gruppo}')`);
    if (attesi > 3) {
      expect(prima.err).toContain("dalle 18");
      expect(leggi(g.utenti[1], g.gruppo).messa).toBe(false);
    } else expect(prima.ok).toBe(true);
  });
  it("giochi non finiti: niente conto alla rovescia", () => {
    const g = gruppoFinito([tutti(() => 300), tutti(() => 200)], 24);
    expect(leggi(g.utenti[0], g.gruppo).sblocca_tra).toBeNull();
  });
});

