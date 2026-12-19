import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { admin, avviaGiochi, calendarioFinoAl, come, comeServizio, destinatarioDi, giorno, gruppoConMembri, gruppoEstratto, orario, utenteDelMembro } from "./aiuti";

const EP = (n: number | string) => `https://push.esempio.test/ep/${n}-${"x".repeat(30)}`;
const CHIAVE = "B".repeat(40);
const AUTH = "a".repeat(20);
const iscrivi = (utente: string, n: number | string = 1) => come(utente, `select public.registra_push('${EP(n)}', '${CHIAVE}', '${AUTH}')`);
const coda = (utente: string) => admin(`select tipo||'|'||titolo||'|'||corpo||'|'||url from private.push_coda where user_id='${utente}' order by id`);
const sale = () => randomUUID().slice(0, 8);
/** Righe in coda delle persone di questo gruppo (il database di prova è condiviso con gli altri test). */
const inCoda = (gruppo: string) => admin(`select count(*) from private.push_coda where user_id in (select user_id from public.group_members where group_id='${gruppo}')`);
const nCoda = (utente: string) => Number(admin(`select count(*) from private.push_coda where user_id='${utente}'`));
const messaggio = (g: { gruppo: string }, utente: string, dalBabbo: boolean, testo: string) =>
  come(utente, `select (public.invia_santa_message('${g.gruppo}', ${dalBabbo}, '${testo}')).id`);

describe("iscrizioni dei telefoni", () => {
  it("una persona collegata si iscrive; due volte lo stesso telefono è una sola iscrizione", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[1];
    expect(iscrivi(u).ok).toBe(true);
    expect(iscrivi(u).ok).toBe(true);
    expect(admin(`select count(*) from public.push_subscriptions where user_id='${u}'`)).toBe("1");
  });
  it("lo stesso telefono si iscrive anche con un altro accesso (un accesso per gruppo)", () => {
    const g = gruppoConMembri(3);
    const tel = `tel${sale()}`;
    iscrivi(g.utenti[1], tel);
    iscrivi(g.utenti[2], tel);
    expect(admin(`select count(*) from public.push_subscriptions where endpoint='${EP(tel)}'`)).toBe("2");
  });
  it("chi non è collegato non può iscriversi", () => {
    expect(come(null, `select public.registra_push('${EP(1)}', '${CHIAVE}', '${AUTH}')`).ok).toBe(false);
    expect(come("00000000-0000-0000-0000-000000000000", `select public.registra_push('${EP(1)}', '${CHIAVE}', '${AUTH}')`).ok).toBe(false);
  });
  it("indirizzi o chiavi non validi vengono rifiutati", () => {
    const g = gruppoConMembri(2);
    expect(come(g.utenti[1], `select public.registra_push('http://non-sicuro.test/abcdefghijklmnop', '${CHIAVE}', '${AUTH}')`).ok).toBe(false);
    expect(come(g.utenti[1], `select public.registra_push('${EP(1)}', 'corta', '${AUTH}')`).ok).toBe(false);
  });
  it("al massimo 5 telefoni a persona", () => {
    const g = gruppoConMembri(2);
    for (let i = 1; i <= 7; i++) {
      expect(iscrivi(g.utenti[1], i).ok).toBe(true);
      admin(`update public.push_subscriptions set created_at = now() + interval '${i} seconds' where endpoint='${EP(i)}'`);
    }
    expect(admin(`select count(*) from public.push_subscriptions where user_id='${g.utenti[1]}'`)).toBe("5");
  });
  it("le chiavi delle iscrizioni non si leggono dal browser, neanche le proprie", () => {
    const g = gruppoConMembri(2);
    iscrivi(g.utenti[1]);
    expect(come(g.utenti[1], `select * from public.push_subscriptions`).ok).toBe(false);
    expect(come(g.utenti[1], `select * from private.push_coda`).ok).toBe(false);
  });
  it("si toglie solo il proprio telefono", () => {
    const g = gruppoConMembri(3);
    const tel = `tel${sale()}`;
    iscrivi(g.utenti[1], tel);
    iscrivi(g.utenti[2], tel);
    come(g.utenti[1], `select public.togli_push('${EP(tel)}')`);
    expect(admin(`select count(*) from public.push_subscriptions where endpoint='${EP(tel)}'`)).toBe("1");
    expect(admin(`select user_id from public.push_subscriptions where endpoint='${EP(tel)}'`)).toBe(g.utenti[2]);
  });
});

