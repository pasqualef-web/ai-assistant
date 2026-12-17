// Il giro proattivo: a ogni passaggio Jarvis prepara il lavoro prima che la persona lo chieda.
//
// - I task del task manager, le fonti a cui collegarsi, gli appuntamenti su misura, le riunioni finite da togliere.
// - In modalità vero legge da solo, in sola lettura, le PR (`gh`) e le cartelle di lavoro; aggiorna la memoria dei
//   contatti con le riunioni e i messaggi di adesso; e dice al cervello quando è ora di rileggere le fonti o di preparare
//   il brief di una riunione, scrivendogli un ordine. Solo in orario di lavoro e solo se il cervello è acceso.
//
// Ogni passo è separato: se uno fallisce gli altri vanno avanti, e l'errore finisce nello stato del pannello.

import { frenoVerificato, statoCervello } from './cervello.mjs';
import { controllaCollegamenti } from './collegamenti.mjs';
import { chiediLettura, fontiMaiLette, serverBloccati } from './collega/connettori.mjs';
import { leggiSceltaTask } from './collega/taskmanager.mjs';
import { ultimiTaskFonti } from './fonti.mjs';
import { ErroreJarvis } from './errori.mjs';
import { leggiPr } from './github.mjs';
import { leggiTaskManager } from './manager.mjs';
import { leggiSessioni } from './orca.mjs';
import { oraLocale } from './ore.mjs';
import { aggiornaRegistro } from './registro.mjs';
import { unisciTask } from './task.mjs';
import { ciSonoLavoriPerIlGiro, passoSuMisura } from './sumisura.mjs';

const MINUTI_FRA_LE_PR = 10;
const TENTATIVI_DI_BRIEF = 2;

/** La frase da mostrare per un errore: quella dei nostri errori, mai i dettagli di un errore inatteso. */
export function frase(errore) {
  return errore instanceof ErroreJarvis ? errore.message : 'Errore inatteso.';
}

/** Vero se `adesso` cade nell'orario in cui si leggono le fonti (giorni della settimana e ore, in ora locale). */
export function inOrario(orario, adesso) {
  const giorno = adesso.getDay() === 0 ? 7 : adesso.getDay();
  if (!orario.giorni.includes(giorno)) return false;
  const ora = oraLocale(adesso);
  return ora >= orario.dalle && ora < orario.alle;
}

/**
 * @param {object} cosa
 * @param {object} cosa.config
 * @param {object} cosa.dati lo strato dati (lib/dati.mjs)
 * @param {() => Date} [cosa.orologio]
 * @param {object} [cosa.lettori] al posto di `gh` e della lettura delle cartelle, per le prove
 */
