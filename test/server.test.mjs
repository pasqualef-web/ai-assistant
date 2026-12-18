// Prove del server del pannello: i controlli di sicurezza, uno per uno, e le API.
// Le richieste si fanno con `http.request` diretto, per decidere a mano Host, Origin e le altre intestazioni.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { SERVIZI } from '../lib/connect/services.mjs';
import { apriDati } from '../lib/data.mjs';
import { ErroreJarvis } from '../lib/errors.mjs';
import { creaGiro } from '../lib/cycle.mjs';
import { avviaServer } from '../panel/server.mjs';
import { cartellaTemporanea, configDiProva, orologioFinto, riempiDiEsempi } from './helpers.mjs';

/** Il pannello acceso su una cartella dati nuova: con i dati di esempio e un giro fatto, oppure (`conGiro: false`) vuota. */
async function accendi(t, { conGiro = true, extra = {}, collegamento = {}, ritocca = (c) => c } = {}) {
  const cartella = cartellaTemporanea(t);
  const config = ritocca(configDiProva(cartella, extra));
  const orologio = orologioFinto();
  const dati = apriDati(config.cartellaDati, { orologio });
  if (conGiro) riempiDiEsempi(config, orologio);
  const giro = creaGiro({ config, dati, orologio });
  if (conGiro) await giro.gira();
  let svegliato = 0;
  const server = await avviaServer({ config, dati, giro, orologio, collegamento, info: () => ({ prossimo: '2026-03-12T09:05:00.000Z', inCorso: false }), dopoAzione: () => { svegliato += 1; } });
  t.after(() => server.chiudi());

  /** Una richiesta fatta a mano. Di base ha tutto quello che serve; ogni prova toglie o cambia un pezzo. */
  function chiedi(percorso, { metodo = 'GET', corpo, intestazioni = {}, senza = [] } = {}) {
    const base = { Host: `127.0.0.1:${server.porta}`, 'X-Jarvis-Token': server.token };
    if (metodo === 'POST') {
      base.Origin = `http://127.0.0.1:${server.porta}`;
      base['Content-Type'] = 'application/json';
    }
    const tutte = { ...base, ...intestazioni };
    for (const nome of senza) delete tutte[nome];
    const dato = corpo === undefined ? null : typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    return new Promise((resolve, reject) => {
      const richiesta = http.request({ host: '127.0.0.1', port: server.porta, path: percorso, method: metodo, headers: tutte }, (risposta) => {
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
          resolve({ codice: risposta.statusCode, intestazioni: risposta.headers, testo, json });
        });
      });
      richiesta.on('error', reject);
      if (dato !== null) richiesta.write(dato);
      richiesta.end();
    });
  }
  return { config, dati, giro, server, chiedi, orologio, svegliato: () => svegliato };
}

test('la pagina arriva con il token, un nonce nuovo ogni volta e una CSP senza stili né script in linea', async (t) => {
  const { chiedi, server } = await accendi(t, { conGiro: false });
  const uno = await chiedi('/', { senza: ['X-Jarvis-Token'] });
  assert.equal(uno.codice, 200);
  assert.match(uno.intestazioni['content-type'], /^text\/html/);
  assert.ok(uno.testo.includes(`<meta name="jarvis-token" content="${server.token}">`));

  const csp = uno.intestazioni['content-security-policy'];
  const nonce = csp.match(/'nonce-([^']+)'/)[1];
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /style-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.match(csp, /frame-ancestors 'none'/);
  const script = uno.testo.match(/<script\b[^>]*>/g) ?? [];
  assert.ok(script.length >= 1);
  assert.ok(script.every((s) => s.includes(`nonce="${nonce}"`)), 'ogni script ha il nonce');
  assert.equal(uno.intestazioni['x-frame-options'], 'DENY');
  assert.equal(uno.intestazioni['x-content-type-options'], 'nosniff');
  assert.equal(uno.intestazioni['cache-control'], 'no-store');

  const due = await chiedi('/index.html');
  assert.notEqual(due.intestazioni['content-security-policy'], csp, 'il nonce cambia a ogni richiesta');
});

test('i file della pagina: solo nomi semplici con estensioni note, niente uscite dalla cartella', async (t) => {
  const { chiedi } = await accendi(t, { conGiro: false });
  const js = await chiedi('/app.js');
  assert.equal(js.codice, 200);
  assert.match(js.intestazioni['content-type'], /^text\/javascript/);
  assert.equal((await chiedi('/style.css')).codice, 200);
  assert.equal((await chiedi('/views.js')).codice, 200);

  for (const cattivo of ['/..%2f..%2fpackage.json', '/%2e%2e/server.mjs', '/../server.mjs', '/sotto/app.js', '/.token', '/index.html.bak', '/app.js.map', '/server.mjs', '/non-esiste.js']) {
    const r = await chiedi(cattivo);
    assert.equal(r.codice, 404, `${cattivo} non deve uscire`);
  }
});

