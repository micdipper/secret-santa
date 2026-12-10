import type { NextRequest } from "next/server";
import { aggiornaSessione } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return aggiornaSessione(request);
}

export const config = {
  // /api è escluso: le sue route (cron delle notifiche e lavoro notturno) si autenticano con una parola segreta, non con la sessione
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)"],
};
