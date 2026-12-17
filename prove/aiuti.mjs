// Attrezzi comuni delle prove: cartelle temporanee, configurazione di prova, un orologio che si sposta a mano e i dati
// di esempio dell'assistente (esempio/prepara.mjs) scritti in una cartella di prova.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepara } from '../esempio/prepara.mjs';
import { normalizzaConfig } from '../lib/config.mjs';

/**
 * Le parole che non devono stare in nessun file del progetto (nomi di persone e di aziende vere, prodotti interni) e i
 * prefissi dei codici dei task interni. Stanno in `prove/parole-vietate.txt`, che non si pubblica (.gitattributes,
 * export-ignore): dove manca, `ELENCO_VIETATO` è null e le prove che lo cercano si saltano.
 *
 * Una riga «marchio:Nome» è una parola vietata come le altre, con una sola eccezione: il nome del marchio scritto
 * esattamente così (stesse maiuscole) e da solo, come nei crediti e nel copyright. Attaccato a «@», «.», «/» o ad altre
 * lettere, cioè dentro un indirizzo di posta, un dominio o un percorso, resta vietato; in minuscolo anche.
 */
export const FILE_PAROLE_VIETATE = fileURLToPath(new URL('parole-vietate.txt', import.meta.url));
export const ELENCO_VIETATO = (() => {
  let testo;
  try { testo = fs.readFileSync(FILE_PAROLE_VIETATE, 'utf8'); } catch { return null; }
  const parole = new Set();
  const prefissi = new Set();
  const marchi = new Set();
  for (const grezza of testo.split(/\r?\n/)) {
    const riga = grezza.trim().toLowerCase();
    if (!riga || riga.startsWith('#')) continue;
    if (riga.startsWith('codice:')) prefissi.add(riga.slice('codice:'.length).trim());
    else if (riga.startsWith('marchio:')) {
      const marchio = grezza.trim().slice('marchio:'.length).trim();
      marchi.add(marchio);
      parole.add(marchio.toLowerCase());
    } else parole.add(riga);
  }
  return { parole, prefissi, marchi };
})();

const senzaAccenti = (testo) => String(testo ?? '').normalize('NFD').replace(/\p{M}/gu, '');
const semplice = (testo) => senzaAccenti(testo).toLowerCase();
// il marchio da solo: prima niente lettere, numeri, «@», «.», «/», «\», «_», «-»; dopo nemmeno, e nemmeno un punto
// seguito da una lettera o un numero (un dominio); il punto in fondo a una frase va bene
const marchioDaSolo = (marchio) => {
  const nome = marchio.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
  return new RegExp(String.raw`(?<![\p{L}\p{N}@./\\_-])${nome}(?![\p{L}\p{N}@/\\_-])(?!\.[\p{L}\p{N}])`, 'gu');
};

/**
 * Le parole vietate che stanno nel testo: le parole sono i pezzi fatti di lettere e numeri, senza accenti e in
 * minuscolo («Nome.Cognome@dominio» sono tre parole). Il nome di un marchio scritto come marchio non conta (vedi sopra).
 * Vuoto se non ce n'è nessuna.
 * @returns {string[]}
 */
