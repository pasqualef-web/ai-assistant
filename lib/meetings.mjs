// Chi c'è in una riunione, per il brief che prepara il cervello (`node assistant.mjs riunione <id>`): le righe da leggere
// e la bozza del brief, nella forma che `node assistant.mjs brief` accetta, con i partecipanti già scritti. Azienda,
// ruolo, ultimo contatto, cose rimaste aperte e punti li aggiunge il cervello cercando nelle fonti.
//
// La persona per cui si prepara non è un partecipante: si riconosce dal suo nome nella configurazione.

const MASSIMO_PARTECIPANTI = 30;

const minuscolo = (x) => (typeof x === 'string' ? x.trim().toLowerCase() : '');

/** I partecipanti oltre alla persona stessa: la stessa persona scritta due volte (con e senza email) è una riga sola. */
function altri(riunione, config) {
  const io = config?.persona && config.persona !== 'Tu' ? minuscolo(config.persona) : '';
  const trovati = [];
  for (const p of Array.isArray(riunione?.partecipanti) ? riunione.partecipanti.slice(0, MASSIMO_PARTECIPANTI) : []) {
    const email = minuscolo(p?.email).includes('@') ? minuscolo(p.email) : null;
    const nome = typeof p?.nome === 'string' && p.nome.trim() ? p.nome.trim() : null;
    if ((!email && !nome) || (io && minuscolo(nome) === io)) continue;
    const gia = trovati.find((x) => (email && x.email ? x.email === email : minuscolo(x.nome) === minuscolo(nome ?? email)));
    if (gia) gia.email ??= email;
    else trovati.push({ nome: nome ?? email, email });
  }
  return trovati;
}

/**
 * Chi c'è in una riunione e la bozza del brief da completare. Funzione pura.
 * @param {{ partecipanti?: { nome?: string, email?: string|null }[] }} riunione
 * @param {{ persona?: string }} config
 * @returns {{ righe: string[], bozza: { partecipanti: object[], punti: null } }}
 */
export function bozzaBrief(riunione, config) {
  const chi = altri(riunione, config);
  if (!chi.length) return { righe: ['Nella riunione non c\'è nessuno oltre a te.'], bozza: { partecipanti: [], punti: null } };
  return {
    righe: [
      `Chi c'è oltre a te: ${chi.length} ${chi.length === 1 ? 'persona' : 'persone'}.`,
      ...chi.map((p) => `- ${p.nome}${p.email ? ` <${p.email}>` : ''}`),
    ],
    bozza: {
      partecipanti: chi.map((p) => ({ nome: p.nome, email: p.email, azienda: null, ruolo: null, ultimoContatto: null, promesse: [], note: null })),
      punti: null,
    },
  };
}
