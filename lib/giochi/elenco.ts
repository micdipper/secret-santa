// I giochi del calendario: nomi, regole, premi e limiti (gli stessi di private.regole_gioco nel database).
// NUMERAZIONE = giorno del calendario a 25 giorni (PIANO-GIOCHI.md sezione 11): 1-15 nuovi (GIOCHI_NUOVI), 16-20 blocco E,
// 21-25 i 5 già sul sito (GIOCHI); anche nel database ora sono 21-25 (migrazione del 4/12): le pagine
// vanno cercate col numero vero, sempre con `infoGioco(n)` (mai per posizione in GIOCHI).
import { NUMERO_GIOCHI } from "./avvento.ts";
import type { Gioco } from "./base.ts";
import { barattolo } from "./barattolo.ts";
import { biscotti } from "./biscotti.ts";
import { calzini } from "./calzini.ts";
import { conto } from "./conto.ts";
import { dolcetti } from "./dolcetti.ts";
import { campanelli } from "./campanelli.ts";
import { ghiaccio } from "./ghiaccio.ts";
import { francobollo } from "./francobollo.ts";
import { gomitolo } from "./gomitolo.ts";
import { intruso } from "./intruso.ts";
import { luci } from "./luci.ts";
import { neve } from "./neve.ts";
import { pacchi } from "./pacchi.ts";
import { palline } from "./palline.ts";
import { panettone } from "./panettone.ts";
import { parole } from "./parole.ts";
import { polo } from "./polo.ts";
import { puntale } from "./puntale.ts";
import { regali } from "./regali.ts";
import { renna } from "./renna.ts";
import { tazze } from "./tazze.ts";
import { tombola } from "./tombola.ts";
import { trenino } from "./trenino.ts";
import { vassoio } from "./vassoio.ts";
import { vetro } from "./vetro.ts";
import { PESO_REGALO, slitta } from "./slitta.ts";

export type InfoGioco = {
  n: number;
  nome: string;
  storia: string; // il racconto che spiega il gioco (deve dire il vero: ricontrollarlo a ogni ritocco)
  indizio: string; // il premio non si dice: solo un indizio
  // come leggere il punteggio: [grande, piccolo] (gioco 4: regali e metri). Senza: il numero così com'è.
  formatta?: (punteggio: number) => [string, string];
  sigla?: { logo: string; sotto: string }; // cartello che compare un attimo prima del 3-2-1
  sfondoChiaro?: boolean; // il gioco ha lo sfondo chiaro (neve): il 3-2-1 diventa vermiglio
  premio: string; // id del premio (unlocked_accessories)
  nomePremio: string;
  durataMax: number; // secondi (serve anche per "sta giocando…")
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ogni gioco ha il suo stato
  gioco: Gioco<any>;
};

export const GIOCHI: InfoGioco[] = [
  {
    n: 21,
    nome: "Palline al volo",
    indizio: "Questo colore ti donerà.",
    storia:
      "Una raffica di vento ha scosso l'albero e le palline dorate stanno cadendo: salvale con un tocco prima che si rompano sulla neve. Il Grinch ci ha nascosto in mezzo del carbone... e non tutto quello che luccica è oro.",
    premio: "neon",
    nomePremio: "Capelli neon",
    durataMax: 50,
    gioco: palline,
  },
  {
    n: 22,
    nome: "Campanelli",
    indizio: "Un nuovo look, parola di parrucchiere.",
    storia:
      "Gli elfi provano il concerto di Natale, ma il direttore ha perso lo spartito. Ascolta i campanelli e risuona la melodia identica. Attento: gli elfi sono dispettosi, tieni aperte le orecchie (e anche gli occhi).",
    premio: "pazzo",
    nomePremio: "Taglio Esplosione",
    durataMax: 600,
    gioco: campanelli,
  },
  {
    n: 23,
    nome: "Impila i regali",
    indizio: "Un cappello che è meglio non scartare.",
    storia:
      "Il tuo Babbo Natale ha esagerato con gli acquisti: impila i regali in una torre più alta che puoi, toccando per far cadere ogni pacco. Quello che sporge va perso. La precisione, dicono, viene premiata.",
    premio: "regalo",
    nomePremio: "Cappello regalo",
    durataMax: 600,
    gioco: regali,
  },
  {
    n: 24,
    nome: "Slitta slalom",
    indizio: "La tua toppa si farà più elegante.",
    storia:
      "Una bufera ha sparpagliato sulla pista i regali che il tuo Babbo Natale doveva consegnarti. Salta sulla slitta e trascina il dito per guidarla: vince chi ne recupera di più. Occhio alle scorciatoie...",
    premio: "cornici",
    nomePremio: "Cornici ricamate",
    durataMax: 300,
    gioco: slitta,
    sfondoChiaro: true,
    formatta: (p) => [`🎁 ${Math.floor(p / PESO_REGALO)}`, `${p % PESO_REGALO} m`],
  },
  {
    n: 25,
    nome: "Palle di neve",
    indizio: "Qualcosa da mettere in testa.",
    storia:
      "Gli elfi si affacciano alla finestra per spiarti: tocca dove lanciare e prendili con una palla di neve, ma la palla ci mette un attimo ad arrivare. Gli elfi d'oro e la renna valgono di più. Babbo Natale invece non va colpito: si offende (e ti toglie punti). Hai un minuto.",
    premio: "cowboy",
    nomePremio: "Cappello da cowboy",
    durataMax: 65,
    gioco: neve,
  },
];

