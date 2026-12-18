// Chi aggiorna dalle versioni con i nomi dei file in italiano (lib/legacy-paths.mjs):
// - un clone aggiornato con `git pull`: gli appunti e i permessi del cervello passano nella cartella nuova, quello che
//   c'è già non si sovrascrive, e l'assistente installato non si tocca mai;
// - il Claude Code della persona, letto e mai scritto: la porta MCP con il percorso di prima e la fiducia da ridare;
// - l'avviso nella home, solo a chi serve, anche in inglese.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CERVELLO_DI_PRIMA, PORTA_DI_PRIMA, cambioDiNomePerLaPagina, connettoriLocaliDiPrima, fiduciaDaRidare, portaDiPrimaNelClaude, spostaDalCloneDiPrima,
} from '../lib/legacy-paths.mjs';
import { avvisoCambioDiNome } from '../panel/public/views.js';
import { htmlInInglese } from '../panel/public/language.js';
import { cartellaTemporanea } from './helpers.mjs';

/** Un clone come lo lascia `git pull`: la cartella nuova del cervello, e nella vecchia solo quello che git non versiona. */
function cloneAggiornato(t) {
  const radice = cartellaTemporanea(t, 'clone-');
  const prima = path.join(radice, CERVELLO_DI_PRIMA);
  fs.mkdirSync(path.join(prima, 'lavori'), { recursive: true });
  fs.writeFileSync(path.join(prima, 'lavori', 'brief-12.json'), '{"bozza":true}');
  fs.mkdirSync(path.join(prima, '.claude', 'skills', 'vuota'), { recursive: true });
  fs.writeFileSync(path.join(prima, '.claude', 'settings.local.json'), '{"permissions":{"allow":["Bash(ls)"]}}');
  fs.mkdirSync(path.join(radice, 'brain', '.claude'), { recursive: true });
  fs.writeFileSync(path.join(radice, 'brain', '.claude', 'settings.json'), '{}');
  return { radice, prima };
}

test('clone aggiornato: appunti e permessi del cervello passano nella cartella nuova, la vecchia vuota si toglie', (t) => {
  const { radice, prima } = cloneAggiornato(t);
  const spostati = spostaDalCloneDiPrima({ radice, installato: false });
  assert.deepEqual(spostati.map((p) => p.replace(/\\/g, '/')), ['brain/lavori', 'brain/.claude/settings.local.json']);
  assert.equal(fs.readFileSync(path.join(radice, 'brain', 'lavori', 'brief-12.json'), 'utf8'), '{"bozza":true}');
  assert.match(fs.readFileSync(path.join(radice, 'brain', '.claude', 'settings.local.json'), 'utf8'), /Bash\(ls\)/);
  assert.equal(fs.existsSync(prima), false, 'la cartella di prima, rimasta vuota, non c\'è più');
  // la seconda accensione non trova più niente da fare
  assert.deepEqual(spostaDalCloneDiPrima({ radice, installato: false }), []);
});

test('clone aggiornato: quello che nella cartella nuova c\'è già non si sovrascrive, e quello di prima resta dov\'era', (t) => {
  const { radice, prima } = cloneAggiornato(t);
  fs.mkdirSync(path.join(radice, 'brain', 'lavori'), { recursive: true });
  fs.writeFileSync(path.join(radice, 'brain', 'lavori', 'nuovo.json'), '{}');
  fs.writeFileSync(path.join(radice, 'brain', '.claude', 'settings.local.json'), '{"suo":true}');
  assert.deepEqual(spostaDalCloneDiPrima({ radice, installato: false }), []);
  assert.equal(fs.readFileSync(path.join(radice, 'brain', '.claude', 'settings.local.json'), 'utf8'), '{"suo":true}');
  assert.ok(fs.existsSync(path.join(prima, 'lavori', 'brief-12.json')));
  assert.ok(fs.existsSync(path.join(prima, '.claude', 'settings.local.json')));
  // una cartella nuova vuota (l'ha appena creata il programma) invece prende quella di prima
  fs.rmSync(path.join(radice, 'brain', 'lavori', 'nuovo.json'));
  assert.deepEqual(spostaDalCloneDiPrima({ radice, installato: false }).map((p) => p.replace(/\\/g, '/')), ['brain/lavori']);
});

