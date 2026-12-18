// Il task manager di un assistente installato con una versione di prima (fino alla 0.6 il programma ne conosceva uno
// solo, fisso nel codice): dopo l'aggiornamento resta collegato da solo. Al primo avvio start.mjs scrive nella sua
// configurazione il blocco «taskManager.connettore» con i valori che usava già: il connettore della scelta salvata e il
// suo indirizzo nel Claude Code del cervello. Tutto in cartelle temporanee: una configurazione come quella che lascia la
// 0.6, un Claude Code finto (la sua casa finta) e un task manager INVENTATO (Acme Tasks, dominio .example). La
// configurazione vera dell'assistente e il Claude Code di questo computer non si guardano.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { preparaInstallato } from '../start.mjs';
import { connettoreDiPrima, taskManagerDi } from '../lib/connect/taskmanager.mjs';
import { RADICE, caricaConfig } from '../lib/config.mjs';
import { CERVELLO_DI_PRIMA } from '../lib/legacy-paths.mjs';
import { cartellaTemporanea } from './helpers.mjs';
import { CONNETTORE_TASK, CONNETTORE_TASK_LETTO } from './fakes/task-manager.mjs';

const PROVA_RIUSCITA = 'Acme Tasks risponde: il connettore «acme-tasks» del tuo Claude Code è collegato.';
const SEGRETI = ['segreto-nel-token-123', 'chiave-nell-indirizzo-456', 'parola-nell-indirizzo-789'];

/**
 * Un assistente installato come lo lascia la 0.6: la configurazione scritta al primo avvio (senza blocco del task
 * manager), la scelta «collegato» salvata dalla pagina «Collega», e il Claude Code della persona con il connettore.
 */
