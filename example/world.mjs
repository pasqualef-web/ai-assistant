// Il mondo di esempio: persone, riunioni, messaggi e bozze INVENTATI, per vedere l'assistente al lavoro senza collegare
// niente. Nessun dato reale: gli indirizzi finiscono tutti in `.example`, un dominio riservato agli esempi.
//
// `creaMondo({ adesso, lingua })` è una funzione pura: non legge e non scrive niente. Tutte le date si calcolano da
// `adesso`, così le riunioni di oggi sono sempre fra pochi minuti. I testi sono in italiano o in inglese, come il pannello.

const MINUTO = 60000;

/**
 * @param {{ adesso?: Date, lingua?: 'it'|'en' }} [come]
 * @returns {{ riunioni: object[], brief: Record<string, object>, storico: object, schede: object[], messaggi: object[],
 *   giorno: object, decisione: object, documenti: object[], chat: object[] }} già nelle forme che leggono lib/sources.mjs,
 *   lib/contact-log.mjs e lib/incoming/inbox.mjs
 */
export function creaMondo({ adesso = new Date(), lingua = 'it' } = {}) {
  const t = (inglese, italiano) => (lingua === 'en' ? inglese : italiano);
  /** Un'ora di un altro giorno, rispetto a oggi: `giorno(-1, 21, 40)` è ieri alle 21:40. */
  const giorno = (spostamento, ore = 12, minuti = 0) => new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + spostamento, ore, minuti);
  const data = (quando) => `${quando.getFullYear()}-${String(quando.getMonth() + 1).padStart(2, '0')}-${String(quando.getDate()).padStart(2, '0')}`;
  const oggi = data(adesso);

  // ----- le persone -------------------------------------------------------------------------------------------------

  const RUOLI = {
    partnership: t('Head of Partnerships', 'Responsabile partnership'),
    operazioni: t('Operations Manager', 'Responsabile operativo'),
    legale: t('Legal Counsel', 'Ufficio legale'),
    acquisti: t('Procurement Lead', 'Responsabile acquisti'),
    programma: t('Program Manager', 'Responsabile del programma'),
    sviluppo: t('Engineering Manager', 'Responsabile sviluppo'),
    cto: t('Chief Technology Officer', 'Direttore tecnico (CTO)'),
    marketing: t('Marketing Director', 'Direzione marketing'),
    prodotto: t('Product Manager', 'Responsabile prodotto'),
    finanza: t('Finance Manager', 'Amministrazione'),
    clienti: t('Customer Success Lead', 'Responsabile clienti'),
    consulente: t('Independent advisor', 'Consulente indipendente'),
    investimenti: t('Angel investor', 'Investimenti'),
    grafica: t('Freelance designer', 'Grafica freelance'),
    stampa: t('Journalist', 'Giornalismo'),
  };

  const PERSONE = [
    {
      nome: 'Giulia Conti', azienda: 'Globex', ruolo: RUOLI.partnership,
      note: t('Leads the Globex renewal. Sent back the term sheet with two points still open: payment at net 60 and a 5% cap on the price increase.',
        'Segue il rinnovo di Globex. Ha rimandato il term sheet con due punti aperti: pagamento a 60 giorni e aumento del prezzo al massimo del 5%.'),
      promesse: [{ testo: t('Answer on the two open points of the term sheet, before the call', 'Rispondere sui due punti aperti del term sheet, prima della call'), scadenza: oggi }],
    },
    {
      nome: 'Marco Ferri', azienda: 'Globex', ruolo: RUOLI.legale,
      note: t('Reads the contract for Globex. Nothing gets signed before his comments.', 'Legge il contratto per Globex. Prima delle sue note non si firma niente.'),
      promesse: [{ testo: t('Send him the revised pricing table', 'Mandargli la tabella dei prezzi aggiornata'), scadenza: data(giorno(2)) }],
    },
    {
      nome: 'Mario Rossi', azienda: 'Acme', ruolo: RUOLI.partnership,
      note: t('Decides on the Acme pilot. Asked twice for the start date, by email and in #acme.', 'Decide sul pilota di Acme. Ha chiesto due volte la data di inizio, per email e in #acme.'),
      promesse: [
        { testo: t('Confirm the start date of the pilot', 'Confermare la data di inizio del pilota'), scadenza: oggi },
        { testo: t('Send the first report on day 10 of the pilot', 'Mandare il primo report il decimo giorno del pilota') },
      ],
    },
    {
      nome: 'Tom Baker', azienda: 'Acme', ruolo: RUOLI.operazioni,
      note: t('Prepares the two sites for the pilot. Needs a week of notice to book the crews.', 'Prepara le due sedi per il pilota. Gli serve una settimana di preavviso per le squadre.'),
    },
    {
      nome: 'Anna Greco', azienda: 'Initech', ruolo: RUOLI.programma,
      note: t('Keeps the schedule of the Initech rollout: three waves, the first with 40 people from operations.', 'Tiene il calendario del rollout di Initech: tre gruppi, il primo con 40 persone delle operations.'),
    },
    {
      nome: 'Paolo Riva', azienda: 'Initech', ruolo: RUOLI.sviluppo,
      note: t('Owns the access setup. Offered an introduction to their CTO and asked for two slots next week.', 'Si occupa degli accessi. Si è offerto di presentarti il loro CTO e ha chiesto due orari per la prossima settimana.'),
      promesse: [{ testo: t('Send him the list of admin users', 'Mandargli l\'elenco degli amministratori') }],
    },
    {
      nome: 'Noah Fischer', azienda: 'Initech', ruolo: RUOLI.cto,
      note: t('Signs off on security before the first wave. Wants written answers on data residency and single sign-on.', 'Dà il via sulla sicurezza prima del primo gruppo. Vuole risposte scritte su dove stanno i dati e sull\'accesso unico.'),
    },
    {
      nome: 'Emma Clarke', azienda: 'Globex', ruolo: RUOLI.acquisti,
      note: t('Needs the vendor checklist and the insurance certificate before the renewal is signed.', 'Prima della firma del rinnovo le servono la scheda fornitore e il certificato di assicurazione.'),
    },
    { nome: 'Sara Gallo', azienda: 'Contoso', ruolo: RUOLI.marketing },
    { nome: 'Luca Moretti', azienda: 'Contoso', ruolo: RUOLI.prodotto },
    { nome: 'Ines Duarte', azienda: 'Contoso', ruolo: RUOLI.clienti },
    { nome: 'Davide Neri', azienda: 'Contoso', ruolo: RUOLI.finanza },
    { nome: 'Chiara Fontana', azienda: null, ruolo: RUOLI.investimenti },
    { nome: 'Lucia Bianchi', azienda: null, ruolo: RUOLI.consulente },
    { nome: 'Kenji Mori', azienda: null, ruolo: RUOLI.grafica },
    { nome: 'Elena Costa', azienda: null, ruolo: RUOLI.stampa },
  ].map((p) => ({ ...p, email: `${p.nome.toLowerCase().replace(' ', '.')}@${p.azienda ? p.azienda.toLowerCase() : 'mail'}.example` }));

  const chi = (...nomi) => nomi.map((nome) => {
    const p = PERSONE.find((x) => x.nome === nome);
    return { nome: p.nome, email: p.email };
  });

  // ----- le settimane passate: chi, quando e su cosa, mai il testo ---------------------------------------------------

  let conta = 0;
  const id = (cosa) => {
    conta += 1;
    return `esempio-${cosa}-${conta}`;
  };
  const riunione = (giorni, ore, minuti, durata, titolo, ...nomi) => ({ id: id('riunione'), titolo, inizio: giorno(giorni, ore, minuti).toISOString(), minuti: durata, partecipanti: chi(...nomi) });
  const email = (giorni, ore, minuti, titolo, ...nomi) => ({ id: id('email'), fonte: 'gmail', quando: giorno(giorni, ore, minuti).toISOString(), verso: 'ricevuto', titolo, persone: chi(...nomi) });
  const inviata = (giorni, ore, minuti, titolo, ...nomi) => ({ ...email(giorni, ore, minuti, titolo, ...nomi), verso: 'inviato' });
  const slack = (giorni, ore, minuti, canale, ...nomi) => ({ id: id('slack'), fonte: 'slack', quando: giorno(giorni, ore, minuti).toISOString(), verso: 'ricevuto', titolo: canale, persone: chi(...nomi) });

  const PILOTA = t('Acme pilot', 'Pilota Acme');
  const RINNOVO = t('Globex renewal', 'Rinnovo Globex');
  const ROLLOUT = t('Initech rollout', 'Rollout Initech');

  const storico = {
    riunioni: [
      riunione(-3, 16, 0, 30, t('Globex terms call', 'Call sulle condizioni di Globex'), 'Giulia Conti', 'Marco Ferri'),
      riunione(-10, 15, 0, 45, t('Acme pilot review', 'Punto sul pilota Acme'), 'Mario Rossi', 'Tom Baker'),
      riunione(-13, 11, 0, 60, t('Initech rollout planning', 'Piano del rollout Initech'), 'Anna Greco', 'Paolo Riva'),
      riunione(-17, 16, 0, 30, t('Globex renewal, first call', 'Rinnovo Globex, prima call'), 'Giulia Conti'),
      riunione(-18, 14, 30, 45, t('Contoso quarterly check-in', 'Punto trimestrale con Contoso'), 'Sara Gallo', 'Ines Duarte'),
      riunione(-24, 15, 0, 45, t('Acme pilot review', 'Punto sul pilota Acme'), 'Mario Rossi', 'Tom Baker'),
      riunione(-31, 9, 0, 40, t('Coffee with Chiara Fontana', 'Caffè con Chiara Fontana'), 'Chiara Fontana'),
      riunione(-38, 17, 0, 30, t('Panel on partnerships', 'Panel sulle partnership'), 'Lucia Bianchi'),
      riunione(-51, 13, 0, 90, t('Lunch with Chiara Fontana', 'Pranzo con Chiara Fontana'), 'Chiara Fontana'),
    ],
    messaggi: [
      email(-6, 15, 10, t('Globex renewal, draft term sheet', 'Rinnovo Globex, bozza del term sheet'), 'Giulia Conti'),
      inviata(-8, 11, 5, t('Globex renewal, draft term sheet', 'Rinnovo Globex, bozza del term sheet'), 'Giulia Conti', 'Marco Ferri'),
      email(-13, 16, 20, t('Acme pilot, scope', 'Pilota Acme, cosa comprende'), 'Mario Rossi', 'Tom Baker'),
      inviata(-14, 10, 30, t('Acme pilot, scope', 'Pilota Acme, cosa comprende'), 'Mario Rossi'),
      email(-9, 12, 30, t('Initech rollout plan', 'Piano del rollout Initech'), 'Anna Greco', 'Paolo Riva'),
      email(-22, 9, 50, t('Initech rollout, access setup', 'Rollout Initech, accessi'), 'Paolo Riva'),
      email(-36, 17, 5, t('Security review, questions', 'Verifica di sicurezza, domande'), 'Noah Fischer', 'Paolo Riva'),
      email(-17, 10, 15, t('Globex procurement checklist', 'Scheda fornitore per Globex'), 'Emma Clarke', 'Giulia Conti'),
      email(-11, 16, 45, t('Contoso roadmap preview', 'Anteprima della roadmap Contoso'), 'Luca Moretti', 'Ines Duarte'),
      email(-16, 10, 40, t('Contoso webinar recap', 'Com\'è andato il webinar con Contoso'), 'Sara Gallo'),
      email(-27, 11, 20, t('Invoice for the workshop', 'Fattura del workshop'), 'Davide Neri'),
      email(-19, 12, 15, t('Logo options', 'Proposte per il logo'), 'Kenji Mori'),
      email(-21, 19, 15, t('Dinner next month?', 'Cena il mese prossimo?'), 'Chiara Fontana'),
      email(-29, 9, 25, t('Interview request', 'Richiesta di intervista'), 'Elena Costa'),
      email(-24, 13, 10, t('Article on pilot programs', 'Articolo sui progetti pilota'), 'Lucia Bianchi'),
      slack(-2, 11, 45, '#acme', 'Mario Rossi'),
      slack(-5, 16, 30, '#globex', 'Marco Ferri'),
      slack(-7, 10, 10, '#initech', 'Anna Greco'),
      slack(-5, 9, 40, '#contoso', 'Ines Duarte'),
    ],
    persone: PERSONE.map(({ nome, email: indirizzo, azienda, ruolo }) => ({ nome, email: indirizzo, azienda, ruolo })),
  };

  // ----- i messaggi che aspettano una risposta, con la bozza ----------------------------------------------------------

  const messaggio = (chiave, fonte, nome, quando, dove, oggetto, estratto, bozza) => ({
    id: `esempio-${oggi}-${lingua}-${chiave}`, fonte, persona: chi(nome)[0], ricevuto: quando.toISOString(), dove, oggetto, estratto, bozza,
  });
  const messaggi = [
    messaggio('giulia', 'gmail', 'Giulia Conti', giorno(-1, 21, 40), null, t('Term sheet, our comments', 'Term sheet, le nostre note'),
      t('Attached are our comments on the term sheet. Two points are still open: payment at net 60 instead of net 30, and a 5% cap on the price increase at each renewal. Could you come back to us before our call?',
        'In allegato le nostre note sul term sheet. Restano due punti aperti: pagamento a 60 giorni invece di 30, e un aumento massimo del 5% a ogni rinnovo. Riesci a dirci qualcosa prima della call?'),
      t('Hi Giulia, thanks for the comments. On the two open points, here\'s where we land.\n\nWe can move payment to net 60 if the renewal runs for 24 months, and we can commit to the 5% cap at each renewal. I\'ll send Marco the revised pricing table today, so legal has everything before our call.',
        'Ciao Giulia, grazie per le note. Sui due punti aperti, ecco la nostra posizione.\n\nPossiamo passare a 60 giorni se il rinnovo dura 24 mesi, e confermare il tetto del 5% a ogni rinnovo. Oggi mando a Marco la tabella dei prezzi aggiornata, così il legale ha tutto prima della call.')),
    messaggio('mario', 'gmail', 'Mario Rossi', giorno(-3, 9, 35), null, t('Pilot, next steps', 'Pilota, prossimi passi'),
      t('Following up on the pilot: can you confirm the start date? Tom needs a week of notice to get the two sites ready. The order form should be signed this week.',
        'Ti riscrivo per il pilota: mi confermi la data di inizio? A Tom serve una settimana di preavviso per preparare le due sedi. L\'ordine dovrebbe essere firmato questa settimana.'),
      t('Hi Mario, thanks for following up, and sorry for the wait.\n\nWe can start the Monday after the order form is signed, on the two sites Tom has prepared. As agreed, we\'ll have a weekly check-in and send the first report on day 10. If that works for you, I\'ll send the invites today.',
        'Ciao Mario, grazie per avermi riscritto, e scusa l\'attesa.\n\nPossiamo partire il lunedì dopo la firma dell\'ordine, nelle due sedi che ha preparato Tom. Come d\'accordo, ci sentiamo una volta a settimana e il decimo giorno ti mando il primo report. Se ti va bene, oggi mando gli inviti.')),
    messaggio('paolo', 'gmail', 'Paolo Riva', giorno(-2, 14, 25), null, t('Intro to our CTO', 'Ti presento il nostro CTO'),
      t('I would be happy to introduce you to Noah Fischer, our CTO, before the rollout starts. Could you share two slots next week for a 30-minute call?',
        'Ti presento volentieri Noah Fischer, il nostro CTO, prima che parta il rollout. Mi dai due orari la prossima settimana per una call di mezz\'ora?'),
      t('Hi Paolo, thank you for the introduction, I\'d be glad to meet Noah before the first wave.\n\nI can do Tuesday morning or Wednesday afternoon next week. I\'ll bring written answers to the questions on data residency and single sign-on.',
        'Ciao Paolo, grazie, conosco volentieri Noah prima del primo gruppo.\n\nLa prossima settimana posso martedì mattina o mercoledì pomeriggio. Porto le risposte scritte alle domande su dove stanno i dati e sull\'accesso unico.')),
    messaggio('tom', 'slack', 'Tom Baker', giorno(-1, 10, 20), '#acme', null,
      t('Both sites are ready on our side. I just need the start date to book the crews.', 'Le due sedi per noi sono pronte. Mi serve solo la data di inizio per prenotare le squadre.'),
      t('Great news, thanks Tom. We start the Monday after the order form is signed: as soon as it is, I\'ll write the date here, so you have your week of notice.',
        'Ottimo, grazie Tom. Partiamo il lunedì dopo la firma dell\'ordine: appena c\'è scrivo qui la data, così hai la tua settimana di preavviso.')),
  ];

  // ----- le riunioni in arrivo, e il brief di quelle di oggi ----------------------------------------------------------

  const fra = (minuti) => new Date(Math.floor(adesso.getTime() / 1000) * 1000 + minuti * MINUTO).toISOString();
  const riunioni = [
    { id: `esempio-${oggi}-globex`, titolo: t('Globex call', 'Call con Globex'), inizio: fra(12), minuti: 30, argomento: t('Globex term sheet', 'Term sheet di Globex'), partecipanti: chi('Giulia Conti', 'Marco Ferri') },
    { id: `esempio-${oggi}-acme`, titolo: t('Acme pilot review', 'Punto sul pilota Acme'), inizio: fra(50), minuti: 45, argomento: PILOTA, partecipanti: chi('Mario Rossi', 'Tom Baker') },
    { id: `esempio-${oggi}-initech`, titolo: t('Initech rollout sync', 'Punto sul rollout Initech'), inizio: giorno(1, 10, 0).toISOString(), minuti: 30, argomento: ROLLOUT, partecipanti: chi('Anna Greco', 'Paolo Riva') },
  ];

  // gli ultimi contatti di ognuno si ricavano da quello che c'è sopra: così i conti tornano
  const CALENDARIO = t('calendar', 'calendario');
  const contattiDi = (nome) => [
    ...storico.riunioni.filter((r) => r.partecipanti.some((p) => p.nome === nome)).map((r) => ({ quando: r.inizio, fonte: CALENDARIO, titolo: r.titolo })),
    ...storico.messaggi.filter((m) => m.persone.some((p) => p.nome === nome)).map((m) => ({ quando: m.quando, fonte: m.fonte === 'slack' ? 'slack' : 'email', titolo: m.titolo })),
    ...messaggi.filter((m) => m.persona.nome === nome).map((m) => ({ quando: m.ricevuto, fonte: m.fonte === 'slack' ? 'slack' : 'email', titolo: m.oggetto ?? m.dove })),
  ].sort((a, b) => (a.quando < b.quando ? 1 : -1)).map((c) => ({ ...c, quando: data(new Date(c.quando)) }));

  const schede = PERSONE.map((p) => {
    const contatti = contattiDi(p.nome);
    return { ...p, ultimoContatto: contatti[0]?.quando ?? null, promesse: p.promesse ?? [], contatti: contatti.slice(0, 8) };
  });

  const partecipante = (nome) => {
    const s = schede.find((x) => x.nome === nome);
    return { nome, email: s.email, azienda: s.azienda, ruolo: s.ruolo, ultimoContatto: s.ultimoContatto, promesse: s.promesse.map((p) => p.testo), note: s.note ?? null };
  };
  const brief = {
    [riunioni[0].id]: {
      partecipanti: ['Giulia Conti', 'Marco Ferri'].map(partecipante),
      punti: {
        risposta: t('Two points are still open on the term sheet: payment at net 60 instead of net 30, and a 5% cap on the price increase at each renewal. Giulia raised them on the last call and again in her email last night. Marco is waiting for the revised pricing table.',
          'Sul term sheet restano due punti aperti: pagamento a 60 giorni invece di 30, e un aumento massimo del 5% a ogni rinnovo. Giulia li ha sollevati nell\'ultima call e di nuovo nell\'email di ieri sera. Marco aspetta la tabella dei prezzi aggiornata.'),
        fonti: [
          { tipo: 'email', data: data(giorno(-1)), titolo: messaggi[0].oggetto },
          { tipo: CALENDARIO, data: data(giorno(-3)), titolo: storico.riunioni[0].titolo },
        ],
      },
    },
    [riunioni[1].id]: {
      partecipanti: ['Mario Rossi', 'Tom Baker'].map(partecipante),
      punti: {
        risposta: t('The start date is still open: Mario asked for it twice, by email and in #acme, and Tom needs a week of notice to get the two sites ready. The order form is not signed yet.',
          'La data di inizio è ancora aperta: Mario l\'ha chiesta due volte, per email e in #acme, e a Tom serve una settimana di preavviso per preparare le due sedi. L\'ordine non è ancora firmato.'),
        fonti: [
          { tipo: 'email', data: data(giorno(-3)), titolo: messaggi[1].oggetto },
          { tipo: 'slack', data: data(giorno(-1)), titolo: '#acme' },
        ],
      },
    },
  };

  // ----- il riassunto del giorno, la domanda aperta, i documenti, la chat ---------------------------------------------

  const riassunto = {
    sintesi: t('Globex sent back the term sheet with two open points and wants an answer before today\'s call. Mario Rossi has asked twice for the start date of the Acme pilot.',
      'Globex ha rimandato il term sheet con due punti aperti e vuole una risposta prima della call di oggi. Mario Rossi ha chiesto due volte la data di inizio del pilota Acme.'),
    sezioni: [
      {
        chiave: 'urgente', titolo: t('Urgent', 'Urgente'),
        voci: [
          { titolo: RINNOVO, testo: t('Giulia Conti wrote last night: payment at net 60 and a 5% cap on the price increase.', 'Giulia Conti ha scritto ieri sera: pagamento a 60 giorni e aumento massimo del 5%.'), azione: t('Reply before the call.', 'Rispondi prima della call.') },
        ],
      },
      {
        chiave: 'storie', titolo: t('Today', 'Oggi'),
        voci: [
          { titolo: PILOTA, testo: t('Mario and Tom are both waiting for the start date, by email and in #acme.', 'Mario e Tom aspettano tutti e due la data di inizio, per email e in #acme.'), azione: t('Confirm the start date.', 'Conferma la data di inizio.') },
          { titolo: ROLLOUT, testo: t('Paolo Riva offered to introduce you to their CTO.', 'Paolo Riva si è offerto di presentarti il loro CTO.'), azione: t('Say yes and suggest two slots.', 'Di\' di sì e proponi due orari.') },
        ],
      },
    ],
  };

  const decisione = {
    domanda: t('Shall I offer Tuesday morning first for the call with Noah Fischer?', 'Per la call con Noah Fischer metto martedì mattina come prima scelta?'),
    dettaglio: t('Paolo Riva asked for two slots next week. With a yes, the draft for him suggests Tuesday morning first. You send it.',
      'Paolo Riva ha chiesto due orari per la prossima settimana. Con un sì, la bozza per lui propone prima martedì mattina. La invii tu.'),
  };

  const documenti = [
    {
      percorso: 'acme-pilot.md',
      testo: t(
        '# Acme pilot\n\n## What we agreed\n\nA six-week pilot on two sites. It starts after Acme signs the order form. Mario asked for a weekly check-in, and we send the first report on day 10.\n\n## Still open\n\nThe start date. Tom needs a week of notice to get the two sites ready.\n',
        '# Pilota Acme\n\n## Cosa abbiamo deciso\n\nUn pilota di sei settimane su due sedi. Parte dopo che Acme firma l\'ordine. Mario ha chiesto di sentirci una volta a settimana, e il decimo giorno mandiamo il primo report.\n\n## Ancora aperto\n\nLa data di inizio. A Tom serve una settimana di preavviso per preparare le due sedi.\n',
      ),
    },
    {
      percorso: 'globex-renewal.md',
      testo: t(
        '# Globex renewal\n\n## Our position\n\n24 months, with a price review every year. Payment at net 60 is fine only with the 24-month term. The 5% cap on the price increase is fine.\n\n## Who decides\n\nGiulia Conti for partnerships, Marco Ferri for legal, Emma Clarke for procurement.\n',
        '# Rinnovo Globex\n\n## La nostra posizione\n\n24 mesi, con la revisione del prezzo ogni anno. Il pagamento a 60 giorni va bene solo con la durata di 24 mesi. Il tetto del 5% sull\'aumento va bene.\n\n## Chi decide\n\nGiulia Conti per le partnership, Marco Ferri per il legale, Emma Clarke per gli acquisti.\n',
      ),
    },
  ];

  const chat = [
    {
      testo: t('Four people are waiting for a reply: Giulia Conti, Mario Rossi, Paolo Riva and Tom Baker. The drafts are ready in Replies. You send them.',
        'Quattro persone aspettano una risposta: Giulia Conti, Mario Rossi, Paolo Riva e Tom Baker. Le bozze sono pronte in Da rispondere. Le invii tu.'),
      rif: { tipo: 'bozza', id: messaggi[0].id },
    },
    {
      testo: t('“Globex call” starts in 12 minutes: the brief is ready in Today.', 'Fra 12 minuti c\'è «Call con Globex»: il brief è pronto in Oggi.'),
      rif: { tipo: 'riunione', id: riunioni[0].id },
    },
  ];

  return { riunioni, brief, storico, schede, messaggi, giorno: riassunto, decisione, documenti, chat };
}