test('Host sbagliato, sito esterno, metodo strano: tutto rifiutato prima di guardare altro', async (t) => {
  const { chiedi, server } = await accendi(t, { conGiro: false });
  assert.equal((await chiedi('/api/tutto', { intestazioni: { Host: 'sito-cattivo.example' } })).codice, 403);
  assert.equal((await chiedi('/api/tutto', { intestazioni: { Host: `127.0.0.1:${server.porta + 1}` } })).codice, 403);
  assert.equal((await chiedi('/', { intestazioni: { Host: 'sito-cattivo.example' } })).codice, 403);
  assert.equal((await chiedi('/api/tutto', { intestazioni: { Host: `localhost:${server.porta}` } })).codice, 200);

  assert.equal((await chiedi('/api/tutto', { intestazioni: { 'Sec-Fetch-Site': 'cross-site' } })).codice, 403);
  assert.equal((await chiedi('/api/tutto', { intestazioni: { 'Sec-Fetch-Site': 'same-site' } })).codice, 403);
  assert.equal((await chiedi('/api/tutto', { intestazioni: { 'Sec-Fetch-Site': 'same-origin' } })).codice, 200);

  for (const metodo of ['PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    assert.equal((await chiedi('/api/tutto', { metodo })).codice, 405, metodo);
  }
});

test('senza token non si legge e non si scrive niente; il ping risponde a tutti', async (t) => {
  const { chiedi, dati } = await accendi(t);
  for (const percorso of ['/api/tutto', '/api/persona?nome=Mario%20Rossi']) {
    assert.equal((await chiedi(percorso, { senza: ['X-Jarvis-Token'] })).codice, 403, percorso);
    assert.equal((await chiedi(percorso, { intestazioni: { 'X-Jarvis-Token': 'a'.repeat(64) } })).codice, 403, percorso);
    assert.equal((await chiedi(percorso, { intestazioni: { 'X-Jarvis-Token': 'corto' } })).codice, 403, percorso);
  }
  const chatPrima = dati.chat().length;
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: { testo: 'ciao' }, senza: ['X-Jarvis-Token'] })).codice, 403);
  assert.equal(dati.chat().length, chatPrima);
  assert.equal(dati.ordiniNuovi().length, 0);

  const ping = await chiedi('/api/ping', { senza: ['X-Jarvis-Token'] });
  assert.equal(ping.codice, 200);
  assert.deepEqual(ping.json, { jarvis: 'assistente' }, 'senza il pid: la prova di chi è sta in test/launcher-ping.test.mjs');
});

test('i POST vogliono l\'origine giusta, JSON, un oggetto, e non più di 64 KB', async (t) => {
  const { chiedi, dati } = await accendi(t);
  const corpo = { testo: 'ciao' };
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo, senza: ['Origin'] })).codice, 403);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo, intestazioni: { Origin: 'http://sito-cattivo.example' } })).codice, 403);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo, intestazioni: { 'Content-Type': 'text/plain' } })).codice, 415);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo, intestazioni: { 'Content-Type': 'application/x-www-form-urlencoded' } })).codice, 415);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: '{ rotto' })).codice, 400);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: '[1,2]' })).codice, 400);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: '"testo"' })).codice, 400);

  // (il messaggio della chat porta le immagini e ha un limite suo: test/images.test.mjs)
  const grande = await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: 'x', azione: 'salva', testo: 'x'.repeat(70 * 1024) } });
  assert.equal(grande.codice, 413);
  assert.equal(grande.json.errore, 'La richiesta è troppo grande.');

  assert.equal((await chiedi('/api/non-esiste', { metodo: 'POST', corpo: {} })).codice, 404);
  assert.equal((await chiedi('/', { metodo: 'POST', corpo: {} })).codice, 404);
  assert.equal(dati.ordiniNuovi().length, 0, 'nessuna delle richieste rifiutate ha lasciato un ordine');
});

