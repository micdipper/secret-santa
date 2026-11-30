import { describe, expect, it } from "vitest";
import { DOMANDE_PREDEFINITE, PROFILI, TOTEM_PREDEFINITI, type Domanda } from "../../lib/totem";
import { admin, come, gruppoConMembri, nuovoUtente } from "./aiuti";

const totemJson = (suffisso = "") => PROFILI.map((p) => ({ profilo: p, nome: TOTEM_PREDEFINITI[p].nome + suffisso, descrizione: "", immagine: "" }));
const q = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
const salva = (g: { gruppo: string }, utente: string | null, domande: Domanda[] | unknown = DOMANDE_PREDEFINITE, totem: unknown = totemJson()) =>
  come(utente, `select public.save_quiz('${g.gruppo}', ${q(domande)}, ${q(totem)})`);
const conQuiz = (n = 4) => {
  const g = gruppoConMembri(n);
  expect(salva(g, g.organizzatore).ok).toBe(true);
  return g;
};
const risposteConPunti = (gruppo: string, scelte: (parametro: string) => number) =>
  admin(`select a.id from public.quiz_answers a join public.quiz_questions q on q.id=a.question_id where q.group_id='${gruppo}' and a.punti = case q.parametro when 'impegno' then ${scelte("impegno")} else ${scelte("esigenza")} end`)
    .split("\n").filter(Boolean);
const invia = (g: { gruppo: string }, utente: string, ids: string[]) =>
  come(utente, `select public.submit_quiz('${g.gruppo}', array[${ids.map((i) => `'${i}'`).join(",")}]::uuid[])`);
const coppia = (): Domanda[] => [domandaCon("impegno", 0), domandaCon("impegno", 1), domandaCon("esigenza", 0), domandaCon("esigenza", 1)];
const domandaCon = (parametro: "impegno" | "esigenza", n = 0): Domanda => ({ ...DOMANDE_PREDEFINITE.filter((d) => d.parametro === parametro)[n] });

