"use client";

// L'immagine di un dono nei pop-up ("Hai ricevuto un dono!" e annuncio del vincitore): il personaggio che lo indossa,
// oppure, per i doni che non si indossano (card, simbolo e parola in più), un disegno loro.
import { Avatar, lookConDono, type Look } from "@/components/avatar";
import { MiniCard, type StileCard } from "@/components/card-regalo";

const CARD: Record<string, StileCard> = { card_nordica: "nordica", card_vintage: "vintage", card_olografica: "olografica" };
export const DONI_NON_INDOSSABILI = [...Object.keys(CARD), "simbolo_extra", "parola_extra"];

export function ImmagineDono({ dono, look, dimensione = 128 }: { dono: string; look: Look | null; dimensione?: number }) {
  if (CARD[dono]) {
    return (
      <span className="mx-auto block" style={{ width: dimensione * 1.5 }}>
        <MiniCard stile={CARD[dono]} />
      </span>
    );
  }
  if (dono === "simbolo_extra" || dono === "parola_extra") {
    return (
      <span className="toppa mx-auto overflow-hidden" style={{ width: dimensione, height: dimensione }}>
        {dono === "simbolo_extra" ? (
          <svg viewBox="0 0 100 100" className="h-3/5 w-3/5" aria-hidden>
            {/* stelle a punto croce: un simbolo da ricamare */}
            <path d="M50 12l9 27 27 9-27 9-9 27-9-27-27-9 27-9z" fill="#e5481e" stroke="#a82d10" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        ) : (
          <span className="font-titolo text-vermiglio" style={{ fontSize: dimensione * 0.2 }}>
            parola
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="toppa mx-auto overflow-hidden" style={{ width: dimensione, height: dimensione }}>
      {look && <Avatar look={lookConDono(look, dono)} className="relative top-[8%] h-full w-full" titolo="Il tuo personaggio col dono" />}
    </span>
  );
}