export function creaGiro({ config, dati, orologio = () => new Date(), lettori = {} }) {
  let inCorso = false;
  const vero = config.modo === 'vero';
  const leggiLePr = lettori.pr ?? (() => leggiPr(config));
  const leggiLeSessioni = lettori.sessioni ?? (() => leggiSessioni(config));
  // i controlli delle fonti a cui collegarsi (lib/collegamenti.mjs): nelle prove si sostituiscono
  const proveCollegamenti = lettori.collegamenti ?? {};

  /** Vero se la riunione comincia entro la finestra, non è finita e non ha ancora il brief. */
  function vuoleIlBrief(riunione) {
    const adesso = orologio().getTime();
    const inizio = new Date(riunione.inizio).getTime();
    return !riunione.brief && inizio - adesso <= config.giro.minutiPrimaRiunione * 60000 && adesso < inizio + riunione.minuti * 60000;
  }

  // ----- i passi della modalità vero ------------------------------------------------------------------------

  /** Le PR aperte, lette con `gh` al massimo ogni dieci minuti. Se `gh` non risponde restano quelle di prima. */
  async function passoPr(prima) {
    const ultima = prima.pr?.lette ? new Date(prima.pr.lette).getTime() : 0;
    if (orologio().getTime() - ultima < MINUTI_FRA_LE_PR * 60000) return prima.pr;
    const pr = await leggiLePr();
    dati.salvaPr(pr);
    return { lette: orologio().toISOString() };
  }

  /** Toglie le riunioni finite da più di un'ora (le aggiungono il pannello e il cervello quando leggono il calendario). */
  function pulisciRiunioni() {
    const limite = orologio().getTime() - 3600000;
    const tutte = dati.leggiRiunioni();
    const vive = tutte.filter((r) => new Date(r.inizio).getTime() + r.minuti * 60000 > limite);
    if (vive.length !== tutte.length) dati.salvaRiunioni(vive);
    return vive;
  }

  /**
   * Scrive gli ordini per il cervello: «leggi le fonti» ogni tot minuti in orario di lavoro, e «prepara il brief»
   * per ogni riunione entrata nella finestra. Solo se il cervello è acceso: senza, gli ordini resterebbero lì.
   */
  /** Il task manager dell'assistente installato, collegato e mai letto dopo il collegamento: `[{ id: 'task', dal }]`. */
  function taskManagerMaiLetto() {
    try {
      if (!config.installato || config.taskManager?.tipo !== 'fonti') return [];
      const scelta = leggiSceltaTask(config.cartellaDati);
      if (!scelta.acceso || !scelta.server || !config.fonti.connettori.includes(scelta.server)) return [];
      const ultimi = ultimiTaskFonti(dati);
      const letto = ultimi && (!scelta.dal || Date.parse(ultimi.aggiornato) >= Date.parse(scelta.dal));
      return letto ? [] : [{ id: 'task', dal: scelta.dal }];
    } catch {
      return [];
    }
  }

  function passoOrdini(prima, riunioni) {
    const ricordo = { ultimoOrdine: prima.fonti?.ultimoOrdine ?? null, brief: { ...(prima.fonti?.brief ?? {}) }, prime: { ...(prima.fonti?.prime ?? {}) } };
    if (!statoCervello(dati).acceso) return ricordo;
    // senza la prova che il gancio è attivo in questa sessione, al cervello non si chiede di leggere niente
    if (!frenoVerificato(dati)) return ricordo;
    const adesso = orologio();
    const passati = ricordo.ultimoOrdine ? adesso.getTime() - new Date(ricordo.ultimoOrdine).getTime() : Infinity;
    // senza connettori il cervello non ha fonti da rileggere (nell'assistente installato Slack, posta, calendario e gli
    // strumenti li legge il pannello): un ordine «fonti» consumerebbe il piano Claude per niente
    // il task manager dell'installato ha un ritmo suo (`taskManager.minuti`, più lento): `fonti.minuti` regola anche le
    // letture del pannello, che non devono rallentare
    // lo stesso per Slack, posta e calendario collegati «con Claude» (`minutiConnettori`, lib/collega/connettori.mjs)
    const ogni = Math.max(config.fonti.minuti, Number(config.taskManager?.minuti) || 0, Number(config.minutiConnettori) || 0);
    // un connettore «con Claude» che non si può usare (da autorizzare) non vale un ordine a ritmo: il cervello non lo legge
    const bloccati = serverBloccati(config);
    const daLeggere = config.fonti.connettori.filter((x) => !bloccati.includes(x));
    if (daLeggere.length > 0 && inOrario(config.fonti.orario, adesso) && passati >= ogni * 60000) {
      dati.creaOrdine({ tipo: 'fonti' });
      ricordo.ultimoOrdine = adesso.toISOString();
    }
    // una fonte «con Claude» collegata e mai letta: la prima lettura parte subito, senza aspettare il ritmo, quando la
    // verifica riesce a cervello acceso e quando il cervello si accende; anche fuori orario, come «Rileggi adesso».
    // Una volta per collegamento e per accensione del cervello: se non riesce, si torna al ritmo di sempre (niente
    // ordini ogni due minuti sul piano della persona).
    // Lo stesso per il task manager collegato e mai letto (nessuna lettura riuscita dopo il collegamento).
    const cervello = statoCervello(dati).dal ?? '';
    const prime = {};
    for (const { id, dal } of [...fontiMaiLette(config), ...taskManagerMaiLetto()]) {
      const volta = `${dal ?? ''}|${cervello}`;
      prime[id] = volta;
      if (ricordo.prime[id] === volta) continue;
      if (id !== 'task') chiediLettura(config.cartellaDati, id, adesso);
      dati.creaOrdine({ tipo: 'fonti' }); // ce n'è al massimo uno aperto
      ricordo.ultimoOrdine = adesso.toISOString();
    }
    ricordo.prime = prime;
    const vive = new Set(riunioni.map((r) => r.id));
    for (const id of Object.keys(ricordo.brief)) if (!vive.has(id)) delete ricordo.brief[id];
    const aperti = dati.ordiniPerCervello({ tutti: true }).filter((o) => o.tipo === 'brief').map((o) => o.riunione);
    for (const riunione of riunioni.filter(vuoleIlBrief)) {
      // se il cervello non riesce a prepararlo non si insiste all'infinito
      if (aperti.includes(riunione.id) || (ricordo.brief[riunione.id] ?? 0) >= TENTATIVI_DI_BRIEF) continue;
      dati.creaOrdine({ tipo: 'brief', riunione: riunione.id });
      ricordo.brief[riunione.id] = (ricordo.brief[riunione.id] ?? 0) + 1;
    }
    return ricordo;
  }

  // ----- l'elenco dei task ----------------------------------------------------------------------------------

  /** Rifà l'elenco dei task con quello che c'è adesso nei dati. Serve anche fuori dal giro. */
  function riunisciTask(taskManager) {
    const task = unisciTask({
      manager: taskManager,
      pr: dati.leggiPr(),
      sessioni: dati.leggiSessioni(),
      statoPersona: dati.leggiTaskStato(),
      config,
      adesso: orologio(),
    });
    dati.salvaTask(task);
    return task;
  }

  // ----- il giro ------------------------------------------------------------------------------------------

  /**
   * Fa un giro completo. Non dà mai errore: restituisce l'esito, con i passi riusciti e quelli falliti.
   * @returns {Promise<{ esito: 'ok'|'parziale'|'errore', passi: object[], errori: string[] }>}
   */
  async function gira() {
    if (inCorso) return { esito: 'ok', passi: [], errori: [], saltato: true };
    inCorso = true;
    const prima = dati.leggiStato();
    const inizio = orologio();
    const numeroGiro = (prima.giro?.numero ?? 0) + 1;
    dati.salvaStato({ ...prima, giro: { ...(prima.giro ?? {}), inCorso: true, inizioCorrente: inizio.toISOString() } });

    const passi = [];
    async function passo(nome, fn) {
      const t0 = Date.now();
      try {
        const valore = await fn();
        passi.push({ nome, esito: 'ok', ms: Date.now() - t0 });
        return valore;
      } catch (errore) {
        passi.push({ nome, esito: 'errore', ms: Date.now() - t0, errore: frase(errore) });
        return undefined;
      }
    }

    try {
      let ricordoPr = prima.pr ?? null;
      let ricordoFonti = prima.fonti ?? null;
      if (vero) {
        if (config.fonti.github.attivo) ricordoPr = (await passo('PR su GitHub', () => passoPr(prima))) ?? ricordoPr;
        if (config.fonti.orca.cartella) await passo('cartelle di lavoro', () => dati.salvaSessioni(leggiLeSessioni()));
        // prima di togliere le riunioni finite: chi c'era resta nella memoria dei contatti
        await passo('memoria dei contatti', () => aggiornaRegistro({ config, dati, adesso: orologio() }));
      }
      const riunioni = await passo('riunioni', pulisciRiunioni);
      if (vero) ricordoFonti = (await passo('ordini per il cervello', () => passoOrdini(prima, riunioni ?? []))) ?? ricordoFonti;

      // Le fonti a cui la persona si deve collegare: controlli innocui, solo se la configurazione ne elenca.
      // I comandi si rilanciano al massimo ogni `fonti.minuti` e, in modalità vero, solo in orario di lavoro.
      if (config.fonti.elenco.length > 0) {
        await passo('fonti collegate', () =>
          controllaCollegamenti({ config, dati, adesso: orologio(), leggeri: vero && !inOrario(config.fonti.orario, orologio()), prove: proveCollegamenti }),
        );
      }

      // gli appuntamenti e i riquadri su misura della persona (lib/sumisura.mjs): un ordine per il cervello all'ora
      // giusta; i riquadri si aggiornano solo nelle ore di lavoro
      if (ciSonoLavoriPerIlGiro(config.cartellaDati)) {
        await passo('su misura', () => passoSuMisura({ cartellaDati: config.cartellaDati, dati, adesso: orologio(), inOrario: inOrario(config.fonti.orario, orologio()) }));
      }

      const taskManager = await passo('task manager', () => leggiTaskManager(config, dati));
      // se il task manager non ha risposto si tengono i suoi task di prima, per non farli sparire
      await passo('elenco dei task', () => riunisciTask(taskManager ?? prima.fonti?.manager ?? []));

      const errori = passi.filter((p) => p.esito === 'errore');
      const esito = errori.length === 0 ? 'ok' : errori.length === passi.length ? 'errore' : 'parziale';

      dati.salvaStato({
        giro: {
          numero: numeroGiro,
          inizio: inizio.toISOString(),
          fine: orologio().toISOString(),
          esito,
          inCorso: false,
          passi,
        },
        fonti: {
          manager: taskManager ?? prima.fonti?.manager ?? [],
          ultimoOrdine: ricordoFonti?.ultimoOrdine ?? null,
          brief: ricordoFonti?.brief ?? {},
          prime: ricordoFonti?.prime ?? {},
        },
        pr: ricordoPr,
      });
      return { esito, passi, errori: errori.map((p) => `${p.nome}: ${p.errore}`) };
    } finally {
      inCorso = false;
    }
  }

  /** Ricalcola solo l'elenco dei task, dopo un'azione della persona. */
  function ricalcolaTask() {
    const stato = dati.leggiStato();
    // in modalità vero i task li ha appena passati il cervello: si rileggono, non si aspetta il giro dopo
    // senza task manager (appena scollegato dalla pagina) i task letti prima non restano fino al giro dopo
    const manager = config.taskManager.tipo === 'fonti' ? leggiTaskManager(config, dati) : config.taskManager.tipo === 'nessuno' ? [] : stato.fonti?.manager ?? [];
    return riunisciTask(manager);
  }

  return { gira, ricalcolaTask, inCorso: () => inCorso };
}
