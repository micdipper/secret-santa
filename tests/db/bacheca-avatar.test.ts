import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

const aggiungi = (utente: string | null, membro: string, kind = "toppa", content: object = { tipo: "simbolo", toppa: "tazza" }) =>
  come(utente, `insert into public.moodboard_items (member_id, kind, content) values ('${membro}', '${kind}', '${JSON.stringify(content)}'::jsonb)`);
const inBacheca = (membro: string, kind: string, content: object) =>
  admin(`insert into public.moodboard_items (member_id, kind, content) values ('${membro}', '${kind}', '${JSON.stringify(content)}'::jsonb)`);
const sbloccati = (utente: string) => come(utente, `select array_to_string(public.my_unlocked_accessories(), ',')`).out;
const salvaLook = (utente: string | null, look: object) => come(utente, `select public.save_avatar('${JSON.stringify(look)}'::jsonb)`);

describe("bacheca (moodboard_items): chi vede e chi modifica", () => {
  const g = gruppoConMembri(3);
  const [org, amico, altro] = g.utenti;
  const mOrg = idMembroDi(g.gruppo, org);
  const mAmico = idMembroDi(g.gruppo, amico);
  inBacheca(mAmico, "toppa", { tipo: "simbolo", toppa: "luna" });

  it("tutto il gruppo vede la bacheca degli altri", () => {
    expect(come(org, `select count(*) from public.moodboard_items where member_id='${mAmico}'`).out).toBe("1");
    expect(come(altro, `select count(*) from public.moodboard_items where member_id='${mAmico}'`).out).toBe("1");
  });
  it("un estraneo e un visitatore non vedono niente", () => {
    expect(come(nuovoUtente(), `select count(*) from public.moodboard_items`).out).toBe("0");
    expect(come(null, `select count(*) from public.moodboard_items`).ok).toBe(false);
  });
  it("ognuno aggiunge alla propria bacheca", () => {
    expect(aggiungi(org, mOrg).ok).toBe(true);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mOrg}'`)).toBe("1");
  });
  it("nessuno aggiunge alla bacheca di un altro", () => {
    expect(aggiungi(org, mAmico).ok).toBe(false);
    expect(aggiungi(nuovoUtente(), mAmico).ok).toBe(false);
    expect(aggiungi(null, mAmico).ok).toBe(false);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("1");
  });
  it("ognuno sposta le proprie toppe, ma non quelle degli altri", () => {
    expect(come(amico, `update public.moodboard_items set x = 50 where member_id='${mAmico}'`).ok).toBe(true);
    expect(admin(`select x from public.moodboard_items where member_id='${mAmico}'`)).toBe("50");
    come(org, `update public.moodboard_items set x = 999 where member_id='${mAmico}'`);
    expect(admin(`select x from public.moodboard_items where member_id='${mAmico}'`)).toBe("50");
  });
  it("non si può passare una propria toppa a un altro membro", () => {
    expect(come(amico, `update public.moodboard_items set member_id='${mOrg}' where member_id='${mAmico}'`).ok).toBe(false);
  });
  it("ognuno cancella solo le proprie toppe", () => {
    come(org, `delete from public.moodboard_items where member_id='${mAmico}'`);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("1");
    expect(come(amico, `delete from public.moodboard_items where member_id='${mAmico}'`).ok).toBe(true);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("0");
  });
});

