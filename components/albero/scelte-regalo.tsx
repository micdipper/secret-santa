"use client";

// Le scelte che si ripetono: «A chi?» (una fila di avatar) e «Chi lo manda?» (anonimo o con la mia firma, due tessere
// illustrate). Le usano «Fai un regalo» e «Una lettera sull'albero»: stesso stile e stesse interazioni, in quest'ultima
// con la versione compatta della firma.
import type { ReactNode } from "react";
import { ToppaAvatar, type Look } from "@/components/avatar";
import { STOFFE } from "@/lib/parole";

// Chi si vede nelle scelte: il nome e il SUO personaggio (quello del profilo, sfondo oro compreso), mai uno inventato dal nome
export type Volto = { nome: string; look: Look | null };

export const NASCONDI_SCROLL = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

// A chi? Una fila di toppe con il nome sotto; la scelta ha il bordo vermiglio. Le estremità sfumano.
export function ADestinatario({ persone, per, onScegli, etichetta = "A chi" }: { persone: Volto[]; per: string | null; onScegli: (nome: string) => void; etichetta?: string }) {
  return (
    <div role="radiogroup" aria-label={etichetta} className={`sfuma-o -mx-6 flex gap-3 overflow-x-auto px-6 pt-1 pb-3 ${NASCONDI_SCROLL}`}>
      {persone.map(({ nome: n, look }) => (
        <button key={n} type="button" role="radio" aria-checked={per === n} onClick={() => onScegli(n)} className="flex w-[72px] flex-none flex-col items-center gap-2 text-[14px] text-inchiostro">
          <span className={`cliccabile rounded-full ${per === n ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}><ToppaAvatar look={look} dimensione={56} nome={n} /></span>
          <span className={per === n ? "font-semibold text-vermiglio-scuro" : ""}>{n}</span>
        </button>
      ))}
    </div>
  );
}

// L'anonimo, illustrato: Babbo Natale in incognito (cappello, occhiali scuri, barba finta) su una toppa blu notte.
export function Incognito({ dim = 72 }: { dim?: number }) {
  return (
    <svg viewBox="0 0 72 72" width={dim} height={dim} aria-hidden="true">
      <circle cx="36" cy="36" r="34" fill={STOFFE.notte.fondo} />
      <circle cx="36" cy="36" r="30.5" fill="none" stroke="#f3e8cf" strokeOpacity=".55" strokeWidth="1.6" strokeDasharray="4 3.5" />
      <path d="M20 54q16 10 32 0l-3-14H23z" fill="#f3e8cf" />
      <circle cx="36" cy="38" r="14" fill="#e8bd96" />
      <path d="M22.5 34Q36 2 52 30L50 36H23z" fill="#e5481e" />
      <rect x="21" y="31" width="30" height="7.5" rx="3.7" fill="#f3e8cf" />
      <circle cx="53" cy="24" r="4.4" fill="#f3e8cf" />
      <rect x="25" y="39.5" width="9.4" height="6.2" rx="3" fill="#1c241d" />
      <rect x="37.6" y="39.5" width="9.4" height="6.2" rx="3" fill="#1c241d" />
      <path d="M34.4 42h3.2" stroke="#1c241d" strokeWidth="1.6" />
      <path d="M27 41.2l3 0M39.6 41.2l3 0" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M26 50q10-5 20 0q-3 6-10 6t-10-6z" fill="#fffdf6" stroke="#cdb48a" strokeWidth=".8" />
    </svg>
  );
}

function Tessera({ scelta, onClick, titolo, nota, compatta, children }: { scelta: boolean; onClick: () => void; titolo: string; nota: string; compatta: boolean; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={scelta} onClick={onClick} className={`cliccabile stoffa-chiara flex flex-col items-center rounded-[20px] text-inchiostro ${compatta ? "gap-2 px-2 py-3" : "gap-2 px-2 pt-4 pb-3"} ${scelta ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}>
      <span className="flex items-center justify-center" style={{ height: compatta ? 48 : 72 }}>{children}</span>
      <span className="font-titolo text-[18px] leading-tight text-abete">{titolo}</span>
      {!compatta && <span className="text-[14px] leading-snug text-inchiostro/75">{nota}</span>}
    </button>
  );
}

// Anonimo o con la mia firma: due tessere illustrate (una sola scelta)
export function SceltaFirma({ firmo, onCambia, io, compatta = false }: { firmo: boolean; onCambia: (firmo: boolean) => void; io: Volto; compatta?: boolean }) {
  const dim = compatta ? 48 : 72;
  return (
    <div role="radiogroup" aria-label="Chi lo manda" className="grid grid-cols-2 gap-3">
      <Tessera scelta={!firmo} onClick={() => onCambia(false)} titolo="Anonimo" nota="Non saprà chi sei" compatta={compatta}><Incognito dim={dim} /></Tessera>
      <Tessera scelta={firmo} onClick={() => onCambia(true)} titolo="Con la mia firma" nota="Vedrà che sei tu" compatta={compatta}><ToppaAvatar look={io.look} dimensione={dim} nome={io.nome} /></Tessera>
    </div>
  );
}
