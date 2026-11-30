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

export function fraseVincitore(esito: Esito, n: number, nome: string | null): string {
  if (!nome) return "nessun vincitore";
  const primo = nome.split(" ")[0];
  const lista = esito === "vinto" ? VITTORIA : esito === "perso" ? DERISIONE : NEUTRE;
  return lista[(n * 7 + 3) % lista.length].replace("{nome}", primo);
}
