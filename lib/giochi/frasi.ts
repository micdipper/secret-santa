// Le scritte sotto un giorno passato del calendario: chi ha vinto e come lo dice.
// Tre tipi, secondo come è andata A CHI GUARDA:
//  - vinto: ha vinto lui → frasi di vittoria;
//  - perso: ha giocato ma ha vinto un altro → frasi con la derisione;
//  - neutro: non ha giocato (o non si sa) → solo "ha vinto Nome".
// La frase si sceglie dal numero del gioco, così per lo stesso gioco è sempre la stessa (non cambia ricaricando).
// "*" al posto della vocale finale come nel resto del sito (rispetta chi è donna e chi uomo).
export type Esito = "vinto" | "perso" | "neutro";

const NEUTRE = ["ha vinto {nome}", "{nome} ha vinto", "vittoria di {nome}"];

const DERISIONE = [
  "ha vinto {nome}",
  "{nome} ti ha umiliat*",
  "{nome} non sa cos'è la pietà 😭",
  "{nome} non conosce le buone maniere",
  "{nome} ha scelto la guerra",
  "{nome} ti ha praticamente dato del fallit*",
  "{nome} ti ha stracciat*",
  "{nome} è fuori controllo",
  "{nome} non si è regolat*",
  "{nome} sicuramente non ha perso",
  "hai perso, che schifo",
  "sicuramente non hai vinto",
  "oltre alla dignità hai perso qualcos'altro",
  "succede anche ai migliori, figurati a te",
  "{nome} vi ha stracciato",
  "{nome} ti ha fatto a fette",
];

const VITTORIA = [
  "hai vinto!",
  "dovevi vincere, non umiliarli 😭",
  "non conosci la pietà 😭",
  "hai scelto la guerra",
  "sei fuori controllo",
  "non ti sei regolat*",
  "sicuramente non hai perso",
  "hai stracciato tutti",
  "che soddisfazione",
  "nessuna pietà, e hai fatto bene",
];

