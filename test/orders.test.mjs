// Prove dell'esecutore degli ordini: cosa capisce di un messaggio e cosa fa, sui dati di esempio dell'assistente.

import test from 'node:test';
import assert from 'node:assert/strict';
import { apriDati } from '../lib/data.mjs';
import { creaGiro } from '../lib/cycle.mjs';
import { creaEsecutore, interpreta } from '../lib/orders.mjs';
import { cartellaTemporanea, configDiProva, orologioFinto, riempiDiEsempi } from './helpers.mjs';

const SERVE_IL_CERVELLO = 'Per questo serve il cervello acceso: le risposte le cerca lui nelle fonti. Adesso è spento.';

function prepara(t, { esempio = true } = {}) {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);
  const orologio = orologioFinto();
  if (esempio) riempiDiEsempi(config, orologio);
  const dati = apriDati(config.cartellaDati, { orologio });
  const giro = creaGiro({ config, dati, orologio });
  const esecutore = creaEsecutore({ config, dati, giro, orologio });
  /** Scrive un messaggio come farebbe il pannello, lo fa eseguire e restituisce la risposta dell'assistente. */
  async function chiedi(testo) {
    const ordine = dati.creaOrdine({ tipo: 'testo', testo });
    await esecutore.esegui();
    return { risposta: dati.chat().filter((m) => m.ordine === ordine.id && m.da === 'jarvis').at(-1), ordine: dati.ordiniAperti().find((o) => o.id === ordine.id) };
  }
  return { config, orologio, dati, giro, esecutore, chiedi };
}

test('interpreta: poche forme note, tutto il resto è una domanda', () => {
  assert.deepEqual(interpreta('chi è Mario Rossi?'), { cosa: 'persona', argomento: 'Mario Rossi' });
  assert.deepEqual(interpreta('  Chi è   mario rossi '), { cosa: 'persona', argomento: 'mario rossi' });
  assert.deepEqual(interpreta('scheda di Giulia Conti'), { cosa: 'persona', argomento: 'Giulia Conti' });
  assert.deepEqual(interpreta('who is Paolo Riva'), { cosa: 'persona', argomento: 'Paolo Riva' });
  assert.deepEqual(interpreta('bozza per Lucia Bianchi'), { cosa: 'bozza', argomento: 'Lucia Bianchi' });
  assert.deepEqual(interpreta('preparami una bozza per Lucia Bianchi'), { cosa: 'bozza', argomento: 'Lucia Bianchi' });
  assert.deepEqual(interpreta('brief'), { cosa: 'giorno' });
  assert.deepEqual(interpreta('cosa c\'è oggi?'), { cosa: 'giorno' });
  assert.deepEqual(interpreta('giro'), { cosa: 'giro' });
  assert.deepEqual(interpreta('chi sa cosa su Acme pilot?'), { cosa: 'chisa', argomento: 'Acme pilot' });
  assert.deepEqual(interpreta('Chi ne sa qualcosa del contratto Globex'), { cosa: 'chisa', argomento: 'contratto Globex' });
  assert.deepEqual(interpreta('who knows about pricing'), { cosa: 'chisa', argomento: 'pricing' });
  assert.equal(interpreta('chi sa cosa fare domani').cosa, 'domanda', 'senza «su» o «di» resta una domanda');
  // le preposizioni intere, anche con l'apostrofo; «cosa» o «qualcosa» obbligatorio; «about» in inglese
  assert.deepEqual(interpreta('chi sa cosa sulla fatturazione?'), { cosa: 'chisa', argomento: 'fatturazione' });
  assert.deepEqual(interpreta('chi sa qualcosa sull\'onboarding'), { cosa: 'chisa', argomento: 'onboarding' });
  assert.deepEqual(interpreta('chi sa cosa dell’offerta Acme ?'), { cosa: 'chisa', argomento: 'offerta Acme' });
  assert.deepEqual(interpreta('chi sa cosa sul Q3'), { cosa: 'chisa', argomento: 'Q3' });
  for (const domanda of ['chi sa dirmi quando parte il treno?', 'chi sa di cosa parliamo domani', 'chi sa suonare il piano', 'who knows why the build is red?']) {
    assert.equal(interpreta(domanda).cosa, 'domanda', domanda);
  }
  assert.deepEqual(interpreta('aiuto'), { cosa: 'aiuto' });
  assert.deepEqual(interpreta('What did we agree with Acme on the pilot?'), { cosa: 'domanda', argomento: 'What did we agree with Acme on the pilot?' });
  // un testo che prova a sembrare un comando resta una domanda: non c'è niente da eseguire
  assert.equal(interpreta('giro; rm -rf /').cosa, 'domanda');
  assert.equal(interpreta('--help').cosa, 'domanda');
});

