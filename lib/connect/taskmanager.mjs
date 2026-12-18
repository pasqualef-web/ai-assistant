// Il task manager come fonte dell'assistente installato, attraverso il connettore MCP che la persona ha già registrato
// nel suo Claude Code (con il suo token). Quale task manager lo dice la configurazione, in «taskManager.connettore»: il
// nome del prodotto, il nome del connettore (il server MCP) e il suo indirizzo, da cui si prende l'host. Senza, il task
// manager resta «non collegato» e la sua scheda non c'è. Un assistente installato che l'aveva collegato con una versione
// di prima lo ritrova collegato da solo: all'accensione start.mjs scrive il blocco con i valori che usava già
// (`connettoreDiPrima`).
//
// Il token non lo chiediamo e non lo copiamo: resta nella configurazione di Claude Code. Qui si guarda solo SE il
// connettore c'è (il nome e il tipo, mai l'indirizzo completo né le intestazioni) e lo si prova con
// `claude mcp list`, che controlla i connettori senza usare il piano Claude. I task li legge il cervello (la sessione
// del Claude Code della persona) agli ordini «fonti», con i soli strumenti di lettura, e li passa con
// `assistant.mjs fonte task`: da lì finiscono nel riquadro dei task e nel riassunto del giorno.
//
// La scelta («collegato» o no) sta nella cartella dati (`task-manager.json`), non nella configurazione: un
// aggiornamento non la tocca, e chi la legge (pannello, cervello, gancio, comandi) la vede uguale con
// `applicaTaskManager`, chiamata da `caricaConfig`.
//
// Sola lettura garantita dal programma, in due punti:
// - gli strumenti che scrivono (`create_task`, `update_task`, `add_comment`, `delete_task`) del connettore configurato
//   vanno sempre in «fonti.strumentiNegati»: Claude Code li nega dai permessi della sessione, e il gancio li nega per
//   nome prima di tutto il resto (lib/brake.mjs, `giudicaConnettore`);
// - passano solo quelli di lettura del connettore scelto (`list_tasks`, `get_task`, `config`, `team_workload`,
//   `list_releases`).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { ErroreJarvis } from '../errors.mjs';
import { aggiornaJson, leggiJson } from '../file.mjs';

export const FILE_TASK_MANAGER = 'task-manager.json';

/**
 * Gli strumenti del connettore del task manager: quelli che leggono e quelli che scrivono (questi negati sempre, salvo
 * quelli di TASK_SCRIVIBILI con «Aggiornare i miei task» acceso).
 */
export const STRUMENTI_TASK = Object.freeze({
  lettura: Object.freeze(['list_tasks', 'get_task', 'config', 'team_workload', 'list_releases']),
  scrittura: Object.freeze(['create_task', 'update_task', 'add_comment', 'delete_task']),
});

/** Il nome di un connettore come lo usano gli strumenti (`mcp__<nome>__…`): lettere, numeri, trattini. */
const NOME_SERVER = /^[A-Za-z0-9_-]{1,60}$/;

/**
 * Il task manager come lo scrive la persona in «taskManager.connettore», controllato: `nome` (il prodotto), `server` (il
 * nome del connettore MCP) e `indirizzo` (l'indirizzo del server MCP, da cui si prende l'host). Lo usa lib/config.mjs.
 * @returns {{ prodotto: string, server: string, host: string, indirizzo: string } | null} null se non c'è
 * @throws {Error} con il messaggio per la persona, se c'è ma non va
 */
export function connettoreDaConfig(grezzo) {
  if (grezzo === undefined || grezzo === null) return null;
  const v = oggetto(grezzo);
  if (!v) throw new Error('«taskManager.connettore» deve essere un gruppo di valori: nome, server e indirizzo.');
  const prodotto = typeof v.nome === 'string' ? riga(v.nome, 61) : '';
  if (!prodotto || prodotto.length > 60) throw new Error('«taskManager.connettore.nome» è il nome del task manager: un testo di al massimo 60 caratteri.');
  if (typeof v.server !== 'string' || !NOME_SERVER.test(v.server)) {
    throw new Error('«taskManager.connettore.server» è il nome del connettore nel tuo Claude Code: lettere, numeri, trattini, senza spazi.');
  }
  let url = null;
  try {
    url = typeof v.indirizzo === 'string' && v.indirizzo.length <= 400 ? new URL(v.indirizzo) : null;
  } catch {
    url = null;
  }
  if (!url || !['https:', 'http:'].includes(url.protocol) || !url.host || url.username || url.password) {
    throw new Error('«taskManager.connettore.indirizzo» è l\'indirizzo del server MCP del task manager, come https://tasks.example.com/mcp (senza credenziali dentro).');
  }
  return Object.freeze({ prodotto, server: v.server, host: url.host.toLowerCase(), indirizzo: url.href });
}