describe("preferenze", () => {
  it("di base tutto acceso; si salvano e si leggono; il telefono risulta iscritto o no", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[1];
    const prima = JSON.parse(come(u, `select public.mie_preferenze_push('${EP(1)}')`).out);
    expect(prima).toEqual({ chat: true, novita: true, giochi: true, albero: true, iscritto: false });
    iscrivi(u);
    expect(come(u, `select public.salva_preferenze_push(false, true, false, true)`).ok).toBe(true);
    const dopo = JSON.parse(come(u, `select public.mie_preferenze_push('${EP(1)}')`).out);
    expect(dopo).toEqual({ chat: false, novita: true, giochi: false, albero: true, iscritto: true });
  });
  it("senza accesso non si salvano né si leggono", () => {
    expect(come(null, `select public.salva_preferenze_push(true,true,true,true)`).ok).toBe(false);
    expect(come(null, `select public.mie_preferenze_push(null)`).ok).toBe(false);
  });
  it("con un tipo spento quella notifica non finisce in coda", () => {
    const g = gruppoEstratto(3);
    const babbo = g.utenti[1];
    const dest = utenteDelMembro(destinatarioDi(g.gruppo, babbo));
    iscrivi(dest);
    come(dest, `select public.salva_preferenze_push(false, true, true, true)`);
    expect(messaggio(g, babbo, true, "ciao").ok).toBe(true);
    expect(nCoda(dest)).toBe(0);
  });
});

describe("Santa Chat: la notifica non rivela nulla", () => {
  it("il messaggio del Babbo avvisa chi riceve, senza testo e senza nome", () => {
    const g = gruppoEstratto(4);
    const babbo = g.utenti[1];
    const dest = utenteDelMembro(destinatarioDi(g.gruppo, babbo));
    iscrivi(dest);
    expect(messaggio(g, babbo, true, "indovina chi sono").ok).toBe(true);
    const [riga, ...altre] = coda(dest).split("\n");
    expect(altre).toEqual([]);
    expect(riga).toBe(`chat|Santa Chat · Gruppo prova|Il tuo Babbo Segreto ti ha scritto|/gruppo/${g.gruppo}/santa-chat`);
    expect(riga).not.toContain("indovina");
    expect(Number(inCoda(g.gruppo))).toBe(1);
  });
  it("la risposta di chi riceve avvisa solo chi gli regala", () => {
    const g = gruppoEstratto(4);
    const babbo = g.utenti[1];
    const dest = utenteDelMembro(destinatarioDi(g.gruppo, babbo));
    iscrivi(babbo);
    iscrivi(dest);
    iscrivi(g.utenti[2]);
    expect(messaggio(g, dest, false, "chi sei?").ok).toBe(true);
    expect(coda(babbo)).toBe(`chat|Santa Chat · Gruppo prova|Ti ha risposto la persona a cui fai il regalo|/gruppo/${g.gruppo}/santa-chat`);
    expect(nCoda(dest)).toBe(0);
    expect(Number(inCoda(g.gruppo))).toBe(1);
  });
  it("chi non ha telefoni iscritti non genera niente in coda", () => {
    const g = gruppoEstratto(3);
    expect(messaggio(g, g.utenti[1], true, "ciao").ok).toBe(true);
    expect(inCoda(g.gruppo)).toBe("0");
  });
});

describe("Novità: i post", () => {
  it("avvisano gli altri del gruppo, non chi scrive; senza il testo del post", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) iscrivi(u);
    expect(come(g.utenti[1], `select (public.pubblica_post('${g.gruppo}', 'segreto del post', null)).id`).ok).toBe(true);
    expect(nCoda(g.utenti[1])).toBe(0);
    for (const u of [g.utenti[0], g.utenti[2]]) {
      const riga = coda(u);
      expect(riga).toBe(`novita|Gruppo prova|Amico 1 ha postato nelle Novità|/gruppo/${g.gruppo}/novita`);
    }
  });
  it("le altre voci automatiche (entrato, busta…) non mandano niente", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) iscrivi(u);
    admin(`update public.group_members set envelope_opened_at = now() where user_id='${g.utenti[1]}'`);
    expect(inCoda(g.gruppo)).toBe("0");
  });
  it("chi è in un altro gruppo non riceve niente", () => {
    const g = gruppoConMembri(2);
    const altro = gruppoConMembri(2);
    iscrivi(altro.utenti[0]);
    come(g.utenti[1], `select (public.pubblica_post('${g.gruppo}', 'ciao', null)).id`);
    expect(nCoda(altro.utenti[0])).toBe(0);
  });
});

