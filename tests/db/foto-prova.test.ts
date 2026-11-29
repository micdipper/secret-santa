import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

const carica = (utente: string | null, percorso: string) =>
  come(utente, `insert into storage.objects (bucket_id, name) values ('moodboard', '${percorso}')`);

describe("archivio foto della bacheca (storage)", () => {
  const g = gruppoConMembri(3);
  const [org, amico] = g.utenti;
  const mOrg = idMembroDi(g.gruppo, org);
  const mAmico = idMembroDi(g.gruppo, amico);

  it("l'archivio è privato e accetta solo immagini fino a 5 MB", () => {
    expect(admin(`select public::text || '|' || file_size_limit || '|' || array_to_string(allowed_mime_types, ',') from storage.buckets where id='moodboard'`))
      .toBe("false|5242880|image/jpeg,image/png,image/webp,image/gif,image/heic");
  });
  it("ognuno carica nella propria cartella <gruppo>/<membro>/", () => {
    expect(carica(org, `${g.gruppo}/${mOrg}/foto1.jpg`).ok).toBe(true);
  });
  it("nessuno carica nella cartella di un altro, né in un gruppo sbagliato, né senza accesso", () => {
    expect(carica(org, `${g.gruppo}/${mAmico}/foto2.jpg`).ok).toBe(false);
    expect(carica(org, `${gruppoConMembri(3).gruppo}/${mOrg}/foto3.jpg`).ok).toBe(false);
    expect(carica(nuovoUtente(), `${g.gruppo}/${mOrg}/foto4.jpg`).ok).toBe(false);
    expect(carica(null, `${g.gruppo}/${mOrg}/foto5.jpg`).ok).toBe(false);
  });
  it("un percorso che non è fatto di id viene rifiutato senza far rompere il sito", () => {
    expect(carica(org, `cartella-a-caso/file.jpg`).ok).toBe(false);
  });
  it("il gruppo vede le foto, un estraneo no", () => {
    expect(come(amico, `select count(*) from storage.objects where name like '%foto1.jpg'`).out).toBe("1");
    expect(come(nuovoUtente(), `select count(*) from storage.objects`).out).toBe("0");
  });
  it("solo il proprietario cancella la propria foto", () => {
    come(amico, `delete from storage.objects where name like '%foto1.jpg'`);
    expect(admin(`select count(*) from storage.objects where name like '%foto1.jpg'`)).toBe("1");
    come(org, `delete from storage.objects where name like '%foto1.jpg'`);
    expect(admin(`select count(*) from storage.objects where name like '%foto1.jpg'`)).toBe("0");
  });
});

describe("prova_estrazione (sala prove, nessun dato salvato)", () => {
  const prova = (n: number, coppie = "{}", anno = "{}", utente: string | null = null) =>
    come(utente, `select public.prova_estrazione(${n}, '${coppie}', '${anno}')`);

  it("è usabile anche senza accesso e restituisce un cerchio con tutte le persone una volta sola", () => {
    const r = prova(6);
    expect(r.ok).toBe(true);
    const cerchio = r.out.replace(/[{}]/g, "").split(",").map(Number);
    expect(cerchio.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("rispetta le coppie e 'anno scorso' (ripetuto: è casuale)", () => {
    for (let k = 0; k < 10; k++) {
      const cerchio = prova(4, "{1,2}", "{3,4}").out.replace(/[{}]/g, "").split(",").map(Number);
      const prossimo = (x: number) => cerchio[(cerchio.indexOf(x) + 1) % 4];
      expect(prossimo(1)).not.toBe(2);
      expect(prossimo(2)).not.toBe(1);
      expect(prossimo(3)).not.toBe(4);
    }
  });
  it("con esclusioni impossibili restituisce vuoto (nessun errore)", () => {
    const r = prova(3, "{}", "{1,2,1,3}");
    expect(r.ok).toBe(true);
    expect(r.out).toBe("");
  });
  it("rifiuta meno di 3 o più di 60 persone", () => {
    expect(prova(2).ok).toBe(false);
    expect(prova(61).ok).toBe(false);
    expect(prova(3).ok).toBe(true);
    expect(prova(60).ok).toBe(true);
  });
  it("non scrive niente nel database", () => {
    const prima = admin(`select count(*) from public.assignments`);
    prova(5);
    expect(admin(`select count(*) from public.assignments`)).toBe(prima);
  });
});
