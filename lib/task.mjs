// L'elenco dei task del task manager, ognuno con scopo, metodo e a che punto è. È una funzione pura: prende quello che
// c'è nei dati e restituisce l'elenco, senza scrivere niente.

import { giorniFra, giornoLocale } from './time.mjs';

// l'ordine dei gruppi nel pannello: prima quello che chiede una mossa alla persona, in fondo quello chiuso
const ORDINE_STATI = { 'aspetta te': 0, 'in corso': 1, 'in attesa': 2, 'da fare': 3, fatto: 4 };

/** «Scade oggi», «Scade domani», «Scaduto da 3 giorni»: la mossa di un task che sta per scadere, oppure `null`. */
function mossaDaScadenza(scadenza, adesso) {
  if (typeof scadenza !== 'string') return null;
  const giorni = giorniFra(giornoLocale(adesso), scadenza);
  if (!Number.isFinite(giorni) || giorni > 1) return null;
  if (giorni === 1) return 'Scade domani.';
  if (giorni === 0) return 'Scade oggi.';
  return giorni === -1 ? 'Scaduto da ieri.' : `Scaduto da ${-giorni} giorni.`;
}

function daManager(t, { pr, sessioni, adesso, daFonti }) {
  // Un task tuo (da fare o in corso) che scade entro domani, o è già scaduto, chiede una mossa a te: sale fra
  // quelli che ti aspettano, e dice perché. Quelli fermi su altri restano dove sono. Vale solo per i task letti
  // dal task manager vero: in modalità esempio «aspetta te» lo mette chi lavora al task, e basta.
  const inScadenza = daFonti && ['da fare', 'in corso'].includes(t.stato) ? mossaDaScadenza(t.scadenza, adesso) : null;
  const task = {
    id: `man_${t.codice}`,
    fonte: 'manager',
    codice: t.codice,
    titolo: t.titolo,
    tipo: 'manager',
    tipoEtichetta: 'Task manager',
    scadenza: t.scadenza,
    persona: t.persona,
    stato: inScadenza ? 'aspetta te' : t.stato,
    scopo: t.scopo || t.titolo,
    metodo: t.metodo || 'Da definire: scrivi qui come lo porti avanti.',
    punto: null,
  };
  // la mossa che tocca alla persona, in una riga: la dice chi ha letto la fonte, oppure la scadenza
  const mossa = t.stato === 'aspetta te' && t.mossa ? t.mossa : inScadenza;
  if (mossa) task.mossa = mossa;
  // quello che arriva solo dalle fonti vere: collegamento, stato e fase del task manager, PR, chi ci lavora
  if (t.link) task.link = t.link;
  if (t.statoFonte) task.statoFonte = t.statoFonte;
  if (t.fase) task.fase = t.fase;
  if (t.blocco) task.blocco = t.blocco;
  const sue = pr.filter((p) => p.task === t.codice || (t.pr ?? []).includes(p.numero));
  if (sue.length) task.pr = sue.map((p) => ({ numero: p.numero, link: p.link, controlli: p.controlli }));
  const alLavoro = sessioni.filter((s) => s.task === t.codice).map((s) => s.nome);
  if (alLavoro.length) task.sessioni = alLavoro;
  return task;
}

/**
 * L'elenco dei task, con quello che la persona (o chi ci lavora) ha segnato a mano.
 * @param {object} cosa
 * @param {object[]} cosa.manager task del task manager (forma di lib/manager.mjs)
 * @param {object[]} [cosa.pr] le PR aperte della persona (modalità vero)
 * @param {object[]} [cosa.sessioni] le cartelle di lavoro e a quale task lavorano (modalità vero)
 * @param {{ fatti: object, punti: object, attese?: object }} cosa.statoPersona quello che è stato segnato a mano
 * @param {object} cosa.config
 * @param {Date} cosa.adesso
 */
export function unisciTask({ manager = [], pr = [], sessioni = [], statoPersona = { fatti: {}, punti: {} }, config, adesso }) {
  const visti = new Set();
  const task = [];
  for (const t of manager.map((x) => daManager(x, { pr, sessioni, adesso, daFonti: config.taskManager?.tipo === 'fonti' }))) {
    if (visti.has(t.id)) continue;
    visti.add(t.id);
    // quello che la persona ha segnato a mano vince su quello calcolato
    const punto = statoPersona.punti?.[t.id];
    if (punto && typeof punto.testo === 'string') {
      t.punto = { testo: punto.testo, quando: punto.quando };
      if (t.stato === 'da fare') t.stato = 'in corso';
    }
    // «aspetta te» lo mette chi lavora al task quando si ferma su una cosa che può fare solo la persona
    if (statoPersona.attese?.[t.id]) t.stato = 'aspetta te';
    if (statoPersona.fatti?.[t.id]) t.stato = 'fatto';
    task.push(t);
  }
  return task.sort((a, b) => ORDINE_STATI[a.stato] - ORDINE_STATI[b.stato] || a.titolo.localeCompare(b.titolo));
}

/** Il resoconto dei task pronto da incollare: per ognuno scopo, metodo e a che punto è. */
export function resoconto(task) {
  const righe = [];
  for (const t of task) {
    righe.push(`${t.codice} · ${t.titolo} [${t.stato}]`);
    righe.push(`  Scopo: ${t.scopo}`);
    righe.push(`  Metodo: ${t.metodo}`);
    righe.push(`  A che punto è: ${t.punto ? t.punto.testo : 'non ancora iniziato'}`);
    righe.push('');
  }
  return righe.join('\n').trimEnd();
}
