// Invio delle notifiche push. Gira SOLO sul server e solo con la parola giusta:
// la chiama pg_cron di Supabase ogni minuto (supabase/push-cron.sql) con "Authorization: Bearer <PUSH_SECRET>".
// Prende dal database le notifiche pronte (public.push_da_inviare, che sceglie anche i promemoria a orario),
// le manda con Web Push (chiavi VAPID solo nelle impostazioni di Vercel) e toglie i telefoni spenti.
import { createClient } from "@supabase/supabase-js";
import { OPZIONI_INVIO, urlInterno } from "@/lib/push";
import { SUPABASE_URL } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

type Riga = { id: number; tipo: string; titolo: string; corpo: string; url: string; tag: string | null; endpoint: string; p256dh: string; auth: string };

export async function POST(richiesta: Request) {
  const segreto = process.env.PUSH_SECRET;
  if (!segreto || richiesta.headers.get("authorization") !== `Bearer ${segreto}`) {
    return new Response("Non autorizzato", { status: 401 });
  }
  const chiave = process.env.SUPABASE_SECRET_KEY;
  const pubblica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privata = process.env.VAPID_PRIVATE_KEY;
  if (!chiave || !pubblica || !privata) return new Response("Mancano le chiavi (SUPABASE_SECRET_KEY, VAPID)", { status: 500 });

  const supabase = createClient(SUPABASE_URL, chiave, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("push_da_inviare", { p_max: 200 });
  if (error) return Response.json({ errore: error.message }, { status: 500 });
  const righe = (data as Riga[] | null) ?? [];
  if (righe.length === 0) return Response.json({ inviate: 0, fallite: 0, spente: 0 }); // niente da mandare: non carico web-push

  // web-push si carica solo qui: a coda vuota la funzione costa pochissima CPU
  const webpush = (await import("web-push")).default;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:info@secretfanta.vercel.app", pubblica, privata);

  const spente: string[] = [];
  let inviate = 0;
  let fallite = 0;
  await Promise.all(
    righe.map(async (r) => {
      const payload = JSON.stringify({ titolo: r.titolo, corpo: r.corpo, url: urlInterno(r.url), tag: r.tag });
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, OPZIONI_INVIO);
        inviate++;
      } catch (e) {
        const stato = (e as { statusCode?: number }).statusCode;
        if (stato === 404 || stato === 410) spente.push(r.endpoint);
        else fallite++;
      }
    }),
  );
  if (spente.length) await supabase.rpc("push_togli_spente", { p_endpoints: spente });
  return Response.json({ inviate, fallite, spente: spente.length });
}
