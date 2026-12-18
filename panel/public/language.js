// La lingua della pagina. Le viste scrivono in italiano, sempre: qui sta lo strato che, quando la configurazione dice
// `"lingua": "en"`, traduce quello che hanno scritto un attimo prima che entri nella pagina. Le viste non lo sanno.
//
// Il server scrive la lingua in <html lang="…"> (panel/server.mjs). Con l'italiano qui non succede niente.
//
// Cosa si traduce: i testi e quattro attributi (title, aria-label, placeholder, alt). Cosa no, mai:
//   - quello che ha scritto una persona: le caselle di testo, i titoli e i nomi (DELLE_PERSONE), e ogni elemento con
//     translate="no" o con un lang suo;
//   - i comandi e il codice (<code>, <pre>), gli indirizzi, i valori mandati al server (value, data-…).
//
// Come: prima la frase intera nel dizionario (language-en.js), poi i modelli per le frasi con una parte che cambia, poi i
// pezzi separati da « · ». Una frase che non si conosce resta com'è: si vede l'italiano, mai una traduzione a metà.
//
// Funzioni pure, senza DOM: le usano il browser (app.js, quickbar.js…) e le prove in Node (test/language.test.mjs).

import { COLORI, FRASI, GIORNI, MESI, MESI_BREVI, MODELLI } from './language-en.js';

export const LINGUE = ['it', 'en'];

