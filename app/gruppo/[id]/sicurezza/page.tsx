"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CampoPassword } from "@/components/scelte";
import { Errore, Feltro, Tasto, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { passwordValida } from "@/lib/accesso";
import { immagineCodice } from "@/lib/codice-recupero";
import { clientSoloBrowser } from "@/lib/supabase/client";

export default function PaginaSicurezza() {
  return (
    <Suspense>
      <Sicurezza />
    </Suspense>
  );
}

// "Password e codice di recupero". Con ?nuovo=1 è il passaggio obbligato subito dopo aver creato l'accesso
// (o dopo un recupero): solo il codice, e si va avanti (?avanti=...) quando la persona dice di averlo salvato.
function Sicurezza() {
  const { id: gruppo } = useParams<{ id: string }>();
  const parametri = useSearchParams();
  const nuovo = parametri.get("nuovo") === "1";
  const richiesto = parametri.get("avanti") ?? "";
  // solo pagine di questo gruppo (niente indirizzi esterni)
  const avanti = richiesto === `/gruppo/${gruppo}` || richiesto.startsWith(`/gruppo/${gruppo}/`) ? richiesto : `/gruppo/${gruppo}`;
  const router = useRouter();
  const supabase = clientSoloBrowser();

  const [nomeGruppo, setNomeGruppo] = useState("");
  const [haCodice, setHaCodice] = useState<boolean | null>(null);
  const [codice, setCodice] = useState("");
  const [immagine, setImmagine] = useState<Blob | null>(null);
  const [salvato, setSalvato] = useState(false);
  const [avviso, setAvviso] = useState("");
  const [errore, setErrore] = useState("");
  const [invio, setInvio] = useState(false);

  const [nuovaPassword, setNuovaPassword] = useState("");
  const [esitoPassword, setEsitoPassword] = useState("");
  const [erroreSicurezza, setErroreSicurezza] = useState("");

  useEffect(() => {
    (async () => {
      const [{ data: g }, { data: ha }] = await Promise.all([
        supabase.from("groups").select("name").eq("id", gruppo).maybeSingle(),
        supabase.rpc("ho_codice_recupero"),
      ]);
      setNomeGruppo(g?.name ?? "");
      setHaCodice(!!ha);
    })();
  }, [supabase, gruppo]);

  // L'immagine è pronta prima del tocco su "Salva come immagine" (Safari e Chrome condividono solo subito dopo un tocco)
  useEffect(() => {
    if (!codice) return;
    let attiva = true;
    immagineCodice(codice, nomeGruppo || "Secret Santa").then((b) => attiva && setImmagine(b));
    return () => {
      attiva = false;
    };
  }, [codice, nomeGruppo]);

  async function creaCodice() {
    setErrore("");
    setAvviso("");
    setInvio(true);
    const { data, error } = await supabase.rpc("genera_codice_recupero");
    setInvio(false);
    if (error || !data) return setErrore("Non sono riuscito a creare il codice. Riprova.");
    setCodice(data as string);
    setHaCodice(true);
    setSalvato(false);
  }

  async function copia() {
    try {
      await navigator.clipboard.writeText(codice);
      setAvviso("Codice copiato. Incollalo in un posto sicuro, per esempio nelle note.");
    } catch {
      setAvviso("Non riesco a copiarlo: scrivilo su un foglio.");
    }
  }

  async function salvaImmagine() {
    if (!immagine) return;
    const file = new File([immagine], "codice-recupero.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Codice di recupero" });
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      // condivisione annullata: niente da fare
    }
  }

  async function cambiaPassword() {
    setErroreSicurezza("");
    setEsitoPassword("");
    if (!passwordValida(nuovaPassword)) return setErroreSicurezza("La password deve avere almeno 8 caratteri.");
    setInvio(true);
    const { error } = await supabase.rpc("cambia_password", { p_password: nuovaPassword });
    setInvio(false);
    if (error) return setErroreSicurezza("Non sono riuscito a cambiare la password. Riprova.");
    setNuovaPassword("");
    setEsitoPassword("Password cambiata. Chi era entrato con la vecchia su altri telefoni ora dovrà usare la nuova.");
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      {nuovo ? (
        <header className="pt-10">
          <h1 className="font-titolo text-[32px] leading-none">Il tuo codice di recupero</h1>
          <p className="mt-2 text-crema/80">Ultimo passaggio, ed è il più importante.</p>
        </header>
      ) : (
        <TestataInterna indietro={`/gruppo/${gruppo}`} etichettaIndietro="Torna al gruppo" titolo="Password e codice" sottotitolo="Per non perdere mai l'accesso." />
      )}

      <Feltro className="mt-6">
        <TitoloRiquadro>{nuovo ? "Salvalo adesso" : "Codice di recupero"}</TitoloRiquadro>
        <p className="mt-3 rounded-2xl bg-vermiglio/10 px-4 py-3 font-medium text-vermiglio-scuro">
          Se dimentichi la password, questo codice è l&apos;UNICO modo per rientrare. Senza, perdi l&apos;accesso a questo gruppo.
        </p>
        <p className="mt-3 text-inchiostro/80">
          Non abbiamo la tua email né il tuo telefono, quindi nessuno, nemmeno chi gestisce il sito, può recuperare l&apos;accesso al posto tuo. Si mostra
          una volta sola: salvalo adesso, per esempio nelle note del telefono, in un gestore di password o su un foglio.
        </p>
        <p className="mt-3 text-sm text-inchiostro/70">Non darlo a nessuno: chi lo ha può cambiare la tua password.</p>

        {!codice ? (
          <div className="mt-5 flex flex-col gap-3">
            {haCodice && (
              <p className="text-sm text-inchiostro/70">Hai già un codice. Se non l&apos;hai salvato creane uno nuovo: quello vecchio smette subito di funzionare.</p>
            )}
            <Errore>{errore}</Errore>
            {nuovo && haCodice && <Tasto onClick={() => router.replace(avanti)}>Continua</Tasto>}
            <Tasto tipo={nuovo && haCodice ? "secondario" : "primario"} onClick={creaCodice} disabled={invio || haCodice === null}>
              {invio ? "Un momento…" : haCodice ? "Crea un nuovo codice" : "Mostra il mio codice"}
            </Tasto>
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-4">
            <p
              aria-label="Il tuo codice di recupero"
              className="select-all rounded-2xl border-2 border-dashed border-vermiglio bg-crema px-3 py-5 text-center font-mono text-xl font-bold text-vermiglio"
            >
              {/* se non ci sta in una riga, va a capo solo tra un gruppo e l'altro */}
              {codice.split("-").map((gruppo, i) => (
                <span key={i}>
                  {i > 0 && "-"}
                  <wbr />
                  {gruppo}
                </span>
              ))}
            </p>
            <Tasto tipo="secondario" onClick={copia}>
              Copia il codice
            </Tasto>
            <Tasto tipo="secondario" onClick={salvaImmagine} disabled={!immagine}>
              Salva come immagine
            </Tasto>
            {avviso && <p className="text-sm text-abete">{avviso}</p>}
            <label className="flex min-h-11 items-start gap-3 text-inchiostro">
              <input type="checkbox" checked={salvato} onChange={(e) => setSalvato(e.target.checked)} className="mt-1 size-6 flex-none accent-vermiglio" />
              <span>Ho salvato il codice in un posto sicuro e so che non potrò rivederlo.</span>
            </label>
            <Tasto onClick={() => router.replace(nuovo ? avanti : `/gruppo/${gruppo}`)} disabled={!salvato}>
              {nuovo ? "Continua" : "Ho finito"}
            </Tasto>
          </div>
        )}
      </Feltro>

      {!nuovo && (
        <Feltro className="mt-4">
          <TitoloRiquadro>Cambia password</TitoloRiquadro>
          <p className="mt-2 text-inchiostro/80">Scegline una nuova per questo gruppo. Chi era entrato altrove con la vecchia dovrà riscrivere quella nuova.</p>
          <div className="mt-5 flex flex-col gap-5">
            <CampoPassword id="nuova-password" nuova etichetta="Nuova password" valore={nuovaPassword} onCambia={setNuovaPassword} aiuto="Almeno 8 caratteri." />
            <Errore>{erroreSicurezza}</Errore>
            {esitoPassword && <p className="text-abete">{esitoPassword}</p>}
            <Tasto onClick={cambiaPassword} disabled={invio}>
              {invio ? "Un momento…" : "Cambia password"}
            </Tasto>
          </div>
        </Feltro>
      )}
    </main>
  );
}
