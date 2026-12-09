import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi } from "./aiuti";

// Tinsel: solo 4 colori (rosso, verde, argento, oro); blu e viola sono spariti (8/12).
describe("tinsel: quattro colori", () => {
  it("nel catalogo ci sono solo rosso, verde, argento e oro", () => {
    expect(admin(`select string_agg(colore, ',' order by colore) from public.albero_catalogo where tipo = 'tinsel'`)).toBe("argento,oro,rosso,verde");
    expect(admin(`select count(*) from public.albero_catalogo where chiave in ('t|blu','t|viola')`)).toBe("0");
  });
  it("i premi non danno mai tinsel blu o viola, in nessun posto della classifica", () => {
    for (const pos of [1, 2, 3, 4]) {
      expect(admin(`select count(*) from (select unnest(private.estrai_premio(${pos})) c from generate_series(1, 1000)) x where c in ('t|blu','t|viola')`), `posto ${pos}`).toBe("0");
    }
  });
  it("il gruppo «raro» dei tinsel vale come il medio (oro o argento), mai blu o viola", () => {
    expect(admin(`select count(*) from (select private.filo_a_caso('t', 'raro') c from generate_series(1, 300)) x where c not in ('t|oro','t|argento')`)).toBe("0");
    expect(admin(`select count(*) from (select private.filo_a_caso('t', 'comune') c from generate_series(1, 300)) x where c not in ('t|verde','t|rosso')`)).toBe("0");
  });
});

describe("tinsel: quattro posti sull'albero", () => {
  const albero = () => {
    const g = gruppoConMembri(1);
    admin(`insert into public.albero (group_id, sbloccato_il, crescita) values ('${g.gruppo}', now(), 1) on conflict (group_id) do update set sbloccato_il = now(), crescita = 1`);
    const m = idMembroDi(g.gruppo, g.utenti[0]);
    const dai = (chiave: string) => admin(`insert into public.albero_oggetti (group_id, member_id, chiave, origine) values ('${g.gruppo}', '${m}', '${chiave}', 'iniziale') returning id`);
    return { ...g, dai };
  };
  const appendi = (g: { gruppo: string; utenti: string[] }, oggetto: string, posto: number) => come(g.utenti[0], `select public.appendi_oggetto('${g.gruppo}', '${oggetto}', ${posto})`);
  it("i tinsel si appendono nei posti 0-3 e non nel 4 o nel 5", () => {
    const g = albero();
    const t = g.dai("t|rosso");
    expect(appendi(g, t, 4).err).toContain("Posto non valido");
    expect(appendi(g, t, 5).err).toContain("Posto non valido");
    expect(appendi(g, t, 3).ok).toBe(true);
  });
  it("le luci hanno ancora sei posti (0-5)", () => {
    const g = albero();
    const l = g.dai("l|verde");
    expect(appendi(g, l, 5).ok).toBe(true);
    expect(appendi(g, g.dai("l|rosso"), 6).err).toContain("Posto non valido");
  });
  it("anche la tabella rifiuta un tinsel oltre il posto 3", () => {
    const g = albero();
    const m = idMembroDi(g.gruppo, g.utenti[0]);
    expect(() => admin(`insert into public.albero_oggetti (group_id, member_id, chiave, origine, posto) values ('${g.gruppo}', '${m}', 't|oro', 'iniziale', 4)`)).toThrow();
  });
  it("quote: 1 persona 4 tinsel, 2 o fino a 5 persone 2 a testa, oltre 1", () => {
    expect(admin(`select string_agg(private.quota_tinsel(v)::text, ',' order by v) from unnest(array[1, 2, 3, 5, 6, 50]) as t(v)`)).toBe("4,2,2,2,1,1");
  });
});