test('/api/tutto ha la forma del contratto', async (t) => {
  const { chiedi, orologio } = await accendi(t);
  const r = await chiedi('/api/tutto');
  assert.equal(r.codice, 200);
  const s = r.json;
  assert.deepEqual(Object.keys(s).sort(), ['accento', 'adesso', 'aggiornamento', 'arrivi', 'aspetto', 'bozze', 'cambioDiNome', 'capito', 'cervello', 'chat', 'claudeCode', 'collegamenti', 'configura', 'stile', 'decisioni', 'dirette', 'fonti', 'giorno', 'giro', 'invii', 'manifestSlack', 'modo', 'nome', 'ordini', 'permessi', 'persona', 'persone', 'pr', 'prAttive', 'primoAvvio', 'riunioni', 'sessioni', 'suMisura', 'task', 'taskManager', 'tuaMemoria', 'tunnel', ...(process.platform === 'darwin' ? ['mac', 'barra'] : [])].sort(), 'le voci «mac» e «barra» solo sul Mac');
  // Slack, posta e calendario: niente collegato, e con i dati di esempio niente «cosa ho capito» né PR da GitHub
  assert.deepEqual(Object.keys(s.dirette), ['slack', 'posta', 'calendario', ...SERVIZI.map((x) => x.id)]);
  assert.ok(Object.values(s.dirette).every((d) => d.collegata === false));
  assert.deepEqual([s.capito, s.prAttive], [null, false]);
  // se Claude Code c'è dipende dal computer: si dice sempre con un sì o un no
  assert.equal(typeof s.claudeCode.trovato, 'boolean');
  assert.equal(JSON.parse(s.manifestSlack).display_information.name, 'Assistente (sola lettura)');
  assert.equal(s.collegamenti, null, 'senza un elenco di fonti nella configurazione il riquadro non c\'è');
  assert.deepEqual(s.cervello, { acceso: false, dal: null, inCoda: 0, freno: false, fermo: null });
  assert.equal(s.modo, 'esempio');
  assert.deepEqual([s.pr, s.sessioni, s.fonti], [[], [], null], 'in modalità esempio le fonti vere non ci sono');
  // senza scelte: il nome neutro di base, il tema scuro, la home ancora da comporre e il benvenuto da fare
  assert.equal(s.nome, 'Assistente');
  assert.equal(s.accento, '#22c55e');
  assert.deepEqual(s.aspetto, {
    assistente: 'Assistente', sceltoNome: false, persona: '', tema: 'scuro', accento: 'verde',
    colori: { accento: '#22c55e', suAccento: '#06130b', tema: 'scuro' },
    icona: { forma: 'punto', immagine: null }, home: { composta: false, riquadri: [] }, benvenuto: { fatto: false, chiuso: false }, desktop: false,
  });
  assert.deepEqual(s.aggiornamento, { fontiMinuti: s.aggiornamento.fontiMinuti });
  assert.deepEqual(Object.keys(s.giro).sort(), ['errori', 'esito', 'inCorso', 'minutiPrimaRiunione', 'ogniMinuti', 'prossimo', 'ultimo'].sort());
  assert.equal(s.giro.esito, 'ok');
  assert.equal(s.giro.prossimo, '2026-03-12T09:05:00.000Z');
  assert.equal(s.giorno.data, '2026-03-12');
  assert.ok(s.giorno.aggiornato);
  // quella di domani è alle 10 dell'ora locale (example/world.mjs): quanti minuti mancano dipende dal fuso del computer
  const ora = orologio();
  const domaniAlle10 = Math.round((new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + 1, 10, 0) - ora) / 60000);
  assert.deepEqual(s.riunioni.map((x) => [x.titolo, x.traMinuti, Boolean(x.brief)]), [['Call con Globex', 12, true], ['Punto sul pilota Acme', 50, true], ['Punto sul rollout Initech', domaniAlle10, false]]);
  assert.deepEqual(s.bozze.map((b) => [b.persona.nome, b.fonte, b.stato, b.motivo]), [['Giulia Conti', 'gmail', 'pronta', 'risposta'],
    ['Mario Rossi', 'gmail', 'pronta', 'risposta'], ['Paolo Riva', 'gmail', 'pronta', 'risposta'], ['Tom Baker', 'slack', 'pronta', 'risposta']]);
  assert.ok(s.bozze.every((b) => b.testo && b.testo === b.testoProposto));
  assert.deepEqual(s.task.map((x) => [x.id, x.fonte, x.stato]), [['man_ES-12', 'manager', 'in corso'], ['man_ES-18', 'manager', 'da fare']]);
  assert.deepEqual(s.decisioni.map((d) => [d.tipo, d.stato]), [['cervello', 'aperta']]);
  assert.equal(s.persone.length, 16);
  assert.ok(s.persone.every((p) => p.nome && p.email && p.ultimoContatto));
  assert.deepEqual([s.tuaMemoria.personeTotali, s.tuaMemoria.vuota], [16, false]);
  assert.equal(s.chat.length, 2);
  assert.deepEqual(s.ordini, { aperti: 0 });
  assert.equal(JSON.stringify(s).includes('.token'), false);
});

