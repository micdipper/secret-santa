// Lettura dei dati dei giochi dal database (pagine vere).
import type { SupabaseClient } from "@supabase/supabase-js";
import { lookDi } from "@/components/avatar";
import type { Persona } from "@/components/giochi/classifica";
import type { Finestra } from "@/components/giochi/calendario";
import { unisciNomi } from "@/lib/giochi/frasi";

type GiocoServer = {
  n: number;
  apre_alle: string;
  chiude_alle: string;
  miei_tentativi: number;
  deciso: boolean;
  vincitore_member_id: string | null;
  vincitori_member_ids?: string[]; // ex aequo: tutti i pari merito (se manca c'è solo vincitore_member_id)
};
export type DatiGiochi = { attivi: boolean; ora_server: string; mio_member_id: string; giochi: GiocoServer[] };

// get_giochi: stato dei 25 giochi, i miei tentativi, i vincitori e l'ora del server
export async function caricaGiochi(supabase: SupabaseClient, groupId: string) {
  const { data, error } = await supabase.rpc("get_giochi", { p_group_id: groupId });
  if (error || !data) return null;
  return data as DatiGiochi;
}

// Chi gioca: i membri entrati nel gruppo, con il loro personaggio
export async function caricaPersone(supabase: SupabaseClient, groupId: string): Promise<Persona[]> {
  const { data: membri } = await supabase.from("group_members").select("id, display_name, user_id").eq("group_id", groupId).not("user_id", "is", null);
  const elenco = membri ?? [];
  const { data: profili } = elenco.length
    ? await supabase.from("profiles").select("user_id, look").in("user_id", elenco.map((m) => m.user_id))
    : { data: [] };
  return elenco.map((m) => ({ memberId: m.id, nome: m.display_name, look: lookDi(profili, m.user_id) }));
}

// Ex aequo: i vincitori sono tutti i pari merito. `vincitore` è quello "in vetrina" (nome = tutti i nomi, look del primo,
// mio = ci sono anch'io), `pari` sono gli altri con il loro personaggio.
export function finestreDa(dati: DatiGiochi, persone: Persona[]): Finestra[] {
  return dati.giochi.map((g) => {
    const ids = g.vincitori_member_ids ?? (g.vincitore_member_id ? [g.vincitore_member_id] : []);
    const vincitori = ids.flatMap((id) => persone.filter((p) => p.memberId === id));
    const v = vincitori[0];
    return {
      n: g.n,
      apre: new Date(g.apre_alle).getTime(),
      chiude: new Date(g.chiude_alle).getTime(),
      deciso: g.deciso,
      vincitore: v
        ? { nome: unisciNomi(vincitori.map((x) => x.nome)), look: v.look, mio: vincitori.some((x) => x.memberId === dati.mio_member_id), pari: vincitori.slice(1).map((x) => ({ nome: x.nome, look: x.look })) }
        : null,
      mieiTentativi: g.miei_tentativi,
    };
  });
}

// I vincitori da annunciare (giochi chiusi con almeno un vincitore deciso).
export const vittorieDa = (finestre: Finestra[]) =>
  finestre.flatMap((f) =>
    f.deciso && f.vincitore ? [{ n: f.n, nome: f.vincitore.nome, look: f.vincitore.look, mio: !!f.vincitore.mio, pari: f.vincitore.pari }] : [],
  );