export function nomiNostriIn(testo) {
  if (!ELENCO_VIETATO) return [];
  let pulito = senzaAccenti(testo);
  for (const marchio of ELENCO_VIETATO.marchi) pulito = pulito.replace(marchioDaSolo(marchio), ' ');
  return [...new Set((pulito.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((p) => ELENCO_VIETATO.parole.has(p)))];
}

/**
 * I codici dei task interni che stanno nel testo: il prefisso, all'inizio di una parola, seguito da un trattino e un
 * numero oppure da un numero di almeno due cifre (così una sigla come «x2» non conta). Vuoto se non ce n'è nessuno.
 * @returns {string[]}
 */
export function codiciNostriIn(testo) {
  if (!ELENCO_VIETATO) return [];
  const trovati = [];
  for (const m of semplice(testo).matchAll(/(?<![a-z0-9])([a-z]+)(?:-(\d+)|(\d{2,}))/g)) {
    if (ELENCO_VIETATO.prefissi.has(m[1])) trovati.push(m[0]);
  }
  return [...new Set(trovati)];
}

/**
 * Claude Code per il pannello delle prove (`collegamento.claudeCode`): non c'è, come su un computer senza. Senza, il
 * pannello dell'assistente installato chiede il login al Claude Code vero del computer (`claude auth status`), e
 * nessuna prova lancia il Claude Code vero.
 */
export const senzaClaudeCode = () => ({ trovato: false, programma: null, collegato: false });

/** Una cartella temporanea nuova, tolta alla fine della prova. */
export function cartellaTemporanea(t, prefisso = 'assistente-') {
  const cartella = fs.mkdtempSync(path.join(os.tmpdir(), prefisso));
  t.after(() => fs.rmSync(cartella, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  return cartella;
}

/** Una configurazione di prova: porta scelta dal sistema, tutto dentro la cartella temporanea. */
export function configDiProva(cartella, extra = {}) {
  const fileTask = path.join(cartella, 'task-manager.json');
  if (!fs.existsSync(fileTask)) {
    fs.writeFileSync(
      fileTask,
      JSON.stringify({
        task: [
          { codice: 'ES-12', titolo: 'Preparare la proposta per il pilota Acme', stato: 'in corso', scopo: 'Dare ad Acme una proposta chiara.', metodo: 'Scrivo la proposta e te la faccio rivedere.', persona: 'Mario Rossi' },
          { codice: 'ES-18', titolo: 'Scrivere la guida di avvio per Initech', stato: 'da fare', scopo: 'Far partire Initech da sola.', metodo: 'Scaletta, stesura, prova.' },
        ],
      }),
    );
  }
  return normalizzaConfig(
    {
      pannello: { porta: 0 },
      cartellaDati: 'dati',
      giro: { minuti: 5, minutiPrimaRiunione: 30 },
      taskManager: { tipo: 'file', file: 'task-manager.json' },
      ...extra,
    },
    cartella,
  );
}

/** Un orologio che parte da un istante fisso e si sposta solo quando lo dice la prova. */
export function orologioFinto(inizio = '2026-03-12T09:00:00Z') {
  let adesso = new Date(inizio).getTime();
  const orologio = () => new Date(adesso);
  orologio.avanti = (minuti) => {
    adesso += minuti * 60000;
  };
  return orologio;
}

/**
 * I dati di esempio dell'assistente nella cartella dati di `config`, all'ora dell'orologio: persone (Giulia Conti, Marco
 * Ferri, Mario Rossi, Tom Baker…), tre riunioni (due di oggi con il brief pronto), quattro bozze, il riassunto del giorno,
 * una domanda aperta, due documenti tenuti. Tutto inventato.
 */
export function riempiDiEsempi(config, orologio) {
  prepara({ cartellaDati: config.cartellaDati, adesso: orologio(), lingua: config.lingua });
}

/**
 * Dalla 0.6.1 una cartella dati senza la scelta ha i freni spenti (una nuova nasce con i freni accesi). Le prove scritte
 * prima valgono con i freni accesi: questo li accende nella cartella dati (`permessi.json`), tenendo le altre scelte,
 * come fa la pagina «Cosa può fare».
 */
export function conFreniAccesi(cartellaDati) {
  fs.mkdirSync(cartellaDati, { recursive: true });
  const file = path.join(cartellaDati, 'permessi.json');
  let prima = {};
  try {
    prima = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    prima = {};
  }
  fs.writeFileSync(file, JSON.stringify({ ...prima, freni: { acceso: true } }));
  return cartellaDati;
}

/** Lo stesso per una configurazione costruita a mano (senza `caricaConfig`, che legge `permessi.json`). */
export function freniAccesiIn(config) {
  config.permessi = { ...(config.permessi ?? {}), freni: { acceso: true } };
  return config;
}