test('/api/tutto prima del primo giro: tutto vuoto, senza errori', async (t) => {
  const { chiedi } = await accendi(t, { conGiro: false });
  const s = (await chiedi('/api/tutto')).json;
  assert.equal(s.giorno, null);
  assert.deepEqual([s.riunioni, s.bozze, s.task, s.decisioni, s.persone, s.chat], [[], [], [], [], [], []]);
  assert.equal(s.giro.ultimo, null);
  assert.equal(s.giro.esito, null);
});

/** Un PNG quadrato quanto basta per l'icona: la firma e la testa con le misure (il resto non si guarda). */
function pngFinto(lato) {
  const testa = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(testa, 0);
  testa.writeUInt32BE(13, 8);
  testa.write('IHDR', 12, 'latin1');
  testa.writeUInt32BE(lato, 16);
  testa.writeUInt32BE(lato, 20);
  return testa;
}

test('le scelte della persona: nella cartella dati, il nome cambia dappertutto, un valore sbagliato non salva niente', async (t) => {
  const { chiedi, config } = await accendi(t);
  const manda = (corpo) => chiedi('/api/aspetto', { metodo: 'POST', corpo });
  const file = path.join(config.cartellaDati, 'aspetto.json');
  // ogni riquadro con la sua casella e la sua misura, anche lontano e con caselle vuote in mezzo
  const home = { riquadri: [{ tipo: 'frase', colonna: 2, riga: 1, larghezza: 3, altezza: 1 }, { tipo: 'chat', colonna: 4, riga: 4, larghezza: 1, altezza: 3 }] };
  const r = await manda({ assistente: 'Orsa', persona: 'Marta', tema: 'chiaro', accento: 'azzurro', icona: { forma: 'rombo' }, home, benvenuto: { fatto: true } });
  assert.equal(r.codice, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.desktop, false, 'senza installabile nessuna icona sul Desktop');
  assert.equal(r.json.aspetto.assistente, 'Orsa');
  assert.deepEqual(r.json.aspetto.colori, { accento: '#0369a1', suAccento: '#ffffff', tema: 'chiaro' });
  // le scelte stanno in un file loro nella cartella dati, non nella configurazione (che il cervello può leggere)
  const salvate = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(salvate, { assistente: 'Orsa', persona: 'Marta', tema: 'chiaro', accento: 'azzurro', icona: { forma: 'rombo' }, home: { composta: true, ...home }, benvenuto: { fatto: true } });
  const s = (await chiedi('/api/tutto')).json;
  assert.deepEqual([s.nome, s.persona, s.accento, s.aspetto.home.composta], ['Orsa', 'Marta', '#0369a1', true]);
  assert.deepEqual([config.nome, config.persona, config.base.nome], ['Orsa', 'Marta', 'Assistente'], 'chi usa la configurazione vede il nome scelto');

  // un valore sbagliato: 400 con la frase che dice cosa correggere, e le scelte restano quelle di prima
  const sbagliati = [
    [{ tema: 'toString' }, /Il tema può essere «scuro» oppure «chiaro»/],
    [{ tema: 'constructor', assistente: 'Altro' }, /Il tema può essere/],
    [{ accento: '#ff0000' }, /Il colore può essere uno di questi: verde, turchese/],
    [{ assistente: '<b>Orsa</b>' }, /Un nome può avere lettere/],
    [{ persona: 'x'.repeat(31) }, /al massimo 30 caratteri/],
    [{ home: { riquadri: [{ tipo: 'frase', misura: 'enorme' }] } }, /colonna, riga, larghezza e altezza/],
    [{ home: { riquadri: [{ tipo: 'chat', colonna: 1, riga: 1, larghezza: 1, altezza: 1 }] } }, /non può essere più piccolo/],
    [{ home: { riquadri: [{ tipo: 'persone', colonna: 4, riga: 1, larghezza: 2, altezza: 1 }] } }, /esce dalla griglia/],
    [{ home: { riquadri: [{ tipo: 'persone', colonna: 1, riga: 1, larghezza: 2, altezza: 2 }, { tipo: 'fonti', colonna: 2, riga: 2, larghezza: 1, altezza: 1 }] } }, /stessa casella/],
    [{ home: { riquadri: [{ tipo: 'frase', misura: 'largo' }, { tipo: 'frase', misura: 'alto' }] } }, /una volta sola/],
    [{ home: { riquadri: [{ tipo: '__proto__', misura: 'largo' }] } }, /Uno dei riquadri non lo conosco/],
    [{ home: { riquadri: Array.from({ length: 17 }, () => ({ tipo: 'frase', misura: 'piccolo' })) } }, /al massimo 16 riquadri/],
    [{ icona: { forma: 'stella-cadente' } }, /La forma può essere una di queste/],
    [{ icona: { immagine: 'data:image/svg+xml;base64,PHN2Zz4=' } }, /L'immagine deve essere un PNG, un WebP o un JPEG/],
    [{ segreto: 1 }, /Non conosco la scelta «segreto»/],
    [[1, 2], /non è un JSON valido/],
  ];
  for (const [corpo, frase] of sbagliati) {
    const no = await manda(corpo);
    assert.equal(no.codice, 400, JSON.stringify(corpo).slice(0, 80));
    assert.match(no.json.errore, frase, JSON.stringify(corpo).slice(0, 80));
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), salvate);
  assert.equal(config.nome, 'Orsa');

  // un nome vuoto torna al nome di base; i cambi si sommano a quelli di prima
  await manda({ assistente: '' });
  const dopo = (await chiedi('/api/tutto')).json;
  assert.deepEqual([dopo.nome, dopo.aspetto.sceltoNome, dopo.aspetto.tema], ['Assistente', false, 'chiaro']);
});

