// Gli errori dell'assistente: sempre con una frase in italiano che si può mostrare alla persona.

export class ErroreJarvis extends Error {
  /**
   * @param {string} messaggio frase in italiano, senza dati tecnici inutili
   * @param {{ codice?: number, http?: number }} [opzioni] codice d'uscita per i comandi, codice HTTP per il pannello
   */
  constructor(messaggio, { codice = 1, http = 400 } = {}) {
    super(messaggio);
    this.name = 'ErroreJarvis';
    this.codice = codice;
    this.http = http;
  }
}
