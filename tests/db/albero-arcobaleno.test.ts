import { describe, expect, it } from "vitest";
import { admin, avviaGiochi, come, gruppoConMembri, idMembroDi } from "./aiuti";

// Gruppo di 2 con tutti i giochi nel passato; Uno vince (1°) i giochi 1..`vittorie`, Due gli altri.
function gruppo(vittorie: number) {
  const g = gruppoConMembri(2);
  avviaGiochi(g);
  admin(`delete from public.group_games where group_id='${g.gruppo}'; insert into public.group_games (group_id, game, day) select '${g.gruppo}', n, current_date - 40 + n from generate_series(1, 25) n`);
  const [uno, due] = g.utenti.map((u) => idMembroDi(g.gruppo, u));
  for (let k = 1; k <= 25; k++) {
    const [a, b] = k <= vittorie ? [300, 100] : [100, 300];
    for (const [m, s] of [[uno, a], [due, b]] as const) {
      admin(`insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score)
             values ('${g.gruppo}', '${m}', ${k}, 1, 1, now() - interval '30 days', now() - interval '30 days' + interval '1 minute', ${s})`);
    }
  }
  return { ...g, uno, due };
}
const riscuoti = (u: string, gr: string, gioco: number) => {
  const r = come(u, `select public.riscuoti_doni('${gr}', ${gioco})`);
  if (!r.ok) throw new Error(r.err);
  return JSON.parse(r.out) as { posizione: number; oggetti: string[] };
};
const arcobaleni = (g: { gruppo: string; uno: string }) => admin(`select count(*) from public.albero_oggetti where member_id='${g.uno}' and chiave='l|arcobaleno'`);

describe("luci arcobaleno: dono speciale della settima vittoria", () => {
  it("le luci blu e viola non esistono più e l'arcobaleno sì", () => {
    expect(admin(`select count(*) from public.albero_catalogo where chiave in ('l|blu','l|viola')`)).toBe("0");
    expect(admin(`select count(*) from public.albero_catalogo where chiave = 'l|arcobaleno'`)).toBe("1");
  });
  it("arriva alla 7ª vittoria e solo lì, mai alle precedenti né alle successive", () => {
    const g = gruppo(12);
    const per = (k: number) => riscuoti(g.utenti[0], g.gruppo, k).oggetti.includes("l|arcobaleno");
    for (let k = 1; k <= 6; k++) expect(per(k), `vittoria ${k}`).toBe(false);
    expect(per(7)).toBe(true);
    for (let k = 8; k <= 12; k++) expect(per(k), `vittoria ${k}`).toBe(false);
    expect(arcobaleni(g)).toBe("1");
  });
  it("con 6 vittorie non arriva, anche giocando tutto", () => {
    const g = gruppo(6);
    for (let k = 1; k <= 25; k++) riscuoti(g.utenti[0], g.gruppo, k);
    expect(arcobaleni(g)).toBe("0");
  });
  it("i secondi posti non contano come vittorie", () => {
    const g = gruppo(0);
    for (let k = 1; k <= 25; k++) riscuoti(g.utenti[0], g.gruppo, k);
    expect(arcobaleni(g)).toBe("0");
  });
  it("riscuotere due volte lo stesso gioco non la raddoppia", () => {
    const g = gruppo(7);
    for (let k = 1; k <= 7; k++) riscuoti(g.utenti[0], g.gruppo, k);
    riscuoti(g.utenti[0], g.gruppo, 7);
    expect(arcobaleni(g)).toBe("1");
  });
  it("chi aveva già 8 vittorie con la vecchia regola (10) le riceve alla prossima, una volta sola", () => {
    const g = gruppo(9);
    // le prime 8 vittorie già riscosse senza arcobaleno (come con la vecchia regola)
    for (let k = 1; k <= 8; k++) admin(`insert into public.albero_doni (member_id, gioco, group_id, posizione, chiavi, bonus) values ('${g.uno}', ${k}, '${g.gruppo}', 1, array['p|tonda|vermiglio|tinta'], 0)`);
    expect(riscuoti(g.utenti[0], g.gruppo, 9).oggetti).toContain("l|arcobaleno");
    for (let k = 10; k <= 25; k++) riscuoti(g.utenti[0], g.gruppo, k);
    expect(arcobaleni(g)).toBe("1");
  });
  it("le luci estratte dai premi normali non sono mai blu, viola né arcobaleno", () => {
    expect(admin(`select count(*) from (select unnest(private.estrai_premio(1)) c from generate_series(1, 1500)) x where c in ('l|blu','l|viola','l|arcobaleno')`)).toBe("0");
  });
});

describe("luci arcobaleno con gli ex aequo", () => {
  it("un 1° posto condiviso conta come vittoria: la settima, anche pari merito, dà l'arcobaleno a tutti e due", () => {
    const g = gruppo(0);
    admin(`update public.game_runs set score = 300 where group_id='${g.gruppo}'`); // tutti i giochi pari: 300 a 300
    const per = (u: string, k: number) => riscuoti(u, g.gruppo, k);
    for (let k = 1; k <= 6; k++) {
      expect(per(g.utenti[0], k).posizione).toBe(1);
      expect(per(g.utenti[1], k).posizione).toBe(1);
    }
    expect(per(g.utenti[0], 7).oggetti).toContain("l|arcobaleno");
    expect(per(g.utenti[1], 7).oggetti).toContain("l|arcobaleno");
  });
});


// La pagina «Come ottenere i doni» (lib/giochi/probabilita.ts) dice queste percentuali: qui si controllano su migliaia di estrazioni vere.
describe("le probabilità scritte nel sito sono quelle del database", () => {
  const quota = (pos: number, condizione: string) =>
    Number(admin(`select round(100.0 * count(*) filter (where ${condizione}) / count(*), 1) from (select private.estrai_premio(${pos}) p from generate_series(1, 4000)) x`));
  const vicino = (v: number, atteso: number) => expect(Math.abs(v - atteso), `${v} vs ${atteso}`).toBeLessThan(4);
  it("1° posto: 40% palline, 30% luce, 30% tinsel", () => {
    vicino(quota(1, `cardinality(p) = 2`), 40);
    vicino(quota(1, `p[1] like 'l|%'`), 30);
    vicino(quota(1, `p[1] like 't|%'`), 30);
  });
  it("2° posto: 65% palline, 35% luce o tinsel", () => {
    vicino(quota(2, `cardinality(p) = 2`), 65);
    vicino(quota(2, `cardinality(p) = 1`), 35);
  });
  it("3° posto: 80% palline, 20% luce o tinsel", () => {
    vicino(quota(3, `cardinality(p) = 2`), 80);
    vicino(quota(3, `cardinality(p) = 1`), 20);
  });
  it("dal 4° posto in poi: sempre una pallina", () => {
    vicino(quota(4, `cardinality(p) = 1 and p[1] like 'p|%'`), 100);
    vicino(quota(30, `cardinality(p) = 1 and p[1] like 'p|%'`), 100);
  });
});