test('l\'icona del Desktop: solo se l\'installabile l\'ha messa, solo un PNG quadrato, controllata prima di salvare', async (t) => {
  const { chiedi, config } = await accendi(t, { ritocca: (c) => ({ ...c, icona: path.join(path.dirname(c.cartellaDati), 'icona', 'assistente.ico') }) });
  const manda = (corpo) => chiedi('/api/aspetto', { metodo: 'POST', corpo });
  assert.equal((await chiedi('/api/tutto')).json.aspetto.desktop, true);
  const png = pngFinto(64);
  const r = await manda({ icona: { forma: 'anello' }, ico: `data:image/png;base64,${png.toString('base64')}` });
  assert.equal(r.codice, 200);
  assert.equal(r.json.desktop, true);
  const ico = fs.readFileSync(config.icona);
  assert.deepEqual([...ico.subarray(0, 8)], [0, 0, 1, 0, 1, 0, 64, 64], 'una testa .ico con un\'immagine 64×64');
  assert.ok(ico.subarray(22).equals(png), 'dentro c\'è il PNG così com\'è');
  assert.equal(fs.existsSync(`${config.icona}.nuova`), false);

  // un'icona che non va: 400, e né l'icona né le altre scelte cambiano
  for (const [cattiva, frase] of [['data:image/png;base64,AAAA', /deve essere un PNG/], ['data:image/jpeg;base64,AAAA', /deve essere un PNG/], [12, /deve essere un PNG/],
    [`data:image/png;base64,${Buffer.concat([pngFinto(64).subarray(0, 16), Buffer.from([0, 0, 0, 64, 0, 0, 0, 32])]).toString('base64')}`, /quadrata/],
    [`data:image/png;base64,${pngFinto(512).toString('base64')}`, /da 16 a 256 pixel/]]) {
    const no = await manda({ tema: 'chiaro', ico: cattiva });
    assert.equal(no.codice, 400, String(cattiva).slice(0, 40));
    assert.match(no.json.errore, frase);
  }
  assert.equal((await chiedi('/api/tutto')).json.aspetto.tema, 'scuro');
  assert.ok(fs.readFileSync(config.icona).equals(ico));
});

test('senza installabile l\'icona mandata dalla pagina non si scrive da nessuna parte', async (t) => {
  const { chiedi, config } = await accendi(t);
  const r = await chiedi('/api/aspetto', { metodo: 'POST', corpo: { icona: { forma: 'rombo' }, ico: 'data:image/png;base64,AAAA' } });
  assert.equal(r.codice, 200);
  assert.equal(r.json.desktop, false);
  assert.equal(config.icona, null);
  assert.deepEqual(fs.readdirSync(config.cartellaDati).filter((f) => f.endsWith('.ico')), []);
});

test('una home salvata con un riquadro che non esiste non dà errore: quel riquadro si salta', async (t) => {
  const { chiedi, config } = await accendi(t, { conGiro: false });
  fs.writeFileSync(path.join(config.cartellaDati, 'aspetto.json'), JSON.stringify({ home: { composta: true, riquadri: [
    { tipo: 'decidere', colonna: 1, riga: 1, larghezza: 2, altezza: 1 },
    { tipo: 'unaltro', colonna: 3, riga: 1, larghezza: 2, altezza: 1 },
    { tipo: 'task', colonna: 1, riga: 2, larghezza: 2, altezza: 2 },
  ] } }));
  const r = await chiedi('/api/tutto');
  assert.equal(r.codice, 200);
  assert.equal(r.json.aspetto.home.composta, true);
  assert.deepEqual(r.json.aspetto.home.riquadri.map((q) => [q.tipo, q.colonna, q.riga]), [['decidere', 1, 1], ['task', 1, 2]]);
  // e le altre scelte si cambiano come sempre
  assert.equal((await chiedi('/api/aspetto', { metodo: 'POST', corpo: { tema: 'chiaro' } })).codice, 200);
});