describe("Novità: le risposte ai post", () => {
  const post = (g: { gruppo: string; utenti: string[] }, chi: number) => {
    const r = come(g.utenti[chi], `select (public.pubblica_post('${g.gruppo}', 'ciao', null)).id`);
    expect(r.ok).toBe(true);
    return String(r.out).trim();
  };
  const rispondi = (g: { utenti: string[] }, chi: number, evento: string, testo = "bello!") =>
    come(g.utenti[chi], `select (public.rispondi_post('${evento}', '${testo}')).testo`);
  it("l'autore riceve «ha risposto al tuo post», gli altri «ha risposto al post di…», chi risponde niente", () => {
    const g = gruppoConMembri(4);
    for (const u of g.utenti) iscrivi(u);
    const evento = post(g, 1);
    admin(`delete from private.push_coda where user_id in (select user_id from public.group_members where group_id='${g.gruppo}')`);
    expect(rispondi(g, 2, evento).ok).toBe(true);
    expect(coda(g.utenti[1])).toBe(`novita|Gruppo prova|Amico 2 ha risposto al tuo post|/gruppo/${g.gruppo}/novita`);
    for (const u of [g.utenti[0], g.utenti[3]]) expect(coda(u)).toBe(`novita|Gruppo prova|Amico 2 ha risposto al post di Amico 1|/gruppo/${g.gruppo}/novita`);
    expect(nCoda(g.utenti[2])).toBe(0);
  });
  it("non c'è il testo della risposta nella notifica", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) iscrivi(u);
    const evento = post(g, 1);
    rispondi(g, 2, evento, "segretissimo");
    expect(admin(`select count(*) from private.push_coda where user_id in (select user_id from public.group_members where group_id='${g.gruppo}') and (titolo||corpo) ilike '%segretissimo%'`)).toBe("0");
  });
  it("una risposta rifiutata non manda niente; chi ha spento le Novità non riceve; altri gruppi nemmeno", () => {
    const g = gruppoConMembri(3);
    const altro = gruppoConMembri(2);
    for (const u of g.utenti) iscrivi(u);
    iscrivi(altro.utenti[0]);
    come(g.utenti[1], `select public.salva_preferenze_push(true, false, true, true)`); // Novità spente
    const evento = post(g, 1);
    admin(`delete from private.push_coda where user_id in (select user_id from public.group_members where group_id='${g.gruppo}')`);
    expect(rispondi(g, 2, evento, "x".repeat(16)).ok).toBe(false); // oltre 15 caratteri
    expect(inCoda(g.gruppo)).toBe("0");
    expect(rispondi(g, 2, evento).ok).toBe(true);
    expect(nCoda(g.utenti[1])).toBe(0);
    expect(nCoda(g.utenti[0])).toBe(1);
    expect(nCoda(altro.utenti[0])).toBe(0);
  });
});

describe("avviso «il sito è stato aggiornato»", () => {
  const TESTO = "novita|Secret Santa|Il sito è stato aggiornato: ci sono novità da esplorare!|/";
  const lancia = (chiave: string) => admin(`select private.push_aggiornamento_sito('${chiave}')`);
  it("arriva a chi ha un telefono iscritto, non a chi non ne ha né a chi ha spento le Novità", () => {
    const g = gruppoConMembri(4);
    const [, u1, u2, u3] = g.utenti;
    iscrivi(u1);
    iscrivi(u2);
    come(u2, `select public.salva_preferenze_push(true, false, true, true)`); // Novità spente
    lancia(`t${sale()}`);
    expect(coda(u1)).toBe(TESTO);
    expect(coda(u2)).toBe("");
    expect(coda(u3)).toBe(""); // nessun telefono iscritto
  });
  it("la stessa chiave non crea doppioni; una chiave nuova sì", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[1];
    iscrivi(u);
    const k = `t${sale()}`;
    lancia(k);
    lancia(k);
    expect(nCoda(u)).toBe(1);
    lancia(`${k}-sera`);
    expect(nCoda(u)).toBe(2);
  });
  it("si può lanciare solo da chi gestisce il sito, non dal browser", () => {
    const g = gruppoConMembri(2);
    expect(come(g.utenti[1], `select private.push_aggiornamento_sito('x${sale()}')`).ok).toBe(false);
  });
  it("sostituisce la precedente sul telefono (stesso tag) e porta alla pagina iniziale", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[1];
    iscrivi(u);
    lancia(`t${sale()}`);
    expect(admin(`select tag||'|'||url from private.push_coda where user_id='${u}'`)).toBe("aggiornamento-sito|/");
  });
});