// Blocco E (PIANO-GIOCHI.md sezione 10): i giochi nuovi, numerati 16-20 (giorni del calendario a 25 giorni). Per ora solo in sala prove:
// entrano nel calendario vero (e in GIOCHI) col passo F8, insieme alla migrazione che rinumera i 5 di oggi in 21-25.
// Doni dei giochi 1-15 (PIANO-GIOCHI.md sezione 12): il database li conoscerà con la migrazione F8 (i giochi 1-15 entrano solo con quella).
export const GIOCHI_NUOVI: InfoGioco[] = [
  {
    n: 1,
    nome: "Il barattolo delle palline",
    indizio: "Qualcosa di soffice da portare addosso.",
    storia:
      "Gli elfi hanno riempito un barattolo di palline di Natale, ma non c'è posto per tutte. Trascina per scegliere dove, lascia per farla cadere: due palline uguali che si toccano si fondono in una più grande, e se le fondi di fila i punti si moltiplicano. Se una pallina arriva alla linea tratteggiata, il barattolo trabocca e la partita finisce (alla pallina appena lanciata concedo un attimo per trovare la sua gemella). Hai un minuto e mezzo (le palline si lanciano una ogni tanto: scegli bene dove).",
    premio: "palline",
    nomePremio: "Maglione di Natale",
    durataMax: 95,
    gioco: barattolo,
  },
  {
    n: 2,
    nome: "La tombola",
    indizio: "Per una testa in preparazione.",
    storia:
      "È la sera della tombola e i numeri escono uno dopo l'altro, sempre più in fretta. Cerca sulla cartella quelli che hai e coprili con un tocco prima che scappino: se ne lasci scappare uno perdi un cuore, se tocchi un numero che non è uscito perdi qualche punto. Cartella finita senza errori: TOMBOLA! Hai un minuto e tre cuori.",
    premio: "bigodini",
    nomePremio: "Taglio Bigodini",
    durataMax: 65,
    gioco: tombola,
  },
  {
    n: 3,
    nome: "Il vetro appannato",
    indizio: "Qualcosa da ricamare in più.",
    storia:
      "La finestra della cucina è tutta appannata e dietro il vetro si vedono sagome di Natale. Strofina col dito per scoprirle e tocca quella che ti chiedo. Attenzione: il panno è poco, quindi strofina solo dove serve, e il vetro riappanna piano. Un panno finito, o il tempo scaduto, senza aver trovato l'oggetto toglie un cuore.",
    premio: "parola_extra",
    nomePremio: "Una parola personale in più",
    durataMax: 205,
    gioco: vetro,
  },
  {
    n: 4,
    nome: "Biscotti allo zenzero",
    indizio: "Un maglione che sa di forno.",
    storia:
      "Gli elfi hanno sfornato quattro biscotti e ora vanno glassati. Parti dal pallino rosso e segui il contorno col dito, senza uscire dalla linea: più sei preciso e più punti fai, e se finisci prima dello scadere c'è un bonus. Ogni biscotto è più difficile del precedente.",
    premio: "zenzero",
    nomePremio: "Maglione omino di zenzero",
    durataMax: 125,
    gioco: biscotti,
  },
  {
    n: 5,
    nome: "Dolcetti in fila",
    indizio: "Un bordo dolce per la tua toppa.",
    storia:
      "La teglia degli elfi è un disordine di dolcetti. Scambia due dolcetti vicini, strisciando da uno all'altro o toccandoli uno dopo l'altro, per metterne in fila almeno tre uguali: spariscono e ne cadono di nuovi, e le reazioni a catena valgono di più. Se lo scambio non allinea niente, torna indietro e ti costa 2 secondi. Hai un minuto.",
    premio: "cornice_caramelle",
    nomePremio: "Cornice a caramelle",
    durataMax: 65,
    gioco: dolcetti,
  },
  {
    n: 6,
    nome: "Le tre tazze",
    indizio: "Qualcosa da portare sotto il naso.",
    storia:
      "Un marshmallow dispettoso si nasconde sotto una tazza, poi gli elfi scambiano le tazze di posto, sempre più in fretta. Segui con gli occhi quella giusta e toccala quando si fermano. Dopo qualche giro le tazze diventano quattro, poi cinque. Una tazza sbagliata (o troppo tempo) ti toglie un cuore: ne hai tre. Più sei veloce a rispondere, più punti fai.",
    premio: "baffi_panna",
    nomePremio: "Baffi di panna",
    durataMax: 135,
    gioco: tazze,
  },
  {
    n: 7,
    nome: "Il trenino",
    indizio: "Un cappello con la visiera.",
    storia:
      "Il trenino di Natale corre da solo sulla neve e non si ferma mai: striscia il dito verso su, giù, destra o sinistra per fargli girare. Raccogli i vagoni-regalo per allungarlo (quello dorato scade presto ma vale il triplo), ma attento: più vagoni prendi, più va veloce, e compaiono mucchi di neve. Se sbatte contro il bordo, contro i mucchi (ce ne sono già parecchi, e ne arrivano altri) o contro se stesso, il viaggio finisce. Ogni regalo che prendi diventa un vagone dello stesso colore.",
    premio: "capotreno",
    nomePremio: "Berretto da capotreno",
    durataMax: 105,
    gioco: trenino,
  },
  {
    n: 8,
    nome: "Il vassoio dell'elfo",
    indizio: "Il tuo segreto avrà un vestito nuovo.",
    storia:
      "L'elfo pasticcere porta in giro una pila di biscotti sempre più alta, ma il vassoio è scivoloso e la pila pende. Tieni il dito sulla barra e muovilo piano: il vassoio ti segue, e devi metterlo sempre sotto la pila, come una scopa in equilibrio sul palmo. Ogni pochi secondi arriva un biscotto in più (e una folata di vento): più sono, più punti al secondo. Se la pila cade, il gioco finisce.",
    premio: "card_nordica",
    nomePremio: "Card nordica",
    durataMax: 105,
    gioco: vassoio,
  },
  {
    n: 9,
    nome: "Rompi il ghiaccio",
    indizio: "Un colpo di freddo, ma solo in testa.",
    storia:
      "Un muro di ghiaccio blocca la strada della slitta: rompilo a palle di neve! Trascina il dito sulla barra per muovere il guanto di lana e far rimbalzare la palla: dove la prendi sul guanto decide dove va (al centro dritta, ai bordi di traverso). I cubetti più scuri si rompono al secondo colpo. Hai tre cuori, e ogni tanto il muro scende di una fila: se tocca la linea gialla, hai perso. Le stelle che cadono dai cubetti rotti valgono punti se le prendi col guanto. Ogni muro rotto porta un livello più veloce, con il guanto più stretto. Il tempo (3 minuti) si vede sempre in alto.",
    premio: "brina",
    nomePremio: "Capelli brina",
    durataMax: 185,
    gioco: ghiaccio,
  },
  {
    n: 10,
    nome: "Luci sull'albero",
    indizio: "Qualcosa che brilla, ma non è un gioiello.",
    storia:
      "Le lucine dell'albero sono tutte aggrovigliate! Ce ne sono due per ogni colore: trascina il dito dall'una all'altra per collegarle con un filo. I fili non possono incrociarsi: se ne attraversi uno, lo tagli. I fili, insieme, devono occupare TUTTE le caselle: nessuna può restare vuota. Quando l'albero è tutto illuminato ne arriva uno più grande. Hai 2 minuti: più sei veloce, più punti fai.",
    premio: "card_olografica",
    nomePremio: "Card olografica",
    durataMax: 125,
    gioco: luci,
  },
  {
    n: 11,
    nome: "Pacchi sul nastro",
    indizio: "Una toppa in più da inventare.",
    storia:
      "Alla fabbrica dei regali il nastro non si ferma mai: striscia il dito sul pacco verso sinistra o destra per mandarlo nello scatolone del suo colore. Più è in alto quando lo smisti, più punti fai. Attento ai pezzi di carbone: quelli non si toccano, lasciali cadere! E ogni tanto gli elfi scambiano gli scatoloni di posto. Un pacco sbagliato, caduto o un carbone toccato ti toglie un cuore (ne hai tre) e anche dei punti.",
    premio: "simbolo_extra",
    nomePremio: "Un simbolo personale in più",
    durataMax: 85,
    gioco: pacchi,
  },
  {
    n: 12,
    nome: "Parole ricamate",
    indizio: "Forse vorrai cambiare maglione.",
    storia:
      "La nonna ha ricamato le parole di Natale, ma il gatto ha mescolato tutti i fili! Tocca le lettere nell'ordine giusto per rimettere insieme la parola: più sono lunghe, più punti valgono, e più sei veloce, più ne fai. Una parola sbagliata ti costa 3 secondi, se salti ne perdi 5. Hai 75 secondi.",
    premio: "godo",
    nomePremio: "Maglione GODO",
    durataMax: 80,
    gioco: parole,
  },
  {
    n: 13,
    nome: "Il gomitolo",
    indizio: "Lana da toccare.",
    storia:
      "Il gomitolo della nonna è scappato in un labirinto di feltro e deve tornare nel suo cesto! Tieni il dito sullo schermo: il gomitolo ti segue come tirato da un filo, ma i muri lo fermano. Il filo però si ritira sempre, anche quando stai fermo: se la sua coda raggiunge il gomitolo, hai perso! Ogni casella nuova lo allunga. Attento agli aghi: ti pungono e tagliano un pezzo di filo. Ogni labirinto è più grande e più pieno di aghi, e il filo si ritira sempre più in fretta.",
    premio: "trecce",
    nomePremio: "Maglione a trecce",
    durataMax: 200,
    gioco: gomitolo,
  },
  {
    n: 14,
    nome: "Il francobollo",
    indizio: "Un segreto in carta d'altri tempi.",
    storia:
      "Il francobollo di Natale più bello della collezione si è spezzato in tante tessere! Tocca le tessere accanto al buco per farle scorrere e rimettile in ordine, fino a ricomporre il disegno. Ogni francobollo è più grande del precedente. Hai due minuti: più sei veloce e meno mosse fai, più punti ricevi.",
    premio: "card_vintage",
    nomePremio: "Card vintage",
    durataMax: 125,
    gioco: francobollo,
  },
  {
    n: 15,
    nome: "Il conto dell'elfo",
    indizio: "Qualcosa da mettere sul naso, ma per i conti.",
    storia:
      "Al mercatino di Natale l'elfo cassiere ha perso la calcolatrice! Aiutalo con i conti lampo: tocca la risposta giusta tra quattro prima che finisca il tempo. Le domande diventano sempre più difficili e il tempo sempre meno. Hai tre cuori: una risposta sbagliata, o il tempo scaduto, te ne toglie uno e ti costa dei punti. Più sei veloce, più punti fai.",
    premio: "mezzaluna",
    nomePremio: "Occhiali a mezzaluna",
    durataMax: 95,
    gioco: conto,
  },
  {
    n: 16,
    nome: "Affetta il panettone",
    indizio: "Per chi ha sempre freddo alle orecchie.",
    storia:
      "In cucina gli elfi lanciano in aria panettoni e pandori: striscia il dito per affettarli al volo, più ne prendi con un colpo solo e più punti fai. Non lasciarli ricadere interi... e il carbone non si affetta, si evita.",
    premio: "paraorecchie",
    nomePremio: "Paraorecchie di pelo",
    durataMax: 50,
    gioco: panettone,
  },
  {
    n: 17,
    nome: "La renna saltatrice",
    indizio: "Qualcosa da mettere in testa, ma non un cappello.",
    storia:
      "Una renna si è persa e corre sui tetti per tornare alla slitta. Tocca lo schermo per farla saltare: comignoli, vuoti tra le case, pupazzi di neve altissimi (si saltano solo vicino alla cima del salto) e palle di neve che rotolano incontro. Attenti agli uccelli che volano bassi: quelli non si saltano, bisogna restare a terra! Più va lontano, più punti fai, e le campanelle in cima ai comignoli valgono qualcosa in più. Corre sempre più veloce, e un solo errore la fa finire nella neve.",
    premio: "corna",
    nomePremio: "Cerchietto con le corna di renna",
    durataMax: 600,
    gioco: renna,
    formatta: (p) => [`${p} m`, ""],
  },
  {
    n: 18,
    nome: "Calzini spaiati",
    indizio: "Qualcosa che si accende quando meno te lo aspetti.",
    storia:
      "La lavatrice degli elfi ha mescolato tutti i calzini della Vigilia. Girane due alla volta e rimetti insieme le coppie: se non sono uguali tornano giù, ricordati dov'erano. Ogni cesto finito ne porta uno più grande, con calzini sempre più simili, e qualche secondo in più. Hai un minuto.",
    premio: "lucine",
    nomePremio: "Maglione con le lucine",
    durataMax: 300,
    gioco: calzini,
  },
  {
    n: 19,
    nome: "Trova l'intruso",
    indizio: "Per chi trova ciò che non si vede.",
    storia:
      "Sull'albero c'è una pallina che non è come le altre: un pelo più chiara, o un pelo più scura. Trovala e toccala. Ogni volta le palline aumentano e l'intrusa si mimetizza meglio. Hai un minuto, e ogni tocco sbagliato ti costa 3 secondi.",
    premio: "detective",
    nomePremio: "Cappello da detective",
    durataMax: 65,
    gioco: intruso,
  },
  {
    n: 20,
    nome: "Il puntale",
    indizio: "La tua toppa brillerà.",
    storia:
      "Manca solo la stella in cima all'albero, ma l'albero non sta fermo un attimo. Tieni premuto per caricare il lancio (la carica sale e poi riscende), poi lascia: la stella vola dritta in su e deve arrivare alla cima proprio quando le passa sopra. Se la lanci troppo in alto, ricadendo può ancora infilarsi sulla punta (ma vale meno). Più è centrata, più punti fa. Hai 10 lanci, e ogni albero ondeggia più del precedente.",
    premio: "cornice_lucine",
    nomePremio: "Cornice di lucine",
    durataMax: 120,
    gioco: puntale,
  },
];

