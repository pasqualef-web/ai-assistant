// La memoria dei contatti: chi ha incontrato la persona, chi le ha scritto, quando e su cosa. Mai il testo.
//
// Si ricava da quello che il cervello e le fonti collegate hanno già letto in sola lettura e che l'assistente tiene
// nella sua cartella dati:
// - le riunioni (`riunioni.json`): quando, titolo, partecipanti;
// - i messaggi che aspettavano una risposta (`bozze.json`, solo quelli venuti da Slack o dalla posta): quando, da chi,
//   il canale o l'oggetto;
// - le schede preparate dal cervello (`persone.json`): azienda, ruolo, ultimi contatti.
//
// NON passa: il testo dei messaggi, gli estratti, le bozze di risposta, le note, i collegamenti, i task.
//
// In più, lo STORICO: le riunioni e i messaggi delle settimane passate, letti dalle fonti collegate dal pannello
// oppure dal cervello quando la persona glielo chiede (`assistant.mjs storico`, poi `fonte storico`). Stessi limiti.
//
// Le riunioni passate escono presto dai dati dell'assistente: per non perderle, ogni interazione vista finisce nel
// registro (`<cartella dati>/memoria/registro.json`, lib/memory-folder.mjs), che si accumula nel tempo. Da lì
// leggono «La tua memoria», «chi sa cosa su …», «di cosa si occupa» e la ricerca della chat.

import crypto from 'node:crypto';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { fileRegistro } from './memory-folder.mjs';
import { ErroreJarvis } from './errors.mjs';
import { aggiornaJson, leggiJson } from './file.mjs';
import { idDa } from './sources.mjs';
import { leggiDimenticati, senzaDimenticati } from './memory.mjs';
import { eGiorno, giornoLocale, istanteValido } from './time.mjs';

const EMAIL = /^[^\s<>@,;|]+@[^\s<>@,;|]+\.[^\s<>@,;|]+$/;
/** Le interazioni tenute nel registro: le più recenti. */
const MASSIMO_REGISTRO = 20000;

