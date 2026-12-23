import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { admin, avviaGiochi, come, comeServizio, conImpostazione, giorno, gruppoConMembri, gruppoEstratto, idMembroDi, nuovoUtente } from "./aiuti";

const dataFine = (gruppo: string) => admin(`select private.fine_gruppo_data('${gruppo}')::text`);
const conScambio = (g: { gruppo: string }, giorniDaOggi: number | null) =>
  admin(`update public.groups set exchange_date = ${giorniDaOggi === null ? "null" : `'${giorno(giorniDaOggi)}'`} where id='${g.gruppo}'`);
const fineGruppo = (utente: string | null, gruppo: string) => come(utente, `select public.fine_gruppo('${gruppo}')`);

describe("fine del Secret Santa: quando il gruppo finisce", () => {
  it("con la data dello scambio: 10 giorni dopo", () => {
    const g = gruppoConMembri(3);
    conScambio(g, 5);
    conImpostazione("fine_senza_data", giorno(100).replace(/-/g, ""), () => expect(dataFine(g.gruppo)).toBe(giorno(15)));
  });
  it("la data dello scambio non supera mai il tetto del sito (31 gennaio): il gruppo si cancella al più tardi quel giorno", () => {
    const g = gruppoConMembri(3);
    conImpostazione("fine_senza_data", giorno(30).replace(/-/g, ""), () => {
      conScambio(g, 90);
      expect(dataFine(g.gruppo)).toBe(giorno(30));
      conScambio(g, 5);
      expect(dataFine(g.gruppo)).toBe(giorno(15)); // prima del tetto vale lo scambio + 10
    });
  });
  it("coi giochi avviati: 10 giorni dopo l'ultimo gioco (o lo scambio se più tardi), mai oltre il tetto", () => {
    const g = gruppoConMembri(3);
    avviaGiochi(g); // l'ultimo gioco è tra 25 giorni
    conImpostazione("fine_senza_data", giorno(100).replace(/-/g, ""), () => {
      conScambio(g, null);
      expect(dataFine(g.gruppo)).toBe(giorno(35));
      conScambio(g, 40);
      expect(dataFine(g.gruppo)).toBe(giorno(50)); // lo scambio è dopo l'ultimo gioco
      conScambio(g, 5);
      expect(dataFine(g.gruppo)).toBe(giorno(35)); // l'ultimo gioco è dopo lo scambio
    });
    conImpostazione("fine_senza_data", giorno(30).replace(/-/g, ""), () => {
      expect(dataFine(g.gruppo)).toBe(giorno(30)); // tetto: i giochi dopo non si giocano
    });
  });
  it("senza data: la data fissa del sito (8 gennaio), se è lontana almeno 7 giorni dalla creazione", () => {
    const g = gruppoConMembri(3);
    conScambio(g, null);
    conImpostazione("fine_senza_data", giorno(30).replace(/-/g, ""), () => expect(dataFine(g.gruppo)).toBe(giorno(30)));
  });
  it("senza data: se la data fissa è troppo vicina (meno di 7 giorni dalla creazione) slitta all'anno dopo", () => {
    const g = gruppoConMembri(3);
    conScambio(g, null);
    conImpostazione("fine_senza_data", giorno(3).replace(/-/g, ""), () => {
      const attesa = admin(`select (to_date('${giorno(3).replace(/-/g, "")}', 'YYYYMMDD') + interval '1 year')::date::text`);
      expect(dataFine(g.gruppo)).toBe(attesa);
    });
  });
  it("il giorno della fine non anticipa mai l'avviso: mai prima di 7 giorni dal primo avviso", () => {
    const g = gruppoConMembri(3);
    conScambio(g, -9); // fine = oggi + 1 → l'avviso è già dovuto
    expect(dataFine(g.gruppo)).toBe(giorno(1));
    expect(come(g.utenti[1], `select public.fine_gruppo('${g.gruppo}')`).ok).toBe(true); // lo legge e fa partire l'avviso
    expect(admin(`select avviso_fine_dal::text from public.groups where id='${g.gruppo}'`)).toBe(giorno(0));
    conScambio(g, -100); // la data scambio viene spostata molto indietro: la fine non può scivolare nel passato
    expect(dataFine(g.gruppo)).toBe(giorno(7));
  });
});

