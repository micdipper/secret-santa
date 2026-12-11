"use client";

import type { ReactNode } from "react";
import {
  ACCESSORI,
  Avatar,
  CAPPELLI,
  CAPELLI_HIJAB,
  COLORI_CAPELLI,
  COLORI_VELO,
  MAGLIONE_GODO,
  MAGLIONE_LUCINE,
  MAGLIONE_NATALE,
  MAGLIONE_TRECCE,
  MAGLIONE_ZENZERO,
  NOMI_CARD,
  MAGLIONI,
  NOMI_BARBA,
  NOMI_CAPELLI,
  ordinaTagli,
  NOMI_CUCITURE,
  premioCucitura,
  prossimoOrecchini,
  NOMI_OCCHIALI,
  NOMI_ORECCHINI,
  OCCHIALI_VELOCI,
  PELLI,
  PREMI_BARBE,
  PREMI_CARD,
  PREMI_COLORI,
  PREMI_MAGLIONI,
  PREMI_TAGLI,
  SFONDO_ORO,
  ToppaAvatar,
  type Look,
} from "@/components/avatar";
import { MiniCard, type StileCard } from "@/components/card-regalo";
import { Feltro, TitoloRiquadro } from "@/components/ui";

/*
  Le scelte del personaggio. Usato in due posti:
  - pagina "Il tuo personaggio" (ogni parte nel suo riquadro, con i premi sbloccati);
  - "Crea un gruppo", dentro il riquadro "Tu" (parti una sotto l'altra).
  I doni stanno nella categoria a cui appartengono (tagli, colori, barba, occhiali, copricapo, maglione, cuciture, card)
  e si riconoscono dal simbolo ✦: compaiono SOLO quando sono stati ricevuti.
  Ogni scelta tiene il suo numero (i), anche quando quelle prima sono nascoste.
*/
const visibili = <T,>(lista: T[], premi: Record<number, string>, sbloccati: string[]) =>
  lista.flatMap((v, i) => (premi[i] && !sbloccati.includes(premi[i]) ? [] : [{ v, i }]));

// Nomi corti dei doni indossabili, per le tessere dell'editor
const NOME_BREVE: Record<string, string> = {
  sciarpa: "Lupetto grigio da restituire",
  occhiali: "Occhiali veloci",
  occhiali_olo: "Veloci olografici",
  mezzaluna: "Mezzaluna",
  cowboy: "Cowboy",
  natale: "Di Natale",
  paraorecchie: "Paraorecchie",
  corna: "Corna di renna",
  capotreno: "Capotreno",
  regalo: "Regalo",
  detective: "Detective",
};

type Voce = { chiave: string; nome: string; look: Look; scelta: boolean; dono?: boolean; spento?: boolean; onScegli: () => void };