describe("save_avatar e premi sbloccati", () => {
  it("senza accesso viene rifiutato", () => {
    expect(salvaLook(null, { capelli: 1 }).ok).toBe(false);
  });
  it("salva un personaggio base e lo aggiorna invece di duplicarlo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    expect(salvaLook(u, { capelli: 3, pelle: 2 }).ok).toBe(true);
    expect(salvaLook(u, { capelli: 5, pelle: 2 }).ok).toBe(true);
    expect(admin(`select count(*) from public.profiles where user_id='${u}'`)).toBe("1");
    expect(admin(`select look->>'capelli' from public.profiles where user_id='${u}'`)).toBe("5");
  });
  it("tagli nuovi, baffo performativo e accessori per il viso sono per tutti: si salvano senza sbloccare nulla", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const nuovo = { capelli: 25, barba: 6, orecchini: 3, girocollo: true, stellina: true };
    expect(salvaLook(u, nuovo).ok).toBe(true);
    expect(admin(`select (look->>'capelli') || (look->>'barba') || (look->>'orecchini') from public.profiles where user_id='${u}'`)).toBe("2563");
    expect(sbloccati(u)).toBe("");
  });
  it("il maglione di Natale (numero 8) resta un dono: senza il dono 'palline' viene rifiutato", () => {
    const g = gruppoConMembri(3);
    const r = salvaLook(g.utenti[1], { maglione: 8 });
    expect(r.ok).toBe(false);
    expect(r.err).toContain("maglione non è ancora sbloccato");
  });
  it("un accessorio non sbloccato viene rifiutato e non si salva nulla", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const prima = admin(`select look::text from public.profiles where user_id='${u}'`);
    for (const acc of ["sciarpa", "occhiali"]) {
      const r = salvaLook(u, { capelli: 1, accessori: [acc] });
      expect(r.ok).toBe(false);
      expect(r.err).toContain("non è ancora sbloccato");
    }
    expect(salvaLook(u, { capelli: 1, accessori: ["inventato"] }).ok).toBe(false);
    expect(admin(`select look::text from public.profiles where user_id='${u}'`)).toBe(prima);
  });
  it("completare il sondaggio non regala più la stellina (tolta con i 25 giochi)", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    expect(sbloccati(u)).toBe("");
    admin(`insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) values ('${g.gruppo}','${u}',3,3,'IMPEGNO_ALTO_ESIGENTE')`);
    expect(sbloccati(u)).toBe("");
    expect(salvaLook(u, { capelli: 1, accessori: ["stellina"] }).ok).toBe(false);
  });
  it("aprire la busta sblocca gli occhiali", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    admin(`update public.group_members set envelope_opened_at = now() where user_id='${u}' and group_id='${g.gruppo}'`);
    expect(sbloccati(u)).toBe("occhiali");
  });
  it("il fiocco non esiste più (tolto con i 25 giochi): 10 cose in bacheca non sbloccano nulla", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "foto", {});
    inBacheca(m, "ricamo", { celle: "1:2:3" });
    inBacheca(m, "toppa", { tipo: "simbolo", toppa: "tazza" });
    inBacheca(m, "toppa", { tipo: "parola", toppa: "comodo" });
    inBacheca(m, "toppa", { tipo: "palette", toppa: "pois" });
    for (const t of ["luna", "stella", "cuore", "regalo"]) inBacheca(m, "toppa", { tipo: "simbolo", toppa: t });
    expect(sbloccati(u)).toBe(""); // 9 cose: non basta
    inBacheca(m, "toppa", { tipo: "simbolo", toppa: "neve" });
    expect(sbloccati(u)).toBe("");
  });
  it("anche con 10 cose e senza una foto non si sblocca nulla", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "ricamo", { celle: "1:2:3" });
    inBacheca(m, "toppa", { tipo: "parola", toppa: "comodo" });
    inBacheca(m, "toppa", { tipo: "palette", toppa: "pois" });
    for (const t of ["luna", "stella", "cuore", "regalo", "neve", "foglia", "fuoco", "gomitolo"]) inBacheca(m, "toppa", { tipo: "simbolo", toppa: t });
    expect(sbloccati(u)).toBe("");
  });
  it("un ricamo vuoto non conta come ricamo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "foto", {});
    inBacheca(m, "ricamo", { celle: "" });
    expect(sbloccati(u)).toBe("");
  });
  it("il premio di un altro non vale per me", () => {
    const g = gruppoConMembri(3);
    admin(`update public.group_members set envelope_opened_at = now() where user_id='${g.utenti[1]}' and group_id='${g.gruppo}'`);
    expect(sbloccati(g.utenti[2])).toBe("");
    expect(salvaLook(g.utenti[2], { capelli: 1, accessori: ["occhiali"] }).ok).toBe(false);
  });
  it("il taglio Super (12) si sblocca solo scrivendo col proprio Babbo Natale (o al proprio Babbo)", () => {
    const g = gruppoConMembri(3);
    come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
    const u = g.utenti[1];
    expect(salvaLook(u, { capelli: "12" }).err).toContain("taglio non è ancora sbloccato");
    const mio = idMembroDi(g.gruppo, u);
    const destinatario = admin(`select receiver_member_id from public.assignments where giver_member_id='${mio}'`);
    // il Babbo (chi regala) scrive alla persona pescata
    admin(`insert into public.santa_messages (group_id, receiver_member_id, dal_babbo, testo) values ('${g.gruppo}', '${destinatario}', true, 'ciao')`);
    expect(sbloccati(u)).toContain("super");
    expect(salvaLook(u, { capelli: "12" }).ok).toBe(true);
  });
  it("i capelli olografici (colore 7) richiedono tutti i regali: da soli restano bloccati", () => {
    const g = gruppoConMembri(3);
    expect(salvaLook(g.utenti[1], { capelli: 1, coloreCapelli: "7" }).err).toContain("colore non è ancora sbloccato");
  });
  it("i personaggi si vedono tra compagni di gruppo, non dagli estranei", () => {
    const g = gruppoConMembri(3);
    salvaLook(g.utenti[1], { capelli: 4 });
    expect(come(g.utenti[2], `select look->>'capelli' from public.profiles where user_id='${g.utenti[1]}'`).out).toBe("4");
    expect(come(nuovoUtente(), `select count(*) from public.profiles where user_id='${g.utenti[1]}'`).out).toBe("0");
  });
  it("nessuno modifica il personaggio di un altro", () => {
    const g = gruppoConMembri(3);
    salvaLook(g.utenti[1], { capelli: 4 });
    come(g.utenti[2], `update public.profiles set look='{"capelli": 9}'::jsonb where user_id='${g.utenti[1]}'`);
    expect(admin(`select look->>'capelli' from public.profiles where user_id='${g.utenti[1]}'`)).toBe("4");
  });
});
