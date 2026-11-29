import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, nuovoUtente } from "./aiuti";

const crea = (utente: string | null, membro: string) => come(utente, `select public.create_password_reset('${membro}')`);
const usa = (token: string, password: string) =>
  come(null, `select login_email || '|' || group_id from public.use_password_reset('${token}', '${password}')`);
const hash = (utente: string) => admin(`select encrypted_password from auth.users where id='${utente}'`);

describe("create_password_reset (l'organizzatore crea il link)", () => {
  it("crea un token e salva solo il suo hash, valido 24 ore", () => {
    const g = gruppoConMembri(3);
    const r = crea(g.organizzatore, g.membri[0]);
    expect(r.ok).toBe(true);
    expect(r.out).toMatch(/^[0-9a-f]{48}$/);
    expect(admin(`select count(*) from private.password_resets where token_hash = '${r.out}'`)).toBe("0");
    expect(admin(`select count(*) from private.password_resets where member_id='${g.membri[0]}'`)).toBe("1");
    expect(admin(`select expires_at > now() + interval '23 hours 59 minutes' and expires_at <= now() + interval '24 hours' from private.password_resets where member_id='${g.membri[0]}'`)).toBe("t");
  });
  it("un solo link valido per volta: il nuovo annulla il vecchio", () => {
    const g = gruppoConMembri(3);
    const vecchio = crea(g.organizzatore, g.membri[0]).out;
    const nuovo = crea(g.organizzatore, g.membri[0]).out;
    expect(nuovo).not.toBe(vecchio);
    expect(usa(vecchio, "password-nuova-1").ok).toBe(false);
    expect(usa(nuovo, "password-nuova-1").ok).toBe(true);
  });
  it("solo l'organizzatore può crearlo: un altro membro, un estraneo e un visitatore no", () => {
    const g = gruppoConMembri(3);
    expect(crea(g.utenti[1], g.membri[1]).err).toContain("Solo l'organizzatore");
    expect(crea(nuovoUtente(), g.membri[0]).ok).toBe(false);
    expect(crea(null, g.membri[0]).ok).toBe(false);
    expect(admin(`select count(*) from private.password_resets where member_id in (select id from public.group_members where group_id='${g.gruppo}')`)).toBe("0");
  });
  it("l'organizzatore di un altro gruppo non può reimpostare i membri di questo", () => {
    const g = gruppoConMembri(3);
    const altro = gruppoConMembri(3);
    expect(crea(altro.organizzatore, g.membri[0]).ok).toBe(false);
  });
  it("non si può per chi non è ancora entrato", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(crea(g.organizzatore, g.membri[0]).err).toContain("non è ancora entrata");
  });
  it("l'organizzatore non può reimpostare la propria password", () => {
    const g = gruppoConMembri(3);
    const mio = admin(`select id from public.group_members where group_id='${g.gruppo}' and user_id='${g.organizzatore}'`);
    expect(crea(g.organizzatore, mio).err).toContain("tua password");
  });
  it("l'organizzatore non conosce né cambia la password: crea solo il link", () => {
    const g = gruppoConMembri(3);
    const prima = hash(g.utenti[1]);
    crea(g.organizzatore, g.membri[0]);
    expect(hash(g.utenti[1])).toBe(prima);
  });
  it("il browser non può leggere la tabella dei link (schema privato)", () => {
    const g = gruppoConMembri(3);
    crea(g.organizzatore, g.membri[0]);
    expect(come(g.organizzatore, `select * from private.password_resets`).ok).toBe(false);
  });
});

describe("use_password_reset (l'amico sceglie la nuova password)", () => {
  const preparaAmico = () => {
    const g = gruppoConMembri(3);
    const membro = admin(`select id from public.group_members where group_id='${g.gruppo}' and user_id='${g.utenti[1]}'`);
    const token = crea(g.organizzatore, membro).out;
    return { g, token, amico: g.utenti[1] };
  };
  it("cambia la password, scollega le vecchie sessioni e restituisce email finta e gruppo", () => {
    const { g, token, amico } = preparaAmico();
    admin(`insert into auth.sessions (user_id) values ('${amico}')`);
    const prima = hash(amico);
    const r = usa(token, "nuovissima-password");
    expect(r.ok).toBe(true);
    expect(r.out).toBe(`${amico}@users.secretsanta.local|${g.gruppo}`);
    expect(hash(amico)).not.toBe(prima);
    expect(admin(`select (encrypted_password = extensions.crypt('nuovissima-password', encrypted_password)) from auth.users where id='${amico}'`)).toBe("t");
    expect(admin(`select count(*) from auth.sessions where user_id='${amico}'`)).toBe("0");
  });
  it("il link è usa-e-getta", () => {
    const { token, amico } = preparaAmico();
    expect(usa(token, "prima-password-1").ok).toBe(true);
    const dopo = hash(amico);
    const r = usa(token, "seconda-password-2");
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non è più valido");
    expect(hash(amico)).toBe(dopo);
  });
  it("un link scaduto (oltre 24 ore) non funziona", () => {
    const { token, amico } = preparaAmico();
    admin(`update private.password_resets set expires_at = now() - interval '1 minute'`);
    const prima = hash(amico);
    expect(usa(token, "password-lunga-ok").err).toContain("non è più valido");
    expect(hash(amico)).toBe(prima);
  });
  it("un link inventato o vuoto non funziona", () => {
    preparaAmico();
    expect(usa("0".repeat(48), "password-lunga-ok").ok).toBe(false);
    expect(usa("", "password-lunga-ok").ok).toBe(false);
  });
  it("password di 7 caratteri o vuota rifiutata, e il link resta valido", () => {
    const { token, amico } = preparaAmico();
    const prima = hash(amico);
    expect(usa(token, "1234567").err).toContain("almeno 8");
    expect(usa(token, "").ok).toBe(false);
    expect(hash(amico)).toBe(prima);
    expect(usa(token, "12345678").ok).toBe(true);
  });
  it("non cambia la password di nessun altro", () => {
    const { g, token } = preparaAmico();
    const altri = [g.organizzatore, g.utenti[2]].map(hash);
    usa(token, "password-lunga-ok");
    expect([g.organizzatore, g.utenti[2]].map(hash)).toEqual(altri);
  });
  it("funziona anche senza accesso (l'amico ha perso la password, quindi non è loggato)", () => {
    const { token } = preparaAmico();
    expect(usa(token, "password-lunga-ok").ok).toBe(true);
  });
});