describe("ore di silenzio (22-8, ora italiana)", () => {
  const consegna = (ora: string) => {
    const g = gruppoConMembri(2);
    iscrivi(g.utenti[0]);
    admin(`set giochi.ora_finta = '${ora}'; select private.push_accoda('${g.utenti[0]}', 'novita', 't', 'c', '/', null, null)`);
    return admin(`select consegna_dopo::text from private.push_coda where user_id='${g.utenti[0]}'`);
  };
  const romaDi = (istante: string) => admin(`select to_char('${istante}'::timestamptz at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI')`);
  it("di giorno parte subito", () => {
    const ora = orario(giorno(10), "10:30:00");
    expect(romaDi(consegna(ora))).toBe(romaDi(ora));
  });
  it("di sera tardi aspetta le 8 del giorno dopo", () => {
    const d = giorno(10);
    expect(romaDi(consegna(orario(d, "23:30:00")))).toBe(`${giorno(11)} 08:00`);
  });
  it("a notte fonda aspetta le 8 dello stesso giorno", () => {
    const d = giorno(10);
    expect(romaDi(consegna(orario(d, "03:00:00")))).toBe(`${d} 08:00`);
  });
  it("le 22:00 esatte sono già silenzio, le 8:00 esatte no", () => {
    const d = giorno(10);
    expect(romaDi(consegna(orario(d, "22:00:00")))).toBe(`${giorno(11)} 08:00`);
    expect(romaDi(consegna(orario(d, "08:00:00")))).toBe(`${d} 08:00`);
  });
});