test('la scheda di una persona: trovata per nome o per email, con i collegati; non trovata dice come chiederla', async (t) => {
  const { chiedi, dati } = await accendi(t);
  const r = await chiedi('/api/persona?nome=giulia%20conti');
  assert.equal(r.codice, 200);
  assert.equal(r.json.persona.nome, 'Giulia Conti');
  assert.equal(r.json.persona.provvisoria, true);
  assert.ok(r.json.persona.storia.promesse.length >= 1 && r.json.persona.storia.contatti.length >= 3);
  const bozza = dati.leggiBozze().find((b) => b.persona.nome === 'Giulia Conti').id;
  assert.deepEqual(r.json.collegati, { bozze: [bozza], task: [], riunioni: ['esempio-2026-03-12-globex'] });
  assert.equal((await chiedi('/api/persona?nome=giulia.conti%40globex.example')).json.persona.nome, 'Giulia Conti');

  const manca = await chiedi('/api/persona?nome=Nessuno');
  assert.equal(manca.codice, 404);
  assert.match(manca.json.errore, /Non ho ancora una scheda di «Nessuno»\. Chiedila in chat/);
  assert.equal((await chiedi('/api/persona')).codice, 400);
  assert.equal((await chiedi(`/api/persona?nome=${'x'.repeat(300)}`)).codice, 400);
});

test('un messaggio della chat diventa una riga «tu» e un ordine, e sveglia l\'esecutore', async (t) => {
  const { chiedi, dati, svegliato } = await accendi(t);
  const r = await chiedi('/api/messaggio', { metodo: 'POST', corpo: { testo: '  chi è Mario Rossi?  ' } });
  assert.equal(r.codice, 200);
  assert.equal(r.json.ok, true);
  const [ordine] = dati.ordiniNuovi();
  assert.equal(ordine.id, r.json.ordine);
  assert.equal(ordine.testo, 'chi è Mario Rossi?');
  const ultimo = dati.chat().at(-1);
  assert.deepEqual([ultimo.da, ultimo.testo, ultimo.ordine], ['tu', 'chi è Mario Rossi?', ordine.id]);
  assert.equal(svegliato(), 1);
  assert.equal((await chiedi('/api/tutto')).json.ordini.aperti, 1);

  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: { testo: '' } })).codice, 400);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: { testo: 'x'.repeat(2001) } })).codice, 400);
  assert.equal((await chiedi('/api/messaggio', { metodo: 'POST', corpo: { testo: 42 } })).codice, 400);
});

test('il Sì a una domanda la chiude subito, scrive l\'ordine, e non si può rispondere due volte', async (t) => {
  const { chiedi, dati } = await accendi(t);
  const id = dati.leggiDecisioni()[0].id;
  assert.equal((await chiedi('/api/decisione', { metodo: 'POST', corpo: { id, risposta: 'forse' } })).codice, 400);
  assert.equal((await chiedi('/api/decisione', { metodo: 'POST', corpo: { id: 'dec_nonesiste', risposta: 'si' } })).codice, 404);

  const r = await chiedi('/api/decisione', { metodo: 'POST', corpo: { id, risposta: 'si' } });
  assert.equal(r.codice, 200);
  assert.equal(dati.leggiDecisioni()[0].stato, 'si');
  assert.deepEqual(dati.ordiniNuovi().map((o) => o.decisione), [{ id, risposta: 'si' }]);
  assert.match(dati.chat().at(-1).testo, /^Sì · Per la call con Noah Fischer metto martedì mattina/);
  assert.equal((await chiedi('/api/tutto')).json.decisioni.length, 0);

  assert.equal((await chiedi('/api/decisione', { metodo: 'POST', corpo: { id, risposta: 'no' } })).codice, 409);
  assert.equal(dati.ordiniNuovi().length, 1);
});

