// Niente di nostro nel codice (fetta 6 del piano, «il kit per chiunque»): i nomi e le porte di questa macchina stanno
// nella configurazione della persona, mai nei file del progetto. Si guardano tutti i file che vanno in git, tranne le
// prove e i documenti; restano fuori i file della persona che git ignora (configurazioni, dati, chiavi).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RADICE } from '../lib/config.mjs';
import { ELENCO_VIETATO, FILE_PAROLE_VIETATE, codiciNostriIn, nomiNostriIn } from './aiuti.mjs';

// le cartelle che non sono codice del kit: le prove, i documenti, i dati e gli appunti della persona
const CARTELLE_FUORI = new Set(['.git', 'node_modules', 'prove', 'docs', 'dati', 'dati-vero', 'conferme', 'segreti', '.venv', '__pycache__', '.sbk-data', 'dist']);
// e quello che la costruzione dell'app per Mac scarica e prepara (git li ignora): Node, il Python di SBK con i suoi
// pacchetti, l'app costruita
const PERCORSI_FUORI = new Set([path.join('cervello', 'lavori'), path.join('mac', 'cache'), path.join('mac', 'build'), path.join('mac', 'build-prova')]);
// i file della persona, che git ignora
const FILE_FUORI = /^(config\.json|config\.vero\.json(\..*)?|organizzazione\.json|.*\.env|\.env(\..*)?|.*\.log|.*\.md)$/;
const CODICE = /\.(mjs|js|cjs|json|py|ps1|sh|cmd|css|html|toml|yml|yaml|txt)$|^Dockerfile/;

/** I file di codice del progetto, con il percorso relativo alla radice. */
function fileDelKit(cartella = RADICE, relativa = '') {
  const trovati = [];
  for (const voce of fs.readdirSync(cartella, { withFileTypes: true })) {
    const qui = path.join(relativa, voce.name);
    if (voce.isDirectory()) {
      if (CARTELLE_FUORI.has(voce.name) || PERCORSI_FUORI.has(qui)) continue;
      trovati.push(...fileDelKit(path.join(cartella, voce.name), qui));
    } else if (voce.isFile() && !FILE_FUORI.test(voce.name) && CODICE.test(voce.name)) {
      trovati.push(qui);
    }
  }
  return trovati;
}

// per i nomi di persone e aziende vere si guarda tutto quello che va in git, anche le prove, i documenti e i testi:
// restano fuori solo i dati e i file della persona (che git ignora) e quello che la costruzione scarica
const CARTELLE_DELLA_PERSONA = new Set([...CARTELLE_FUORI].filter((c) => c !== 'prove' && c !== 'docs'));
const FILE_DELLA_PERSONA = /^(config\.json|config\.vero\.json(\..*)?|organizzazione\.json|.*\.env|\.env(\..*)?|.*\.log)$/;

/** Tutti i file di testo del progetto (codice, prove, documenti), con il percorso relativo alla radice. */
function tuttiIFile(cartella = RADICE, relativa = '') {
  const trovati = [];
  for (const voce of fs.readdirSync(cartella, { withFileTypes: true })) {
    const qui = path.join(relativa, voce.name);
    // in un worktree «.git» è un file con il percorso della cartella di git: non è del progetto
    if (voce.name === '.git') continue;
    if (voce.isDirectory()) {
      if (CARTELLE_DELLA_PERSONA.has(voce.name) || PERCORSI_FUORI.has(qui)) continue;
      trovati.push(...tuttiIFile(path.join(cartella, voce.name), qui));
    } else if (voce.isFile() && !FILE_DELLA_PERSONA.test(voce.name) && !fs.readFileSync(path.join(cartella, voce.name)).includes(0)) {
      trovati.push(qui);
    }
  }
  return trovati;
}