export function EditorPersonaggio({
  look,
  sbloccati,
  onCambia,
  riquadri = false,
}: {
  look: Look;
  sbloccati: string[];
  onCambia: (campi: Partial<Look>) => void;
  riquadri?: boolean;
}) {
  // i tagli premio sempre in fondo (anche se i tagli nuovi hanno un numero più alto)
  const tagli = ordinaTagli(visibili(NOMI_CAPELLI, PREMI_TAGLI, sbloccati));
  const colori = visibili(COLORI_CAPELLI, PREMI_COLORI, sbloccati);
  const maglioni = visibili(MAGLIONI, PREMI_MAGLIONI, sbloccati);
  const barbe = visibili(NOMI_BARBA, PREMI_BARBE, sbloccati);
  const stiliCard = (Object.keys(NOMI_CARD) as StileCard[]).filter((st) => st === "classica" || sbloccati.includes(PREMI_CARD[st]));
  const doni = ACCESSORI.filter((a) => sbloccati.includes(a.id));

  const parte = ({ titolo, children }: { titolo: string; children: ReactNode }) =>
    riquadri ? (
      <Feltro>
        <TitoloRiquadro>{titolo}</TitoloRiquadro>
        {children}
      </Feltro>
    ) : (
      <div>
        <p className="font-medium">{titolo}</p>
        {children}
      </div>
    );

  const senza = (ids: string[]) => look.accessori.filter((a) => !ids.includes(a));
  const portaOro = look.accessori.includes(SFONDO_ORO);

  // Occhiali: Tondi e Grandi sono di serie; gli occhiali dono prendono il loro posto (uno solo alla volta).
  const occhialiDono = OCCHIALI_VELOCI.filter((id) => doni.some((a) => a.id === id));
  const portaOcchialiDono = occhialiDono.some((id) => look.accessori.includes(id));
  const voceOcchiali: Voce[] = [
    ...NOMI_OCCHIALI.map((nome, i) => ({
      chiave: nome,
      nome,
      look: { ...look, occhiali: i, accessori: [] },
      scelta: !portaOcchialiDono && look.occhiali === i,
      onScegli: () => onCambia({ occhiali: i, accessori: senza(OCCHIALI_VELOCI) }),
    })),
    ...occhialiDono.map((id) => ({
      chiave: id,
      nome: NOME_BREVE[id],
      look: { ...look, accessori: [id] },
      scelta: look.accessori.includes(id),
      dono: true,
      onScegli: () => onCambia({ accessori: [...senza(OCCHIALI_VELOCI), id] }),
    })),
  ];

  // Copricapo: cappelli, cerchietto con le corna e paraorecchie, uno alla volta. Compare solo se ne hai almeno uno.
  const copricapo = CAPPELLI.filter((id) => doni.some((a) => a.id === id));
  const portaCopricapo = copricapo.some((id) => look.accessori.includes(id));
  const voceCopricapo: Voce[] = [
    { chiave: "niente", nome: "Niente", look: { ...look, accessori: [] }, scelta: !portaCopricapo, onScegli: () => onCambia({ accessori: senza(CAPPELLI) }) },
    ...copricapo.map((id) => ({
      chiave: id,
      nome: NOME_BREVE[id],
      look: { ...look, accessori: [id] },
      scelta: look.accessori.includes(id),
      dono: true,
      onScegli: () => onCambia({ accessori: [...senza(CAPPELLI), id] }),
    })),
  ];

  // Maglione: il lupetto grigio sostituisce il maglione e sta con i maglioni (tondino come gli altri).
  const lupetto = sbloccati.includes("sciarpa");
  const portaLupetto = look.accessori.includes("sciarpa");

  // Viso: per tutti. Gli orecchini hanno un solo tasto che passa da uno stato al successivo.
  const orecchini = look.orecchini ?? 0;
  const interruttore = (campo: "girocollo" | "stellina", nome: string): Voce => ({
    chiave: campo,
    nome,
    look: { ...look, accessori: [], [campo]: true },
    scelta: !!look[campo],
    onScegli: () => onCambia({ [campo]: !look[campo] }),
  });
  const voceViso: Voce[] = [
    {
      chiave: "orecchini",
      nome: NOMI_ORECCHINI[orecchini],
      look: { ...look, accessori: [], orecchini: orecchini || 3 },
      scelta: orecchini > 0,
      onScegli: () => onCambia({ orecchini: prossimoOrecchini(orecchini) }),
    },
    // il lupetto copre il collo: col lupetto il girocollo non si può mettere (la scelta resta salvata e torna senza lupetto)
    { ...interruttore("girocollo", "Girocollo"), spento: portaLupetto, scelta: !!look.girocollo && !portaLupetto },
    interruttore("stellina", "Stellina"),
  ];

  return (
    <div className="flex flex-col gap-4">
      {parte({
        titolo: "Pelle",
        children: <Campioni colori={PELLI.map((v, i) => ({ v, i }))} scelto={look.pelle} nome="Pelle" onScegli={(pelle) => onCambia({ pelle })} />,
      })}

      {parte({
        titolo: "Capelli",
        children: (
          <>
            <Griglia
              voci={tagli.map(({ v, i }) => ({
                chiave: v,
                nome: v,
                look: { ...look, capelli: i, accessori: [] },
                scelta: look.capelli === i,
                dono: !!PREMI_TAGLI[i],
                onScegli: () => onCambia({ capelli: i }),
              }))}
            />
            {look.capelli === CAPELLI_HIJAB ? (
              <>
                <p className="mt-5 font-medium">Colore del velo</p>
                <Campioni colori={COLORI_VELO.map((v, i) => ({ v, i }))} scelto={look.coloreVelo ?? 0} nome="Colore del velo" onScegli={(coloreVelo) => onCambia({ coloreVelo })} />
              </>
            ) : (
              <>
                <p className="mt-5 font-medium">Colore</p>
                <Campioni colori={colori} premi={PREMI_COLORI} scelto={look.coloreCapelli} nome="Colore dei capelli" onScegli={(coloreCapelli) => onCambia({ coloreCapelli })} />
              </>
            )}
            <NotaDoni visibile={tagli.some(({ i }) => PREMI_TAGLI[i]) || colori.some(({ i }) => PREMI_COLORI[i])} />
          </>
        ),
      })}

      {copricapo.length > 0 &&
        parte({
          titolo: "Copricapo",
          children: (
            <>
              <Griglia voci={voceCopricapo} />
              <NotaDoni visibile />
            </>
          ),
        })}

      {parte({
        titolo: "Barba e baffi",
        children: (
          <>
            <Griglia
              voci={barbe.map(({ v, i }) => ({
                chiave: v,
                nome: v,
                look: { ...look, barba: i, accessori: [] },
                scelta: look.barba === i,
                dono: !!PREMI_BARBE[i],
                onScegli: () => onCambia({ barba: i }),
              }))}
            />
            <NotaDoni visibile={barbe.some(({ i }) => PREMI_BARBE[i])} />
          </>
        ),
      })}

      {parte({
        titolo: "Occhiali",
        children: (
          <>
            <Griglia voci={voceOcchiali} />
            <NotaDoni visibile={occhialiDono.length > 0} />
          </>
        ),
      })}

      {parte({
        titolo: "Viso",
        children: <Griglia voci={voceViso} />,
      })}

      {parte({
        titolo: "Maglione",
        children: (
          <>
            <Campioni
              colori={maglioni}
              premi={PREMI_MAGLIONI}
              scelto={portaLupetto ? -1 : look.maglione}
              nome="Maglione"
              onScegli={(maglione) => onCambia({ maglione, accessori: senza(["sciarpa"]) })}
              extra={
                lupetto
                  ? [{ chiave: "sciarpa", nome: NOME_BREVE.sciarpa, attivo: portaLupetto, onScegli: () => onCambia({ accessori: portaLupetto ? senza(["sciarpa"]) : [...look.accessori, "sciarpa"] }) }]
                  : []
              }
            />
            <NotaDoni visibile={maglioni.some(({ i }) => PREMI_MAGLIONI[i]) || lupetto} />
          </>
        ),
      })}

      {sbloccati.includes(SFONDO_ORO) &&
        parte({
          titolo: "Sfondo della toppa",
          children: (
            <>
              <div role="radiogroup" aria-label="Sfondo della toppa" className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { chiave: "feltro", nome: "Feltro", oro: false },
                  { chiave: "oro", nome: "Oro olografico", oro: true },
                ].map((v) => (
                  <button
                    key={v.chiave}
                    type="button"
                    role="radio"
                    aria-checked={portaOro === v.oro}
                    onClick={() => onCambia({ accessori: v.oro ? [...senza([SFONDO_ORO]), SFONDO_ORO] : senza([SFONDO_ORO]) })}
                    className={`cliccabile stoffa-chiara relative flex flex-col items-center gap-1 rounded-[20px] p-2 text-sm text-inchiostro ${portaOro === v.oro ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
                  >
                    {v.oro && <SimboloDono />}
                    <ToppaAvatar look={{ ...look, accessori: v.oro ? [SFONDO_ORO] : [] }} dimensione={64} />
                    {v.nome}
                  </button>
                ))}
              </div>
              <NotaDoni visibile />
            </>
          ),
        })}

      {(sbloccati.includes("cuciture") || sbloccati.includes("cornici") || sbloccati.includes("cornice_lucine") || sbloccati.includes("cornice_caramelle")) &&
        parte({
          titolo: "Cucitura della toppa",
          children: (
            <>
              <div role="radiogroup" aria-label="Cucitura della toppa" className="mt-4 grid grid-cols-3 gap-3">
                {NOMI_CUCITURE.map((nome, i) => {
                  const premio = premioCucitura(i);
                  if (premio && !sbloccati.includes(premio)) return null; // compaiono solo quando sbloccate
                  return (
                    <button
                      key={nome}
                      type="button"
                      role="radio"
                      aria-checked={(look.cucitura ?? 0) === i}
                      onClick={() => onCambia({ cucitura: i })}
                      className={`cliccabile stoffa-chiara relative flex flex-col items-center gap-1 rounded-[20px] p-2 text-sm text-inchiostro ${(look.cucitura ?? 0) === i ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
                    >
                      {premio && <SimboloDono />}
                      <ToppaAvatar look={{ ...look, cucitura: i }} dimensione={64} />
                      {nome}
                    </button>
                  );
                })}
              </div>
              <NotaDoni visibile />
            </>
          ),
        })}

      {stiliCard.length > 1 &&
        parte({
          titolo: "La tua card",
          children: (
            <>
              <p className="mt-2 text-sm text-inchiostro/70">Così la vede chi ti ha pescato.</p>
              <div role="radiogroup" aria-label="Stile della tua card" className="mt-4 grid grid-cols-2 gap-3">
                {stiliCard.map((st) => (
                  <button
                    key={st}
                    type="button"
                    role="radio"
                    aria-checked={(look.card ?? "classica") === st}
                    onClick={() => onCambia({ card: st })}
                    className={`cliccabile stoffa-chiara relative flex flex-col gap-2 rounded-[20px] p-2 text-center text-sm text-inchiostro ${(look.card ?? "classica") === st ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
                  >
                    {st !== "classica" && <SimboloDono />}
                    <MiniCard stile={st} />
                    {NOMI_CARD[st]}
                  </button>
                ))}
              </div>
              <NotaDoni visibile />
            </>
          ),
        })}
    </div>
  );
}

// Il simbolo dei doni: una stellina a quattro punte su un tondino senape. Sta nell'angolo di ciò che hai ricevuto
// (e non era di serie); in "inline" è quello della legenda.
function SimboloDono({ inline = false }: { inline?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex size-6 flex-none items-center justify-center rounded-full border-2 border-[#fbf6ea] bg-senape ${inline ? "" : "pointer-events-none absolute -right-1.5 -top-1.5"}`}
    >
      <svg viewBox="0 0 12 12" className="size-3.5">
        <path d="M6 0.6l1.3 4.1 4.1 1.3-4.1 1.3L6 11.4 4.7 7.3 0.6 6l4.1-1.3z" fill="#2c4a32" />
      </svg>
    </span>
  );
}

// Una riga sola sotto la categoria: dice cosa significa il simbolo
function NotaDoni({ visibile }: { visibile: boolean }) {
  if (!visibile) return null;
  return (
    <p className="mt-4 flex items-center gap-2 text-sm text-inchiostro/70">
      <SimboloDono inline /> Dono ricevuto
    </p>
  );
}

// Griglia di scelte con l'anteprima del personaggio; quella scelta è cerchiata e i doni hanno il simbolo.
function Griglia({ voci }: { voci: Voce[] }) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-3">
      {voci.map((v) => (
        <button
          key={v.chiave}
          type="button"
          aria-pressed={v.scelta}
          disabled={v.spento}
          onClick={v.onScegli}
          className={`cliccabile stoffa-chiara relative flex flex-col items-center gap-1 rounded-[20px] py-2 disabled:opacity-40 ${v.scelta ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
        >
          {v.dono && <SimboloDono />}
          <span className="toppa size-14 overflow-hidden">
            <Avatar look={v.look} className="relative top-[8%] h-full w-full" />
          </span>
          <span className="px-1 text-center text-sm leading-tight">{v.nome}</span>
        </button>
      ))}
    </div>
  );
}

// Dentro il tondino di un maglione nuovo: un pezzetto del suo disegno, così si capisce cos'è (come GODO e le lucine)
function IconaMaglione({ i }: { i: number }) {
  if (i === MAGLIONE_NATALE)
    return (
      <svg viewBox="0 0 28 28" className="size-8" aria-hidden>
        <path d="M2 7l3-2.4L8 7l3-2.4L14 7l3-2.4L20 7l3-2.4L26 7" stroke="#1c1c1c" strokeWidth="1.3" fill="none" strokeLinejoin="round" />
        <path d="M2 10l3-2.4L8 10l3-2.4L14 10l3-2.4L20 10l3-2.4L26 10" stroke="#9cc4ec" strokeWidth="2" fill="none" strokeLinejoin="round" />
        <g stroke="#9cc4ec" strokeWidth="2.2" strokeLinecap="round">
          <path d="M14 14.5v11M8.5 20h11M10.1 16.1l7.8 7.8M17.9 16.1l-7.8 7.8" />
        </g>
        <circle cx="14" cy="20" r="1.1" fill="#1c1c1c" />
        <path d="M3 22l3-3 2 1-2 3zM25 22l-3-3-2 1 2 3z" fill="#1c1c1c" />
      </svg>
    );
  if (i === MAGLIONE_ZENZERO)
    return (
      <svg viewBox="0 0 28 28" className="size-8" aria-hidden>
        <g fill="#c9915a" stroke="#fbf6ea" strokeWidth="1.2" strokeLinejoin="round">
          <circle cx="14" cy="6.5" r="3.6" />
          <rect x="10" y="10.6" width="8" height="8.4" rx="2.4" />
          <rect x="2.6" y="11" width="9.4" height="3.8" rx="1.9" />
          <rect x="16" y="11" width="9.4" height="3.8" rx="1.9" />
          <rect x="10" y="17.4" width="3.8" height="8.2" rx="1.9" />
          <rect x="14.2" y="17.4" width="3.8" height="8.2" rx="1.9" />
        </g>
        <circle cx="12.7" cy="5.9" r=".8" fill="#fbf6ea" />
        <circle cx="15.3" cy="5.9" r=".8" fill="#fbf6ea" />
        <circle cx="14" cy="13.6" r="1.1" fill="#e5481e" />
        <circle cx="14" cy="16.4" r="1.1" fill="#3f8f5a" />
      </svg>
    );
  if (i === MAGLIONE_TRECCE) {
    const treccia = (x: number, fase: number) => {
      const p: string[] = [];
      for (let y = 3; y <= 25; y += 0.5) p.push(`${(x + 2.4 * Math.sin(((y - 3) / 3.6) * Math.PI + fase)).toFixed(2)} ${y}`);
      return "M" + p.join("L");
    };
    return (
      <svg viewBox="0 0 28 28" className="size-8" aria-hidden>
        {[8, 20].map((x) => (
          <g key={x} fill="none" strokeLinecap="round" strokeWidth="2.6">
            <path d={treccia(x, 0)} stroke="#8f7a48" />
            <path d={treccia(x, Math.PI)} stroke="#f1e6c8" />
          </g>
        ))}
      </svg>
    );
  }
  return null;
}

// Campioni di colore: ognuno è un bottone tondo di stoffa; quello scelto è cerchiato; i doni hanno il simbolo.
function Campioni({
  colori,
  scelto,
  nome,
  onScegli,
  premi = {},
  extra = [],
}: {
  colori: { v: string; i: number }[];
  scelto: number;
  nome: string;
  onScegli: (i: number) => void;
  premi?: Record<number, string>;
  extra?: { chiave: string; nome: string; attivo: boolean; onScegli: () => void }[]; // doni che stanno nella riga ma non sono un colore (il lupetto)
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {colori.map(({ v: c, i }) => {
        const olo = c === "url(#avatar-olografico)";
        const neon = c === "#ff2bd6";
        const brina = c === "url(#avatar-brina)";
        const maglione = nome === "Maglione";
        const lucine = i === MAGLIONE_LUCINE && maglione;
        const godo = i === MAGLIONE_GODO && maglione;
        const nomeNuovo = maglione ? { [MAGLIONE_NATALE]: "di Natale", [MAGLIONE_ZENZERO]: "omino di zenzero", [MAGLIONE_TRECCE]: "a trecce" }[i] : undefined;
        const fondo = brina
          ? { backgroundImage: "linear-gradient(180deg,#4f98c9,#8cc8ec,#dff3ff)" }
          : olo
          ? { backgroundImage: "linear-gradient(135deg,#ff4fae,#2fb8ff,#8a5cff,#ffc92e,#1fd69a)" }
          : neon
            ? { backgroundImage: "radial-gradient(circle, #ffd6f7 0%, #ff6be3 35%, #ff2bd6 70%)" }
            : { backgroundColor: c };
        return (
          <button
            key={i}
            type="button"
            aria-label={olo ? `${nome} olografico` : neon ? `${nome} neon` : brina ? `${nome} brina` : godo ? `${nome} GODO` : nomeNuovo ? `${nome} ${nomeNuovo}` : lucine ? `${nome} con le lucine` : `${nome} ${i + 1}`}
            aria-pressed={scelto === i}
            onClick={() => onScegli(i)}
            className={`cliccabile relative flex size-12 items-center justify-center rounded-full ${olo ? "capelli-olografici" : ""} ${scelto === i ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
            style={{ ...fondo, ["--spessore" as string]: "rgb(0 0 0 / 0.3)" }}
          >
            {premi[i] && <SimboloDono />}
            {godo && <span className="font-titolo text-[11px] leading-none text-white">GODO</span>}
            {maglione && <IconaMaglione i={i} />}
            {lucine && (
              <span className="flex gap-0.5" aria-hidden>
                {["#f6c94a", "#e5481e", "#7fd3ff", "#ff7ad9"].map((l) => (
                  <span key={l} className="lucina size-1.5 rounded-full" style={{ backgroundColor: l }} />
                ))}
              </span>
            )}
          </button>
        );
      })}
      {extra.map((e) => (
        <button
          key={e.chiave}
          type="button"
          aria-label={e.nome}
          title={e.nome}
          aria-pressed={e.attivo}
          onClick={e.onScegli}
          className={`cliccabile relative flex size-12 items-center justify-center rounded-full ${e.attivo ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
          style={{ backgroundColor: "#8e9298", ["--spessore" as string]: "rgb(0 0 0 / 0.3)" }}
        >
          <SimboloDono />
          <svg viewBox="0 0 28 28" className="size-8" aria-hidden>
            <rect x="6" y="6" width="16" height="16" rx="5" fill="#8e9298" stroke="#7a7e84" strokeWidth="1.2" />
            <path d="M8 11h12M8 15h12M8 19h12" stroke="#5f6368" strokeWidth="1.4" />
          </svg>
        </button>
      ))}
    </div>
  );
}
