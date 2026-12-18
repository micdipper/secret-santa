import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GIOCHI, REGOLE_SERVER, TENTATIVI } from "../../lib/giochi/elenco";
import { admin, avviaGiochi, calendarioFinoAl, come, comeAlle, conImpostazione, giorno, gruppoConMembri, idMembroDi, nuovoUtente, orario, piuSecondi } from "./aiuti";

// Qui i 5 giochi già sul sito si chiamano 1..5 e nel database sono 21..25 (DB = n + 20). Il calendario è quello dell'avvio
// dell'organizzatore (25 giorni di fila), spostato perché il gioco 25 cada il giorno `scambio`: il gioco n (1..5) è aperto nel giorno
// (scambio − (5 − n)). Gli altri 20 giochi (1-20 del database) non si toccano qui.
const DB = 20;
const gruppoGiochi = (n = 4) => {
  const g = gruppoConMembri(n);
  const scambio = giorno(30);
  avviaGiochi(g);
  calendarioFinoAl(g.gruppo, scambio);
  const giornoDi = (gioco: number) => admin(`select ('${scambio}'::date - ${5 - gioco})::text`);
  return { ...g, scambio, giornoDi, apre: (gioco: number) => orario(giornoDi(gioco), "00:00:00"), mezzogiorno: (gioco: number) => orario(giornoDi(gioco)) };
};
type G = ReturnType<typeof gruppoGiochi>;

const inizia = (g: G, utente: string | null, gioco: number, ora: string) =>
  comeAlle(ora, utente, `select public.start_game_run('${g.gruppo}', ${gioco + DB})`);
const finisci = (utente: string | null, partita: string, punti: number | null, ora: string, stats = "null") =>
  comeAlle(ora, utente, `select public.finish_game_run('${partita}', ${punti === null ? "null" : punti}, ${stats})`);
const idPartita = (r: { out: string }) => (JSON.parse(r.out) as { id: string }).id;
/** Gioca una partita intera: parte a mezzogiorno del giorno del gioco, finisce dopo `secondi`. */
const gioca = (g: G, utente: string, gioco: number, secondi: number, punti: number) => {
  const inizio = g.mezzogiorno(gioco);
  const r = inizia(g, utente, gioco, inizio);
  expect(r.ok, r.err).toBe(true);
  const f = finisci(utente, idPartita(r), punti, piuSecondi(inizio, secondi));
  expect(f.ok, f.err).toBe(true);
  return JSON.parse(f.out) as { valida: boolean; score: number; record: boolean; migliore: number; posizione: number; rimasti: number };
};

// In produzione l'interruttore può essere acceso (manutenzione): per questi test i giochi sono aperti.
const interruttore = (v: number) => admin(`update private.impostazioni set valore = ${v} where chiave = 'giochi_manutenzione'`);
beforeAll(() => interruttore(0));
afterAll(() => interruttore(1));

describe("manutenzione: l'interruttore blocca ogni partita", () => {
  it("con l'interruttore acceso start_game_run risponde GIOCHI_MANUTENZIONE, spento si gioca", () => {
    const g = gruppoGiochi(3);
    interruttore(1);
    expect(inizia(g, g.utenti[1], 1, g.mezzogiorno(1)).err).toContain("GIOCHI_MANUTENZIONE");
    interruttore(0);
    expect(inizia(g, g.utenti[1], 1, g.mezzogiorno(1)).ok).toBe(true);
  });
});