// BOZZE da provare in sala prove: non stanno nel calendario, non hanno regole nel database e non contano in NUMERO_GIOCHI.
export const GIOCHI_BOZZE: InfoGioco[] = [
  {
    n: 26,
    nome: "Pandoom",
    sigla: { logo: "PANDOOM", sotto: "Gira anche qui" },
    indizio: "Gira proprio dappertutto.",
    storia:
      "Il laboratorio di Babbo Natale è stato invaso! La levetta a sinistra ti muove, quella a destra gira la visuale e sopra c'è il tasto per tirare palle di neve: omini di zenzero, pacchi che mordono e pupazzi che lanciano carbone (per loro servono due colpi). La cioccolata calda ridà un cuore, i mucchi di neve ridanno le palle. Hai un minuto e cinque cuori.",
    premio: "cowboy",
    nomePremio: "Cappello da cowboy",
    durataMax: 65,
    gioco: polo,
  },
];

// Qualsiasi gioco dal suo numero nel database (numero = giorno del calendario; le bozze NON si trovano da qui)
export const infoGioco = (n: number) => [...GIOCHI, ...GIOCHI_NUOVI].find((g) => g.n === n);

// Luci arcobaleno: si ricevono con la 7ª vittoria (1° posto, anche a pari merito) in giochi qualsiasi, in un solo gruppo (il numero sta anche nel database: riscuoti_doni)
export const VITTORIE_ARCOBALENO = 7;
export const TENTATIVI = 3;

