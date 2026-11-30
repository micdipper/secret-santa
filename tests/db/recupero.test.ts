import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

const hash = (utente: string) => admin(`select encrypted_password from auth.users where id='${utente}'`);
const passwordGiusta = (utente: string, password: string) =>
  admin(`select coalesce(encrypted_password = extensions.crypt('${password}', encrypted_password), false) from auth.users where id='${utente}'`) === "t";
const genera = (utente: string | null) => come(utente, `select public.genera_codice_recupero()`);
const recupera = (membro: string, codice: string, password: string, utente: string | null = null) =>
  come(utente, `select esito || '|' || coalesce(login_email, '') || '|' || coalesce(group_id::text, '') from public.recupera_con_codice('${membro}', '${codice}', '${password}')`);
const sessione = (utente: string) => admin(`insert into auth.sessions (user_id) values ('${utente}') returning id`).split("\n")[0];

describe("genera_codice_recupero", () => {
  it("senza accesso viene rifiutato", () => {
    expect(genera(null).ok).toBe(false);
  });
  it("dà un codice di 16 caratteri a gruppi di 4, con l'alfabeto senza lettere ambigue", () => {
    const g = gruppoConMembri(3);
    const r = genera(g.utenti[1]);
    expect(r.ok).toBe(true);
    expect(r.out).toMatch(/^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}(-[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}){3}$/);
  });
  it("salva solo l'impronta (hash), mai il codice", () => {
    const g = gruppoConMembri(3);
    const codice = genera(g.utenti[1]).out;
    const salvato = admin(`select code_hash from private.recovery_codes where user_id='${g.utenti[1]}'`);
    expect(salvato).toBe(createHash("sha256").update(codice.replace(/-/g, "")).digest("hex"));
    expect(salvato).not.toContain(codice.replace(/-/g, ""));
  });
  it("un nuovo codice sostituisce il vecchio, che smette di funzionare", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const vecchio = genera(u).out;
    const nuovo = genera(u).out;
    expect(nuovo).not.toBe(vecchio);
    expect(admin(`select count(*) from private.recovery_codes where user_id='${u}'`)).toBe("1");
    expect(recupera(idMembroDi(g.gruppo, u), vecchio, "password-nuova-1").out.split("|")[0]).toBe("sbagliato");
    expect(recupera(idMembroDi(g.gruppo, u), nuovo, "password-nuova-1").out.split("|")[0]).toBe("ok");
  });
  it("ognuno ha il proprio codice: il codice di uno non vale per un altro", () => {
    const g = gruppoConMembri(3);
    const codiceA = genera(g.utenti[1]).out;
    genera(g.utenti[2]);
    expect(recupera(idMembroDi(g.gruppo, g.utenti[2]), codiceA, "password-nuova-1").out.split("|")[0]).toBe("sbagliato");
    expect(passwordGiusta(g.utenti[2], "password-nuova-1")).toBe(false);
  });
  it("il browser non può leggere la tabella dei codici (schema privato)", () => {
    const g = gruppoConMembri(3);
    genera(g.utenti[1]);
    expect(come(g.utenti[1], `select * from private.recovery_codes`).ok).toBe(false);
  });
});

describe("ho_codice_recupero", () => {
  it("false finché non ne ha creato uno, true dopo", () => {
    const g = gruppoConMembri(3);
    expect(come(g.utenti[1], `select public.ho_codice_recupero()`).out).toBe("f");
    genera(g.utenti[1]);
    expect(come(g.utenti[1], `select public.ho_codice_recupero()`).out).toBe("t");
    expect(come(g.utenti[2], `select public.ho_codice_recupero()`).out).toBe("f");
  });
  it("senza accesso viene rifiutato", () => {
    expect(come(null, `select public.ho_codice_recupero()`).ok).toBe(false);
  });
});

