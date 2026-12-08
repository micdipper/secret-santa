// Le funzioni del database dell'albero, finte e in memoria: servono alla sala prove per far girare la pagina vera
// (`AlberoPagina`) senza accesso e senza scrivere niente. Le regole sono una versione corta di quelle vere.
import type { Rpc } from "@/components/albero/albero-pagina";
import { ANNAFFIATE_AL_GIORNO, pallinePerPersona } from "@/lib/albero";

type Oggetto = { id: string; chiave: string; posto: number | null };

export function creaRpcProva({ persone, crescita, bonus, stella, sbloccaTra = 0 }: { persone: number; crescita: number; bonus: number; stella?: string; sbloccaTra?: number }): Rpc {
  const valore = 1 / (persone * ANNAFFIATE_AL_GIORNO * 10);
  let c = crescita;
  let oggi = 0;
  let scorta = bonus;
  const miei: Oggetto[] = [
    ...["p|tonda|vermiglio|tinta", "p|goccia|verde|tinta", "p|tonda|oro|tinta", "p|pigna|crema|tinta", "p|goccia|verde-oro|stelline", "p|fiocco|brina|", "l|oro", "l|bianco", "t|argento"].map((chiave, i) => ({ id: `o${i}`, chiave, posto: null })),
  ];
  const sblocco = Date.now() + sbloccaTra * 1000; // quando si sblocca la stella (in prova: fra qualche secondo)
  let scena: number | null = null;
  let messa = false;
  const finito = () => c >= 0.999999;
  const stato = () => ({
    albero: { sbloccato: true, crescita: c, finito: finito(), annaffiate_oggi: oggi, bonus_annaffiate: scorta, persone, quota: { palline: pallinePerPersona(persone), luci: 2, tinsel: 2 } },
    mancano: [],
    miei: miei.map((o) => ({ ...o })),
    appesi: miei.filter((o) => o.posto !== null).map((o) => ({ tipo: o.chiave[0], posto: o.posto, chiave: o.chiave, mio: true, oggetto: o.id })),
    regali: [],
    lettere: [],
    lettere_tenute: [],
  });
  const no = (message: string) => ({ data: null, error: { message } });
  return async (funzione, args) => {
    if (funzione === "get_albero") return { data: stato(), error: null };
    if (funzione === "riscuoti_tutti_doni") return { data: [], error: null };
    if (funzione === "stella_luminosa") return { data: { pronta: !!stella, member_id: stella ?? null, somma: stella ? 74 : null, scena_secondi: scena, messa, sblocca_tra: stella ? Math.max(0, Math.ceil((sblocco - Date.now()) / 1000)) : null }, error: null };
    if (funzione === "avvia_stella_scena") {
      scena ??= 0;
      return { data: null, error: null };
    }
    if (funzione === "appendi_stella") {
      if (Date.now() < sblocco) return no("La stella si può mettere in cima dalle 18 del giorno dopo l'ultimo gioco");
      messa = true;
      return { data: { pronta: true, member_id: stella ?? null, somma: 74, scena_secondi: scena ?? 0, messa, sblocca_tra: 0 }, error: null };
    }
    if (funzione === "annaffia") {
      if (finito()) return no("L'albero è già cresciuto");
      if (oggi < ANNAFFIATE_AL_GIORNO) {
        oggi += 1;
        c = Math.min(1, c + valore);
      } else if (scorta > 0) {
        scorta -= 1;
        c = Math.min(1, c + valore / 2);
      } else return no("Hai già fatto le due annaffiate di oggi");
      return { data: { crescita: c, finito: finito(), annaffiate_oggi: oggi, bonus_annaffiate: scorta }, error: null };
    }
    if (funzione === "appendi_oggetto") {
      const o = miei.find((x) => x.id === args.p_oggetto);
      if (!o || !finito()) return no("In prova si può appendere solo a albero cresciuto");
      if (miei.some((x) => x.posto === args.p_posto && x.chiave[0] === o.chiave[0])) return no("Quel posto è già occupato");
      o.posto = args.p_posto as number;
      return { data: null, error: null };
    }
    if (funzione === "togli_oggetto") {
      const o = miei.find((x) => x.id === args.p_oggetto);
      if (o) o.posto = null;
      return { data: null, error: null };
    }
    return no("In prova questo non si salva.");
  };
}