describe("fine_gruppo: l'avviso per chi apre il sito", () => {
  it("lontano dalla fine: nessun avviso, solo i giorni che mancano", () => {
    const g = gruppoConMembri(3);
    conScambio(g, 30);
    // tetto del sito lontano: se no, avvicinandosi il 31 gennaio, sarebbe lui a decidere la data
    conImpostazione("fine_senza_data", giorno(100).replace(/-/g, ""), () => {
      const r = JSON.parse(fineGruppo(g.utenti[1], g.gruppo).out);
      expect(r).toEqual({ data: giorno(40), giorni: 40, avviso: false });
    });
  });
  it("la fine è tra 7 giorni o più: l'avviso c'è e la data resta quella calcolata", () => {
    for (const scambio of [-3, -2 - 1]) {
      const g = gruppoConMembri(3);
      conScambio(g, scambio);
      expect(JSON.parse(fineGruppo(g.utenti[1], g.gruppo).out), `scambio ${scambio}`).toEqual({ data: giorno(scambio + 10), giorni: 7, avviso: true });
    }
  });
  it("la fine sarebbe tra meno di 7 giorni (o già passata): la prima volta che si avvisa slitta a 7 giorni da oggi", () => {
    for (const scambio of [-7, -10, -30]) {
      const g = gruppoConMembri(3);
      conScambio(g, scambio);
      expect(JSON.parse(fineGruppo(g.utenti[1], g.gruppo).out), `scambio ${scambio}`).toEqual({ data: giorno(7), giorni: 7, avviso: true });
    }
  });
  it("la data slittata non si sposta più a ogni apertura (il primo avviso resta quello)", () => {
    const g = gruppoConMembri(3);
    conScambio(g, -10);
    fineGruppo(g.utenti[1], g.gruppo);
    admin(`update public.groups set avviso_fine_dal = '${giorno(-2)}' where id='${g.gruppo}'`); // il primo avviso era 2 giorni fa
    expect(JSON.parse(fineGruppo(g.utenti[2], g.gruppo).out)).toEqual({ data: giorno(5), giorni: 5, avviso: true });
  });
  it("a 8 giorni dalla fine l'avviso non c'è ancora", () => {
    const g = gruppoConMembri(3);
    conScambio(g, -2);
    expect(JSON.parse(fineGruppo(g.utenti[1], g.gruppo).out).avviso).toBe(false);
  });
  it("chi non è del gruppo non vede niente; un visitatore non può chiamarla", () => {
    const g = gruppoConMembri(3);
    expect(fineGruppo(nuovoUtente(), g.gruppo).out).toBe("");
    expect(fineGruppo(null, g.gruppo).ok).toBe(false);
  });
});

describe("notte_gruppi_finiti: chi è scaduto (e solo chi è scaduto)", () => {
  const elenco = (gruppi: string[]) => comeServizio(`select id || '|' || nome || '|' || persone || '|' || accessi from public.notte_gruppi_finiti() where id in (${gruppi.map((x) => `'${x}'`).join(",")})`);

  it("la prima notte un gruppo scaduto NON viene cancellato: prima parte l'avviso (poi almeno 7 giorni)", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(-11)}' where id='${g.gruppo}'`);
    expect(elenco([g.gruppo]).out).toBe("");
    expect(admin(`select avviso_fine_dal::text from public.groups where id='${g.gruppo}'`)).toBe(giorno(0));
    const r = comeServizio(`select public.notte_cancella_gruppo('${g.gruppo}')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non è ancora finito");
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}'`)).toBe("3");
  });
  it("elenca il gruppo quando l'avviso è partito almeno 7 giorni fa, con persone e accessi, senza cancellare niente", () => {
    const g = gruppoConMembri(4, { tutti: false });
    admin(`update public.groups set exchange_date = '${giorno(-20)}', avviso_fine_dal = '${giorno(-8)}' where id='${g.gruppo}'`);
    expect(elenco([g.gruppo]).out).toBe(`${g.gruppo}|Gruppo prova|4|1`);
    expect(admin(`select count(*) from public.groups where id='${g.gruppo}'`)).toBe("1");
  });
  it("un gruppo che finisce oggi o in futuro non è nell'elenco", () => {
    const oggi = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(-10)}', avviso_fine_dal = '${giorno(-8)}' where id='${oggi.gruppo}'`);
    const futuro = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(5)}' where id='${futuro.gruppo}'`);
    expect(elenco([oggi.gruppo, futuro.gruppo]).out).toBe("");
  });
});

