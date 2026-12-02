"use client";

// "Il tuo regalo è per…" con l'occhio: un tocco e la card si gira mostrando il retro senza nome
// (per quando la persona pescata è lì vicino), un altro tocco e torna. Il telefono ricorda come l'hai lasciata.
// Finché non si sa (prima del montaggio) la card resta invisibile: niente nome che lampeggia a chi l'aveva nascosto.
//
// Davanti e dietro hanno lo STESSO schema (richiesta di Marzia, 1/12): etichetta in alto a sinistra, toppa a sinistra e
// titolo (nome / "Top secret") sottolineato a destra, poi i contenuti (davanti i tasti, dietro il testo) e l'occhio
// sempre nello stesso punto, in basso al centro, su tutte e due le facce.
// Gli stili "nordica", "vintage" e "olografica" sono BOZZE (sala prova `/prove/doni-bozze`): il sito usa solo "classica".

import { motion } from "framer-motion";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Scribble } from "@/components/carta";
import { Icone, TastoTondo, TitoloRiquadro } from "@/components/ui";
import { leggi, scrivi } from "@/lib/memoria";
import { useRiduciMovimento } from "@/lib/movimento";
import { suoni } from "@/lib/suoni";

export type StileCard = "classica" | "nordica" | "vintage" | "olografica";

// Fasce a maglia nordica (stelle a 8 punte e rombi) come sfondo ripetuto
const FASCIA_NORDICA = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='18'><rect width='32' height='18' fill='#c0361a'/><path d='M8 2l1.5 5 5-1.5-3 4.2 3 4.2-5-1.5L8 16l-1.5-4.9-5 1.5 3-4.2-3-4.2 5 1.5z' fill='#f3e8cf'/><path d='M24 3l4.2 6-4.2 6-4.2-6z' fill='#2c4a32'/></svg>`,
)}")`;
const PUNTO_DENTELLO = "radial-gradient(circle, #1e3826 4.4px, transparent 4.9px)";

