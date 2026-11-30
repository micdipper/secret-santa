import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, gruppoEstratto, idMembroDi, nuovoUtente } from "./aiuti";

const post = (g: { gruppo: string }, utente: string | null, testo: string | null, foto: string | null = null) =>
  come(utente, `select (public.pubblica_post('${g.gruppo}', ${testo === null ? "null" : `'${testo.replace(/'/g, "''")}'`}, ${foto === null ? "null" : `'${foto}'`})).id`);
const reagisci = (utente: string | null, evento: string, emoji: string | null) =>
  come(utente, `select public.reagisci('${evento}', ${emoji === null ? "null" : `'${emoji}'`})`);
const rispondi = (utente: string | null, evento: string, testo: string) =>
  come(utente, `select (public.rispondi_post('${evento}', '${testo.replace(/'/g, "''")}')).testo`);
const nuovoPost = (g: ReturnType<typeof gruppoConMembri>, utente = g.utenti[1], testo = "ciao a tutti") => {
  const r = post(g, utente, testo);
  expect(r.ok, r.err).toBe(true);
  return r.out;
};

describe("Novità: voci automatiche (scritte solo dal database)", () => {
  it("creare il gruppo e fare l'estrazione lasciano una voce ciascuno", () => {
    const g = gruppoEstratto(3, { buste: false });
    const tipi = admin(`select string_agg(distinct tipo, ',' order by tipo) from public.feed_events where group_id='${g.gruppo}'`);
    expect(tipi).toContain("creato");
    expect(tipi).toContain("estrazione");
  });
  it("aprire la busta lascia la voce 'busta', rifare l'estrazione lascia 'rifatta'", () => {
    const g = gruppoEstratto(3);
    expect(admin(`select count(*) from public.feed_events where group_id='${g.gruppo}' and tipo='busta'`)).not.toBe("0");
    come(g.organizzatore, `select public.rifai_estrazione('${g.gruppo}')`);
    expect(admin(`select count(*) from public.feed_events where group_id='${g.gruppo}' and tipo='rifatta'`)).toBe("1");
  });
  it("il browser non può inventare voci né reazioni né risposte (nessun insert/update/delete diretto)", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(come(g.utenti[1], `insert into public.feed_events (group_id, member_id, tipo, dati) values ('${g.gruppo}', '${m}', 'post', '{"testo":"finto"}')`).ok).toBe(false);
    expect(come(g.utenti[1], `delete from public.feed_events`).ok).toBe(false);
    expect(come(g.utenti[1], `update public.feed_events set dati = '{}'`).ok).toBe(false);
    expect(come(g.utenti[1], `insert into public.feed_reactions (event_id, member_id, group_id, emoji) select id, member_id, group_id, '🎄' from public.feed_events limit 1`).ok).toBe(false);
    expect(come(g.utenti[1], `insert into public.feed_replies (event_id, member_id, group_id, testo) select id, member_id, group_id, 'x' from public.feed_events limit 1`).ok).toBe(false);
  });
});

describe("Novità: chi legge", () => {
  it("il gruppo legge le voci, i post, le reazioni e le risposte; un estraneo e un visitatore no", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    reagisci(g.utenti[2], e, "🎄");
    rispondi(g.utenti[2], e, "bello!");
    for (const t of ["feed_events", "feed_reactions", "feed_replies"]) {
      expect(Number(come(g.utenti[2], `select count(*) from public.${t}`).out)).toBeGreaterThan(0);
      expect(come(nuovoUtente(), `select count(*) from public.${t}`).out).toBe("0");
      expect(come(null, `select count(*) from public.${t}`).ok).toBe(false);
    }
  });
  it("le voci di un altro gruppo non si vedono", () => {
    const a = gruppoConMembri(3);
    const b = gruppoConMembri(3);
    nuovoPost(a);
    expect(come(b.utenti[1], `select count(*) from public.feed_events where group_id='${a.gruppo}'`).out).toBe("0");
  });
});

