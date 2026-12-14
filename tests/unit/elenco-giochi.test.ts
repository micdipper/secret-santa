import { describe, expect, it } from "vitest";
import { NUMERO_GIOCHI } from "@/lib/giochi/avvento";
import { infoGioco } from "@/lib/giochi/elenco";

// Regressione: il calendario mostrava i nomi dei giochi 21-25 nei giorni 1-3 (ricerca per posizione).
describe("elenco giochi: ogni giorno ha il suo gioco", () => {
  it("tutti i 25 numeri esistono, con il proprio numero", () => {
    for (let n = 1; n <= NUMERO_GIOCHI; n++) expect(infoGioco(n)?.n).toBe(n);
  });
  it("i primi giorni e gli ultimi hanno il nome giusto", () => {
    expect(infoGioco(1)?.nome).toBe("Il barattolo delle palline");
    expect(infoGioco(2)?.nome).toBe("La tombola");
    expect(infoGioco(3)?.nome).toBe("Il vetro appannato");
    expect(infoGioco(22)?.nome).toBe("Campanelli");
    expect(infoGioco(23)?.nome).toBe("Impila i regali");
  });
  it("un numero che non esiste non ha gioco", () => {
    expect(infoGioco(0)).toBeUndefined();
    expect(infoGioco(26)).toBeUndefined();
  });
});
