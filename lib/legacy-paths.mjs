// I nomi dei file e delle cartelle del progetto nelle versioni di prima, quando erano in italiano: servono solo a chi
// aggiorna, e stanno tutti qui.
//
// - Una copia presa con git (un clone) e aggiornata con `git pull`: git toglie i suoi file, ma quello che non versiona
//   resta nella cartella di prima del cervello: i suoi appunti e i permessi che la persona gli ha dato in Claude Code.
//   Alla prima accensione passano nella cartella nuova (`spostaDalCloneDiPrima`). Solo in un clone: l'assistente
//   installato (`installato: true` nella configurazione, che scrive solo `start.mjs --installato`) qui non si tocca, la
//   sua copia del programma la cambia per intero l'installabile, e i dati stanno fuori da lì.
// - Il Claude Code della persona può avere ancora la porta MCP con il percorso del file di prima, che non c'è più,
//   aver detto di fidarsi della cartella del cervello con il nome di prima, e avere connettori aggiunti a mano da quella
//   cartella (ambito «local»), che dalla cartella nuova non si vedono. Qui lo si guarda soltanto: `~/.claude.json`
//   non si scrive mai. La pagina lo dice, con il comando nuovo da ricopiare, finché serve (`cambioDiNomePerLaPagina`).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileClaudeJson } from './connect/taskmanager.mjs';

/** La cartella del cervello nelle versioni di prima. */
export const CERVELLO_DI_PRIMA = 'cervello';
/** Il file della porta MCP nelle versioni di prima, dalla radice del programma. */
export const PORTA_DI_PRIMA = ['mcp', 'porta.mjs'];
/** Quello che dalla cartella del cervello di prima si porta nella nuova: non è versionato, git lo lascia lì. */
const DA_PORTARE = [['lavori'], ['.claude', 'settings.local.json']];

function vuota(cartella) {
  try {
    return fs.readdirSync(cartella).length === 0;
  } catch {
    return false;
  }
}

/** Toglie una cartella e le sue sottocartelle solo se dentro non c'è nessun file. */
function togliSeVuota(cartella) {
  let voci;
  try {
    voci = fs.readdirSync(cartella, { withFileTypes: true });
  } catch {
    return;
  }
  for (const v of voci) if (v.isDirectory()) togliSeVuota(path.join(cartella, v.name));
  try {
    fs.rmdirSync(cartella);
  } catch {
    // dentro c'è ancora qualcosa: resta
  }
}

/**
 * In un clone aggiornato: gli appunti del cervello e i suoi permessi locali dalla cartella di prima alla nuova, e la
 * cartella di prima si toglie se resta vuota. Quello che nella cartella nuova c'è già non si sovrascrive (allora quello di
 * prima resta dov'era). Mai nell'assistente installato.
 * @param {{ radice: string, installato: boolean }} cosa
 * @returns {string[]} quello che è passato, relativo alla radice
 */
export function spostaDalCloneDiPrima({ radice, installato }) {
  if (installato !== false || !radice) return [];
  const prima = path.join(radice, CERVELLO_DI_PRIMA);
  const adesso = path.join(radice, 'brain');
  if (!fs.existsSync(prima) || !fs.existsSync(adesso)) return [];
  const spostati = [];
  for (const pezzi of DA_PORTARE) {
    const da = path.join(prima, ...pezzi);
    const a = path.join(adesso, ...pezzi);
    if (!fs.existsSync(da)) continue;
    if (fs.existsSync(a) && !vuota(a)) continue;
    try {
      if (fs.existsSync(a)) fs.rmdirSync(a);
      fs.mkdirSync(path.dirname(a), { recursive: true });
      fs.renameSync(da, a);
      spostati.push(path.relative(radice, a));
    } catch {
      // un file aperto da un altro programma: si riprova alla prossima accensione
    }
  }
  togliSeVuota(prima);
  return spostati;
}

// ───────────────────────────── nel Claude Code della persona, in sola lettura ─────────────────────────────

/** Un percorso per il confronto: barre dritte, e su Windows senza maiuscole. */
function forma(p, piattaforma) {
  const dritto = String(p).replace(/\\/g, '/').replace(/\/+$/, '');
  return piattaforma === 'win32' ? dritto.toLowerCase() : dritto;
}