const ATTRIBUTI = /(\s(?:title|aria-label|placeholder|alt)=")([^"]*)(")/g;
// il contenuto di questi elementi non si traduce (i loro attributi sì)
const FERMI = new Set(['textarea', 'script', 'style', 'code', 'pre', 'svg']);
// le classi delle viste che tengono parole di una persona: nomi, titoli, messaggi ricevuti, regole scritte da lei
const DELLE_PERSONE = new Set(['nome', 'persona-riga-nome', 'task-titolo', 'pr-titolo', 'tardi-titolo', 'estratto-testo', 'inviati-testo', 'scrivo-regola', 'sm-passi', 'sm-frasi', 'capito-argomento', 'bozza-anteprima']);
// le note dell'assistente dentro uno di quelli: «Bozza:», la data di una frase
const DELL_ASSISTENTE = new Set(['anteprima-cosa', 'discreto']);
const SENZA_FINE = new Set(['area', 'base', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr', 'path', 'rect', 'circle']);

const LETTERE = /\p{L}/u;
const ENTITA = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'', '&nbsp;': '\u00a0' };
const PROTETTE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };
const leggi = (testo) => testo.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITA[e]);
const proteggi = (testo) => testo.replace(/[&<>"']/g, (c) => PROTETTE[c]);

// ───────────────────────────── i modelli ─────────────────────────────

// Nei modelli le parti che cambiano sono fra graffe, con un numero se sono più d'una: {n} un numero («81,6» → «81.6»),
// {q} un testo che resta com'è (un titolo), {p} il nome di una persona o la sua email, {e} un elenco di nomi («Anna, Ugo e Ida» → «Anna, Ugo and Ida»),
// {t} un testo che si traduce a sua volta («ieri», «tra 12 minuti»), {s} più pezzi separati da «; », ognuno tradotto,
// {v} un testo che si traduce se si conosce, se no resta com'è (il nome di una fonte),
// {x} come {q} ma anche di più frasi (le parole di una persona), {r} come {v} ma anche di più frasi (un errore riportato). Un {q} e un {e} non scavalcano la fine di una frase né un «; ».
const BUCO = /\{([nqpetsvxr])(\d?)\}/g;
const UNA_FRASE = '((?:(?!(?<=\\p{L}{2})[.!?] \\p{Lu}|; |[«»]).)+?)';
const NOME = '(\\S+@\\S+|\\p{Lu}[\\p{L}\'’.-]*(?: (?:\\p{Lu}|de |di |da |van |von )[\\p{L}\'’. -]*?){0,4})';
const FORME = { n: '(\\d+(?:[.,]\\d+)*)', q: UNA_FRASE, p: NOME, e: UNA_FRASE, t: '(.+?)', v: UNA_FRASE, s: '(.+?)', x: '(.+)', r: '(.+)' };

function compila([italiano, inglese]) {
  const buchi = [];
  let schema = '';
  let fino = 0;
  for (const m of italiano.matchAll(BUCO)) {
    schema += italiano.slice(fino, m.index).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + FORME[m[1]];
    buchi.push(m[0]);
    fino = m.index + m[0].length;
  }
  schema += italiano.slice(fino).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // le parti fisse si cercano prima dello schema: quasi sempre basta questo per dire di no, e su un testo lungo conta
  const fisse = italiano.replace(BUCO, '\n').split('\n').filter(Boolean);
  return { schema: new RegExp(`^${schema}$`, 'su'), buchi, inglese, fisse, peso: italiano.replace(BUCO, '').length };
}

// i più precisi prima: vince il modello con più parole sue
const COMPILATI = MODELLI.map(compila).sort((a, b) => b.peso - a.peso);

/** «81,6» → «81.6», «1.234» → «1,234». */
function numeroInglese(n) {
  return n.replace(/[.,]/g, (c) => (c === ',' ? '.' : ','));
}

const SETTIMANA = Object.keys(GIORNI).join('|');
const MESE = Object.keys(MESI).join('|');
const MESE_BREVE = Object.keys(MESI_BREVI).join('|');
const DATA_LUNGA = new RegExp(`^(?:(${SETTIMANA}) )?(\\d{1,2}) (${MESE})(?: (\\d{4}))?$`, 'i');
const DATA_BREVE = new RegExp(`^(\\d{1,2}) (${MESE_BREVE})(?: (\\d{4}))?(?: (\\d{2}:\\d{2}))?$`, 'i');

function data(testo) {
  let m = DATA_LUNGA.exec(testo);
  if (m) return `${m[1] ? `${GIORNI[m[1].toLowerCase()]} ` : ''}${m[2]} ${MESI[m[3].toLowerCase()]}${m[4] ? ` ${m[4]}` : ''}`;
  m = DATA_BREVE.exec(testo);
  if (m) return `${m[1]} ${MESI_BREVI[m[2].toLowerCase()]}${m[3] ? ` ${m[3]}` : ''}${m[4] ? ` ${m[4]}` : ''}`;
  return null;
}

// ───────────────────────────── una frase ─────────────────────────────

const iniziale = (testo, come) => testo.charAt(0)[come]() + testo.slice(1);

function esatta(testo) {
  if (Object.hasOwn(FRASI, testo)) return FRASI[testo];
  const quando = data(testo);
  if (quando !== null) return quando;
  // la stessa frase con l'iniziale dell'altra forma: «Scade oggi» e «scade oggi»
  const minuscola = iniziale(testo, 'toLowerCase');
  if (minuscola !== testo && Object.hasOwn(FRASI, minuscola)) return iniziale(FRASI[minuscola], 'toUpperCase');
  const maiuscola = iniziale(testo, 'toUpperCase');
  if (maiuscola !== testo && Object.hasOwn(FRASI, maiuscola)) return iniziale(FRASI[maiuscola], 'toLowerCase');
  return null;
}

// un modello fatto quasi solo di parti che cambiano («{t}, {t1}») serve a una riga corta: su un messaggio lungo
// proverebbe ogni combinazione per niente
const POCHE_PAROLE = 8;
const BREVE = 260;
const LUNGO = 1200;

function modello(testo, livello) {
  if (testo.length > LUNGO) return null;
  for (const prova of [testo, iniziale(testo, 'toLowerCase')]) {
    for (const { schema, buchi, inglese, fisse, peso } of COMPILATI) {
      if (peso < POCHE_PAROLE && prova.length > BREVE) continue;
      if (!fisse.every((f) => prova.includes(f))) continue;
      const m = schema.exec(prova);
      if (!m) continue;
      const valori = {};
      let riuscito = true;
      buchi.forEach((buco, i) => {
        const valore = m[i + 1];
        if (buco[1] === 'n') valori[buco] = numeroInglese(valore);
        else if ('qpx'.includes(buco[1])) valori[buco] = valore;
        else if ('vr'.includes(buco[1])) valori[buco] = cerca(valore, livello + 1) ?? valore;
        else if (buco[1] === 'e') valori[buco] = valore.replace(/ ed? (?=[^,]*$)/, ' and ');
        else {
          const pezzi = buco[1] === 's' ? valore.split('; ') : [valore];
          const tradotti = pezzi.map((p) => cerca(p, livello + 1) ?? (LETTERE.test(p) ? null : p));
          if (tradotti.includes(null)) riuscito = false;
          valori[buco] = tradotti.join('; ');
        }
      });
      if (!riuscito) continue;
      const fuori = inglese.replace(BUCO, (buco) => valori[buco] ?? buco);
      return prova === testo ? fuori : iniziale(fuori, 'toUpperCase');
    }
    if (prova === iniziale(testo, 'toLowerCase')) break;
  }
  return null;
}

const cercate = new Map();

/** La traduzione di un testo, oppure `null` se non si conosce. Lo stesso pezzo si cerca una volta sola. */
function cerca(testo, livello = 0) {
  if (livello > 5) return null;
  const gia = cercate.get(testo);
  // un «non si conosce» può dipendere dal limite di profondità: vale solo da lì in giù
  if (gia && (gia.trovata !== null || gia.livello <= livello)) return gia.trovata;
  const trovata = cercaDavvero(testo, livello);
  if (cercate.size > 8000) cercate.clear();
  cercate.set(testo, { trovata, livello });
  return trovata;
}

function cercaDavvero(testo, livello) {
  const esattamente = esatta(testo);
  if (esattamente !== null) return esattamente;
  // i pezzi di una riga: «3 contatti · ultimo contatto ieri · Globex». Quelli che non si conoscono sono nomi e titoli.
  // Un « · » fra virgolette sta dentro un titolo, e lì non si taglia
  if (testo.replace(/«[^»]*»/g, '').includes(' · ')) {
    const pezzi = testo.split(/ · (?![^«]*»)/);
    const tradotti = pezzi.map((p) => cerca(p.trim(), livello + 1));
    if (tradotti.some((p) => p !== null)) return tradotti.map((p, i) => p ?? pezzi[i]).join(' · ');
  }
  const diretta = intera(testo, livello);
  if (diretta !== null) return diretta;
  // più frasi in fila: si traducono solo se si conoscono tutte, se no resta tutto com'è. Si prova ogni volta con il
  // pezzo più lungo: «In tempo reale: in arrivo.» è una frase sola
  const frasi = testo.split(/(?<=[.!?:;]) (?=\S)/u);
  if (frasi.length < 2 || frasi.length > 12) return null;
  const tradotte = [];
  for (let i = 0; i < frasi.length;) {
    let fino = frasi.length;
    let pezzo = null;
    for (; fino > i; fino -= 1) {
      const insieme = frasi.slice(i, fino).join(' ');
      pezzo = LETTERE.test(insieme) ? intera(insieme, livello + 1) : insieme;
      if (pezzo !== null) break;
    }
    if (pezzo === null) return null;
    tradotte.push(pezzo);
    i = fino;
  }
  return tradotte.join(' ');
}

/** Un pezzo solo: nel dizionario, con un modello, oppure senza la punteggiatura attorno («, 3 da fare», «(scade oggi)»). */
function intera(testo, livello) {
  const diretta = esatta(testo) ?? modello(testo, livello);
  if (diretta !== null) return diretta;
  const m = /^([\s.,:;·()«»“”"\-–…!?]*)(.*?)([\s.,:;·()«»“”"\-–…!?]*)$/su.exec(testo);
  if (!m || !(m[1] || m[3]) || !LETTERE.test(m[2])) return null;
  const dentro = esatta(m[2]) ?? modello(m[2], livello);
  return dentro === null ? null : virgolette(m[1]) + dentro + virgolette(m[3]);
}

// Quello che il programma trova da solo, a cervello spento (testoPerLaChat in lib/search.mjs): le sue parole si
// traducono, i titoli e i testi che riporta no. Sotto una persona il testo è la sua scheda, con le etichette nostre.
const TROVATO = 'Ecco cosa ho trovato nella tua conoscenza (';
// il tipo di quello che ha trovato, sempre al singolare: con il dizionario di tutti «fatto» diventerebbe "done"
const TIPI = new Map([['documento', 'document'], ['regola', 'rule'], ['ricordo', 'memory'], ['fatto', 'fact'], ['persona', 'person'], ['task', 'task'], ['chat', 'chat']]);
const ETICHETTE = { 'Azienda': 'Company', 'Altri nomi': 'Other names', 'Fatti': 'Facts', 'Ruoli': 'Roles', 'Promesse': 'Promises', 'Si è parlato di': 'Talked about' };
const NELLA_SCHEDA = new RegExp(`(^|\\s)(${Object.keys(ETICHETTE).join('|')}):`, 'gu');

/** «15/12/2026» → «15 Dec 2026»: in inglese il giorno e il mese si scambierebbero. */
function dataInCifre(testo) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(testo);
  const mese = m && Object.values(MESI_BREVI)[m[2] - 1];
  return mese ? `${m[1]} ${mese} ${m[3]}` : null;
}

function trovato(testo) {
  let persona = false;
  return testo.split('\n').map((riga) => {
    if (riga.startsWith('· ')) {
      const pezzi = riga.slice(2).split(/ · (?![^«]*»)/);
      persona = pezzi[0] === 'persona';
      return `· ${pezzi.map((p, i) => (!i && TIPI.has(p) ? TIPI.get(p) : p.startsWith('«') ? virgolette(p) : esatta(p) ?? dataInCifre(p) ?? p.replace(/^(.+, )?da (?=\S)/u, '$1from '))).join(' · ')}`;
    }
    if (riga.startsWith('  ')) return persona ? riga.replace(NELLA_SCHEDA, (_, prima, e) => `${prima}${ETICHETTE[e]}:`) : riga;
    return cerca(riga) ?? riga;
  }).join('\n');
}

const virgolette = (testo) => testo.replace(/«/g, '“').replace(/»/g, '”');

const ricordate = new Map();

/** Una frase dall'italiano all'inglese. Quello che non si conosce torna com'è, spazi compresi. */
export function inInglese(frase) {
  const testo = String(frase ?? '');
  if (!LETTERE.test(testo)) return /[«»]/.test(testo) ? virgolette(testo) : testo.replace(/^(\s*\d+),(\d+\s*)$/, '$1.$2');
  const gia = ricordate.get(testo);
  if (gia !== undefined) return gia;
  // una riga alla volta: un messaggio della chat può averne più d'una
  const fuori = testo.startsWith(TROVATO) ? trovato(testo) : testo.split('\n').map((riga) => {
    const m = /^(\s*)(.*?)(\s*)$/su.exec(riga);
    const pulita = m[2].replace(/\s+/g, ' ');
    if (!pulita) return riga;
    const tradotta = cerca(pulita);
    return tradotta === null ? riga : m[1] + tradotta + m[3];
  }).join('\n');
  if (ricordate.size > 4000) ricordate.clear();
  ricordate.set(testo, fuori);
  return fuori;
}

// ───────────────────────────── una pagina ─────────────────────────────

/**
 * L'HTML scritto dalle viste, con i testi e gli attributi tradotti. Le viste proteggono ogni dato (esc), quindi qui un
 * «<» apre sempre un tag e un «>» lo chiude.
 * @param {string} html
 * @param {(frase: string) => string} [traduci]
 */
export function htmlInInglese(html, traduci = inInglese) {
  const intero = String(html);
  let fuori = '';
  let fermo = null; // l'elemento dentro cui non si traduce, con quanti dello stesso nome sono aperti
  let nota = null; // dentro quello, una nota dell'assistente che si traduce
  let colore = false; // dentro un pulsante dei colori
  let daTu = false; // dentro un messaggio della chat scritto dalla persona
  let citate = false; // nell'elenco delle fonti di una risposta: il titolo di un'email resta com'è, la data no
  const frase = (testo) => {
    if (colore && Object.hasOwn(COLORI, testo)) return COLORI[testo];
    return citate ? testo.split(' · ').map((p, i, tutti) => data(p) ?? dataInCifre(p) ?? (!i && tutti[1] && TIPI.has(p) ? TIPI.get(p) : p)).join(' · ') : traduci(testo);
  };
  for (const { 0: pezzo, index } of intero.matchAll(/<!--[\s\S]*?-->|<[^>]*>|[^<]+/g)) {
    if (pezzo[0] !== '<') {
      fuori += fermo && !nota ? pezzo : proteggi(frase(leggi(pezzo)));
      continue;
    }
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(pezzo);
    if (!m) {
      fuori += pezzo;
      continue;
    }
    const nome = m[2].toLowerCase();
    const chiude = Boolean(m[1]);
    const vuoto = SENZA_FINE.has(nome) || pezzo.endsWith('/>');
    const classi = / class="([^"]*)"/.exec(pezzo)?.[1].split(' ') ?? [];
    if (fermo) {
      if (!vuoto && nome === nota?.nome) nota.aperti += chiude ? -1 : 1;
      else if (!vuoto && !nota && !chiude && classi.some((c) => DELL_ASSISTENTE.has(c))) nota = { nome, aperti: 1 };
      if (!vuoto && nome === fermo.nome) fermo.aperti += chiude ? -1 : 1;
      if (nota?.aperti === 0) nota = null;
      if (fermo.aperti === 0) fermo = nota = null;
      fuori += pezzo;
      continue;
    }
    if (chiude) {
      if (nome === 'button') colore = false;
      if (nome === 'ul') citate = false;
      fuori += pezzo;
      continue;
    }
    if (nome === 'button') colore = pezzo.includes(' data-azione="aspetto-accento"');
    if (classi.includes('messaggio')) daTu = classi.includes('da-tu');
    const suo = / translate="no"/.test(pezzo);
    fuori += suo ? pezzo : pezzo.replace(ATTRIBUTI, (_, prima, valore, dopo) => prima + proteggi(frase(leggi(valore))) + dopo);
    const daFermare = FERMI.has(nome) || suo || (/ lang="/.test(pezzo) && nome !== 'html') || classi.some((c) => DELLE_PERSONE.has(c)) ||
      // nella chat: le parole della persona, e le risposte del cervello, che hanno sotto le loro fonti
      (classi.includes('messaggio-testo') && (daTu || (!intero.startsWith(TROVATO, index + pezzo.length) && /^[^<]*<\/p><[a-z]+ class="fonti/.test(intero.slice(index + pezzo.length)))));
    if (classi.includes('fonti') && nome === 'ul') citate = true;
    if (daFermare && !vuoto) fermo = { nome, aperti: 1 };
  }
  return fuori;
}

// ───────────────────────────── per la pagina aperta ─────────────────────────────

/** La lingua della pagina aperta, quella che il server ha scritto in <html lang>. Fuori dal browser è l'italiano. */
export const lingua = () => (globalThis.document?.documentElement?.lang === 'en' ? 'en' : 'it');

/** Una frase nella lingua della pagina: per i testi che il codice mette a mano (textContent, title, aria-label…). */
export function t(frase) {
  return lingua() === 'en' ? inInglese(frase) : frase;
}

/** L'HTML delle viste nella lingua della pagina. */
export function tHtml(html) {
  return lingua() === 'en' ? htmlInInglese(html) : html;
}