describe("pubblica_post", () => {
  it("un membro pubblica un post di solo testo", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g, g.utenti[1], "buon Natale");
    expect(admin(`select dati->>'testo' from public.feed_events where id='${e}'`)).toBe("buon Natale");
    expect(admin(`select tipo from public.feed_events where id='${e}'`)).toBe("post");
  });
  it("togli gli spazi ai bordi", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g, g.utenti[1], "   ciao   ");
    expect(admin(`select dati->>'testo' from public.feed_events where id='${e}'`)).toBe("ciao");
  });
  it("vuoto, solo spazi o niente → 'Scrivi qualcosa'", () => {
    const g = gruppoConMembri(3);
    expect(post(g, g.utenti[1], "").err).toContain("Scrivi qualcosa");
    expect(post(g, g.utenti[1], "    ").err).toContain("Scrivi qualcosa");
    expect(post(g, g.utenti[1], null).err).toContain("Scrivi qualcosa");
  });
  it("massimo 100 caratteri: 100 sì, 101 no", () => {
    const g = gruppoConMembri(3);
    expect(post(g, g.utenti[1], "x".repeat(100)).ok).toBe(true);
    const r = post(g, g.utenti[1], "x".repeat(101));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Massimo 100");
  });
  it("chi non è nel gruppo o non è collegato non può pubblicare", () => {
    const g = gruppoConMembri(3);
    expect(post(g, nuovoUtente(), "ciao").err).toContain("Non fai parte");
    expect(post(g, null, "ciao").ok).toBe(false);
  });
  it("i nomi dei partecipanti diventano asterischi", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g, g.utenti[1], "Organizzatrice mi ha pescato");
    expect(admin(`select dati->>'testo' from public.feed_events where id='${e}'`)).toBe(`${"*".repeat("Organizzatrice".length)} mi ha pescato`);
  });
  describe("con foto", () => {
    const conFoto = () => {
      const g = gruppoConMembri(3);
      const m = idMembroDi(g.gruppo, g.utenti[1]);
      const percorso = `${g.gruppo}/${m}/aaaa-1111.jpg`;
      admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${percorso}')`);
      return { g, m, percorso };
    };
    it("una foto nella propria cartella, già caricata, è accettata (con o senza testo)", () => {
      const { g, percorso } = conFoto();
      const r = post(g, g.utenti[1], null, percorso);
      expect(r.ok, r.err).toBe(true);
      expect(admin(`select dati->>'foto' from public.feed_events where id='${r.out}'`)).toBe(percorso);
    });
    it("una sola foto al giorno: la seconda è rifiutata, la prima volta il giorno dopo è di nuovo ok", () => {
      const { g, m, percorso } = conFoto();
      expect(post(g, g.utenti[1], null, percorso).ok).toBe(true);
      admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${g.gruppo}/${m}/bbbb-2222.jpg')`);
      const seconda = post(g, g.utenti[1], "altra", `${g.gruppo}/${m}/bbbb-2222.jpg`);
      expect(seconda.ok).toBe(false);
      expect(seconda.err).toContain("già postato una foto oggi");
      admin(`update public.feed_events set quando = quando - interval '1 day' where group_id='${g.gruppo}' and dati ? 'foto'`);
      expect(post(g, g.utenti[1], "altra", `${g.gruppo}/${m}/bbbb-2222.jpg`).ok).toBe(true);
    });
    it("un post di solo testo non conta come foto del giorno", () => {
      const { g, percorso } = conFoto();
      nuovoPost(g, g.utenti[1], "solo testo");
      expect(post(g, g.utenti[1], null, percorso).ok).toBe(true);
    });
    it("foto non valide: percorso sbagliato, file non esistente, cartella di un altro, non jpg", () => {
      const { g, m } = conFoto();
      expect(post(g, g.utenti[1], null, "a-caso.jpg").err).toContain("Foto non valida");
      expect(post(g, g.utenti[1], null, `${g.gruppo}/${m}/non-caricata.jpg`).err).toContain("Foto non valida");
      const altroMembro = idMembroDi(g.gruppo, g.utenti[2]);
      admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${g.gruppo}/${altroMembro}/cccc-3333.jpg')`);
      expect(post(g, g.utenti[1], null, `${g.gruppo}/${altroMembro}/cccc-3333.jpg`).err).toContain("Foto non valida");
      admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${g.gruppo}/${m}/dddd-4444.png')`);
      expect(post(g, g.utenti[1], null, `${g.gruppo}/${m}/dddd-4444.png`).err).toContain("Foto non valida");
    });
  });
});

describe("reagisci", () => {
  it("una reazione a testa: la seconda emoji sostituisce la prima", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(reagisci(g.utenti[2], e, "🎄").ok).toBe(true);
    expect(reagisci(g.utenti[2], e, "🔥").ok).toBe(true);
    expect(admin(`select string_agg(emoji, ',') from public.feed_reactions where event_id='${e}'`)).toBe("🔥");
  });
  it("la stessa emoji due volte la toglie; null la toglie sempre", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    reagisci(g.utenti[2], e, "❤️");
    reagisci(g.utenti[2], e, "❤️");
    expect(admin(`select count(*) from public.feed_reactions where event_id='${e}'`)).toBe("0");
    reagisci(g.utenti[2], e, "😂");
    reagisci(g.utenti[2], e, null);
    expect(admin(`select count(*) from public.feed_reactions where event_id='${e}'`)).toBe("0");
  });
  it("persone diverse possono reagire allo stesso post (anche l'autore)", () => {
    const g = gruppoConMembri(4);
    const e = nuovoPost(g);
    for (const u of g.utenti) reagisci(u, e, "👀");
    expect(admin(`select count(*) from public.feed_reactions where event_id='${e}'`)).toBe("4");
  });
  it("solo le 6 emoji permesse", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    for (const ok of ["🎄", "❤️", "😂", "🔥", "👀", "🇮🇱"]) expect(reagisci(g.utenti[2], e, ok).ok, ok).toBe(true);
    expect(reagisci(g.utenti[2], e, "💩").ok).toBe(false);
    expect(reagisci(g.utenti[2], e, "x").ok).toBe(false);
  });
  it("chi non è del gruppo, un visitatore o un post inesistente → errore e niente cambia", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(reagisci(nuovoUtente(), e, "🎄").err).toContain("Non fai parte");
    expect(reagisci(null, e, "🎄").ok).toBe(false);
    expect(reagisci(g.utenti[2], "00000000-0000-0000-0000-000000000000", "🎄").ok).toBe(false);
    expect(admin(`select count(*) from public.feed_reactions where event_id='${e}'`)).toBe("0");
  });
  it("si può reagire anche alle voci automatiche", () => {
    const g = gruppoConMembri(3);
    const voce = admin(`select id from public.feed_events where group_id='${g.gruppo}' and tipo='creato'`);
    expect(reagisci(g.utenti[2], voce, "🎄").ok).toBe(true);
  });
});

