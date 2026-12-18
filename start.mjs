#!/usr/bin/env node
// Accende l'assistente: il pannello, il giro proattivo ogni tot minuti e l'esecutore degli ordini.
// Un processo solo, che fa una cosa alla volta. Si ferma con Ctrl+C (oppure con `node stop.mjs`).
//
//   node start.mjs            accende e stampa l'indirizzo del pannello
//   node start.mjs --apri     in più apre il pannello nel browser
//   node start.mjs --da-capo  mette da parte lo stato di prima e rigenera i dati di esempio (solo in modalità esempio)
//   node start.mjs --installato  l'assistente installato con l'installabile per Windows: la configurazione e i
//                             dati stanno nella cartella in ASSISTENTE_CASA (la mette l'avviatore), e il cervello
//                             non parte da solo

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { chiediSpegnimentoCervello } from './lib/brain-switch.mjs';
import { frenoVerificato, ripulisciSegnoRimasto, statoCervello } from './lib/brain.mjs';
import { applicaAspetto } from './lib/appearance.mjs';
import { caricaConfig, RADICE } from './lib/config.mjs';
import { connettoreDiPrima } from './lib/connect/taskmanager.mjs';
import { CERVELLO_DI_PRIMA, spostaDalCloneDiPrima } from './lib/legacy-paths.mjs';
import { ambientePulito } from './brain/session.mjs';
import { apriDati } from './lib/data.mjs';
import { ErroreJarvis } from './lib/errors.mjs';
import { creaGiro } from './lib/cycle.mjs';
import { creaEsecutore } from './lib/orders.mjs';
import { pulisciImmagini } from './lib/images.mjs';
import { controllaSveglia } from './lib/watchdog.mjs';
import { avviaServer } from './panel/server.mjs';
import { eIlProgrammaLanciato } from './lib/paths.mjs';

/**
 * I file di stato di Jarvis dentro `dati/`: sono gli unici che `--da-capo` sposta. `raffreddamento.json` lo scriveva
 * una versione di prima: si sposta anche lui, così i dati di esempio ripartono davvero da capo.
 */
const STATO = ['chat.jsonl', 'ordini', 'giorno.json', 'bozze.json', 'task.json', 'task-stato.json', 'riunioni.json', 'decisioni.json', 'raffreddamento.json', 'persone.json', 'stato.json', 'aspetto.json', 'stile.json', 'memoria-dimenticati.json', 'memoria', 'arrivi', 'esempio.json', 'immagini'];

