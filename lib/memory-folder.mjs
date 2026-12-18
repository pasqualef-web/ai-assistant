// Dove sta la memoria dei contatti (chi, quando, su cosa): `<cartella dati>/memoria/registro.json`.
//
// Nelle versioni di prima la cartella aveva un altro nome, e accanto al registro c'erano quattro copie degli stessi
// contatti scritte per un altro programma. Chi aggiorna non perde niente: la prima volta che serve, la cartella prende
// il nome nuovo da sola e le copie si tolgono (si rifacevano dal registro: lì dentro non c'è niente che manchi). Se il
// cambio di nome non riesce (un file aperto da un altro programma) si continua a usare quella di prima, e si riprova
// la volta dopo.

import fs from 'node:fs';
import path from 'node:path';

const NOME = 'memoria';
const NOME_DI_PRIMA = 'sbk-ingresso';
const COPIE_DI_PRIMA = ['contatti.json', 'interazioni.json', 'posta.json', 'calendario.json'];

/** La cartella della memoria dei contatti. Non la crea: la crea chi scrive il registro. */
export function cartellaMemoria(cartellaDati) {
  const cartella = path.join(cartellaDati, NOME);
  const diPrima = path.join(cartellaDati, NOME_DI_PRIMA);
  if (fs.existsSync(cartella) || !fs.existsSync(diPrima)) return cartella;
  try {
    fs.renameSync(diPrima, cartella);
  } catch {
    // un altro processo l'ha appena fatto, oppure adesso non si può
    return fs.existsSync(cartella) ? cartella : diPrima;
  }
  for (const nome of COPIE_DI_PRIMA) fs.rmSync(path.join(cartella, nome), { force: true });
  return cartella;
}

/** Il file del registro dei contatti. */
export function fileRegistro(cartellaDati) {
  return path.join(cartellaMemoria(cartellaDati), 'registro.json');
}