// Gli stessi controlli di private.regole_gioco (per i test con Node)
export const REGOLE_SERVER: Record<number, { durataMin: number; durataMax: number; scoreMax: number; puntiAlSecondo: number }> = {
  21: { durataMin: 1, durataMax: 50, scoreMax: 8000, puntiAlSecondo: 260 },
  22: { durataMin: 2, durataMax: 600, scoreMax: 12000, puntiAlSecondo: 60 },
  23: { durataMin: 2, durataMax: 600, scoreMax: 6000, puntiAlSecondo: 25 },
  24: { durataMin: 3, durataMax: 300, scoreMax: 3000000, puntiAlSecondo: 15000 }, // regali × 10000 + metri
  25: { durataMin: 5, durataMax: 65, scoreMax: 6000, puntiAlSecondo: 160 },
  1: { durataMin: 3, durataMax: 95, scoreMax: 45000, puntiAlSecondo: 600 }, // i bot arrivano a ~27000 e ~300 punti/s
  2: { durataMin: 3, durataMax: 65, scoreMax: 3000, puntiAlSecondo: 80 },
  3: { durataMin: 3, durataMax: 205, scoreMax: 2400, puntiAlSecondo: 200 },
  4: { durataMin: 3, durataMax: 125, scoreMax: 2600, puntiAlSecondo: 300 },
  5: { durataMin: 3, durataMax: 65, scoreMax: 14000, puntiAlSecondo: 300 },
  6: { durataMin: 5, durataMax: 135, scoreMax: 2500, puntiAlSecondo: 120 },
  7: { durataMin: 2, durataMax: 105, scoreMax: 1500, puntiAlSecondo: 30 },
  8: { durataMin: 3, durataMax: 105, scoreMax: 5000, puntiAlSecondo: 70 },
  9: { durataMin: 3, durataMax: 185, scoreMax: 6000, puntiAlSecondo: 60 },
  10: { durataMin: 4, durataMax: 125, scoreMax: 4000, puntiAlSecondo: 90 },
  11: { durataMin: 3, durataMax: 85, scoreMax: 5000, puntiAlSecondo: 90 },
  12: { durataMin: 3, durataMax: 80, scoreMax: 2500, puntiAlSecondo: 80 },
  13: { durataMin: 4, durataMax: 200, scoreMax: 12000, puntiAlSecondo: 200 },
  14: { durataMin: 5, durataMax: 125, scoreMax: 3500, puntiAlSecondo: 90 },
  15: { durataMin: 3, durataMax: 95, scoreMax: 3000, puntiAlSecondo: 90 },
  // blocco E (giochi 16-20): da scrivere in private.regole_gioco con la migrazione F8
  16: { durataMin: 1, durataMax: 50, scoreMax: 4000, puntiAlSecondo: 80 },
  17: { durataMin: 2, durataMax: 600, scoreMax: 15000, puntiAlSecondo: 30 },
  18: { durataMin: 2, durataMax: 300, scoreMax: 15000, puntiAlSecondo: 150 },
  19: { durataMin: 1, durataMax: 65, scoreMax: 5000, puntiAlSecondo: 100 },
  20: { durataMin: 8, durataMax: 120, scoreMax: 2000, puntiAlSecondo: 200 },
};

// Il punteggio da mostrare: [grande, piccolo] (es. gioco 4 → ["🎁 3", "145 m"])
export function testoPunti(n: number, punteggio: number): [string, string] {
  return infoGioco(n)?.formatta?.(punteggio) ?? [String(punteggio), ""];
}

// Il numero dei giochi è scritto anche in avvento.ts (per le pagine che non devono caricare i giochi): devono coincidere
if (GIOCHI.length + GIOCHI_NUOVI.length !== NUMERO_GIOCHI) throw new Error("GIOCHI e NUMERO_GIOCHI (avvento.ts) non coincidono");
