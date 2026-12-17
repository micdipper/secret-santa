"use client";

// Notifiche sul telefono. `RiregistraPush` (nel layout del gruppo) rinnova in silenzio l'iscrizione per l'accesso di
// questo gruppo se il telefono è già iscritto (un telefono ha una sola iscrizione ma un accesso per gruppo).
// `ImpostazioniNotifiche` è la pagina /gruppo/[id]/notifiche: attiva, spegne, sceglie cosa ricevere.
import { useCallback, useEffect, useState } from "react";
import {
  Errore,
  Feltro,
  Tasto,
  TastoLink,
  TitoloRiquadro,
} from "@/components/ui";
import {
  chiaveVapid,
  statoPush,
  TIPI_PUSH,
  type PreferenzePush,
  type StatoPush,
} from "@/lib/push";
import { clientSoloBrowser } from "@/lib/supabase/client";

const CHIAVE_PUBBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function haPush() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
function inIos() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}
function installata() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

async function iscrizioneDi(sub: PushSubscription) {
  const j = sub.toJSON();
  return clientSoloBrowser().rpc("registra_push", {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh ?? "",
    p_auth: j.keys?.auth ?? "",
  });
}

// Chiede il permesso, iscrive il telefono e salva l'iscrizione. Dà il messaggio d'errore, o null se è andata bene.
async function attivaPush(): Promise<string | null> {
  try {
    if (!CHIAVE_PUBBLICA)
      throw new Error("Le notifiche non sono ancora pronte sul sito.");
    const permesso = await Notification.requestPermission();
    if (permesso !== "granted")
      throw new Error(
        "Non hai dato il permesso: lo puoi cambiare dalle impostazioni del telefono.",
      );
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: chiaveVapid(CHIAVE_PUBBLICA),
      }));
    const { error } = await iscrizioneDi(sub);
    if (error) throw new Error(error.message);
    return null;
  } catch (e) {
    return e instanceof Error
      ? e.message
      : "Non sono riuscito ad attivarle. Riprova.";
  }
}

// Toglie l'iscrizione di questo telefono (dal database e dal telefono).
async function spegniPush() {
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await clientSoloBrowser().rpc("togli_push", { p_endpoint: sub.endpoint });
    await sub.unsubscribe().catch(() => {});
  }
}

export function RiregistraPush() {
  useEffect(() => {
    if (!haPush() || Notification.permission !== "granted") return;
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => sub && iscrizioneDi(sub))
      .catch(() => {});
  }, []);
  return null;
}

// Tasto nella pagina principale del gruppo, in alto, da sinistra fino al tasto dell'audio (non scende con la pagina).
// Sempre visibile. Al tocco: se si può, chiede il permesso e diventa vermiglio ("Notifiche attive"); un altro tocco le
// spegne e torna com'era. Se non si può (iPhone fuori dalla Home, browser senza notifiche, permesso bloccato) dice
// qual è il problema e offre il tasto che porta alla spiegazione (pagina Notifiche).
export function TastoNotifiche({ groupId }: { groupId: string }) {
  const [attive, setAttive] = useState(false);
  const [occupato, setOccupato] = useState(false);
  const [problema, setProblema] = useState("");

  useEffect(() => {
    if (!haPush() || Notification.permission !== "granted") return;
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => setAttive(!!sub))
      .catch(() => {});
  }, []);

  async function tocca() {
    setProblema("");
    const stato = statoPush({
      haPush: haPush(),
      ios: inIos(),
      installata: installata(),
      permesso: haPush() ? Notification.permission : "default",
    });
    if (stato === "serve-home")
      return setProblema(
        "Su iPhone le notifiche funzionano solo se il sito è sulla schermata Home.",
      );
    if (stato === "non-supportato")
      return setProblema("Questo browser non supporta le notifiche.");
    if (stato === "negato")
      return setProblema(
        "Hai bloccato le notifiche per il sito: vanno riattivate dalle impostazioni del telefono.",
      );
    setOccupato(true);
    if (attive) {
      await spegniPush();
      setAttive(false);
    } else {
      const errore = await attivaPush();
      if (errore) setProblema(errore);
      else setAttive(true);
    }
    setOccupato(false);
  }

  return (
    // alla stessa altezza del tasto dell'audio; a sinistra parte dopo il tasto indietro (56 + 12 px), a destra si ferma prima dell'audio
    <div className="absolute top-[calc(env(safe-area-inset-top)+24px)] right-[88px] left-[88px] z-30">
      <button
        type="button"
        onClick={tocca}
        disabled={occupato}
        aria-pressed={attive}
        className={`tasto cucitura cliccabile ${attive ? "stoffa-vermiglio" : "stoffa-chiara"} !px-4`}
      >
        {/* icona e testo in fila, centrati insieme: l'icona è alta 24, larga quanto il suo disegno (così la distanza dal testo è davvero 8 px) e con il disegno centrato in altezza, il testo ha le altezze delle lettere tagliate (come tutti i tasti) */}
        <span className="!flex items-center justify-center gap-2">
          <svg viewBox="3 0 18 24" aria-hidden className="h-6 w-[18px] flex-none fill-none stroke-current stroke-[2.2] [stroke-linecap:round] [stroke-linejoin:round]">
            <path d="M6 14v-4.5a6 6 0 0 1 12 0V14l1.5 2h-15z" />
            <path d="M10 18.5a2 2 0 0 0 4 0" />
          </svg>
          <span className="block pt-[0.14em] [@supports(text-box:trim-both_cap_alphabetic)]:pt-0 [text-box:trim-both_cap_alphabetic]">
            {occupato ? "Un attimo…" : attive ? "Notifiche attive" : "Attiva notifiche"}
          </span>
        </span>
      </button>
      {problema && (
        <div role="alert" className="feltro mt-2 flex flex-col gap-3 p-4">
          <p className="text-inchiostro">{problema}</p>
          <TastoLink href={`/gruppo/${groupId}/notifiche`} tipo="secondario">
            Come si risolve
          </TastoLink>
        </div>
      )}
    </div>
  );
}

