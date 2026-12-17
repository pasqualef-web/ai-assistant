// Prove dei comandi da terminale (`jarvis.mjs`), con i dati di esempio dell'assistente.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RADICE } from '../lib/config.mjs';
import { apriDati } from '../lib/dati.mjs';
import { ErroreJarvis } from '../lib/errori.mjs';
import { esegui } from '../jarvis.mjs';
import { cartellaTemporanea, configDiProva, orologioFinto, riempiDiEsempi } from './aiuti.mjs';

function prepara(t, { esempi = true } = {}) {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella);
  const orologio = orologioFinto();
  if (esempi) riempiDiEsempi(config, orologio);
  return { cartella, config, orologio, comando: (...argomenti) => esegui(argomenti, { config, orologio }) };
}

test('giorno, persona, cerca, bozza: leggono la memoria dell\'assistente e stampano in chiaro', async (t) => {
  const { comando } = prepara(t);

  const giorno = await comando('giorno');
  assert.match(giorno, /^Il giorno · 2026-03-12\n\nGlobex ha rimandato il term sheet/);
  assert.match(giorno, /\nURGENTE\n- Rinnovo Globex\. Giulia Conti ha scritto ieri sera: [^\n]+\n {2}Da fare: Rispondi prima della call\./);
  assert.match(giorno, /\nOGGI\n- Pilota Acme\. /);

  const persona = await comando('persona', 'Giulia', 'Conti');
  assert.match(persona, /^Giulia Conti · Globex\ngiulia\.conti@globex\.example\nUltimo contatto: 2026-03-11 \(ieri\)\n/);
  assert.match(persona, /\nRuoli nel tempo:\n- Responsabile partnership · Globex\n/);
  assert.match(persona, /\nPromesse aperte:\n- Rispondere sui due punti aperti [^\n]+ \(entro il 2026-03-12\)\n/);
  assert.match(persona, /\nUltimi contatti:\n- 2026-03-11 · email · Term sheet, le nostre note\n- 2026-03-09 · calendario · /);
  assert.match(persona, /\nNote: Segue il rinnovo di Globex\./);
  // la stessa scheda con l'email, o con una parte del nome che è solo sua
  assert.equal(await comando('persona', 'giulia.conti@globex.example'), persona);
  assert.equal(await comando('persona', 'giulia'), persona);

  const cerca = await comando('cerca', 'Globex pagamento');
  assert.match(cerca, /persona · «Giulia Conti» · [^\n]+ · scheda della persona\n/);
  assert.match(cerca, /documento · «Rinnovo Globex › La nostra posizione» · globex-renewal\.md/);
  assert.match(await comando('cerca', 'zzz'), /non c'è niente su «zzz»\. Non inventare/);

  const bozza = await comando('bozza', 'Giulia Conti');
  assert.match(bozza, /^A: giulia\.conti@globex\.example\nOggetto: Re: Term sheet, le nostre note\n\nCiao Giulia/);
  assert.match(bozza, /\n\nÈ una bozza: la rivede e la manda la persona, dal pannello\.$/);
  assert.match(await comando('bozza', 'Emma Clarke'), /^Non c'è una bozza pronta per «Emma Clarke»: le bozze le prepara il cervello/);
});

test('con la memoria vuota i comandi lo dicono, senza inventare', async (t) => {
  const { comando } = prepara(t, { esempi: false });
  assert.match(await comando('giorno'), /^Il riassunto del giorno non c'è ancora: lo prepara il cervello/);
  assert.equal(await comando('persona', 'Giulia Conti'), 'Di «Giulia Conti» non c\'è una scheda.');
  assert.match(await comando('cerca', 'Globex'), /non c'è niente su «Globex»/);
  assert.match(await comando('bozza', 'Giulia Conti'), /^Non c'è una bozza pronta per «Giulia Conti»/);
});

test('i documenti di esempio si elencano e si aprono con l\'id che dà «cerca»', async (t) => {
  const { comando } = prepara(t);
  assert.match(await comando('documenti'), /^2 documenti portati dalla persona/);
  const id = /globex-renewal\.md[^\n]* · id ([0-9a-f]{16})/.exec(await comando('cerca', 'Globex pagamento'))?.[1];
  assert.ok(id, 'cerca dice l\'id del documento');
  assert.match(await comando('documento', id), /24 mesi, con la revisione del prezzo ogni anno/);
});

test('giro, task, punto, resoconto, prossimo, stato', async (t) => {
  const { comando } = prepara(t);
  const memoria = /\nMemoria dei contatti: \d+ riunioni \(dal \d{4}-\d{2}-\d{2} al \d{4}-\d{2}-\d{2}\), \d+ messaggi \(dal \d{4}-\d{2}-\d{2} al \d{4}-\d{2}-\d{2}\), 0 altri contatti; 16 persone$/;
  assert.match(await comando('stato'), /^Modalità: esempio\nNessun giro fatto finora\.\n/);
  assert.match(await comando('stato'), memoria);
  assert.match(await comando('task'), /fai prima un giro/);

  const giro = await comando('giro');
  assert.match(giro, /^ok {6}riunioni\n/);
  assert.match(giro, /\n\nGiro: ok\.$/);

  const task = await comando('task');
  assert.match(task, /^\[in corso\] ES-12 · Preparare la proposta per il pilota Acme {2}\(man_ES-12\)\n {4}non ancora iniziato\n/);
  assert.match(task, /\[da fare\] ES-18 · Scrivere la guida di avvio per Initech {2}\(man_ES-18\)/);

  // per i task del task manager basta il codice
  assert.equal(await comando('punto', 'ES-12', 'Prima', 'stesura', 'pronta.'), 'Punto scritto.');
  assert.match(await comando('task'), /ES-12 · Preparare la proposta.*\n {4}Prima stesura pronta\./);

  const resoconto = await comando('resoconto');
  assert.match(resoconto, /ES-12 · Preparare la proposta per il pilota Acme \[in corso\]\n {2}Scopo: Dare ad Acme una proposta chiara\.\n {2}Metodo: Scrivo la proposta e te la faccio rivedere\.\n {2}A che punto è: Prima stesura pronta\./);

  // il prossimo task, con quello che la memoria sa della persona
  const prossimo = await comando('prossimo');
  assert.match(prossimo, /^ES-12 · Preparare la proposta per il pilota Acme \[in corso\] {2}\(man_ES-12\)\nScopo: /);
  assert.match(prossimo, /\n\nCosa so di Mario Rossi: Acme, ultimo contatto 2 giorni fa\.\nRuolo: Responsabile partnership · Acme\nPromessa aperta: Confermare la data di inizio del pilota \(entro il 2026-03-12\)\n/);
  assert.match(prossimo, /\nDopo questo ce ne sono altri 1\.$/);

  assert.equal(await comando('punto', 'ES-12', '--togli'), 'Punto tolto.');
  assert.match(await comando('task'), /ES-12 · .*\n {4}non ancora iniziato/);

  const stato = await comando('stato');
  assert.match(stato, /^Modalità: esempio\nUltimo giro: 2026-03-12 alle \d\d:\d\d · ok\nCervello: spento\nTask aperti: 2 \(aspettano te: 0\)\nBozze pronte: 4\nDomande aperte: 1\n/);
  assert.match(stato, memoria);
});

test('usi sbagliati: messaggio in italiano e codice 2', async (t) => {
  const { comando } = prepara(t);
  await assert.rejects(() => comando('persona'), (e) => e instanceof ErroreJarvis && e.codice === 2 && /Manca il nome della persona/.test(e.message));
  await assert.rejects(() => comando('boh'), (e) => e.codice === 2 && /Comando sconosciuto: boh/.test(e.message));
  await assert.rejects(() => comando('punto'), (e) => e.codice === 2);
  await assert.rejects(() => comando('punto', 'task_nonesiste', 'x'), (e) => e.http === 404);
  assert.equal(await comando('persona', 'Nessuno'), 'Di «Nessuno» non c\'è una scheda.');
  assert.match(await comando('aiuto'), /^Uso: node jarvis\.mjs/);
});

test('ogni comando nominato nelle istruzioni del cervello esiste', async (t) => {
  const { comando } = prepara(t);
  const cervello = path.join(RADICE, 'cervello');
  const procedure = path.join(cervello, '.claude', 'skills');
  const testi = [path.join(cervello, 'CLAUDE.md'), ...fs.readdirSync(procedure).map((nome) => path.join(procedure, nome, 'SKILL.md'))];
  const nominati = new Map();
  for (const file of testi) {
    // anche «giorno | task | resoconto | stato» su una riga sola
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/jarvis\.mjs ([a-z][a-z-]*(?: \| [a-z][a-z-]*)*)/g)) {
      for (const nome of m[1].split(' | ')) nominati.set(nome, path.relative(RADICE, file));
    }
  }
  assert.ok(nominati.size > 25, `solo ${nominati.size} comandi trovati`);
  for (const [nome, dove] of nominati) {
    // senza argomenti può dire che manca qualcosa, ma non che non lo conosce
    if (nome === 'attendi') continue;
    await comando(nome).catch((e) => assert.doesNotMatch(e.message, /Comando sconosciuto/, `«${nome}» (${dove})`));
  }
});

test('da riga di comando: un uso sbagliato esce con codice 2 e scrive su stderr', () => {
  let errore = null;
  try {
    execFileSync(process.execPath, [path.join(RADICE, 'jarvis.mjs'), 'comando-che-non-esiste'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    errore = e;
  }
  assert.ok(errore);
  assert.equal(errore.status, 2);
  assert.match(errore.stderr, /Comando sconosciuto: comando-che-non-esiste/);
  assert.equal(errore.stdout, '');
});

test('riunione: per il brief del cervello, chi c\'è e la bozza da completare, scritta solo in cervello/lavori', async (t) => {
  const { cartella, config, orologio, comando } = prepara(t);
  const dati = apriDati(config.cartellaDati, { orologio });
  dati.salvaRiunioni([{ id: 'r1', titolo: 'Globex call', inizio: '2026-03-12T10:00:00.000Z', minuti: 30, argomento: 'Globex term sheet', link: null, partecipanti: [
    { nome: 'Giulia Conti', email: 'giulia.conti@globex.example' },
    { nome: 'Ada Nuova', email: 'ada.nuova@altrove.example' },
  ] }]);
  const testo = await comando('riunione', 'r1');
  assert.match(testo, /^Riunione «Globex call» · oggi alle \d\d:\d\d · 30 minuti · Globex term sheet\n\nChi c'è oltre a te: 2 persone\.\n- Giulia Conti <giulia\.conti@globex\.example>\n- Ada Nuova <ada\.nuova@altrove\.example>\n/);
  // di chi c'è già una scheda: il cervello parte da lì
  assert.match(testo, /\nDi chi c'è già una scheda \(leggila con: persona "<nome>"\): Giulia Conti\.$/);
  // la bozza, in cervello/lavori (un percorso relativo vale da cervello/, come per il cervello): nomi ed email, il resto
  // lo completa il cervello; «brief» la accetta e la toglie da lavori/
  const lavori = path.join(config.radice, 'cervello', 'lavori');
  const file = path.join(lavori, 'brief.json');
  assert.match(await comando('riunione', 'r1', '--bozza', 'lavori/brief.json'), /\n\nBozza del brief scritta in lavori\/brief\.json: completala con quello che trovi nelle schede e nelle fonti, poi passala a «brief»\.$/);
  const vuoto = { azienda: null, ruolo: null, ultimoContatto: null, promesse: [], note: null };
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { partecipanti: [
    { nome: 'Giulia Conti', email: 'giulia.conti@globex.example', ...vuoto },
    { nome: 'Ada Nuova', email: 'ada.nuova@altrove.example', ...vuoto },
  ], punti: null });
  assert.equal(await comando('brief', 'r1', file), 'Brief salvato: 2 partecipanti.');
  assert.deepEqual(dati.leggiRiunioni()[0].brief.partecipanti.map((p) => p.nome), ['Giulia Conti', 'Ada Nuova']);
  assert.equal(dati.chat().at(-1).testo, 'Il brief di «Globex call» è pronto in Oggi.');
  assert.equal(fs.existsSync(file), false, 'importata, la bozza esce da lavori/');
  // fuori da cervello/lavori, la cartella stessa, un altro nome, una sottocartella, un collegamento: niente
  const altrove = path.join(cartella, 'altrove');
  fs.mkdirSync(altrove);
  fs.symlinkSync(altrove, path.join(lavori, 'ponte'), 'junction');
  fs.symlinkSync(altrove, path.join(lavori, 'brief-ponte.json'), 'junction');
  fs.writeFileSync(path.join(lavori, 'riunioni.json'), '{"tuo":true}');
  for (const fuori of [path.join(cartella, 'brief.json'), path.join(lavori, '..', 'brief.json'), lavori, 'lavori', path.join(lavori, 'brief.txt'),
    'lavori/riunioni.json', 'lavori/ponte/brief.json', 'lavori/brief-ponte.json', 'lavori/sotto/brief.json', 'lavori/brief.json:x.json']) {
    await assert.rejects(() => comando('riunione', 'r1', '--bozza', fuori), /si scrive solo in cervello\/lavori\/, con un nome come brief\.json/, fuori);
  }
  assert.deepEqual(fs.readdirSync(altrove), [], 'niente è passato dal collegamento');
  assert.equal(fs.readFileSync(path.join(lavori, 'riunioni.json'), 'utf8'), '{"tuo":true}', 'un altro file di lavori/ non si tocca');
  assert.equal(fs.existsSync(path.join(cartella, 'brief.json')), false);
  assert.equal(fs.existsSync(path.join(config.radice, 'cervello', 'brief.json')), false);
  await assert.rejects(() => comando('riunione', 'r9'), /Questa riunione non c'è/);
  await assert.rejects(() => comando('riunione'), (e) => e.codice === 2);
  await assert.rejects(() => comando('riunione', 'r1', 'r2'), (e) => e.codice === 2);
  await assert.rejects(() => comando('riunione', 'r1', '--altro', 'x'), (e) => e.codice === 2);
});

test('chi-sa: per il cervello, chi era nelle riunioni e nei messaggi su un argomento, con dove', async (t) => {
  const { config, orologio, comando } = prepara(t, { esempi: false });
  apriDati(config.cartellaDati, { orologio }).salvaRiunioni([{ id: 'cal_1', titolo: 'Globex term sheet', inizio: '2026-03-10T10:00:00.000Z', minuti: 30, partecipanti: [
    { nome: 'Giulia Conti', email: 'giulia.conti@globex.example' },
  ] }]);
  assert.equal(await comando('chi-sa', 'Globex'), 'Su «Globex», da 1 riunione o messaggio che ho visto: Giulia Conti, 1 volta, l\'ultima 2 giorni fa («Globex term sheet»). ' +
    'Sono titoli e partecipanti, non i testi.\n- Giulia Conti <giulia.conti@globex.example>: «Globex term sheet» (riunioni)');
  assert.equal(await comando('chi-sa', 'Initech'), 'Nelle riunioni e nei messaggi che ho visto non c\'è niente su «Initech».');
  await assert.rejects(() => comando('chi-sa'), (e) => e.codice === 2);
});
