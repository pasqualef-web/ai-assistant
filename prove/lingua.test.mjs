// Prove della lingua: la voce `lingua` della configurazione, la traduzione delle pagine (pannello/pubblico/lingua.js) e
// quello che non si deve mai tradurre, cioè le parole delle persone. L'ultima prova accende il pannello di esempio in
// inglese, apre ogni pagina e conta i testi rimasti in italiano: devono essere zero. Se aggiungi una frase a una vista e
// questa prova si ferma, la traduzione va in pannello/pubblico/lingua-en.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { avvia, preparaEsempio } from '../avvia.mjs';
import { caricaConfig, normalizzaConfig, RADICE } from '../lib/config.mjs';
import { apriDati } from '../lib/dati.mjs';
import { interpreta } from '../lib/ordini.mjs';
import { fontiPerLaChat, testoPerLaChat } from '../lib/ricerca.mjs';
import { esegui } from '../jarvis.mjs';
import * as A from '../pannello/pubblico/aspetto.js';
import { vistaInviati } from '../pannello/pubblico/inviati.js';
import { htmlInInglese, inInglese, lingua, t as traduci, tHtml } from '../pannello/pubblico/lingua.js';
import { FRASI, MODELLI } from '../pannello/pubblico/lingua-en.js';
import * as V from '../pannello/pubblico/viste.js';
import { cartellaTemporanea, configDiProva, orologioFinto, riempiDiEsempi } from './aiuti.mjs';