const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/**
 * Quello che si è già letto e ricavato da un file, finché il file non cambia: la pagina chiede lo stato ogni pochi
 * secondi, e Claude Code riscrive spesso `~/.claude.json`. Il file si legge una volta per ogni sua versione, e da lì si
 * ricavano tutte le risposte.
 */
const giaLetti = new Map();

function ricava(file, chiave, calcola) {
  let st;
  try {
    st = fs.statSync(file);
  } catch {
    return null;
  }
  // un file enorme non è una configurazione: non lo si legge
  if (!st.isFile() || st.size > 20 * 1024 * 1024) return null;
  const segno = `${st.mtimeMs}:${st.size}`;
  let letto = giaLetti.get(file);
  if (letto?.segno !== segno) {
    let dato = null;
    try {
      dato = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      dato = null;
    }
    if (giaLetti.size > 10) giaLetti.clear();
    letto = { segno, dato: oggetto(dato), esiti: new Map() };
    giaLetti.set(file, letto);
  }
  if (!letto.esiti.has(chiave)) letto.esiti.set(chiave, letto.dato ? calcola(letto.dato) : null);
  return letto.esiti.get(chiave);
}

/**
 * La porta MCP registrata con il percorso del file di prima, se c'è: il suo nome e dove è registrata (`user`, oppure
 * `local` per una cartella). Si guardano i Claude Code della persona: quello di base (`~/.claude.json`) e quelli delle
 * cartelle date (`CLAUDE_CONFIG_DIR`).
 * @param {{ radice: string, casa?: string, cartelleConfig?: (string|null|undefined)[], piattaforma?: string }} cosa
 * @returns {{ nome: string, ambito: 'user'|'local' } | null}
 */
export function portaDiPrimaNelClaude({ radice, casa = os.homedir(), cartelleConfig = [], piattaforma = process.platform }) {
  if (!radice) return null;
  const vecchio = forma(path.join(radice, ...PORTA_DI_PRIMA), piattaforma);
  const file = [...new Set([fileClaudeJson({ ambiente: {}, casa }),
    ...cartelleConfig.filter((c) => typeof c === 'string' && c).map((c) => fileClaudeJson({ ambiente: { CLAUDE_CONFIG_DIR: c }, casa }))])];
  const trova = (gruppo) => {
    for (const [nome, def] of Object.entries(oggetto(gruppo) ?? {})) {
      const d = oggetto(def);
      if (d && Array.isArray(d.args) && d.args.some((a) => typeof a === 'string' && forma(a, piattaforma) === vecchio)) return nome;
    }
    return null;
  };
  for (const f of file) {
    const esito = ricava(f, `porta\n${vecchio}`, (dato) => {
      const diTutti = trova(dato.mcpServers);
      if (diTutti) return { nome: diTutti, ambito: 'user' };
      for (const progetto of Object.values(oggetto(dato.projects) ?? {})) {
        const locale = trova(oggetto(progetto)?.mcpServers);
        if (locale) return { nome: locale, ambito: 'local' };
      }
      return null;
    });
    if (esito) return esito;
  }
  return null;
}

/**
 * Vero se il Claude Code del cervello si fidava della cartella del cervello con il nome di prima e della nuova non
 * ancora: alla prossima accensione lo chiede di nuovo.
 * @param {{ radice: string, casa?: string, cartellaConfig?: string|null, piattaforma?: string }} cosa
 */
export function fiduciaDaRidare({ radice, casa = os.homedir(), cartellaConfig = null, piattaforma = process.platform }) {
  if (!radice) return false;
  const file = fileClaudeJson({ ambiente: cartellaConfig ? { CLAUDE_CONFIG_DIR: cartellaConfig } : {}, casa });
  const prima = forma(path.join(radice, CERVELLO_DI_PRIMA), piattaforma);
  const adesso = forma(path.join(radice, 'brain'), piattaforma);
  return ricava(file, `fiducia\n${prima}`, (dato) => {
    let fidavaPrima = false;
    let fidaAdesso = false;
    for (const [chiave, progetto] of Object.entries(oggetto(dato.projects) ?? {})) {
      if (oggetto(progetto)?.hasTrustDialogAccepted !== true) continue;
      const k = forma(chiave, piattaforma);
      if (k === prima) fidavaPrima = true;
      if (k === adesso) fidaAdesso = true;
    }
    return fidavaPrima && !fidaAdesso;
  }) === true;
}