describe("rispondi_post / elimina_risposta", () => {
  it("una risposta a un post, di massimo 15 caratteri (15 sì, 16 no)", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(rispondi(g.utenti[2], e, "x".repeat(15)).ok).toBe(true);
    const g2 = gruppoConMembri(3);
    const e2 = nuovoPost(g2);
    const r = rispondi(g2.utenti[2], e2, "x".repeat(16));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Massimo 15");
  });
  it("una risposta a testa per post: la seconda è rifiutata finché non si cancella la prima", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(rispondi(g.utenti[2], e, "prima").ok).toBe(true);
    expect(rispondi(g.utenti[2], e, "seconda").err).toContain("Hai già risposto");
    expect(come(g.utenti[2], `select public.elimina_risposta('${e}')`).ok).toBe(true);
    expect(rispondi(g.utenti[2], e, "seconda").ok).toBe(true);
  });
  it("elimina_risposta toglie solo la propria", () => {
    const g = gruppoConMembri(4);
    const e = nuovoPost(g);
    rispondi(g.utenti[1], e, "a");
    rispondi(g.utenti[2], e, "b");
    come(g.utenti[2], `select public.elimina_risposta('${e}')`);
    expect(admin(`select string_agg(testo, ',') from public.feed_replies where event_id='${e}'`)).toBe("a");
  });
  it("vuota o solo spazi → 'Scrivi qualcosa'", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(rispondi(g.utenti[2], e, "   ").err).toContain("Scrivi qualcosa");
  });
  it("si risponde solo ai post, non alle voci automatiche", () => {
    const g = gruppoConMembri(3);
    const voce = admin(`select id from public.feed_events where group_id='${g.gruppo}' and tipo='creato'`);
    expect(rispondi(g.utenti[2], voce, "ciao").ok).toBe(false);
  });
  it("chi non è del gruppo o non è collegato non può rispondere", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    expect(rispondi(nuovoUtente(), e, "ciao").err).toContain("Non fai parte");
    expect(rispondi(null, e, "ciao").ok).toBe(false);
  });
  it("i nomi diventano asterischi anche nelle risposte", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g);
    rispondi(g.utenti[2], e, "Amico 2");
    expect(admin(`select testo from public.feed_replies where event_id='${e}'`)).toBe("***** 2");
  });
});

describe("elimina_post", () => {
  it("l'autore cancella il proprio post, e con lui spariscono reazioni e risposte", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g, g.utenti[1]);
    reagisci(g.utenti[2], e, "🎄");
    rispondi(g.utenti[2], e, "ciao");
    expect(come(g.utenti[1], `select public.elimina_post('${e}')`).ok).toBe(true);
    expect(admin(`select count(*) from public.feed_events where id='${e}'`)).toBe("0");
    expect(admin(`select (select count(*) from public.feed_reactions where event_id='${e}') + (select count(*) from public.feed_replies where event_id='${e}')`)).toBe("0");
  });
  it("gli altri, compreso l'organizzatore, non possono cancellare il post di un altro", () => {
    const g = gruppoConMembri(3);
    const e = nuovoPost(g, g.utenti[1]);
    come(g.utenti[2], `select public.elimina_post('${e}')`);
    come(g.organizzatore, `select public.elimina_post('${e}')`);
    expect(admin(`select count(*) from public.feed_events where id='${e}'`)).toBe("1");
  });
  it("le voci automatiche non si cancellano da qui", () => {
    const g = gruppoConMembri(3);
    const voce = admin(`select id from public.feed_events where group_id='${g.gruppo}' and tipo='creato'`);
    come(g.organizzatore, `select public.elimina_post('${voce}')`);
    expect(admin(`select count(*) from public.feed_events where id='${voce}'`)).toBe("1");
  });
});
