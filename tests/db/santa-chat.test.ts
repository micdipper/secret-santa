import { describe, expect, it } from "vitest";
import { MAX_CARATTERI, MESSAGGI_AL_GIORNO } from "../../components/santa-chat";
import { admin, apriTutteLeBuste, come, destinatarioDi, gruppoConMembri, gruppoEstratto, nuovoUtente, utenteDelMembro } from "./aiuti";

const scrivi = (g: { gruppo: string }, utente: string | null, dalBabbo: boolean, testo: string) =>
  come(utente, `select (public.invia_santa_message('${g.gruppo}', ${dalBabbo}, '${testo.replace(/'/g, "''")}')).id`);
const righeVisteDa = (utente: string | null) => come(utente, `select count(*) from public.santa_messages`);

describe("Santa Chat: quando si apre", () => {
  it("prima dell'estrazione non si può scrivere", () => {
    const g = gruppoConMembri(3);
    const r = scrivi(g, g.utenti[1], true, "ciao");
    expect(r.ok).toBe(false);
    expect(r.err).toContain("dopo l'estrazione");
  });
  it("dopo l'estrazione ma con una busta ancora chiusa non si può scrivere (né da Babbo né da destinatario)", () => {
    const g = gruppoEstratto(4, { buste: false });
    admin(`update public.group_members set envelope_opened_at = now() where group_id='${g.gruppo}' and user_id <> '${g.utenti[3]}'`);
    for (const dalBabbo of [true, false]) {
      const r = scrivi(g, g.utenti[1], dalBabbo, "ciao");
      expect(r.ok).toBe(false);
      expect(r.err).toContain("tutti avranno aperto la busta");
    }
    expect(admin(`select count(*) from public.santa_messages where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("quando l'ultima busta si apre, la chat funziona", () => {
    const g = gruppoEstratto(3, { buste: false });
    expect(scrivi(g, g.utenti[1], true, "ciao").ok).toBe(false);
    apriTutteLeBuste(g.gruppo);
    expect(scrivi(g, g.utenti[1], true, "ciao").ok).toBe(true);
  });
});

describe("Santa Chat: chi scrive e a chi arriva", () => {
  it("chi regala scrive alla persona pescata; il messaggio è legato al destinatario, non a chi scrive", () => {
    const g = gruppoEstratto(4);
    const [, babbo] = g.utenti;
    const dest = destinatarioDi(g.gruppo, babbo);
    expect(scrivi(g, babbo, true, "indovina chi sono").ok).toBe(true);
    expect(admin(`select receiver_member_id||'|'||dal_babbo||'|'||testo from public.santa_messages where group_id='${g.gruppo}'`)).toBe(`${dest}|true|indovina chi sono`);
  });
  it("il destinatario risponde e la risposta finisce nella stessa conversazione", () => {
    const g = gruppoEstratto(4);
    const babbo = g.utenti[1];
    const dest = destinatarioDi(g.gruppo, babbo);
    const utenteDest = utenteDelMembro(dest);
    expect(scrivi(g, babbo, true, "ciao").ok).toBe(true);
    expect(scrivi(g, utenteDest, false, "chi sei?").ok).toBe(true);
    expect(admin(`select string_agg(dal_babbo::text, ',' order by created_at, id) from public.santa_messages where receiver_member_id='${dest}'`)).toMatch(/^(true,false|false,true)$/);
    expect(admin(`select count(distinct receiver_member_id) from public.santa_messages where group_id='${g.gruppo}'`)).toBe("1");
  });
  it("anche chi sceglie 'dal Babbo' è sempre indirizzato alla SUA persona pescata, mai a sé stesso o ad altri", () => {
    const g = gruppoEstratto(5);
    for (const u of g.utenti) scrivi(g, u, true, "ciao");
    expect(admin(`select count(*) from public.santa_messages m join public.assignments a on a.receiver_member_id = m.receiver_member_id where m.group_id='${g.gruppo}'`)).toBe("5");
    expect(admin(`select count(*) from public.santa_messages m join public.group_members gm on gm.id = m.receiver_member_id join public.assignments a on a.receiver_member_id = m.receiver_member_id and a.giver_member_id = gm.id where m.group_id='${g.gruppo}'`)).toBe("0");
  });
  it("chi non fa parte del gruppo, o non è collegato, non può scrivere", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, nuovoUtente(), true, "ciao").err).toContain("Non fai parte");
    expect(scrivi(g, null, true, "ciao").ok).toBe(false);
  });
  it("non si può scrivere in un gruppo non proprio usando l'id di un altro gruppo", () => {
    const mio = gruppoEstratto(3);
    const altro = gruppoEstratto(3);
    expect(scrivi(altro, mio.utenti[1], true, "ciao").ok).toBe(false);
  });
});

describe("Santa Chat: segretezza (RLS)", () => {
  const g = gruppoEstratto(5);
  const babbo = g.utenti[1];
  const dest = destinatarioDi(g.gruppo, babbo);
  const utenteDest = utenteDelMembro(dest);
  scrivi(g, babbo, true, "ciao dal Babbo");
  scrivi(g, utenteDest, false, "ciao Babbo");
  const altri = g.utenti.filter((u) => u !== babbo && u !== utenteDest);

  it("la conversazione la leggono solo i due: chi regala e chi riceve", () => {
    expect(righeVisteDa(babbo).out).toBe("2");
    expect(righeVisteDa(utenteDest).out).toBe("2");
  });
  it("gli altri del gruppo, compreso l'organizzatore, non vedono niente", () => {
    for (const u of altri) expect(righeVisteDa(u).out).toBe("0");
  });
  it("un estraneo non vede niente e un visitatore non può nemmeno leggere la tabella", () => {
    expect(righeVisteDa(nuovoUtente()).out).toBe("0");
    expect(righeVisteDa(null).ok).toBe(false);
  });
  it("la tabella non contiene nessuna colonna con l'identità di chi scrive", () => {
    expect(admin(`select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema='public' and table_name='santa_messages'`))
      .toBe("created_at,dal_babbo,group_id,id,receiver_member_id,testo");
  });
  it("il destinatario non può ricavare chi regala a lui: non legge gli abbinamenti degli altri", () => {
    expect(come(utenteDest, `select count(*) from public.assignments where receiver_member_id='${dest}'`).out).toBe("0");
    expect(come(utenteDest, `select count(*) from public.assignments`).out).toBe("1"); // solo il proprio (chi lui regala)
  });
  it("nessuno scrive, cambia o cancella messaggi direttamente dal browser", () => {
    expect(come(babbo, `insert into public.santa_messages (group_id, receiver_member_id, dal_babbo, testo) values ('${g.gruppo}', '${dest}', true, 'finto')`).ok).toBe(false);
    expect(come(babbo, `update public.santa_messages set testo = 'cambiato'`).ok).toBe(false);
    expect(come(babbo, `delete from public.santa_messages`).ok).toBe(false);
    expect(admin(`select count(*) from public.santa_messages where group_id='${g.gruppo}'`)).toBe("2");
  });
});

describe("Santa Chat: i limiti del sito e quelli del database coincidono", () => {
  it("il numero massimo di caratteri nel telefono è quello accettato dal database", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, g.utenti[1], true, "x".repeat(MAX_CARATTERI)).ok).toBe(true);
    expect(scrivi(g, g.utenti[1], true, "x".repeat(MAX_CARATTERI + 1)).ok).toBe(false);
  });
  it("i messaggi al giorno nel telefono sono quelli del database", () => {
    const g = gruppoEstratto(3);
    for (let i = 1; i <= MESSAGGI_AL_GIORNO; i++) expect(scrivi(g, g.utenti[1], true, `m${i}`).ok, `messaggio ${i}`).toBe(true);
    expect(scrivi(g, g.utenti[1], true, "uno di troppo").ok).toBe(false);
  });
});

describe("Santa Chat: regole sul messaggio", () => {
  it("vuoto o fatto di soli spazi → rifiutato", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, g.utenti[1], true, "").err).toContain("vuoto");
    expect(scrivi(g, g.utenti[1], true, "     ").err).toContain("vuoto");
  });
  it("massimo 50 caratteri: 50 sì, 51 no", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, g.utenti[1], true, "x".repeat(50)).ok).toBe(true);
    const r = scrivi(g, g.utenti[1], true, "x".repeat(51));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("massimo 50");
  });
  it("gli spazi ai bordi non contano", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, g.utenti[1], true, `  ${"x".repeat(50)}  `).ok).toBe(true);
    expect(admin(`select testo from public.santa_messages where group_id='${g.gruppo}'`)).toBe("x".repeat(50));
  });
  it("5 messaggi al giorno per ruolo: il 6° dal Babbo no, ma il destinatario ha i suoi 5", () => {
    const g = gruppoEstratto(3);
    const babbo = g.utenti[1];
    const utenteDest = utenteDelMembro(destinatarioDi(g.gruppo, babbo));
    for (let i = 1; i <= 5; i++) expect(scrivi(g, babbo, true, `msg ${i}`).ok).toBe(true);
    const sesto = scrivi(g, babbo, true, "msg 6");
    expect(sesto.ok).toBe(false);
    expect(sesto.err).toContain("5 messaggi");
    for (let i = 1; i <= 5; i++) expect(scrivi(g, utenteDest, false, `risp ${i}`).ok).toBe(true);
    expect(scrivi(g, utenteDest, false, "risp 6").ok).toBe(false);
  });
  it("il limite riparte il giorno dopo", () => {
    const g = gruppoEstratto(3);
    const babbo = g.utenti[1];
    for (let i = 1; i <= 5; i++) scrivi(g, babbo, true, `msg ${i}`);
    admin(`update public.santa_messages set created_at = created_at - interval '1 day' where group_id='${g.gruppo}'`);
    expect(scrivi(g, babbo, true, "oggi si può").ok).toBe(true);
  });
  it("il limite vale per conversazione: scrivere a un'altra persona è un altro conto", () => {
    const g = gruppoEstratto(4);
    for (const u of g.utenti) for (let i = 1; i <= 5; i++) expect(scrivi(g, u, true, `msg ${i}`).ok).toBe(true);
  });
  it("i nomi dei partecipanti diventano asterischi prima di essere salvati", () => {
    const g = gruppoEstratto(3);
    expect(scrivi(g, g.utenti[0], true, "sono Amico 1").ok).toBe(true);
    expect(admin(`select testo from public.santa_messages where group_id='${g.gruppo}'`)).toBe("sono ***** 1");
  });
});
