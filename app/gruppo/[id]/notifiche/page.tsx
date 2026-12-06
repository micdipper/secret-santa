"use client";

import { useParams } from "next/navigation";
import { ImpostazioniNotifiche } from "@/components/notifiche";
import { TestataInterna } from "@/components/ui";

export default function PaginaNotifiche() {
  const { id } = useParams<{ id: string }>();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna indietro={`/gruppo/${id}`} etichettaIndietro="Torna al gruppo" titolo="Notifiche" sottotitolo="Per non perderti niente." />
      <ImpostazioniNotifiche />
    </main>
  );
}
