import { describe, expect, it } from "vitest";
import { admin } from "./aiuti";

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