/** Mette da parte lo stato di prima in `dati/vecchi/<ora>/`: si sposta, non si cancella. */
export function mettiDaParte(cartellaDati) {
  const presenti = STATO.filter((nome) => fs.existsSync(path.join(cartellaDati, nome)));
  if (presenti.length === 0) return null;
  const dove = path.join(cartellaDati, 'vecchi', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(dove, { recursive: true });
  for (const nome of presenti) fs.renameSync(path.join(cartellaDati, nome), path.join(dove, nome));
  return dove;
}

/**
 * In modalità esempio: scrive i dati inventati se mancano o se sono di un altro giorno (le riunioni di esempio stanno a
 * pochi minuti dal momento in cui si generano). In modalità vero non fa niente: lì ci sono i dati della persona.
 * @returns {Promise<boolean>} vero se li ha scritti
 */
export async function preparaEsempio(config, { forza = false, adesso = new Date() } = {}) {
  if (config.modo !== 'esempio') return false;
  const { prepara, pronto } = await import(new URL('./example/prepare.mjs', import.meta.url).href);
  if (!forza && pronto({ cartellaDati: config.cartellaDati, adesso, lingua: config.lingua })) return false;
  prepara({ cartellaDati: config.cartellaDati, adesso, lingua: config.lingua });
  return true;
}

/** La porta dell'assistente installato: diversa da quella degli altri pannelli che possono girare sullo stesso PC. */
export const PORTA_INSTALLATO = 4985;

/**
 * L'assistente installato (con l'installabile per Windows o per Mac) tiene configurazione e dati nella sua cartella
 * (`casa`). Se la configurazione non c'è ancora la scrive: dati veri, senza task manager, la sua porta, e il file
 * dell'icona del collegamento sul Desktop. Le fonti le collega la persona dal benvenuto.
 *
 * Task manager: chi l'aveva collegato con una versione di prima (quando il programma ne conosceva uno solo, fisso nel
 * codice) lo ritrova collegato, senza scrivere niente a mano: `collegaTaskManagerDiPrima`.
 * @param {string} casa
 * @param {{ piattaforma?: string, ambiente?: object }} [opzioni] per le prove (`ambiente`: quello del pannello)
 * @returns {string} il percorso della configurazione
 */
export function preparaInstallato(casa, { piattaforma = process.platform, ambiente = process.env } = {}) {
  const file = path.join(casa, 'config.json');
  if (fs.existsSync(file)) {
    collegaTaskManagerDiPrima(casa, file, { piattaforma, ambiente });
    return file;
  }
  fs.mkdirSync(casa, { recursive: true });
  const grezzo = {
    modo: 'vero',
    installato: true,
    pannello: { porta: PORTA_INSTALLATO },
    cartellaDati: path.join(casa, 'dati'),
    icona: path.join(casa, 'assistente.ico'),
    taskManager: { tipo: 'nessuno' },
  };
  fs.writeFileSync(file, `${JSON.stringify(grezzo, null, 2)}\n`, 'utf8');
  return file;
}

/**
 * L'aggiornamento di un assistente installato che aveva già collegato il task manager quando ce n'era uno solo, fisso
 * nel codice: adesso quale task manager lo dice la configurazione («taskManager.connettore»), e senza quel blocco
 * risulterebbe «non collegato». Il blocco si scrive qui, con i valori che l'assistente usava già: il connettore della
 * scelta salvata e il suo indirizzo nel Claude Code del cervello (lib/connect/taskmanager.mjs, `connettoreDiPrima`).
 * Si cambia solo quella voce, la configurazione di prima resta accanto in `config.json.prima-del-task-manager`. Non si
 * tocca niente se il blocco c'è già (scritto dalla persona o da qui), se la scelta è spenta, se il connettore non c'è
 * più, o se la configurazione non si legge. Un errore qui non ferma l'accensione: il task manager resta da collegare.
 */
function collegaTaskManagerDiPrima(casa, file, { piattaforma, ambiente }) {
  try {
    const testo = fs.readFileSync(file, 'utf8');
    const grezzo = JSON.parse(testo.replace(/^\uFEFF/, ''));
    if (!grezzo || typeof grezzo !== 'object' || Array.isArray(grezzo) || grezzo.installato !== true) return;
    const tm = grezzo.taskManager ?? {};
    if (typeof tm !== 'object' || Array.isArray(tm) || (tm.connettore !== undefined && tm.connettore !== null)) return;
    const cartellaDati = typeof grezzo.cartellaDati === 'string' && path.isAbsolute(grezzo.cartellaDati) ? grezzo.cartellaDati : path.join(casa, 'dati');
    // lo stesso Claude Code che legge i task: l'ambiente del cervello (brain/session.mjs), come «Prova il collegamento»
    const suo = grezzo.cervello?.ambiente && typeof grezzo.cervello.ambiente === 'object' && !Array.isArray(grezzo.cervello.ambiente)
      ? Object.fromEntries(Object.entries(grezzo.cervello.ambiente).filter(([, v]) => typeof v === 'string'))
      : {};
    const delCervello = ambientePulito(ambiente, file, suo);
    const casaUtente = (piattaforma === 'win32' ? delCervello.USERPROFILE : delCervello.HOME) || os.homedir();
    // i connettori della cartella del cervello: quella di adesso e quella con il nome di prima, dove li ha aggiunti chi
    // aggiorna da una versione vecchia
    const connettore = connettoreDiPrima({ cartellaDati, ambiente: delCervello, casa: casaUtente, cartella: [path.join(RADICE, 'brain'), path.join(RADICE, CERVELLO_DI_PRIMA)] });
    if (!connettore) return;
    const copia = `${file}.prima-del-task-manager`;
    if (!fs.existsSync(copia)) fs.writeFileSync(copia, testo, 'utf8');
    const nuovo = { ...grezzo, taskManager: { ...tm, connettore } };
    const provvisorio = `${file}.nuovo`;
    fs.writeFileSync(provvisorio, `${JSON.stringify(nuovo, null, 2)}\n`, 'utf8');
    fs.renameSync(provvisorio, file);
  } catch {
    // resta com'era: il task manager si collega a mano, come dice «Prova il collegamento»
  }
}

function apriNelBrowser(indirizzo) {
  const [programma, argomenti] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', indirizzo]] : process.platform === 'darwin' ? ['open', [indirizzo]] : ['xdg-open', [indirizzo]];
  execFile(programma, argomenti, { windowsHide: true }, () => {});
}

/**
 * Accende tutto. Serve anche alle prove, che passano una configurazione con porta 0 e cartelle temporanee.
 * @param {object} cosa
 * @param {object} cosa.config configurazione normalizzata
 * @param {(riga: string) => void} [cosa.scrivi] dove vanno le righe di stato (di base il terminale)
 * @param {() => Date} [cosa.orologio]
 * @returns {Promise<{ porta: number, indirizzo: string, token: string, giraOra: () => Promise<object>, quieto: () => Promise<void>, ferma: () => Promise<void> }>}
 */
export async function avvia({ config, scrivi = (riga) => console.log(riga), orologio = () => new Date() }) {
  const dati = apriDati(config.cartellaDati, { orologio });
  // il segno del cervello rimasto dalla sera prima, con un pid che oggi è di un altro programma: se restasse, gli
  // ordini andrebbero a una sessione che non c'è
  if (ripulisciSegnoRimasto(dati)) scrivi('Tolto il segno di un cervello che non c\'è più (rimasto dallo spegnimento).');
  const giro = creaGiro({ config, dati, orologio });
  const esecutore = creaEsecutore({ config, dati, giro, orologio });

  let fermo = false;
  let prossimo = null;
  let timer = null;
  let coda = Promise.resolve();

  /** Mette un lavoro in coda: giro e ordini non girano mai insieme, così non scrivono gli stessi file. */
  function metti(lavoro) {
    const esito = coda.then(() => (fermo ? undefined : lavoro()));
    coda = esito.catch((errore) => scrivi(`[errore] ${errore instanceof ErroreJarvis ? errore.message : errore?.message ?? errore}`));
    return esito;
  }

  function programma() {
    if (fermo) return;
    clearTimeout(timer);
    prossimo = new Date(orologio().getTime() + config.giro.minuti * 60000).toISOString();
    timer = setTimeout(() => giraOra().catch(() => {}), config.giro.minuti * 60000);
    timer.unref?.();
  }

  function giraOra() {
    return metti(async () => {
      try {
        const esito = await giro.gira();
        const ora = orologio().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        scrivi(esito.errori.length ? `[giro ${ora}] ${esito.esito}: ${esito.errori.join('; ')}` : `[giro ${ora}] ok`);
        return esito;
      } finally {
        // il prossimo giro si programma sempre, anche se questo è andato storto
        programma();
      }
    });
  }

  const sveglia = () => metti(() => esecutore.esegui());

  const server = await avviaServer({
    config,
    dati,
    giro,
    orologio,
    info: () => ({ prossimo, inCorso: giro.inCorso() }),
    dopoAzione: () => sveglia().catch(() => {}),
  });

  dati.pulisciOrdini(7);
  // le immagini della chat si tengono 30 giorni (lib/images.mjs): all'accensione e poi una volta al giorno
  const pulisciLeImmagini = () => {
    try {
      pulisciImmagini(config.cartellaDati, { adesso: orologio() });
    } catch {
      // si riprova domani
    }
  };
  pulisciLeImmagini();
  const pulizia = setInterval(pulisciLeImmagini, 86400000);
  pulizia.unref?.();
  // gli ordini scritti da un altro processo (i comandi da terminale) si vedono con un controllo ogni 2 secondi
  const controllo = setInterval(() => {
    try {
      if (!esecutore.alLavoro() && esecutore.daFare()) sveglia().catch(() => {});
    } catch {
      // la cartella è occupata per un attimo: si riprova al prossimo controllo
    }
  }, 2000);
  controllo.unref?.();

  // ogni mezzo minuto: il cervello prende gli ordini? Se no, la pagina lo dice (e perché, se lo sa). Il primo
  // controllo subito, così un avviso rimasto da prima che il pannello si spegnesse non resta
  controllaSveglia({ dati, adesso: orologio() }).catch(() => {});
  const sveglie = setInterval(() => {
    controllaSveglia({ dati, adesso: orologio() }).catch(() => {});
  }, 30000);
  sveglie.unref?.();

  async function ferma() {
    if (fermo) return;
    fermo = true;
    clearTimeout(timer);
    clearInterval(controllo);
    clearInterval(sveglie);
    clearInterval(pulizia);
    await coda.catch(() => {});
    await server.chiudi();
  }

  return { porta: server.porta, indirizzo: server.indirizzo, token: server.token, giraOra, quieto: () => coda, ferma };
}

/**
 * Tiene d'occhio la richiesta di spegnimento che scrive `stop.mjs`: un file nella cartella dei dati. Nell'assistente
 * installato la scrive anche il pannello (`chiediSpegnimento` in panel/server.mjs): «Spegni» nella pagina, oppure da
 * solo dopo `pannello.spegniDopoOre` ore senza la pagina aperta.
 * Serve perché su Windows uccidere questo processo lascerebbe viva la sessione di Claude Code che ha lanciato.
 * @returns {() => void} per smettere di guardare
 */
export function guardaLoSpegnimento(cartellaDati, quando) {
  const file = path.join(cartellaDati, 'ferma.richiesta');
  fs.rmSync(file, { force: true }); // una richiesta rimasta da un'altra volta non vale
  const giro = setInterval(() => {
    if (!fs.existsSync(file)) return;
    fs.rmSync(file, { force: true });
    clearInterval(giro);
    quando();
  }, 500);
  giro.unref?.();
  return () => clearInterval(giro);
}

async function principale() {
  const argomenti = process.argv.slice(2);
  const sconosciuti = argomenti.filter((a) => !['--apri', '--da-capo', '--vero', '--cervello', '--installato'].includes(a));
  if (sconosciuti.length) {
    throw new ErroreJarvis(`Opzione sconosciuta: ${sconosciuti[0]}. Uso: node start.mjs [--vero] [--cervello] [--apri] [--da-capo] [--installato]`, { codice: 2 });
  }

  const vero = argomenti.includes('--vero');
  const installato = argomenti.includes('--installato');
  let fileConfig = process.env.ASSISTENTE_CONFIG;
  if (installato) {
    const casa = process.env.ASSISTENTE_CASA;
    if (!casa || !path.isAbsolute(casa)) throw new ErroreJarvis('«--installato» vuole in ASSISTENTE_CASA il percorso completo della cartella dell\'assistente (lo mette l\'avviatore).', { codice: 2 });
    fileConfig = preparaInstallato(casa);
  }
  const { config, file } = caricaConfig({ file: fileConfig, vero });
  // un clone aggiornato con `git pull` dalle versioni con i nomi in italiano: gli appunti e i permessi del cervello
  // passano nella sua cartella nuova. Mai nell'assistente installato (lib/legacy-paths.mjs)
  for (const spostato of spostaDalCloneDiPrima({ radice: RADICE, installato: installato || config.installato === true })) {
    console.log(`Dalla cartella di prima del cervello: ${spostato}`);
  }
  // chi parte da qui (la finestra del cervello aperta dalla pagina, i comandi) legge la stessa configurazione
  process.env.ASSISTENTE_CONFIG = file;
  // in modalità vero il cervello parte con il pannello: le fonti dei connettori le legge lui. L'assistente installato
  // no: Slack, posta e calendario li legge il pannello, e il cervello (una sessione del piano Claude) non parte da solo
  const conCervello = !installato && (config.modo === 'vero' || argomenti.includes('--cervello'));

  if (argomenti.includes('--da-capo')) {
    if (config.modo !== 'esempio') throw new ErroreJarvis('«--da-capo» vale solo con i dati di esempio: con i dati veri non tocco niente.', { codice: 2 });
    const dove = mettiDaParte(config.cartellaDati);
    if (dove) console.log(`Stato di prima messo da parte in ${dove}`);
    // le scelte di prima (il nome, i colori, la home) sono andate con lo stato: si torna ai valori di base
    applicaAspetto(config);
  }
  console.log(`${config.nome} · modalità ${config.modo === 'vero' ? 'VERO (fonti vere, sola lettura)' : 'esempio'} · configurazione: ${path.basename(file)}`);
  if (await preparaEsempio(config, { forza: argomenti.includes('--da-capo') })) {
    console.log(`Dati di esempio, inventati, scritti in ${config.cartellaDati}`);
  }

  // con il cervello nello stesso terminale lo schermo è di Claude Code: le righe di stato vanno in un file
  fs.mkdirSync(config.cartellaDati, { recursive: true });
  const registro = path.join(config.cartellaDati, 'avvio.log');
  const scrivi = conCervello ? (riga) => fs.appendFileSync(registro, `${new Date().toISOString()} ${riga}\n`, 'utf8') : (riga) => console.log(riga);

  const acceso = await avvia({ config, scrivi });
  console.log(`Pannello: ${acceso.indirizzo}  (solo da questo computer)`);
  if (argomenti.includes('--apri')) apriNelBrowser(acceso.indirizzo);

  const interrompi = new AbortController();
  let spento = false;
  const spegni = async (codice = 0) => {
    if (spento) return;
    spento = true;
    interrompi.abort();
    // nell'assistente installato il cervello vive in una finestra sua: senza il pannello non serve, si spegne anche lui
    if (installato) {
      try {
        if (statoCervello(apriDati(config.cartellaDati)).acceso) chiediSpegnimentoCervello(config.cartellaDati);
      } catch {
        // il pannello si spegne comunque
      }
    }
    await acceso.ferma().catch(() => {});
    process.exit(codice);
  };
  guardaLoSpegnimento(config.cartellaDati, () => spegni(0));
  process.on('SIGTERM', () => spegni(0));

  if (!conCervello) {
    console.log(`Giro ogni ${config.giro.minuti} minuti. Per fermare: Ctrl+C, oppure «node stop.mjs» da un altro terminale.`);
    process.on('SIGINT', () => spegni(0));
    await acceso.giraOra();
    return;
  }

  console.log(`Adesso parte il cervello in questo terminale. Per spegnere tutto: chiudi la sessione, oppure «node stop.mjs${config.modo === 'vero' ? ' --vero' : ''}» da un altro terminale.`);
  console.log(`Le righe di stato del giro vanno in ${registro}`);
  acceso.giraOra().catch(() => {});
  // appena il gancio dimostra di essere attivo in questa sessione si fa un giro, così la prima lettura delle
  // fonti parte subito invece di aspettare il giro dopo
  const datiDelPannello = apriDati(config.cartellaDati);
  const attesaDelFreno = setInterval(() => {
    if (!frenoVerificato(datiDelPannello)) return;
    clearInterval(attesaDelFreno);
    acceso.giraOra().catch(() => {});
  }, 5000);
  attesaDelFreno.unref?.();
  const { sessione } = await import('./brain/session.mjs');
  let codice = 1;
  try {
    codice = await sessione({ config, fileConfig: file, interrompi: interrompi.signal });
  } catch (errore) {
    console.error(errore instanceof ErroreJarvis ? errore.message : errore);
  }
  // finita la sessione si spegne anche il pannello: un comando accende tutto, uno spegne tutto
  await spegni(codice);
}

if (eIlProgrammaLanciato(import.meta.url)) {
  principale().catch((errore) => {
    console.error(errore instanceof ErroreJarvis ? errore.message : errore);
    process.exit(errore instanceof ErroreJarvis ? errore.codice : 1);
  });
}
