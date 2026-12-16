// Le chiavi che usano le prove sono tutte FINTE: inventate per le prove, non aprono niente.
// Si scrivono a pezzi, il prefisso da una parte e il resto dall'altra, perché i controlli dei segreti (come la
// protezione dei segreti di GitHub) non le scambino per chiavi vere: nel sorgente non c'è mai la forma intera di una
// chiave. Quando la prova gira il valore è identico a quello scritto tutto attaccato.

/**
 * Una chiave finta, rimessa insieme dai suoi pezzi: `chiaveFinta('phx_', 'resto')` dà `'phx_resto'`.
 * @param {string} prefisso
 * @param {string} resto
 * @returns {string}
 */
export function chiaveFinta(prefisso, resto) {
  return `${prefisso}${resto}`;
}
