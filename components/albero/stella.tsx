"use client";

// La stella luminosa: sala d'attesa, scena di presentazione su sfondo verde, stella da portare in cima, stella appesa.
// UNA SOLA stella (questo elemento) fa tutto il percorso, dal centro dello schermo fino alla cima dell'albero e poi resta lì:
// nessun cambio di disegno quando arriva. Il bagliore è una parte della stella (non della tela dell'albero), così non si taglia.
import confetti from "canvas-confetti";
import { animate, AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Persona } from "@/components/albero/albero-pagina";
import { ToppaAvatar } from "@/components/avatar";
import { Icone } from "@/components/ui";
import { abbastanzaVicino, annuncioStella, avanzamento, faseIniziale, misuraStella, TESTO_STELLA, TESTO_SUSPANCE, type FaseStella, type Stella } from "@/lib/stella";

export type PosStella = { x: number; y: number; size: number };
const VELO = "linear-gradient(to bottom, #0d1a11, #24402c)";
const FORMA = (() => {
  let d = "";
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 2 === 0 ? 22 : 9;
    d += `${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }
  return d + "Z";
})();

// Le scintille gialle, come quelle delle candeline: partono dalla stella, tanto più veloci quanto più la si tocca
function Scintille({ x, y, size, intensita, attivo, fermo }: { x: { get: () => number }; y: { get: () => number }; size: { get: () => number }; intensita: React.RefObject<number>; attivo: boolean; fermo: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!attivo || !c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const misura = () => {
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
    };
    misura();
    window.addEventListener("resize", misura);
    type P = { x: number; y: number; vx: number; vy: number; vita: number; durata: number; colore: string };
    const ps: P[] = [];
    const colori = ["#ffd45a", "#fff7c8", "#ffb83a", "#ffe58a"];
    let ultimo = 0;
    let raf = 0;
    let resto = 0;
    const ciclo = (t: number) => {
      const dt = Math.min(0.05, ultimo ? (t - ultimo) / 1000 : 0.016);
      ultimo = t;
      const k = intensita.current ?? 1;
      resto += (fermo ? 10 : 38) * k * dt;
      const r = size.get() * 0.45;
      while (resto >= 1 && ps.length < 260) {
        resto -= 1;
        const a = Math.random() * 7;
        const d = Math.sqrt(Math.random()) * r;
        const v = (50 + Math.random() * 110) * (0.8 + 0.35 * k);
        const b = Math.random() * 7;
        ps.push({ x: x.get() + Math.cos(a) * d, y: y.get() + Math.sin(a) * d, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 20, vita: 0, durata: 0.45 + Math.random() * 0.6, colore: colori[(Math.random() * colori.length) | 0] });
      }
      resto = Math.min(resto, 3);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.vita += dt;
        if (p.vita >= p.durata) {
          ps.splice(i, 1);
          continue;
        }
        p.vy += 60 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const f = 1 - p.vita / p.durata;
        ctx.globalAlpha = f;
        ctx.strokeStyle = p.colore;
        ctx.lineWidth = 0.8 + 1.6 * f;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
      }
      raf = requestAnimationFrame(ciclo);
    };
    raf = requestAnimationFrame(ciclo);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", misura);
    };
  }, [attivo, fermo, x, y, size, intensita]);
  return <canvas ref={tela} className="pointer-events-none fixed inset-0 h-full w-full" style={{ zIndex: 60 }} aria-hidden="true" />;
}

const attendi = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

export default function StellaScena({ stella, io, vincitore, persone, presenti, tuttiQui, home, fermo, tornaA, onAvvia, onAppendi, onPosata, onFase }: {
  stella: Stella | null;
  io: string;
  vincitore: Persona | null;
  persone: Persona[];
  presenti: string[];
  tuttiQui: boolean;
  home: PosStella | null;
  fermo: boolean;
  tornaA: string;
  onAvvia: () => Promise<unknown>;
  onAppendi: () => Promise<boolean>;
  onPosata: () => void; // la stella è arrivata in cima: l'albero può girare
  onFase?: (fase: FaseStella) => void; // la pagina nasconde la sua interfaccia mentre dura la scena
}) {
  const [fase, setFase] = useState<FaseStella>("nascosta");
  const [velo, setVelo] = useState(true);
  const [testi, setTesti] = useState(false); // frase sulla stella
  const [suspance, setSuspance] = useState(false); // «E questa persona è…»
  const [svelato, setSvelato] = useState(false); // il nome
  const [inMano, setInMano] = useState(false);
  const [annuncio, setAnnuncio] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const x = useMotionValue(-999);
  const y = useMotionValue(-999);
  const size = useMotionValue(0);
  const rot = useMotionValue(0);
  const sx = useTransform([x, size], ([a, s]) => (a as number) - (s as number) / 2);
  const sy = useTransform([y, size], ([a, s]) => (a as number) - (s as number) / 2);
  const intensita = useRef(1);
  const tocco = useRef<{ d0: number; id: number } | null>(null);
  const iniziato = useRef(false);

  const sono = !!stella && stella.member_id === io;
  const nome = vincitore?.nome ?? "";
  const grande = () => Math.min(window.innerWidth * 0.36, 140);
  const riposo = () => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.8 }); // dove aspetta, in basso, di essere portata in cima
  const centro = () => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.46 });

  useEffect(() => {
    onFase?.(fase);
  }, [fase, onFase]);

  // la fase di partenza, secondo il database
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la fase dipende da quello che risponde il database
    if (fase === "nascosta" && stella?.pronta) setFase(faseIniziale(stella, tuttiQui));
  }, [stella, tuttiQui, fase]);

  // sala d'attesa: appena ci sono tutti parte la scena (per tutto il gruppo)
  useEffect(() => {
    if (fase !== "sala" || !tuttiQui) return;
    void onAvvia();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- parte la scena
    setFase("intro");
  }, [fase, tuttiQui, onAvvia]);

  // la stella è già appesa (ricaricando la pagina, o l'ha messa un'altra persona mentre la scena era finita)
  useEffect(() => {
    if (!stella?.messa) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la stella è stata appesa (la risposta arriva dal database)
    if (fase === "sala" || fase === "nascosta") setFase("posata");
    if (fase === "annuncio" && !tocco.current) setFase("volo");
  }, [stella?.messa, fase]);

  // la stella appesa segue la posizione dell'albero (rotazione dello schermo, ridimensionamento)
  useEffect(() => {
    if (fase !== "posata" || !home) return;
    x.set(home.x);
    y.set(home.y);
    size.set(home.size);
    rot.set(0);
  }, [fase, home, x, y, size, rot]);

  const alPosto = useCallback(() => {
    if (!home) return;
    void Promise.all([animate(x, home.x, { type: "spring", stiffness: 260, damping: 26 }), animate(y, home.y, { type: "spring", stiffness: 260, damping: 26 }), animate(size, home.size, { type: "spring", stiffness: 260, damping: 26 })]);
  }, [home, x, y, size]);

  // scena di presentazione
  useEffect(() => {
    if (fase !== "intro" || iniziato.current) return;
    iniziato.current = true;
    let vivo = true;
    (async () => {
      const c = centro();
      const g = grande();
      x.set(c.x);
      y.set(c.y);
      setVelo(true);
      intensita.current = 1;
      const f = fermo ? 0.01 : 1;
      size.set(0);
      rot.set(0);
      await Promise.all([animate(size, g, { duration: 3.4 * f, ease: [0.2, 0.7, 0.25, 1] }), animate(rot, 2880, { duration: 3.8 * f, ease: [0.1, 0.55, 0.2, 1] })]);
      if (!vivo) return;
      setTesti(true);
      await attendi(fermo ? 800 : 3200);
      if (!vivo) return;
      setSuspance(true);
      await attendi(fermo ? 800 : 2200);
      if (!vivo) return;
      setSvelato(true);
      confetti({ particleCount: 140, spread: 90, origin: { y: 0.3 }, colors: ["#ffd45a", "#e5481e", "#f1e4c8", "#5fd16a"], zIndex: 450, disableForReducedMotion: true });
      await attendi(fermo ? 1000 : 3000);
      if (!vivo) return;
      intensita.current = 1.6;
      setVelo(false);
      // mentre il verde svanisce la stella, sempre accesa e scintillante, scende in basso
      const r = riposo();
      void Promise.all([animate(x, r.x, { duration: fermo ? 0.01 : 1.8, ease: [0.45, 0, 0.2, 1] }), animate(y, r.y, { duration: fermo ? 0.01 : 1.8, ease: [0.45, 0, 0.2, 1] })]);
      await attendi(fermo ? 300 : 2000);
      if (!vivo) return;
      setAnnuncio(true);
      intensita.current = 1;
      setFase("annuncio");
    })();
    return () => {
      vivo = false;
      iniziato.current = false;
    };
  }, [fase, fermo, x, y, size, rot]);

  // chi arriva dopo la scena: la stella è già lì, al centro, da portare in cima
  useEffect(() => {
    if (fase !== "annuncio" && fase !== "volo") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chi arriva dopo la scena la salta
    setVelo(false);
    setAnnuncio(true);
    if (tocco.current) return;
    if (fase === "annuncio" && size.get() < 1) {
      const c = riposo();
      x.set(c.x);
      y.set(c.y);
      size.set(grande());
    }
    if (fase === "volo") {
      let vivo = true;
      (async () => {
        intensita.current = 2.2;
        if (home) await Promise.all([animate(x, home.x, { duration: fermo ? 0.01 : 1.4, ease: [0.45, 0, 0.2, 1] }), animate(y, home.y, { duration: fermo ? 0.01 : 1.4, ease: [0.45, 0, 0.2, 1] }), animate(size, home.size, { duration: fermo ? 0.01 : 1.4, ease: [0.45, 0, 0.2, 1] })]);
        if (!vivo) return;
        setFase("posata");
        onPosata();
      })();
      return () => {
        vivo = false;
      };
    }
  }, [fase, home, fermo, x, y, size, onPosata]);

  // trascinare la stella (solo chi la riceve)
  const dist = (px: number, py: number) => (home ? Math.hypot(px - home.x, py - home.y) : 1e9);
  const giu = (e: React.PointerEvent) => {
    if (!sono || fase !== "annuncio" || !home || tocco.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    tocco.current = { d0: Math.max(1, dist(x.get(), y.get())), id: e.pointerId };
    intensita.current = 2.2;
    setInMano(true);
    setErrore(null);
  };
  const muovi = (e: React.PointerEvent) => {
    const t = tocco.current;
    if (!t || t.id !== e.pointerId || !home) return;
    const py = e.clientY - 56; // la stella sta un po' sopra il dito, così si vede
    x.set(e.clientX);
    y.set(py);
    size.set(misuraStella(grande(), home.size, avanzamento(dist(e.clientX, py), t.d0)));
    intensita.current = 3.6;
  };
  const su = async (e: React.PointerEvent) => {
    const t = tocco.current;
    if (!t || t.id !== e.pointerId || !home) return;
    const vicino = abbastanzaVicino(dist(x.get(), y.get()));
    intensita.current = 1;
    if (!vicino) {
      tocco.current = null;
      setInMano(false);
      const c = riposo();
      void Promise.all([animate(x, c.x, { type: "spring", stiffness: 180, damping: 18 }), animate(y, c.y, { type: "spring", stiffness: 180, damping: 18 }), animate(size, grande(), { type: "spring", stiffness: 180, damping: 18 })]);
      return;
    }
    alPosto();
    const ok = await onAppendi();
    tocco.current = null;
    if (ok) {
      setFase("posata");
      onPosata();
    } else {
      setErrore("Non sono riuscito ad appendere la stella. Riprova.");
      tocco.current = null;
      setInMano(false);
      const c = riposo();
      void Promise.all([animate(x, c.x, { type: "spring", stiffness: 180, damping: 18 }), animate(y, c.y, { type: "spring", stiffness: 180, damping: 18 }), animate(size, grande(), { type: "spring", stiffness: 180, damping: 18 })]);
    }
  };

  if (typeof document === "undefined" || fase === "nascosta") return null;
  const inSala = fase === "sala";
  const visibile = !inSala && (fase !== "posata" || !!home);
  const sopra = fase === "intro" ? 405 : fase === "posata" ? 12 : 35;
  const qui = persone.filter((p) => presenti.includes(p.id));

  return createPortal(
    <>
      <AnimatePresence>
        {(inSala || (velo && fase === "intro")) && (
          <motion.div key="velo" className="fixed inset-x-0 top-0 z-[400] h-[max(100dvh,100lvh)] flex flex-col items-center px-6 text-center" style={{ background: VELO, paddingTop: "calc(env(safe-area-inset-top) + 24px)", paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }} initial={{ opacity: 1 }} animate={{ opacity: 1, x: svelato && !fermo ? [0, -5, 5, -4, 4, -2, 2, 0] : 0 }} exit={{ opacity: 0, transition: { duration: fermo ? 0.01 : 1.4, ease: "easeInOut" } }}>
            {inSala && (
              <>
                <Link href={tornaA} aria-label="Torna indietro" className="tasto-tondo cucitura cliccabile stoffa-chiara self-start">{Icone.indietro}</Link>
                <div className="my-auto flex max-w-sm flex-col items-center gap-4">
                  <h2 className="font-titolo text-[32px] leading-tight text-crema">I giochi sono finiti!</h2>
                  <p className="text-[16px] text-crema">Aspetta che siano tutti sull&apos;albero per vedere cosa succede.</p>
                  <div className="flex flex-wrap justify-center gap-2" aria-label={`${qui.length} persone su ${persone.length} sull'albero`}>
                    {persone.map((p) => <span key={p.id} className="rounded-full ring-2 ring-[#ffd45a]/70 transition-opacity" style={{ opacity: presenti.includes(p.id) ? 1 : 0.3 }}><ToppaAvatar look={p.look} dimensione={44} nome={p.nome} /></span>)}
                  </div>
                  <p className="text-[14px] text-crema/90">{qui.length} su {persone.length} sull&apos;albero</p>
                </div>
              </>
            )}
            {fase === "intro" && (
              <>
                <AnimatePresence>
                  {svelato && <motion.h2 key="nome" className="font-titolo text-[56px] leading-none text-crema" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1, x: fermo ? 0 : [0, -7, 7, -6, 6, -3, 3, 0], y: fermo ? 0 : [0, 4, -4, 3, -3, 0] }} transition={{ opacity: { duration: 0.2 }, scale: { type: "spring", stiffness: 260, damping: 12 }, x: { duration: 0.7 }, y: { duration: 0.7 } }}>{nome}</motion.h2>}
                </AnimatePresence>
                <div className="absolute inset-x-6 flex flex-col items-center gap-4" style={{ top: "62%" }}>
                  {testi && <motion.p key="testo" className="max-w-[300px] text-[16px] leading-snug text-crema" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>{TESTO_STELLA}</motion.p>}
                  {suspance && <motion.p key="suspance" className="font-titolo text-[24px] leading-tight text-[#ffd45a]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>{TESTO_SUSPANCE}</motion.p>}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* la stella: sempre la stessa, dal centro alla cima */}
      <motion.div
        className="fixed top-0 left-0"
        style={{ x: sx, y: sy, width: size, height: size, zIndex: sopra, opacity: visibile ? 1 : 0, touchAction: "none", cursor: sono && fase === "annuncio" ? "grab" : "default" }}
        onPointerDown={giu}
        onPointerMove={muovi}
        onPointerUp={su}
        onPointerCancel={su}
        role={sono && fase === "annuncio" ? "button" : "img"}
        aria-label={sono && fase === "annuncio" ? "Trascina la stella fino in cima all'albero" : "La stella luminosa"}
      >
        <motion.span className="pointer-events-none absolute -inset-[90%]" style={{ background: "radial-gradient(closest-side, rgba(255,212,90,.6) 0%, rgba(255,212,90,.22) 40%, rgba(255,212,90,0) 100%)" }} animate={{ opacity: fase === "posata" ? [0.7, 1, 0.7] : fase === "intro" && velo ? 0.8 : [0.7, 1, 0.7] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }} />
        <motion.svg viewBox="-24 -24 48 48" className="relative block size-full" style={{ rotate: rot, filter: "drop-shadow(0 3px 3px rgba(40,20,0,.55))" }} aria-hidden="true">
          <path d={FORMA} fill="#ffd45a" stroke="#e9a81c" strokeWidth="1.6" strokeLinejoin="round" />
          <circle r="5.5" fill="#fff7c8" />
        </motion.svg>
      </motion.div>

      <Scintille x={x} y={y} size={size} intensita={intensita} attivo={visibile && fase !== "posata"} fermo={fermo} />

      <AnimatePresence>
        {annuncio && fase === "annuncio" && nome && (
          <motion.p key="annuncio" className="pointer-events-none fixed left-1/2 z-[36] w-max max-w-[260px] -translate-x-1/2 rounded-[16px] bg-crema/95 px-4 py-2 text-center text-[14px] leading-snug text-abete shadow-[0_2px_8px_rgba(0,0,0,.25)]" style={{ bottom: `calc(20% + ${Math.min(window.innerWidth * 0.36, 140) / 2 + 20}px)` }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: inMano ? 0 : 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            {annuncioStella(nome)}
          </motion.p>
        )}
      </AnimatePresence>
      {errore && <p role="alert" className="fixed inset-x-0 bottom-24 z-[37] text-center text-[14px] text-vermiglio">{errore}</p>}
    </>,
    document.body,
  );
}