/**
 * Il task manager della configurazione, pronto per il programma: nome, prodotto, server, host, indirizzo e gli
 * strumenti che leggono e che scrivono. `null` se la configurazione non lo dice: allora non si collega.
 * @returns {{ nome: string, prodotto: string, server: string, host: string, indirizzo: string, lettura: readonly string[], scrittura: readonly string[] } | null}
 */
export function taskManagerDi(config) {
  const c = config?.baseTask?.taskManager?.connettore ?? config?.taskManager?.connettore;
  if (!c || typeof c.server !== 'string' || !NOME_SERVER.test(c.server) || typeof c.host !== 'string' || !c.host) return null;
  const prodotto = typeof c.prodotto === 'string' && c.prodotto ? c.prodotto : c.server;
  return { nome: `Task manager (${prodotto})`, prodotto, server: c.server, host: c.host, indirizzo: typeof c.indirizzo === 'string' ? c.indirizzo : '', lettura: STRUMENTI_TASK.lettura, scrittura: STRUMENTI_TASK.scrittura };
}

/**
 * Gli strumenti che scrivono e che passano quando la persona accende «Aggiornare i miei task» (pagina «Cosa può fare»):
 * creare un task e aggiornare i suoi. `delete_task` (non si annulla) e `add_comment` (un commento a nome suo, che il
 * team legge) restano negati sempre.
 */
export const TASK_SCRIVIBILI = Object.freeze(['create_task', 'update_task']);

/**
 * Gli stati più comuni di un task manager tradotti in quelli del pannello. «Waiting» e gli stati «in uscita» (PR done, Stage, Prod)
 * sono fermi su qualcun altro: «in attesa». Valgono solo se la configurazione non ne dà una sua.
 */
export const STATI_TASK_MANAGER = Object.freeze({
  backlog: 'da fare',
  'to do': 'da fare',
  doing: 'in corso',
  waiting: 'in attesa',
  'pr done': 'in attesa',
  stage: 'in attesa',
  prod: 'in attesa',
  rilasciato: 'fatto',
  done: 'fatto',
});

/** Ogni quanto, al massimo, il cervello rilegge i task: cambiano lentamente, e ogni lettura usa il piano Claude. */
export const MINUTI_TASK = 30;

function oggetto(valore) {
  return valore && typeof valore === 'object' && !Array.isArray(valore) ? valore : null;
}

