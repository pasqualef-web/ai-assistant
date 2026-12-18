// Attrezzi delle prove di «Su misura» (test/custom*.test.mjs): una configurazione di prova con la sua cartella
// dati, i comandi veri di assistant.mjs, e una frase scritta «dalla persona» in chat (un ordine «testo», come lo crea il
// server per /api/messaggio). Persone e frasi INVENTATE.

import fs from 'node:fs';
import path from 'node:path';
import { esegui } from '../assistant.mjs';
import { normalizzaConfig } from '../lib/config.mjs';
import { apriDati } from '../lib/data.mjs';
import { FILE_SU_MISURA } from '../lib/custom.mjs';
import { cartellaTemporanea, orologioFinto } from './helpers.mjs';

export const ADESSO = '2026-03-12T10:00:00Z';

export function accendi(t, { modo = 'esempio', porta = 0, adesso = ADESSO } = {}) {
  const cartella = cartellaTemporanea(t);
  const grezzo = {
    modo,
    persona: 'Anna Verdi',
    pannello: { porta },
    cartellaDati: path.join(cartella, 'dati'),
    giro: { minuti: 5, minutiPrimaRiunione: 30 },
    taskManager: { tipo: 'nessuno' },
    fonti: { minuti: 15, orario: { giorni: [1, 2, 3, 4, 5, 6, 7], dalle: '00:00', alle: '23:59' }, connettori: [], github: { attivo: false } },
    protetti: { cartelle: [], porte: [] },
  };
  const file = path.join(cartella, 'config.json');
  fs.writeFileSync(file, JSON.stringify(grezzo));
  const config = normalizzaConfig(grezzo, cartella);
  const orologio = orologioFinto(adesso);
  const dati = apriDati(config.cartellaDati, { orologio });
  const comando = (...argomenti) => esegui(argomenti, { config, orologio });
  /** Un comando che deve fallire: il suo errore. */
  const fallisce = async (...argomenti) => {
    try {
      await comando(...argomenti);
    } catch (e) {
      return e;
    }
    throw new Error(`il comando doveva fallire: ${argomenti.join(' ')}`);
  };
  /** Una frase scritta dalla persona in chat: come la crea il server per /api/messaggio. */
  const frase = (testo) => {
    const ordine = dati.creaOrdine({ tipo: 'testo', testo });
    dati.aggiungiMessaggio({ da: 'tu', testo, ordine: ordine.id });
    return ordine.id;
  };
  return { cartella, file, config, orologio, dati, comando, fallisce, frase, cartellaDati: config.cartellaDati };
}

export const fileDi = (cartellaDati) => path.join(cartellaDati, FILE_SU_MISURA);
export const idDa = (risposta) => risposta.match(/\((n_[a-z0-9]{8})\)/)?.[1];
