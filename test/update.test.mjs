// Prova dell'aggiornamento: l'assistente installato sopra una versione di prima (dalla 0.1.5 alla 0.6.4) non fa
// ricollegare nessuna fonte e non perde niente. Restano la chat, le credenziali (su Windows sigillate con DPAPI), il nome
// dell'assistente e il tuo, «Come scrivo», le schede, la memoria dei contatti, la home, l'icona, la scelta del task
// manager e i suoi task. Il benvenuto non si rifà, e la home mostra le fonti. Il task manager collegato torna collegato da
// solo: fino alla 0.6 le versioni di prima non scrivevano quale fosse («taskManager.connettore»), perché era fisso nel
// codice, e il primo avvio della versione nuova scrive il blocco con il connettore che usavano
// (test/legacy-task-manager.test.mjs).
//
// La memoria dei contatti cambia cartella da sola (da `dati/sbk-ingresso` a `dati/memoria`, lib/memory-folder.mjs).
// Sul Mac la 0.6.4 aveva in configurazione un blocco «sbk» e una cartella sua accanto ai dati (`<casa>/sbk`): la
// configurazione si apre lo stesso, e quella cartella resta dov'è, la toglie la persona se vuole.
//
// Come si prova, per ogni versione di prima:
// - il suo codice si prende da git (il suo commit) e si mette in una cartella temporanea;
// - con quel codice, in un processo a parte (test/fakes/legacy-data.mjs), si prepara una cartella dell'assistente
//   come la lascia quella versione: le fonti collegate, il benvenuto fatto, le regole, la memoria; dalla 0.1.6 anche il
//   task manager collegato e i suoi task, senza il «com'è andata» del cervello (come la cartella vera di chi la usa);
//   dalla 0.1.8 anche il database collegato, con l'elenco delle tabelle (quella versione lo tagliava a 200);
// - quella cartella si apre con il codice di adesso, come fa la versione nuova appena installata. L'installabile cambia
//   solo la cartella del programma (%LOCALAPPDATA%\Programs\Assistente AI): la cartella dell'assistente
//   (%LOCALAPPDATA%\Assistente AI) resta com'è;
// - in più si controllano i file dell'installabile e la cassaforte, che lo garantiscono.
//
// Tutto in cartelle temporanee, tolte alla fine. Persone, aziende e chiavi sono INVENTATE. Nessuna richiesta esce da
// questo computer, e la cartella vera dell'assistente non si tocca.

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { preparaInstallato } from '../start.mjs';
import { baseDi, leggiScelte } from '../lib/appearance.mjs';
import { ENTROPIA } from '../lib/vault.mjs';
import { FILE_SCHEMA, leggiSchemaSalvato, testoSchema } from '../lib/connect/database.mjs';
import { credenzialiDiretta, DIRETTE, statoDirette } from '../lib/connect/direct.mjs';
import { leggiSceltaTask } from '../lib/connect/taskmanager.mjs';
import { RADICE, caricaConfig, normalizzaConfig } from '../lib/config.mjs';
import { apriDati } from '../lib/data.mjs';
import { leggiTaskFonti, ultimiTaskFonti } from '../lib/sources.mjs';
import { creaGiro } from '../lib/cycle.mjs';
import { memoriaPerLaPagina } from '../lib/memory.mjs';
import { leggiStile } from '../lib/style.mjs';
import { CONNETTORE_TASK } from './fakes/task-manager.mjs';
import { aspettoPieno } from '../panel/public/appearance.js';
import * as V from '../panel/public/views.js';
import { avviaServer } from '../panel/server.mjs';

const eseguiFile = promisify(execFile);

/**
 * Le versioni di prima, dai loro commit: quella di adesso si installa sopra ognuna senza perdere niente.
 * - 0.1.5: «Versione 0.1.5: le correzioni del controllo finale escono con un numero nuovo»;
 * - 0.1.6: «Task manager, dopo il controllo finale…», con il task manager che si collega dalla pagina.
 * `conBlocco`: in configurazione c'è già quale task manager. `mac`: la configurazione come la scriveva sul Mac.
 */
const VERSIONI = [
  { nome: '0.1.5', commit: 'b8e7fce', conTask: false },
  { nome: '0.1.6', commit: 'fe3a5ec', conTask: true },
  { nome: '0.1.7', commit: '1afd7b5', conTask: true },
  // la 0.1.8 ha anche il database: collegato con il suo PostgreSQL finto da 250 tabelle, ne salva solo 200
  { nome: '0.1.8', commit: 'f9ed1b6', conTask: true, conDb: true, elencoTagliato: true },
  { nome: '0.6.4', commit: '10face6', conTask: true, conDb: true, conBlocco: true },
  { nome: '0.6.4 per Mac', commit: '10face6', conTask: true, conDb: true, conBlocco: true, mac: true },
  // l'ultima con i nomi dei file in italiano (avvia.mjs, cervello/, pannello/…): i dati restano al loro posto
  // `memoriaNuova`: la memoria dei contatti sta già in `dati/memoria`, senza le copie accanto; `senzaSbk`: la
  // configurazione non ha più il blocco «sbk»
  { nome: 'versione di 279405b', commit: '279405b', conTask: true, conDb: true, conBlocco: true, memoriaNuova: true, senzaSbk: true },
  { nome: 'versione di 279405b per Mac', commit: '279405b', conTask: true, conDb: true, conBlocco: true, memoriaNuova: true, senzaSbk: true, mac: true },
];
/** Il pezzo in più di DPAPI delle versioni di prima: se cambiasse, i loro sigilli non si aprirebbero più. */
const ENTROPIA_DI_PRIMA = 'Assistente AI - credenziali - 1';
/** Quello che serve di una versione di prima: il codice che prepara i dati, i suoi finti, e i file dell'installabile. */
// i nomi di quelle versioni: i file avevano ancora i nomi italiani
const PEZZI = ['lib', 'pannello', 'cervello', 'avvia.mjs', 'jarvis.mjs', 'package.json', 'prove/finti', 'windows/Avviatore.cs', 'windows/installabile.iss'];
const AIUTO = path.join(RADICE, 'test', 'fakes', 'legacy-data.mjs');

