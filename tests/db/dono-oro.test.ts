import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

describe("dono per chi ha donato (group_members.dono_oro)", () => {
  const g = gruppoConMembri(3);
  const [org, amico, altro] = g.utenti;
  const mAmico = idMembroDi(g.gruppo, amico);
  const mOrg = idMembroDi(g.gruppo, org);
  const dono = (m: string) => admin(`select dono_oro from public.group_members where id='${m}'`);

  it("di base nessuno ce l'ha", () => {
    expect(dono(mAmico)).toBe("f");
    expect(dono(mOrg)).toBe("f");
  });

  it("lo assegna solo chi gestisce il database, e tutto il gruppo lo vede", () => {
    admin(`update public.group_members set dono_oro = true where id='${mAmico}'`);
    expect(come(altro, `select dono_oro from public.group_members where id='${mAmico}'`).out).toBe("t");
    expect(come(org, `select dono_oro from public.group_members where id='${mOrg}'`).out).toBe("f");
  });

  it("nessuno se lo dà da solo, neanche l'organizzatore, né lo toglie a chi ce l'ha", () => {
    expect(come(altro, `update public.group_members set dono_oro = true where user_id='${altro}'`).ok).toBe(false);
    expect(come(org, `update public.group_members set dono_oro = true where id='${mOrg}'`).ok).toBe(false);
    expect(come(amico, `update public.group_members set dono_oro = false where id='${mAmico}'`).ok).toBe(false);
    expect(come(null, `update public.group_members set dono_oro = true`).ok).toBe(false);
    expect(dono(mOrg)).toBe("f");
    expect(dono(mAmico)).toBe("t");
  });

  it("un estraneo non vede niente del gruppo", () => {
    expect(come(nuovoUtente(), `select count(*) from public.group_members where id='${mAmico}'`).out).toBe("0");
  });

  it("chi crea un posto nuovo non può nascere con il dono", () => {
    const r = come(org, `insert into public.group_members (group_id, display_name, dono_oro) values ('${g.gruppo}', 'Furbo', true)`);
    expect(r.ok).toBe(false);
  });

  describe("sfondo oro nel guardaroba", () => {
    const g2 = gruppoConMembri(3);
    const [a, b] = g2.utenti;
    const mA = idMembroDi(g2.gruppo, a);
    const salva = (u: string, look: object) => come(u, `select public.save_avatar('${JSON.stringify(look)}'::jsonb)`);
    const accessori = (u: string) => admin(`select coalesce(look->'accessori', '[]'::jsonb)::text from public.profiles where user_id='${u}'`);
    const doni = (u: string) => come(u, `select array_to_string(public.my_unlocked_accessories(), ',')`).out.split(",");
    const base = { pelle: 1, capelli: 0, coloreCapelli: 1, barba: 0, occhiali: 0, maglione: 0 };

    it("senza il dono non si può mettere", () => {
      expect(doni(a)).not.toContain("sfondo_oro");
      const r = salva(a, { ...base, accessori: ["sfondo_oro"] });
      expect(r.ok).toBe(false);
      expect(r.err).toContain("non è ancora sbloccato");
    });

    it("assegnando il dono lo sfondo è già acceso nel personaggio e compare tra i doni", () => {
      admin(`insert into public.profiles (user_id, look) values ('${a}', '{"pelle":1,"accessori":["occhiali"]}') on conflict (user_id) do update set look = excluded.look`);
      admin(`update public.group_members set dono_oro = true where id='${mA}'`);
      expect(accessori(a)).toContain("sfondo_oro");
      expect(accessori(a)).toContain("occhiali"); // gli altri accessori restano
      expect(doni(a)).toContain("sfondo_oro");
    });

    it("si può togliere e rimettere dal guardaroba", () => {
      expect(salva(a, { ...base, accessori: [] }).ok).toBe(true);
      expect(accessori(a)).not.toContain("sfondo_oro");
      expect(doni(a)).toContain("sfondo_oro"); // il dono resta suo
      expect(salva(a, { ...base, accessori: ["sfondo_oro"] }).ok).toBe(true);
      expect(accessori(a)).toContain("sfondo_oro");
    });

    it("assegnarlo di nuovo non rimette lo sfondo a chi l'ha tolto", () => {
      salva(a, { ...base, accessori: [] });
      admin(`update public.group_members set dono_oro = true where id='${mA}'`);
      expect(accessori(a)).not.toContain("sfondo_oro");
    });

    it("gli altri del gruppo non lo hanno e non possono metterselo", () => {
      expect(doni(b)).not.toContain("sfondo_oro");
      expect(salva(b, { ...base, accessori: ["sfondo_oro"] }).ok).toBe(false);
    });

    it("tutto il gruppo vede lo sfondo nel personaggio di chi lo porta", () => {
      salva(a, { ...base, accessori: ["sfondo_oro"] });
      expect(come(b, `select look->'accessori' from public.profiles where user_id='${a}'`).out).toContain("sfondo_oro");
    });
  });
});