test('le azioni sulle bozze e sui task si vedono subito', async (t) => {
  const { chiedi, dati } = await accendi(t);
  const bozza = dati.leggiBozze()[0];
  const salva = await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: bozza.id, azione: 'salva', testo: 'Ciao Giulia, con parole mie.' } });
  assert.equal(salva.codice, 200);
  assert.deepEqual([dati.leggiBozze()[0].modificata, dati.leggiBozze()[0].testo], [true, 'Ciao Giulia, con parole mie.']);
  // «Torna alla bozza proposta»
  assert.equal((await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: bozza.id, azione: 'ripristina' } })).codice, 200);
  assert.deepEqual([dati.leggiBozze()[0].modificata, dati.leggiBozze()[0].testo], [false, bozza.testoProposto]);

  assert.equal((await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: bozza.id, azione: 'inviata' } })).codice, 200);
  const tutto = (await chiedi('/api/tutto')).json;
  assert.equal(tutto.bozze.at(-1).id, bozza.id, 'le bozze chiuse vanno dopo quelle pronte');
  assert.equal(tutto.bozze.at(-1).stato, 'inviata');

  assert.equal((await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: bozza.id, azione: 'spedisci' } })).codice, 400);
  assert.equal((await chiedi('/api/bozza', { metodo: 'POST', corpo: { id: 'bozza_nonesiste', azione: 'scarta' } })).codice, 404);

  const stato = () => dati.leggiTask().find((x) => x.id === 'man_ES-18').stato;
  assert.equal((await chiedi('/api/task', { metodo: 'POST', corpo: { id: 'man_ES-18', azione: 'fatto' } })).codice, 200);
  assert.equal(stato(), 'fatto');
  assert.equal((await chiedi('/api/task', { metodo: 'POST', corpo: { id: 'man_ES-18', azione: 'riapri' } })).codice, 200);
  assert.equal(stato(), 'da fare');
  assert.equal((await chiedi('/api/task', { metodo: 'POST', corpo: { id: 'man_ES-18', azione: 'cancella' } })).codice, 400);
  assert.equal((await chiedi('/api/task', { metodo: 'POST', corpo: { id: 'man_ES-404', azione: 'fatto' } })).codice, 404);
});

test('«fai un giro adesso» scrive un ordine solo, anche premendo più volte', async (t) => {
  const { chiedi, dati, svegliato } = await accendi(t, { conGiro: false });
  assert.equal((await chiedi('/api/giro', { metodo: 'POST', corpo: {} })).codice, 200);
  assert.equal((await chiedi('/api/giro', { metodo: 'POST', corpo: {} })).codice, 200);
  assert.deepEqual(dati.ordiniNuovi().map((o) => o.tipo), ['giro']);
  assert.equal(svegliato(), 2);
});

// Le fonti per le prove del collegamento guidato. I programmi non esistono apposta: anche se per sbaglio partisse
// il lanciatore vero, non si aprirebbe niente.
const FONTI_GUIDATE = [
  { id: 'codice', nome: 'GitHub', tipo: 'comando', comando: ['programma-di-prova-che-non-esiste', 'auth', 'status'], avvia: ['programma-di-prova-che-non-esiste', 'auth', 'login', '--web'] },
  { id: 'log', nome: 'Log', tipo: 'comando', comando: ['programma-di-prova-che-non-esiste', 'sts'] },
  { id: 'posta', nome: 'Posta', tipo: 'cervello', voce: 'posta' },
  { id: 'esempio', nome: 'Esempio', tipo: 'fisso', stato: 'collegata' },
];

function terminaleFinto() {
  const aperti = [];
  const apriTerminale = async ({ comando, titolo }) => {
    aperti.push({ comando, titolo });
    return { comando: comando.join(' ') };
  };
  return { apriTerminale, aperti };
}

test('il clic su una fonte: «Avvia il collegamento» apre il login della configurazione, mai uno mandato dalla pagina', async (t) => {
  const finto = terminaleFinto();
  const { chiedi, orologio } = await accendi(t, { conGiro: false, extra: { fonti: { elenco: FONTI_GUIDATE } }, collegamento: { apriTerminale: finto.apriTerminale } });
  const fonte = (corpo) => chiedi('/api/fonte', { metodo: 'POST', corpo });

  // la pagina prova a mandare un comando suo: si ignora, parte quello della configurazione
  const aperta = await fonte({ id: 'codice', azione: 'avvia', comando: ['calc.exe'], avvia: ['calc.exe'] });
  assert.equal(aperta.codice, 200);
  assert.match(aperta.json.messaggio, /Si è aperta una finestra con «programma-di-prova-che-non-esiste auth login --web»: finisci lì il login/);
  assert.deepEqual(finto.aperti, [{ comando: ['programma-di-prova-che-non-esiste', 'auth', 'login', '--web'], titolo: 'Assistente - GitHub' }], 'il nome dell\'assistente nel titolo della finestra');

  // un secondo clic subito dopo non apre una seconda finestra; dopo 15 secondi sì
  assert.equal((await fonte({ id: 'codice', azione: 'avvia' })).codice, 429);
  orologio.avanti(0.5);
  assert.equal((await fonte({ id: 'codice', azione: 'avvia' })).codice, 200);
  assert.equal(finto.aperti.length, 2);

  // senza comando di collegamento, con un id che non c'è, con un'azione strana: niente
  assert.equal((await fonte({ id: 'log', azione: 'avvia' })).codice, 409);
  assert.equal((await fonte({ id: 'non-c-e', azione: 'avvia' })).codice, 404);
  assert.equal((await fonte({ id: ['codice'], azione: 'avvia' })).codice, 404);
  assert.equal((await fonte({ id: 'codice', azione: 'cancella' })).codice, 400);
  assert.equal(finto.aperti.length, 2);

  // senza token o da un altro sito non si apre niente
  assert.equal((await chiedi('/api/fonte', { metodo: 'POST', corpo: { id: 'codice', azione: 'avvia' }, senza: ['X-Jarvis-Token'] })).codice, 403);
  assert.equal((await chiedi('/api/fonte', { metodo: 'POST', corpo: { id: 'codice', azione: 'avvia' }, intestazioni: { Origin: 'https://sito-cattivo.example' } })).codice, 403);
  assert.equal(finto.aperti.length, 2);
});

