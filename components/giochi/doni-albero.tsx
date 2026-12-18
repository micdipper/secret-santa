"use client";

// Pezzi in comune dei doni dei mini giochi: il pop-up unico sta in components/giochi/annuncio.tsx.
// Ogni gioco chiuso a cui hai giocato ti dà delle cose per l'albero (e ai primi tre delle annaffiate bonus):
// ognuna è una scheda del pop-up, insieme al dono del personaggio e alle luci arcobaleno.
import { motion } from "framer-motion";
import { Goccia } from "@/components/albero/annaffia";
import { FiguraVoce, nomeVoce, voceDaChiave } from "@/components/albero/scatolone";

export type DonoAlbero = {
  gioco: number;
  posizione: number;
  oggetti: string[];
  bonus: number;
};
export type StatoAlbero = "bloccato" | "cresce" | "finito"; // piantina non ancora sbloccata · si annaffia · cresciuto

// Le luci arcobaleno (7ª vittoria) sono una scheda a parte; nel telefono si ricordano come gioco + 1000
export const ARCOBALENO = "l|arcobaleno";
export const SPECIALE = 1000;

export type SchedaAlbero = { tipo: "cosa"; chiave: string; nome: string } | { tipo: "bonus"; n: number; nome: string };

// le schede di un gioco: una per ogni cosa, e una per le annaffiate bonus (che ad albero già cresciuto non servono più)
export function schedeDi(d: DonoAlbero, stato: StatoAlbero): SchedaAlbero[] {
  const cose: SchedaAlbero[] = d.oggetti.filter((c) => c !== ARCOBALENO).map((c) => ({
    tipo: "cosa",
    chiave: c,
    nome: nomeVoce(voceDaChiave("x", c)),
  }));
  if (d.bonus > 0 && stato !== "finito")
    cose.push({
      tipo: "bonus",
      n: d.bonus,
      nome: d.bonus === 1 ? "Un'annaffiata bonus" : `${d.bonus} annaffiate bonus`,
    });
  return cose;
}

// Una riga breve sotto il nome del dono
export function notaAlbero(tipo: "cosa" | "bonus" | "arcobaleno", stato: StatoAlbero) {
  if (tipo === "bonus") return stato === "cresce" ? "Usale dopo le tue due di ogni giorno." : "Appena la piantina si sveglia, inizia ad annaffiarla.";
  return stato === "finito" ? "È nel tuo scatolone." : stato === "cresce" ? "Si appende a albero cresciuto." : "Fai crescere l'albero per addobbarlo.";
}

// La figura di una cosa dell'albero o delle annaffiate bonus (la stessa misura per tutte: scorrendo non si sposta niente)
export function FiguraAlbero({ chiave, bonus }: { chiave?: string; bonus?: number }) {
  return (
    <motion.span className="flex h-44 items-center justify-center" initial={{ scale: 0.5, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 11, delay: 0.15 }}>
      {chiave ? (
        <FiguraVoce v={voceDaChiave("x", chiave)} dim={128} />
      ) : (
        <span className="flex items-center justify-center gap-1">{Array.from({ length: Math.min(bonus ?? 1, 3) }, (_, i) => <Goccia key={i} oro dim={(bonus ?? 1) > 1 ? 56 : 88} />)}</span>
      )}
    </motion.span>
  );
}