export function ImpostazioniNotifiche() {
  const supabase = clientSoloBrowser();
  const [stato, setStato] = useState<StatoPush | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [pref, setPref] = useState<PreferenzePush | null>(null);
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState("");

  const carica = useCallback(async () => {
    const s = statoPush({
      haPush: haPush(),
      ios: inIos(),
      installata: installata(),
      permesso: haPush() ? Notification.permission : "default",
    });
    setStato(s);
    let ep: string | null = null;
    if (haPush()) {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      ep = (await reg?.pushManager.getSubscription())?.endpoint ?? null;
    }
    setEndpoint(ep);
    const { data } = await supabase.rpc("mie_preferenze_push", {
      p_endpoint: ep,
    });
    if (data) setPref(data as PreferenzePush);
  }, [supabase]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- legge lo stato del telefono (solo nel browser)
    void carica();
  }, [carica]);

  async function attiva() {
    setErrore("");
    setOccupato(true);
    setErrore((await attivaPush()) ?? "");
    setOccupato(false);
    await carica();
  }

  async function spegni() {
    setErrore("");
    setOccupato(true);
    await spegniPush();
    setOccupato(false);
    await carica();
  }

  async function cambia(chiave: keyof PreferenzePush) {
    if (!pref) return;
    const nuove = { ...pref, [chiave]: !pref[chiave] };
    setPref(nuove);
    const { error } = await supabase.rpc("salva_preferenze_push", {
      p_chat: nuove.chat,
      p_novita: nuove.novita,
      p_giochi: nuove.giochi,
      p_albero: nuove.albero,
    });
    if (error) {
      setPref(pref);
      setErrore("Non sono riuscito a salvare. Riprova.");
    }
  }

  if (stato === null) return null;
  const attive = endpoint !== null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <Feltro>
        <TitoloRiquadro>Notifiche sul telefono</TitoloRiquadro>
        {stato === "serve-home" && (
          <p className="mt-3 text-inchiostro">
            Su iPhone le notifiche arrivano solo se il sito è sulla schermata
            Home: in Safari tocca il tasto di condivisione, poi «Aggiungi alla
            schermata Home», apri il sito da lì e torna qui.
          </p>
        )}
        {stato === "non-supportato" && (
          <p className="mt-3 text-inchiostro">
            Questo telefono o questo browser non supporta le notifiche.
          </p>
        )}
        {stato === "negato" && (
          <p className="mt-3 text-inchiostro">
            Hai bloccato le notifiche per il sito: per riattivarle vai nelle
            impostazioni del telefono.
          </p>
        )}
        {stato === "ok" && !attive && (
          <>
            <p className="mt-3 text-inchiostro">
              Ti avvisiamo quando succede qualcosa. Di notte (dalle 22 alle 8)
              non suona niente: arrivano al mattino.
            </p>
            <Tasto className="mt-4 w-full" onClick={attiva} disabled={occupato}>
              {occupato ? "Un attimo…" : "Attiva le notifiche"}
            </Tasto>
          </>
        )}
        {stato === "ok" && attive && (
          <p className="mt-3 text-inchiostro">
            Sono attive su questo telefono. Scegli cosa ricevere in questo
            gruppo:
          </p>
        )}
        <div className="mt-3">
          <Errore>{errore}</Errore>
        </div>
      </Feltro>

      {stato === "ok" && attive && pref && (
        <Feltro>
          <ul className="flex flex-col gap-3">
            {TIPI_PUSH.map((t) => (
              <li key={t.chiave}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pref[t.chiave]}
                  onClick={() => cambia(t.chiave)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 text-left"
                >
                  <span>
                    <span className="block font-medium text-inchiostro">
                      {t.titolo}
                    </span>
                    <span className="block text-sm text-inchiostro/70">
                      {t.nota}
                    </span>
                  </span>
                  <span
                    className={`etichetta-stoffa text-sm ${pref[t.chiave] ? "bg-abete text-crema" : "bg-feltro text-abete"}`}
                  >
                    {pref[t.chiave] ? "Sì" : "No"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Tasto
            tipo="secondario"
            className="mt-4 w-full"
            onClick={spegni}
            disabled={occupato}
          >
            Spegni su questo telefono
          </Tasto>
        </Feltro>
      )}
    </div>
  );
}