describe("promemoria dei giochi", () => {
  // il promemoria tace con i giochi in manutenzione: per queste prove sono aperti, poi si rimette com'era
  const manutenzione = (v: number) => admin(`update private.impostazioni set valore = ${v} where chiave = 'giochi_manutenzione'`);
  beforeAll(() => manutenzione(0));
  afterAll(() => manutenzione(1));
  const gruppoGiochi = () => {
    const g = gruppoConMembri(3);
    avviaGiochi(g);
    calendarioFinoAl(g.gruppo, giorno(30));
    for (const u of g.utenti) iscrivi(u);
    // i 5 giochi già sul sito sono il 21-25 del calendario: il k-esimo cade (giorno 30 − (5 − k))
    const giornoDi = (k: number) => admin(`select day::text from public.group_games where group_id='${g.gruppo}' and game = ${20 + k}`);
    return { ...g, giornoDi };
  };
  const corpi = (u: string) => admin(`select coalesce(string_agg(corpo, ' // ' order by id), '') from private.push_coda where user_id='${u}'`);

  it("il giorno in cui un gioco si apre, dalle 9, tutti sono avvisati una volta sola", () => {
    const g = gruppoGiochi();
    const ora = orario(g.giornoDi(1), "09:05:00");
    admin(`set giochi.ora_finta = '${ora}'; select private.push_promemoria(); select private.push_promemoria()`);
    for (const u of g.utenti) expect(corpi(u)).toBe("Si è aperto un nuovo gioco: hai 3 tentativi!");
    expect(admin(`select count(*) from private.push_coda where url = '/gruppo/${g.gruppo}/giochi'`)).toBe("3");
  });
  it("prima delle 9 e dopo le 22 non parte niente; i giorni senza gioco nuovo nemmeno", () => {
    const g = gruppoGiochi();
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(1), "07:00:00")}'; select private.push_promemoria()`);
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(1), "22:30:00")}'; select private.push_promemoria()`);
    admin(`set giochi.ora_finta = '${orario(giorno(2), "12:00:00")}'; select private.push_promemoria()`);
    expect(inCoda(g.gruppo)).toBe("0");
  });
  it("dalle 18 le ultime ore arrivano solo a chi ha ancora tentativi; chi li ha finiti no", () => {
    const g = gruppoGiochi();
    const [a, b, c] = g.utenti;
    const membroB = admin(`select id from public.group_members where user_id='${b}'`);
    const membroC = admin(`select id from public.group_members where user_id='${c}'`);
    for (let t = 1; t <= 3; t++) {
      admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
             values ('${g.gruppo}', '${membroB}', 21, ${t}, 1, now(), now(), 5)`);
    }
    admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
           values ('${g.gruppo}', '${membroC}', 21, 1, 1, now(), now(), 5)`);
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(1), "18:10:00")}'; select private.push_promemoria(); select private.push_promemoria()`);
    expect(corpi(a)).toBe("Ultime ore: il gioco chiude a mezzanotte e ti restano 3 tentativi");
    expect(corpi(b)).toBe("");
    expect(corpi(c)).toBe("Ultime ore: il gioco chiude a mezzanotte e ti restano 2 tentativi");
    // con un solo tentativo rimasto si dice al singolare
    admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
           values ('${g.gruppo}', '${membroC}', 21, 2, 1, now(), now(), 5)`);
    admin(`delete from private.push_coda where user_id='${c}'`);
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(1), "18:20:00")}'; select private.push_promemoria()`);
    expect(corpi(c)).toBe("Ultime ore: il gioco chiude a mezzanotte e ti resta 1 tentativo");
  });
  it("chi ha già avuto l'avviso del mattino riceve la sera solo le ultime ore", () => {
    const g = gruppoGiochi();
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(2), "10:00:00")}'; select private.push_promemoria()`);
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(2), "19:00:00")}'; select private.push_promemoria()`);
    expect(corpi(g.utenti[0])).toBe("Si è aperto un nuovo gioco: hai 3 tentativi! // Ultime ore: il gioco chiude a mezzanotte e ti restano 3 tentativi");
  });
  it("il primo giorno del calendario arriva «Sono partiti i mini giochi!», non quando l'organizzatore li avvia", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) iscrivi(u);
    avviaGiochi(g); // il calendario parte da domani
    admin(`set giochi.ora_finta = '${orario(giorno(0), "10:00:00")}'; select private.push_promemoria()`);
    expect(inCoda(g.gruppo)).toBe("0"); // oggi, il giorno dell'avvio: niente
    admin(`set giochi.ora_finta = '${orario(giorno(1), "10:00:00")}'; select private.push_promemoria(); select private.push_promemoria()`);
    for (const u of g.utenti) expect(corpi(u)).toBe("Sono partiti i mini giochi! Il primo è aperto: hai 3 tentativi.");
    admin(`set giochi.ora_finta = '${orario(giorno(2), "10:00:00")}'; select private.push_promemoria()`);
    expect(corpi(g.utenti[0])).toBe("Sono partiti i mini giochi! Il primo è aperto: hai 3 tentativi. // Si è aperto un nuovo gioco: hai 3 tentativi!");
  });
  it("un gruppo che non ha avviato i giochi non manda niente, qualunque sia la data dello scambio", () => {
    const g = gruppoConMembri(2);
    admin(`update public.groups set exchange_date = '${giorno(3)}' where id='${g.gruppo}'`);
    iscrivi(g.utenti[0]);
    admin(`set giochi.ora_finta = '${orario(giorno(-1), "10:00:00")}'; select private.push_promemoria()`);
    admin(`set giochi.ora_finta = '${orario(giorno(0), "10:00:00")}'; select private.push_promemoria()`);
    expect(inCoda(g.gruppo)).toBe("0");
  });
  it("un tipo spento (giochi) non finisce in coda", () => {
    const g = gruppoGiochi();
    come(g.utenti[1], `select public.salva_preferenze_push(true, true, false, true)`);
    admin(`set giochi.ora_finta = '${orario(g.giornoDi(1), "10:00:00")}'; select private.push_promemoria()`);
    expect(nCoda(g.utenti[1])).toBe(0);
    expect(nCoda(g.utenti[0])).toBe(1);
  });
});