describe("notte_cancella_gruppo: la cancellazione vera", () => {
  const finito = (g: { gruppo: string }) => admin(`update public.groups set exchange_date = '${giorno(-11)}' where id='${g.gruppo}'`);
  const cancella = (gruppo: string) => comeServizio(`select public.notte_cancella_gruppo('${gruppo}')`);

  it("cancella il gruppo con tutto quello che contiene", () => {
    const g = gruppoEstratto(3);
    come(g.utenti[1], `select public.pubblica_post('${g.gruppo}', 'ciao', null)`);
    come(g.utenti[1], `select public.invia_santa_message('${g.gruppo}', true, 'ciao')`);
    admin(`insert into public.moodboard_items (member_id, kind, content) values ('${idMembroDi(g.gruppo, g.utenti[1])}', 'toppa', '{"tipo":"simbolo","toppa":"luna"}')`);
    finito(g);
    const r = cancella(g.gruppo);
    expect(r.ok, r.err).toBe(true);
    for (const t of ["group_members", "assignments", "santa_messages", "feed_events", "exclusions"]) {
      expect(admin(`select count(*) from public.${t} where group_id='${g.gruppo}'`), t).toBe("0");
    }
    expect(admin(`select count(*) from public.groups where id='${g.gruppo}'`)).toBe("0");
    expect(admin(`select count(*) from public.moodboard_items where member_id in (${g.membri.map((m) => `'${m}'`).join(",") || "null"})`)).toBe("0");
  });
  it("cancella gli accessi (auth.users) di chi era solo in quel gruppo e ne dice il numero", () => {
    const g = gruppoConMembri(4);
    finito(g);
    const r = cancella(g.gruppo);
    expect(JSON.parse(r.out).accessi_cancellati).toBe(4);
    expect(admin(`select count(*) from auth.users where id in (${g.utenti.map((u) => `'${u}'`).join(",")})`)).toBe("0");
  });
  it("NON cancella l'accesso di chi è anche in un altro gruppo, né di chi organizza un altro gruppo", () => {
    const vecchio = gruppoConMembri(3, { tutti: false });
    const altro = gruppoConMembri(3);
    const doppio = nuovoUtente();
    expect(come(doppio, `select public.claim_member('${vecchio.invito}', '${vecchio.membri[0]}', 'a')`).ok).toBe(true);
    admin(`insert into public.group_members (group_id, display_name, user_id, joined_at) values ('${altro.gruppo}', 'Doppio', '${doppio}', now())`);
    const organizzatoreAltrove = altro.organizzatore;
    admin(`insert into public.group_members (group_id, display_name, user_id, joined_at) values ('${vecchio.gruppo}', 'Ospite', '${organizzatoreAltrove}', now())`);
    finito(vecchio);
    const r = cancella(vecchio.gruppo);
    expect(r.ok, r.err).toBe(true);
    expect(admin(`select count(*) from auth.users where id in ('${doppio}', '${organizzatoreAltrove}')`)).toBe("2");
    expect(admin(`select count(*) from public.groups where id='${altro.gruppo}'`)).toBe("1");
    expect(admin(`select count(*) from public.group_members where group_id='${altro.gruppo}'`)).toBe("4"); // i 3 di prima + "Doppio"
  });
  it("un gruppo non ancora finito non si cancella, e non cambia niente", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(5)}' where id='${g.gruppo}'`);
    const r = cancella(g.gruppo);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non è ancora finito");
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}'`)).toBe("3");
    const oggi = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(-10)}' where id='${oggi.gruppo}'`); // fine = oggi: non ancora finito
    expect(cancella(oggi.gruppo).ok).toBe(false);
  });
  it("un gruppo inesistente non cancella niente di altro", () => {
    const g = gruppoConMembri(3);
    const prima = admin(`select count(*) from public.groups`);
    cancella("00000000-0000-0000-0000-000000000000");
    expect(admin(`select count(*) from public.groups`)).toBe(prima);
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}'`)).toBe("3");
  });
});