describe("i giochi li avvia l'organizzatore, indipendentemente dalla data dello scambio", () => {
  it("un gruppo nuovo non ha i giochi, anche con una data dello scambio vicina o lontana", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(40)}' where id='${g.gruppo}'`);
    expect(come(g.utenti[1], `select public.start_game_run('${g.gruppo}', 21)`).err).toContain("non ha i giochi");
    const r = JSON.parse(come(g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out);
    expect(r.attivi).toBe(false);
    expect(r.giochi).toEqual([]);
    expect(admin(`select giochi_attivi from public.groups where id='${g.gruppo}'`)).toBe("f");
  });
  it("avviati: 25 giorni di fila da domani, il primo si apre alla mezzanotte (oggi sono tutti ancora bloccati)", () => {
    const g = gruppoConMembri(3);
    avviaGiochi(g);
    expect(admin(`select giochi_attivi from public.groups where id='${g.gruppo}'`)).toBe("t");
    expect(admin(`select count(*) || '|' || min(day)::text || '|' || max(day)::text from public.group_games where group_id='${g.gruppo}'`)).toBe(`25|${giorno(1)}|${giorno(25)}`);
    const r = JSON.parse(come(g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out);
    expect(r.attivi).toBe(true);
    expect((r.giochi as { n: number; stato: string }[]).map((x) => x.n)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect((r.giochi as { stato: string }[]).every((x) => x.stato === "bloccato")).toBe(true);
    expect(come(g.utenti[1], `select public.start_game_run('${g.gruppo}', 1)`).err).toContain("non è ancora aperto");
  });
  it("il gioco 1 si apre a mezzanotte di domani", () => {
    const g = gruppoConMembri(3);
    avviaGiochi(g);
    const stato1 = (ora: string) => (JSON.parse(comeAlle(ora, g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out).giochi as { n: number; stato: string }[])[0].stato;
    expect(stato1(piuSecondi(orario(giorno(1), "00:00:00"), -1))).toBe("bloccato");
    expect(stato1(orario(giorno(1), "00:00:00"))).toBe("aperto");
    expect(comeAlle(orario(giorno(1), "12:00:00"), g.utenti[1], `select public.start_game_run('${g.gruppo}', 1)`).ok).toBe(true);
  });
  it("solo l'organizzatore li avvia, e una volta sola", () => {
    const g = gruppoConMembri(3);
    expect(come(g.utenti[1], `select public.avvia_giochi('${g.gruppo}')`).err).toContain("Solo l'organizzatore");
    expect(come(nuovoUtente(), `select public.avvia_giochi('${g.gruppo}')`).err).toContain("Solo l'organizzatore");
    expect(come(null, `select public.avvia_giochi('${g.gruppo}')`).ok).toBe(false);
    expect(admin(`select count(*) from public.group_games where group_id='${g.gruppo}'`)).toBe("0");
    avviaGiochi(g);
    expect(come(g.organizzatore, `select public.avvia_giochi('${g.gruppo}')`).err).toContain("già stati avviati");
    expect(admin(`select count(*) from public.group_games where group_id='${g.gruppo}'`)).toBe("25");
  });
  it("cambiare o togliere la data dello scambio non sposta né blocca i giochi", () => {
    const g = gruppoConMembri(3);
    avviaGiochi(g);
    const calendario = () => admin(`select string_agg(game || ':' || day, ',' order by game) from public.group_games where group_id='${g.gruppo}'`);
    const prima = calendario();
    for (const d of [`'${giorno(3)}'`, `'${giorno(40)}'`, "null", `'${giorno(-5)}'`]) {
      expect(come(g.organizzatore, `update public.groups set exchange_date = ${d} where id='${g.gruppo}'`).ok, d).toBe(true);
      expect(calendario()).toBe(prima);
    }
    // anche prima dell'avvio: la data non crea giochi
    const h = gruppoConMembri(3);
    expect(come(h.organizzatore, `update public.groups set exchange_date = '${giorno(40)}' where id='${h.gruppo}'`).ok).toBe(true);
    expect(admin(`select count(*) from public.group_games where group_id='${h.gruppo}'`)).toBe("0");
  });
  it("giochi_persi_avvio: nessuno lontano dal 31 gennaio; solo i membri lo chiedono", () => {
    const g = gruppoConMembri(3);
    conImpostazione("fine_senza_data", giorno(100).replace(/-/g, ""), () => {
      expect(come(g.utenti[1], `select public.giochi_persi_avvio('${g.gruppo}')`).out).toBe("0");
    });
    expect(come(nuovoUtente(), `select public.giochi_persi_avvio('${g.gruppo}')`).out).toBe("");
  });
  it("giochi_persi_avvio: con il tetto a N giorni da oggi, si perdono i giochi che cadono dal tetto in poi", () => {
    const g = gruppoConMembri(3);
    const persi = (tetto: number) =>
      conImpostazione("fine_senza_data", giorno(tetto).replace(/-/g, ""), () => Number(come(g.utenti[1], `select public.giochi_persi_avvio('${g.gruppo}')`).out));
    expect(persi(26)).toBe(0); // il 25° gioco cade il giorno +25: si gioca fino a +25 compreso (la cancellazione è il +26)
    expect(persi(25)).toBe(1);
    expect(persi(15)).toBe(11);
    // col tetto tra 7 giorni: restano i 6 giochi da domani a +6 (poi il gruppo si cancella)
    expect(persi(7)).toBe(19);
  });
  it("il numero del gioco deve essere da 1 a 25", () => {
    const g = gruppoGiochi(3);
    for (const n of [0, 26, -1]) expect(come(g.utenti[1], `select public.start_game_run('${g.gruppo}', ${n})`).err, `gioco ${n}`).toContain("non ha i giochi");
  });
});

describe("get_giochi: il calendario", () => {
  it("prima di T−4 sono tutti bloccati, poi si aprono uno al giorno", () => {
    const g = gruppoGiochi(3);
    const stati = (ora: string) => (JSON.parse(comeAlle(ora, g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out).giochi as { n: number; stato: string }[]).filter((x) => x.n > DB).map((x) => x.stato);
    expect(stati(orario(giorno(1)))).toEqual(["bloccato", "bloccato", "bloccato", "bloccato", "bloccato"]);
    expect(stati(g.mezzogiorno(1))).toEqual(["aperto", "bloccato", "bloccato", "bloccato", "bloccato"]);
    expect(stati(g.mezzogiorno(3))).toEqual(["chiuso", "chiuso", "aperto", "bloccato", "bloccato"]);
    expect(stati(g.mezzogiorno(5))).toEqual(["chiuso", "chiuso", "chiuso", "chiuso", "aperto"]);
    expect(stati(orario(g.scambio, "23:59:59"))).toEqual(["chiuso", "chiuso", "chiuso", "chiuso", "aperto"]);
  });
  it("la finestra di un gioco va dalla mezzanotte alla mezzanotte di Roma", () => {
    const g = gruppoGiochi(3);
    const stato1 = (ora: string) => (JSON.parse(comeAlle(ora, g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out).giochi as { n: number; stato: string }[]).find((x) => x.n === 1 + DB)!.stato;
    expect(stato1(piuSecondi(g.apre(1), -1))).toBe("bloccato");
    expect(stato1(g.apre(1))).toBe("aperto");
    expect(stato1(piuSecondi(g.apre(2), -1))).toBe("aperto");
    expect(stato1(g.apre(2))).toBe("chiuso");
  });
  it("solo i membri lo vedono", () => {
    const g = gruppoGiochi(3);
    expect(come(nuovoUtente(), `select public.get_giochi('${g.gruppo}')`).err).toContain("Non fai parte");
    expect(come(null, `select public.get_giochi('${g.gruppo}')`).ok).toBe(false);
  });
  it("dice quanti tentativi ho fatto io e il mio id di membro", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[1], 1, 20, 1000);
    const r = JSON.parse(comeAlle(g.mezzogiorno(1), g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out);
    expect(r.mio_member_id).toBe(idMembroDi(g.gruppo, g.utenti[1]));
    const mio = (n: number) => r.giochi.find((x: { n: number }) => x.n === n + DB).miei_tentativi;
    expect(mio(1)).toBe(1);
    expect(mio(2)).toBe(0);
  });
});

describe("start_game_run: iniziare una partita", () => {
  it("dà id, seme, numero del tentativo e quanti ne restano", () => {
    const g = gruppoGiochi(3);
    const r = inizia(g, g.utenti[1], 1, g.mezzogiorno(1));
    expect(r.ok, r.err).toBe(true);
    const j = JSON.parse(r.out);
    expect(j.tentativo).toBe(1);
    expect(j.rimasti).toBe(2);
    expect(Number.isInteger(j.seme)).toBe(true);
    expect(admin(`select count(*) from public.game_runs where id='${j.id}'`)).toBe("1");
  });
  it("3 tentativi per gioco: il 4° è rifiutato", () => {
    const g = gruppoGiochi(3);
    for (let t = 1; t <= 3; t++) {
      const inizio = g.mezzogiorno(1);
      const r = inizia(g, g.utenti[1], 1, piuSecondi(inizio, t * 200));
      expect(JSON.parse(r.out).tentativo).toBe(t);
      finisci(g.utenti[1], idPartita(r), 100, piuSecondi(inizio, t * 200 + 5));
    }
    const quarto = inizia(g, g.utenti[1], 1, piuSecondi(g.mezzogiorno(1), 1000));
    expect(quarto.ok).toBe(false);
    expect(quarto.err).toContain("finito i tentativi");
    expect(inizia(g, g.utenti[1], 2, g.mezzogiorno(2)).ok).toBe(true); // un altro gioco ha i suoi tentativi
    expect(inizia(g, g.utenti[2], 1, g.mezzogiorno(1)).ok).toBe(true); // e gli altri hanno i loro
  });
  it("prima dell'apertura e dopo la chiusura non si gioca", () => {
    const g = gruppoGiochi(3);
    expect(inizia(g, g.utenti[1], 2, g.mezzogiorno(1)).err).toContain("non è ancora aperto");
    expect(inizia(g, g.utenti[1], 1, g.mezzogiorno(2)).err).toContain("è chiuso");
    expect(admin(`select count(*) from public.game_runs where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("estranei e visitatori non possono giocare", () => {
    const g = gruppoGiochi(3);
    expect(inizia(g, nuovoUtente(), 1, g.mezzogiorno(1)).err).toContain("Non fai parte");
    expect(inizia(g, null, 1, g.mezzogiorno(1)).ok).toBe(false);
  });
});

describe("finish_game_run: punteggio valido o no", () => {
  const partita = (g: G, gioco: number, utente = g.utenti[1]) => {
    const inizio = g.mezzogiorno(gioco);
    return { inizio, id: idPartita(inizia(g, utente, gioco, inizio)), utente };
  };
  it("un punteggio possibile vale, e dice record, miglior punteggio e rimasti", () => {
    const g = gruppoGiochi(3);
    expect(gioca(g, g.utenti[1], 1, 30, 5000)).toEqual({ valida: true, score: 5000, record: true, migliore: 5000, posizione: 1, rimasti: 2 });
  });
  it("oltre il massimo del gioco (8000 nel gioco 1) vale 0", () => {
    const g = gruppoGiochi(3);
    expect(gioca(g, g.utenti[1], 1, 45, 8001)).toMatchObject({ valida: false, score: 0 });
  });
  it("troppi punti per il tempo passato (260 al secondo + 100) vale 0; al limite esatto vale", () => {
    const g = gruppoGiochi(3);
    expect(gioca(g, g.utenti[1], 1, 30, 7901)).toMatchObject({ valida: false, score: 0 });
    expect(gioca(g, g.utenti[2], 1, 30, 7900)).toMatchObject({ valida: true, score: 7900 });
  });
  it("troppo veloce (meno di 1 secondo) o troppo lenta (oltre 110 secondi) vale 0", () => {
    const g = gruppoGiochi(3);
    expect(gioca(g, g.utenti[1], 1, 0, 10)).toMatchObject({ valida: false, score: 0 });
    expect(gioca(g, g.utenti[2], 1, 111, 10)).toMatchObject({ valida: false, score: 0 });
    const g2 = gruppoGiochi(3);
    expect(gioca(g2, g2.utenti[1], 1, 110, 10)).toMatchObject({ valida: true, score: 10 });
  });
  it("punteggio mancante o negativo vale 0", () => {
    const g = gruppoGiochi(3);
    const p = partita(g, 1);
    expect(JSON.parse(finisci(p.utente, p.id, null, piuSecondi(p.inizio, 20)).out)).toMatchObject({ valida: false, score: 0 });
    const g2 = gruppoGiochi(3);
    const p2 = partita(g2, 1);
    expect(JSON.parse(finisci(p2.utente, p2.id, -5, piuSecondi(p2.inizio, 20)).out)).toMatchObject({ valida: false, score: 0 });
  });
  it("una partita si chiude una volta sola", () => {
    const g = gruppoGiochi(3);
    const p = partita(g, 1);
    expect(finisci(p.utente, p.id, 100, piuSecondi(p.inizio, 20)).ok).toBe(true);
    const r = finisci(p.utente, p.id, 5000, piuSecondi(p.inizio, 25));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("già finita");
    expect(admin(`select score from public.game_runs where id='${p.id}'`)).toBe("100");
  });
  it("solo chi ha iniziato la partita può chiuderla (non un altro membro, non un estraneo, non un visitatore)", () => {
    const g = gruppoGiochi(3);
    const p = partita(g, 1);
    for (const u of [g.utenti[2], nuovoUtente(), null]) expect(finisci(u, p.id, 100, piuSecondi(p.inizio, 20)).ok).toBe(false);
    expect(finisci(g.utenti[2], p.id, 100, piuSecondi(p.inizio, 20)).err).toContain("Partita non trovata");
    expect(admin(`select finished_at is null from public.game_runs where id='${p.id}'`)).toBe("t");
  });
  it("record: solo se batte il miglior punteggio precedente; il migliore resta il più alto", () => {
    const g = gruppoGiochi(3);
    const prima = (punti: number, offset: number) => {
      const inizio = piuSecondi(g.mezzogiorno(1), offset);
      const id = idPartita(inizia(g, g.utenti[1], 1, inizio));
      return JSON.parse(finisci(g.utenti[1], id, punti, piuSecondi(inizio, 30)).out);
    };
    expect(prima(3000, 0)).toMatchObject({ record: true, migliore: 3000 });
    expect(prima(2000, 100)).toMatchObject({ record: false, migliore: 3000 });
    expect(prima(4000, 200)).toMatchObject({ record: true, migliore: 4000, rimasti: 0 });
  });
  it("la posizione in classifica conta chi ha un punteggio migliore del mio", () => {
    const g = gruppoGiochi(4);
    expect(gioca(g, g.utenti[0], 1, 30, 3000).posizione).toBe(1);
    expect(gioca(g, g.utenti[1], 1, 30, 5000).posizione).toBe(1);
    expect(gioca(g, g.utenti[2], 1, 30, 4000).posizione).toBe(2);
    expect(gioca(g, g.utenti[3], 1, 30, 1000).posizione).toBe(4);
  });
  it("le statistiche si salvano solo se piccole (massimo 2000 byte)", () => {
    const g = gruppoGiochi(3);
    const a = partita(g, 1);
    finisci(a.utente, a.id, 100, piuSecondi(a.inizio, 20), `'{"colpi": 4}'::jsonb`);
    expect(admin(`select stats->>'colpi' from public.game_runs where id='${a.id}'`)).toBe("4");
    const g2 = gruppoGiochi(3);
    const b = partita(g2, 1);
    finisci(b.utente, b.id, 100, piuSecondi(b.inizio, 20), `jsonb_build_object('x', repeat('a', 3000))`);
    expect(admin(`select stats is null from public.game_runs where id='${b.id}'`)).toBe("t");
  });
});

describe("le regole del sito e quelle del database coincidono", () => {
  it("i limiti di ogni gioco in lib/giochi/elenco.ts sono identici a private.regole_gioco", () => {
    for (const n of [21, 22, 23, 24, 25]) {
      const r = REGOLE_SERVER[n];
      expect(admin(`select durata_min||'|'||durata_max||'|'||score_max||'|'||punti_al_secondo from private.regole_gioco(${n})`), `gioco ${n}`).toBe(
        `${r.durataMin}|${r.durataMax}|${r.scoreMax}|${r.puntiAlSecondo}`,
      );
    }
  });
  it("un gioco numero 0 o 26 non ha regole nel database", () => {
    for (const n of [0, 26]) expect(admin(`select count(*) from private.regole_gioco(${n})`)).toBe("0");
  });
  it("il numero di tentativi del sito è quello del database (3)", () => {
    expect(TENTATIVI).toBe(3);
    const g = gruppoGiochi(2);
    for (let t = 1; t <= TENTATIVI; t++) expect(inizia(g, g.utenti[1], 1, piuSecondi(g.mezzogiorno(1), t * 100)).ok).toBe(true);
    expect(inizia(g, g.utenti[1], 1, piuSecondi(g.mezzogiorno(1), 999)).ok).toBe(false);
  });
  it("il dono di ogni gioco nel sito è quello che il database assegna", () => {
    const g = gruppoGiochi(2);
    for (let gioco = 1; gioco <= 5; gioco++) gioca(g, g.utenti[1], gioco, 20, 100);
    const dopo = orario(admin(`select ('${g.scambio}'::date + 1)::text`), "01:00:00");
    const doni = comeAlle(dopo, g.utenti[1], `select array_to_string(public.my_unlocked_accessories(), ',')`).out.split(",");
    for (const info of GIOCHI) expect(doni, `gioco ${info.n}`).toContain(info.premio); // i 5 vecchi: 21-25
  });
});

describe("regole dei 5 giochi (durata minima e massima, punteggio massimo, punti al secondo)", () => {
  const REGOLE: [number, number, number, number, number][] = [
    // gioco, durata min, durata max, punteggio max, punti al secondo
    [1, 1, 50, 8000, 260],
    [2, 2, 600, 12000, 60],
    [3, 2, 600, 6000, 25],
    [4, 3, 300, 3000000, 15000],
    [5, 5, 65, 6000, 160],
  ];
  for (const [gioco, dmin, dmax, smax, pps] of REGOLE) {
    it(`gioco ${gioco}: tetto di ${smax} punti e ${pps} al secondo`, () => {
      const g = gruppoGiochi(5);
      const tempo = Math.min(dmax, 100);
      const possibile = Math.min(smax, pps * tempo + 100);
      expect(gioca(g, g.utenti[0], gioco, tempo, possibile), "al limite").toMatchObject({ valida: true, score: possibile });
      expect(gioca(g, g.utenti[1], gioco, tempo, smax + 1), "oltre il massimo").toMatchObject({ valida: false, score: 0 });
      if (pps * tempo + 101 <= smax) expect(gioca(g, g.utenti[2], gioco, tempo, pps * tempo + 101), "troppo per il tempo").toMatchObject({ valida: false, score: 0 });
      expect(gioca(g, g.utenti[3], gioco, dmin - 1 < 0 ? 0 : dmin - 1, 5), "troppo veloce").toMatchObject({ valida: false, score: 0 });
    });
  }
});

describe("vincitore e premio (dopo la chiusura del gioco)", () => {
  const vincitore = (g: G, gioco: number, ora: string) =>
    (JSON.parse(comeAlle(ora, g.utenti[1], `select public.get_giochi('${g.gruppo}')`).out).giochi as { n: number; deciso: boolean; vincitore_member_id: string | null; vincitori_member_ids: string[] }[]).find((x) => x.n === gioco + DB)!;

  it("finché il gioco è aperto nessuno ha vinto", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[1], 1, 30, 5000);
    const v = vincitore(g, 1, g.mezzogiorno(1));
    expect(v.deciso).toBe(false);
    expect(v.vincitore_member_id).toBeNull();
  });
  it("a gioco chiuso vince il punteggio più alto", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[0], 1, 30, 3000);
    gioca(g, g.utenti[1], 1, 30, 5000);
    gioca(g, g.utenti[2], 1, 30, 4000);
    const v = vincitore(g, 1, g.mezzogiorno(2));
    expect(v.deciso).toBe(true);
    expect(v.vincitore_member_id).toBe(idMembroDi(g.gruppo, g.utenti[1]));
  });
  it("ex aequo: a pari punteggio vincono tutti, senza spareggio per chi ha finito prima", () => {
    const g = gruppoGiochi(3);
    admin(`select 1`);
    const inizio = g.mezzogiorno(1);
    const a = idPartita(inizia(g, g.utenti[1], 1, inizio));
    const b = idPartita(inizia(g, g.utenti[2], 1, inizio));
    finisci(g.utenti[2], b, 2000, piuSecondi(inizio, 20)); // finisce prima
    finisci(g.utenti[1], a, 2000, piuSecondi(inizio, 40));
    gioca(g, g.utenti[0], 1, 30, 1000);
    const v = vincitore(g, 1, g.mezzogiorno(2));
    expect([...v.vincitori_member_ids].sort()).toEqual([idMembroDi(g.gruppo, g.utenti[1]), idMembroDi(g.gruppo, g.utenti[2])].sort());
    expect(v.vincitore_member_id).toBe(idMembroDi(g.gruppo, g.utenti[2])); // il "primo" (compatibilità) è chi ha finito prima
  });
  it("ex aequo: tutti i pari merito ricevono lo stesso dono del gioco (il vestiario è uguale), gli altri no", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[0], 1, 30, 3000);
    gioca(g, g.utenti[1], 1, 30, 5000);
    gioca(g, g.utenti[2], 1, 30, 5000);
    const doni = (u: string) => comeAlle(g.mezzogiorno(2), u, `select array_to_string(public.my_unlocked_accessories(), ',')`).out;
    expect(doni(g.utenti[1])).toContain("neon");
    expect(doni(g.utenti[2])).toContain("neon");
    expect(doni(g.utenti[0])).not.toContain("neon");
  });
  it("ex aequo: i pari merito hanno la stessa posizione e chi viene dopo salta (1, 1, 3); ognuno estrae da sé i doni dell'albero", () => {
    const g = gruppoGiochi(4);
    gioca(g, g.utenti[0], 1, 30, 5000);
    gioca(g, g.utenti[1], 1, 30, 5000);
    gioca(g, g.utenti[2], 1, 30, 4000);
    gioca(g, g.utenti[3], 1, 30, 1000);
    const riscuoti = (u: string) => JSON.parse(comeAlle(g.mezzogiorno(2), u, `select public.riscuoti_doni('${g.gruppo}', ${1 + DB})`).out) as { posizione: number; oggetti: string[]; bonus: number };
    const r = g.utenti.map(riscuoti);
    expect(r.map((x) => x.posizione)).toEqual([1, 1, 3, 4]);
    for (const x of r) expect(x.oggetti.length).toBeGreaterThan(0); // l'estrazione è a sorte, separata per ognuno: stesso tipo di premio, non per forza le stesse cose
    expect(r.map((x) => x.bonus)).toEqual([3, 3, 1, 0]); // la scorta del podio segue la posizione
  });
  it("chi fa 0 punti non vince mai; se fanno tutti 0 non c'è vincitore", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[1], 1, 30, 9999); // non valido → 0
    const v = vincitore(g, 1, g.mezzogiorno(2));
    expect(v.deciso).toBe(true);
    expect(v.vincitore_member_id).toBeNull();
  });
  it("con una partita ancora in corso (non finita) dopo la chiusura non è ancora deciso", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[0], 1, 30, 3000);
    // una partita iniziata 10 secondi prima della chiusura e mai finita: ha ancora tempo (durata massima 50 s + 60 s)
    const lasciata = idPartita(inizia(g, g.utenti[1], 1, piuSecondi(g.apre(2), -10)));
    expect(lasciata).toBeTruthy();
    expect(vincitore(g, 1, piuSecondi(g.apre(2), 30)).deciso).toBe(false);
    expect(vincitore(g, 1, piuSecondi(g.apre(2), 200)).deciso).toBe(true);
  });
  it("il vincitore del gioco 1 riceve il dono 'neon', gli altri no, e resta suo", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[0], 1, 30, 3000);
    gioca(g, g.utenti[1], 1, 30, 5000);
    const doni = (u: string) => comeAlle(g.mezzogiorno(2), u, `select array_to_string(public.my_unlocked_accessories(), ',')`).out;
    expect(doni(g.utenti[1])).toContain("neon");
    expect(doni(g.utenti[0])).not.toContain("neon");
    expect(doni(g.utenti[2])).not.toContain("neon");
    expect(admin(`select count(*) from private.regali_vinti where user_id='${g.utenti[1]}' and regalo='neon'`)).toBe("1");
  });
  it("ogni gioco ha il suo dono: neon, pazzo, regalo, cornici, cowboy (il dono arriva quando il gioco è chiuso e deciso)", () => {
    const g = gruppoGiochi(2);
    for (let gioco = 1; gioco <= 5; gioco++) gioca(g, g.utenti[1], gioco, 20, 100);
    const doni = (ora: string) =>
      comeAlle(ora, g.utenti[1], `select coalesce(string_agg(x, ',' order by x), '') from unnest(public.my_unlocked_accessories()) x where x in ('neon','pazzo','regalo','cornici','cowboy')`).out;
    // l'ultimo gioco chiude a mezzanotte dello scambio: alle 23:00 non è ancora deciso
    expect(doni(orario(g.scambio, "23:00:00"))).toBe("cornici,neon,pazzo,regalo");
    expect(doni(orario(admin(`select ('${g.scambio}'::date + 1)::text`), "01:00:00"))).toBe("cornici,cowboy,neon,pazzo,regalo");
  });
});

describe("partite: chi le vede e chi le scrive", () => {
  it("il gruppo vede le partite, un estraneo no, e nessuno le scrive dal browser", () => {
    const g = gruppoGiochi(3);
    gioca(g, g.utenti[1], 1, 30, 1000);
    expect(come(g.utenti[2], `select count(*) from public.game_runs`).out).toBe("1");
    expect(come(nuovoUtente(), `select count(*) from public.game_runs`).out).toBe("0");
    expect(come(null, `select count(*) from public.game_runs`).ok).toBe(false);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(come(g.utenti[1], `insert into public.game_runs (group_id, member_id, game, tentativo, seme) values ('${g.gruppo}', '${m}', 21, 1, 1)`).ok).toBe(false);
    expect(come(g.utenti[1], `update public.game_runs set score = 99999999`).ok).toBe(false);
    expect(come(g.utenti[1], `delete from public.game_runs`).ok).toBe(false);
    expect(admin(`select score from public.game_runs where group_id='${g.gruppo}'`)).toBe("1000");
  });
  it("l'orologio finto funziona solo per il ruolo di test: per il browser vale sempre l'ora vera", () => {
    expect(admin(`select private.adesso() = now() or abs(extract(epoch from private.adesso() - now())) < 5`)).toBe("t");
    // nella sessione di prova (utente postgres) l'ora finta c'è; in produzione session_user non è postgres e questa porta è chiusa
    expect(admin(`select pg_get_functiondef('private.adesso()'::regprocedure) like '%session_user = ''postgres''%'`)).toBe("t");
  });
});

describe("Secret Secret Santa (mini gioco del cappello)", () => {
  const inizioSecret = (g: { gruppo: string }, u: string | null) => come(u, `select public.inizia_secret_secret_santa('${g.gruppo}')`);
  const vinciSecret = (g: { gruppo: string }, u: string | null) => come(u, `select public.vinci_secret_secret_santa('${g.gruppo}')`);

  it("si può tentare una sola volta per persona e gruppo", () => {
    const g = gruppoConMembri(3);
    expect(inizioSecret(g, g.utenti[1]).ok).toBe(true);
    expect(inizioSecret(g, g.utenti[1]).err).toContain("GIA_TENTATO");
    expect(inizioSecret(g, g.utenti[2]).ok).toBe(true);
  });
  it("chi non è del gruppo o non è collegato non può nemmeno iniziare", () => {
    const g = gruppoConMembri(3);
    expect(inizioSecret(g, nuovoUtente()).err).toContain("Non fai parte");
    expect(inizioSecret(g, null).ok).toBe(false);
  });
  it("vincere dà il cappello di Natale, ma solo entro 35 secondi dall'inizio", () => {
    const g = gruppoConMembri(3);
    inizioSecret(g, g.utenti[1]);
    expect(vinciSecret(g, g.utenti[1]).ok).toBe(true);
    expect(admin(`select cappello_natale_at is not null from public.group_members where user_id='${g.utenti[1]}' and group_id='${g.gruppo}'`)).toBe("t");
    inizioSecret(g, g.utenti[2]);
    admin(`update public.group_members set secret_tentato_at = now() - interval '36 seconds' where user_id='${g.utenti[2]}' and group_id='${g.gruppo}'`);
    expect(vinciSecret(g, g.utenti[2]).err).toContain("Partita non valida");
    expect(admin(`select cappello_natale_at is null from public.group_members where user_id='${g.utenti[2]}' and group_id='${g.gruppo}'`)).toBe("t");
  });
  it("non si può vincere senza aver iniziato, né per conto di un altro", () => {
    const g = gruppoConMembri(3);
    expect(vinciSecret(g, g.utenti[1]).err).toContain("Partita non valida");
    inizioSecret(g, g.utenti[1]);
    expect(vinciSecret(g, g.utenti[2]).err).toContain("Partita non valida");
    expect(vinciSecret(g, nuovoUtente()).ok).toBe(false);
    expect(vinciSecret(g, null).ok).toBe(false);
  });
  it("il cappello è un dono che resta ('natale')", () => {
    const g = gruppoConMembri(3);
    inizioSecret(g, g.utenti[1]);
    vinciSecret(g, g.utenti[1]);
    expect(come(g.utenti[1], `select array_to_string(public.my_unlocked_accessories(), ',')`).out).toContain("natale");
    expect(come(g.utenti[2], `select array_to_string(public.my_unlocked_accessories(), ',')`).out).not.toContain("natale");
  });
});
