// Prove del giro proattivo, sui dati di esempio dell'assistente e con un orologio che si sposta a mano. I passi della
// modalità vero (PR, cartelle di lavoro, ordini per il cervello, memoria dei contatti) sono anche in real.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { apriDati } from '../lib/data.mjs';
import { importaRiunioni } from '../lib/sources.mjs';
import { creaGiro } from '../lib/cycle.mjs';
import { leggiRegistro } from '../lib/contact-log.mjs';
import { cartellaTemporanea, configDiProva, orologioFinto, riempiDiEsempi } from './helpers.mjs';

function prepara(t, extra = {}) {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella, extra);
  const orologio = orologioFinto();
  if (config.modo === 'esempio') riempiDiEsempi(config, orologio);
  const dati = apriDati(config.cartellaDati, { orologio });
  const giro = creaGiro({ config, dati, orologio });
  return { config, orologio, dati, giro };
}

test('un giro fa l\'elenco dei task, tiene le riunioni di adesso e scrive com\'è andato', async (t) => {
  const { dati, giro } = prepara(t);
  const esito = await giro.gira();
  assert.equal(esito.esito, 'ok');
  assert.deepEqual(esito.errori, []);

  const task = dati.leggiTask();
  assert.deepEqual(task.map((x) => [x.id, x.codice, x.stato]), [['man_ES-12', 'ES-12', 'in corso'], ['man_ES-18', 'ES-18', 'da fare']]);
  assert.ok(task.every((x) => x.scopo && x.metodo && x.tipoEtichetta === 'Task manager'));

  // quello che c'era resta: il giro non tocca bozze, domande, riassunto e chat
  assert.equal(dati.leggiRiunioni().length, 3);
  assert.equal(dati.leggiBozze().length, 4);
  assert.equal(dati.leggiDecisioni().length, 1);
  assert.equal(dati.leggiGiorno().giorno.data, '2026-03-12');
  assert.equal(dati.chat().length, 2);
  const stato = dati.leggiStato();
  assert.deepEqual([stato.giro.numero, stato.giro.esito, stato.giro.inCorso], [1, 'ok', false]);
});

test('il secondo giro non rifà niente e non aggiunge righe in chat', async (t) => {
  const { dati, giro } = prepara(t);
  await giro.gira();
  const prima = [dati.leggiBozze(), dati.leggiDecisioni(), dati.chat(), dati.leggiRiunioni()];
  await giro.gira();
  assert.deepEqual([dati.leggiBozze(), dati.leggiDecisioni(), dati.chat(), dati.leggiRiunioni()], prima);
  assert.equal(dati.leggiStato().giro.numero, 2);
});

test('le riunioni finite da più di un\'ora escono; quelle in corso e appena finite restano', async (t) => {
  const { dati, giro, orologio } = prepara(t);
  const titoli = () => dati.leggiRiunioni().map((r) => r.titolo);
  orologio.avanti(85); // la prima è finita da 43 minuti, la seconda è in corso
  await giro.gira();
  assert.equal(titoli().length, 3);
  orologio.avanti(120); // tutte e due finite da più di un'ora: resta quella di domani
  await giro.gira();
  assert.deepEqual(titoli(), ['Punto sul rollout Initech']);
});

test('quello che la persona segna a mano vince: punto scritto e task fatto', async (t) => {
  const { dati, giro } = prepara(t);
  await giro.gira();
  dati.mettiPunto('man_ES-18', 'Scaletta scritta, manca la prima stesura.');
  dati.segnaTask('man_ES-12', true);
  giro.ricalcolaTask();

  const task = dati.leggiTask();
  const guida = task.find((x) => x.id === 'man_ES-18');
  assert.equal(guida.punto.testo, 'Scaletta scritta, manca la prima stesura.');
  assert.equal(guida.stato, 'in corso');
  assert.equal(task.at(-1).id, 'man_ES-12', 'i task fatti vanno in fondo');
  assert.equal(task.at(-1).stato, 'fatto');

  dati.segnaTask('man_ES-12', false);
  giro.ricalcolaTask();
  assert.equal(dati.leggiTask().find((x) => x.id === 'man_ES-12').stato, 'in corso');
});

test('se il task manager non risponde il giro lo dice e tiene i task di prima', async (t) => {
  const { config, dati, giro } = prepara(t);
  await giro.gira();
  const file = config.taskManager.file;
  config.taskManager.file = `${file}.non-c-e`;
  const esito = await giro.gira();
  assert.equal(esito.esito, 'parziale', 'gli altri passi vanno avanti');
  assert.equal(esito.errori.length, 1);
  assert.match(esito.errori[0], /^task manager: Non riesco a leggere i task del task manager/);
  assert.equal(dati.leggiTask().length, 2, 'i task non spariscono');
  config.taskManager.file = file;
  assert.equal((await giro.gira()).esito, 'ok');
});

test('un passo che fallisce non ferma gli altri, e i dettagli di un errore inatteso non escono', async (t) => {
  const { dati, giro } = prepara(t);
  const vera = dati.leggiRiunioni;
  dati.leggiRiunioni = () => {
    throw new Error('guasto qualunque con dettagli interni');
  };
  const esito = await giro.gira();
  dati.leggiRiunioni = vera;
  assert.equal(esito.esito, 'parziale');
  assert.deepEqual(esito.errori, ['riunioni: Errore inatteso.']);
  assert.equal(dati.leggiTask().length, 2);
});

test('due giri lanciati insieme non si accavallano', async (t) => {
  const { dati, giro } = prepara(t);
  const [uno, due] = await Promise.all([giro.gira(), giro.gira()]);
  assert.ok(uno.saltato || due.saltato);
  assert.equal(dati.leggiStato().giro.numero, 1);
});

test('in modalità vero una riunione finita resta nella memoria dei contatti anche quando esce dal pannello', async (t) => {
  const { config, dati, giro, orologio } = prepara(t, { modo: 'vero', taskManager: { tipo: 'nessuno' } });
  importaRiunioni(dati, { riunioni: [{ id: 'ev-1', titolo: 'Call con Globex', inizio: '2026-03-12T09:10:00Z', minuti: 30, partecipanti: [{ nome: 'Giulia Conti', email: 'giulia.conti@globex.example' }] }] }, orologio());
  orologio.avanti(180);
  const esito = await giro.gira();
  assert.equal(esito.esito, 'ok', JSON.stringify(esito.errori));
  assert.deepEqual(dati.leggiRiunioni(), []);
  const registro = leggiRegistro(config);
  assert.deepEqual(Object.values(registro.interazioni).map((i) => [i.title, i.participants, i.status]), [['Call con Globex', ['giulia.conti@globex.example'], 'done']]);
});
