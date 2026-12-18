// La prova d'insieme: tutto acceso davvero, dall'inizio alla fine, con i dati di esempio. I dati nascono in una cartella
// temporanea, la porta la sceglie il sistema: nessun browser, nessuna sessione di Claude Code, niente fuori da lì.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { avvia, preparaEsempio } from '../start.mjs';
import { cartellaTemporanea, configDiProva } from './helpers.mjs';

test('dall\'inizio alla fine: l\'esempio è pronto, la persona chiede e decide, niente parte da solo', async (t) => {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);

  // i dati di esempio: generati adesso, così le riunioni sono a 12 e a 50 minuti da ora
  assert.equal(await preparaEsempio(config), true);
  assert.equal(await preparaEsempio(config), false, 'se sono di oggi non si rigenerano');

  const righe = [];
  const acceso = await avvia({ config, scrivi: (riga) => righe.push(riga) });
  t.after(() => acceso.ferma());

  function chiedi(percorso, corpo) {
    const dato = corpo === undefined ? null : JSON.stringify(corpo);
    const intestazioni = { Host: `127.0.0.1:${acceso.porta}`, 'X-Jarvis-Token': acceso.token };
    if (dato !== null) Object.assign(intestazioni, { Origin: acceso.indirizzo, 'Content-Type': 'application/json' });
    return new Promise((resolve, reject) => {
      const richiesta = http.request({ host: '127.0.0.1', port: acceso.porta, path: percorso, method: dato === null ? 'GET' : 'POST', headers: intestazioni }, (risposta) => {
        const pezzi = [];
        risposta.on('data', (p) => pezzi.push(p));
        risposta.on('end', () => resolve({ codice: risposta.statusCode, json: JSON.parse(Buffer.concat(pezzi).toString('utf8')) }));
      });
      richiesta.on('error', reject);
      if (dato !== null) richiesta.write(dato);
      richiesta.end();
    });
  }
  const tutto = async () => (await chiedi('/api/tutto')).json;

  // 1. il primo giro, da solo
  const esito = await acceso.giraOra();
  assert.equal(esito.esito, 'ok', esito.errori.join('; '));
  assert.match(righe.at(-1), /^\[giro \d\d:\d\d\] ok$/);

  let s = await tutto();
  assert.equal(s.modo, 'esempio');
  assert.equal(s.giro.esito, 'ok');
  assert.ok(s.giro.prossimo, 'il prossimo giro è programmato');
  assert.ok(s.giorno.sintesi.length > 40);
  assert.ok(s.giorno.sezioni.some((x) => x.chiave === 'urgente' && x.voci.length >= 1));

  // chi aspetta una risposta ha già la bozza, con chi è la persona e il messaggio a cui risponde
  assert.deepEqual(s.bozze.map((b) => b.persona.nome), ['Giulia Conti', 'Mario Rossi', 'Paolo Riva', 'Tom Baker']);
  assert.ok(s.bozze.every((b) => b.motivo === 'risposta' && b.stato === 'pronta' && b.testo.length > 40 && b.estratto && b.persona.email));

  // la riunione vicina ha il brief con le persone e i punti aperti, dichiarato provvisorio; quella di domani no
  const globex = s.riunioni.find((r) => /Globex/.test(r.titolo));
  const initech = s.riunioni.find((r) => /Initech/.test(r.titolo));
  assert.ok(globex.traMinuti >= 10 && globex.traMinuti <= 12);
  assert.deepEqual(globex.brief.partecipanti.map((p) => p.nome), ['Giulia Conti', 'Marco Ferri']);
  assert.ok(globex.brief.partecipanti.every((p) => p.ruolo && p.azienda === 'Globex'));
  assert.ok(globex.brief.punti?.risposta.length > 20);
  assert.equal(globex.brief.provvisorio, true);
  assert.equal(initech.brief, null);

  // una domanda da decidere, e i task del task manager con scopo e metodo
  assert.equal(s.decisioni.length, 1);
  assert.equal(s.decisioni[0].tipo, 'cervello');
  assert.deepEqual(s.task.map((x) => x.codice), ['ES-12', 'ES-18']);
  assert.ok(s.task.every((x) => x.fonte === 'manager' && x.scopo && x.metodo));

  // 2. la chat a cervello spento: risponde con quello che c'è già sul computer
  assert.equal((await chiedi('/api/messaggio', { testo: 'chi è Mario Rossi?' })).codice, 200);
  await acceso.quieto();
  s = await tutto();
  assert.match(s.chat.at(-1).testo, /^Mario Rossi, Acme\. Ultimo contatto /);
  assert.deepEqual(s.chat.at(-1).rif, { tipo: 'persona', id: 'Mario Rossi' });
  assert.equal(s.ordini.aperti, 0);

  await chiedi('/api/messaggio', { testo: 'chi sa cosa su Globex' });
  await acceso.quieto();
  s = await tutto();
  assert.match(s.chat.at(-1).testo, /Giulia Conti/);
  assert.equal(s.ordini.aperti, 0);

  // 3. la scheda di una persona, con la storia
  const giulia = (await chiedi('/api/persona?nome=Giulia%20Conti')).json;
  assert.equal(giulia.persona.azienda, 'Globex');
  assert.ok(giulia.persona.storia.promesse.length >= 1 && giulia.persona.storia.contatti.length >= 3);
  assert.ok(giulia.collegati.bozze.length >= 1 && giulia.collegati.riunioni.length >= 1);

  // 4. la persona dice sì: la domanda si chiude e la risposta resta scritta
  assert.equal((await chiedi('/api/decisione', { id: s.decisioni[0].id, risposta: 'si' })).codice, 200);
  await acceso.quieto();
  s = await tutto();
  assert.equal(s.decisioni.length, 0);
  assert.ok(s.chat.some((m) => m.da === 'tu' && /^Sì · /.test(m.testo)));
  assert.equal(s.bozze.filter((b) => b.stato === 'pronta').length, 4, 'nessuna bozza parte');

  // 5. la persona ritocca una bozza e dice di averla inviata: va fra le chiuse
  const prima = s.bozze[0].id;
  assert.equal((await chiedi('/api/bozza', { id: prima, azione: 'salva', testo: 'Ciao Giulia, con parole mie.' })).codice, 200);
  assert.equal((await chiedi('/api/bozza', { id: prima, azione: 'inviata' })).codice, 200);
  s = await tutto();
  assert.deepEqual([s.bozze.at(-1).id, s.bozze.at(-1).stato], [prima, 'inviata']);

  // 6. un altro giro non rifà niente
  const chatPrima = s.chat.length;
  const bozzePrima = s.bozze.length;
  assert.equal((await acceso.giraOra()).esito, 'ok');
  s = await tutto();
  assert.equal(s.chat.length, chatPrima);
  assert.equal(s.bozze.length, bozzePrima);

  // 7. spento: non risponde più e il pid è tolto
  await acceso.ferma();
  assert.equal(fs.existsSync(path.join(config.cartellaDati, 'pannello.pid')), false);
  await assert.rejects(() => chiedi('/api/ping'));
});
