// Il nome del progetto sta in un punto solo, lib/nome.mjs. I documenti non possono leggerlo da lì e lo scrivono per
// esteso: se il nome cambia, la prima prova dice quali testi vanno cambiati insieme. La seconda tiene il nome fuori dal
// resto del codice, che lo prende da lib/nome.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOME } from '../lib/nome.mjs';
import { RADICE } from '../lib/config.mjs';

const leggi = (file) => fs.readFileSync(path.join(RADICE, file), 'utf8');

// i testi che lo ripetono, e dove: il titolo del README è la prima cosa che vede chi arriva, la descrizione di
// package.json è quella che mostrano gli strumenti di Node
const DOVE_STA = {
  'README.md': (testo) => testo.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1].trim() === NOME,
  'CONTRIBUTING.md': (testo) => testo.includes(NOME),
  'THIRD_PARTY_NOTICES.md': (testo) => testo.includes(NOME),
  'docs/GUIDA.md': (testo) => testo.includes(NOME),
  'package.json': (testo) => JSON.parse(testo).description.startsWith(NOME),
};

test('il nome del progetto: i testi fissi usano quello di lib/nome.mjs', () => {
  assert.match(NOME, /^\S(.*\S)?$/, 'un nome, senza spazi in testa o in coda');
  const daCambiare = Object.entries(DOVE_STA).filter(([file, va]) => !va(leggi(file))).map(([file]) => file);
  assert.deepEqual(daCambiare, [], `questi testi non dicono «${NOME}»: si cambiano insieme a lib/nome.mjs`);
});

// il codice dove il nome non va scritto: i moduli, la pagina, e quello che costruisce e apre le app
const CARTELLE_DI_SOLO_CODICE = ['pannello/pubblico', 'windows', 'mac'];
// i dati della persona, quello che scarica e costruisce la build: git li ignora
const FUORI = new Set(['.git', 'node_modules', 'dati', 'dati-vero', 'conferme', 'segreti', 'dist', 'cervello/lavori',
  'mac/cache', 'mac/build', 'mac/build-prova', 'windows/cache', 'windows/build', 'windows/build-prova']);

function codice(relativa = '') {
  const trovati = [];
  for (const voce of fs.readdirSync(path.join(RADICE, relativa), { withFileTypes: true })) {
    const qui = path.posix.join(relativa, voce.name);
    if (FUORI.has(qui)) continue;
    if (voce.isDirectory()) trovati.push(...codice(qui));
    else if (voce.isFile() && (qui.endsWith('.mjs') || CARTELLE_DI_SOLO_CODICE.some((c) => qui.startsWith(`${c}/`)))) trovati.push(qui);
  }
  return trovati;
}

test('il nome del progetto: nel codice si prende da lib/nome.mjs, non si scrive per esteso', () => {
  const file = codice();
  for (const f of ['avvia.mjs', 'lib/config.mjs', 'pannello/pubblico/app.js', 'windows/installabile.iss', 'mac/costruisci.sh']) {
    assert.ok(file.includes(f), `la ricerca guarda anche ${f}`);
  }
  const dove = file.filter((f) => f !== 'lib/nome.mjs' && leggi(f).includes(NOME));
  assert.deepEqual(dove, [], 'qui si importa NOME da lib/nome.mjs');
});
