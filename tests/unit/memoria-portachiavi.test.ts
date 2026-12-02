import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { leggi, scrivi } from "@/lib/memoria";
import { leggiPortachiavi, passaAlGruppo, salvaAccessoCorrente } from "@/lib/portachiavi";

// Una "memoria del telefono" finta (localStorage), che si può anche rompere come in navigazione privata.
let memoria: Map<string, string>;
let rotta = false;
beforeEach(() => {
  memoria = new Map();
  rotta = false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => {
      if (rotta) throw new Error("memoria bloccata");
      return memoria.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (rotta) throw new Error("memoria piena");
      memoria.set(k, v);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("memoria del telefono (leggi/scrivi)", () => {
  it("scrive e rilegge qualsiasi valore", () => {
    scrivi("a", { x: [1, 2, 3], ok: true });
    expect(leggi("a", null)).toEqual({ x: [1, 2, 3], ok: true });
  });
  it("se non c'è niente dà il valore 'vuoto' scelto da chi chiama", () => {
    expect(leggi("manca", 42)).toBe(42);
    expect(leggi<string[]>("manca", [])).toEqual([]);
  });
  it("se il contenuto è rovinato (JSON non valido) dà il vuoto, senza errori", () => {
    memoria.set("a", "{non valido");
    expect(leggi("a", "vuoto")).toBe("vuoto");
  });
  it("con la memoria bloccata leggere dà il vuoto e scrivere non rompe niente", () => {
    rotta = true;
    expect(leggi("a", "vuoto")).toBe("vuoto");
    expect(() => scrivi("a", 1)).not.toThrow();
  });
  it("i valori 0 e false si rileggono com'erano (non si confondono con 'manca')", () => {
    scrivi("zero", 0);
    scrivi("falso", false);
    expect(leggi("zero", 99)).toBe(0);
    expect(leggi("falso", true)).toBe(false);
  });
});

describe("portachiavi: leggiPortachiavi", () => {
  it("vuoto se non c'è niente", () => expect(leggiPortachiavi()).toEqual([]));
  it("rilegge gli accessi salvati", () => {
    const chiavi = [{ groupId: "g1", nome: "Famiglia", userId: "u1", gettone: "t1", invito: "abc" }];
    memoria.set("portachiavi", JSON.stringify(chiavi));
    expect(leggiPortachiavi()).toEqual(chiavi);
  });
  it("contenuto rovinato o che non è un elenco → vuoto", () => {
    memoria.set("portachiavi", "{rotto");
    expect(leggiPortachiavi()).toEqual([]);
    memoria.set("portachiavi", JSON.stringify({ non: "un elenco" }));
    expect(leggiPortachiavi()).toEqual([]);
  });
  it("memoria bloccata → vuoto", () => {
    rotta = true;
    expect(leggiPortachiavi()).toEqual([]);
  });
});

// Un finto client di Supabase con solo quello che serve al portachiavi
function finto(opzioni: { sessione?: { user: { id: string }; refresh_token: string } | null; refresh?: () => Promise<{ data: { session: unknown }; error: unknown }> }) {
  return {
    auth: {
      getSession: async () => ({ data: { session: opzioni.sessione ?? null } }),
      refreshSession: opzioni.refresh ?? (async () => ({ data: { session: null }, error: { message: "no" } })),
    },
  } as unknown as SupabaseClient;
}
const sessione = (id: string, gettone: string) => ({ user: { id }, refresh_token: gettone });

describe("portachiavi: salvaAccessoCorrente", () => {
  it("senza sessione non fa niente", async () => {
    await salvaAccessoCorrente(finto({ sessione: null }), { groupId: "g1", nome: "A" });
    expect(leggiPortachiavi()).toEqual([]);
  });
  it("registra il gruppo con l'accesso in uso", async () => {
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "tok1") }), { groupId: "g1", nome: "Famiglia", invito: "inv" });
    expect(leggiPortachiavi()).toEqual([{ groupId: "g1", nome: "Famiglia", invito: "inv", userId: "u1", gettone: "tok1" }]);
  });
  it("un gruppo nuovo va in cima; lo stesso gruppo non si duplica e tiene l'invito di prima", async () => {
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "t1") }), { groupId: "g1", nome: "A", invito: "inv1" });
    await salvaAccessoCorrente(finto({ sessione: sessione("u2", "t2") }), { groupId: "g2", nome: "B" });
    expect(leggiPortachiavi().map((c) => c.groupId)).toEqual(["g2", "g1"]);
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "t1bis") }), { groupId: "g1", nome: "A nuovo" });
    const elenco = leggiPortachiavi();
    expect(elenco.map((c) => c.groupId)).toEqual(["g1", "g2"]);
    expect(elenco[0]).toMatchObject({ nome: "A nuovo", invito: "inv1", gettone: "t1bis" });
    expect(elenco).toHaveLength(2);
  });
  it("senza indicare un gruppo aggiorna solo il gettone dell'accesso in uso, non degli altri", async () => {
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "t1") }), { groupId: "g1", nome: "A" });
    await salvaAccessoCorrente(finto({ sessione: sessione("u2", "t2") }), { groupId: "g2", nome: "B" });
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "t1-nuovo") }));
    const per = Object.fromEntries(leggiPortachiavi().map((c) => [c.groupId, c.gettone]));
    expect(per).toEqual({ g1: "t1-nuovo", g2: "t2" });
  });
});

describe("portachiavi: passaAlGruppo", () => {
  it("un gruppo che non è nel portachiavi → false, senza chiamare il sistema di accesso", async () => {
    const refresh = vi.fn();
    expect(await passaAlGruppo(finto({ sessione: sessione("u1", "t1"), refresh }), "sconosciuto")).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });
  it("riapre la sessione col gettone del gruppo e lo aggiorna", async () => {
    await salvaAccessoCorrente(finto({ sessione: sessione("u2", "t2") }), { groupId: "g2", nome: "B" });
    const refresh = vi.fn(async ({ refresh_token }: { refresh_token: string }) => ({ data: { session: { refresh_token } }, error: null }));
    const client = {
      auth: { getSession: async () => ({ data: { session: sessione("u2", "t2-rinnovato") } }), refreshSession: refresh },
    } as unknown as SupabaseClient;
    expect(await passaAlGruppo(client, "g2")).toBe(true);
    expect(refresh).toHaveBeenCalledWith({ refresh_token: "t2" });
    expect(leggiPortachiavi().find((c) => c.groupId === "g2")?.gettone).toBe("t2-rinnovato");
  });
  it("se il gettone non vale più toglie quel gruppo dal portachiavi e dà false (gli altri restano)", async () => {
    await salvaAccessoCorrente(finto({ sessione: sessione("u1", "t1") }), { groupId: "g1", nome: "A" });
    await salvaAccessoCorrente(finto({ sessione: sessione("u2", "t2") }), { groupId: "g2", nome: "B" });
    const client = finto({ sessione: sessione("u1", "t1"), refresh: async () => ({ data: { session: null }, error: { message: "scaduto" } }) });
    expect(await passaAlGruppo(client, "g2")).toBe(false);
    expect(leggiPortachiavi().map((c) => c.groupId)).toEqual(["g1"]);
  });
});
