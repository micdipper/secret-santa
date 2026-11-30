// Finto Supabase per i test end-to-end: un piccolo server in locale (porta 54399) a cui il SERVER di Next
// chiede chi è collegato e le poche cose che legge prima di mostrare una pagina del gruppo (il layout).
// Il browser invece è simulato dentro ogni test (page.route, vedi supabase-finto.ts).
//
// Ogni test si presenta con un accesso suo (un "gettone" diverso): così i test in parallelo non si pestano i piedi.
//   PUT /__stub/<gettone>   con un JSON { gruppo, io, fine }  → cosa vede quell'utente
//   (tutto il resto sono le risposte di Supabase: /auth/v1/user, /rest/v1/groups, /rest/v1/group_members, /rest/v1/rpc/fine_gruppo)
import http from "node:http";

const PORTA = 54399;
const utenti = new Map(); // gettone → { gruppo, io, fine }

const decodifica = (gettone) => {
  try {
    return JSON.parse(Buffer.from(gettone.split(".")[1], "base64url").toString());
  } catch {
    return null;
  }
};

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORTA}`);
    const intestazioni = {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "*",
    };
    const rispondi = (stato, corpo) => {
      res.writeHead(stato, intestazioni);
      res.end(corpo === undefined ? "" : JSON.stringify(corpo));
    };
    if (req.method === "OPTIONS") return rispondi(204);

    let testo = "";
    req.on("data", (pezzo) => (testo += pezzo));
    req.on("end", () => {
      if (url.pathname === "/__stub/salute") return rispondi(200, { ok: true });
      if (url.pathname.startsWith("/__stub/") && req.method === "PUT") {
        utenti.set(decodeURIComponent(url.pathname.slice(8)), JSON.parse(testo || "{}"));
        return rispondi(200, { ok: true });
      }

      const gettone = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      const claims = decodifica(gettone);
      const io = claims ? utenti.get(gettone) : undefined;

      if (url.pathname === "/auth/v1/user") {
        if (!claims) return rispondi(401, { message: "non collegato" });
        return rispondi(200, { id: claims.sub, aud: "authenticated", role: "authenticated", email: `${claims.sub}@users.secretsanta.local`, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
      }
      if (url.pathname.startsWith("/auth/v1/.well-known")) return rispondi(200, { keys: [] });

      // cosa legge il layout del gruppo (con l'accesso di quel test); chi non ha fissato niente non vede niente
      const unico = (req.headers.accept ?? "").includes("vnd.pgrst.object");
      const riga = (valore) => (valore == null ? (unico ? null : []) : unico ? valore : [valore]);
      if (url.pathname === "/rest/v1/groups") return rispondi(200, riga(io?.gruppo));
      if (url.pathname === "/rest/v1/group_members") return rispondi(200, riga(io?.io));
      if (url.pathname === "/rest/v1/rpc/fine_gruppo") return rispondi(200, io?.fine ?? null);
      return rispondi(200, []);
    });
  })
  .listen(PORTA, () => console.log(`finto Supabase in ascolto su ${PORTA}`));