function riga(valore, massimo) {
  if (typeof valore !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const t = valore.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > massimo ? t.slice(0, massimo) : t;
}

function email(valore) {
  const t = riga(valore, 200).toLowerCase();
  return EMAIL.test(t) ? t : '';
}

function impronta(testo) {
  return crypto.createHash('sha1').update(testo).digest('hex').slice(0, 16);
}

/** La chiave di una persona nel registro: l'email se c'è, altrimenti il nome. */
function chiave(persona) {
  return persona.email || (persona.nome ? `nome:${persona.nome.toLowerCase()}` : '');
}

/** Che tipo di interazione è un contatto scritto in una scheda, dalla sua fonte. */
function tipoDaFonte(fonte) {
  if (/riunion|meeting|calend|call/i.test(fonte)) return 'meeting';
  if (/mail|posta|gmail|slack|chat|messag/i.test(fonte)) return 'message';
  return 'record';
}

/**
 * Le interazioni e le persone che si ricavano ADESSO dai dati dell'assistente. Funzione pura.
 * @param {{ riunioni: object[], bozze: object[], persone: object, adesso: Date }} cosa
 * @returns {{ interazioni: Record<string, object>, persone: Record<string, object> }}
 */
export function ricava({ riunioni = [], bozze = [], persone = {}, adesso = new Date() }) {
  const interazioni = {};
  const conosciute = {};
  const ricorda = (p, extra = {}) => {
    const k = chiave(p);
    if (!k) return null;
    const prima = conosciute[k] ?? { nome: '', email: '', azienda: '', ruolo: '' };
    conosciute[k] = {
      nome: p.nome || prima.nome,
      email: p.email || prima.email,
      azienda: extra.azienda || prima.azienda,
      ruolo: extra.ruolo || prima.ruolo,
    };
    return k;
  };
  const persona = (p) => ({ nome: riga(p?.nome, 120), email: email(p?.email) });

  for (const r of Array.isArray(riunioni) ? riunioni : []) {
    const inizio = istanteValido(r?.inizio);
    const titolo = riga(r?.titolo, 200);
    if (!inizio || !titolo || typeof r.id !== 'string') continue;
    const chi = (Array.isArray(r.partecipanti) ? r.partecipanti : []).slice(0, 50).map(persona).map((p) => ricorda(p)).filter(Boolean);
    if (chi.length === 0) continue;
    const minuti = Number.isInteger(r.minuti) && r.minuti > 0 ? r.minuti : 30;
    const finita = new Date(inizio).getTime() + minuti * 60000 < adesso.getTime();
    interazioni[`riunione:${impronta(r.id)}`] = { ts: inizio, kind: 'meeting', title: titolo, participants: [...new Set(chi)], owner_role: 'attendee', status: finita ? 'done' : 'open', canale: 'calendario', minuti };
  }

  for (const b of Array.isArray(bozze) ? bozze : []) {
    // solo i messaggi letti dalle fonti vere
    if (!['slack', 'gmail'].includes(b?.fonte)) continue;
    const quando = istanteValido(b.ricevuto);
    const k = ricorda(persona(b.persona));
    const titolo = b.fonte === 'gmail' ? riga(b.oggettoRicevuto, 200) || 'Email' : riga(b.dove, 200) || 'Slack';
    if (!quando || !k || typeof b.chiave !== 'string') continue;
    interazioni[`messaggio:${impronta(b.chiave)}`] = { ts: quando, kind: 'message', title: titolo, participants: [k], owner_role: 'other', status: b.stato === 'pronta' ? 'open' : 'done', canale: b.fonte === 'gmail' ? 'email' : 'slack' };
  }

  for (const p of Object.values(persone && typeof persone === 'object' ? persone : {})) {
    // solo le schede preparate dal cervello cercando nelle fonti
    if (p?.provvisoria !== true) continue;
    const ruolo = riga(p.ruolo, 120) || riga(p.storia?.ruoli?.[0]?.valore, 120);
    const k = ricorda(persona(p), { azienda: riga(p.azienda, 120), ruolo });
    if (!k) continue;
    for (const c of (Array.isArray(p.storia?.contatti) ? p.storia.contatti : []).slice(0, 20)) {
      const titolo = riga(c?.titolo, 200);
      if (!c || !eGiorno(c.quando) || !titolo) continue;
      interazioni[`scheda:${impronta(`${k}|${c.quando}|${titolo}`)}`] = { ts: `${c.quando}T12:00:00.000Z`, kind: tipoDaFonte(riga(c.fonte, 40)), title: titolo, participants: [k], owner_role: 'other', status: 'done' };
    }
  }
  return { interazioni, persone: conosciute };
}

/**
 * Quante persone ci sono: la stessa persona scritta con l'email e solo con il nome conta una volta.
 * @param {Record<string, object>} persone
 */
function contaPersone(persone) {
  const perNome = new Map();
  for (const p of Object.values(persone)) if (p?.email && p.nome) perNome.set(p.nome.toLowerCase(), p.email);
  return new Set(Object.keys(persone).map((k) => (k.startsWith('nome:') && perNome.get(k.slice(5))) || k)).size;
}

// ----- lo storico: le settimane passate, dalle fonti collegate o lette dal cervello ---------------------------------

const MASSIMI_STORICO = { riunioni: 1000, messaggi: 3000, persone: 2000, partecipanti: 50 };

/**
 * Controlla campo per campo lo storico letto dalle fonti (`assistant.mjs fonte storico`) e lo porta
 * nella forma del registro. Si tengono SOLO questi campi: delle riunioni id, titolo, inizio, durata, partecipanti;
 * dei messaggi id, fonte, quando, verso (ricevuto o inviato), le persone, il titolo (oggetto dell'email o nome del
 * canale) e, per la posta, l'id del thread; delle persone nome, email, azienda, ruolo. Qualunque altro campo (un testo, un estratto, un
 * collegamento) si ignora: non arriva da nessuna parte. Funzione pura.
 * @returns {{ interazioni: Record<string, object>, persone: Record<string, object>, tenute: object, scartate: number }}
 */
export function normalizzaStorico(json, adesso = new Date()) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new ErroreJarvis('Lo storico deve essere un oggetto con «riunioni», «messaggi» e «persone».');
  const elenco = (nome) => {
    const v = json[nome];
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) throw new ErroreJarvis(`Nello storico «${nome}» deve essere un elenco.`);
    return v.slice(0, MASSIMI_STORICO[nome]);
  };
  const riunioni = elenco('riunioni');
  const messaggi = elenco('messaggi');
  const schede = elenco('persone');
  const interazioni = {};
  const conosciute = {};
  let scartate = 0;
  const tenute = { riunioni: 0, messaggi: 0, persone: 0 };
  // niente prima di due anni fa, niente oltre un mese da adesso: date così sono sbagliate
  const minimo = adesso.getTime() - 2 * 365 * 86400000;
  const massimo = adesso.getTime() + 31 * 86400000;
  const quando = (valore) => {
    const t = istanteValido(valore);
    return t && new Date(t).getTime() >= minimo && new Date(t).getTime() <= massimo ? t : null;
  };
  const ricorda = (p, extra = {}) => {
    const persona = { nome: riga(p?.nome, 120), email: email(p?.email) };
    const k = chiave(persona);
    if (!k) return null;
    const prima = conosciute[k] ?? { nome: '', email: '', azienda: '', ruolo: '' };
    conosciute[k] = { nome: persona.nome || prima.nome, email: persona.email || prima.email, azienda: extra.azienda || prima.azienda, ruolo: extra.ruolo || prima.ruolo };
    return k;
  };
  const persone = (valore) => [...new Set((Array.isArray(valore) ? valore : []).slice(0, MASSIMI_STORICO.partecipanti).map((p) => (p && typeof p === 'object' ? ricorda(p) : null)).filter(Boolean))];

  for (const r of riunioni) {
    const id = r && typeof r === 'object' ? idDa('riu', r.id) : null;
    const inizio = r ? quando(r.inizio) : null;
    const titolo = r ? riga(r.titolo, 200) : '';
    const chi = r ? persone(r.partecipanti) : [];
    if (!id || !inizio || !titolo || chi.length === 0) {
      scartate += 1;
      continue;
    }
    const minuti = Number.isInteger(r.minuti) && r.minuti > 0 && r.minuti <= 1440 ? r.minuti : 30;
    const finita = new Date(inizio).getTime() + minuti * 60000 < adesso.getTime();
    // stessa chiave delle riunioni lette per il pannello: la stessa riunione non entra due volte
    interazioni[`riunione:${impronta(id)}`] = { ts: inizio, kind: 'meeting', title: titolo, participants: chi, owner_role: 'attendee', status: finita ? 'done' : 'open', canale: 'calendario', minuti };
    tenute.riunioni += 1;
  }
  for (const m of messaggi) {
    const fonte = m && ['gmail', 'slack'].includes(m.fonte) ? m.fonte : null;
    const id = fonte ? idDa('msg', m.id) : null;
    const ts = fonte ? quando(m.quando) : null;
    const chi = fonte ? persone(m.persone) : [];
    if (!id || !ts || chi.length === 0 || !['ricevuto', 'inviato'].includes(m.verso)) {
      scartate += 1;
      continue;
    }
    const titolo = riga(m.titolo, 200) || (fonte === 'gmail' ? 'Email' : 'Slack');
    // il thread della posta, se chi l'ha letta lo sa: dice quali messaggi sono della stessa conversazione
    const thread = fonte === 'gmail' && typeof m.thread === 'string' && /^[A-Za-z0-9_.:@<>=+-]{1,200}$/.test(m.thread.trim()) ? m.thread.trim() : '';
    // stessa chiave dei messaggi letti per il pannello (fonte|id)
    interazioni[`messaggio:${impronta(`${fonte}|${id}`)}`] = {
      ts, kind: 'message', title: titolo, participants: chi, owner_role: m.verso === 'inviato' ? 'author' : 'other', status: 'done',
      canale: fonte === 'gmail' ? 'email' : 'slack', ...(thread ? { thread } : {}),
    };
    tenute.messaggi += 1;
  }
  for (const p of schede) {
    if (!p || typeof p !== 'object' || !ricorda(p, { azienda: riga(p.azienda, 120), ruolo: riga(p.ruolo, 120) })) {
      scartate += 1;
      continue;
    }
    tenute.persone += 1;
  }
  return { interazioni, persone: conosciute, tenute, scartate };
}

