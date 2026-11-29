// Codice di recupero: immagine da salvare nel telefono (resta solo lì, non va mai sul sito).

// Pagina del codice subito dopo la creazione (o il recupero) di un accesso; "avanti" = dove andare quando la persona
// dice di averlo salvato (se manca, la pagina principale del gruppo).
export function indirizzoCodice(gruppo: string, avanti?: string) {
  return `/gruppo/${gruppo}/sicurezza?nuovo=1${avanti ? `&avanti=${encodeURIComponent(avanti)}` : ""}`;
}

// Si accettano solo pagine dello stesso gruppo (niente indirizzi esterni).
export function avantiValido(gruppo: string, richiesto: string) {
  return richiesto === `/gruppo/${gruppo}` || richiesto.startsWith(`/gruppo/${gruppo}/`) ? richiesto : `/gruppo/${gruppo}`;
}

// Disegna il codice su una cartolina 1080×720. Restituisce null se il telefono non sa disegnare.
export async function immagineCodice(codice: string, gruppo: string): Promise<Blob | null> {
  try {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 720;
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#f3e8cf";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#e5481e";
    g.lineWidth = 6;
    g.setLineDash([22, 14]);
    g.strokeRect(36, 36, c.width - 72, c.height - 72);
    g.setLineDash([]);
    g.textAlign = "center";
    g.fillStyle = "#2c4a32";
    g.font = "700 52px system-ui, sans-serif";
    g.fillText("Codice di recupero", c.width / 2, 170);
    g.font = "400 38px system-ui, sans-serif";
    g.fillText(gruppo.length > 34 ? `${gruppo.slice(0, 33)}…` : gruppo, c.width / 2, 235);
    g.fillStyle = "#e5481e";
    g.font = "700 96px ui-monospace, Menlo, Consolas, monospace";
    g.fillText(codice, c.width / 2, 420);
    g.fillStyle = "#2c4a32";
    g.font = "400 32px system-ui, sans-serif";
    g.fillText("Serve per scegliere una nuova password se la dimentichi.", c.width / 2, 540);
    g.fillText("Tienilo al sicuro e non farlo vedere a nessuno.", c.width / 2, 590);
    return await new Promise((ok) => c.toBlob((b) => ok(b), "image/png"));
  } catch {
    return null;
  }
}
