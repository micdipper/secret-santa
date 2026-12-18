"use client";

import { LOOK_BASE, ToppaAvatar, lookConDono } from "@/components/avatar";
import { DONI_NON_INDOSSABILI, ImmagineDono } from "@/components/dono";
import { FiguraVoce, voceDaChiave } from "@/components/albero/scatolone";

// Il disegno di una cosa dell'albero (pallina, luce, tinsel) dalla sua chiave: per le pagine che si costruiscono sul server
export function FiguraCosa({ chiave, dim = 40 }: { chiave: string; dim?: number }) {
  return <FiguraVoce v={voceDaChiave("x", chiave)} dim={dim} />;
}

// Il cerchio di un dono del personaggio, senza nome: il personaggio che lo indossa o, per card e simboli, il loro disegno
export function CerchioDono({ premio, dim = 72 }: { premio: string; dim?: number }) {
  if (DONI_NON_INDOSSABILI.includes(premio)) return <ImmagineDono dono={premio} look={null} dimensione={dim} />;
  return <ToppaAvatar look={lookConDono(LOOK_BASE, premio)} dimensione={dim} />;
}
