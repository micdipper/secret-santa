"use client";

// La stella luminosa: scena di presentazione su sfondo verde, stella da portare in cima, stella appesa.
// UNA SOLA stella (questo elemento) fa tutto il percorso, dal centro dello schermo fino alla cima dell'albero e poi resta lì:
// nessun cambio di disegno quando arriva. Il bagliore è una parte della stella (non della tela dell'albero), così non si taglia.
import confetti from "canvas-confetti";
import { animate, AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Persona } from "@/components/albero/albero-pagina";
import { cambiaBrano, suoni } from "@/lib/suoni";
import { abbastanzaVicino, annuncioStella, avanzamento, faseIniziale, misuraStella, attesaStella, contoAllaRovescia, PAUSA_FRASE, PAUSA_SUSPANCE, quandoStella, TESTO_STELLA, TESTO_SUSPANCE, type FaseStella, type Stella } from "@/lib/stella";

export type PosStella = { x: number; y: number; size: number };
const VELO = "linear-gradient(to bottom, #0d1a11, #24402c)";
// Stella a cinque punte, a faccette come quelle di vetro/glitter, con l'attacco da infilare sulla cima dell'albero.
// Disegnata in una scatola -26..26: stella centrata in (0,-3), attacco fino a y=23.
const CENTRO = { x: 0, y: -3 };
const PUNTI = Array.from({ length: 10 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
  const r = i % 2 === 0 ? 20 : 9.5;
  return { x: +(CENTRO.x + Math.cos(a) * r).toFixed(2), y: +(CENTRO.y + Math.sin(a) * r).toFixed(2) };
});
const SAGOMA = PUNTI.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("") + "Z";
// per ogni punta due facce: quella a sinistra più chiara, quella a destra più scura
const FACCE = [0, 2, 4, 6, 8].flatMap((i) => {
  const prima = PUNTI[(i + 9) % 10];
  const punta = PUNTI[i];
  const dopo = PUNTI[(i + 1) % 10];
  const f = (u: { x: number; y: number }, v: { x: number; y: number }) => `M${CENTRO.x} ${CENTRO.y}L${u.x} ${u.y}L${v.x} ${v.y}Z`;
  return [{ d: f(prima, punta), chiara: true }, { d: f(punta, dopo), chiara: false }];
});
const SPESSORE = [-1, -2, -3, -4]; // pochi strati sottili dietro la faccia: un 2,5D, con un po' di volume quando gira

function Attacco() {
  return (
    <>
      <rect x="-2.6" y="4" width="5.2" height="10" rx="1" fill="#d99a1c" />
      <rect x="-4.4" y="12.5" width="8.8" height="10.5" rx="1.8" fill="#e7a925" stroke="#b97812" strokeWidth="0.5" />
      <rect x="0" y="12.5" width="4.4" height="10.5" rx="1.8" fill="#c98a16" />
      <rect x="-3.2" y="14" width="1.2" height="7.5" rx="0.6" fill="#ffe9a0" opacity="0.8" />
    </>
  );
}

// Le scintille gialle, come quelle delle candeline: partono dalla stella, tanto più veloci quanto più la si tocca
function Scintille({ x, y, size, intensita, attivo, calando, fermo, z }: { z: number; calando: boolean; x: { get: () => number }; y: { get: () => number }; size: { get: () => number }; intensita: React.RefObject<number>; attivo: boolean; fermo: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const caloDa = useRef<number | null>(null); // da quando la stella è ferma in cima: le scintille si spengono piano
  useEffect(() => {
    caloDa.current = calando ? performance.now() : null;
  }, [calando]);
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
      // quanto è ancora "viva" la stella: 1 normale, poi scende fino a 0 in 4 secondi quando si è fermata in cima
      const vivo = caloDa.current === null ? 1 : Math.max(0, 1 - (t - caloDa.current) / 4000);
      const k = (intensita.current ?? 1) * vivo;
      resto += (fermo ? 10 : 38) * k * dt;
      const r = size.get() * (0.12 + 0.33 * vivo); // il raggio da cui partono si stringe fino ai contorni della stella
      while (resto >= 1 && ps.length < 260) {
        resto -= 1;
        const a = Math.random() * 7;
        const d = Math.sqrt(Math.random()) * r;
        const v = (50 + Math.random() * 110) * (0.8 + 0.35 * k) * (0.3 + 0.7 * vivo);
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
      if (vivo === 0 && ps.length === 0) {
        // spenta del tutto: la tela si pulisce e il ciclo si ferma (niente più lavoro per il telefono)
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        return;
      }
      raf = requestAnimationFrame(ciclo);
    };
    raf = requestAnimationFrame(ciclo);
    return () => {
      cancelAnimationFrame(raf);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height); // mai lasciare scintille ferme sullo schermo
      window.removeEventListener("resize", misura);
    };
  }, [attivo, fermo, x, y, size, intensita]);
  return <canvas ref={tela} className="pointer-events-none fixed inset-0 h-full w-full" style={{ zIndex: z }} aria-hidden="true" />;
}

