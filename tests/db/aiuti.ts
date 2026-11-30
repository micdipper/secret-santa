import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

// cartella dei programmi di Postgres (su Mac con Homebrew non è nel PATH)
const BIN = execFileSync("bash", ["tests/db/avvia-db.sh", "--bin"], { encoding: "utf8" }).trim();
const ENV = { ...process.env, PATH: `${BIN}:${process.env.PATH}` };

const PSQL = ["-h", "/tmp", "-p", "54329", "-U", "postgres", "-d", "prova", "-At", "-v", "ON_ERROR_STOP=1", "-q"];

function psql(sql: string): { ok: boolean; out: string; err: string } {
  try {
    const out = execFileSync("psql", [...PSQL, "-c", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: ENV });
    return { ok: true, out: out.trim(), err: "" };
  } catch (e) {
    const x = e as { stderr?: string };
    return { ok: false, out: "", err: (x.stderr ?? String(e)).trim() };
  }
}

/** Come amministratore (service role): salta le regole RLS. Serve per preparare e controllare i dati. */
export const admin = (sql: string) => {
  const r = psql(sql);
  if (!r.ok) throw new Error(r.err);
  return r.out;
};

/** Come un utente del sito (ruolo `authenticated`, con le regole RLS). utente=null → visitatore senza accesso (`anon`). */
export function come(utente: string | null, sql: string) {
  const prefisso = utente
    ? `set role authenticated; set request.jwt.claim.sub = '${utente}'; `
    : `set role anon; `;
  return psql(`${prefisso}${sql}`);
}

export function nuovoUtente() {
  const id = randomUUID();
  admin(`insert into auth.users (id, email) values ('${id}', '${id}@users.secretsanta.local')`);
  return id;
}

/** Crea un gruppo vero tramite create_group; tutti i nomi vengono presi tramite claim_member. */
export function gruppoConMembri(n: number, { tutti = true }: { tutti?: boolean } = {}) {
  const organizzatore = nuovoUtente();
  const nomi = Array.from({ length: n - 1 }, (_, i) => `Amico ${i + 1}`);
  const r = come(
    organizzatore,
    `select group_id || '|' || invite_code from public.create_group('Gruppo prova', 20, '2026-12-25', null, 'Organizzatrice', 'a', array[${nomi.map((x) => `'${x}'`).join(",")}]::text[])`,
  );
  if (!r.ok) throw new Error(r.err);
  const [gruppo, invito] = r.out.split("|");
  const membri = admin(`select id from public.group_members where group_id='${gruppo}' and user_id is null order by display_name`).split("\n").filter(Boolean);
  const utenti = [organizzatore];
  if (tutti) {
    for (const m of membri) {
      const u = nuovoUtente();
      const c = come(u, `select public.claim_member('${invito}', '${m}', 'a')`);
      if (!c.ok) throw new Error(c.err);
      utenti.push(u);
    }
  }
  return { gruppo, invito, organizzatore, membri, utenti };
}

export const idMembroDi = (gruppo: string, utente: string) =>
  admin(`select id from public.group_members where group_id='${gruppo}' and user_id='${utente}'`);
