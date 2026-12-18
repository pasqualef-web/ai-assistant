// L'esecutore degli ordini: prende quello che la persona ha scritto in chat o deciso con un Sì/No e lo esegue.
//
// Sa fare solo poche cose, tutte con quello che sta già sul computer: la scheda di una persona, «chi sa cosa»
// (lib/who-knows.mjs), il riassunto del giorno, il giro. Non lancia mai altro. Il testo della persona è un dato: si confronta
// con poche forme note. Tutto il resto va al cervello (la sessione di Claude Code) se è acceso; se è spento diventa una
// ricerca nella conoscenza che sta già sul computer (lib/search.mjs), con le fonti.

import { frenoVerificato, statoCervello } from './brain.mjs';
import { ErroreJarvis } from './errors.mjs';
import { frase } from './cycle.mjs';
import { chiSaCosaDaJarvis, testoChiSa } from './who-knows.mjs';
import { giorniFra, giornoLocale } from './time.mjs';
import { cercaNellaConoscenza, fontiPerLaChat, pezziPerLaChat, testoPerLaChat } from './search.mjs';

const AIUTO = [
  'Puoi farmi una domanda su quello che ho già letto, in parole tue, oppure scrivere:',
  '· chi è <nome>: la scheda di una persona',
  '· chi sa cosa su <argomento>: chi era nelle riunioni e nei messaggi su quello',
  '· bozza per <nome>: una bozza da rivedere (la scrive il cervello)',
  '· brief: il riassunto di oggi',
  '· giro: rifaccio subito il giro',
].join('\n');

/**
 * Capisce cosa chiede un messaggio, in italiano o in inglese (la pagina in inglese suggerisce quelle forme). Non esegue
 * niente.
 * @returns {{ cosa: 'persona'|'chisa'|'bozza'|'giorno'|'giro'|'aiuto'|'domanda', argomento?: string }}
 */
