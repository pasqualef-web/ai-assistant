// Il primo avvio guidato (fetta 6 del piano: il kit per chiunque). In modalità vero, finché manca qualcosa, Oggi dice
// i passi per cominciare e, per ognuno, cosa fare: chi sei, i connettori, la prima lettura delle fonti, le settimane
// passate. Si calcola da quello che l'assistente ha già (configurazione, stato delle fonti, registro dei contatti): non
// scrive niente e non lancia niente. Quando i passi sono tutti fatti, non c'è più.

import { giornoLocale, giorniFra } from './time.mjs';

// i valori che l'esempio della configurazione vero e l'installazione mettono al posto di quelli veri
const NOMI_DI_ESEMPIO = new Set(['tu', 'il tuo nome', 'nome cognome']);
const CONNETTORE_DI_ESEMPIO = /^nome-del-tuo-/i;
const GIORNI_DI_STORICO = 7;

/**
 * I passi del primo avvio. Funzione pura. `null` fuori dalla modalità vero.
 * @param {object} cosa
 * @param {object} cosa.config
 * @param {{ aggiornato: string, voci: { esito: string }[] }|null} [cosa.statoFonti] lib/sources.mjs, leggiStatoFonti
 * @param {{ riunioni: { dal: string|null } }|null} [cosa.registro] lib/contact-log.mjs, riassuntoRegistro
 * @param {Date} cosa.adesso
 * @returns {null | { fatti: number, totale: number, passi: { chiave: string, titolo: string, fatto: boolean, come: string }[] }}
 */
export function primoAvvio({ config, statoFonti = null, registro = null, dirette = null, adesso }) {
  if (config.modo !== 'vero') return null;
  // l'assistente installato con l'installabile: niente terminale né file da scrivere. I passi sono quelli del
  // benvenuto: chi sei, almeno una fonte collegata (Slack, posta o calendario), la sua prima lettura
  if (config.installato === true) {
    const voci = dirette && typeof dirette === 'object' ? Object.values(dirette).filter((d) => d && typeof d === 'object') : [];
    const passi = [
      {
        chiave: 'persona', titolo: 'Chi sei',
        fatto: typeof config.persona === 'string' && !NOMI_DI_ESEMPIO.has(config.persona.trim().toLowerCase()),
        come: 'scrivi il tuo nome in Personalizza, nella barra a sinistra',
      },
      {
        chiave: 'collega', titolo: 'Slack, la posta o il calendario',
        fatto: voci.some((d) => d.collegata === true),
        come: 'collegane almeno uno dalla pagina Collega, nella barra a sinistra: ci vogliono pochi minuti',
      },
      {
        chiave: 'lettura', titolo: 'La prima lettura',
        fatto: voci.some((d) => d.collegata === true && typeof d.letta === 'string' && Boolean(d.letta)),
        come: 'parte da sola appena colleghi una fonte: nella pagina Collega vedi a che punto è',
      },
    ];
    return { fatti: passi.filter((p) => p.fatto).length, totale: passi.length, passi };
  }
  const connettori = Array.isArray(config.fonti?.connettori) ? config.fonti.connettori : [];
  // Lo storico c'è se nel registro dei contatti ci sono riunioni di almeno una settimana fa. Solo le riunioni: il pannello
  // legge quelle di oggi, mentre fra i messaggi può entrare anche una vecchia email che aspetta risposta.
  const dal = registro?.riunioni?.dal;
  const passi = [
    {
      chiave: 'persona', titolo: 'Chi sei',
      fatto: typeof config.persona === 'string' && !NOMI_DI_ESEMPIO.has(config.persona.trim().toLowerCase()),
      come: 'scrivi il tuo nome in config.vero.json, alla voce «persona», e riaccendi',
    },
    {
      chiave: 'connettori', titolo: 'I connettori da leggere',
      fatto: connettori.length > 0 && !connettori.some((c) => CONNETTORE_DI_ESEMPIO.test(String(c))),
      come: 'scrivi in config.vero.json, alla voce «fonti.connettori», i connettori di Claude Code che il cervello legge (docs/GUIDE.md, «La modalità vero»), e riaccendi',
    },
    {
      // fatta quando il cervello ha letto davvero almeno una fonte, non solo passato lo stato
      chiave: 'fonti', titolo: 'La prima lettura delle fonti',
      fatto: Array.isArray(statoFonti?.voci) && statoFonti.voci.some((v) => v?.esito === 'ok'),
      come: 'la fa il cervello da solo quando è acceso, in orario di lavoro: il riquadro Fonti in basso a sinistra dice quali fonti non ha letto e come collegarle',
    },
    {
      chiave: 'storico', titolo: 'Le settimane passate',
      fatto: typeof dal === 'string' && giorniFra(dal, giornoLocale(adesso)) >= GIORNI_DI_STORICO,
      come: 'dal terminale, «node assistant.mjs storico --settimane 4 --vero», poi lo stesso con «--salta 4» e con «--salta 8», uno alla volta',
    },
  ];
  return { fatti: passi.filter((p) => p.fatto).length, totale: passi.length, passi };
}