test('«chi è …» a cervello spento: la scheda già preparata, per nome o per email, con il collegamento alla persona', async (t) => {
  const { chiedi, dati } = prepara(t);
  const { risposta } = await chiedi('chi è mario rossi?');
  assert.equal(risposta.testo, 'Mario Rossi, Acme. Ultimo contatto 2 giorni fa.');
  assert.deepEqual(risposta.rif, { tipo: 'persona', id: 'Mario Rossi' });
  assert.match((await chiedi('chi è giulia.conti@globex.example')).risposta.testo, /^Giulia Conti, Globex\. Ultimo contatto ieri\.$/);
  // chi non ha ancora una scheda la cerca il cervello
  assert.equal((await chiedi('chi è Nessuno Qualunque')).risposta.testo, SERVE_IL_CERVELLO);
  assert.equal(dati.ordiniAperti().length, 0);
});

test('una domanda libera a cervello spento: quello che c\'è già sul computer, con le fonti', async (t) => {
  const { chiedi } = prepara(t);
  const { risposta } = await chiedi('Cosa abbiamo deciso sul pilota Acme?');
  assert.match(risposta.testo, /^Ecco cosa ho trovato nella tua conoscenza/);
  assert.match(risposta.testo, /Un pilota di sei settimane su due sedi/);
  assert.ok(risposta.fonti.length >= 1);
  assert.equal((await chiedi('zzz')).risposta.testo, SERVE_IL_CERVELLO);
});

test('«bozza per …»: se c\'è già la mostra; una nuova la scrive il cervello', async (t) => {
  const { chiedi, dati } = prepara(t);
  const gia = await chiedi('bozza per giulia conti');
  assert.equal(gia.risposta.testo, 'C\'è già una bozza per Giulia Conti in Da rispondere.');
  assert.deepEqual(gia.risposta.rif, { tipo: 'bozza', id: dati.leggiBozze()[0].id });
  assert.equal((await chiedi('bozza per Chiara Fontana')).risposta.testo, SERVE_IL_CERVELLO);
  assert.equal(dati.leggiBozze().length, 4, 'nessuna bozza nuova');
});

test('a cervello acceso persone, bozze e domande vanno a lui; brief e giro no', async (t) => {
  const { chiedi, dati } = prepara(t);
  dati.scriviCervello(process.pid);
  for (const testo of ['chi è Mario Rossi', 'bozza per Chiara Fontana', 'cosa resta aperto con Globex?']) {
    const { risposta, ordine } = await chiedi(testo);
    assert.equal(risposta, undefined, testo);
    assert.deepEqual([ordine.stato, ordine.per], ['nuovo', 'cervello'], testo);
  }
  assert.match((await chiedi('brief')).risposta.testo, /^Globex ha rimandato il term sheet/);
});

test('la risposta a una domanda del cervello va al cervello, anche se è spento', async (t) => {
  const { dati, esecutore } = prepara(t);
  const decisione = dati.leggiDecisioni()[0];
  // come fa il pannello: prima registra la risposta, poi scrive l'ordine
  dati.rispondiDecisione(decisione.id, 'si');
  dati.creaOrdine({ tipo: 'decisione', decisione: { id: decisione.id, risposta: 'si' } });
  await esecutore.esegui();
  assert.equal(dati.chat().at(-1).testo, 'Risposta registrata: il cervello la legge appena si riaccende.');
  assert.equal(dati.ordiniPerCervello({ tutti: true }).length, 1);
});

test('brief, giro e aiuto', async (t) => {
  const { chiedi } = prepara(t);
  const brief = await chiedi('brief');
  assert.match(brief.risposta.testo, /^Globex ha rimandato il term sheet/);
  assert.equal(brief.risposta.rif.tipo, 'giorno');
  assert.equal((await chiedi('giro')).risposta.testo, 'Giro fatto: è tutto aggiornato.');
  const aiuto = await chiedi('aiuto');
  assert.match(aiuto.risposta.testo, /chi è <nome>/);
  assert.match(aiuto.risposta.testo, /chi sa cosa su <argomento>/);
});