function Decori({ stile }: { stile: StileCard }) {
  if (stile === "nordica")
    return (
      <>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[18px]" style={{ backgroundImage: FASCIA_NORDICA, backgroundRepeat: "repeat-x" }} />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[18px]" style={{ backgroundImage: FASCIA_NORDICA, backgroundRepeat: "repeat-x" }} />
        <span aria-hidden className="pointer-events-none absolute inset-x-3 top-[26px] bottom-[26px] rounded-[16px] border-[1.5px] border-dashed border-[rgb(243_232_207_/_0.4)]" />
      </>
    );
  if (stile === "vintage")
    return (
      <>
        {/* dentellatura da francobollo e doppia cornice */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 -top-[6px] h-[13px]" style={{ backgroundImage: PUNTO_DENTELLO, backgroundSize: "13px 13px", backgroundRepeat: "repeat-x" }} />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-[6px] h-[13px]" style={{ backgroundImage: PUNTO_DENTELLO, backgroundSize: "13px 13px", backgroundRepeat: "repeat-x" }} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-[6px] w-[13px]" style={{ backgroundImage: PUNTO_DENTELLO, backgroundSize: "13px 13px", backgroundRepeat: "repeat-y" }} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 -right-[6px] w-[13px]" style={{ backgroundImage: PUNTO_DENTELLO, backgroundSize: "13px 13px", backgroundRepeat: "repeat-y" }} />
        <span aria-hidden className="pointer-events-none absolute inset-[11px] border border-[#8a6a3a]" />
        <span aria-hidden className="pointer-events-none absolute inset-[15px] border border-[#b9442b]/80" />
      </>
    );
  if (stile === "olografica")
    return (
      <>
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(115deg, transparent 28%, rgba(255,255,255,.65) 45%, rgba(255,255,255,.1) 54%, transparent 66%)" }} />
        {[[8, 10, 14], [86, 6, 11], [92, 52, 13], [5, 70, 10], [60, 92, 12], [30, 4, 9]].map(([x, y, d], i) => (
          <svg key={i} aria-hidden className="pointer-events-none absolute" style={{ left: `${x}%`, top: `${y}%`, width: d, height: d }} viewBox="0 0 10 10">
            <path d="M5 0l1.2 3.8L10 5 6.2 6.2 5 10 3.8 6.2 0 5l3.8-1.2z" fill="#fff" opacity=".95" />
          </svg>
        ))}
      </>
    );
  return null;
}

// Il guscio di una faccia: classica = feltro di sempre; le altre sono bozze
function stileFaccia(stile: StileCard): { className: string; style: CSSProperties } {
  const comune = "relative flex flex-col overflow-hidden [grid-area:1/1] [backface-visibility:hidden] ";
  if (stile === "nordica")
    return { className: comune + "rounded-[28px] px-6 pt-10 pb-10", style: { background: "#2c4a32", color: "#f6edd6", boxShadow: "0 5px 0 #1e3826", ["--titolo-card" as string]: "#f6edd6" } };
  if (stile === "vintage")
    return { className: comune + "rounded-[6px] px-7 pt-9 pb-9", style: { background: "#efe2bf", color: "#3a2415", boxShadow: "0 5px 0 #b7a26f", ["--titolo-card" as string]: "#3a2415" } };
  if (stile === "olografica")
    return {
      className: comune + "rounded-[28px] p-6",
      style: {
        background: "conic-gradient(from 210deg at 30% 20%, #ff9bd2, #8fd0ff, #b8a2ff, #ffe27a, #8dffc9, #ff9bd2)",
        color: "#1d2350",
        boxShadow: "0 5px 0 rgba(60,40,120,.45), inset 0 0 0 3px rgba(255,255,255,.55)",
        ["--titolo-card" as string]: "#1d2350",
      },
    };
  return { className: comune + "feltro p-6", style: {} };
}

export function CardRegalo({
  groupId,
  stile = "classica",
  forza,
  etichetta = "Il tuo regalo è per",
  timbro,
  toppa,
  titolo,
  azioni,
}: {
  groupId: string;
  stile?: StileCard;
  forza?: "fronte" | "retro"; // solo per le bozze: mostra una faccia fissa
  etichetta?: string;
  timbro?: ReactNode;
  toppa: ReactNode;
  titolo: ReactNode; // il nome (già con la sottolineatura)
  azioni: ReactNode;
}) {
  const chiave = `card-nascosta:${groupId}`;
  const [nascosta, setNascosta] = useState<boolean | null>(null);
  const riduci = useRiduciMovimento();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la memoria è solo nel telefono
    setNascosta(forza ? forza === "retro" : leggi(chiave, false));
  }, [chiave, forza]);

  const gira = () => {
    if (forza) return;
    const nuova = !nascosta;
    setNascosta(nuova);
    scrivi(chiave, nuova);
    suoni.carta();
  };

  // l'occhio sta in basso al centro, identico su tutte e due le facce
  const occhio = (
    <div className="mt-auto flex justify-center pt-5">
      <TastoTondo etichetta={nascosta ? "Mostra il nome" : "Nascondi il nome"} icona={nascosta ? Icone.occhio : Icone.occhioChiuso} onClick={gira} />
    </div>
  );
  const { className, style } = stileFaccia(stile);
  const testaTitolo = "[&_h2]:!text-[color:var(--titolo-card,var(--color-abete))]";

  return (
    <div className={`mt-6 [perspective:1200px] ${nascosta === null ? "invisible" : ""}`}>
      <motion.div
        className="grid [transform-style:preserve-3d]"
        initial={false}
        animate={{ rotateY: nascosta ? 180 : 0 }}
        transition={riduci || forza ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 17 }}
      >
        {/* davanti: il nome */}
        <div className={`${className} ${testaTitolo} ${nascosta ? "pointer-events-none" : ""}`} style={style} aria-hidden={!!nascosta}>
          <Decori stile={stile} />
          <div className="relative flex flex-1 flex-col">
            {timbro}
            <p className="text-sm opacity-70">{etichetta}</p>
            <div className="mt-3 flex items-center gap-4 pr-12">
              {toppa}
              <TitoloRiquadro>{titolo}</TitoloRiquadro>
            </div>
            <div className="mt-4">{azioni}</div>
            {occhio}
          </div>
        </div>
        {/* dietro: niente nome, stesso schema */}
        <div className={`${className} ${testaTitolo} [transform:rotateY(180deg)] ${nascosta ? "" : "pointer-events-none"}`} style={style} aria-hidden={!nascosta}>
          <Decori stile={stile} />
          <div className="relative flex flex-1 flex-col">
            <p className="text-sm opacity-70">{etichetta}</p>
            <div className="mt-3 flex items-center gap-4 pr-12">
              <span className="toppa size-14 shrink-0 font-titolo text-[34px] leading-none text-vermiglio" aria-hidden>
                {/* il punto interrogativo di Basteleur sta un po' in alto: lo abbasso per centrarlo nel cerchio */}
                <span className="translate-y-[0.06em]">?</span>
              </span>
              <TitoloRiquadro>
                <Scribble tipo="sottolineato">Top secret</Scribble>
              </TitoloRiquadro>
            </div>
            <p className="mt-4 max-w-[17rem] text-[15px] opacity-85">Nome nascosto. Tocca l&apos;occhio quando nessuno guarda.</p>
            {occhio}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// Anteprima piccola di una card (per scegliere lo stile nel guardaroba)
export function MiniCard({ stile }: { stile: StileCard }) {
  const { style } = stileFaccia(stile);
  const barra = "h-1.5 rounded-full bg-current opacity-40";
  return (
    <div className={`relative overflow-hidden ${stile === "vintage" ? "rounded-[4px]" : "rounded-[14px]"} ${stile === "classica" ? "feltro" : ""}`} style={{ ...style, width: "100%", aspectRatio: "16 / 10" }}>
      <Decori stile={stile} />
      <div className="relative flex h-full flex-col justify-center gap-1.5 px-3">
        <span className={`${barra} w-1/3`} />
        <span className="flex items-center gap-1.5">
          <span className="size-3.5 rounded-full bg-current opacity-30" />
          <span className="h-2 w-1/2 rounded-full bg-current opacity-70" />
        </span>
        <span className={`${barra} w-2/3`} />
      </div>
    </div>
  );
}
