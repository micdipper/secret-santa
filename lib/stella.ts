// La stella luminosa: testi della scena finale e foto da condividere (tutto qui, così si prova senza il browser).
export type Stella = { pronta: boolean; member_id: string | null; somma: number | null };

export const titoloStella = (nome: string | null) => (nome ? `La stella luminosa va a ${nome}!` : "La stella luminosa è di tutti!");
export const motivoStella = (nome: string | null) =>
  nome
    ? "Ha giocato a tutti i giochi e ha fatto la strada più lunga per arrivare in cima: la stella è sua."
    : "Nessuno ha giocato a tutti i giochi, così la stella brilla per tutto il gruppo.";

/** Spezza un testo in righe lunghe al massimo `max` caratteri (per scriverlo sulla foto). */
export function righe(testo: string, max: number): string[] {
  const out: string[] = [];
  let riga = "";
  for (const parola of testo.split(/\s+/).filter(Boolean)) {
    if (riga && (riga + " " + parola).length > max) {
      out.push(riga);
      riga = parola;
    } else riga = riga ? `${riga} ${parola}` : parola;
  }
  if (riga) out.push(riga);
  return out;
}

/** Disegna la foto da condividere (1080×1350) e la dà come file PNG. */
export async function fotoStella(nomeGruppo: string, nome: string | null): Promise<Blob | null> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext("2d");
  if (!x) return null;
  const sfondo = x.createLinearGradient(0, 0, 0, 1350);
  sfondo.addColorStop(0, "#0d1a11");
  sfondo.addColorStop(1, "#24402c");
  x.fillStyle = sfondo;
  x.fillRect(0, 0, 1080, 1350);
  const alone = x.createRadialGradient(540, 470, 20, 540, 470, 420);
  alone.addColorStop(0, "rgba(255,212,90,0.75)");
  alone.addColorStop(1, "rgba(255,212,90,0)");
  x.fillStyle = alone;
  x.fillRect(0, 0, 1080, 1000);
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 2 === 0 ? 260 : 110;
    x[i ? "lineTo" : "moveTo"](540 + Math.cos(a) * r, 470 + Math.sin(a) * r);
  }
  x.closePath();
  x.fillStyle = "#ffd45a";
  x.strokeStyle = "#e9a81c";
  x.lineWidth = 10;
  x.fill();
  x.stroke();
  x.beginPath();
  x.arc(540, 470, 60, 0, 7);
  x.fillStyle = "#fff7c8";
  x.fill();
  x.textAlign = "center";
  x.fillStyle = "#f1e4c8";
  x.font = "700 64px sans-serif";
  righe(titoloStella(nome), 22).forEach((r, i) => x.fillText(r, 540, 880 + i * 78));
  x.font = "400 38px sans-serif";
  righe(motivoStella(nome), 38).forEach((r, i) => x.fillText(r, 540, 1090 + i * 52));
  x.fillStyle = "#ffd45a";
  x.font = "700 40px sans-serif";
  x.fillText(nomeGruppo, 540, 1280);
  return new Promise((ok) => c.toBlob((b) => ok(b), "image/png"));
}
