// Controllo APPROFONDITO della logica dei giochi con dei bot, senza browser (migliaia di partite, ~10 s):
//   node --experimental-strip-types test-e2e/giochi-logica.ts
// La versione veloce, che parte a ogni commit, è tests/unit/giochi-logica.test.ts (stessi bot: tests/unit/giochi-bot.ts).
import { GIOCHI, REGOLE_SERVER } from "../lib/giochi/elenco.ts";
import { MONDI, partita } from "../tests/unit/giochi-bot.ts";

const PARTITE = 1500;
let errori = 0;
const errore = (msg: string) => {
  errori++;
  if (errori < 20) console.log("  ✗", msg);
};

for (const info of GIOCHI) {
  const r = REGOLE_SERVER[info.n];
  const partite = info.n === 2 || info.n === 4 ? 400 : PARTITE; // i campanelli durano molto: meno partite
  const punti: number[] = [];
  const dettagli: Record<string, number[]> = { medio: [], forte: [] };
  const puntiBot: Record<string, number[]> = { medio: [], forte: [] };
  let maxPs = 0;
  for (let i = 0; i < partite; i++) {
    const seme = (i * 2654435761) >>> 0;
    const mondo = MONDI[i % MONDI.length];
    const bravura = i % 3 === 0 ? 1 : 0.4;
    const a = partita(info.n, seme, mondo, bravura);
    if (!a.finita) errore(`gioco ${info.n} seme ${seme}: non finisce`);
    const { punteggio, secondi } = a;
    if (!Number.isFinite(punteggio) || !Number.isInteger(punteggio) || punteggio < 0) errore(`gioco ${info.n} seme ${seme}: punteggio ${punteggio}`);
    if (punteggio > r.scoreMax) errore(`gioco ${info.n} seme ${seme}: ${punteggio} oltre il massimo ${r.scoreMax}`);
    if (punteggio > r.puntiAlSecondo * secondi + 100) errore(`gioco ${info.n} seme ${seme}: troppi punti al secondo (${punteggio} in ${secondi.toFixed(1)} s)`);
    if (secondi < r.durataMin && punteggio > 0) errore(`gioco ${info.n} seme ${seme}: dura ${secondi.toFixed(1)} s, sotto il minimo ${r.durataMin} (il server la annullerebbe)`);
    if (secondi > r.durataMax) errore(`gioco ${info.n} seme ${seme}: dura ${secondi.toFixed(1)} s, oltre ${r.durataMax}`);
    if (info.n === 4 && bravura === 1 && secondi < 200) errore(`gioco 4 seme ${seme}: il bot perfetto si schianta dopo ${secondi.toFixed(0)} s (percorso impossibile?)`);
    if (i < 30) {
      const b = partita(info.n, seme, mondo, bravura);
      if (b.punteggio !== a.punteggio || b.firma !== a.firma) errore(`gioco ${info.n} seme ${seme}: stesso seme, partita diversa`);
    }
    punti.push(punteggio);
    dettagli[bravura === 1 ? "forte" : "medio"].push(Math.round(secondi));
    puntiBot[bravura === 1 ? "forte" : "medio"].push(punteggio);
    maxPs = Math.max(maxPs, punteggio / Math.max(1, secondi));
  }
  punti.sort((a, b) => a - b);
  const mediana = punti[Math.floor(punti.length / 2)];
  // DETTAGLI=1: secondi di gioco e punti del bot medio e del fortissimo (mediana)
  const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  if (process.env.DETTAGLI) console.log(`  secondi: medio ${med(dettagli.medio)}, fortissimo ${med(dettagli.forte)} · punti: medio ${med(puntiBot.medio)}, fortissimo ${med(puntiBot.forte)}`);
  console.log(
    `gioco ${info.n} (${info.nome}): mediana ${mediana}, record ${punti.at(-1)} (limite ${r.scoreMax}), punti/s max ${maxPs.toFixed(0)} (limite ${r.puntiAlSecondo})`,
  );
}

console.log(errori ? `\n${errori} errori` : "\nTutto OK");
process.exit(errori ? 1 : 0);