test('assistente installato: niente si sposta e niente si toglie, nemmeno con la cartella di prima accanto', (t) => {
  const { radice, prima } = cloneAggiornato(t);
  const prima1 = fs.readdirSync(prima, { recursive: true }).sort();
  for (const installato of [true, undefined, null, 'si']) assert.deepEqual(spostaDalCloneDiPrima({ radice, installato }), [], String(installato));
  assert.deepEqual(fs.readdirSync(prima, { recursive: true }).sort(), prima1);
  assert.equal(fs.existsSync(path.join(radice, 'brain', 'lavori')), false);
  // e senza la cartella nuova (non è un clone di adesso) neanche
  const altra = cartellaTemporanea(t, 'clone-vecchio-');
  fs.mkdirSync(path.join(altra, CERVELLO_DI_PRIMA, 'lavori'), { recursive: true });
  assert.deepEqual(spostaDalCloneDiPrima({ radice: altra, installato: false }), []);
  assert.ok(fs.existsSync(path.join(altra, CERVELLO_DI_PRIMA, 'lavori')));
});

/** Una casa finta con il `.claude.json` dato. */
function casaCon(t, dato) {
  const casa = cartellaTemporanea(t, 'casa-');
  fs.writeFileSync(path.join(casa, '.claude.json'), JSON.stringify(dato));
  return casa;
}

test('la porta MCP con il percorso di prima si riconosce nel Claude Code della persona, senza scriverci', (t) => {
  const radice = path.join(cartellaTemporanea(t, 'kit-'), 'kit');
  const vecchio = path.join(radice, ...PORTA_DI_PRIMA);
  const nuovo = path.join(radice, 'mcp', 'assistant-mcp.mjs');
  const porta = (args) => ({ type: 'stdio', command: 'node', args });

  const casa = casaCon(t, { mcpServers: { 'assistente-ai': porta([vecchio, '--config', 'x.json']), altro: porta(['altro.mjs']) } });
  const prima = fs.readFileSync(path.join(casa, '.claude.json'));
  assert.deepEqual(portaDiPrimaNelClaude({ radice, casa }), { nome: 'assistente-ai', ambito: 'user' });
  assert.deepEqual(fs.readFileSync(path.join(casa, '.claude.json')), prima, '~/.claude.json non si scrive');

  // aggiunta per una cartella sola
  const locale = casaCon(t, { projects: { '/qualche/cartella': { mcpServers: { mia: porta([vecchio]) } } } });
  assert.deepEqual(portaDiPrimaNelClaude({ radice, casa: locale }), { nome: 'mia', ambito: 'local' });
  // già ricopiata con il percorso nuovo, o un'altra radice: niente da dire
  assert.equal(portaDiPrimaNelClaude({ radice, casa: casaCon(t, { mcpServers: { 'assistente-ai': porta([nuovo]) } }) }), null);
  assert.equal(portaDiPrimaNelClaude({ radice: path.join(radice, 'altro'), casa }), null);
  // su Windows maiuscole e barre non contano
  assert.deepEqual(portaDiPrimaNelClaude({ radice: 'C:\\Kit', casa: casaCon(t, { mcpServers: { a: porta(['c:/kit/' + PORTA_DI_PRIMA.join('/')]) } }), piattaforma: 'win32' }), { nome: 'a', ambito: 'user' });
  // in un CLAUDE_CONFIG_DIR
  const dir = cartellaTemporanea(t, 'claude-dir-');
  fs.writeFileSync(path.join(dir, '.claude.json'), JSON.stringify({ mcpServers: { b: porta([vecchio]) } }));
  assert.deepEqual(portaDiPrimaNelClaude({ radice, casa: cartellaTemporanea(t, 'vuota-'), cartelleConfig: [dir] }), { nome: 'b', ambito: 'user' });
  // un file che non c'è, rotto o enorme: niente, senza errori
  assert.equal(portaDiPrimaNelClaude({ radice, casa: cartellaTemporanea(t, 'vuota-') }), null);
  const rotto = cartellaTemporanea(t, 'rotto-');
  fs.writeFileSync(path.join(rotto, '.claude.json'), '{ non è json');
  assert.equal(portaDiPrimaNelClaude({ radice, casa: rotto }), null);
});