// Frasi che parlano del gioco giocato (chiave = nome del gioco). Vinto = per chi ha vinto; perso = per chi ha perso.
const DEL_GIOCO: Record<string, { vinto: string[]; perso: string[] }> = {
  "Il barattolo delle palline": { vinto: ["le palline si sono fuse per te", "barattolo pieno, ego pure"], perso: ["{nome} ha fuso le palline e te", "il tuo barattolo è traboccato, come la tua rabbia"] },
  "La tombola": { vinto: ["tombola! e senza barare", "hai segnato più veloce del banco"], perso: ["{nome} ha fatto tombola sulla tua dignità", "i numeri li hai sentiti, ma da lontano"] },
  "Il vetro appannato": { vinto: ["hai visto tutto, chiaro e netto", "vetro pulito, coscienza sporca"], perso: ["{nome} ci vedeva meglio di te", "tu strofinavi, {nome} vinceva"] },
  "Biscotti allo zenzero": { vinto: ["glassa perfetta, mano ferma", "contorno impeccabile, nessuna pietà"], perso: ["{nome} ha glassato bene, tu hai fatto un disastro", "la tua glassa è uscita dal biscotto, come la tua dignità"] },
  "Dolcetti in fila": { vinto: ["tre in fila: che gusto", "hai allineato tutto, tranne la pietà"], perso: ["{nome} ti ha lasciato a dolcetti secchi", "i tuoi dolcetti non si sono allineati nemmeno per sbaglio"] },
  "Le tre tazze": { vinto: ["il marshmallow non ti è sfuggito", "occhio di falco, tazza di ferro"], perso: ["{nome} ha trovato il marshmallow, tu la figuraccia", "hai scelto la tazza sbagliata, come nella vita"] },
  "Il trenino": { vinto: ["il tuo trenino non si ferma più", "capotreno per un giorno"], perso: ["il tuo trenino è deragliato, quello di {nome} no", "{nome} ti ha lasciato in stazione"] },
  "Il vassoio dell'elfo": { vinto: ["equilibrio perfetto, nemmeno un biscotto perso", "mani d'elfo, nervi d'acciaio"], perso: ["i tuoi biscotti sono a terra, {nome} ha mangiato", "{nome} reggeva il vassoio, tu a malapena la sconfitta"] },
  "Rompi il ghiaccio": { vinto: ["hai rotto il ghiaccio e pure gli avversari", "ghiaccio in frantumi, tutti zitti"], perso: ["{nome} ha rotto il ghiaccio, a te hanno rotto l'orgoglio", "il ghiaccio resta intero, la tua dignità no"] },
  "Luci sull'albero": { vinto: ["hai acceso tutto, tu sì che brilli", "nessun filo incrociato, nessuna pietà"], perso: ["{nome} ha acceso l'albero, tu hai fatto corto", "le tue luci si sono spente al momento sbagliato"] },
  "Pacchi sul nastro": { vinto: ["hai smistato tutto senza fiatare", "nastro trasportatore, nervi trasportati"], perso: ["{nome} smistava, tu ti perdevi i pacchi", "hai mandato i regali nel sacco sbagliato, come sempre"] },
  "Parole ricamate": { vinto: ["hai ricomposto tutto, che ricamo", "più lettere che dignità, ma hai vinto"], perso: ["{nome} sapeva le parole, tu solo imprecare", "lettere in disordine, esattamente come te"] },
  "Il gomitolo": { vinto: ["il gomitolo non ha toccato un ago", "sei un gomitolo di talento"], perso: ["il tuo gomitolo si è bucato, quello di {nome} no", "{nome} ha filato liscio, tu ti sei ingarbugliato"] },
  "Il francobollo": { vinto: ["tutto al suo posto, tranne gli avversari", "puzzle chiuso, caso chiuso"], perso: ["{nome} ha chiuso il puzzle, tu solo la bocca", "ti mancava un pezzo: l'abilità"] },
  "Il conto dell'elfo": { vinto: ["i conti tornano, e pure i complimenti", "calcolatrice umana"], perso: ["{nome} sa contare, tu un po' meno", "i tuoi conti non tornano, i suoi sì"] },
  "Affetta il panettone": { vinto: ["hai affettato tutto, tranne il carbone", "lama d'oro, cuore di panettone"], perso: ["{nome} ha affettato, tu hai tagliato corto", "il panettone si è difeso meglio di te"] },
  "La renna saltatrice": { vinto: ["salto dopo salto, sei un mito", "nessun comignolo ti ha fermato"], perso: ["la tua renna è caduta, quella di {nome} vola", "{nome} saltava, tu inciampavi"] },
  "Calzini spaiati": { vinto: ["tutte le coppie al loro posto, che memoria", "mai un calzino spaiato nella tua vita"], perso: ["{nome} ricorda tutto, tu quasi niente", "tu e i calzini: sempre spaiati"] },
  "Trova l'intruso": { vinto: ["l'intruso non ti è sfuggito", "occhio da lince"], perso: ["l'intruso eri tu", "{nome} vedeva tutto, tu solo palline"] },
  "Il puntale": { vinto: ["stella in cima, e tu sul podio", "mira da campione"], perso: ["{nome} ha centrato la cima, tu l'albero accanto", "la tua stella è caduta, come la tua reputazione"] },
  "Palline al volo": { vinto: ["tutte al volo, senza un graffio", "hai preso più palline che occasioni di perdere"], perso: ["{nome} ha preso le palline, tu solo il carbone", "le palline le hai prese al volo, ma quelle sbagliate"] },
  "Campanelli": { vinto: ["orecchio assoluto, vittoria assoluta", "la melodia la sapevi solo tu"], perso: ["{nome} suonava, tu stonavi", "hai sbagliato nota, ma soprattutto gioco"] },
  "Impila i regali": { vinto: ["una torre di regali e di meriti", "hai impilato tutto, perfino gli avversari"], perso: ["la tua torre è crollata, quella di {nome} no", "{nome} impilava, tu rovesciavi"] },
  "Slitta slalom": { vinto: ["nessun abete ti ha fermato", "slalom da medaglia"], perso: ["la tua slitta ha incontrato un abete, {nome} la vittoria", "{nome} ha fatto lo slalom, tu il frontale"] },
  Pandoom: { vinto: ["hai ripulito il Polo a palle di neve", "gira anche qui, e vinci pure"], perso: ["{nome} ha salvato il Natale, tu la tappezzeria", "un omino di zenzero ride ancora di te, {nome} no"] },
};

// Il numero decide in modo fisso quale frase esce (non cambia ricaricando); circa 2 volte su 3 una che parla del gioco, se ce n'è.
// "Anna", "Anna e Marco", "Anna, Marco e Sara"
export function unisciNomi(nomi: string[]): string {
  return nomi.length <= 1 ? (nomi[0] ?? "") : `${nomi.slice(0, -1).join(", ")} e ${nomi[nomi.length - 1]}`;
}

export function fraseVincitore(esito: Esito, n: number, nome: string | null, gioco?: string): string {
  if (!nome) return "nessun vincitore";
  const primo = nome.split(" ")[0];
  const proprie = gioco && esito !== "neutro" ? DEL_GIOCO[gioco]?.[esito] : undefined;
  const lista = proprie && (n * 5 + 1) % 3 !== 0 ? proprie : esito === "vinto" ? VITTORIA : esito === "perso" ? DERISIONE : NEUTRE;
  return lista[(n * 7 + 3) % lista.length].replaceAll("{nome}", primo);
}
