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
    `select group_id || '|' || invite_code from public.create_group('Gruppo prova', 20, null, null, 'Organizzatrice', 'a', array[${nomi.map((x) => `'${x}'`).join(",")}]::text[])`,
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

/** L'organizzatore avvia i mini giochi (public.avvia_giochi): 25 giorni di fila da domani. */
export function avviaGiochi(g: { gruppo: string; organizzatore: string }) {
  const r = come(g.organizzatore, `select public.avvia_giochi('${g.gruppo}')`);
  if (!r.ok) throw new Error(r.err);
}

/** Solo per i test del tempo: riscrive il calendario (25 giorni di fila) perché il gioco 25 cada il giorno `ultimo`. */
export function calendarioFinoAl(gruppo: string, ultimo: string) {
  admin(`delete from public.group_games where group_id='${gruppo}'; insert into public.group_games (group_id, game, day) select '${gruppo}', n, '${ultimo}'::date - (25 - n) from generate_series(1, 25) n`);
}

export const idMembroDi = (gruppo: string, utente: string) =>
  admin(`select id from public.group_members where group_id='${gruppo}' and user_id='${utente}'`);

/** Gruppo con l'estrazione già fatta. `buste`: apre anche tutte le buste (serve alla Santa Chat). Data dello scambio lontana nel futuro, così i test non scadono. */
export function gruppoEstratto(n = 4, { buste = true }: { buste?: boolean } = {}) {
  const g = gruppoConMembri(n);
  admin(`update public.groups set exchange_date = '2099-12-25' where id = '${g.gruppo}'`);
  const r = come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
  if (!r.ok) throw new Error(r.err);
  if (buste) apriTutteLeBuste(g.gruppo);
  return g;
}

export const apriTutteLeBuste = (gruppo: string) =>
  admin(`update public.group_members set envelope_opened_at = now() where group_id='${gruppo}'`);

/** A chi regala `utente` in questo gruppo (id del membro destinatario) e chi gli regala (id del membro che regala). */
export const destinatarioDi = (gruppo: string, utente: string) =>
  admin(`select receiver_member_id from public.assignments a join public.group_members gm on gm.id=a.giver_member_id where a.group_id='${gruppo}' and gm.user_id='${utente}'`);
export const utenteDelMembro = (membro: string) => admin(`select user_id from public.group_members where id='${membro}'`);

/** Cambia per un momento un valore di private.impostazioni (es. i tetti) e lo rimette com'era, anche se il test fallisce. */
export function conImpostazione<T>(chiave: string, valore: string | number, prova: () => T): T {
  const prima = admin(`select valore from private.impostazioni where chiave='${chiave}'`);
  admin(`update private.impostazioni set valore = ${valore} where chiave='${chiave}'`);
  try {
    return prova();
  } finally {
    admin(`update private.impostazioni set valore = ${prima} where chiave='${chiave}'`);
  }
}

/** Oggi (ora di Roma) più N giorni, come testo 'AAAA-MM-GG', calcolato dal database. */
export const giorno = (n: number) => admin(`select ((now() at time zone 'Europe/Rome')::date + ${n})::text`);

/** Come il servizio del sito (ruolo `service_role`, la chiave segreta che sta solo su Vercel): serve per il lavoro notturno. */
export const comeServizio = (sql: string) => psql(`set role service_role; ${sql}`);

/** Come `come`, ma con l'orologio dei giochi spostato a `ora` (funziona solo per il ruolo di test, come previsto dal sito: private.adesso()). */
export const comeAlle = (ora: string, utente: string | null, sql: string) => come(utente, `set giochi.ora_finta = '${ora}'; ${sql}`);

/** Orario di Roma (default mezzogiorno) di un giorno, come testo con fuso: calcolato dal database, quindi giusto anche col cambio d'ora. */
export const orario = (data: string, ora = "12:00:00") => admin(`select ((date '${data}' + time '${ora}') at time zone 'Europe/Rome')::text`);
export const piuSecondi = (istante: string, secondi: number) => admin(`select ('${istante}'::timestamptz + interval '${secondi} seconds')::text`);