test('la fiducia nella cartella del cervello: da ridare solo se c\'era per quella di prima e per la nuova non ancora', (t) => {
  const radice = path.join(cartellaTemporanea(t, 'kit-'), 'kit');
  const prima = path.join(radice, CERVELLO_DI_PRIMA);
  const adesso = path.join(radice, 'brain');
  assert.equal(fiduciaDaRidare({ radice, casa: casaCon(t, { projects: { [prima]: { hasTrustDialogAccepted: true } } }) }), true);
  assert.equal(fiduciaDaRidare({ radice, casa: casaCon(t, { projects: { [prima]: { hasTrustDialogAccepted: true }, [adesso]: { hasTrustDialogAccepted: true } } }) }), false);
  assert.equal(fiduciaDaRidare({ radice, casa: casaCon(t, { projects: { [prima]: { hasTrustDialogAccepted: false } } }) }), false);
  assert.equal(fiduciaDaRidare({ radice, casa: casaCon(t, {}) }), false);
  // scritta con le barre dritte, come la scrive Claude Code su Windows
  assert.equal(fiduciaDaRidare({ radice: 'C:\\Kit', casa: casaCon(t, { projects: { [`C:/Kit/${CERVELLO_DI_PRIMA}`]: { hasTrustDialogAccepted: true } } }), piattaforma: 'win32' }), true);
});

test('per la pagina: il comando per togliere la porta di prima, la fiducia, e niente quando non serve', (t) => {
  const radice = path.join(cartellaTemporanea(t, 'kit-'), 'kit');
  const vecchio = path.join(radice, ...PORTA_DI_PRIMA);
  const casa = casaCon(t, {
    mcpServers: { 'assistente-ai': { command: 'node', args: [vecchio] } },
    projects: { [path.join(radice, CERVELLO_DI_PRIMA)]: { hasTrustDialogAccepted: true } },
  });
  assert.deepEqual(cambioDiNomePerLaPagina({ radice, casa }), {
    porta: { nome: 'assistente-ai', ambito: 'user', togli: 'claude mcp remove --scope user assistente-ai' },
    fiducia: true,
    connettori: [],
  });
  assert.equal(cambioDiNomePerLaPagina({ radice, casa: casaCon(t, {}) }), null);
  // un nome che non è semplice non finisce in un comando da incollare
  const strano = casaCon(t, { mcpServers: { 'a; rm -rf ~': { command: 'node', args: [vecchio] } } });
  assert.equal(cambioDiNomePerLaPagina({ radice, casa: strano }).porta.togli, null);
});

test('i connettori aggiunti dalla cartella di prima del cervello: solo i nomi, non la porta, non quelli già nella nuova, una volta sola', (t) => {
  const radice = path.join(cartellaTemporanea(t, 'kit-'), 'kit');
  const prima = path.join(radice, CERVELLO_DI_PRIMA);
  const adesso = path.join(radice, 'brain');
  const vecchia = path.join(radice, ...PORTA_DI_PRIMA);
  const casa = casaCon(t, {
    mcpServers: { globale: { command: 'node', args: ['x.mjs'] } },
    projects: {
      [prima]: { mcpServers: { 'tasks-acme': { type: 'http', url: 'https://task.example/mcp', headers: { Authorization: 'Bearer SEGRETO-FINTO' } }, 'porta-locale': { command: 'node', args: [vecchia] }, giaRifatto: { command: 'y' } } },
      [adesso]: { mcpServers: { giaRifatto: { command: 'y' } } },
      [path.join(radice, 'altro')]: { mcpServers: { estraneo: { command: 'z' } } },
    },
  });
  assert.deepEqual(connettoriLocaliDiPrima({ radice, casa }), ['tasks-acme']);
  const pagina = cambioDiNomePerLaPagina({ radice, casa });
  assert.deepEqual(pagina.connettori, ['tasks-acme']);
  assert.deepEqual(pagina.porta, { nome: 'porta-locale', ambito: 'local', togli: 'claude mcp remove --scope local porta-locale' });
  assert.doesNotMatch(JSON.stringify(pagina), /SEGRETO|task\.example/, 'solo i nomi, mai indirizzi e chiavi');
  // solo i connettori, senza porta né fiducia: l'avviso c'è lo stesso
  const solo = casaCon(t, { projects: { [prima]: { mcpServers: { slack: { command: 's' } } } } });
  assert.deepEqual(cambioDiNomePerLaPagina({ radice, casa: solo }), { porta: null, fiducia: false, connettori: ['slack'] });
  // nel Claude Code del cervello (CLAUDE_CONFIG_DIR), su Windows con le barre dritte e le maiuscole diverse
  const dir = cartellaTemporanea(t, 'account-');
  fs.writeFileSync(path.join(dir, '.claude.json'), JSON.stringify({ projects: { 'c:/KIT/cervello': { mcpServers: { posta: {} } } } }));
  assert.deepEqual(connettoriLocaliDiPrima({ radice: 'C:\\Kit', casa: cartellaTemporanea(t, 'vuota-'), cartellaConfig: dir, piattaforma: 'win32' }), ['posta']);
  assert.deepEqual(connettoriLocaliDiPrima({ radice, casa: casaCon(t, {}) }), []);
  // il cervello con un suo Claude Code: quello di base non conta (lì non li ha mai visti, e lì non li riaggiungerebbe)
  const suo = cartellaTemporanea(t, 'suo-');
  fs.writeFileSync(path.join(suo, '.claude.json'), JSON.stringify({ projects: { [adesso]: { mcpServers: { slack: { command: 's' } } } } }));
  assert.deepEqual(connettoriLocaliDiPrima({ radice, casa: solo, cartellaConfig: suo }), []);
  assert.deepEqual(cambioDiNomePerLaPagina({ radice, casa: solo, cartellaConfigCervello: suo }), null);
  // una volta sola: quando il cervello ha accettato la cartella nuova, chi non li ha riaggiunti non li vuole più
  const fidato = casaCon(t, { projects: { [prima]: { mcpServers: { slack: { command: 's' } } }, [adesso]: { hasTrustDialogAccepted: true } } });
  assert.deepEqual(connettoriLocaliDiPrima({ radice, casa: fidato }), []);
  assert.equal(cambioDiNomePerLaPagina({ radice, casa: fidato }), null);
});

