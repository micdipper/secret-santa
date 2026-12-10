"use client";

// Chi sta guardando l'albero adesso e i saluti (Realtime di Supabase: presenza + messaggi al volo, niente viene salvato).
// Il canale è privato: ci entrano e ci scrivono solo i membri del gruppo (lo controlla il database, vedi `private.canale_albero_ok`).
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { clientSoloBrowser } from "@/lib/supabase/client";

export const ATTESA_SALUTO_MS = 60_000; // un saluto al minuto a testa, sia a chi lo manda sia a chi lo riceve

// `attivo`: ci si collega al canale solo quando serve (albero sbloccato), non a pagina bloccata o in errore
export function usePresenzaAlbero(groupId: string, io: string, attivo: boolean) {
  const [presenti, setPresenti] = useState<string[]>([io]);
  const [saluto, setSaluto] = useState<{ da: string; n: number } | null>(null);
  const canale = useRef<RealtimeChannel | null>(null);
  const ultimi = useRef<Record<string, number>>({}); // quando ho ricevuto l'ultimo saluto da ognuno

  useEffect(() => {
    const supabase = clientSoloBrowser();
    if (!attivo || !supabase) return;
    const ch = supabase.channel(`albero:${groupId}`, { config: { private: true, presence: { key: io } } });
    ch.on("presence", { event: "sync" }, () => {
      const chi = Object.keys(ch.presenceState());
      const nuovi = [io, ...chi.filter((x) => x !== io)]; // io sempre per primo
      setPresenti((prima) => (prima.length === nuovi.length && prima.every((x, i) => x === nuovi[i]) ? prima : nuovi));
    })
      .on("broadcast", { event: "saluto" }, ({ payload }) => {
        if (!payload || payload.a !== io || typeof payload.da !== "string") return;
        const ora = Date.now();
        if (ora - (ultimi.current[payload.da] ?? 0) < ATTESA_SALUTO_MS) return; // troppo presto: lo ignoro
        ultimi.current[payload.da] = ora;
        setSaluto((s) => ({ da: payload.da, n: (s?.n ?? 0) + 1 }));
      })
      .subscribe((stato) => {
        if (stato === "SUBSCRIBED") void ch.track({});
      });
    canale.current = ch;
    return () => {
      canale.current = null;
      void supabase.removeChannel(ch);
    };
  }, [groupId, io, attivo]);

  const manda = useCallback((a: string) => {
    void canale.current?.send({ type: "broadcast", event: "saluto", payload: { da: io, a } });
  }, [io]);
  const chiudi = useCallback(() => setSaluto(null), []);
  return { presenti, saluto, chiudi, manda };
}