/**
 * Il registro in numeri: quante riunioni, quanti messaggi, quanti altri contatti (dalle schede), di quante persone, e
 * il primo e l'ultimo giorno. Funzione pura: solo numeri e date, nessun nome.
 */
export function riassuntoRegistro(registro) {
  const conti = { riunioni: { n: 0, dal: null, al: null }, messaggi: { n: 0, dal: null, al: null }, altre: 0, persone: 0 };
  for (const [k, i] of Object.entries(registro?.interazioni ?? {})) {
    const ts = istanteValido(i?.ts);
    if (!ts) continue;
    // per chiave, come le scrive `ricava` e `normalizzaStorico`: i contatti delle schede sono «altri», anche se
    // erano riunioni (spesso ripetono una riunione del calendario)
    const dove = k.startsWith('riunione:') ? conti.riunioni : k.startsWith('messaggio:') ? conti.messaggi : null;
    if (!dove) {
      conti.altre += 1;
      continue;
    }
    dove.n += 1;
    const giorno = giornoLocale(new Date(ts));
    if (!dove.dal || giorno < dove.dal) dove.dal = giorno;
    if (!dove.al || giorno > dove.al) dove.al = giorno;
  }
  conti.persone = contaPersone(registro?.persone ?? {});
  return conti;
}

const riassuntiTenuti = new Map();

/**
 * Il riassunto del registro (`riassuntoRegistro`), riletto dal disco solo quando il file cambia: il pannello lo chiede
 * a ogni aggiornamento della pagina, e lo storico a 12 settimane fa un registro di migliaia di voci.
 */