const temporanee = [];
after(() => {
  for (const cartella of temporanee) fs.rmSync(cartella, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function cartellaNuova(prefisso) {
  const cartella = fs.mkdtempSync(path.join(os.tmpdir(), prefisso));
  temporanee.push(cartella);
  return cartella;
}

/**
 * Tira fuori un archivio tar (quello di `git archive`) nella cartella `dove`. Solo file e cartelle: le intestazioni pax
 * danno il nome lungo, quella globale (il commit) si salta. Un nome che porterebbe fuori da `dove` ferma tutto.
 */
function estraiTar(tar, dove) {
  const base = path.resolve(dove);
  let nomeLungo = null;
  for (let i = 0; i + 512 <= tar.length;) {
    const testa = tar.subarray(i, i + 512);
    if (testa.every((b) => b === 0)) break;
    const campo = (da, lunghezza) => {
      const pezzo = testa.subarray(da, da + lunghezza);
      const fine = pezzo.indexOf(0);
      return pezzo.subarray(0, fine < 0 ? pezzo.length : fine).toString('utf8');
    };
    const dimensione = parseInt(campo(124, 12).trim() || '0', 8);
    const tipo = campo(156, 1) || '0';
    const prefisso = campo(345, 155);
    const nome = nomeLungo ?? (prefisso ? `${prefisso}/${campo(0, 100)}` : campo(0, 100));
    nomeLungo = null;
    const corpo = tar.subarray(i + 512, i + 512 + dimensione);
    i += 512 + Math.ceil(dimensione / 512) * 512;
    if (tipo === 'x') {
      nomeLungo = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(corpo.toString('utf8'))?.[1] ?? null;
      continue;
    }
    if (tipo !== '0' && tipo !== '5') continue;
    const destinazione = path.resolve(base, nome);
    if (!destinazione.startsWith(`${base}${path.sep}`)) throw new Error(`nell'archivio c'è un percorso che esce dalla cartella: ${nome}`);
    if (tipo === '5') fs.mkdirSync(destinazione, { recursive: true });
    else {
      fs.mkdirSync(path.dirname(destinazione), { recursive: true });
      fs.writeFileSync(destinazione, corpo);
    }
  }
}

/** Il codice di una versione di prima, tirato fuori da git una volta sola. `{ salta }` se git o il commit non ci sono. */
const codici = new Map();
function codiceDi(versione) {
  if (codici.has(versione.commit)) return codici.get(versione.commit);
  let esito;
  try {
    execFileSync('git', ['cat-file', '-e', `${versione.commit}^{commit}`], { cwd: RADICE, stdio: 'ignore', windowsHide: true, timeout: 30000 });
    const tar = execFileSync('git', ['archive', '--format=tar', versione.commit, '--', ...PEZZI], { cwd: RADICE, maxBuffer: 256 * 1024 * 1024, windowsHide: true, timeout: 60000 });
    const radice = cartellaNuova(`assistente-${versione.commit}-`);
    estraiTar(tar, radice);
    esito = { radice };
  } catch {
    esito = { salta: `serve git con il commit ${versione.commit} della ${versione.nome}: qui non c'è (un kit senza git, o una copia parziale del repo)` };
  }
  codici.set(versione.commit, esito);
  return esito;
}

/** L'impronta di ogni file di una cartella, per vedere se qualcosa è stato riscritto. */
function impronteDi(cartella) {
  const fuori = {};
  const giro = (dove) => {
    for (const voce of fs.readdirSync(dove, { withFileTypes: true })) {
      const percorso = path.join(dove, voce.name);
      if (voce.isDirectory()) giro(percorso);
      else fuori[path.relative(cartella, percorso).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(percorso)).digest('hex');
    }
  };
  giro(cartella);
  return fuori;
}

/** Le copie dei contatti che le versioni di prima tenevano accanto al registro: si rifacevano dal registro, e si tolgono. */
const COPIE_DEI_CONTATTI = ['contatti.json', 'interazioni.json', 'posta.json', 'calendario.json'].map((n) => `dati/sbk-ingresso/${n}`);

/** Le impronte attese dopo il passaggio della memoria dei contatti nella sua cartella nuova: il registro ha gli stessi byte. */
function conLaMemoriaSpostata(foto) {
  return Object.fromEntries(Object.entries(foto).filter(([nome]) => !COPIE_DEI_CONTATTI.includes(nome))
    .map(([nome, impronta]) => [nome.replace(/^dati\/sbk-ingresso\//, 'dati/memoria/'), impronta]));
}

/** I valori segreti fra i campi incollati (chiavi, password, indirizzo del calendario): mai in chiaro sul disco o nella pagina. */
function segretiDi(campi) {
  return DIRETTE.flatMap((d) => d.campi.filter((c) => c.segreto && typeof campi[d.id]?.[c.id] === 'string').map((c) => campi[d.id][c.id]));
}

const ENTITA = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
/** Il testo che si legge in un pezzo di pagina, senza i tag. */
const leggibile = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENTITA[e]).replace(/\s+/g, ' ');

/** Una GET al pannello, con il token e l'host giusti. */
function chiedi(server, percorso) {
  return new Promise((risolvi, rifiuta) => {
    const richiesta = http.request(
      { host: '127.0.0.1', port: server.porta, path: percorso, method: 'GET', headers: { Host: `127.0.0.1:${server.porta}`, 'X-Jarvis-Token': server.token } },
      (risposta) => {
        const pezzi = [];
        risposta.on('data', (p) => pezzi.push(p));
        risposta.on('end', () => {
          const testo = Buffer.concat(pezzi).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(testo);
          } catch {
            // non è JSON: resta il testo
          }
          risolvi({ codice: risposta.statusCode, testo, json });
        });
      },
    );
    richiesta.on('error', rifiuta);
    richiesta.end();
  });
}

// ───────────────────────────── la cartella di una versione di prima, aperta da quella di adesso ─────────────────────────────

for (const versione of VERSIONI) test(`installata sopra la ${versione.nome}: le fonti restano collegate, niente si perde, il benvenuto non si rifà, la home mostra le fonti`, async (t) => {
  const v = codiceDi(versione);
  if (v.salta) {
    t.skip(v.salta);
    return;
  }
  const cartella = cartellaNuova('assistente-aggiornamento-');
  const casa = path.join(cartella, 'Assistente AI');
  const cartellaDati = path.join(casa, 'dati');
  const fileConfig = path.join(casa, 'config.json');

  // la versione di prima prepara la cartella, in un processo suo: il suo codice, i suoi finti, DPAPI vero su Windows
  // senza le variabili di un assistente acceso su questo computer, con il nome di adesso e con quello delle versioni di prima
  const ambiente = { ...process.env, TELEGRAM_MCP_AUTOSTART: 'false' };
  for (const nome of ['ASSISTENTE_CONFIG', 'ASSISTENTE_CASA', 'JARVIS_SBK_CONFIG', 'JARVIS_SBK_CASA']) delete ambiente[nome];
  let uscita;
  try {
    ({ stdout: uscita } = await eseguiFile(process.execPath, [AIUTO, v.radice, casa, ...(versione.mac ? ['--mac'] : [])], { cwd: cartella, env: ambiente, timeout: 240000, maxBuffer: 16 * 1024 * 1024, windowsHide: true }));
  } catch (e) {
    assert.fail(`la versione di prima non è riuscita a preparare la cartella: ${e.stderr || e.message}`);
  }
  const riga = uscita.split(/\r?\n/).find((r) => r.startsWith('DATI-PRIMA '));
  assert.ok(riga, `la versione di prima non ha detto cosa ha preparato:\n${uscita}`);
  const prima = JSON.parse(riga.slice('DATI-PRIMA '.length));
  assert.equal(prima.fileConfig, fileConfig);
  assert.equal(prima.cartellaDati, cartellaDati);
  const fontiDiPrima = Object.keys(prima.campi);
  assert.equal(fontiDiPrima.length, versione.conDb ? 9 : 8, 'la versione di prima collega 8 fonti (Slack, posta, calendario e i 5 strumenti di lavoro), dalla 0.1.8 anche il database');
  const segreti = segretiDi(prima.campi);
  assert.ok(segreti.length >= 9, 'ogni fonte ha almeno un valore segreto');
  // su Windows la versione di prima sigilla con DPAPI (lo schema vero); altrove il file resta in chiaro, con il permesso 600
  if (process.platform === 'win32') assert.match(String(prima.cassaforte), /^dpapi-/);
  // la cartella che la 0.6.4 per Mac teneva accanto ai dati: qualche file, come quelli veri
  if (versione.mac) {
    for (const [nome, testo] of [['enriched/contacts-merged.parquet', 'PAR1'], ['exports/contacts-summary.json', '{}']]) {
      const file = path.join(casa, 'sbk', nome);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, testo);
    }
  }
  const foto = impronteDi(casa);
  assert.ok(foto['config.json'] && foto['dati/collegate.json'] && foto['dati/aspetto.json'] && foto['dati/stile.json'] && foto['assistente.ico'], 'la versione di prima ha scritto i suoi file');
  assert.ok(versione.memoriaNuova ? foto['dati/memoria/registro.json'] : foto['dati/sbk-ingresso/registro.json'] && COPIE_DEI_CONTATTI.every((n) => foto[n]), 'la memoria dei contatti nella cartella di prima');
  // il Claude Code del cervello, finto: una casa vuota, senza connettori. Con questa il primo avvio non trova il connettore
  // del task manager e non scrive il blocco (quello che succede con il connettore c'è più sotto, su una copia)
  const casaFinta = path.join(cartella, 'casa-finta');
  fs.mkdirSync(casaFinta, { recursive: true });
  const ambienteFinto = { HOME: casaFinta, USERPROFILE: casaFinta, PATH: process.env.PATH ?? '' };
  // quale task manager lo dice la configurazione («taskManager.connettore»), e le versioni di prima non lo scrivevano: la
  // copia di config.json con il blocco aggiunto (come lo aggiunge la persona) sta fuori dalla cartella dell'assistente
  const fileConTask = path.join(cartella, 'config-con-task-manager.json');
  const scriviConTask = () => {
    const grezzo = JSON.parse(fs.readFileSync(fileConfig, 'utf8').replace(/^\uFEFF/, ''));
    fs.writeFileSync(fileConTask, JSON.stringify({ ...grezzo, taskManager: { ...grezzo.taskManager, connettore: CONNETTORE_TASK } }));
    return fileConTask;
  };

  await t.test('la configurazione della versione di prima si apre così com\'è, con i nomi scelti e i campi nuovi ai valori di base; non si riscrive', () => {
    const byte = fs.readFileSync(fileConfig);
    const grezzoPrima = JSON.parse(byte.toString('utf8').replace(/^\uFEFF/, ''));
    // il blocco «sbk» che le versioni di prima scrivevano: acceso nella 0.6.4 per Mac, spento dove si prova altrove
    if (versione.senzaSbk) assert.equal(grezzoPrima.sbk, undefined, 'questa versione non scriveva più il blocco «sbk»');
    else if (versione.mac) assert.deepEqual(grezzoPrima.sbk, { incluso: true, cartellaDati: path.join(casa, 'sbk') });
    else assert.ok(grezzoPrima.sbk, 'la versione di prima scriveva il suo blocco «sbk»');
    // il primo passo della versione nuova all'avvio (start.mjs --installato): la configurazione c'è già, non si tocca
    for (const piattaforma of [process.platform, 'darwin', 'win32']) {
      assert.equal(preparaInstallato(casa, { ambiente: ambienteFinto, piattaforma }), fileConfig);
      assert.ok(fs.readFileSync(fileConfig).equals(byte), `config.json ha gli stessi byte di prima (${piattaforma})`);
    }
    const { config, file } = caricaConfig({ file: fileConfig });
    assert.equal(file, fileConfig);
    assert.equal('sbk' in config, false, 'il blocco «sbk» di prima si ignora');
    // fino alla 0.6 la configurazione non dice quale task manager, e qui il Claude Code finto non ha il connettore: anche
    // quello collegato dalla pagina con la 0.1.6 risulta «non collegato». Con il blocco nella configurazione torna
    // collegato: i task vengono dalle fonti (il cervello)
    assert.deepEqual([config.modo, config.installato, config.porta, config.taskManager.tipo], ['vero', true, prima.config.porta, versione.conBlocco ? 'fonti' : 'nessuno']);
    assert.equal(caricaConfig({ file: scriviConTask() }).config.taskManager.tipo, versione.conTask ? 'fonti' : 'nessuno');
    // l'elenco delle fonti della configurazione resta vuoto: le fonti stanno in «Collega»
    assert.deepEqual(config.fonti.elenco, []);
    assert.equal(config.cartellaDati, cartellaDati);
    assert.equal(config.icona, path.join(casa, 'assistente.ico'));
    // il nome dell'assistente e il tuo, scelti nel benvenuto della versione di prima (aspetto.json), arrivano nella configurazione
    assert.equal(config.nome, 'Nora');
    assert.equal(config.persona, 'Lucia Bianchi');
    assert.deepEqual([config.nome, config.persona], [prima.config.nome, prima.config.persona]);
    // quello che il file della versione di prima non dice prende il valore di base della versione di adesso
    const grezzo = JSON.parse(byte.toString('utf8').replace(/^﻿/, ''));
    for (const campo of ['giro', 'fonti', 'cervello', 'protetti']) assert.equal(grezzo[campo], undefined, `la versione di prima non scrive «${campo}»`);
    const diBase = normalizzaConfig({}, RADICE);
    assert.deepEqual(config.giro, diBase.giro);
    assert.deepEqual([config.fonti.minuti, config.fonti.orario], [diBase.fonti.minuti, diBase.fonti.orario]);
    assert.deepEqual(config.cervello.comando, diBase.cervello.comando);
    assert.deepEqual(config.protetti, diBase.protetti);
    assert.equal(config.spegniDopoOre, diBase.spegniDopoOre);
  });

  await t.test('le fonti restano collegate, senza errori e con le stesse credenziali: niente da ricollegare', () => {
    const stato = statoDirette(cartellaDati);
    const adesso = DIRETTE.map((d) => d.id);
    for (const id of fontiDiPrima) {
      assert.ok(adesso.includes(id), `la versione di adesso conosce ancora «${id}»`);
      const s = stato[id];
      assert.equal(s.collegata, true, `${id}: collegata`);
      // un sigillo che non si apre si vedrebbe qui: collegata, ma con l'errore «scollega e collega di nuovo»
      assert.equal(s.errore, null, `${id}: senza errore`);
      assert.deepEqual([s.chi, s.dal, s.letta, s.conti], [prima.stato[id].chi, prima.stato[id].dal, prima.stato[id].letta, prima.stato[id].conti], `${id}: lo stesso conto, collegato dalla stessa volta`);
      const credenziali = credenzialiDiretta(cartellaDati, id);
      assert.deepEqual(credenziali, prima.credenziali[id], `${id}: le credenziali come le rileggeva la versione di prima`);
      for (const campo of DIRETTE.find((d) => d.id === id).campi.filter((c) => c.segreto)) {
        if (campo.id in prima.campi[id]) assert.equal(credenziali[campo.id], prima.campi[id][campo.id], `${id}: «${campo.id}» è proprio quello incollato`);
      }
    }
    // la prima lettura fatta con la versione di prima non si rifà: Slack e calendario restano letti, con chi aspetta una risposta
    assert.ok(prima.stato.slack.letta && prima.stato.calendario.letta);
    assert.deepEqual(stato.slack.attese, prima.stato.slack.attese);
    // sul disco le credenziali restano sigillate dalla versione di prima: nessun segreto in chiaro
    const testo = fs.readFileSync(path.join(cartellaDati, 'collegate.json'), 'utf8');
    if (prima.cassaforte) {
      const grezzo = JSON.parse(testo);
      for (const id of fontiDiPrima) assert.match(grezzo[id].credenziali, /^dpapi1:[A-Za-z0-9+/=]+$/, `${id}: sigillo DPAPI della versione di prima`);
      for (const s of segreti) assert.ok(!testo.includes(s), 'nessun segreto in chiaro nel file');
    }
  });

  await t.test('il nome, i colori, l\'icona, la home composta e il benvenuto fatto restano', () => {
    const scelte = leggiScelte(cartellaDati);
    assert.deepEqual(scelte, prima.scelte);
    const { config } = caricaConfig({ file: fileConfig });
    const aspetto = aspettoPieno(scelte, baseDi(config));
    assert.deepEqual(
      [aspetto.assistente, aspetto.persona, aspetto.tema, aspetto.accento, aspetto.icona.forma],
      ['Nora', 'Lucia Bianchi', 'chiaro', 'rosa', 'esagono'],
    );
    assert.equal(aspetto.home.composta, true);
    assert.deepEqual(aspetto.home.riquadri, prima.scelte.home.riquadri);
    // il benvenuto si apre da solo solo se non è né fatto né chiuso (panel/public/app.js)
    assert.equal(aspetto.benvenuto.fatto, true);
  });

  await t.test('«Come scrivo» resta: le regole per tutti e per Giulia, la regola imparata, la proposta che aspetta, l\'interruttore', () => {
    const stile = leggiStile(cartellaDati);
    assert.equal(stile.generali, 'Frasi corte, tono informale, niente emoji.');
    assert.equal(stile.generali, prima.stile.generali);
    const persone = (s) => s.persone.map((p) => [p.id, p.chi, p.testo]);
    const imparate = (s) => s.imparate.map((r) => [r.id, r.testo, r.persona, r.da, r.approvata, r.corretta]);
    const proposte = (s) => s.proposte.map((q) => [q.id, q.testo, q.persona, q.da, q.creata]);
    assert.deepEqual(persone(stile), persone(prima.stile));
    assert.deepEqual(imparate(stile), imparate(prima.stile));
    assert.deepEqual(proposte(stile), proposte(prima.stile));
    assert.deepEqual([persone(stile).length, imparate(stile).length, proposte(stile).length], [1, 1, 1]);
    assert.deepEqual(stile.impara, prima.stile.impara);
    assert.equal(stile.impara.acceso, true);
    assert.deepEqual(stile.rifiutate, prima.stile.rifiutate);
  });

  await t.test('la chat e le schede restano', () => {
    const dati = apriDati(cartellaDati);
    assert.deepEqual(dati.chat().map((m) => [m.da, m.testo, m.quando]), prima.chat.map((m) => [m.da, m.testo, m.quando]));
    assert.equal(dati.chat().length, 2);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cartellaDati, 'persone.json'), 'utf8')), prima.persone);
    assert.ok(Object.values(dati.leggiPersone()).some((p) => p.nome === 'Chiara Fontana' && p.azienda === 'Studio Fontana'), 'la scheda si apre');
  });

  await t.test('la memoria mostra le stesse persone e gli stessi argomenti; chi era stato dimenticato resta fuori', () => {
    const memoria = memoriaPerLaPagina(cartellaDati);
    const chi = (m) => m.persone.map((p) => `${p.chiave}|${p.nome}|${p.volte}|${p.scheda}`);
    assert.deepEqual(chi(memoria), chi(prima.memoria));
    const nomi = memoria.persone.map((p) => p.nome);
    for (const nome of ['Giulia Conti', 'Marco Ferri', 'Paolo Riva', 'Chiara Fontana']) assert.ok(nomi.includes(nome), nome);
    assert.ok(!nomi.includes('Tom Baker'), 'dimenticato con la versione di prima: resta dimenticato');
    assert.deepEqual(memoria.argomenti, prima.memoria.argomenti);
    assert.deepEqual(memoria.quante, prima.memoria.quante);
    assert.equal(memoria.dimenticati, prima.memoria.dimenticati);
    assert.ok(memoria.dimenticati > 0);
    // il registro è passato nella cartella nuova con gli stessi byte; le copie che si rifacevano da lì non ci sono più
    assert.deepEqual(impronteDi(casa), conLaMemoriaSpostata(foto));
    assert.equal(fs.existsSync(path.join(cartellaDati, 'sbk-ingresso')), false);
  });

  await t.test('il task manager collegato: la scelta, i task e l\'ora della loro lettura restano; con il blocco nella configurazione torna collegato', (t2) => {
    if (!versione.conTask) {
      assert.equal(prima.task, null);
      assert.equal(leggiSceltaTask(cartellaDati).acceso, false, 'la 0.1.5 non aveva il task manager: resta scollegato');
      t2.diagnostic('la 0.1.5 non collegava il task manager');
      return;
    }
    assert.deepEqual(leggiSceltaTask(cartellaDati), prima.task.scelta);
    assert.equal(prima.task.scelta.acceso, true);
    assert.equal(prima.task.tipo, 'fonti');
    const dati = apriDati(cartellaDati);
    assert.equal(leggiTaskFonti(dati).length, prima.task.quanti);
    assert.equal(prima.task.quanti, 2);
    assert.deepEqual(ultimiTaskFonti(dati), { aggiornato: prima.task.aggiornato, quanti: 2 });
    // come nella cartella vera: il cervello non ha scritto com'è andata la lettura
    assert.ok(!fs.existsSync(path.join(cartellaDati, 'fonti-stato.json')));
  });

  await t.test('con il connettore nel Claude Code del cervello, il primo avvio scrive da solo il blocco del task manager: torna collegato', (t2) => {
    // su una copia della cartella dell'assistente (la configurazione della copia porta ai dati di quella vera, che si
    // leggono soltanto), con un Claude Code finto che ha il connettore scelto con la versione di prima
    const copia = path.join(cartella, 'copia-con-connettore');
    fs.cpSync(casa, copia, { recursive: true });
    const fileCopia = path.join(copia, 'config.json');
    const casaConConnettore = path.join(cartella, 'casa-con-connettore');
    fs.mkdirSync(casaConConnettore, { recursive: true });
    const server = prima.task?.scelta?.server ?? 'acme-tasks';
    fs.writeFileSync(path.join(casaConConnettore, '.claude.json'), JSON.stringify({ mcpServers: { [server]: { type: 'http', url: CONNETTORE_TASK.indirizzo, headers: { Authorization: 'Bearer finto' } } } }));
    const primaDellaCopia = fs.readFileSync(fileCopia);
    if (versione.conBlocco) {
      // il blocco c'è già: resta quello della persona
      assert.equal(preparaInstallato(copia, { ambiente: { HOME: casaConConnettore, USERPROFILE: casaConConnettore, PATH: process.env.PATH ?? '' } }), fileCopia);
      assert.ok(fs.readFileSync(fileCopia).equals(primaDellaCopia), 'niente da scrivere');
      return;
    }
    assert.equal(preparaInstallato(copia, { ambiente: { HOME: casaConConnettore, USERPROFILE: casaConConnettore, PATH: process.env.PATH ?? '' } }), fileCopia);
    const grezzo = JSON.parse(fs.readFileSync(fileCopia, 'utf8'));
    const { config } = caricaConfig({ file: fileCopia });
    if (!versione.conTask) {
      assert.ok(fs.readFileSync(fileCopia).equals(primaDellaCopia), 'la 0.1.5 non aveva il task manager: niente da scrivere');
      assert.equal(config.taskManager.tipo, 'nessuno');
      t2.diagnostic('la 0.1.5 non collegava il task manager');
      return;
    }
    assert.equal(grezzo.taskManager.connettore.server, prima.task.scelta.server);
    assert.equal(grezzo.taskManager.connettore.indirizzo, CONNETTORE_TASK.indirizzo);
    assert.ok(grezzo.taskManager.connettore.nome.length > 0);
    assert.deepEqual({ ...grezzo, taskManager: { ...grezzo.taskManager, connettore: undefined } }, { ...JSON.parse(primaDellaCopia.toString('utf8')), taskManager: { ...JSON.parse(primaDellaCopia.toString('utf8')).taskManager, connettore: undefined } }, 'cambia solo il blocco del task manager');
    assert.ok(fs.readFileSync(`${fileCopia}.prima-del-task-manager`).equals(primaDellaCopia));
    assert.equal(config.taskManager.tipo, 'fonti');
    assert.equal(config.taskManager.server, prima.task.scelta.server);
  });

  await t.test('il database resta collegato, con il suo elenco delle tabelle; quello tagliato a 200 dalla 0.1.8 si riconosce: la scheda e `db schema` chiedono di rileggerlo', (t2) => {
    if (!versione.conDb) {
      assert.ok(!fontiDiPrima.includes('database'));
      t2.diagnostic(`la ${versione.nome} non aveva il database`);
      return;
    }
    if (!versione.elencoTagliato) {
      const intero = leggiSchemaSalvato(cartellaDati);
      assert.deepEqual([intero.tabelle.length, intero.troncato], [prima.stato.database.riassunto.tabelle, false]);
      assert.ok(intero.tabelle.length > 200, String(intero.tabelle.length));
      assert.doesNotMatch(testoSchema(intero), /versione di prima/);
      return;
    }
    // l'elenco salvato dalla 0.1.8: le prime 200 delle 250 tabelle, «troncato», senza il totale
    const salvato = JSON.parse(fs.readFileSync(path.join(cartellaDati, FILE_SCHEMA), 'utf8'));
    assert.deepEqual([salvato.tabelle.length, salvato.troncato, 'totale' in salvato], [200, true, false]);
    assert.deepEqual(prima.stato.database.riassunto, { tabelle: 200, colonne: 200, troncato: true });
    const schema = leggiSchemaSalvato(cartellaDati);
    assert.deepEqual([schema.tabelle.length, schema.troncato, schema.totale, schema.mancano], [200, true, null, 0]);
    assert.match(testoSchema(schema), /\nQuesto elenco è di una versione di prima e non è completo: chiedi alla persona di premere «Rileggi l'elenco delle tabelle» nella pagina «Collega»\.$/);
    const scheda = leggibile(V.vistaCollega({ modo: 'vero', dirette: statoDirette(cartellaDati) }, new Date().toISOString(), {}));
    assert.match(scheda, /200 tabelle e 200 colonne che posso leggere, ma l'elenco non è completo: premi «Rileggi l'elenco delle tabelle»/);
  });

  await t.test('aprire la cartella con la versione di adesso non riscrive nessun file: cambia posto solo la memoria dei contatti', () => {
    assert.deepEqual(impronteDi(casa), conLaMemoriaSpostata(foto));
  });

  await t.test('il pannello di adesso, acceso su quella cartella: 8 fonti collegate, niente benvenuto, i passi per cominciare già fatti', async () => {
    // con il task manager nella configurazione (la copia con il blocco): torna collegato, con i task di prima
    const { config } = caricaConfig({ file: versione.conTask ? fileConTask : fileConfig });
    // solo in memoria: la porta la sceglie il sistema, mai quella dell'assistente vero
    config.porta = 0;
    const orologio = () => new Date();
    const dati = apriDati(config.cartellaDati, { orologio });
    const giro = creaGiro({ config, dati, orologio });
    // se per sbaglio partisse una lettura delle fonti, non esce niente da questo computer
    const nienteRete = async () => {
      throw new Error('nessuna rete nelle prove');
    };
    const server = await avviaServer({
      config, dati, giro, orologio,
      info: () => ({ prossimo: null, inCorso: false }),
      // Claude Code e il suo connettore finti: la prova non guarda i file di Claude Code di questo computer
      collegamento: {
        dirette: { fetch: nienteRete, risolvi: nienteRete, connetti: () => { throw new Error('nessuna rete nelle prove'); } },
        claudeCode: () => (versione.conTask ? { trovato: true, programma: 'claude', collegato: true } : { trovato: false, programma: null, collegato: false }),
        connettoreTask: () => (versione.conTask ? { trovato: true, server: 'acme-tasks', tipo: 'http' } : { trovato: false, server: null, tipo: null }),
      },
    });
    let risposta;
    try {
      risposta = await chiedi(server, '/api/tutto');
    } finally {
      await server.chiudi();
    }
    assert.equal(risposta.codice, 200);
    const tutto = risposta.json;
    for (const id of fontiDiPrima) {
      assert.equal(tutto.dirette[id].collegata, true, `${id}: collegata nella pagina`);
      assert.equal(tutto.dirette[id].errore, null, `${id}: senza errore nella pagina`);
    }
    assert.deepEqual([tutto.nome, tutto.persona], ['Nora', 'Lucia Bianchi']);
    assert.equal(tutto.aspetto.benvenuto.fatto, true, 'il benvenuto non si riapre');
    assert.deepEqual(tutto.aspetto.home.riquadri, prima.scelte.home.riquadri);
    assert.ok(tutto.primoAvvio && tutto.primoAvvio.totale > 0);
    assert.equal(tutto.primoAvvio.fatti, tutto.primoAvvio.totale, 'chi sei, una fonte collegata, la prima lettura: già fatti');
    assert.equal(tutto.stile.generali, prima.stile.generali);
    const nomi = tutto.tuaMemoria.persone.map((p) => p.nome);
    for (const p of prima.memoria.persone) assert.ok(nomi.includes(p.nome), `${p.nome} nella memoria della pagina`);
    assert.ok(tutto.installato, 'la pagina sa di essere l\'assistente installato');
    for (const s of segreti) assert.ok(!risposta.testo.includes(s), 'nessun segreto nella pagina');

    // il task manager della 0.1.6: collegato, letto (l'ora in cui i task sono entrati), con i suoi 2 task
    if (versione.conTask) {
      assert.equal(tutto.taskManager.acceso, true);
      assert.deepEqual(tutto.taskManager.lettura, { quando: prima.task.aggiornato, esito: 'ok', dettaglio: null, quanti: 2 });
    } else {
      // la configurazione non dice quale task manager: niente scheda
      assert.equal(tutto.taskManager, null);
    }

    // «Le tue fonti» nella home (la home composta nel benvenuto ce l'ha, piccolo): né l'elenco della configurazione né
    // lo stato del cervello, ma le fonti di «Collega», tutte collegate, nessuna sparita dopo l'aggiornamento
    assert.equal(tutto.collegamenti, null);
    assert.equal(tutto.fonti, null);
    const adesso = tutto.adesso;
    const collegate = fontiDiPrima.length + (versione.conTask ? 1 : 0);
    const home = leggibile(V.vistaOggi(tutto, adesso));
    // le fonti che si possono collegare: 9, più il task manager quando la configurazione dice quale
    assert.ok(home.includes(`Le tue fonti ${collegate}/${versione.conTask ? 10 : 9} fonti collegate nessun errore`), home);
    assert.doesNotMatch(home, /Nessuna fonte in elenco|Vai alle fonti/);
    const grande = V.contenutoRiquadro('fonti', 'grande', tutto, adesso);
    const nomiFonti = [...grande.matchAll(/<a class="q-titolo" href="#collega\/([a-z]+)">/g)].map((m) => m[1]);
    assert.deepEqual(nomiFonti, [...fontiDiPrima, ...(versione.conTask ? ['taskmanager'] : [])]);
    assert.doesNotMatch(grande, /pallino-(errore|da-collegare|in-attesa)/);
    if (versione.conTask) assert.match(leggibile(grande), /Task manager \(Acme Tasks\) collegata · letta [^·]+ · 2 task/);
    // «Apri» del riquadro porta alla pagina «Fonti»: le stesse fonti, e la strada per «Collega»
    const pagina = leggibile(V.vistaFonti(tutto, adesso));
    assert.doesNotMatch(pagina, /fonti\.elenco|Nessuna fonte/);
    for (const nome of ['Slack', 'Posta', 'Calendario', 'GitHub', 'Clarity', 'Sentry', 'PostHog', 'CloudWatch']) assert.ok(pagina.includes(nome), nome);
    assert.match(pagina, /Apri «Collega»/);
    for (const s of segreti) assert.ok(!grande.includes(s) && !pagina.includes(s), 'nessun segreto nel riquadro e nella pagina');

    // acceso e spento, il pannello non ha riscritto la configurazione, le credenziali, le scelte, il segreto, l'icona,
    // la scelta del task manager e i suoi task
    const dopo = impronteDi(casa);
    const intatti = ['config.json', 'assistente.ico', 'dati/.token', 'dati/chat.jsonl', 'dati/collegate.json', 'dati/aspetto.json', 'dati/stile.json', 'dati/persone.json', 'dati/memoria-dimenticati.json', 'dati/memoria/registro.json'];
    // la cartella accanto ai dati della 0.6.4 per Mac non si cancella da sola
    if (versione.mac) intatti.push('sbk/enriched/contacts-merged.parquet', 'sbk/exports/contacts-summary.json');
    if (versione.conTask) intatti.push('dati/task-manager.json', 'dati/fonti-task.json');
    if (versione.conDb) intatti.push(`dati/${FILE_SCHEMA}`);
    const attesi = conLaMemoriaSpostata(foto);
    for (const nome of intatti) {
      assert.ok(attesi[nome], `${nome}: l'ha scritto la versione di prima`);
      assert.equal(dopo[nome], attesi[nome], `${nome}: uguale a come l'ha lasciato la versione di prima`);
    }
  });
});

// ───────────────────────────── i file che lo garantiscono ─────────────────────────────

/** Le sezioni di un file di Inno Setup: per ognuna le righe utili (senza commenti e righe vuote; [Code] intera). */
function sezioniIss(testo) {
  const sezioni = {};
  let nome = '';
  for (const riga of testo.replace(/^﻿/, '').split(/\r?\n/)) {
    const intestazione = /^\[(\w+)\]\s*$/.exec(riga.trim());
    if (intestazione) {
      nome = intestazione[1];
      sezioni[nome] ??= [];
      continue;
    }
    if (!nome) continue;
    const pulita = riga.trim();
    if (nome !== 'Code' && (!pulita || pulita.startsWith(';'))) continue;
    sezioni[nome].push(nome === 'Code' ? riga : pulita);
  }
  return sezioni;
}

/** Una voce di una sezione di Inno Setup (`Chiave: "valore"; Altra: valore`) come oggetto. */
function voceIss(riga) {
  return Object.fromEntries(riga.split(/;\s*(?=[A-Za-z]+:)/).map((pezzo) => {
    const i = pezzo.indexOf(':');
    return [pezzo.slice(0, i).trim(), pezzo.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
  }));
}

const leggiFile = (radice, relativo) => fs.readFileSync(path.join(radice, relativo), 'utf8');
const definizione = (iss, nome) => new RegExp(`#define ${nome} "([^"]+)"`).exec(iss)?.[1];
const cartellaAvviatore = (cs) => /#else\s*\r?\n\s*const string NomeCartella = "([^"]+)";/.exec(cs)?.[1];

test('l\'installabile, aggiornando, cambia solo la cartella del programma: la cartella dell\'assistente non si tocca', (t) => {
  const iss = leggiFile(RADICE, 'windows/installer.iss');
  const s = sezioniIss(iss);
  // aggiornando si cancella solo il kit, dentro la cartella del programma
  const daCancellare = s.InstallDelete.map(voceIss);
  assert.deepEqual(daCancellare.map((v) => v.Name), ['{app}\\kit']);
  for (const v of daCancellare) assert.doesNotMatch(v.Name, /localappdata/i);
  // la cartella del programma non è quella dell'assistente
  const setup = Object.fromEntries(s.Setup.filter((r) => r.includes('=')).map((r) => [r.slice(0, r.indexOf('=')).trim(), r.slice(r.indexOf('=') + 1).trim()]));
  assert.match(setup.DefaultDirName, /^\{autopf\}\\/);
  assert.doesNotMatch(setup.DefaultDirName, /localappdata/i);
  // nella cartella dell'assistente va un solo file, l'icona di base, e solo se non c'è (quella scelta nel pannello resta)
  const file = s.Files.map(voceIss);
  const inCasa = file.filter((v) => /\{localappdata\}/i.test(v.DestDir));
  assert.equal(inCasa.length, 1);
  assert.equal(inCasa[0].DestDir, '{localappdata}\\{#AppName}');
  assert.ok(inCasa[0].Flags.split(/\s+/).includes('onlyifdoesntexist'), 'l\'icona della cartella dell\'assistente non si sovrascrive');
  for (const v of file.filter((x) => x !== inCasa[0])) assert.match(v.DestDir, /^\{app\}/);
  // la cartella dell'assistente si cancella solo disinstallando. Inno Setup, installato sopra lo stesso AppId, aggiorna
  // i file del programma e non fa partire il disinstallatore: [UninstallDelete] e [UninstallRun] valgono solo quando
  // la persona disinstalla
  assert.deepEqual(s.UninstallDelete.map(voceIss).map((v) => v.Name), ['{localappdata}\\{#AppName}']);
  for (const sezione of ['InstallDelete', 'Run', 'Code']) {
    for (const riga of s[sezione] ?? []) assert.doesNotMatch(riga, /localappdata/i, `[${sezione}] non tocca la cartella dell'assistente`);
  }
  assert.doesNotMatch(s.Code.join('\n'), /\b(DelTree|DeleteFile|RemoveDir|DelayDeleteFile)\b/, 'il codice dell\'installabile non cancella niente');

  const avviatore = leggiFile(RADICE, 'windows/Launcher.cs');
  assert.equal(cartellaAvviatore(avviatore), definizione(iss, 'AppName'), 'l\'avviatore usa la cartella che l\'installabile lascia stare');
  assert.match(avviatore, /Environment\.GetFolderPath\(Environment\.SpecialFolder\.LocalApplicationData\), NomeCartella\)/);
  // stesso nome e stesso AppId delle versioni di prima: la stessa cartella dell'assistente, ed è un aggiornamento (non
  // una copia accanto)
  for (const versione of VERSIONI) {
    const v = codiceDi(versione);
    if (v.salta) {
      t.diagnostic(`il confronto con la ${versione.nome} non si fa: ${v.salta}`);
      continue;
    }
    const issPrima = leggiFile(v.radice, 'windows/installabile.iss');
    assert.equal(definizione(iss, 'AppName'), definizione(issPrima, 'AppName'), versione.nome);
    assert.equal(definizione(iss, 'AppGuid'), definizione(issPrima, 'AppGuid'), versione.nome);
    assert.equal(cartellaAvviatore(avviatore), cartellaAvviatore(leggiFile(v.radice, 'windows/Avviatore.cs')), versione.nome);
  }
});

test('la chiave che apre le credenziali sta nel profilo di Windows, non nel programma, e non cambia con la versione', (t) => {
  // la cassaforte di adesso: lo stesso pezzo in più di DPAPI delle versioni di prima, per l'utente corrente, lo stesso
  // prefisso
  assert.equal(ENTROPIA, ENTROPIA_DI_PRIMA);
  const cassaforte = leggiFile(RADICE, 'lib/vault.mjs');
  assert.match(cassaforte, /DataProtectionScope\]::CurrentUser/);
  assert.doesNotMatch(cassaforte, /LocalMachine/);
  // l'avviatore (AssistenteAI.exe /cifra e /decifra) usa lo stesso pezzo in più e lo stesso ambito: un sigillo si apre
  // sia con l'avviatore sia con PowerShell, in qualunque versione
  const avviatore = leggiFile(RADICE, 'windows/Launcher.cs');
  assert.equal(/const string Entropia = "([^"]+)";/.exec(avviatore)?.[1], ENTROPIA_DI_PRIMA);
  assert.equal((avviatore.match(/DataProtectionScope\.CurrentUser/g) || []).length, 2, 'Protect e Unprotect, per l\'utente corrente');
  assert.doesNotMatch(avviatore, /DataProtectionScope\.LocalMachine/);

  // gli stessi valori nei file delle versioni di prima, letti dal loro codice e non solo scritti qui
  for (const versione of VERSIONI) {
    const v = codiceDi(versione);
    if (v.salta) {
      t.diagnostic(v.salta);
      continue;
    }
    const cassafortePrima = leggiFile(v.radice, 'lib/cassaforte.mjs');
    assert.equal(/export const ENTROPIA = '([^']+)';/.exec(cassafortePrima)?.[1], ENTROPIA_DI_PRIMA, versione.nome);
    assert.equal(/const PREFISSO = '([^']+)';/.exec(cassaforte)?.[1], /const PREFISSO = '([^']+)';/.exec(cassafortePrima)?.[1], `lo stesso prefisso dei sigilli della ${versione.nome}`);
    assert.equal(/const string Entropia = "([^"]+)";/.exec(leggiFile(v.radice, 'windows/Avviatore.cs'))?.[1], ENTROPIA_DI_PRIMA, versione.nome);
  }
});
