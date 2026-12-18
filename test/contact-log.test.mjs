// Prove della memoria dei contatti (lib/contact-log.mjs): cosa si ricava dai dati dell'assistente (chi, quando, su cosa, mai
// i testi), come si accumula nel registro a ogni giro, e il passaggio dalla cartella delle versioni di prima.
// Persone inventate.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizzaConfig } from '../lib/config.mjs';
import { apriDati } from '../lib/data.mjs';
import { importaMessaggi, importaRiunioni, importaScheda } from '../lib/sources.mjs';
import { dimenticaPersona } from '../lib/memory.mjs';
import { aggiornaRegistro, aggiungiStorico, leggiRegistro, ricava } from '../lib/contact-log.mjs';
import { cartellaTemporanea } from './helpers.mjs';

const ADESSO = new Date('2026-03-12T10:00:00Z');
// parole che stanno nei testi dei messaggi, nelle bozze, nelle note e nei collegamenti: non devono mai entrare nel registro
const SEGRETI = ['TESTO-DEL-MESSAGGIO', 'BOZZA-DI-RISPOSTA', 'NOTA-DELLA-SCHEDA', 'https://link.esempio.example/segreto'];

/** Una cartella dati dell'assistente con riunioni, messaggi e schede inventati, come li lascia il cervello. */
function datiDiProva(cartella) {
  const dati = apriDati(path.join(cartella, 'dati'));
  importaRiunioni(dati, {
    riunioni: [
      { id: 'evento-globex@calendario.example', titolo: 'Globex call', inizio: '2026-03-12T09:00:00Z', minuti: 30, link: SEGRETI[3], partecipanti: [{ nome: 'Giulia Conti', email: 'giulia.conti@globex.example' }, { nome: 'Marco Ferri', email: 'MARCO.FERRI@globex.example' }, { nome: 'Persona Di Prova', email: 'io@esempio.example' }] },
      { id: 'evento-acme', titolo: 'Acme pilot review', inizio: '2026-03-13T15:00:00Z', minuti: 45, partecipanti: [{ nome: 'Mario Rossi' }, { nome: 'Tom Baker', email: 'tom.baker@acme.example' }] },
      { id: 'evento-senza-persone', titolo: 'Solo io', inizio: '2026-03-12T12:00:00Z', partecipanti: [] },
    ],
  }, ADESSO);
  importaMessaggi(dati, {
    messaggi: [
      { id: 'C1:1700000000.000100', fonte: 'slack', persona: { nome: 'Mario Rossi', email: 'mario.rossi@acme.example' }, dove: '#acme-pilota', ricevuto: '2026-03-12T08:00:00Z', estratto: SEGRETI[0], link: SEGRETI[3], bozza: SEGRETI[1] },
      { id: 'email-77', fonte: 'gmail', persona: { nome: 'Giulia Conti', email: 'giulia.conti@globex.example' }, dove: 'Term sheet markup', oggetto: 'Term sheet markup', ricevuto: '2026-03-11T18:00:00Z', estratto: SEGRETI[0], bozza: SEGRETI[1] },
    ],
  }, ADESSO);
  importaScheda(dati, { nome: 'Chiara Fontana', email: 'chiara.fontana@initech.example', azienda: 'Initech', ruolo: 'CEO', note: SEGRETI[2], contatti: [{ quando: '2026-01-10', fonte: 'riunione', titolo: 'Initech kickoff' }, { quando: '2026-02-01', fonte: 'email', titolo: 'Proposta' }] });
  // una scheda lasciata da una versione di prima: non l'ha preparata il cervello dalle fonti, quindi non conta
  dati.ricordaPersona({ id: 'p_1', nome: 'Paolo Riva', email: 'paolo.riva@umbrella.example', azienda: 'Umbrella', conteggi: [], alias: [], storia: { contatti: [{ quando: '2026-03-01', fonte: 'email', titolo: 'Ordine' }] } });
  return dati;
}

test('cosa si ricava dai dati dell\'assistente: chi, quando, su cosa; mai i testi, le bozze, le note, i collegamenti', (t) => {
  const cartella = cartellaTemporanea(t);
  const dati = datiDiProva(cartella);
  const { interazioni, persone } = ricava({ riunioni: dati.leggiRiunioni(), bozze: dati.leggiBozze(), persone: dati.leggiPersone(), adesso: ADESSO });

  const righe = Object.values(interazioni).sort((a, b) => (a.ts < b.ts ? -1 : 1));
  assert.deepEqual(righe.map((r) => [r.ts.slice(0, 10), r.kind, r.title, r.participants, r.owner_role, r.status]), [
    ['2026-01-10', 'meeting', 'Initech kickoff', ['chiara.fontana@initech.example'], 'other', 'done'],
    ['2026-02-01', 'message', 'Proposta', ['chiara.fontana@initech.example'], 'other', 'done'],
    ['2026-03-11', 'message', 'Term sheet markup', ['giulia.conti@globex.example'], 'other', 'open'],
    ['2026-03-12', 'message', '#acme-pilota', ['mario.rossi@acme.example'], 'other', 'open'],
    ['2026-03-12', 'meeting', 'Globex call', ['giulia.conti@globex.example', 'marco.ferri@globex.example', 'io@esempio.example'], 'attendee', 'done'],
    ['2026-03-13', 'meeting', 'Acme pilot review', ['nome:mario rossi', 'tom.baker@acme.example'], 'attendee', 'open'],
  ]);
  assert.equal(Object.keys(interazioni).every((k) => /^(riunione|messaggio|scheda):[0-9a-f]{16}$/.test(k)), true, 'le chiavi non portano gli id delle fonti');
  assert.deepEqual(persone['chiara.fontana@initech.example'], { nome: 'Chiara Fontana', email: 'chiara.fontana@initech.example', azienda: 'Initech', ruolo: 'CEO' });
  assert.equal(persone['paolo.riva@umbrella.example'], undefined, 'una scheda che non viene dalle fonti non conta');
  const tutto = JSON.stringify({ interazioni, persone });
  for (const segreto of SEGRETI) assert.equal(tutto.includes(segreto), false, segreto);
  assert.equal(tutto.includes('evento-globex'), false);
});

