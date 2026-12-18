// Prove dei dati di esempio (example/): la forma, le due lingue, quando si rifanno, e che dentro non ci sia niente di vero.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mettiDaParte, preparaEsempio } from '../start.mjs';
import { creaMondo } from '../example/world.mjs';
import { prepara, pronto } from '../example/prepare.mjs';
import { cercaDocumenti } from '../lib/incoming/inbox.mjs';
import { normalizzaConfig } from '../lib/config.mjs';
import { apriDati } from '../lib/data.mjs';
import { dimenticaPersona, memoriaPerLaPagina } from '../lib/memory.mjs';
import { cartellaTemporanea, codiciNostriIn, nomiNostriIn } from './helpers.mjs';

const ADESSO = new Date(2026, 2, 12, 10, 0);

test('il mondo di esempio: persone inventate, indirizzi .example, riunioni sempre fra poco', () => {
  for (const lingua of ['it', 'en']) {
    const mondo = creaMondo({ adesso: ADESSO, lingua });
    const testo = JSON.stringify(mondo);
    const indirizzi = testo.match(/[\w.+-]+@[\w.-]+/g);
    assert.ok(indirizzi.length > 20);
    assert.deepEqual(indirizzi.filter((i) => !i.endsWith('.example')), []);
    assert.deepEqual([...testo.matchAll(/https?:\/\/([^/"]+)/g)].map((m) => m[1]).filter((h) => !h.endsWith('.example')), []);
    assert.deepEqual([nomiNostriIn(testo), codiciNostriIn(testo)], [[], []]);
    assert.equal(mondo.schede.length, 16);
    const fra = mondo.riunioni.map((r) => (Date.parse(r.inizio) - ADESSO.getTime()) / 60000);
    assert.ok(fra[0] > 0 && fra[0] < 30 && fra[1] > fra[0] && fra[1] < 120, JSON.stringify(fra));
  }
});

test('italiano e inglese hanno le stesse cose, con testi diversi', () => {
  const [it, en] = ['it', 'en'].map((lingua) => creaMondo({ adesso: ADESSO, lingua }));
  const forma = (v) => (Array.isArray(v) ? v.map(forma) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, forma(x)])) : typeof v);
  assert.deepEqual(forma(it), forma(en));
  for (const dove of ['giorno', 'schede', 'messaggi', 'decisione', 'documenti', 'chat']) assert.notDeepEqual(it[dove], en[dove], dove);
});

test('i dati scritti si leggono dalle pagine: persone, riunioni, bozze, memoria, documenti', (t) => {
  const cartellaDati = cartellaTemporanea(t);
  prepara({ cartellaDati, adesso: ADESSO, lingua: 'it' });
  const dati = apriDati(cartellaDati, { orologio: () => ADESSO });
  assert.equal(Object.keys(dati.leggiPersone()).length, 16);
  assert.deepEqual(dati.leggiRiunioni().map((r) => Boolean(r.brief)), [true, true, false]);
  assert.deepEqual(dati.leggiBozze().map((b) => b.stato), Array(4).fill('pronta'));
  assert.equal(dati.leggiDecisioni().filter((d) => d.stato === 'aperta').length, 1);
  // ogni messaggio in chat porta a una cosa che c'è
  const ids = { bozza: dati.leggiBozze().map((b) => b.id), riunione: dati.leggiRiunioni().map((r) => r.id) };
  assert.deepEqual(dati.chat().map((m) => ids[m.rif?.tipo]?.includes(m.rif.id)), [true, true]);
  const memoria = memoriaPerLaPagina(cartellaDati);
  assert.equal(memoria.vuota, false);
  assert.ok(memoria.personeTotali >= 16 && memoria.argomentiTotali > 0);
  assert.ok(cercaDocumenti(cartellaDati, 'acme').length > 0);
});

test('si rifanno quando cambia il giorno, la lingua, o quando le riunioni di oggi sono finite; quello che hai tolto resta tolto', (t) => {
  const cartellaDati = cartellaTemporanea(t);
  const si = (adesso, lingua = 'it') => pronto({ cartellaDati, adesso, lingua });
  assert.equal(si(ADESSO), false);
  prepara({ cartellaDati, adesso: ADESSO, lingua: 'it' });
  assert.equal(si(ADESSO), true);
  assert.equal(si(ADESSO, 'en'), false);
  assert.equal(si(new Date(ADESSO.getTime() + 5 * 3600000)), false);
  assert.equal(si(new Date(ADESSO.getTime() + 86400000)), false);

  const dati = apriDati(cartellaDati, { orologio: () => ADESSO });
  dimenticaPersona(cartellaDati, 'mario.rossi@acme.example');
  dati.azioneBozza(dati.leggiBozze()[0].id, 'scarta');
  prepara({ cartellaDati, adesso: new Date(ADESSO.getTime() + 3600000), lingua: 'it' });
  assert.equal(dati.leggiPersone()['mario rossi'], undefined);
  assert.equal(memoriaPerLaPagina(cartellaDati).persone.some((p) => p.nome === 'Mario Rossi'), false);
  assert.equal(dati.leggiBozze()[0].stato, 'scartata');
});

test('in modalità vero i dati di esempio non si scrivono mai', async (t) => {
  const cartella = cartellaTemporanea(t);
  const vero = normalizzaConfig({ modo: 'vero', cartellaDati: 'dati', taskManager: { tipo: 'fonti' } }, cartella);
  await preparaEsempio(vero, { adesso: ADESSO });
  await preparaEsempio(vero, { adesso: ADESSO, forza: true });
  assert.equal(fs.existsSync(path.join(cartella, 'dati')), false);
  const esempio = normalizzaConfig({ cartellaDati: 'dati' }, cartella);
  await preparaEsempio(esempio, { adesso: ADESSO });
  assert.ok(fs.existsSync(path.join(cartella, 'dati', 'esempio.json')));
});

test('«--da-capo» sposta lo stato, anche il file che scriveva una versione di prima; il resto resta dov\'è', (t) => {
  const dati = cartellaTemporanea(t);
  for (const nome of ['chat.jsonl', 'raffreddamento.json', 'persone.json', '.token']) fs.writeFileSync(path.join(dati, nome), 'x');
  const dove = mettiDaParte(dati);
  assert.deepEqual(fs.readdirSync(dove).sort(), ['chat.jsonl', 'persone.json', 'raffreddamento.json']);
  assert.deepEqual(fs.readdirSync(dati).sort(), ['.token', 'vecchi']);
  assert.equal(mettiDaParte(dati), null, 'la seconda volta non c\'è niente da spostare');
});
