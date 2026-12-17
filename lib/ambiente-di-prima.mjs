// I nomi di prima delle variabili d'ambiente. Fino alla versione con SBK si chiamavano `JARVIS_SBK_CONFIG`,
// `JARVIS_SBK_SESSIONE`, `JARVIS_SBK_FRENI` e `JARVIS_SBK_CASA`; oggi `ASSISTENTE_*`. Una sessione del cervello
// accesa prima di un aggiornamento ha ancora i nomi vecchi, e lancia il gancio e i comandi nuovi: senza questo il
// gancio non troverebbe la configurazione e i comandi non capirebbero di essere stati lanciati dal cervello.
// Il nome vecchio vale solo se quello nuovo non c'è. Si importa per primo nei programmi che il cervello lancia.

export const NOMI_DI_PRIMA = Object.freeze(['CONFIG', 'SESSIONE', 'FRENI', 'CASA']);

/** Copia in `ASSISTENTE_*` le variabili che ci sono solo con il nome di prima. Restituisce lo stesso ambiente. */
export function conINomiDiPrima(ambiente = process.env) {
  for (const nome of NOMI_DI_PRIMA) {
    if (ambiente[`ASSISTENTE_${nome}`] === undefined && ambiente[`JARVIS_SBK_${nome}`] !== undefined) {
      ambiente[`ASSISTENTE_${nome}`] = ambiente[`JARVIS_SBK_${nome}`];
    }
  }
  return ambiente;
}

conINomiDiPrima();
