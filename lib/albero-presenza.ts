"use client";

// Chi sta guardando l'albero adesso e i saluti (Realtime di Supabase: presenza + messaggi al volo, niente viene salvato).
// Il canale ha il nome del gruppo (un codice che non si indovina) e ci passano solo gli id dei membri.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { clientSoloBrowser } from "@/lib/supabase/client";

export const ATTESA_SALUTO_MS = 60_000; // un saluto al minuto a testa, sia a chi lo manda sia a chi lo riceve

export function usePresenzaAlbero(groupId: string, io: string) {
  const [presenti, setPresenti] = useState<string[]>([io]);
  const [saluto, setSaluto] = useState<{ da: string; n: number } | null>(null);
  const canale = useRef<RealtimeChannel | null>(null);
  const ultimi = useRef<Record<string, number>>({}); // quando ho ricevuto l'ultimo saluto da ognuno

  useEffect(() => {
    const supabase = clientSoloBrowser();
    if (!supabase) return;
    const ch = supabase.channel(`albero:${groupId}`, { config: { presence: { key: io } } });
    ch.on("presence", { event: "sync" }, () => {
      const chi = Object.keys(ch.presenceState());
      setPresenti([io, ...chi.filter((x) => x !== io)]); // io sempre per primo
    })
      .on("broadcast", { event: "saluto" }, ({ payload }) => {
        if (!payload || payload.a !== io || typeof payload.da !== "string") return;
        const ora = Date.now();
        if (ora - (ultimi.current[payload.da] ?? 0) < ATTESA_SALUTO_MS) return; // troppo presto: lo ignoro
        ultimi.current[payload.da] = ora;
        setSaluto((s) => ({ da: payload.da, n: (s?.n ?? 0) + 1 }));
      })
      .subscribe((stato) => {
        if (stato === "SUBSCRIBED") void ch.track({ da: Date.now() });
      });
    canale.current = ch;
    return () => {
      canale.current = null;
      void supabase.removeChannel(ch);
    };
  }, [groupId, io]);

  const manda = useCallback((a: string) => {
    void canale.current?.send({ type: "broadcast", event: "saluto", payload: { da: io, a } });
  }, [io]);
  const chiudi = useCallback(() => setSaluto(null), []);
  return { presenti, saluto, chiudi, manda };
}