// Le tabelle dell'albero stanno in un'altra migrazione (ramo claude/inspiring-noether-oy4x3b, non ancora in main):
// qui si creano uguali (stesse colonne) solo se mancano; se ci sono già, questo non fa niente.
const preparaAlbero = () =>
  admin(`
    create table if not exists public.albero (
      group_id uuid primary key references public.groups (id) on delete cascade,
      sbloccato_il timestamptz, persone integer, crescita numeric(10, 8) not null default 0, finito_il timestamptz,
      created_at timestamptz not null default now());
    create table if not exists public.albero_annaffiate (
      id uuid primary key default gen_random_uuid(),
      group_id uuid not null references public.groups (id) on delete cascade,
      member_id uuid not null references public.group_members (id) on delete cascade,
      giorno date not null, ordine smallint not null, bonus boolean not null default false,
      valore numeric(10, 8) not null, created_at timestamptz not null default now());`);

describe("promemoria dell'albero", () => {
  const gruppoAlbero = (crescita = 0.2, sbloccato = true) => {
    preparaAlbero();
    const g = gruppoConMembri(3);
    for (const u of g.utenti) iscrivi(u);
    admin(`insert into public.albero (group_id, sbloccato_il, persone, crescita) values ('${g.gruppo}', ${sbloccato ? "now()" : "null"}, 3, ${crescita})`);
    return g;
  };
  const annaffia = (gruppo: string, utente: string, giornoTesto: string, n: number, bonus = false) => {
    const m = admin(`select id from public.group_members where user_id='${utente}'`);
    for (let i = 1; i <= n; i++) {
      admin(`insert into public.albero_annaffiate (group_id, member_id, giorno, ordine, bonus, valore) values ('${gruppo}', '${m}', '${giornoTesto}', ${bonus ? 0 : i}, ${bonus}, 0.01)`);
    }
  };
  const corpi = (u: string) => admin(`select coalesce(string_agg(titolo || ' | ' || corpo, ' // ' order by id), '') from private.push_coda where user_id='${u}'`);
  const alle = (g: { gruppo: string }, ora: string) => admin(`set giochi.ora_finta = '${orario(giorno(0), ora)}'; select private.push_promemoria()`);

  it("al mattino avvisa chi non ha ancora annaffiato oggi, una volta sola", () => {
    const g = gruppoAlbero();
    annaffia(g.gruppo, g.utenti[1], giorno(0), 1);
    alle(g, "10:00:00");
    alle(g, "11:00:00");
    expect(corpi(g.utenti[0])).toBe("Albero · Gruppo prova | L'albero ha sete: oggi puoi annaffiarlo 2 volte");
    expect(corpi(g.utenti[1])).toBe(""); // ne ha già fatta una: la mattina non serve
    expect(corpi(g.utenti[2])).toBe("Albero · Gruppo prova | L'albero ha sete: oggi puoi annaffiarlo 2 volte");
    expect(admin(`select url from private.push_coda where user_id='${g.utenti[0]}'`)).toBe(`/gruppo/${g.gruppo}/albero`);
  });
  it("la sera avvisa chi ha ancora annaffiate libere, al singolare o al plurale; chi ha finito no", () => {
    const g = gruppoAlbero();
    annaffia(g.gruppo, g.utenti[1], giorno(0), 1);
    annaffia(g.gruppo, g.utenti[2], giorno(0), 2);
    alle(g, "18:30:00");
    alle(g, "19:30:00");
    expect(corpi(g.utenti[0])).toBe("Albero · Gruppo prova | Ultime ore per annaffiare l'albero: ti restano 2 annaffiate");
    expect(corpi(g.utenti[1])).toBe("Albero · Gruppo prova | Ultime ore per annaffiare l'albero: ti resta 1 annaffiata");
    expect(corpi(g.utenti[2])).toBe("");
  });
  it("le annaffiate bonus e quelle di ieri non contano per oggi", () => {
    const g = gruppoAlbero();
    annaffia(g.gruppo, g.utenti[0], giorno(0), 1, true);
    annaffia(g.gruppo, g.utenti[1], giorno(-1), 2);
    alle(g, "10:00:00");
    expect(corpi(g.utenti[0])).toContain("L'albero ha sete");
    expect(corpi(g.utenti[1])).toContain("L'albero ha sete");
  });
  it("niente avvisi se l'albero è ancora bloccato o ha finito di crescere, o fuori orario", () => {
    const bloccato = gruppoAlbero(0, false);
    const finito = gruppoAlbero(1);
    alle(bloccato, "10:00:00");
    alle(finito, "10:00:00");
    expect(inCoda(bloccato.gruppo)).toBe("0");
    expect(inCoda(finito.gruppo)).toBe("0");
    const orario1 = gruppoAlbero(); // creato dopo: ogni invio guarda tutti i gruppi
    alle(orario1, "07:00:00");
    alle(orario1, "22:30:00");
    expect(inCoda(orario1.gruppo)).toBe("0");
  });
  it("con le preferenze 'albero' spente non arriva niente", () => {
    const g = gruppoAlbero();
    come(g.utenti[0], `select public.salva_preferenze_push(true, true, true, false)`);
    alle(g, "10:00:00");
    expect(nCoda(g.utenti[0])).toBe(0);
    expect(nCoda(g.utenti[1])).toBe(1);
  });
  it("chi non ha il telefono iscritto non genera niente; l'altro gruppo non è toccato", () => {
    const g = gruppoAlbero();
    const altro = gruppoConMembri(2); // senza albero
    iscrivi(altro.utenti[0]);
    alle(g, "10:00:00");
    expect(inCoda(altro.gruppo)).toBe("0");
  });
});

