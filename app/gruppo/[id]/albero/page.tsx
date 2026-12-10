import AlberoPagina from "@/components/albero/albero-pagina";
import { lookDi } from "@/components/avatar";
import { utenteCollegato } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// L'albero del gruppo: la pagina a tutto schermo; tutto il resto lo fa il componente (dati da `get_albero`).
export default async function PaginaAlbero({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await utenteCollegato();
  if (!userId) return null; // il layout del gruppo pensa all'accesso

  const [{ data: gruppo }, { data: membri }, { data: profili }] = await Promise.all([
    supabase.from("groups").select("name").eq("id", id).maybeSingle(),
    supabase.from("group_members").select("id, display_name, user_id").eq("group_id", id).order("display_name"),
    supabase.from("profiles").select("user_id, look"),
  ]);
  const io = membri?.find((m) => m.user_id === userId);
  if (!gruppo || !membri || !io) return null;

  // chi non è ancora entrato non può ricevere né regali né lettere: non compare
  const persone = membri.filter((m) => m.user_id).map((m) => ({ id: m.id, nome: m.display_name, look: lookDi(profili, m.user_id) }));
  return <AlberoPagina groupId={id} nomeGruppo={gruppo.name} io={io.id} persone={persone} />;
}