/** Una configurazione in modalità vero nella cartella della prova. */
const configDiProva = (cartella) => normalizzaConfig({ modo: 'vero', pannello: { porta: 0 }, cartellaDati: 'dati', taskManager: { tipo: 'fonti' } }, cartella);
const titoli = (config) => Object.values(leggiRegistro(config).interazioni).map((i) => i.title).sort();

test('il registro si accumula: una riunione che esce dai dati dell\'assistente resta; si scrive solo in memoria/', (t) => {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);
  const dati = datiDiProva(cartella);
  const prima = fs.readdirSync(dati.cartella).sort();
  // l'email, il messaggio e le due riunioni; i contatti della scheda non entrano (ripetono riunioni ed email), la persona sì
  assert.deepEqual(aggiornaRegistro({ config, dati, adesso: ADESSO }), { nuove: 4, interazioni: 4, persone: 6 });
  assert.deepEqual(fs.readdirSync(dati.cartella).sort(), [...prima, 'memoria'].sort(), 'nessun altro file nei dati dell\'assistente');
  const file = path.join(dati.cartella, 'memoria', 'registro.json');
  assert.deepEqual(fs.readdirSync(path.dirname(file)).filter((n) => !n.endsWith('.lock')), ['registro.json']);
  assert.equal(leggiRegistro(config).persone['chiara.fontana@initech.example'].azienda, 'Initech');

  // niente di nuovo: il file non si riscrive
  const scritto = fs.readFileSync(file, 'utf8');
  assert.equal(aggiornaRegistro({ config, dati, adesso: new Date(ADESSO.getTime() + 60000) }).nuove, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), scritto);

  // il giorno dopo le riunioni di ieri non ci sono più nei dati dell'assistente, ne arriva una nuova
  importaRiunioni(dati, { riunioni: [{ id: 'evento-nuovo', titolo: 'Umbrella intro', inizio: '2026-03-14T09:00:00Z', partecipanti: [{ nome: 'Paolo Riva', email: 'paolo.riva@umbrella.example' }] }] }, ADESSO);
  const secondo = aggiornaRegistro({ config, dati, adesso: new Date('2026-03-14T10:00:00Z') });
  assert.deepEqual([secondo.nuove, secondo.interazioni], [1, 5]);
  assert.deepEqual(titoli(config), ['#acme-pilota', 'Acme pilot review', 'Globex call', 'Term sheet markup', 'Umbrella intro']);
  assert.equal(Object.values(leggiRegistro(config).interazioni).find((r) => r.title === 'Acme pilot review').status, 'open', 'lo stato resta quello visto quando la riunione era nei dati');
  const tutto = fs.readFileSync(file, 'utf8');
  for (const segreto of SEGRETI) assert.equal(tutto.includes(segreto), false, segreto);
});

test('chi hai dimenticato non torna nel registro al giro dopo', (t) => {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);
  const dati = datiDiProva(cartella);
  aggiornaRegistro({ config, dati, adesso: ADESSO });
  dimenticaPersona(dati.cartella, 'giulia.conti@globex.example');
  aggiornaRegistro({ config, dati, adesso: ADESSO });
  assert.equal(JSON.stringify(leggiRegistro(config)).includes('giulia.conti'), false);
  assert.ok(titoli(config).includes('Globex call'), 'la riunione resta, con gli altri');
  assert.equal(titoli(config).includes('Term sheet markup'), false, 'un\'email solo sua esce');
});

test('chi aggiorna da una versione di prima: il registro passa nella cartella nuova e le copie di allora si tolgono', (t) => {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);
  const diPrima = path.join(cartella, 'dati', 'sbk-ingresso');
  fs.mkdirSync(diPrima, { recursive: true });
  const vecchio = { interazioni: { 'riunione:0123456789abcdef': { ts: '2026-02-01T09:00:00.000Z', kind: 'meeting', title: 'Globex kickoff', participants: ['giulia.conti@globex.example'], owner_role: 'attendee', status: 'done', canale: 'calendario', minuti: 30 } }, persone: { 'giulia.conti@globex.example': { nome: 'Giulia Conti', email: 'giulia.conti@globex.example', azienda: '', ruolo: '' } } };
  fs.writeFileSync(path.join(diPrima, 'registro.json'), JSON.stringify(vecchio));
  for (const nome of ['contatti.json', 'interazioni.json', 'posta.json', 'calendario.json']) fs.writeFileSync(path.join(diPrima, nome), '{"righe":[]}');

  assert.deepEqual(titoli(config), ['Globex kickoff']);
  assert.equal(fs.existsSync(diPrima), false);
  assert.deepEqual(fs.readdirSync(path.join(cartella, 'dati', 'memoria')), ['registro.json']);
  const esito = aggiungiStorico({ config, adesso: ADESSO, json: { riunioni: [{ id: 'r-2', titolo: 'Globex review', inizio: '2026-03-01T09:00:00Z', partecipanti: [{ nome: 'Giulia Conti', email: 'giulia.conti@globex.example' }] }] } });
  assert.deepEqual([esito.nuove, esito.interazioni, esito.persone], [1, 2, 1], 'si somma a quello che c\'era');
});