function installatoDiPrima(t, { scelta = { acceso: true, server: 'acme-tasks', esito: 'ok', messaggio: PROVA_RIUSCITA }, connettori, config = {}, progetto = null, cartellaProgetto = CERVELLO_DI_PRIMA } = {}) {
  const cartella = cartellaTemporanea(t, 'assistente-task-di-prima-');
  const casa = path.join(cartella, 'Assistente AI');
  const home = path.join(cartella, 'casa');
  fs.mkdirSync(path.join(casa, 'dati'), { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  const grezzo = {
    modo: 'vero',
    installato: true,
    pannello: { porta: 4985 },
    cartellaDati: path.join(casa, 'dati'),
    icona: path.join(casa, 'assistente.ico'),
    sbk: { tipo: 'nessuno' }, // la 0.6 scriveva anche questo blocco: oggi si ignora, e resta com'è
    taskManager: { tipo: 'nessuno' },
    cervello: { ambiente: {} },
    ...config,
  };
  const file = path.join(casa, 'config.json');
  fs.writeFileSync(file, `${JSON.stringify(grezzo, null, 2)}\n`, 'utf8');
  if (scelta) {
    const quando = '2026-12-04T07:53:44.256Z';
    fs.writeFileSync(path.join(casa, 'dati', 'task-manager.json'), JSON.stringify({
      acceso: scelta.acceso, server: scelta.server, dal: quando, prova: { quando, esito: scelta.esito, messaggio: scelta.messaggio },
    }, null, 2));
  }
  const claude = {
    mcpServers: connettori ?? {
      'acme-tasks': { type: 'http', url: `https://tasks.acme.example/api/mcp?chiave=${SEGRETI[1]}`, headers: { Authorization: `Bearer ${SEGRETI[0]}` } },
      posta: { type: 'stdio', command: 'node', args: ['mail.mjs'] },
    },
    // chi aggiorna da una versione vecchia lo ha registrato per la cartella del cervello di allora
    ...(progetto ? { projects: { [path.join(RADICE, cartellaProgetto)]: { mcpServers: progetto } } } : {}),
  };
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify(claude, null, 2));
  // l'ambiente del pannello: la casa finta, e un CLAUDE_CONFIG_DIR del pannello che il cervello non usa
  const ambiente = { HOME: home, USERPROFILE: home, PATH: process.env.PATH ?? '', CLAUDE_CONFIG_DIR: path.join(cartella, 'non-questo') };
  return { cartella, casa, home, file, ambiente, prima: fs.readFileSync(file) };
}

const prepara = (p) => preparaInstallato(p.casa, { piattaforma: 'linux', ambiente: p.ambiente });
const grezzoDi = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const copiaDi = (file) => `${file}.prima-del-task-manager`;

test('il blocco si scrive con i valori che l\'assistente usava già; la configurazione di prima resta accanto; la seconda volta niente', (t) => {
  const p = installatoDiPrima(t);
  assert.equal(prepara(p), p.file);
  // cambia solo la voce del task manager, con il blocco come lo scriverebbe la persona
  assert.deepEqual(grezzoDi(p.file), { ...JSON.parse(p.prima.toString('utf8')), taskManager: { tipo: 'nessuno', connettore: CONNETTORE_TASK } });
  assert.ok(fs.readFileSync(copiaDi(p.file)).equals(p.prima), 'la configurazione di prima resta accanto, con gli stessi byte');
  // dell'indirizzo restano schema, host e percorso: il token e i parametri restano nel Claude Code
  const testo = fs.readFileSync(p.file, 'utf8');
  for (const s of SEGRETI) assert.equal(testo.includes(s), false, s);

  // e il task manager risulta collegato, come prima dell'aggiornamento: i task vengono dal cervello, con i soli
  // strumenti di lettura, e quelli che scrivono restano negati
  const { config } = caricaConfig({ file: p.file });
  assert.deepEqual(config.taskManager.connettore, CONNETTORE_TASK_LETTO);
  assert.equal(config.taskManager.tipo, 'fonti');
  assert.equal(config.taskManager.server, 'acme-tasks');
  assert.equal(taskManagerDi(config).nome, 'Task manager (Acme Tasks)');
  assert.ok(config.fonti.connettori.includes('acme-tasks'));
  assert.ok(config.fonti.strumentiLettura.includes('mcp__acme-tasks__list_tasks'));
  assert.ok(config.fonti.strumentiNegati.includes('mcp__acme-tasks__delete_task'));

  // la seconda accensione non riscrive niente
  const dopo = fs.readFileSync(p.file);
  const copia = fs.readFileSync(copiaDi(p.file));
  assert.equal(prepara(p), p.file);
  assert.ok(fs.readFileSync(p.file).equals(dopo), 'la seconda volta non riscrive');
  assert.ok(fs.readFileSync(copiaDi(p.file)).equals(copia), 'e la copia di prima resta quella');
});

test('il nome del task manager: quello detto dall\'ultima prova riuscita, altrimenti il nome del connettore', (t) => {
  for (const [scelta, nome] of [
    [{ esito: 'ok', messaggio: PROVA_RIUSCITA }, 'Acme Tasks'],
    [{ esito: 'auth', messaggio: 'Il connettore «acme-tasks» c\'è, ma Acme Tasks non accetta il suo token.' }, 'acme-tasks'],
    [{ esito: 'ok', messaggio: 'Una frase di un\'altra versione.' }, 'acme-tasks'],
    [{ esito: 'ok', messaggio: `${'x'.repeat(61)} risponde: il connettore «acme-tasks» del tuo Claude Code è collegato.` }, 'acme-tasks'],
  ]) {
    const p = installatoDiPrima(t, { scelta: { acceso: true, server: 'acme-tasks', ...scelta } });
    prepara(p);
    assert.deepEqual(grezzoDi(p.file).taskManager.connettore, { ...CONNETTORE_TASK, nome }, scelta.messaggio);
  }
});

test('il Claude Code giusto è quello del cervello: la sua cartella se la configurazione ne dà una, i connettori della cartella del cervello', (t) => {
  // il CLAUDE_CONFIG_DIR del pannello non vale (il cervello parte senza): il connettore che sta solo lì non si trova
  const soloNelPannello = installatoDiPrima(t, { connettori: {} });
  fs.mkdirSync(soloNelPannello.ambiente.CLAUDE_CONFIG_DIR, { recursive: true });
  fs.writeFileSync(path.join(soloNelPannello.ambiente.CLAUDE_CONFIG_DIR, '.claude.json'), JSON.stringify({ mcpServers: { 'acme-tasks': { type: 'http', url: 'https://tasks.acme.example/api/mcp' } } }));
  prepara(soloNelPannello);
  assert.ok(fs.readFileSync(soloNelPannello.file).equals(soloNelPannello.prima));

  // quello scritto in «cervello.ambiente» sì
  const delCervello = installatoDiPrima(t, { connettori: {} });
  const sua = path.join(delCervello.cartella, 'claude-del-cervello');
  fs.mkdirSync(sua);
  fs.writeFileSync(path.join(sua, '.claude.json'), JSON.stringify({ mcpServers: { 'acme-tasks': { type: 'http', url: 'https://tasks.acme.example/api/mcp' } } }));
  const conSua = { ...grezzoDi(delCervello.file), cervello: { ambiente: { CLAUDE_CONFIG_DIR: sua } } };
  fs.writeFileSync(delCervello.file, JSON.stringify(conSua, null, 2));
  prepara(delCervello);
  assert.deepEqual(grezzoDi(delCervello.file).taskManager.connettore, CONNETTORE_TASK);
  assert.deepEqual(grezzoDi(delCervello.file).cervello, { ambiente: { CLAUDE_CONFIG_DIR: sua } }, 'il resto non cambia');

  // il connettore registrato solo per la cartella del cervello: con il nome di prima e con quello di adesso
  for (const cartellaProgetto of [CERVELLO_DI_PRIMA, 'brain']) {
    const nelProgetto = installatoDiPrima(t, { connettori: {}, progetto: { 'acme-tasks': { type: 'http', url: 'https://tasks.acme.example/api/mcp' } }, cartellaProgetto });
    prepara(nelProgetto);
    assert.deepEqual(grezzoDi(nelProgetto.file).taskManager.connettore, CONNETTORE_TASK, cartellaProgetto);
  }

  // credenziali nell'indirizzo: non si portano
  const conCredenziali = installatoDiPrima(t, { connettori: { 'acme-tasks': { type: 'http', url: `https://mario:${SEGRETI[2]}@tasks.acme.example/api/mcp#x` } } });
  prepara(conCredenziali);
  assert.deepEqual(grezzoDi(conCredenziali.file).taskManager.connettore, CONNETTORE_TASK);
  assert.equal(fs.readFileSync(conCredenziali.file, 'utf8').includes(SEGRETI[2]), false);
});

test('non si tocca niente quando non c\'è niente da portare, o la configurazione non è quella di prima', (t) => {
  const casi = [
    ['la scelta è spenta', { scelta: { acceso: false, server: 'acme-tasks', esito: 'ok', messaggio: PROVA_RIUSCITA } }],
    ['nessuna scelta salvata', { scelta: null }],
    ['il connettore non c\'è più nel Claude Code', { connettori: { posta: { type: 'stdio', command: 'node' } } }],
    ['il connettore gira sul computer, senza indirizzo', { connettori: { 'acme-tasks': { type: 'stdio', command: 'node', args: ['acme.mjs'] } } }],
    ['un indirizzo che non è http o https', { connettori: { 'acme-tasks': { type: 'http', url: 'ftp://tasks.acme.example/mcp' } } }],
    ['un indirizzo che non si legge', { connettori: { 'acme-tasks': { type: 'http', url: 'non è un indirizzo' } } }],
    ['il blocco c\'è già', { config: { taskManager: { tipo: 'nessuno', connettore: { nome: 'Il mio', server: 'mio', indirizzo: 'https://mio.example/mcp' } } } }],
    ['non è un assistente installato', { config: { installato: false } }],
    ['il task manager scritto in un modo strano', { config: { taskManager: ['nessuno'] } }],
  ];
  for (const [perche, come] of casi) {
    const p = installatoDiPrima(t, come);
    assert.equal(prepara(p), p.file, perche);
    assert.ok(fs.readFileSync(p.file).equals(p.prima), `${perche}: config.json resta com'è`);
    assert.equal(fs.existsSync(copiaDi(p.file)), false, `${perche}: nessuna copia`);
  }
  // una configurazione che non si legge: resta com'è e l'accensione va avanti (a dirlo è poi caricaConfig)
  const rotta = installatoDiPrima(t);
  fs.writeFileSync(rotta.file, '{ non è json');
  assert.equal(prepara(rotta), rotta.file);
  assert.equal(fs.readFileSync(rotta.file, 'utf8'), '{ non è json');
});

test('connettoreDiPrima da sola: niente senza la scelta accesa, e il Claude Code non si legge nemmeno', (t) => {
  const cartella = cartellaTemporanea(t, 'assistente-task-di-prima-');
  // nessun file di Claude Code: se lo leggesse, non cambierebbe niente; ma senza scelta non ci arriva
  assert.equal(connettoreDiPrima({ cartellaDati: cartella, ambiente: { HOME: cartella }, casa: cartella }), null);
  assert.equal(connettoreDiPrima({ cartellaDati: null, ambiente: { HOME: cartella }, casa: cartella }), null);
});