describe("push_da_inviare (solo il sito, con la chiave segreta)", () => {
  it("il browser non può chiamarla, né quella che toglie i telefoni spenti", () => {
    const g = gruppoConMembri(2);
    expect(come(g.utenti[0], `select * from public.push_da_inviare(10)`).ok).toBe(false);
    expect(come(null, `select * from public.push_da_inviare(10)`).ok).toBe(false);
    expect(come(g.utenti[0], `select public.push_togli_spente(array['x'])`).ok).toBe(false);
    expect(come(g.utenti[0], `select private.push_promemoria()`).ok).toBe(false);
    expect(come(g.utenti[0], `select private.push_accoda('${g.utenti[0]}', 'chat', 't', 'c', '/')`).ok).toBe(false);
  });
  it("restituisce le notifiche pronte con i telefoni, una volta sola; quelle nelle ore di silenzio aspettano", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[0];
    const t = sale();
    iscrivi(u, `${t}a`);
    iscrivi(u, `${t}b`);
    const di = orario(giorno(10), "12:00:00");
    const notte = orario(giorno(10), "23:00:00");
    admin(`set giochi.ora_finta = '${di}'; select private.push_accoda('${u}', 'novita', 'Titolo${t}', 'Corpo', '/x', 'tag1', null)`);
    admin(`set giochi.ora_finta = '${notte}'; select private.push_accoda('${u}', 'novita', 'Notte${t}', 'Corpo2', '/y', null, null)`);
    const prese = comeServizio(`set giochi.ora_finta = '${di}'; select titolo||'|'||endpoint from public.push_da_inviare(500) where titolo like '%${t}' order by endpoint`);
    expect(prese.ok, prese.err).toBe(true);
    expect(prese.out.split("\n")).toEqual([`Titolo${t}|${EP(`${t}a`)}`, `Titolo${t}|${EP(`${t}b`)}`]);
    expect(comeServizio(`set giochi.ora_finta = '${di}'; select count(*) from public.push_da_inviare(500) where titolo like '%${t}'`).out).toBe("0");
    // la mattina dopo parte quella della notte
    const mattina = orario(giorno(11), "08:01:00");
    expect(comeServizio(`set giochi.ora_finta = '${mattina}'; select titolo from public.push_da_inviare(500) where titolo like '%${t}' limit 1`).out).toBe(`Notte${t}`);
  });
  it("le notifiche troppo vecchie (più di 12 ore di ritardo) non partono più", () => {
    const g = gruppoConMembri(2);
    const t = sale();
    iscrivi(g.utenti[0]);
    admin(`set giochi.ora_finta = '${orario(giorno(10), "12:00:00")}'; select private.push_accoda('${g.utenti[0]}', 'novita', 'Vecchia${t}', 'c', '/')`);
    const tardi = orario(giorno(11), "09:00:00");
    expect(comeServizio(`set giochi.ora_finta = '${tardi}'; select count(*) from public.push_da_inviare(500) where titolo like '%${t}'`).out).toBe("0");
  });
  it("togli_spente cancella solo i telefoni indicati", () => {
    const g = gruppoConMembri(2);
    const t = sale();
    iscrivi(g.utenti[0], `${t}a`);
    iscrivi(g.utenti[0], `${t}b`);
    expect(comeServizio(`select public.push_togli_spente(array['${EP(`${t}a`)}'])`).out).toBe("1");
    expect(admin(`select count(*) from public.push_subscriptions where user_id='${g.utenti[0]}'`)).toBe("1");
  });
});