test('il clic su una fonte: se la finestra non si apre lo dice, e si può riprovare subito', async (t) => {
  let volte = 0;
  const apriTerminale = async () => {
    volte += 1;
    throw new ErroreJarvis('Su questo computer non trovo il programma «gh»: installalo, poi riprova.', { http: 409 });
  };
  const { chiedi } = await accendi(t, { conGiro: false, extra: { fonti: { elenco: FONTI_GUIDATE } }, collegamento: { apriTerminale } });
  const prima = await chiedi('/api/fonte', { metodo: 'POST', corpo: { id: 'codice', azione: 'avvia' } });
  assert.deepEqual([prima.codice, prima.json.errore], [409, 'Su questo computer non trovo il programma «gh»: installalo, poi riprova.']);
  assert.equal((await chiedi('/api/fonte', { metodo: 'POST', corpo: { id: 'codice', azione: 'avvia' } })).codice, 409);
  assert.equal(volte, 2, 'dopo un errore non si aspettano 15 secondi');
});

test('«Verifica adesso»: rifà il controllo della configurazione; un esempio non si verifica', async (t) => {
  const lanciati = [];
  const prove = { comando: async (comando) => (lanciati.push(comando.join(' ')), { stato: 'collegata', dettaglio: null }) };
  const { chiedi, dati } = await accendi(t, { conGiro: false, extra: { fonti: { elenco: FONTI_GUIDATE } }, collegamento: { apriTerminale: terminaleFinto().apriTerminale, prove } });
  const verifica = (id) => chiedi('/api/fonte', { metodo: 'POST', corpo: { id, azione: 'verifica' } });

  const comando = await verifica('codice');
  assert.deepEqual([comando.codice, comando.json.stato, comando.json.messaggio], [200, 'collegata', 'GitHub: collegata.']);
  assert.deepEqual(lanciati, ['programma-di-prova-che-non-esiste auth status'], 'il controllo della configurazione, non il login');
  const tutto = await chiedi('/api/tutto');
  const codice = tutto.json.collegamenti.voci.find((v) => v.id === 'codice');
  assert.deepEqual([codice.stato, codice.avvia], ['collegata', 'programma-di-prova-che-non-esiste auth login --web']);

  // un esempio non si verifica; le fonti del cervello in modalità esempio nemmeno
  assert.equal((await verifica('esempio')).codice, 409);
  assert.match((await verifica('posta')).json.errore, /solo in modalità vero/);
  assert.equal(dati.ordiniNuovi().length, 0);
});

test('«Verifica adesso» su una fonte del cervello, in modalità vero: con il cervello spento lo dice, acceso gli chiede di rileggere', async (t) => {
  const { chiedi, dati, svegliato } = await accendi(t, {
    conGiro: false,
    extra: { fonti: { elenco: FONTI_GUIDATE } },
    collegamento: { apriTerminale: terminaleFinto().apriTerminale },
    ritocca: (c) => ({ ...c, modo: 'vero' }),
  });
  const verifica = () => chiedi('/api/fonte', { metodo: 'POST', corpo: { id: 'posta', azione: 'verifica' } });
  const spento = await verifica();
  assert.deepEqual([spento.codice, /cervello è spento/.test(spento.json.errore)], [409, true]);
  assert.equal(dati.ordiniPerCervello({ tutti: true }).length, 0);

  dati.scriviCervello(process.pid);
  t.after(() => dati.togliCervello(process.pid));
  assert.equal((await verifica()).codice, 200);
  assert.equal((await verifica()).codice, 200, 'premere due volte non fa due letture');
  assert.deepEqual(dati.ordiniPerCervello({ tutti: true }).map((o) => o.tipo), ['fonti']);
  assert.equal(svegliato(), 2);
});

test('una seconda copia sulla stessa porta non parte e non tocca il token', async (t) => {
  const { config, dati, server } = await accendi(t, { conGiro: false });
  await assert.rejects(
    () => avviaServer({ config: { ...config, porta: server.porta }, dati }),
    (e) => /già occupata/.test(e.message),
  );
  assert.equal(dati.leggiOCreaToken(), server.token);
});