describe("save_quiz: l'organizzatore prepara il sondaggio", () => {
  it("salva 6 domande, 24 risposte con punti fissi, 5 totem, e segna il sondaggio come salvato", () => {
    const g = conQuiz();
    expect(admin(`select count(*) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe("6");
    expect(admin(`select count(*) from public.quiz_answers a join public.quiz_questions q on q.id=a.question_id where q.group_id='${g.gruppo}'`)).toBe("24");
    expect(admin(`select string_agg(distinct punti::text, ',' order by punti::text) from public.quiz_answers a join public.quiz_questions q on q.id=a.question_id where q.group_id='${g.gruppo}'`)).toBe("-1,-2,1,2");
    expect(admin(`select count(*) from public.quiz_totems where group_id='${g.gruppo}'`)).toBe("5");
    expect(admin(`select quiz_salvato_at is not null from public.groups where id='${g.gruppo}'`)).toBe("t");
  });
  it("conserva l'ordine delle domande e il parametro di ciascuna", () => {
    const g = conQuiz();
    expect(admin(`select string_agg(parametro, ',' order by ordine) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe("impegno,esigenza,impegno,esigenza,impegno,esigenza");
  });
  it("si può salvare di nuovo prima di ogni risposta: le domande vengono sostituite", () => {
    const g = conQuiz();
    expect(salva(g, g.organizzatore, coppia()).ok).toBe(true);
    expect(admin(`select count(*) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe("4");
  });
  it("rifiuta chi non è l'organizzatore, un estraneo e un visitatore", () => {
    const g = gruppoConMembri(3);
    for (const u of [g.utenti[1], nuovoUtente(), null]) {
      const r = salva(g, u);
      expect(r.ok).toBe(false);
    }
    expect(salva(g, g.utenti[1]).err).toContain("Solo l'organizzatore");
    expect(admin(`select count(*) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("servono tutti e 5 i totem", () => {
    const g = gruppoConMembri(3);
    const r = salva(g, g.organizzatore, DOMANDE_PREDEFINITE, totemJson().slice(0, 4));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("tutti e 5 i totem");
  });
  it("servono lo stesso numero di domande per i due parametri", () => {
    const g = gruppoConMembri(3);
    const r = salva(g, g.organizzatore, coppia().slice(0, 3));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("lo stesso numero");
  });
  it("minimo 2 domande per parametro: con 1 + 1 rifiuta, con 2 + 2 accetta", () => {
    const g = gruppoConMembri(3);
    const r = salva(g, g.organizzatore, [domandaCon("impegno", 0), domandaCon("esigenza", 0)]);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("da 2 a 5");
    expect(salva(g, g.organizzatore, coppia()).ok).toBe(true);
  });
  it("massimo 5 domande per parametro", () => {
    const g = gruppoConMembri(3);
    const sei = Array.from({ length: 6 }, () => [domandaCon("impegno", 0), domandaCon("esigenza", 0)]).flat();
    const r = salva(g, g.organizzatore, sei);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("da 2 a 5");
    const cinque = Array.from({ length: 5 }, () => [domandaCon("impegno", 0), domandaCon("esigenza", 0)]).flat();
    expect(salva(g, g.organizzatore, cinque).ok).toBe(true);
  });
  it("rifiuta una domanda vuota", () => {
    const g = gruppoConMembri(3);
    const r = salva(g, g.organizzatore, [{ ...domandaCon("impegno", 0), testo: "   " }, ...coppia().slice(1)]);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("è vuota");
  });
  it("rifiuta una risposta mancante o vuota", () => {
    const g = gruppoConMembri(3);
    const rotta = { ...domandaCon("impegno", 0), risposte: { ...domandaCon("impegno", 0).risposte, "-1": " " } };
    const r = salva(g, g.organizzatore, [rotta, ...coppia().slice(1)]);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("manca una risposta");
  });
  it("un salvataggio sbagliato non cambia niente (nemmeno i totem)", () => {
    const g = conQuiz();
    const r = salva(g, g.organizzatore, coppia().slice(0, 3), totemJson(" NUOVO"));
    expect(r.ok).toBe(false);
    expect(admin(`select count(*) from public.quiz_totems where group_id='${g.gruppo}' and nome like '%NUOVO'`)).toBe("0");
    expect(admin(`select count(*) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe("6");
  });
});

describe("dopo la prima risposta domande e risposte si bloccano, i totem no", () => {
  it("le domande non cambiano più, ma nomi e descrizioni dei totem sì", () => {
    const g = conQuiz();
    expect(invia(g, g.utenti[1], risposteConPunti(g.gruppo, () => 2)).ok).toBe(true);
    const idPrima = admin(`select string_agg(id::text, ',' order by id) from public.quiz_questions where group_id='${g.gruppo}'`);
    const r = salva(g, g.organizzatore, coppia(), totemJson(" BIS"));
    expect(r.ok).toBe(true);
    expect(admin(`select string_agg(id::text, ',' order by id) from public.quiz_questions where group_id='${g.gruppo}'`)).toBe(idPrima);
    expect(admin(`select count(*) from public.quiz_totems where group_id='${g.gruppo}' and nome like '% BIS'`)).toBe("5");
  });
});

describe("get_quiz: cosa vede chi risponde", () => {
  it("un membro riceve 6 domande × 4 risposte, senza punti né parametri", () => {
    const g = conQuiz();
    const r = come(g.utenti[1], `select * from public.get_quiz('${g.gruppo}')`);
    expect(r.ok).toBe(true);
    expect(r.out.split("\n")).toHaveLength(24);
    const colonne = admin(`select string_agg(column_name, ',') from information_schema.columns where table_name = 'get_quiz' or false`);
    expect(colonne).toBe("");
    const f = admin(`select pg_get_function_result('public.get_quiz(uuid)'::regprocedure)`);
    expect(f).not.toMatch(/punti|parametro/);
  });
  it("un estraneo e un visitatore non vedono niente", () => {
    const g = conQuiz();
    expect(come(nuovoUtente(), `select count(*) from public.get_quiz('${g.gruppo}')`).out).toBe("0");
    expect(come(null, `select count(*) from public.get_quiz('${g.gruppo}')`).ok).toBe(false);
  });
});

describe("il parametro delle domande non arriva mai a chi risponde", () => {
  it("un membro non può leggere la colonna parametro di quiz_questions (nemmeno con select *)", () => {
    const g = conQuiz();
    expect(come(g.utenti[1], `select parametro from public.quiz_questions`).ok).toBe(false);
    expect(come(g.utenti[1], `select * from public.quiz_questions`).ok).toBe(false);
    expect(come(g.utenti[1], `select parametro from public.quiz_questions where group_id='${g.gruppo}' and parametro = 'impegno'`).ok).toBe(false);
  });
  it("lo stesso vale per l'organizzatore dal browser (ha la funzione get_quiz_editor)", () => {
    const g = conQuiz();
    expect(come(g.organizzatore, `select parametro from public.quiz_questions`).ok).toBe(false);
  });
  it("un membro continua a leggere id, ordine e testo delle domande", () => {
    const g = conQuiz();
    expect(come(g.utenti[1], `select count(*) from public.quiz_questions where group_id='${g.gruppo}'`).out).toBe("6");
    expect(come(g.utenti[1], `select id, ordine, testo from public.quiz_questions limit 1`).ok).toBe(true);
  });
  it("get_quiz_editor dà all'organizzatore domande complete, nell'ordine, con parametro e 4 risposte", () => {
    const g = conQuiz();
    const r = come(g.organizzatore, `select public.get_quiz_editor('${g.gruppo}')`);
    expect(r.ok).toBe(true);
    const domande = JSON.parse(r.out) as { parametro: string; testo: string; risposte: Record<string, string> }[];
    expect(domande).toEqual(DOMANDE_PREDEFINITE.map((d) => ({ parametro: d.parametro, testo: d.testo, risposte: d.risposte })));
  });
  it("get_quiz_editor è vietata a membri, estranei e visitatori", () => {
    const g = conQuiz();
    expect(come(g.utenti[1], `select public.get_quiz_editor('${g.gruppo}')`).err).toContain("Solo l'organizzatore");
    expect(come(nuovoUtente(), `select public.get_quiz_editor('${g.gruppo}')`).ok).toBe(false);
    expect(come(null, `select public.get_quiz_editor('${g.gruppo}')`).ok).toBe(false);
  });
  it("get_quiz_editor di un gruppo senza sondaggio restituisce una lista vuota", () => {
    const g = gruppoConMembri(3);
    expect(come(g.organizzatore, `select public.get_quiz_editor('${g.gruppo}')`).out).toBe("[]");
  });
  it("get_quiz (usata da chi risponde) non contiene la parola parametro", () => {
    expect(admin(`select pg_get_function_result('public.get_quiz(uuid)'::regprocedure)`)).not.toMatch(/parametro/);
  });
});

describe("i punti non arrivano mai a chi risponde", () => {
  it("un membro non può leggere i punti delle risposte", () => {
    const g = conQuiz();
    expect(come(g.utenti[1], `select count(*) from public.quiz_answers`).out).toBe("0");
    expect(come(g.utenti[1], `select punti from public.quiz_answers`).out).toBe("");
  });
  it("un membro non può leggere i punteggi nei risultati (colonne non concesse)", () => {
    const g = conQuiz();
    invia(g, g.utenti[2], risposteConPunti(g.gruppo, () => 2));
    expect(come(g.utenti[1], `select punteggio_impegno from public.quiz_results`).ok).toBe(false);
    expect(come(g.utenti[1], `select punteggio_esigenza from public.quiz_results`).ok).toBe(false);
  });
  it("nessuno può scrivere risultati o risposte a mano dal browser", () => {
    const g = conQuiz();
    const u = g.utenti[1];
    expect(come(u, `insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) values ('${g.gruppo}', '${u}', 9, 9, 'BONUS')`).ok).toBe(false);
    expect(come(u, `update public.quiz_answers set punti = 2`).ok).toBe(false);
    expect(come(u, `update public.quiz_totems set nome = 'x' where group_id='${g.gruppo}'`).ok).toBe(false);
  });
});

describe("submit_quiz: il totem si calcola nel database", () => {
  const casi: [string, number, number, string][] = [
    ["tutto +2", 2, 2, "IMPEGNO_ALTO_ESIGENTE"],
    ["impegno +2, esigenza −2", 2, -2, "IMPEGNO_ALTO_RICEVE_TUTTO"],
    ["impegno −2, esigenza +2", -2, 2, "IMPEGNO_BASSO_ESIGENTE"],
    ["tutto −2", -2, -2, "IMPEGNO_BASSO_RICEVE_TUTTO"],
  ];
  for (const [nome, imp, esi, atteso] of casi) {
    it(`${nome} → ${atteso}`, () => {
      const g = conQuiz();
      const r = invia(g, g.utenti[1], risposteConPunti(g.gruppo, (p) => (p === "impegno" ? imp : esi)));
      expect(r.ok).toBe(true);
      expect(r.out).toBe(atteso);
      expect(admin(`select profilo||':'||punteggio_impegno||':'||punteggio_esigenza from public.quiz_results where group_id='${g.gruppo}' and user_id='${g.utenti[1]}'`)).toBe(`${atteso}:${imp * 3}:${esi * 3}`);
    });
  }
  it("un parametro che somma esattamente 0 dà BONUS", () => {
    const g = conQuiz();
    // impegno: +2, −2, +1 ... scelgo per le 3 domande impegno i punti 2, −2, 1, 1? servono somma 0 con 3 risposte: 2, -1, -1
    const per = { impegno: [2, -1, -1], esigenza: [2, 2, 2] };
    const ids: string[] = [];
    for (const par of ["impegno", "esigenza"] as const) {
      const domande = admin(`select id from public.quiz_questions where group_id='${g.gruppo}' and parametro='${par}' order by ordine`).split("\n");
      domande.forEach((d, i) => ids.push(admin(`select id from public.quiz_answers where question_id='${d}' and punti=${per[par][i]}`)));
    }
    const r = invia(g, g.utenti[1], ids);
    expect(r.out).toBe("BONUS");
  });
  it("una sola volta per gruppo: il verdetto è definitivo", () => {
    const g = conQuiz();
    const ids = risposteConPunti(g.gruppo, () => 2);
    expect(invia(g, g.utenti[1], ids).ok).toBe(true);
    const r = invia(g, g.utenti[1], risposteConPunti(g.gruppo, () => -2));
    expect(r.ok).toBe(false);
    expect(r.err).toContain("definitivo");
    expect(admin(`select count(*) from public.quiz_results where group_id='${g.gruppo}' and user_id='${g.utenti[1]}'`)).toBe("1");
  });
  it("rifiuta risposte mancanti, doppie per la stessa domanda o inventate", () => {
    const g = conQuiz();
    const ids = risposteConPunti(g.gruppo, () => 2);
    expect(invia(g, g.utenti[1], ids.slice(0, 5)).err).toContain("tutte le domande");
    const altra = admin(`select a.id from public.quiz_answers a join public.quiz_questions q on q.id=a.question_id where q.group_id='${g.gruppo}' and a.punti=-2 and q.ordine=1`);
    expect(invia(g, g.utenti[1], [...ids.slice(0, 5), altra]).ok).toBe(false);
    expect(invia(g, g.utenti[1], [...ids.slice(0, 5), "00000000-0000-0000-0000-000000000000"]).ok).toBe(false);
    expect(admin(`select count(*) from public.quiz_results where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("non si possono usare le risposte di un altro gruppo", () => {
    const g = conQuiz();
    const altro = conQuiz();
    const r = invia(g, g.utenti[1], risposteConPunti(altro.gruppo, () => 2));
    expect(r.ok).toBe(false);
  });
  it("un estraneo o un visitatore non può rispondere", () => {
    const g = conQuiz();
    const ids = risposteConPunti(g.gruppo, () => 2);
    expect(invia(g, nuovoUtente(), ids).err).toContain("Non fai parte");
    expect(come(null, `select public.submit_quiz('${g.gruppo}', array[]::uuid[])`).ok).toBe(false);
  });
  it("il totem di ognuno è visibile a tutto il gruppo, ma non a un estraneo", () => {
    const g = conQuiz();
    invia(g, g.utenti[1], risposteConPunti(g.gruppo, () => 2));
    expect(come(g.utenti[2], `select profilo from public.quiz_results where user_id='${g.utenti[1]}'`).out).toBe("IMPEGNO_ALTO_ESIGENTE");
    expect(come(nuovoUtente(), `select count(*) from public.quiz_results`).out).toBe("0");
  });
});

describe("rifiuta_quiz ('Adesso no')", () => {
  it("segna solo il proprio nome come 'sondaggio rifiutato'", () => {
    const g = conQuiz();
    expect(come(g.utenti[1], `select public.rifiuta_quiz('${g.gruppo}')`).ok).toBe(true);
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}' and quiz_rifiutato_at is not null`)).toBe("1");
    expect(admin(`select quiz_rifiutato_at is not null from public.group_members where user_id='${g.utenti[1]}' and group_id='${g.gruppo}'`)).toBe("t");
  });
  it("un estraneo non cambia niente", () => {
    const g = conQuiz();
    come(nuovoUtente(), `select public.rifiuta_quiz('${g.gruppo}')`);
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}' and quiz_rifiutato_at is not null`)).toBe("0");
  });
});