describe("recupera_con_codice (l'amico ha perso la password)", () => {
  const prepara = () => {
    const g = gruppoConMembri(3);
    const amico = g.utenti[1];
    return { g, amico, membro: idMembroDi(g.gruppo, amico), codice: genera(amico).out };
  };
  it("con il codice giusto cambia la password, scollega le sessioni e restituisce email finta e gruppo", () => {
    const { g, amico, membro, codice } = prepara();
    sessione(amico);
    const r = recupera(membro, codice, "nuovissima-password");
    expect(r.ok).toBe(true);
    expect(r.out).toBe(`ok|${amico}@users.secretsanta.local|${g.gruppo}`);
    expect(passwordGiusta(amico, "nuovissima-password")).toBe(true);
    expect(admin(`select count(*) from auth.sessions where user_id='${amico}'`)).toBe("0");
  });
  it("funziona senza essere collegati (è il caso d'uso: password persa)", () => {
    const { membro, codice } = prepara();
    expect(recupera(membro, codice, "password-lunga-ok", null).out.split("|")[0]).toBe("ok");
  });
  it("il codice è usa-e-getta: dopo l'uso non vale più e la password resta quella scelta", () => {
    const { amico, membro, codice } = prepara();
    expect(recupera(membro, codice, "prima-password-1").out.split("|")[0]).toBe("ok");
    const dopo = hash(amico);
    const r = recupera(membro, codice, "seconda-password-2");
    expect(r.out.split("|")[0]).toBe("senza_codice");
    expect(hash(amico)).toBe(dopo);
    expect(admin(`select count(*) from private.recovery_codes where user_id='${amico}'`)).toBe("0");
  });
  it("accetta il codice scritto in minuscolo, senza trattini, con spazi, e O/I/L letti come 0/1/1", () => {
    const { membro, codice } = prepara();
    const confuso = codice.replace(/-/g, " ").toLowerCase().replace(/0/g, "o").replace(/1/g, "l");
    expect(recupera(membro, confuso, "password-lunga-ok").out.split("|")[0]).toBe("ok");
  });
  it("un codice sbagliato dà 'sbagliato' e non cambia niente", () => {
    const { amico, membro, codice } = prepara();
    const prima = hash(amico);
    const sbagliato = codice.slice(0, -1) + (codice.endsWith("0") ? "1" : "0");
    expect(recupera(membro, sbagliato, "password-lunga-ok").out.split("|")[0]).toBe("sbagliato");
    expect(recupera(membro, "", "password-lunga-ok").out.split("|")[0]).toBe("sbagliato");
    expect(hash(amico)).toBe(prima);
    expect(admin(`select count(*) from private.recovery_codes where user_id='${amico}'`)).toBe("1");
  });
  it("chi non ha mai creato un codice non può recuperare: 'senza_codice'", () => {
    const g = gruppoConMembri(3);
    expect(recupera(idMembroDi(g.gruppo, g.utenti[1]), "AAAA-BBBB-CCCC-DDDD", "password-lunga-ok").out.split("|")[0]).toBe("senza_codice");
  });
  it("un nome non ancora preso o inesistente dà 'sbagliato' (non rivela se esiste)", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(recupera(g.membri[0], "AAAA-BBBB-CCCC-DDDD", "password-lunga-ok").out.split("|")[0]).toBe("sbagliato");
    expect(recupera("00000000-0000-0000-0000-000000000000", "AAAA-BBBB-CCCC-DDDD", "password-lunga-ok").out.split("|")[0]).toBe("sbagliato");
  });
  it("password di 7 caratteri, vuota o oltre 72 byte rifiutata, e il codice resta valido", () => {
    const { amico, membro, codice } = prepara();
    const prima = hash(amico);
    expect(recupera(membro, codice, "1234567").err).toContain("almeno 8");
    expect(recupera(membro, codice, "").ok).toBe(false);
    expect(recupera(membro, codice, "x".repeat(73)).err).toContain("troppo lunga");
    expect(hash(amico)).toBe(prima);
    expect(recupera(membro, codice, "x".repeat(72)).out.split("|")[0]).toBe("ok");
  });
  it("non cambia la password di nessun altro", () => {
    const { g, membro, codice } = prepara();
    const altri = [g.organizzatore, g.utenti[2]].map(hash);
    recupera(membro, codice, "password-lunga-ok");
    expect([g.organizzatore, g.utenti[2]].map(hash)).toEqual(altri);
  });
  it("l'organizzatore non può recuperare la password di un altro (non ha il suo codice)", () => {
    const { g, amico, membro } = prepara();
    const prima = hash(amico);
    expect(recupera(membro, "AAAA-BBBB-CCCC-DDDD", "password-lunga-ok", g.organizzatore).out.split("|")[0]).toBe("sbagliato");
    expect(hash(amico)).toBe(prima);
  });
  // Scelta già fatta nel progetto (migrazione 20261129100000): niente blocco dopo i tentativi sbagliati.
  // Se un giorno si rimette un blocco, questo test va aggiornato apposta.
  it("dopo molti tentativi sbagliati il codice giusto funziona ancora (nessun blocco)", () => {
    const { membro, codice } = prepara();
    for (let i = 0; i < 6; i++) expect(recupera(membro, "ZZZZ-ZZZZ-ZZZZ-ZZZZ", "password-lunga-ok").out.split("|")[0]).toBe("sbagliato");
    expect(recupera(membro, codice, "password-lunga-ok").out.split("|")[0]).toBe("ok");
  });
});