test('niente di nostro nel codice: la porta dell\'altro assistente di questa macchina sta solo nella configurazione', () => {
  const file = fileDelKit();
  assert.ok(file.includes('jarvis.mjs') && file.includes(path.join('lib', 'config.mjs')) && file.includes('config.vero.esempio.json'), 'la ricerca guarda il codice');
  // la porta si scrive per pezzi, così questa prova non trova sé stessa
  const porta = new RegExp(`(?<![0-9])${49}${77}(?![0-9])`);
  const dove = file.filter((f) => porta.test(fs.readFileSync(path.join(RADICE, f), 'utf8')));
  assert.deepEqual(dove, [], 'va in «protetti.porte» della configurazione di quella macchina');
});

// l'elenco delle parole vietate non si pubblica: senza, queste due prove si saltano
const senzaElenco = ELENCO_VIETATO ? false : 'serve prove/parole-vietate.txt, che non si pubblica';
const ELENCO = path.relative(RADICE, FILE_PAROLE_VIETATE);

test('niente nomi di persone o di aziende vere, in nessun file: codice, prove, documenti', { skip: senzaElenco }, () => {
  const file = tuttiIFile();
  assert.ok(file.includes('README.md') && file.includes(path.join('prove', 'kit.test.mjs')) && file.some((f) => f.startsWith(`docs${path.sep}`)), 'la ricerca guarda anche prove e documenti');
  const dove = [];
  for (const f of file.filter((f) => f !== ELENCO)) {
    fs.readFileSync(path.join(RADICE, f), 'utf8').split('\n').forEach((riga, i) => {
      // unica eccezione: le righe di copyright delle licenze di altri, che si riportano come sono
      if (f === 'THIRD_PARTY_NOTICES.md' && /^Copyright \(c\) /.test(riga)) return;
      if (nomiNostriIn(riga).length) dove.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(dove, [], 'nomi generici (Mario, Anna, Acme…) al posto di quelli veri');
});

test('il marchio che firma il progetto passa solo come nome: nei crediti sì, in un indirizzo di posta o in un dominio no', { skip: senzaElenco }, () => {
  // il nome viene dall'elenco, così questa prova non lo scrive
  assert.ok(ELENCO_VIETATO.marchi.size > 0, 'l\'elenco ha il marchio');
  for (const marchio of ELENCO_VIETATO.marchi) {
    const minuscolo = marchio.toLowerCase();
    for (const ok of [`Copyright (c) 2026 ${marchio}`, `**SBK Assistant by ${marchio}.** A local`, `"author": "${marchio}",`,
      `AppPublisher=${marchio}`, `SBK Assistant di ${marchio}, a codice aperto`, `<string>di ${marchio} · Copyright</string>`]) {
      assert.deepEqual(nomiNostriIn(ok), [], ok);
    }
    for (const no of [minuscolo, marchio.toUpperCase(), `info@${minuscolo}.com`, `nome.cognome@${marchio}.com`, `${minuscolo}.com`,
      `${marchio}.com`, `www.${marchio}.it`, `https://${minuscolo}.com/chi-siamo`, `${marchio}@gmail.com`, `mailto:${marchio}@x.it`,
      `${marchio}_bot`, `team-${marchio}`, `C:\\Users\\${marchio}`, `/home/${marchio}/x`, `${marchio}/sbk`]) {
      assert.deepEqual(nomiNostriIn(no), [minuscolo], no);
    }
  }
});

test('niente codici dei task interni né nomi dei rami che li portano, in nessun file: codice, prove, documenti', { skip: senzaElenco }, () => {
  const file = tuttiIFile();
  assert.ok(file.includes('README.md') && file.includes(path.join('prove', 'kit.test.mjs')), 'la ricerca guarda anche prove e documenti');
  const dove = [];
  for (const f of file.filter((f) => f !== ELENCO)) {
    fs.readFileSync(path.join(RADICE, f), 'utf8').split('\n').forEach((riga, i) => {
      if (codiciNostriIn(riga).length) dove.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(dove, [], 'negli esempi un task manager inventato: ACME-12');
});
