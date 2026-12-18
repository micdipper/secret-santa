import { Feltro, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { NOMI_DONI_PERSONAGGIO, PREMI_POSIZIONE } from "@/lib/giochi/probabilita";
import { VITTORIE_ARCOBALENO } from "@/lib/giochi/elenco";

// Come ottenere i doni dei mini giochi: probabilità di palline, luci e tinsel, le luci arcobaleno e i doni del personaggio.
// Pagina fissa (niente dati dal database): le percentuali sono quelle del database, controllate da un test.
export default async function PaginaDoni({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro={`/gruppo/${id}/giochi`}
        etichettaIndietro="Torna ai mini giochi"
        titolo="Come ottenere i doni"
        sottotitolo="Cosa puoi ricevere dai mini giochi e con che probabilità."
      />

      <Feltro className="mt-6">
        <TitoloRiquadro>Palline, luci e tinsel</TitoloRiquadro>
        <p className="mt-2">
          Quando un gioco si chiude, chi ha fatto almeno un punto riceve qualcosa per l&apos;albero, in base alla posizione in classifica. In questa pagina ci sono le percentuali: «40%» vuol dire 40 volte su 100.
        </p>
        <p className="mt-3 text-sm text-inchiostro/80">
          A pari punteggio si ha la stessa posizione (si dice «ex aequo»): chi è a pari merito ha le stesse probabilità, ma ognuno estrae da sé, quindi può uscire qualcosa di diverso. Dopo due pari merito al 1° posto, il prossimo è il 3°.
        </p>
      </Feltro>

      {PREMI_POSIZIONE.map((p) => (
        <Feltro key={p.posizione} className="mt-6">
          <TitoloRiquadro>{p.posizione}</TitoloRiquadro>
          <ul className="mt-3 flex flex-col gap-3">
            {p.righe.map((r, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="etichetta-stoffa w-16 flex-none justify-center bg-senape text-center font-titolo text-inchiostro">{r.perc}%</span>
                <span className="min-w-0 flex-1">{r.testo}</span>
              </li>
            ))}
          </ul>
          {p.bonus > 0 && (
            <p className="mt-3 text-sm text-inchiostro/80">
              In più, finché l&apos;albero sta crescendo: {p.bonus === 1 ? "1 annaffiata bonus" : `${p.bonus} annaffiate bonus`}.
            </p>
          )}
        </Feltro>
      ))}

      <Feltro className="mt-6">
        <TitoloRiquadro>Luci arcobaleno</TitoloRiquadro>
        <p className="mt-2">
          Non escono dai premi normali: si ricevono arrivando <strong>primi in {VITTORIE_ARCOBALENO} giochi</strong>, anche diversi tra loro. Il 1° posto a pari merito conta. Le ricevi una volta sola, insieme ai doni di quel gioco, e lampeggiano piano sul tuo albero.
        </p>
      </Feltro>

      <Feltro className="mt-6">
        <TitoloRiquadro>Per il tuo personaggio</TitoloRiquadro>
        <p className="mt-2">
          Chi arriva primo in un gioco riceve anche un dono per il personaggio o la bacheca. Se i primi sono più di uno, lo ricevono tutti, identico. Quale gioco dà quale dono è un segreto: nella pagina di ogni gioco trovi solo un indizio.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {NOMI_DONI_PERSONAGGIO.map((nome) => (
            <li key={nome} className="etichetta-stoffa bg-abete text-sm text-crema">
              {nome}
            </li>
          ))}
        </ul>
      </Feltro>
    </main>
  );
}