const attendi = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

// L'albero gira su se stesso: due giri tranquilli, poi un rimbalzo finale che lo assesta
export function giraAlbero(c: { rot: () => number; gira: (a: number) => void }) {
  const da = c.rot();
  void animate(0, 1.07, { duration: 4.2, ease: [0.45, 0.05, 0.35, 1], onUpdate: (v) => c.gira(da + v * Math.PI * 4) }).then(() => animate(1.07, 1, { type: "spring", stiffness: 70, damping: 5, onUpdate: (v) => c.gira(da + v * Math.PI * 4) }));
}

export default function StellaScena({ stella, io, vincitore, introVista, home, fermo, onAvvia, onIntroFinita, onAppendi, onPosata, onScena }: {
  stella: Stella | null;
  io: string;
  vincitore: Persona | null;
  introVista: boolean; // l'introduzione l'ho già vista su questo telefono
  home: PosStella | null;
  fermo: boolean;
  onAvvia: () => Promise<unknown>;
  onIntroFinita: () => void;
  onAppendi: () => Promise<boolean>;
  onPosata: () => void; // la stella è arrivata in cima: l'albero può girare
  onScena?: (inScena: boolean) => void; // la pagina nasconde la sua interfaccia mentre dura la scena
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
  const spessore = useTransform(size, (v) => `${(v * 0.007).toFixed(2)}px`); // lo spessore della stella, in proporzione alla sua misura
  const sx = useTransform([x, size], ([a, s]) => (a as number) - (s as number) / 2);
  const sy = useTransform([y, size], ([a, s]) => (a as number) - (s as number) / 2);
  const intensita = useRef(1);
  const tocco = useRef<{ d0: number; id: number } | null>(null);
  const iniziato = useRef(false);
  const ultimaScintilla = useRef(0);
  const callback = useRef({ onAvvia, onIntroFinita }); // così la scena non riparte se la pagina ridisegna
  useEffect(() => {
    callback.current = { onAvvia, onIntroFinita };
  });

  const sono = !!stella && stella.member_id === io;
  const nome = vincitore?.nome ?? "";
  const grande = () => Math.min(window.innerWidth * 0.36, 140);
  const riposo = () => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.72 }); // dove aspetta, in basso, di essere portata in cima
  const centro = () => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.46 });

  // il conto alla rovescia: la stella si può mettere dal giorno dopo l'ultimo gioco, dalle 18
  const [sblocco, setSblocco] = useState(0); // istante (ms) in cui si sblocca, secondo l'orologio del telefono
  const [ora, setOra] = useState(0);
  useEffect(() => {
    const adesso = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la risposta del database fissa il conto alla rovescia
    setOra(adesso);
    setSblocco(stella?.sblocca_tra ? adesso + stella.sblocca_tra * 1000 : 0);
  }, [stella]);
  const bloccata = sblocco > ora;
  useEffect(() => {
    if (!bloccata || fase !== "annuncio") return;
    const t = setInterval(() => setOra(Date.now()), 1000);
    return () => clearInterval(t);
  }, [bloccata, fase]);
  const resto = Math.max(0, Math.ceil((sblocco - ora) / 1000));

  // l'interfaccia della pagina sparisce durante l'introduzione e, quando la stella si può portare in cima, per chi deve portarla
  const nascondi = fase === "intro" || (sono && !bloccata && (fase === "annuncio" || fase === "volo"));
  useEffect(() => {
    onScena?.(nascondi);
  }, [nascondi, onScena]);

  // quando la stella è ferma in cima le scintille si spengono piano
  const [spegni, setSpegni] = useState(false);
  const prima = useRef<FaseStella>("nascosta");
  useEffect(() => {
    if (fase === "posata" && (prima.current === "annuncio" || prima.current === "volo")) setSpegni(true);
    prima.current = fase;
  }, [fase]);

  // la fase di partenza, secondo il database
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la fase dipende da quello che risponde il database
    if (fase === "nascosta" && stella?.pronta) setFase(faseIniziale(stella, introVista));
  }, [stella, introVista, fase]);

  // la stella è già appesa (ricaricando la pagina, o l'ha messa un'altra persona mentre la scena era finita)
  useEffect(() => {
    if (!stella?.messa) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la stella è stata appesa (la risposta arriva dal database)
    if (fase === "nascosta") setFase("posata");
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

  // la musica segue tutta la scena (la stessa dell'apertura della busta) e al finale torna quella di prima
  useEffect(() => {
    if (fase !== "intro" && fase !== "annuncio" && fase !== "volo") return;
    cambiaBrano("attesa");
    return () => cambiaBrano("carillon");
  }, [fase]);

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
      void callback.current.onAvvia();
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
      await attendi(fermo ? 800 : PAUSA_FRASE * 1000);
      if (!vivo) return;
      setSuspance(true);
      await attendi(fermo ? 800 : PAUSA_SUSPANCE * 1000);
      if (!vivo) return;
      setSvelato(true);
      suoni.stellaNome();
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
      callback.current.onIntroFinita();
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
    if (!sono || fase !== "annuncio" || bloccata || !home || tocco.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    tocco.current = { d0: Math.max(1, dist(x.get(), y.get())), id: e.pointerId };
    intensita.current = 2.2;
    suoni.stellaPresa();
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
    const ora = performance.now();
    if (ora - ultimaScintilla.current > 160) {
      ultimaScintilla.current = ora;
      suoni.stellaScintilla();
    }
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
      suoni.stellaTorna();
      const c = riposo();
      void Promise.all([animate(x, c.x, { type: "spring", stiffness: 180, damping: 18 }), animate(y, c.y, { type: "spring", stiffness: 180, damping: 18 }), animate(size, grande(), { type: "spring", stiffness: 180, damping: 18 })]);
      return;
    }
    alPosto();
    const ok = await onAppendi();
    tocco.current = null;
    if (ok) {
      suoni.stellaAppesa();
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
  const visibile = (fase !== "posata" || !!home);
  // sotto tutto ciò che deve coprirla (comandi, schede, pop-up), tranne durante l'introduzione a schermo pieno
  const sopra = fase === "intro" ? 405 : 10;

  // niente portale sul body: la stella vive nello stesso "strato" della pagina, così sta sotto comandi, schede e pop-up
  return (
    <div data-resta className="contents">
      <AnimatePresence>
        {velo && fase === "intro" && (
          <motion.div key="velo" className="fixed inset-x-0 top-0 z-[400] h-[max(100dvh,100lvh)] flex flex-col items-center px-6 text-center" style={{ background: VELO, paddingTop: "calc(env(safe-area-inset-top) + 24px)", paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }} initial={{ opacity: 1 }} animate={{ opacity: 1, x: svelato && !fermo ? [0, -5, 5, -4, 4, -2, 2, 0] : 0 }} exit={{ opacity: 0, transition: { duration: fermo ? 0.01 : 1.4, ease: "easeInOut" } }}>
            {fase === "intro" && (
              <>
                <AnimatePresence>
                  {svelato && <motion.h2 key="nome" className="mt-[14dvh] font-titolo text-[56px] leading-none text-crema" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1, x: fermo ? 0 : [0, -7, 7, -6, 6, -3, 3, 0], y: fermo ? 0 : [0, 4, -4, 3, -3, 0] }} transition={{ opacity: { duration: 0.2 }, scale: { type: "spring", stiffness: 260, damping: 12 }, x: { duration: 0.7 }, y: { duration: 0.7 } }}>{nome}</motion.h2>}
                </AnimatePresence>
                <div className="absolute inset-x-6 flex flex-col items-center gap-4" style={{ top: "62%" }}>
                  {testi && <motion.p key="testo" className="text-[16px] leading-snug text-crema" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>{TESTO_STELLA}</motion.p>}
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
        style={{ x: sx, y: sy, width: size, height: size, perspective: 600, zIndex: sopra, opacity: visibile ? 1 : 0, touchAction: "none", cursor: sono && fase === "annuncio" && !bloccata ? "grab" : "default" }}
        onPointerDown={giu}
        onPointerMove={muovi}
        onPointerUp={su}
        onPointerCancel={su}
        role={sono && fase === "annuncio" && !bloccata ? "button" : "img"}
        aria-label={sono && fase === "annuncio" && !bloccata ? "Trascina la stella fino in cima all'albero" : "La stella luminosa"}
      >
        <motion.span className="pointer-events-none absolute -inset-[90%]" style={{ background: "radial-gradient(closest-side, rgba(255,212,90,.6) 0%, rgba(255,212,90,.22) 40%, rgba(255,212,90,0) 100%)" }} animate={{ opacity: fase === "posata" ? [0.7, 1, 0.7] : fase === "intro" && velo ? 0.8 : [0.7, 1, 0.7] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }} />
        <div className="relative size-full" style={{ filter: "drop-shadow(0 3px 3px rgba(40,20,0,.55))" }}>
          <motion.div className="relative size-full" style={{ rotateY: rot, transformStyle: "preserve-3d", ["--e" as string]: spessore }} aria-hidden="true">
            {SPESSORE.map((k) => (
              <svg key={k} viewBox="-26 -26 52 52" className="absolute inset-0 size-full" style={{ transform: `translateZ(calc(var(--e) * ${k}))` }}>
                <g fill={k === -4 ? "#9a6410" : "#c8860f"}>
                  <path d={SAGOMA} stroke={k === -4 ? "#9a6410" : "#c8860f"} strokeWidth="0.6" strokeLinejoin="round" />
                </g>
                {k === -1 && <Attacco />}
              </svg>
            ))}
            <svg viewBox="-26 -26 52 52" className="absolute inset-0 size-full" style={{ transform: "translateZ(calc(var(--e) * 1))" }}>
              <Attacco />
              {FACCE.map((f, i) => <path key={i} d={f.d} fill={f.chiara ? "#ffd978" : "#e8a92a"} stroke="#c98512" strokeWidth="0.45" strokeLinejoin="round" />)}
              <circle cx={CENTRO.x} cy={CENTRO.y} r="2.2" fill="#fff3b8" opacity="0.9" />
            </svg>
          </motion.div>
        </div>
      </motion.div>

      <Scintille z={sopra} x={x} y={y} size={size} intensita={intensita} attivo={visibile && (fase === "annuncio" || fase === "volo" || (fase === "intro" && svelato) || (fase === "posata" && spegni))} calando={fase === "posata"} fermo={fermo} />

      <AnimatePresence>
        {annuncio && fase === "annuncio" && nome && (
          <motion.p key="annuncio" className="pointer-events-none fixed left-1/2 z-10 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-[16px] bg-crema/95 px-4 py-2 text-center text-[14px] leading-snug text-abete shadow-[0_2px_8px_rgba(0,0,0,.25)]" style={{ bottom: `calc(28% + ${Math.min(window.innerWidth * 0.36, 140) / 2 + 16}px)` }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: inMano ? 0 : 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            {bloccata ? attesaStella(nome, quandoStella(new Date(sblocco), new Date(ora))) : annuncioStella(nome)}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {fase === "annuncio" && bloccata && (
          <motion.p key="conto" className="pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-full bg-crema/95 px-4 py-1 font-titolo text-[18px] leading-tight text-abete tabular-nums shadow-[0_2px_8px_rgba(0,0,0,.25)]" style={{ top: "calc(env(safe-area-inset-top) + 98px)" }} aria-label={`Mancano ${contoAllaRovescia(resto)}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {contoAllaRovescia(resto)}
          </motion.p>
        )}
      </AnimatePresence>
      {errore && <p role="alert" className="fixed inset-x-0 bottom-24 z-10 text-center text-[14px] text-vermiglio">{errore}</p>}
    </div>
  );
}