describe("cambia_password (da collegati)", () => {
  const cambia = (utente: string | null, password: string, sessioneCorrente?: string) =>
    come(utente, `${sessioneCorrente ? `set request.jwt.claims = '{"session_id":"${sessioneCorrente}"}'; ` : ""}select public.cambia_password('${password}')`);

  it("senza accesso viene rifiutato", () => {
    expect(cambia(null, "password-lunga-ok").ok).toBe(false);
  });
  it("cambia solo la password di chi la chiama", () => {
    const g = gruppoConMembri(3);
    const altro = hash(g.utenti[2]);
    expect(cambia(g.utenti[1], "nuova-password-1").ok).toBe(true);
    expect(passwordGiusta(g.utenti[1], "nuova-password-1")).toBe(true);
    expect(hash(g.utenti[2])).toBe(altro);
  });
  it("chiude le altre sessioni ma tiene quella da cui si cambia", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const corrente = sessione(u);
    sessione(u);
    sessione(u);
    cambia(u, "nuova-password-1", corrente);
    expect(admin(`select string_agg(id::text, ',') from auth.sessions where user_id='${u}'`)).toBe(corrente);
  });
  it("rifiuta password corte, vuote o oltre 72 byte, senza cambiare niente", () => {
    const g = gruppoConMembri(3);
    const prima = hash(g.utenti[1]);
    expect(cambia(g.utenti[1], "1234567").err).toContain("almeno 8");
    expect(cambia(g.utenti[1], "").ok).toBe(false);
    expect(cambia(g.utenti[1], "x".repeat(73)).err).toContain("troppo lunga");
    expect(hash(g.utenti[1])).toBe(prima);
  });
});

describe("use_password_reset (link usa-e-getta creati a mano, supabase/link-reimposta-manuale.sql)", () => {
  const creaLink = (g: ReturnType<typeof gruppoConMembri>, utente: string, scaduto = false) => {
    const token = `token-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    const membro = idMembroDi(g.gruppo, utente);
    admin(`insert into private.password_resets (token_hash, member_id, user_id, created_by${scaduto ? ", expires_at" : ""}) values (encode(extensions.digest('${token}', 'sha256'), 'hex'), '${membro}', '${utente}', '${g.organizzatore}'${scaduto ? ", now() - interval '1 minute'" : ""})`);
    return token;
  };
  const usa = (token: string, password: string) =>
    come(null, `select login_email || '|' || group_id from public.use_password_reset('${token}', '${password}')`);

  it("cambia la password, scollega le sessioni e restituisce email finta e gruppo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    sessione(u);
    const r = usa(creaLink(g, u), "nuovissima-password");
    expect(r.out).toBe(`${u}@users.secretsanta.local|${g.gruppo}`);
    expect(passwordGiusta(u, "nuovissima-password")).toBe(true);
    expect(admin(`select count(*) from auth.sessions where user_id='${u}'`)).toBe("0");
  });
  it("usare il link annulla anche il codice di recupero (è un accesso nuovo)", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    genera(u);
    usa(creaLink(g, u), "nuovissima-password");
    expect(admin(`select count(*) from private.recovery_codes where user_id='${u}'`)).toBe("0");
  });
  it("il link è usa-e-getta", () => {
    const g = gruppoConMembri(3);
    const token = creaLink(g, g.utenti[1]);
    expect(usa(token, "prima-password-1").ok).toBe(true);
    const dopo = hash(g.utenti[1]);
    const r = usa(token, "seconda-password-2");
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non è più valido");
    expect(hash(g.utenti[1])).toBe(dopo);
  });
  it("un link scaduto, inventato o vuoto non funziona", () => {
    const g = gruppoConMembri(3);
    const prima = hash(g.utenti[1]);
    expect(usa(creaLink(g, g.utenti[1], true), "password-lunga-ok").err).toContain("non è più valido");
    expect(usa("0".repeat(48), "password-lunga-ok").ok).toBe(false);
    expect(usa("", "password-lunga-ok").ok).toBe(false);
    expect(hash(g.utenti[1])).toBe(prima);
  });
  it("password corta o oltre 72 byte rifiutata e il link resta valido", () => {
    const g = gruppoConMembri(3);
    const token = creaLink(g, g.utenti[1]);
    expect(usa(token, "1234567").err).toContain("almeno 8");
    expect(usa(token, "x".repeat(73)).err).toContain("troppo lunga");
    expect(usa(token, "12345678").ok).toBe(true);
  });
  it("non esiste più nessuna funzione con cui l'organizzatore crei il link dal browser", () => {
    expect(admin(`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname='create_password_reset'`)).toBe("0");
    const g = gruppoConMembri(3);
    expect(come(g.organizzatore, `select * from private.password_resets`).ok).toBe(false);
  });
});