/**
 * I connettori che la persona aveva aggiunto dalla cartella del cervello con il nome di prima (ambito «local» di Claude
 * Code: valgono solo per quella cartella), e che nella cartella nuova non ci sono ancora. Si guarda il Claude Code che usa
 * il cervello (`CLAUDE_CONFIG_DIR`, se c'è, se no quello di base), come per la fiducia. Si dicono una volta dopo
 * l'aggiornamento: finché il cervello non ha accettato la cartella nuova; poi la persona li ha visti, e chi non li vuole
 * più non se li ritrova davanti per sempre. La porta MCP di prima no: per quella c'è il suo comando. Solo i nomi, mai il
 * resto (lì possono esserci chiavi).
 * @param {{ radice: string, casa?: string, cartellaConfig?: string|null, piattaforma?: string }} cosa
 * @returns {string[]}
 */
export function connettoriLocaliDiPrima({ radice, casa = os.homedir(), cartellaConfig = null, piattaforma = process.platform }) {
  if (!radice) return [];
  const file = fileClaudeJson({ ambiente: cartellaConfig ? { CLAUDE_CONFIG_DIR: cartellaConfig } : {}, casa });
  const prima = forma(path.join(radice, CERVELLO_DI_PRIMA), piattaforma);
  const adesso = forma(path.join(radice, 'brain'), piattaforma);
  const vecchia = forma(path.join(radice, ...PORTA_DI_PRIMA), piattaforma);
  const trovati = ricava(file, `connettori\n${prima}`, (dato) => {
    const diPrima = [];
    const giaNuovi = new Set();
    let fidaAdesso = false;
    for (const [chiave, progetto] of Object.entries(oggetto(dato.projects) ?? {})) {
      const k = forma(chiave, piattaforma);
      const server = oggetto(oggetto(progetto)?.mcpServers) ?? {};
      if (k === adesso) {
        for (const nome of Object.keys(server)) giaNuovi.add(nome);
        if (oggetto(progetto)?.hasTrustDialogAccepted === true) fidaAdesso = true;
      }
      if (k !== prima) continue;
      for (const [nome, def] of Object.entries(server)) {
        const d = oggetto(def);
        const eLaPorta = d && Array.isArray(d.args) && d.args.some((a) => typeof a === 'string' && forma(a, piattaforma) === vecchia);
        if (!eLaPorta) diPrima.push(nome);
      }
    }
    return fidaAdesso ? [] : diPrima.filter((n) => !giaNuovi.has(n)).sort();
  });
  return trovati ?? [];
}

/**
 * Per la pagina: cosa la persona deve rifare dopo il cambio di nome dei file, solo se le serve. `porta`: il nome e
 * l'ambito della porta registrata con il percorso di prima (la pagina mostra il comando per toglierla e quello nuovo);
 * `fiducia`: Claude Code le chiederà di nuovo se si fida della cartella del cervello; `connettori`: i nomi di quelli che
 * aveva aggiunto dalla cartella di prima, da riaggiungere. Null se non serve niente.
 * @param {{ radice: string, casa?: string, cartellaConfigCervello?: string|null, piattaforma?: string }} cosa
 */
export function cambioDiNomePerLaPagina({ radice, casa = os.homedir(), cartellaConfigCervello = null, piattaforma = process.platform }) {
  try {
    const porta = portaDiPrimaNelClaude({ radice, casa, cartelleConfig: [cartellaConfigCervello], piattaforma });
    const fiducia = fiduciaDaRidare({ radice, casa, cartellaConfig: cartellaConfigCervello, piattaforma });
    const connettori = connettoriLocaliDiPrima({ radice, casa, cartellaConfig: cartellaConfigCervello, piattaforma });
    if (!porta && !fiducia && !connettori.length) return null;
    return {
      // il nome va in un comando da incollare: solo se è un nome semplice
      porta: porta ? { nome: porta.nome, ambito: porta.ambito, togli: /^[\w.-]{1,64}$/.test(porta.nome) ? `claude mcp remove --scope ${porta.ambito} ${porta.nome}` : null } : null,
      fiducia,
      connettori,
    };
  } catch {
    return null;
  }
}