test('l\'avviso nella home: solo a chi serve, con i comandi da ricopiare, e in inglese non resta italiano', () => {
  assert.equal(avvisoCambioDiNome({}), '');
  assert.equal(avvisoCambioDiNome({ cambioDiNome: null }), '');
  const dati = {
    cambioDiNome: { porta: { nome: 'assistente-ai', ambito: 'user', togli: 'claude mcp remove --scope user assistente-ai' }, fiducia: true },
    arrivi: { porta: { acceso: true, comando: { aggiungi: 'claude mcp add --scope user assistente-ai -- "node" "/kit/mcp/assistant-mcp.mjs"' } } },
  };
  const html = avvisoCambioDiNome(dati);
  assert.match(html, /data-k="cambio-porta-togli">claude mcp remove --scope user assistente-ai</);
  assert.match(html, /data-k="cambio-porta-aggiungi">claude mcp add --scope user assistente-ai -- &quot;node&quot; &quot;\/kit\/mcp\/assistant-mcp\.mjs&quot;</);
  assert.match(html, /data-k="cambio-fiducia"/);
  const inglese = htmlInInglese(html);
  assert.match(inglese, /the file of the port for your Claude has a new name/);
  assert.match(inglese, /Copy the new command/);
  assert.match(inglese, /the brain folder has a new name/);
  assert.doesNotMatch(inglese, /Con questo aggiornamento|Copia il comando/);
  // senza il comando nuovo (la porta spenta): dove trovarlo
  const senza = avvisoCambioDiNome({ cambioDiNome: { porta: { nome: 'x', ambito: 'local', togli: 'claude mcp remove --scope local x' }, fiducia: false } });
  assert.match(senza, /href="#collega\/arrivi"/);
  assert.match(senza, /dalla cartella dove l'avevi aggiunta/);
  assert.doesNotMatch(senza, /cambio-fiducia/);
  assert.doesNotMatch(htmlInInglese(senza), /nella scheda|dalla cartella/);
  // i connettori da riaggiungere: i nomi, protetti, anche in inglese
  const conConnettori = avvisoCambioDiNome({ cambioDiNome: { porta: null, fiducia: false, connettori: ['tasks-acme', '<b>x</b>'] } });
  assert.match(conConnettori, /data-k="cambio-connettori"/);
  assert.match(conConnettori, /non si vedono: tasks-acme, &lt;b&gt;x&lt;\/b&gt;\. Riaggiungili/);
  assert.doesNotMatch(conConnettori, /cambio-porta|cambio-fiducia/);
  const ingleseConnettori = htmlInInglese(avvisoCambioDiNome({ cambioDiNome: { porta: null, fiducia: false, connettori: ['tasks-acme', 'slack'] } }));
  assert.match(ingleseConnettori, /the new folder does not see them: tasks-acme, slack\. Add them again/);
  assert.doesNotMatch(ingleseConnettori, /Avevi aggiunto|Riaggiungili/);
  assert.equal(avvisoCambioDiNome({ cambioDiNome: { porta: null, fiducia: false, connettori: [] } }), '');
});
