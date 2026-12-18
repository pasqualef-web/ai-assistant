// Scrive i dati di esempio nella cartella dati dell'assistente, dalle stesse porte da cui entrano quelli veri
// (lib/sources.mjs, lib/contact-log.mjs, lib/incoming/inbox.mjs): così l'esempio ha sempre la forma giusta. Lo chiama
// `start.mjs`, SOLO in modalità esempio. I dati sono tutti inventati (example/world.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { dimenticaOrigine, importaFile, tieni } from '../lib/incoming/inbox.mjs';
import { fileRegistro } from '../lib/memory-folder.mjs';
import { apriDati } from '../lib/data.mjs';
import { ErroreJarvis } from '../lib/errors.mjs';
import { aggiornaJson, leggiJson, scriviJson } from '../lib/file.mjs';
import { importaBrief, importaGiorno, importaMessaggi, importaRiunioni, importaScheda } from '../lib/sources.mjs';
import { giornoLocale } from '../lib/time.mjs';
import { aggiornaRegistro, aggiungiStorico } from '../lib/contact-log.mjs';
import { creaMondo } from './world.mjs';

/** Il segno lasciato dall'ultima volta: di che giorno e in che lingua sono i dati, e quando finiscono le riunioni di oggi. */
const fileSegno = (cartellaDati) => path.join(cartellaDati, 'esempio.json');
/** Da dove arrivano i documenti di esempio: il nome si legge nelle risposte, quindi segue la lingua. */
const origineDi = (lingua) => ({ nome: lingua === 'en' ? 'example' : 'esempio', via: 'pagina' });
const idOrigine = (lingua) => `pagina-${origineDi(lingua).nome}`;
const DECISIONE = 'esempio:noah';

/** Vero se i dati di esempio ci sono già, sono di oggi e nella lingua giusta, e le riunioni di oggi non sono già finite. */
export function pronto({ cartellaDati, adesso = new Date(), lingua = 'it' }) {
  const segno = leggiJson(fileSegno(cartellaDati), null);
  return segno?.giorno === giornoLocale(adesso) && segno.lingua === lingua && adesso.toISOString() <= segno.fino;
}

/**
 * Scrive i dati di esempio. Quello che la persona ha fatto resta: le bozze già chiuse, la chat, i task segnati a mano,
 * chi ha tolto dalla memoria.
 * @param {{ cartellaDati: string, adesso?: Date, lingua?: 'it'|'en' }} cosa
 */
export function prepara({ cartellaDati, adesso = new Date(), lingua = 'it' }) {
  fs.mkdirSync(cartellaDati, { recursive: true });
  const prima = leggiJson(fileSegno(cartellaDati), null);
  const mondo = creaMondo({ adesso, lingua });
  const dati = apriDati(cartellaDati, { orologio: () => adesso });
  const config = { cartellaDati };

  // senza il segno sono i dati di esempio di una versione di prima, con bozze che nessuna lettura chiuderebbe più
  if (!prima) scriviJson(path.join(cartellaDati, 'bozze.json'), { bozze: [] });
  importaRiunioni(dati, { riunioni: mondo.riunioni }, adesso);
  for (const [id, brief] of Object.entries(mondo.brief)) importaBrief(dati, id, brief, adesso);
  importaMessaggi(dati, { messaggi: mondo.messaggi }, adesso);
  importaGiorno(dati, mondo.giorno, adesso);
  for (const scheda of mondo.schede) {
    try {
      importaScheda(dati, scheda);
    } catch (errore) {
      // la persona l'ha tolta dalla sua memoria: resta tolta
      if (!(errore instanceof ErroreJarvis)) throw errore;
    }
  }

  // la memoria dei contatti si rifà da capo: le date dell'esempio si spostano ogni giorno
  fs.rmSync(fileRegistro(cartellaDati), { force: true });
  aggiungiStorico({ config, json: mondo.storico, adesso });
  aggiornaRegistro({ config, dati, adesso });

  if (prima && prima.lingua !== lingua) dimenticaOrigine(cartellaDati, idOrigine(prima.lingua), adesso);
  importaFile(cartellaDati, { origine: origineDi(lingua), file: mondo.documenti, adesso });
  tieni(cartellaDati, { origine: idOrigine(lingua), adesso });

  aggiornaJson(path.join(cartellaDati, 'decisioni.json'), { decisioni: [] }, (d) => ({
    ...d,
    decisioni: (Array.isArray(d?.decisioni) ? d.decisioni : []).filter((x) => x?.chiave !== DECISIONE || x.stato !== 'aperta'),
  }));
  dati.apriDecisione({ chiave: DECISIONE, tipo: 'cervello', ...mondo.decisione });

  if (prima?.giorno !== giornoLocale(adesso) || prima.lingua !== lingua) {
    const bozze = dati.leggiBozze();
    for (const { rif, ...m } of mondo.chat) {
      // l'id di una bozza lo dà il programma: qui si conosce solo quello del messaggio a cui risponde
      const id = rif.tipo === 'bozza' ? bozze.find((x) => x.chiave.endsWith(`|${rif.id}`))?.id : rif.id;
      dati.aggiungiMessaggio({ da: 'jarvis', ...m, ...(id ? { rif: { ...rif, id } } : {}) });
    }
  }

  const ultimaDiOggi = mondo.riunioni[1];
  scriviJson(fileSegno(cartellaDati), {
    nota: 'Dati di esempio, inventati: li riscrive start.mjs.',
    giorno: giornoLocale(adesso),
    lingua,
    fino: new Date(Date.parse(ultimaDiOggi.inizio) + ultimaDiOggi.minuti * 60000).toISOString(),
  });
}
