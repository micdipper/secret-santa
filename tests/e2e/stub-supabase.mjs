// Finto Supabase per i test end-to-end: un piccolo server in locale (porta 54399) a cui il SERVER di Next
// chiede chi è collegato e i dati che legge prima di mostrare una pagina del gruppo (il layout e le pagine "server").
// Il browser invece è simulato dentro ogni test (page.route, vedi supabase-finto.ts).
//
// Ogni test si presenta con un accesso suo (un "gettone" diverso): così i test in parallelo non si pestano i piedi.
//   PUT /__stub/<gettone>   con un JSON { tabelle: { nome: [righe] }, rpc: { nome: valore } }  → cosa vede quell'utente
// Le letture (GET /rest/v1/<tabella>) rispondono come PostgREST nelle parti che ci servono: filtri `colonna=eq.valore`
// e `colonna=in.(a,b)`, scelta delle colonne con `select=`, e un solo risultato se la pagina lo chiede (single/maybeSingle).
import http from "node:http";

const PORTA = 54399;
const utenti = new Map(); // gettone → { tabelle, rpc }

const decodifica = (gettone) => {
  try {
    return JSON.parse(Buffer.from(gettone.split(".")[1], "base64url").toString());
  } catch {
    return null;
  }
};

// "id, name, moodboard_items(count)" → ["id", "name", "moodboard_items"]  (senza spezzare dentro le parentesi)
function colonne(select) {
  if (!select || select.trim() === "*") return null;
  const fuori = [];
  let profondita = 0;
  let corrente = "";
  for (const c of select) {
    if (c === "(") profondita++;
    if (c === ")") profondita--;
    if (c === "," && profondita === 0) {
      fuori.push(corrente);
      corrente = "";
    } else corrente += c;
  }
  fuori.push(corrente);
  return fuori.map((x) => x.trim().replace(/\(.*$/, "").replace(/^.*:/, "")).filter(Boolean);
}

function leggi(righe, params) {
  let r = [...righe];
  for (const [chiave, valore] of params) {
    if (["select", "order", "limit", "offset"].includes(chiave) || chiave.includes(".")) continue;
    if (valore.startsWith("eq.")) r = r.filter((x) => String(x[chiave]) === valore.slice(3));
    else if (valore.startsWith("in.(")) {
      const ammessi = valore.slice(4, -1).split(",");
      r = r.filter((x) => ammessi.includes(String(x[chiave])));
    }
  }
  const scelte = colonne(params.get("select"));
  if (scelte) r = r.map((x) => Object.fromEntries(scelte.filter((k) => k in x).map((k) => [k, x[k]])));
  return r;
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORTA}`);
    const intestazioni = {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "*",
      "access-control-expose-headers": "*",
    };
    const rispondi = (stato, corpo, extra = {}) => {
      res.writeHead(stato, { ...intestazioni, ...extra });
      res.end(corpo === undefined || req.method === "HEAD" ? "" : JSON.stringify(corpo));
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

      const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
      if (rpc) return rispondi(200, io?.rpc?.[rpc[1]] ?? null);

      const tabella = url.pathname.match(/^\/rest\/v1\/([^/]+)$/);
      if (tabella && (req.method === "GET" || req.method === "HEAD")) {
        const righe = leggi(io?.tabelle?.[tabella[1]] ?? [], url.searchParams);
        const unico = (req.headers.accept ?? "").includes("vnd.pgrst.object");
        return rispondi(200, unico ? (righe[0] ?? null) : righe, { "content-range": `*/${righe.length}` });
      }
      return rispondi(200, []);
    });
  })
  .listen(PORTA, () => console.log(`finto Supabase in ascolto su ${PORTA}`));