export function interpreta(testo) {
  const t = String(testo ?? '').replace(/\s+/g, ' ').trim();
  // «chi sa cosa su …» prima di «chi è …»: non si confondono, ma l'ordine dice cosa vince
  let m = t.match(/^(?:chi\s+(?:ne\s+)?sa\s+(?:qualcosa|cosa)\s+(?:(?:sull|dell)['’]\s*|(?:sulla|sullo|sulle|sugli|sul|sui|su|della|dello|delle|degli|dei|del|di)\s+)|who\s+knows\s+(?:(?:what|anything|something)\s+)?about\s+)(.+?)[\s?]*$/i);
  if (m) return { cosa: 'chisa', argomento: m[1] };
  m = t.match(/^(?:chi\s+(?:è|e'|e)|scheda(?:\s+di)?|lookup|who(?:\s+is|['’]s))\s+(.+?)\s*\??$/i);
  if (m) return { cosa: 'persona', argomento: m[1] };
  m = t.match(/^(?:(?:prepara(?:mi)?|scrivi(?:mi)?|prepare|write)\s+(?:una\s+|a\s+)?)?(?:bozza|draft)\s+(?:per|a|for|to)\s+(.+?)\s*$/i);
  if (m) return { cosa: 'bozza', argomento: m[1] };
  if (/^(?:il\s+)?(?:brief|giorno)(?:\s+di\s+oggi)?\s*\??$/i.test(t) || /^(?:cosa\s+c'è\s+oggi|(?:today's|the)\s+brief|what's\s+on\s+today)\s*\??$/i.test(t)) return { cosa: 'giorno' };
  if (/^(?:giro|fai\s+un\s+giro|aggiorna|(?:do\s+a\s+)?round|refresh)\s*$/i.test(t)) return { cosa: 'giro' };
  if (/^(?:aiuto|help|\?|(?:cosa\s+sai\s+fare|what\s+can\s+you\s+do)\s*\??)$/i.test(t)) return { cosa: 'aiuto' };
  return { cosa: 'domanda', argomento: t };
}

function quantoFa(giorno, oggi) {
  const n = giorniFra(giorno, oggi);
  if (n <= 0) return 'oggi';
  if (n === 1) return 'ieri';
  return `${n} giorni fa`;
}

/**
 * @param {object} cosa
 * @param {object} cosa.config
 * @param {object} cosa.dati
 * @param {object} cosa.giro il giro (lib/cycle.mjs)
 * @param {() => Date} [cosa.orologio]
 */
export function creaEsecutore({ config, dati, giro, orologio = () => new Date() }) {
  let alLavoro = false;

  const rispondi = (ordine, testo, extra = {}) => dati.aggiungiMessaggio({ da: 'jarvis', testo, ordine: ordine.id, ...extra });

  const stesso = (a, b) => typeof a === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase();

  /** La scheda già preparata di una persona, per nome o per email: quella di `persone.json`, o `null`. */
  const schedaPronta = (chi) => Object.values(dati.leggiPersone()).find((s) => s && (stesso(s.nome, chi) || stesso(s.email, chi))) ?? null;

  async function eseguiTesto(ordine) {
    // le immagini della chat le guarda solo il cervello: qui si arriva se non è pronto
    if (Array.isArray(ordine.immagini) && ordine.immagini.length) {
      rispondi(ordine, statoCervello(dati).acceso
        ? 'Il cervello è acceso, ma il gancio che lo frena non ha ancora dimostrato di essere attivo: per sicurezza non gli passo le immagini. Guarda il suo terminale, poi rimandamele.'
        : 'Le immagini le guarda il cervello, e adesso è spento: accendilo e rimandamele.');
      return 'Immagini: cervello non pronto.';
    }
    const richiesta = interpreta(ordine.testo);

    if (richiesta.cosa === 'aiuto') {
      rispondi(ordine, AIUTO);
      return 'Spiegato cosa so fare.';
    }

    // chi sa cosa: dal registro dei contatti (titoli e partecipanti), senza cervello
    if (richiesta.cosa === 'chisa') {
      const adesso = orologio();
      const esito = chiSaCosaDaJarvis({ config, dati, domanda: richiesta.argomento, adesso });
      const testo = testoChiSa(esito, richiesta.argomento, adesso);
      rispondi(ordine, esito && !esito.persone.length ? `${testo} Per cercarlo nelle fonti serve il cervello acceso.` : testo);
      return esito?.persone.length ? 'Chi sa cosa.' : 'Chi sa cosa: niente.';
    }

    // qui si arriva solo se il cervello non è pronto: quello che c'è già sul computer si dà lo stesso, il resto lo cerca
    // lui nelle fonti
    if (richiesta.cosa === 'persona') {
      const p = schedaPronta(richiesta.argomento);
      if (p) {
        const pezzi = [`${p.nome}${p.azienda ? `, ${p.azienda}` : ''}.`];
        if (p.ultimoContatto) pezzi.push(`Ultimo contatto ${quantoFa(p.ultimoContatto, giornoLocale(orologio()))}.`);
        if (p.conteggi?.length) pezzi.push(`${p.conteggi.map((c) => `${c.etichetta}: ${c.numero}${c.unita ? ` ${c.unita}` : ''}`).join(' · ')}.`);
        rispondi(ordine, pezzi.join(' '), { rif: { tipo: 'persona', id: p.nome } });
        return `Scheda di ${p.nome}.`;
      }
    }
    if (richiesta.cosa === 'bozza') {
      const gia = dati.leggiBozze().find((b) => b.stato === 'pronta' && (stesso(b.persona?.nome, richiesta.argomento) || stesso(b.persona?.email, richiesta.argomento)));
      if (gia) {
        rispondi(ordine, `C'è già una bozza per ${gia.persona.nome} in Da rispondere.`, { rif: { tipo: 'bozza', id: gia.id } });
        return `Bozza per ${gia.persona.nome}.`;
      }
    }
    if (DEL_CERVELLO.includes(richiesta.cosa)) {
      if (statoCervello(dati).acceso) {
        rispondi(ordine, 'Il cervello è acceso, ma il gancio che lo frena non ha ancora dimostrato di essere attivo: per sicurezza non gli passo niente da leggere. Guarda il suo terminale.');
        return 'Freno non verificato.';
      }
      // una domanda libera, a cervello spento: quello che c'è già nella conoscenza, con la fonte (lib/search.mjs)
      if (richiesta.cosa === 'domanda') {
        const esito = cercaNellaConoscenza(config.cartellaDati, richiesta.argomento, { escludiOrdine: ordine.id });
        const testo = testoPerLaChat(esito);
        if (testo) {
          rispondi(ordine, testo, { fonti: fontiPerLaChat({ risultati: pezziPerLaChat(esito) }) });
          return 'Risposta dalla conoscenza.';
        }
      }
      rispondi(ordine, 'Per questo serve il cervello acceso: le risposte le cerca lui nelle fonti. Adesso è spento.');
      return 'Cervello spento.';
    }

    if (richiesta.cosa === 'giorno') {
      let salvato = dati.leggiGiorno();
      if (!salvato) {
        await giro.gira();
        salvato = dati.leggiGiorno();
      }
      if (!salvato) {
        rispondi(ordine, 'Il riassunto di oggi non c\'è ancora: lo prepara il cervello alla prima lettura delle fonti.');
        return 'Brief non disponibile.';
      }
      rispondi(ordine, salvato.giorno.sintesi || 'Il brief di oggi è in Oggi.', { rif: { tipo: 'giorno', id: salvato.giorno.data } });
      return 'Brief di oggi.';
    }

    const esito = await giro.gira();
    rispondi(ordine, esito.errori.length ? `Giro fatto, ma qualcosa non è andato: ${esito.errori.join('; ')}` : 'Giro fatto: è tutto aggiornato.');
    return 'Giro fatto.';
  }

  async function eseguiDecisione(ordine) {
    const decisione = dati.leggiDecisioni().find((d) => d.id === ordine.decisione.id);
    if (!decisione) throw new ErroreJarvis('Non trovo più la domanda a cui hai risposto.');
    return 'Risposta registrata.';
  }

  /** Queste richieste le soddisfa il cervello, cercando nelle fonti. */
  const DEL_CERVELLO = ['persona', 'bozza', 'domanda'];

  /**
   * Vero se al cervello si può passare un ordine: è acceso e, in modalità vero, il gancio che lo frena ha
   * dimostrato di essere attivo in questa sessione. Senza quella prova non gli si chiede di leggere niente.
   */
  function cervelloPronto() {
    return statoCervello(dati).acceso && (config.modo !== 'vero' || frenoVerificato(dati));
  }

  /** Vero se l'ordine tocca al cervello: un testo libero quando è pronto, o la risposta a una sua domanda. */
  function perIlCervello(ordine) {
    if (ordine.tipo === 'testo') {
      // un messaggio con immagini va sempre al cervello: solo lui le può guardare
      if (Array.isArray(ordine.immagini) && ordine.immagini.length) return cervelloPronto();
      const richiesta = interpreta(ordine.testo);
      // «chi sa cosa su …» lo risponde Jarvis se trova qualcuno; se no, come ogni domanda, va al cervello
      if (richiesta.cosa === 'chisa') return cervelloPronto() && !chiSaCosaDaJarvis({ config, dati, domanda: richiesta.argomento, adesso: orologio() })?.persone.length;
      return DEL_CERVELLO.includes(richiesta.cosa) && cervelloPronto();
    }
    // le risposte alle domande che ha fatto lui: le sue (`cervello`), le conferme dei comandi (`conferma`) e gli
    // accessi da rifare (`accesso`)
    if (ordine.tipo === 'decisione') return ['cervello', 'conferma', 'accesso'].includes(dati.leggiDecisioni().find((d) => d.id === ordine.decisione.id)?.tipo);
    return false;
  }

  /**
   * Se il cervello è spento: i messaggi che gli erano stati affidati tornano all'esecutore, gli ordini che Jarvis
   * gli aveva scritto da solo («leggi le fonti», «prepara il brief») si chiudono in silenzio, e quelli che aveva
   * già preso si chiudono come bloccati, dicendolo.
   */
  function riprendi() {
    if (statoCervello(dati).acceso) return;
    for (const ordine of dati.ordiniPerCervello({ tutti: true })) {
      if (ordine.stato === 'nuovo' && ordine.tipo === 'testo') {
        dati.affidaOrdine(ordine.id, null);
      } else if (ordine.stato === 'nuovo' && ['fonti', 'brief', 'storico'].includes(ordine.tipo)) {
        if (dati.prendiOrdine(ordine.id)) dati.chiudiOrdine(ordine.id, { stato: 'bloccato', esito: 'Il cervello era spento.' });
      } else if (ordine.stato === 'preso') {
        dati.chiudiOrdine(ordine.id, { stato: 'bloccato', esito: 'Il cervello si è spento mentre ci lavorava.' });
        dati.aggiungiMessaggio({ da: 'sistema', testo: 'Il cervello si è spento mentre lavorava a un ordine: riaccendilo e ridaglielo.', ordine: ordine.id });
      }
    }
  }

  /** Vero se c'è qualcosa che l'esecutore deve fare adesso. */
  function daFare() {
    if (dati.ordiniNuovi().length) return true;
    if (statoCervello(dati).acceso) return false;
    return dati.ordiniPerCervello({ tutti: true }).some((o) => o.stato === 'preso' || ['testo', 'fonti', 'brief', 'storico'].includes(o.tipo));
  }

  async function eseguiUno(ordine) {
    if (perIlCervello(ordine)) {
      if (dati.affidaOrdine(ordine.id, 'cervello') && ordine.tipo === 'decisione' && !statoCervello(dati).acceso) {
        dati.aggiungiMessaggio({ da: 'sistema', testo: 'Risposta registrata: il cervello la legge appena si riaccende.', ordine: ordine.id });
      }
      return;
    }
    const preso = dati.prendiOrdine(ordine.id);
    if (!preso) return;
    try {
      let esito;
      if (preso.tipo === 'testo') esito = await eseguiTesto(preso);
      else if (preso.tipo === 'decisione') esito = await eseguiDecisione(preso);
      else {
        const giroFatto = await giro.gira();
        esito = giroFatto.errori.length ? `Giro con errori: ${giroFatto.errori.join('; ')}` : 'Giro fatto.';
      }
      dati.chiudiOrdine(preso.id, { stato: 'fatto', esito });
    } catch (errore) {
      const perche = frase(errore);
      rispondi(preso, `Non ci sono riuscito: ${perche}`);
      dati.chiudiOrdine(preso.id, { stato: 'bloccato', esito: perche });
    }
    try {
      giro.ricalcolaTask();
    } catch {
      // l'elenco dei task si rifà comunque al prossimo giro
    }
  }

  /**
   * Esegue tutti gli ordini nuovi, uno alla volta, dal più vecchio.
   * @returns {Promise<number>} quanti ne ha presi
   */
  async function esegui() {
    if (alLavoro) return 0;
    alLavoro = true;
    let fatti = 0;
    try {
      riprendi();
      for (;;) {
        const nuovi = dati.ordiniNuovi();
        if (nuovi.length === 0) break;
        for (const ordine of nuovi) {
          await eseguiUno(ordine);
          fatti += 1;
        }
      }
    } finally {
      alLavoro = false;
    }
    return fatti;
  }

  return { esegui, daFare, alLavoro: () => alLavoro };
}
