import type { Metadata } from "next";
import { Feltro, TastoLink, TitoloRiquadro } from "@/components/ui";

export const metadata: Metadata = { title: "Sala prove · Secret Santa", robots: { index: false } };

// Sala prove: si prova tutto senza accesso, senza gruppi e senza scrivere nel database.
// (Non è collegata dal sito: si apre scrivendo /prove nell'indirizzo.)
const PROVE = [
  { titolo: "Apertura della busta", testo: "Slot machine, neve, sigillo, lembo e biglietto, con amici inventati.", href: "/prova-busta" },
  { titolo: "Estrazione", testo: "Scrivi i nomi, aggiungi chi non deve pescarsi, ed estrai quante volte vuoi. Stessa regola dell'estrazione vera.", href: "/prove/estrazione" },
  { titolo: "Sondaggio totem", testo: "Rispondi alle domande predefinite e scopri il tuo totem. Si rifà quante volte vuoi.", href: "/prove/sondaggio" },
  { titolo: "Bacheca", testo: "Tela, cassettiera delle toppe e kit da ricamo. Scegli un totem per vedere le sue toppe nei cassetti. Non si salva niente.", href: "/prove/bacheca" },
  { titolo: "Toppe del gruppo", testo: "Crea simboli ricamati e parole come l'organizzatore: poi li trovi nel cassetto della bacheca di prova.", href: "/prove/toppe" },
  { titolo: "Fine del Secret Santa", testo: "La striscia fissa in basso con la scheda che ricorda di salvare un ricordo prima che gli account vengano cancellati, a 7, 2, 1 e 0 giorni, e il \"Non mostrare più\".", href: "/prove/fine-santa" },
  { titolo: "Troppe foto in bacheca", testo: "Il popup per chi ha più di 2 foto: non si chiude finché non ne elimini abbastanza. Foto inventate, non si cancella niente.", href: "/prove/foto-in-piu" },
  { titolo: "Santa Chat", testo: "Scrivi come Babbo Natale o come chi riceve: dall'altra parte risponde un amico inventato.", href: "/prove/chat" },
  { titolo: "Novità", testo: "Il feed del gruppo con post, foto e reazioni. Prova a scrivere i nomi degli amici inventati: diventano asterischi.", href: "/prove/novita" },
  { titolo: "Quando facciamo lo scambio?", testo: "La disponibilità per scegliere il giorno: proponi i giorni, rispondi, guarda gli amici inventati che cambiano idea e fissa la data.", href: "/prove/disponibilita" },
  { titolo: "Mini giochi dell'avvento", testo: "Il calendario a 25 giorni coi regali da scartare (pagine, griglia o fila), il benvenuto e la pagina di ogni gioco con la classifica in diretta (amici inventati).", href: "/prove/giochi" },
  { titolo: "Card e novità del sito", testo: "L'occhio che nasconde il nome di chi hai pescato e il pop-up con le novità dell'ultimo aggiornamento.", href: "/prove/aggiornamenti" },
  { titolo: "Dono per chi ha donato", testo: "Lo sfondo oro olografico del personaggio e il pop-up di ringraziamento con la transizione dal feltro all'oro.", href: "/prove/dono-oro" },

  { titolo: "L'albero del gruppo (bozza)", testo: "Come sarà l'albero: card, crescita, annaffiate, alberi di taglie diverse, addobbi, notte con le sole luci, scatolone e catalogo di palline, luci e tinsel. Solo disegni: il 3D arriva dopo l'ok.", href: "/prove/albero" },
  { titolo: "Albero: annaffio e addobbi", testo: "La pagina vera dell'albero con un database finto: annaffia fino al 100%, compare «Congratulazioni» e «Aggiorna la pagina» la trasforma nella versione con gli addobbi. I pop-up dei doni sono in «Mini giochi dell'avvento».", href: "/prove/albero/annaffia" },
  { titolo: "Secret secret Santa (easter egg)", testo: "Il minigioco «Prendi il cappello» che si trova toccando 7 volte la pallina: 5 prese in 15 secondi. Qui si riprova all'infinito e il cappello non si salva.", href: "/prove/secret-secret-santa" },
  { titolo: "Personaggio", testo: "L'editor completo con tutti i doni già ricevuti.", href: "/prove/personaggio" },
  { titolo: "Galleria dello stile", testo: "Personaggi, doni, olografie, tasti e colori del sito.", href: "/stile" },
];

export default function SalaProve() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-24 pb-16">
      <h1 className="font-titolo text-[32px] leading-none">Sala prove</h1>
      <p className="mt-2 text-crema/80">Qui si prova tutto senza creare gruppi. Niente viene salvato.</p>
      <div className="mt-6 flex flex-col gap-4">
        {PROVE.map((p) => (
          <Feltro key={p.href}>
            <TitoloRiquadro>{p.titolo}</TitoloRiquadro>
            <p className="mt-2">{p.testo}</p>
            <TastoLink href={p.href} tipo="secondario" className="mt-5">
              Prova
            </TastoLink>
          </Feltro>
        ))}
      </div>
    </main>
  );
}