describe("push_serve (il cron chiama il sito solo se c'è qualcosa da consegnare)", () => {
  // il cron di Supabase gira come proprietario del database (admin), non come chiave di servizio
  const serve = (di: string) => admin(`set giochi.ora_finta = '${di}'; select private.push_serve()`);
  it("coda senza notifiche pronte per questo telefono: non serve chiamare il sito", () => {
    const g = gruppoConMembri(2);
    admin(`delete from public.push_subscriptions`); // i promemoria a orario di altri gruppi di prova non c'entrano
    iscrivi(g.utenti[0]);
    const di = orario(giorno(20), "12:00:00");
    admin(`delete from private.push_coda`); // i file di test girano uno alla volta: si può svuotare tutta la coda
    expect(serve(di)).toBe("f");
  });
  it("con una notifica pronta per un telefono iscritto: serve", () => {
    const g = gruppoConMembri(2);
    iscrivi(g.utenti[0]);
    const di = orario(giorno(21), "12:00:00");
    admin(`set giochi.ora_finta = '${di}'; select private.push_accoda('${g.utenti[0]}', 'novita', 'Serve${sale()}', 'c', '/')`);
    expect(serve(di)).toBe("t");
  });
  it("dopo che push_da_inviare ha preso le notifiche, quella coda non serve più", () => {
    const g = gruppoConMembri(2);
    const t = sale();
    iscrivi(g.utenti[0]);
    const di = orario(giorno(22), "12:00:00");
    admin(`delete from private.push_coda`);
    admin(`set giochi.ora_finta = '${di}'; select private.push_accoda('${g.utenti[0]}', 'novita', 'Presa${t}', 'c', '/')`);
    expect(serve(di)).toBe("t");
    comeServizio(`set giochi.ora_finta = '${di}'; select count(*) from public.push_da_inviare(500)`);
    expect(serve(di)).toBe("f");
  });
  it("una notifica troppo vecchia (oltre 12 ore) non fa partire la chiamata", () => {
    const g = gruppoConMembri(2);
    admin(`delete from public.push_subscriptions`);
    iscrivi(g.utenti[0]);
    admin(`delete from private.push_coda`);
    admin(`set giochi.ora_finta = '${orario(giorno(23), "08:00:00")}'; select private.push_accoda('${g.utenti[0]}', 'novita', 'Vecchia${sale()}', 'c', '/')`);
    expect(serve(orario(giorno(24), "12:00:00"))).toBe("f");
  });
  it("solo il cron (proprietario del database) può chiamarla: persone, visitatori e chiave di servizio no", () => {
    const g = gruppoConMembri(2);
    expect(come(g.utenti[0], `select private.push_serve()`).ok).toBe(false);
    expect(come(null, `select private.push_serve()`).ok).toBe(false);
    expect(comeServizio(`select private.push_serve()`).ok).toBe(false);
  });
});

describe("pulizia", () => {
  it("quando un accesso sparisce (gruppo cancellato) spariscono iscrizioni, preferenze e coda", () => {
    const g = gruppoConMembri(2);
    const u = g.utenti[0];
    iscrivi(u);
    come(u, `select public.salva_preferenze_push(true,true,true,true)`);
    admin(`select private.push_accoda('${u}', 'novita', 't', 'c', '/')`);
    admin(`delete from auth.users where id='${u}'`);
    expect(admin(`select (select count(*) from public.push_subscriptions where user_id='${u}') + (select count(*) from public.push_preferenze where user_id='${u}') + (select count(*) from private.push_coda where user_id='${u}')`)).toBe("0");
  });
});
