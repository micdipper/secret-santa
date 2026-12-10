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
});