test('senza il riassunto del giorno lo dice, e dice chi lo prepara', async (t) => {
  const { chiedi } = prepara(t, { esempio: false });
  assert.equal((await chiedi('brief')).risposta.testo, 'Il riassunto di oggi non c\'è ancora: lo prepara il cervello alla prima lettura delle fonti.');
});

test('un ordine che non riesce resta bloccato con il motivo, e quello dopo va avanti', async (t) => {
  const { dati, giro, esecutore } = prepara(t);
  const vero = giro.gira;
  giro.gira = async () => {
    throw new Error('guasto qualunque con dettagli interni');
  };
  dati.creaOrdine({ tipo: 'testo', testo: 'giro' });
  await esecutore.esegui();
  assert.equal(dati.chat().at(-1).testo, 'Non ci sono riuscito: Errore inatteso.');
  assert.equal(dati.ordiniAperti().length, 0, 'un ordine bloccato è chiuso: non si riprova da solo');
  giro.gira = vero;
  dati.creaOrdine({ tipo: 'testo', testo: 'giro' });
  await esecutore.esegui();
  assert.match(dati.chat().at(-1).testo, /^Giro fatto/);
});

test('gli ordini si eseguono uno alla volta, in ordine di arrivo, e uno solo per volta li prende', async (t) => {
  const { dati, esecutore, orologio } = prepara(t);
  const prima = dati.chat().length;
  dati.creaOrdine({ tipo: 'testo', testo: 'chi è Mario Rossi' });
  orologio.avanti(1);
  dati.creaOrdine({ tipo: 'testo', testo: 'chi è Giulia Conti' });
  const [uno, due] = await Promise.all([esecutore.esegui(), esecutore.esegui()]);
  assert.equal(uno + due, 2);
  const risposte = dati.chat().slice(prima).filter((m) => m.da === 'jarvis').map((m) => m.testo.split(',')[0]);
  assert.deepEqual(risposte, ['Mario Rossi', 'Giulia Conti']);
});

test('«chi sa cosa su …» risponde l\'assistente da solo, dalle riunioni e dai messaggi che ha visto (titoli e partecipanti)', async (t) => {
  const { chiedi, dati } = prepara(t, { esempio: false });
  dati.salvaRiunioni([{ id: 'cal_1', titolo: 'Acme pilot review', inizio: '2026-03-11T10:00:00.000Z', minuti: 30, partecipanti: [
    { nome: 'Mario Rossi', email: 'mario.rossi@acme.example' }, { nome: 'Tom Baker', email: 'tom.baker@acme.example' },
  ] }]);
  const { risposta, ordine } = await chiedi('chi sa cosa su Acme pilot?');
  assert.equal(risposta.testo, 'Su «Acme pilot», da 1 riunione o messaggio che ho visto: Mario Rossi, 1 volta, l\'ultima ieri («Acme pilot review»); ' +
    'Tom Baker, 1 volta, l\'ultima ieri («Acme pilot review»). Sono titoli e partecipanti, non i testi.');
  assert.equal(ordine, undefined, 'l\'ordine è chiuso');
  assert.equal((await chiedi('chi sa qualcosa di Initech zzz')).risposta.testo, 'Nelle riunioni e nei messaggi che ho visto non c\'è niente su «Initech zzz». Per cercarlo nelle fonti serve il cervello acceso.');
});

test('«chi sa cosa su …» con il cervello acceso: se trova qualcuno risponde l\'assistente, se no la frase va al cervello', async (t) => {
  const { chiedi, dati } = prepara(t, { esempio: false });
  dati.salvaRiunioni([{ id: 'cal_1', titolo: 'Acme pilot review', inizio: '2026-03-11T10:00:00.000Z', minuti: 30, partecipanti: [{ nome: 'Mario Rossi', email: 'mario.rossi@acme.example' }] }]);
  dati.scriviCervello(process.pid);
  const trovato = await chiedi('chi sa cosa su Acme pilot?');
  assert.match(trovato.risposta.testo, /^Su «Acme pilot», da 1 riunione o messaggio/);
  const perIlCervello = await chiedi('chi sa cosa su Initech?');
  assert.equal(perIlCervello.risposta, undefined, 'l\'assistente non risponde');
  assert.deepEqual([perIlCervello.ordine.stato, perIlCervello.ordine.per], ['nuovo', 'cervello']);
});