export function riassuntoDalDisco(config) {
  const file = fileRegistro(config.cartellaDati);
  let stato;
  try {
    stato = fs.statSync(file);
  } catch {
    return riassuntoRegistro(null);
  }
  const impronta = `${stato.mtimeMs}:${stato.size}`;
  const tenuto = riassuntiTenuti.get(file);
  if (tenuto?.impronta === impronta) return tenuto.valore;
  const valore = riassuntoRegistro(leggiRegistro(config));
  riassuntiTenuti.set(file, { impronta, valore });
  return valore;
}

/**
 * Mette nel registro quello che c'è in `ora`. Le persone e gli argomenti che la persona
 * ha tolto dalla sua memoria (lib/memory.mjs) non entrano più.
 */
function scriviNelRegistro(cartellaDati, primaDiFiltrare, adesso) {
  const ora = senzaDimenticati(primaDiFiltrare, leggiDimenticati(cartellaDati));
  let nuove = 0;
  let tutto = null;
  aggiornaJson(fileRegistro(cartellaDati), { interazioni: {}, persone: {} }, (prima) => {
    const interazioni = prima?.interazioni && typeof prima.interazioni === 'object' ? { ...prima.interazioni } : {};
    const persone = prima?.persone && typeof prima.persone === 'object' ? { ...prima.persone } : {};
    let cambiato = false;
    const metti = (dove, k, valore) => {
      if (isDeepStrictEqual(dove[k], valore)) return;
      dove[k] = valore;
      cambiato = true;
    };
    for (const [k, i] of Object.entries(ora.interazioni)) {
      if (!interazioni[k]) nuove += 1;
      // lo stesso messaggio letto per il pannello non porta il thread: quello dello storico resta
      metti(interazioni, k, !i.thread && interazioni[k]?.thread ? { ...i, thread: interazioni[k].thread } : i);
    }
    for (const [k, p] of Object.entries(ora.persone)) {
      const vecchia = persone[k] ?? {};
      metti(persone, k, { nome: p.nome || vecchia.nome || '', email: p.email || vecchia.email || '', azienda: p.azienda || vecchia.azienda || '', ruolo: p.ruolo || vecchia.ruolo || '' });
    }
    // tenute le più recenti; le persone che restano senza interazioni e senza scheda restano comunque note
    const tenute = Object.entries(interazioni).sort((a, b) => (a[1].ts < b[1].ts ? 1 : -1)).slice(0, MASSIMO_REGISTRO);
    tutto = { aggiornato: adesso.toISOString(), interazioni: Object.fromEntries(tenute), persone };
    // niente di nuovo: il file resta com'è (il giro passa di qui ogni pochi minuti)
    return cambiato ? tutto : undefined;
  });
  return { nuove, interazioni: Object.keys(tutto.interazioni).length, persone: contaPersone(tutto.persone) };
}

/**
 * Aggiorna il registro con quello che c'è adesso nei dati dell'assistente: la chiama il giro, così una riunione finita
 * resta nella memoria anche quando esce dai dati del giorno. Delle schede entrano solo azienda e ruolo: i contatti che
 * elencano ripetono le riunioni e le email già contate.
 * @param {{ config: object, dati: object, adesso?: Date }} cosa
 * @returns {{ nuove: number, interazioni: number, persone: number }} le nuove, e quante ce ne sono adesso nel registro
 */
export function aggiornaRegistro({ config, dati, adesso = new Date() }) {
  const ora = ricava({ riunioni: dati.leggiRiunioni(), bozze: dati.leggiBozze(), persone: dati.leggiPersone(), adesso });
  const interazioni = Object.fromEntries(Object.entries(ora.interazioni).filter(([k]) => !k.startsWith('scheda:')));
  return scriviNelRegistro(config.cartellaDati, { ...ora, interazioni }, adesso);
}

/** Il registro com'è adesso, in sola lettura. Vuoto se non c'è ancora. */
export function leggiRegistro(config) {
  const dato = leggiJson(fileRegistro(config.cartellaDati), null);
  return {
    interazioni: dato?.interazioni && typeof dato.interazioni === 'object' ? dato.interazioni : {},
    persone: dato?.persone && typeof dato.persone === 'object' ? dato.persone : {},
  };
}

/**
 * Aggiunge al registro lo storico letto dalle fonti. Si può chiamare più volte (una per fonte): si somma, e quello
 * che c'era già non si raddoppia.
 * @returns {{ nuove: number, interazioni: number, persone: number, tenute: object, scartate: number }}
 */
export function aggiungiStorico({ config, json, adesso = new Date() }) {
  const ora = normalizzaStorico(json, adesso);
  return { ...scriviNelRegistro(config.cartellaDati, ora, adesso), tenute: ora.tenute, scartate: ora.scartate };
}