describe("le funzioni notturne non sono chiamabili dal browser", () => {
  const FUNZIONI = [
    `public.notte_gruppi_finiti()`,
    `public.notte_cancella_gruppo('00000000-0000-0000-0000-000000000000')`,
    `public.notte_cancella()`,
    `public.notte_fine_cancella()`,
    `public.notte_file_orfani()`,
    `public.notte_accessi_orfani()`,
    `public.notte_registra('{}'::jsonb)`,
  ];
  it("né un utente collegato né un visitatore possono lanciarle", () => {
    const g = gruppoConMembri(3);
    for (const f of FUNZIONI) {
      expect(come(g.organizzatore, `select * from ${f}`).ok, `${f} come organizzatore`).toBe(false);
      expect(come(null, `select * from ${f}`).ok, `${f} come visitatore`).toBe(false);
    }
  });
  it("il servizio del sito invece le può chiamare", () => {
    for (const f of FUNZIONI.filter((x) => !x.includes("cancella_gruppo"))) expect(comeServizio(`select * from ${f}`).ok, f).toBe(true);
  });
});

describe("interruttori della cancellazione", () => {
  it("di base la cancellazione è spenta (notte_cancella e notte_fine_cancella sono false)", () => {
    expect(comeServizio(`select public.notte_cancella()`).out).toBe("f");
    expect(comeServizio(`select public.notte_fine_cancella()`).out).toBe("f");
  });
  it("si accendono con 1 in private.impostazioni e si spengono con 0", () => {
    conImpostazione("notte_cancella", 1, () => expect(comeServizio(`select public.notte_cancella()`).out).toBe("t"));
    conImpostazione("fine_cancella", 1, () => expect(comeServizio(`select public.notte_fine_cancella()`).out).toBe("t"));
    expect(comeServizio(`select public.notte_cancella()`).out).toBe("f");
  });
});

describe("file e accessi orfani", () => {
  // percorso come in produzione: <gruppo>/<membro>/<file>.jpg (la regola di lettura delle foto legge i primi due pezzi come uuid)
  const percorso = () => `${randomUUID()}/${randomUUID()}/${randomUUID()}.jpg`;
  const file = (nome: string, vecchio = true) =>
    admin(`insert into storage.objects (bucket_id, name, created_at) values ('moodboard', '${nome}', now() - interval '${vecchio ? "3 hours" : "10 minutes"}')`);
  const orfani = () => comeServizio(`select * from public.notte_file_orfani()`).out.split("\n").filter(Boolean);

  it("un file vecchio che nessuno usa è orfano", () => {
    const nome = percorso();
    file(nome);
    expect(orfani()).toContain(nome);
  });
  it("un file recente (meno di 1 ora) non è orfano: potrebbe essere in caricamento", () => {
    const nome = percorso();
    file(nome, false);
    expect(orfani()).not.toContain(nome);
  });
  it("un file usato da una toppa, da un post o da un totem non è orfano", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    const [a, b, c] = [1, 2, 3].map(() => `${g.gruppo}/${m}/${randomUUID()}.jpg`);
    [a, b, c].forEach((n) => file(n));
    admin(`insert into public.moodboard_items (member_id, kind, content) values ('${m}', 'foto', '{"path":"${a}"}')`);
    admin(`insert into public.feed_events (group_id, member_id, tipo, dati) values ('${g.gruppo}', '${m}', 'post', '{"foto":"${b}"}')`);
    admin(`set session_replication_role = replica; insert into public.quiz_totems (group_id, profilo, nome, immagine) values ('${g.gruppo}', 'BONUS', 'x', '${c}')`);
    const elenco = orfani();
    for (const n of [a, b, c]) expect(elenco).not.toContain(n);
  });
  it("un accesso senza gruppo e creato da più di 24 ore è orfano; uno recente o con un gruppo no", () => {
    const g = gruppoConMembri(3);
    const vecchioSenzaGruppo = nuovoUtente();
    const recenteSenzaGruppo = nuovoUtente();
    admin(`update auth.users set created_at = now() - interval '2 days' where id in ('${vecchioSenzaGruppo}', '${g.utenti[1]}')`);
    const elenco = comeServizio(`select * from public.notte_accessi_orfani()`).out.split("\n");
    expect(elenco).toContain(vecchioSenzaGruppo);
    expect(elenco).not.toContain(recenteSenzaGruppo);
    expect(elenco).not.toContain(g.utenti[1]);
  });
  it("notte_registra scrive il rapporto della notte", () => {
    const prima = Number(admin(`select count(*) from private.registro_notte`));
    expect(comeServizio(`select public.notte_registra('{"ok": true}'::jsonb)`).ok).toBe(true);
    expect(Number(admin(`select count(*) from private.registro_notte`))).toBe(prima + 1);
  });
});