// Le parole che in un testo inglese non ci sono: ne basta una per dire «questo è rimasto in italiano».
const ITALIANO = /(?<![\p{L}'’.@/-])(?:il|lo|gli|che|di|del|dello|della|dei|degli|delle|con|non|sono|è|nel|nella|nelle|nei|alla|alle|agli|dal|dalla|dalle|dai|si|ti|ci|una|uno|un|più|già|oggi|ieri|domani|entro|fonte|tuo|tua|tuoi|tue|questo|questa|anche|ed|ma|su|sul|sulla|sulle|qui|chi|cosa|ogni|dopo|prima|ancora|quando|dove|fra|tra|volte|volta|giorni|giorno|ore|ora|minuti|settimane|senza|tutto|tutti|solo|perch[eé]|apri|chiudi|adesso|poi|persone|persona|messaggi|bozza|bozze|riunione|riunioni|esempio|errore|codice|annulla|togli|aggiungi|fatto|nessuno|nessuna|conosco|scheda|schede|contatto|contatti|provvisori[oa]|cervello|fonti(?!\.\p{L})|giro|oppure|memoria|riunione|risposta|risposte|adesso|cerca|scrivi)(?![\p{L}@/-])/iu;

// ─────────────────────────────── la configurazione ───────────────────────────────

test('lingua: senza la voce è l\'italiano, «en» è l\'inglese, il resto è un errore chiaro', () => {
  assert.equal(normalizzaConfig({}).lingua, 'it');
  assert.equal(normalizzaConfig({ lingua: 'it' }).lingua, 'it');
  assert.equal(normalizzaConfig({ lingua: 'en' }).lingua, 'en');
  for (const sbagliata of ['fr', 'EN', 'inglese', '', 3, true]) {
    assert.throws(() => normalizzaConfig({ lingua: sbagliata }), /lingua/, String(sbagliata));
  }
});

test('lingua: con «en» cambiano solo il nome di base e i task di esempio, e quello che hai scritto tu vince', () => {
  const it = normalizzaConfig({});
  const en = normalizzaConfig({ lingua: 'en' });
  assert.equal(it.nome, 'Assistente');
  assert.equal(en.nome, 'Assistant');
  assert.equal(it.taskManager.file, path.join(RADICE, 'esempio', 'task-manager.json'));
  assert.equal(en.taskManager.file, path.join(RADICE, 'esempio', 'task-manager.en.json'));
  assert.equal(normalizzaConfig({ lingua: 'en', nome: 'Ada' }).nome, 'Ada');
  assert.deepEqual({ ...en, lingua: 0, nome: 0, taskManager: 0 }, { ...it, lingua: 0, nome: 0, taskManager: 0 });
  // i due elenchi di task di esempio sono gli stessi task
  const leggi = (c) => JSON.parse(fs.readFileSync(c.taskManager.file, 'utf8')).task;
  assert.deepEqual(leggi(en).map((x) => [x.codice, x.stato, x.persona ?? null]), leggi(it).map((x) => [x.codice, x.stato, x.persona ?? null]));
});

test('lingua: i due file di esempio dicono «en», così chi prova il progetto lo vede in inglese', (t) => {
  assert.equal(caricaConfig({ file: path.join(RADICE, 'config.esempio.json'), radice: cartellaTemporanea(t) }).config.lingua, 'en');
  assert.equal(JSON.parse(fs.readFileSync(path.join(RADICE, 'config.vero.esempio.json'), 'utf8')).lingua, 'en');
});

// ─────────────────────────────── le frasi ───────────────────────────────

test('traduzione: frasi intere, numeri, date, pezzi separati e più frasi in fila', () => {
  const prove = {
    'Da rispondere': 'Replies',
    'tra 12 minuti': 'in 12 minutes',
    'giovedì 17 dicembre': 'Thursday 17 December',
    '16 dic 2026': '16 Dec 2026',
    'affidabilità 81,6%': '81.6% confidence',
    'con una scheda · ultimo contatto ieri': 'with a card · last contact yesterday',
    'Globex · ultimo contatto ieri': 'Globex · last contact yesterday',
    'ieri · 14 contatti': 'yesterday · 14 contacts',
    'senza scheda': 'no card yet',
    'Scade oggi': 'Due today',
    'scade oggi': 'due today',
    'di Tu · entro 17 dic 2026 · fonte: email': 'by you · due 17 Dec 2026 · source: email',
    '81,6': '81.6',
  };
  for (const [italiano, inglese] of Object.entries(prove)) assert.equal(inInglese(italiano), inglese);
});

test('traduzione: gli spazi restano, e quello che non si conosce torna com\'è', () => {
  assert.equal(inInglese('  Da rispondere '), '  Replies ');
  for (const testo of ['Re: pilot scope', 'Giulia Conti', 'Una frase che nessuno ha mai scritto nelle viste', '', 'Fatto da Anna Greco in fretta e furia']) {
    assert.equal(inInglese(testo), testo);
  }
  // una frase nota accanto a una sconosciuta: niente traduzioni a metà
  const mezza = 'Scade oggi. Questa invece non la conosce nessuno.';
  assert.equal(inInglese(mezza), mezza);
});

test('traduzione: la voce, le immagini e la barra rapida, che la pagina scrive a mano', () => {
  for (const frase of [
    'Ti ascolto…', 'Smetti di ascoltare (Esc annulla)', 'La voce resta su questo Mac.', 'Annullato: non ho scritto né mandato niente.',
    'Microfono: un clic e detti, poi rileggi e premi Invio · tenuto premuto (o ⌥M) detti e al rilascio mando · Esc annulla',
    'Aggiungi un\'immagine (o incollala con Cmd+V, o trascinala qui)', 'Togli l\'immagine «foto.png»', 'Al massimo 4 immagini per messaggio.',
    '«foto.heic» è una foto HEIC: non la prendo. Mandala come JPEG o PNG (sul Mac: aprila con Anteprima, poi Esporta), oppure fai uno screen.',
    'Sto pensando…', 'Invio manda', 'Maiusc+Invio va a capo', 'Il cervello si sta accendendo.',
  ]) {
    const inglese = inInglese(frase);
    assert.notEqual(inglese, frase);
    assert.doesNotMatch(inglese.replace(/“[^”]*”/g, ''), ITALIANO, inglese);
  }
});

test('traduzione: le pagine che si vedono con i dati veri', () => {
  const prove = {
    'Lavorare a file e programmi': 'Work on files and programs',
    'Al massimo 20 invii al giorno per canale: oltre, il messaggio resta una bozza. Niente allegati.': 'At most 20 messages a day per channel: beyond that, the message stays a draft. No attachments.',
    'Il cervello è acceso dalle 10:00, con anna.verdi@studio.example.': 'The brain has been on since 10:00, with anna.verdi@studio.example.',
    'La prossima volta: lunedì 16/3 alle 9:00.': 'Next time: Monday 16/3 at 9:00.',
    'Il lunedì, il mercoledì e il venerdì alle 8:30': 'On Monday, Wednesday and Friday at 8:30',
    '3 regole e 1 ricordo nei tuoi md': '3 rules and 1 memory in your md files',
    // il nome di un connettore in fondo a una frase, con un'altra frase dopo
    'Vale per Google Calendar. Con Outlook usa «Con una chiave tua».': 'It works for Google Calendar. With Outlook use “With your own key”.',
    // le parole della persona dentro una frase dell'assistente restano le sue
    'il tuo messaggio «avvisa il team»': 'your message “avvisa il team”',
  };
  for (const [italiano, inglese] of Object.entries(prove)) assert.equal(inInglese(italiano), inglese);
});

test('traduzione: un messaggio lungo non ferma la pagina', () => {
  const frase = 'Ho guardato la cosa, e poi: ho scritto a Marco, Anna e Ida; loro dicono di sì, ma non subito. ';
  for (const testo of [frase.repeat(40), frase.repeat(10), frase.replace(/\. /g, ', ').repeat(10), 'uno e '.repeat(1000), '3 regole, '.repeat(60)]) {
    const da = performance.now();
    inInglese(testo);
    assert.ok(performance.now() - da < 500, `${testo.length} caratteri in ${Math.round(performance.now() - da)} ms`);
  }
});

test('dizionario: niente traduzioni vuote, e nessuna parte che cambia va persa', () => {
  for (const [italiano, inglese] of Object.entries(FRASI)) assert.ok(inglese.trim(), italiano);
  const buchi = (s) => [...s.matchAll(/\{[nqpetsvxr]\d?\}/g)].map((m) => m[0]).sort();
  for (const [italiano, inglese] of MODELLI) {
    assert.ok(inglese.trim(), italiano);
    assert.equal(new Set(buchi(italiano)).size, buchi(italiano).length, `due parti con lo stesso nome: ${italiano}`);
    for (const buco of buchi(inglese)) assert.ok(buchi(italiano).includes(buco), `${buco} non è in: ${italiano}`);
  }
});

// ─────────────────────────────── le parole delle persone ───────────────────────────────

test('traduzione: quello che l\'assistente risponde in chat a cervello spento', () => {
  const prove = {
    'Mario Rossi, Acme. Ultimo contatto 2 giorni fa. Emails: 8 · Meetings: 3.': 'Mario Rossi, Acme. Last contact 2 days ago. Emails: 8 · Meetings: 3.',
    'Mario Rossi. Ultimo contatto ieri.': 'Mario Rossi. Last contact yesterday.',
    'Ecco cosa ho trovato nella tua conoscenza (3 pezzi, dal più vicino):\n· documento · «Globex renewal › Who decides» · 11/3/2026\n  Giulia Conti for partnerships.\nPer una risposta ragionata su questi pezzi, e per cercare anche in Slack, posta e calendario, serve il cervello acceso: adesso è spento.':
      'Here is what I found in your knowledge (3 pieces, closest first):\n· document · “Globex renewal › Who decides” · 11 Mar 2026\n  Giulia Conti for partnerships.\nFor a reasoned answer on these, and to search Slack, mail and calendar too, the brain must be on: it\'s off right now.',
    'Per questo serve il cervello acceso: le risposte le cerca lui nelle fonti. Adesso è spento.': 'This needs the brain on: it looks for the answers in your sources. It\'s off right now.',
    'Non ho ancora una scheda di «Nora Vitale». Chiedila in chat («chi è Nora Vitale»): la prepara il cervello cercando nelle fonti.': 'I don\'t have a card for “Nora Vitale” yet. Ask for it in the chat (“who is Nora Vitale”): the brain prepares it by searching your sources.',
  };
  for (const [italiano, inglese] of Object.entries(prove)) assert.equal(inInglese(italiano), inglese);
});

test('quello che trova da solo si traduce anche con le fonti sotto, i testi che riporta no; una risposta del cervello con le fonti resta com\'è', () => {
  const risultato = (fonte, titolo, quando, dove, anteprima) => ({ fonte, titolo, quando, dove, anteprima, copertura: 1 });
  const esito = { risultati: [
    risultato('persona', 'Nora Vitale', '2026-12-03', 'scheda della persona', 'Azienda: Acme Email: nora@acme.example Ruoli: Buyer Promesse: Persona: da fare Si è parlato di: Scade oggi'),
    risultato('documento', 'Da fare', null, 'note.md, da esempio', 'Azienda: Acme. Scade oggi'),
  ] };
  const html = (testo, fonti) => htmlInInglese(V.vistaChat({ chat: [{ id: 'a', da: 'jarvis', testo, fonti }] }, new Date()));
  const trovato = html(testoPerLaChat(esito), fontiPerLaChat(esito));
  for (const pezzo of [
    'Here is what I found in your knowledge (2 pieces, closest first):',
    '· person · “Nora Vitale” · 3 Dec 2026 · the person&#39;s card\n  Company: Acme Email: nora@acme.example Roles: Buyer Promises: Persona: da fare Talked about: Scade oggi\n',
    '· document · “Da fare” · note.md, from esempio\n  Azienda: Acme. Scade oggi\n',
    'the brain must be on',
    '<li>person · 3 Dec 2026 · Nora Vitale</li><li>document · Da fare</li>',
  ]) assert.ok(trovato.includes(pezzo), `${pezzo}\n\nnon è in\n\n${trovato}`);
  assert.ok(html('Scade oggi', [{ tipo: 'email', titolo: 'Da fare' }]).includes('<p class="messaggio-testo">Scade oggi</p>'));
  // il tipo, al singolare e con le parole sue: «fatto» è un fatto, non "done"; un task è uno, non "tasks"
  const tipi = { risultati: [risultato('fatto', 'Acme rinnova', null, 'da note.md', 'Rinnovo a marzo'), risultato('task', 'Preventivo', null, 'task, da Linear', 'Da mandare')] };
  const due = html(testoPerLaChat(tipi), fontiPerLaChat(tipi));
  for (const pezzo of ['· fact · “Acme rinnova” · from note.md\n', '· task · “Preventivo” · task, from Linear\n', '<li>fact · Acme rinnova</li><li>task · Preventivo</li>']) {
    assert.ok(due.includes(pezzo), `${pezzo}\n\nnon è in\n\n${due}`);
  }
  assert.doesNotMatch(due, /\bdone\b/);
});

test('non si traduce quello che ha scritto una persona', () => {
  const uguali = [
    '<textarea data-campo="testo">Fatto. Domani ti mando la bozza.</textarea>',
    '<p class="estratto-testo">Scade oggi</p>',
    '<span class="nome">Rosa</span>',
    '<h3 class="task-titolo">Da rispondere</h3>',
    '<code>node jarvis.mjs giorno</code>',
    '<dd translate="no">Da fare</dd>',
    '<p lang="en">Fatto</p>',
    '<li class="messaggio da-tu"><p class="messaggio-testo">Fatto</p></li>',
  ];
  for (const html of uguali) assert.equal(htmlInInglese(html), html);
  // i valori mandati al server restano gli stessi: si traduce solo quello che si legge
  assert.equal(htmlInInglese('<button data-azione="fatto" value="Fatto" title="Fatto">Fatto</button>'), '<button data-azione="fatto" value="Fatto" title="Done">Done</button>');
  // «Rosa» è un colore solo dentro i pulsanti del colore
  assert.equal(htmlInInglese('<button data-azione="aspetto-accento">Rosa</button><b>Rosa</b>'), '<button data-azione="aspetto-accento">Pink</button><b>Rosa</b>');
  // la bozza resta com'è, la sua etichetta no
  assert.equal(htmlInInglese('<p class="bozza-anteprima"><span class="anteprima-cosa">Bozza:</span> Fatto</p>'), '<p class="bozza-anteprima"><span class="anteprima-cosa">Draft:</span> Fatto</p>');
});

test('la traduzione non apre varchi: quello che era protetto resta protetto', () => {
  const html = '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; · Scade oggi</p>';
  assert.equal(htmlInInglese(html), '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; · Due today</p>');
  assert.equal(htmlInInglese('<a title="&quot;&gt;&lt;script&gt;">Apri</a>'), '<a title="&quot;&gt;&lt;script&gt;">Open</a>');
});

test('la pagina in italiano non passa dalla traduzione', () => {
  assert.equal(lingua(), 'it');
  assert.equal(traduci('Scade oggi'), 'Scade oggi');
  const html = '<p title="Scade oggi">Da rispondere &amp; «altro»</p>';
  assert.equal(tHtml(html), html);
});

// ─────────────────────────────── i comandi della chat ───────────────────────────────

test('i comandi della chat si capiscono anche in inglese', () => {
  const prove = {
    'who is Mario Rossi?': { cosa: 'persona', argomento: 'Mario Rossi' },
    'who\'s Mario Rossi': { cosa: 'persona', argomento: 'Mario Rossi' },
    'who knows about Globex': { cosa: 'chisa', argomento: 'Globex' },
    'who knows what about Globex?': { cosa: 'chisa', argomento: 'Globex' },
    'draft for Lucia Bianchi': { cosa: 'bozza', argomento: 'Lucia Bianchi' },
    'write a draft for Lucia Bianchi': { cosa: 'bozza', argomento: 'Lucia Bianchi' },
    'today\'s brief': { cosa: 'giorno' },
    round: { cosa: 'giro' },
    help: { cosa: 'aiuto' },
    'What did we agree with Acme on the pilot?': { cosa: 'domanda', argomento: 'What did we agree with Acme on the pilot?' },
  };
  for (const [testo, atteso] of Object.entries(prove)) assert.deepEqual(interpreta(testo), atteso, testo);
});

test('il cervello sa in che lingua scrivere alla persona', async (t) => {
  const orologio = orologioFinto();
  const contesto = (extra) => {
    const config = configDiProva(cartellaTemporanea(t), extra);
    riempiDiEsempi(config, orologio);
    return { config, orologio };
  };
  assert.match(await esegui(['stato'], contesto({ lingua: 'en' })), /Lingua del pannello: inglese/);
  assert.doesNotMatch(await esegui(['stato'], contesto({})), /Lingua del pannello/);
});

test('con «en» anche i dati di esempio sono in inglese', (t) => {
  const testi = (lingua) => {
    const config = configDiProva(cartellaTemporanea(t), { lingua });
    riempiDiEsempi(config, orologioFinto());
    return apriDati(config.cartellaDati, { orologio: orologioFinto() }).leggiBozze().map((b) => b.testo).join('\n');
  };
  assert.match(testi('it'), ITALIANO);
  assert.doesNotMatch(testi('en'), ITALIANO);
});

// ─────────────────────────────── il pannello di esempio, pagina per pagina ───────────────────────────────

async function accendi(t, extra) {
  const cartella = cartellaTemporanea(t);
  const config = configDiProva(cartella, extra);
  await preparaEsempio(config);
  const acceso = await avvia({ config, scrivi: () => {} });
  t.after(() => acceso.ferma());
  const leggi = (percorso) => new Promise((risolvi, rifiuta) => {
    http.get({ host: '127.0.0.1', port: acceso.porta, path: percorso, headers: { Host: `127.0.0.1:${acceso.porta}`, 'X-Jarvis-Token': acceso.token } }, (r) => {
      const pezzi = [];
      r.on('data', (p) => pezzi.push(p));
      r.on('end', () => risolvi(Buffer.concat(pezzi).toString('utf8')));
    }).on('error', rifiuta);
  });
  return { acceso, leggi, api: async (p) => JSON.parse(await leggi(p)) };
}

/** Tutte le pagine che si raggiungono in modalità esempio, con gli stati vuoti: [nome, html] scritti dalle viste. */
async function pagine({ leggi, api }) {
  const dati = await api('/api/tutto');
  const ora = Date.parse(dati.adesso);
  const ui = (x = {}) => ({
    ...V.uiVuota(), aperti: new Set(dati.task.map((k) => k.id)), colonne: 4,
    scrivo: { testi: {}, correggi: '', cancella: false },
    permessi: { cartella: '', passoDisco: false, chiusa: '', riapri: null, passoAutomatico: false, passoCanale: null, dominio: '', attesa: null, tetto: null, passoConversazione: false, conversazioneLink: '', conversazioneNome: '' },
    tunnel: { testo: null }, sumisura: { testi: {}, correggi: '', togliTutto: false }, ...x,
  });
  const fuori = [];
  const metti = (nome, html) => fuori.push([nome, html]);
  metti('chat: aiuto', V.aiutoChat(dati));
  metti('barra a sinistra', V.barra(dati, ora, 'oggi', ui()));
  for (const passo of V.PASSI_BENVENUTO) metti(`benvenuto: ${passo}`, V.benvenuto(dati, ora, ui({ benvenuto: { passo } })));
  metti('spento', V.spento(dati));
  const composta = { ...dati, aspetto: { ...dati.aspetto, home: { composta: true, riquadri: A.PROPOSTA.map((r) => ({ ...r })) } } };
  metti('home vuota', V.vista('oggi', dati, ora, ui()));
  metti('home', V.vista('oggi', composta, ora, ui()));
  metti('home: si modifica', V.vista('oggi', composta, ora, ui({ modifica: true })));
  metti('home: catalogo', V.vista('oggi', composta, ora, ui({ modifica: true, catalogo: true, dove: { riga: 4, colonna: 1 } })));
  const vuoti = { ...dati, riunioni: [], bozze: [], task: [], decisioni: [], chat: [], persone: [], tuaMemoria: null, giorno: null };
  for (const r of A.RIQUADRI) {
    metti(`dettaglio: ${r.id}`, V.vista('dettaglio', dati, ora, ui({ dettaglio: r.id })));
    for (const m of A.MISURE) {
      const minimo = A.minimoDi(r.id);
      if (m.larghezza < minimo.larghezza || m.altezza < minimo.altezza) continue;
      metti(`riquadro: ${r.id} ${m.id}`, V.contenutoRiquadro(r.id, m.id, dati, ora, ui(), {}));
      metti(`riquadro vuoto: ${r.id} ${m.id}`, V.contenutoRiquadro(r.id, m.id, vuoti, ora, ui(), {}));
    }
  }
  for (const nome of V.NOMI_VISTE) {
    metti(`pagina: ${nome}`, nome === 'inviati' ? vistaInviati(dati, ora, ui()) : V.vista(nome, dati, ora, ui()));
    if (nome !== 'inviati') metti(`pagina vuota: ${nome}`, V.vista(nome, vuoti, ora, ui()));
  }
  for (const persona of V.personeInElenco(dati)) {
    const s = await api(`/api/persona?nome=${encodeURIComponent(persona.email || persona.nome)}`);
    if (s.persona) metti(`persona: ${persona.nome}`, V.vista('persone', dati, ora, ui({ scheda: { stato: 'ok', nome: persona.nome, persona: s.persona, collegati: s.collegati } })));
  }
  for (const stato of ['carica', 'non-trovata', 'errore']) metti(`persona: ${stato}`, V.vista('persone', dati, ora, ui({ scheda: { stato, nome: 'Mario Rossi', errore: '' } })));
  metti('persone: ricerca senza esito', V.vista('persone', dati, ora, ui({ cerca: 'zzz' })));
  metti('chat', V.vistaChat(dati, ora));
  metti('chat: al lavoro', V.vistaChat({ ...dati, ordini: { aperti: 1 } }, ora));
  metti('chat: vuota', V.vistaChat({ ...dati, chat: [] }, ora));
  return { fuori, dati, home: await leggi('/'), barra: await leggi('/barra') };
}

test('modalità esempio in inglese: su ogni pagina non resta un testo in italiano', async (t) => {
  // `config.esempio.json` non scrive il file dei task: con «en» è quello in inglese
  const mondo = await accendi(t, { lingua: 'en', taskManager: { tipo: 'file', file: path.join(RADICE, 'esempio', 'task-manager.en.json') } });
  assert.equal((await mondo.acceso.giraOra()).esito, 'ok');
  const { fuori, dati, home, barra } = await pagine(mondo);
  assert.ok(fuori.length > 100, 'le pagine si aprono davvero');

  const rimasti = [];
  for (const [nome, html] of fuori) {
    htmlInInglese(html, (frase) => {
      const inglese = inInglese(frase);
      if (ITALIANO.test(inglese)) rimasti.push(`${nome}: ${inglese.trim()}`);
      return inglese;
    });
  }
  assert.deepEqual([...new Set(rimasti)], []);

  // i testi fissi li traduce il server, e dice alla pagina che lingua è
  for (const pagina of [home, barra]) {
    assert.match(pagina, /<html lang="en"/);
    const testi = pagina.replace(/^[\s\S]*<body[^>]*>/, '').replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, '\n');
    assert.doesNotMatch(testi, ITALIANO);
  }
  // la traduzione non perde niente: i nomi e le bozze sono quelli dei dati
  const tutto = fuori.map(([, html]) => htmlInInglese(html)).join('');
  for (const b of dati.bozze) assert.ok(tutto.includes(b.persona?.nome ?? b.nome ?? ''), 'il nome di chi aspetta');
  assert.ok(tutto.includes('Giulia Conti') && tutto.includes('Hi Giulia,'));
});

test('modalità esempio in italiano: la pagina resta com\'era', async (t) => {
  const { leggi } = await accendi(t, {});
  const home = await leggi('/');
  assert.match(home, /<html lang="it"/);
  assert.match(home, /Scrivi/);
});

test('i comandi che la chat suggerisce in inglese funzionano', async (t) => {
  const { api } = await accendi(t, { lingua: 'en' });
  const scritti = inInglese(V.aiutoChat(await api('/api/tutto'))).split('\n')[0].replace(/^[^:]*: /, '').split(' · ');
  assert.ok(scritti.length >= 3, scritti.join('|'));
  const cose = scritti.map((c) => interpreta(c).cosa);
  assert.ok(cose.every((c) => c !== 'domanda'), `${scritti.join('|')} → ${cose.join('|')}`);
});