function riga(valore, massimo) {
  if (typeof valore !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const t = valore.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > massimo ? `${t.slice(0, massimo - 1)}…` : t;
}

const istante = (valore) => (typeof valore === 'string' && !Number.isNaN(Date.parse(valore)) ? new Date(valore).toISOString() : null);
const unici = (lista) => [...new Set(lista)];

// ----- la scelta della persona, nella cartella dati ------------------------------------------------------------

/**
 * La scelta come sta nel file, pulita.
 * @returns {{ acceso: boolean, server: string|null, dal: string|null, prova: { quando: string, esito: string, messaggio: string }|null }}
 */
export function leggiSceltaTask(cartellaDati) {
  return sceltaPulita(cartellaDati ? leggiJson(path.join(cartellaDati, FILE_TASK_MANAGER), null) : null);
}

function sceltaPulita(dato) {
  const v = oggetto(dato);
  const server = typeof v?.server === 'string' && NOME_SERVER.test(v.server) ? v.server : null;
  const p = oggetto(v?.prova);
  const prova = p && istante(p.quando) && ['ok', 'manca', 'auth', 'errore'].includes(p.esito)
    ? { quando: istante(p.quando), esito: p.esito, messaggio: riga(p.messaggio, 400) }
    : null;
  return { acceso: v?.acceso === true && Boolean(server), server, dal: istante(v?.dal), prova };
}

/** Cambia la scelta sotto blocco. `cambia` riceve la scelta pulita e la modifica; torna la scelta salvata. */
export function salvaSceltaTask(cartellaDati, cambia) {
  if (!cartellaDati) throw new ErroreJarvis('Manca la cartella dei dati.', { http: 500 });
  const salvata = aggiornaJson(path.join(cartellaDati, FILE_TASK_MANAGER), {}, (prima) => {
    const scelta = sceltaPulita(prima);
    cambia(scelta);
    return sceltaPulita(scelta);
  });
  return sceltaPulita(salvata);
}

/**
 * Mette la scelta nella configurazione già letta (la cambia sul posto, come lib/appearance.mjs fa con i nomi). Solo
 * nell'assistente installato: fuori, il task manager si sceglie nella configurazione. Si può chiamare di nuovo
 * dopo un cambio: riparte sempre dai valori della configurazione (`config.baseTask`).
 * - collegato: i task vengono dalle fonti (`taskManager.tipo` «fonti»), il connettore è fra quelli scelti, i suoi
 *   strumenti di lettura passano, gli stati si traducono (se la configurazione non dice niente), e il cervello rilegge
 *   al massimo ogni MINUTI_TASK minuti (`taskManager.minuti`; le letture del pannello restano a `fonti.minuti`);
 * - sempre: gli strumenti che scrivono del task manager della configurazione sono negati per nome.
 * Senza il task manager nella configurazione («taskManager.connettore») non si collega, anche se la scelta dice di sì.
 */
export function applicaTaskManager(config, scelta = leggiSceltaTask(config?.cartellaDati)) {
  if (!config?.installato || !config.fonti) return config;
  if (!config.baseTask) {
    config.baseTask = {
      taskManager: { ...config.taskManager },
      connettori: [...config.fonti.connettori],
      strumentiLettura: [...config.fonti.strumentiLettura],
      strumentiNegati: [...config.fonti.strumentiNegati],
      statiTask: { ...config.fonti.statiTask },
    };
  }
  const b = config.baseTask;
  const tm = taskManagerDi(config);
  const server = tm && scelta?.acceso === true && NOME_SERVER.test(String(scelta.server ?? '')) ? scelta.server : null;
  // con «Aggiornare i miei task» acceso (pagina «Cosa può fare», lib/permissions.mjs) creare e aggiornare passano dal
  // freno; cancellare e commentare restano negati per nome sempre
  const scritture = config.permessi?.task?.acceso === true ? STRUMENTI_TASK.scrittura.filter((t) => !TASK_SCRIVIBILI.includes(t)) : STRUMENTI_TASK.scrittura;
  const negati = tm ? unici([tm.server, ...(server ? [server] : [])]).flatMap((s) => scritture.map((t) => `mcp__${s}__${t}`)) : [];
  config.fonti.strumentiNegati = unici([...b.strumentiNegati, ...negati]);
  if (server) {
    // `minuti`: ogni quanto il giro chiede al cervello di rileggere i task (lib/cycle.mjs). È suo: `fonti.minuti`
    // resta com'è, perché regola anche le letture del pannello (Slack, posta, calendario, strumenti).
    // `server`: il connettore su cui «Aggiornare i miei task» lascia scrivere (lib/brake.mjs)
    config.taskManager = { tipo: 'fonti', file: null, minuti: MINUTI_TASK, server, connettore: b.taskManager.connettore ?? null };
    config.fonti.connettori = unici([...b.connettori, server]);
    config.fonti.strumentiLettura = unici([...b.strumentiLettura, ...STRUMENTI_TASK.lettura.map((t) => `mcp__${server}__${t}`)]);
    config.fonti.statiTask = Object.keys(b.statiTask).length ? { ...b.statiTask } : { ...STATI_TASK_MANAGER };
  } else {
    config.taskManager = { ...b.taskManager };
    config.fonti.connettori = [...b.connettori];
    config.fonti.strumentiLettura = [...b.strumentiLettura];
    config.fonti.statiTask = { ...b.statiTask };
  }
  return config;
}

// ----- il connettore nel Claude Code della persona ---------------------------------------------------------------

function hostDi(indirizzo) {
  try {
    return new URL(String(indirizzo)).host.toLowerCase();
  } catch {
    return '';
  }
}

/** Il file della configurazione di Claude Code: `~/.claude.json`, oppure dentro CLAUDE_CONFIG_DIR se c'è. */
export function fileClaudeJson({ ambiente = process.env, casa = os.homedir() } = {}) {
  return ambiente.CLAUDE_CONFIG_DIR ? path.join(ambiente.CLAUDE_CONFIG_DIR, '.claude.json') : path.join(casa, '.claude.json');
}

/**
 * I gruppi di connettori del Claude Code della persona: prima quelli dell'utente, poi quelli della cartella del cervello
 * (`cartella`, scritta come la scrive Windows o come la scrive il Mac; anche più d'una, come per chi aggiorna da una
 * versione in cui aveva un altro nome). Un file che non si legge non ha connettori.
 */
function connettoriDelClaude({ ambiente, casa, cartella }) {
  let dato = null;
  try {
    const file = fileClaudeJson({ ambiente, casa });
    // un file enorme non è una configurazione: non lo si legge
    if (fs.statSync(file).size <= 20 * 1024 * 1024) dato = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch {
    dato = null;
  }
  const progetti = oggetto(dato?.projects) ?? {};
  const cartelle = (Array.isArray(cartella) ? cartella : [cartella]).filter((c) => typeof c === 'string' && c);
  const chiavi = unici(cartelle.flatMap((c) => [c, c.replace(/\\/g, '/'), c.replace(/\//g, '\\')]));
  return [oggetto(dato?.mcpServers), ...chiavi.map((k) => oggetto(oggetto(progetti[k])?.mcpServers))].filter(Boolean);
}

/**
 * Il task manager di un assistente installato prima che si scegliesse dalla configurazione: fino alla 0.6 il programma
 * ne conosceva uno solo, fisso nel codice, e chi l'aveva collegato ha soltanto la scelta salvata (`task-manager.json`,
 * accesa, con il nome del connettore). Da lì e dal connettore con quel nome nel Claude Code della persona viene il
 * blocco «taskManager.connettore» da scrivere nella sua configurazione (start.mjs, `preparaInstallato`), con i valori che
 * usava già:
 * - `server`: il nome del connettore della scelta salvata;
 * - `indirizzo`: quello del connettore nel Claude Code, solo schema, host e percorso (niente credenziali né parametri,
 *   e le intestazioni, dove sta il token, non si guardano);
 * - `nome`: il prodotto come lo diceva l'ultima prova riuscita («<prodotto> risponde: il connettore «<server>» …»),
 *   altrimenti il nome del connettore.
 * @param {{ cartellaDati: string, ambiente?: object, casa?: string, cartella?: string|string[]|null }} cosa `ambiente` e `casa`:
 *   quelli del Claude Code del cervello; `cartella`: la cartella del cervello
 * @returns {{ nome: string, server: string, indirizzo: string } | null} null se non c'è niente da portare: scelta spenta,
 *   connettore che non c'è più o senza un indirizzo http(s)
 */
export function connettoreDiPrima({ cartellaDati, ambiente = process.env, casa = os.homedir(), cartella = null }) {
  const scelta = leggiSceltaTask(cartellaDati);
  if (!scelta.acceso || !scelta.server) return null;
  const server = scelta.server;
  let indirizzo = null;
  for (const gruppo of connettoriDelClaude({ ambiente, casa, cartella })) {
    const d = oggetto(gruppo[server]);
    if (!d || typeof d.url !== 'string' || d.url.length > 400) continue;
    try {
      const url = new URL(d.url);
      if (['https:', 'http:'].includes(url.protocol) && url.host) indirizzo = `${url.protocol}//${url.host}${url.pathname}`;
    } catch {
      indirizzo = null;
    }
    if (indirizzo) break;
  }
  if (!indirizzo) return null;
  // la frase della prova riuscita comincia con il prodotto: «<prodotto> risponde: il connettore «<server>» …»
  const frase = scelta.prova?.esito === 'ok' ? scelta.prova.messaggio : '';
  const segno = ` risponde: il connettore «${server}»`;
  const detto = frase.includes(segno) ? frase.slice(0, frase.indexOf(segno)).trim() : '';
  const blocco = { nome: detto && detto.length <= 60 ? detto : server, server, indirizzo };
  try {
    connettoreDaConfig(blocco);
  } catch {
    return null;
  }
  return blocco;
}

/**
 * C'è il connettore del task manager (`taskManager`, da `taskManagerDi`) nel Claude Code della persona? Lo riconosce dal
 * nome o dall'host. Guarda i connettori dell'utente e quelli della cartella del cervello. Restituisce solo il nome e il
 * tipo: l'indirizzo e le intestazioni (dove sta il token) non escono da qui. Senza task manager nella configurazione,
 * non trovato.
 * @param {{ ambiente?: object, casa?: string, cartella?: string, taskManager?: object|null }} [cosa] `cartella`: la cartella del cervello
 * @returns {{ trovato: boolean, server: string|null, tipo: string|null, nomeStrano?: string }}
 */
export function connettoreTask({ ambiente = process.env, casa = os.homedir(), cartella = null, taskManager = null } = {}) {
  if (!taskManager?.server || !taskManager.host) return { trovato: false, server: null, tipo: null };
  const gruppi = connettoriDelClaude({ ambiente, casa, cartella });
  let strano = null;
  for (const gruppo of gruppi) {
    for (const [nome, def] of Object.entries(gruppo)) {
      const d = oggetto(def);
      if (!d) continue;
      if (nome !== taskManager.server && hostDi(d.url) !== taskManager.host) continue;
      const tipo = typeof d.type === 'string' ? riga(d.type, 20).toLowerCase() : d.command ? 'stdio' : 'http';
      if (NOME_SERVER.test(nome)) return { trovato: true, server: nome, tipo };
      strano = riga(nome, 60);
    }
  }
  return strano ? { trovato: false, server: null, tipo: null, nomeStrano: strano } : { trovato: false, server: null, tipo: null };
}

/**
 * Il comando che aggiunge il connettore del task manager a Claude Code: il token lo mette la persona al posto di
 * <IL-TUO-TOKEN>. `null` senza task manager nella configurazione.
 */
export function comandoAggiungi(taskManager) {
  if (!taskManager?.server || !taskManager.indirizzo) return null;
  return `claude mcp add --scope user --transport http ${taskManager.server} ${taskManager.indirizzo} --header "Authorization: Bearer <IL-TUO-TOKEN>"`;
}

// sul Mac il comando si incolla nel Terminale
const SU_MAC = process.platform === 'darwin';

/** Il nome del prodotto nelle frasi: quello della configurazione, oppure «il task manager». */
const prodottoDi = (prodotto) => riga(prodotto, 60) || 'il task manager';
const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const FRASI = {
  ok: (s, p) => `${maiuscola(prodottoDi(p))} risponde: il connettore «${s}» del tuo Claude Code è collegato.`,
  manca: (p) => `Nel tuo Claude Code non c'è il connettore di ${prodottoDi(p)}. Aggiungilo con il comando che trovi qui sotto (${SU_MAC ? 'nel Terminale' : 'in PowerShell'}, con il tuo token di ${prodottoDi(p)} al posto di <IL-TUO-TOKEN>), poi premi di nuovo «Prova il collegamento».`,
  auth: (s, p) => `Il connettore «${s}» c'è, ma ${prodottoDi(p)} non accetta il suo token (forse è scaduto o è stato tolto). Toglilo con «claude mcp remove ${s} --scope user», aggiungilo di nuovo con un token valido e riprova.`,
  errore: (s, p) => `Il connettore «${s}» c'è, ma adesso ${prodottoDi(p)} non risponde (forse manca la rete). Riprova fra qualche minuto.`,
  tempo: (s) => `Il controllo del connettore «${s}» non ha risposto entro un minuto: riprova fra poco.`,
  claude: () => 'Non riesco a far partire Claude Code su questo computer per controllare il connettore.',
  fallito: () => `Claude Code si è fermato con un errore mentre controllava i connettori. Apri ${SU_MAC ? 'il Terminale' : 'PowerShell'}, scrivi «claude mcp list» e guarda cosa dice, poi riprova.`,
};

/** Chiude un processo e quelli che ha fatto partire (su Windows chiudere solo il primo lascia vivi i connettori). */
function chiudiAlbero(figlio) {
  if (!figlio?.pid) return;
  try {
    if (process.platform === 'win32') execFile('taskkill', ['/PID', String(figlio.pid), '/T', '/F'], { windowsHide: true }, () => {});
    else figlio.kill('SIGKILL');
  } catch {
    // già chiuso
  }
}

/**
 * Il connettore non c'è (o ha un nome che negli strumenti non si può usare): cosa fare, in parole semplici.
 * `taskManager`: quello della configurazione (`taskManagerDi`).
 */
export function fraseConnettoreMancante(connettore = {}, taskManager = null) {
  const p = taskManager?.prodotto;
  return connettore.nomeStrano
    ? `Nel tuo Claude Code il connettore di ${prodottoDi(p)} si chiama «${riga(connettore.nomeStrano, 60)}»: con spazi o simboli nel nome non lo posso usare. Toglilo con «claude mcp remove» e aggiungilo di nuovo con il nome ${taskManager?.server ?? 'scritto nella configurazione'} (il comando è qui sotto).`
    : FRASI.manca(p);
}

/**
 * Prova il connettore con `claude mcp list` (controlla tutti i connettori registrati, senza chiamare il modello: non
 * usa il piano). Dell'uscita si guarda solo la riga del connettore, e di quella solo lo stato: niente di quello che
 * Claude Code stampa finisce in un messaggio.
 * @param {object} cosa
 * @param {string} cosa.programma l'eseguibile di Claude Code: lo stesso del cervello («cervello.comando»)
 * @param {string[]} [cosa.primi] gli argomenti che vengono prima, sempre da «cervello.comando»
 * @param {string} cosa.server il nome del connettore
 * @param {string} [cosa.prodotto] il nome del task manager, per le frasi (`taskManagerDi(config).prodotto`)
 * @param {string} [cosa.cartella] dove lanciarlo (la cartella del cervello)
 * @param {object} [cosa.ambiente]
 * @param {Function} [cosa.esegui] come `execFile` (nelle prove, uno finto)
 * @param {number} [cosa.tempoMs] allo scadere chiude Claude Code e quello che ha fatto partire
 * @param {number} [cosa.margineMs] se la risposta non arriva lo stesso (un connettore rimasto vivo che tiene aperta
 *   l'uscita), dopo questo margine risponde comunque: la prova non resta mai appesa
 * @returns {Promise<{ esito: 'ok'|'manca'|'auth'|'errore', messaggio: string }>}
 */
export function provaConnettoreTask({ programma, primi = [], server, prodotto = null, cartella, ambiente = process.env, esegui = execFile, tempoMs = 60000, margineMs = 5000 }) {
  return new Promise((risolvi) => {
    if (!programma) {
      risolvi({ esito: 'errore', messaggio: FRASI.claude() });
      return;
    }
    let finito = false;
    let scaduto = false;
    let figlio = null;
    let scadenza = null;
    let ultima = null;
    const resolve = (esito) => {
      if (finito) return;
      finito = true;
      clearTimeout(scadenza);
      clearTimeout(ultima);
      risolvi(esito);
    };
    scadenza = setTimeout(() => {
      scaduto = true;
      chiudiAlbero(figlio);
      ultima = setTimeout(() => resolve({ esito: 'errore', messaggio: FRASI.tempo(server) }), margineMs);
      ultima.unref?.();
    }, tempoMs);
    scadenza.unref?.();
    const quandoRisponde = (errore, uscita) => {
      const righe = String(uscita ?? '').split(/\r?\n/);
      const prefisso = `${server}:`;
      const sua = righe.find((r) => r.trim().startsWith(prefisso));
      if (!sua) {
        if (scaduto || errore?.killed || errore?.signal) resolve({ esito: 'errore', messaggio: FRASI.tempo(server) });
        else if (errore && errore.code === 'ENOENT') resolve({ esito: 'errore', messaggio: FRASI.claude() });
        // uscito con un errore senza dire niente del connettore: non vuol dire che manca (il file l'ha appena trovato)
        else if (errore) resolve({ esito: 'errore', messaggio: FRASI.fallito() });
        else resolve({ esito: 'manca', messaggio: FRASI.manca(prodotto) });
        return;
      }
      // lo stato sta dopo l'ultimo « - »: «✓ Connected», «✗ Failed to connect», «⚠ Needs authentication»
      const stato = sua.slice(sua.lastIndexOf(' - ') + 3).toLowerCase();
      if (/\bconnected\b/.test(stato) && !/fail|not connected/.test(stato)) resolve({ esito: 'ok', messaggio: FRASI.ok(server, prodotto) });
      else if (/auth|unauthori[sz]ed|401|403/.test(stato)) resolve({ esito: 'auth', messaggio: FRASI.auth(server, prodotto) });
      else resolve({ esito: 'errore', messaggio: FRASI.errore(server, prodotto) });
    };
    try {
      figlio = esegui(programma, [...primi, 'mcp', 'list'], { cwd: cartella ?? undefined, env: ambiente, windowsHide: true, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' }, quandoRisponde);
    } catch {
      resolve({ esito: 'errore', messaggio: FRASI.claude() });
    }
  });
}
