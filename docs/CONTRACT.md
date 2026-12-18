# Contratto fra i pezzi

Come si parlano, in AI Assistant by BH Blasted, il giro, l'esecutore degli ordini, i comandi, il server del pannello e la
pagina. Come si usa e si configura sta in [GUIDE.md](GUIDE.md).

## I pezzi

```
fonti con una chiave (lib/connect/) ──────┐
PR e cartelle di lavoro (lib/cycle.mjs) ──┤
cervello (brain/) ← assistant.mjs ────────┼→ file in dati/ ← panel/server.mjs ← pagina
messaggi della chat (lib/orders.mjs) ─────┤
altro assistente (mcp/assistant-mcp.mjs) ─┘
```

Lo stato sta tutto in quei file: il pannello, il cervello e i comandi sono processi diversi e si parlano da lì.

- **Giro** (`lib/cycle.mjs`, `creaGiro({ config, dati, orologio, lettori })` → `{ gira, ricalcolaTask, inCorso }`): a ogni
  passaggio legge le PR e le cartelle di lavoro, aggiorna la memoria dei contatti, toglie le riunioni finite, scrive gli
  ordini per il cervello («leggi le fonti», «prepara il brief»), controlla le fonti elencate, fa partire gli appuntamenti
  su misura e rifà l'elenco dei task. I passi stanno in «Il giro».
- **Esecutore** (`lib/orders.mjs`, `creaEsecutore({ config, dati, giro, orologio })` → `{ esegui, daFare, alLavoro }`):
  prende gli ordini scritti dal pannello (messaggi della chat, risposte Sì/No) e li esegue con quello che c'è già nei
  file, oppure li affida al cervello. Non lancia programmi.
- **Server** (`panel/server.mjs`): legge i file e li dà alla pagina; delle azioni della persona scrive solo file.
  Legge da solo, con le loro credenziali, le fonti collegate dalla pagina (`lib/connect/`). Per una fonte di
  `fonti.elenco` lancia solo due comandi, presi dalla configurazione e mai dalla pagina, e solo al clic della persona: il
  controllo innocuo («Verifica adesso») e la finestra di terminale con il login ufficiale («Avvia il collegamento»).
- **Comandi** (`assistant.mjs`): le stesse cose dal terminale, più i comandi che usa il cervello.
- `start.mjs` (`avvia({ config, scrivi, orologio })`) tiene accesi server, giro ed esecutore in un processo solo.
- **Cervello** (`brain/`): la sessione di Claude Code che prende gli ordini liberi e porta avanti i task del task
  manager. Si accende a parte con `node brain/session.mjs`, o insieme al pannello con `node start.mjs --vero`. Non
  parla in rete con gli altri pezzi: legge e scrive gli stessi file, sempre attraverso `assistant.mjs`.

## Chi esegue un ordine

| Ordine | Chi lo esegue |
|---|---|
| `brief`, `giro`, `aiuto` | l'esecutore, subito, senza modello |
| `chi sa cosa su …` | l'esecutore, dal registro dei contatti (`lib/who-knows.mjs`). Senza nessuno trovato e con il cervello pronto va al cervello |
| `chi è …`, `bozza per …` e una frase libera, con il cervello pronto | il cervello: l'ordine prende `per: 'cervello'` e resta `nuovo` finché lui non lo prende |
| `chi è …`, con il cervello non pronto | l'esecutore: la scheda già preparata, se c'è; se no la frase «serve il cervello acceso» |
| `bozza per …`, con il cervello non pronto | l'esecutore: porta alla bozza già pronta, se c'è; se no la stessa frase |
| una frase libera, con il cervello spento | l'esecutore, come ricerca nella conoscenza (`lib/search.mjs`), in tutte e due le modalità: i tre pezzi più vicini, con le `fonti` del messaggio (`{ tipo, titolo, data }`); se non trova niente, la frase «serve il cervello acceso» |
| un messaggio con immagini | il cervello. Se non è pronto l'esecutore lo dice |
| il Sì o il No a una domanda del cervello (`tipo: cervello`) | il cervello, anche se in quel momento è spento: resta in coda |
| il Sì o il No alla conferma di un comando (`tipo: conferma`) | il server segna subito il sì o il no in `conferme.json`; l'ordine va al cervello come sopra |
| un accesso da rifare (`tipo: accesso`) | il cervello, come le sue domande |
| `fonti` e `brief` (li scrive il giro), `storico` (lo chiede la persona dal terminale) | il cervello. Se è spento si chiudono come bloccati, in silenzio |
| un appuntamento o un riquadro su misura (`tipo: 'su-misura'`, `suMisura: { id: 'm_…', cosa: 'appuntamento'\|'riquadro', previsto }`) | il cervello. Lo crea il giro (passo «su misura», solo se ce ne sono) quando è ora, uno solo aperto per voce; con il cervello spento resta in coda (non si chiude in silenzio come «leggi le fonti»). «Annulla» in «Su misura» chiude quelli ancora nuovi come bloccati |

I comandi rapidi si scrivono in italiano o in inglese (`interpreta` in `lib/orders.mjs`: `who is …`, `who knows about …`,
`draft for …`, `round`, `help`).

Il cervello è «pronto» quando è acceso e, in modalità vero, il gancio ha dimostrato di essere attivo (vedi «La prova del
freno»).

Il cervello è «acceso» quando `dati/cervello.json` porta il pid di un processo vivo (lo scrive `brain/session.mjs`
e lo toglie quando la sessione finisce). Se si spegne, i messaggi in coda tornano all'esecutore e gli ordini che aveva
preso si chiudono come bloccati, con una riga in chat. A svegliarlo è `assistant.mjs attendi`, che gira in sottofondo
nella sessione e finisce appena arriva un ordine per lui; la serratura è una pipe con nome (un socket fuori da Windows),
così ce n'è una sola e si libera da sé se il processo muore.

L'attesa dice per quale sessione aspetta (`sessione` = il `dal` di `cervello.json`; il lanciatore lo passa alla
sessione di Claude Code nella variabile `ASSISTENTE_SESSIONE`, e senza quella vale la sessione accesa adesso). Un'attesa
può sopravvivere alla sua sessione, perché gira in sottofondo: allora terrebbe la serratura e la sessione nuova
resterebbe senza sveglia. Per questo:
- `brain/session.mjs`, prima di segnare il cervello acceso e quando la sessione finisce, chiude l'attesa rimasta
  (con il cervello spento nessuno la aspetta);
- un'attesa si chiude da sola (`attesa chiusa…`) quando vede per due controlli di fila che la sua sessione non c'è
  più o che ne è partita un'altra; e non parte nemmeno, né prende ordini, se la sua sessione non è quella accesa (una
  finestra di Claude rimasta aperta da prima). Con `attesa chiusa` il cervello non la riaccende;
- `attendi` dentro una sessione chiude un'attesa legata a un'altra sessione, o partita prima della sessione di
  adesso se non dice la sua (una versione di prima), e prende la serratura. «già in attesa» resta solo per una
  seconda attesa della stessa sessione. Se l'attesa rimasta non si riesce a chiudere: `attesa rimasta…`, codice 4,
  e il cervello lo scrive in chat.

Regole: Node 22 o più, nessuna dipendenza; ore sempre dall'orologio in ISO UTC; scritture atomiche (file temporaneo e
poi `rename`); leggi-modifica-scrivi sotto blocco; quello che arriva dalle fonti e dalla pagina è un dato, mai un comando.

## Il giro

Un giro non dà mai errore: ogni passo è separato, e se uno fallisce gli altri vanno avanti. L'esito è `ok`, `parziale` o
`errore` (tutti i passi falliti). Uno solo alla volta.

| Passo | Quando c'è | Cosa fa |
|---|---|---|
| `PR su GitHub` | vero, con `fonti.github.attivo` | `gh` in sola lettura, al massimo ogni 10 minuti → `pr.json` |
| `cartelle di lavoro` | vero, con `fonti.orca.cartella` | i worktree e il task di ognuno → `sessioni.json` |
| `memoria dei contatti` | vero | `aggiornaRegistro({ config, dati, adesso })` → `{ nuove, interazioni, persone }`, prima di togliere le riunioni finite |
| `riunioni` | sempre | toglie quelle finite da più di un'ora |
| `ordini per il cervello` | vero | gli ordini `fonti` e `brief`, solo con il cervello acceso e il freno verificato |
| `fonti collegate` | con `fonti.elenco` | i controlli di «Le fonti a cui collegarsi» |
| `su misura` | con appuntamenti o riquadri attivi | un ordine `su-misura` per quelli di cui è ora |
| `task manager` | sempre | i task della fonte scelta; se non risponde restano quelli di prima |
| `elenco dei task` | sempre | `unisciTask` (`lib/task.mjs`): i task, le PR, le cartelle di lavoro e quello che la persona ha segnato → `task.json` |

## File in `dati/`

| File | Forma |
|---|---|
| `chat.jsonl` | una riga per messaggio: `Messaggio` |
| `immagini/<id>.<png\|jpg\|gif\|webp>` | le immagini mandate in chat (`lib/images.mjs`): `id` di 24 lettere minuscole e cifre, deciso dal pannello; l'estensione è il tipo letto dai primi byte. Si tolgono dopo 30 giorni (all'accensione e una volta al giorno) e con «Dimentica tutto». Il cervello le apre solo con Read, una per una (il freno: `giudicaImmagineDellaChat`); il resto della cartella dei dati resta chiuso |
| `ordini/<id>.json` | `{ id, tipo: testo\|decisione\|giro\|fonti\|brief\|storico\|su-misura\|invio, stato: nuovo\|preso\|fatto\|bloccato, creato, chiuso?, testo?, immagini?: [{ id, tipo }], decisione?: { id, risposta }, esito?, per?: 'cervello', risposte?: [{ quando, testo }] }`. Un ordine `testo` con `immagini` va sempre al cervello (il testo può essere vuoto). `fonti`, `brief` (con `riunione`), `storico` (con `settimane`, `salta?`, `da`, `a`), `su-misura` (con `suMisura`) e `invio` (con `invio`) nascono già `per: 'cervello'` |
| `giorno.json` | `{ aggiornato, giorno: Giorno }` |
| `bozze.json` | `{ aggiornato, bozze: [Bozza] }` |
| `task.json` | `{ aggiornato, task: [Task] }` |
| `task-stato.json` | `{ fatti: { <id>: { quando } }, punti: { <id>: { testo, quando } }, attese: { <id>: { quando } } }`: il «fatto» lo mette la persona, punto e attesa chi lavora al task |
| `cervello.json` | `{ pid, dal, nato, account }`: c'è solo mentre il cervello è acceso. `account` è la cartella dell'account di Claude Code con cui la sessione è partita (`null` = quello di serie): la pagina lo confronta con quello scritto adesso nella configurazione. `nato` è quando è nato il processo che l'ha scritto. Quando il pannello o la sessione si accendono (`ripulisciSegnoRimasto`), se il pid è vivo si chiede al sistema quando è nato quel processo: se è un altro (o di sistema), il segno è rimasto dalla sera prima e si toglie. Serve perché di notte il computer si spegne con l'avvio rapido di Windows e la mattina quel pid può essere di chiunque (`lib/system.mjs`). Un segno senza `nato` (versione di prima) si giudica solo dal pid |
| `riunioni.json` | `{ aggiornato, riunioni: [Riunione] }` |
| `decisioni.json` | `{ aggiornato, decisioni: [Decisione] }` |
| `conferme.json` | `{ conferme: [{ id: 'conf_…', impronta, comando, cartella, strumento, perche, chiesta, approvata, rifiutata, usata }] }`: i comandi delicati fermati dal gancio (al massimo 50, tenuti un giorno) |
| `freno.jsonl` | una riga per ogni cosa fermata dal gancio: `{ quando, esito: nega\|conferma\|confermato, cosa, motivo, prova?, richiesta? }` |
| `cervello-errore.json` | `{ quando, errore, dettaglio, messaggio, torna }`: l'ultimo turno del cervello finito per un errore dell'API, scritto dal gancio `StopFailure` (`brain/.claude/hooks/error.mjs`). `errore` è il tipo che manda Claude Code (`rate_limit`, `authentication_failed`, `billing_error`, `server_error`…); `messaggio` è la riga dell'errore («You've hit your session limit · resets 2pm»), tenuta solo se parla di limiti o errori; `torna` è l'ora letta lì (nell'ora di questo computer: la documentazione non dice il fuso) |
| `cervello-vivo.json` | `{ quando }`: il segno di vita che il gancio del freno lascia a ogni strumento del cervello. Solo l'ora. Un segno dopo il `dal` di `cervello.json` vuol dire che il cervello è partito davvero (`cervelloPartito`, lib/watchdog.mjs): prima, Claude Code può essere fermo alle sue domande della prima volta |
| `cervello-problema.json` | `{ quando, motivo, testo }`: perché il cervello non è partito l'ultima volta, scritto da `brain/session.mjs`. `motivo`: `login`, `login-scaduto` (Claude Code non collegato: la sessione non parte) oppure `non-partito` (Claude Code si è chiuso senza aver mai dato un segno di vita e senza che il pannello lo spegnesse, di solito «No, exit» alla domanda sulla fiducia; non se in questa accensione c'è un errore in `cervello-errore.json`, che è il perché vero). Si toglie a ogni accensione |
| `sveglia.json` | `{ controllato, fermo }`: il controllo che il pannello fa all'accensione e poi ogni 30 secondi (`lib/watchdog.mjs`), che vale due minuti, e mai per una sessione accesa dopo. Fermo vuol dire cervello acceso e senza attesa, e poi: un errore in `cervello-errore.json` di questa sessione e senza segni di vita dopo (subito, anche a metà di un ordine); oppure nessun segno di vita da 3 minuti e un ordine «nuovo» che aspetta da almeno 3 (contati dall'accensione della sessione, se è arrivato prima); oppure un ordine «preso» e nessun segno di vita da 20. Senza errore, mai prima del primo segno in `cervello-vivo.json` da questa accensione (Claude Code aspetta le risposte alle sue domande). I segni di vita: `cervello-vivo.json`, quando prende un ordine o scrive un passo avanti, l'accensione della sessione |
| `persone.json` | `{ aggiornato, persone: { <nome in minuscolo>: Persona & { presa: ISO } } }`: le schede preparate dal cervello. Chi la persona ha tolto dalla memoria non ci torna |
| `memoria/registro.json` | la memoria dei contatti (`lib/contact-log.mjs`, la cartella in `lib/memory-folder.mjs`): `{ aggiornato, interazioni: { <chiave>: … }, persone: { <chiave>: … } }`. Chi, quando, su che canale e con che titolo, mai il testo; le 20.000 più recenti. Lo scrivono il giro (in modalità vero), lo storico e le fonti collegate. La cartella lasciata da una versione di prima prende questo nome da sola |
| `memoria-dimenticati.json` | `{ persone: [chiave], argomenti: [chiave] }`: quello che la persona ha tolto da «La tua memoria» e che nessuna lettura rimette |
| `esempio.json` | solo in modalità esempio: di che giorno e in che lingua sono i dati di esempio (`example/prepare.mjs`), che all'accensione si riscrivono se è cambiato il giorno o la lingua, o se le riunioni di oggi sono finite |
| `stato.json` | `{ aggiornato, giro: { numero, inizio, fine, esito, inCorso, passi: [{ nome, esito, ms, errore? }] }, fonti: { manager: [task], ultimoOrdine: ISO\|null, brief: { <id riunione>: tentativi }, prime: { <id fonte>: string } }, pr: { lette: ISO }\|null }` |
| `.token`, `pannello.pid` | il segreto del pannello; il pid del processo acceso |
| `barra.json` | la barra rapida dell'app per Mac (`lib/quickbar.mjs`): `{ acceso, tasto, modificatori }` (`tasto` è il codice del tasto della pagina, `KeyK`, `Digit2`, `F19`…; `modificatori` fra `ctrl`, `opt`, `maiusc`, `cmd`). Senza il file, o storto, vale quella di serie accesa, `{ acceso: true, tasto: 'Digit2', modificatori: ['maiusc', 'cmd'] }`. Lo scrive solo la pagina (`POST /api/barra`); l'app del Mac lo legge all'avvio |
| `stile.json` | «Come scrivo» (`lib/style.mjs`): `{ generali, persone: [{ id: 'p_…', chi, testo }], imparate: [{ id: 'r_…', testo, persona, da, proposta, approvata, corretta }], proposte: [{ id: 'q_…', testo, persona, da, creata }], rifiutate: [{ impronta, quando }], impara: { acceso, dal }, campioni: { ultima }, aggiornato }`. Lo scrive la pagina (`POST /api/stile`) e, solo per le proposte, `stile proponi`. Delle rifiutate (e delle imparate tolte) resta solo l'impronta, mai il testo; dei campioni solo l'ora dell'ultima lettura, mai il testo |
| `su-misura.json` | «Su misura», lo strato personale (`lib/custom.mjs`): `{ attivi: [{ id: 'm_…', tipo, …campi del tipo, frasi: [{ ordine, testo, quando }], cosaCambia, inPiu, proposta, approvata, corretta }], proposte: [{ id: 'n_…', tipo, …campi, frasi, cosaCambia, inPiu, creata }], richieste: [{ id: 'x_…', titolo, testo, frasi, creata }], rifiutate: [{ impronta, quando }], daOrdini: [{ ordine, n }], giri: [{ id, previsto, quando, ordine, saltato }], contenuti: [{ id, testo, numero, aggiornato }], aggiornato }`. Tipi: `abitudine` (`regola`), `appuntamento` (`cosa`, `ora` «HH:MM» locale, `giorni` [1 lunedì … 7 domenica] oppure `il` «AAAA-MM-GG»), `ricetta` (`nome`, `passi` [1-10]), `riquadro` (`titolo`, `cosa`, `ogni` in minuti). `giri`: l'ultima volta di ogni appuntamento e di ogni riquadro, scritta dal giro. `contenuti`: il testo di ogni riquadro, scritto dal cervello con `su-misura riquadro`. Le `frasi` le copia il programma dagli ordini `testo` (la chat della persona) citati dal cervello. Lo scrive la pagina (`POST /api/su-misura`) e, solo per proposte e richieste, `su-misura proponi|richiesta`. Delle rifiutate e annullate resta solo l'impronta. Il freno nega il nome del file in ogni comando |

## Le forme

```
Messaggio  { id, da: 'tu'|'jarvis'|'sistema', testo, quando, ordine?, fonti?: [Fonte], rif?: Rif,
             immagini?: [{ id, tipo: 'png'|'jpg'|'gif'|'webp', byte }] }      (immagini solo da 'tu'; allora testo può essere '')
Fonte      { tipo, data, titolo }
Rif        { tipo: 'persona'|'bozza'|'task'|'riunione'|'giorno', id }      (per 'persona' id è il nome)

Giorno     { data: 'AAAA-MM-GG', sintesi, sezioni: [{ chiave: 'urgente'|'storie'|'relazioni'|'conoscenza'|'altro',
             titolo, voci: [{ titolo, testo, azione? }] }] }

Persona    { id, nome, azienda, email, ultimoContatto: 'AAAA-MM-GG'|null, conteggi: [{ etichetta, numero, unita }],
             alias: [string], provvisoria: bool, ruolo, note, fonti: [Fonte], storia: Storia|null }
Storia     { ruoli: [{ valore, azienda?, fonte?, affidabilita?, da?, a?, sostituitoDa? }],
             promesse: [{ testo, di?, scadenza?, fonte?, citazione?, aperta }],
             contatti: [{ quando, fonte, titolo }], settimane: [numero] }
PersonaBreve { nome, email, azienda, ultimoContatto }
           la scheda la prepara il cervello cercando nelle fonti, e per questo è sempre `provvisoria`; `conteggi`, `alias`
           e `settimane` lì restano vuoti

Bozza      { id, chiave, motivo: 'risposta', fonte: 'slack'|'gmail', persona: PersonaBreve, dove, oggettoRicevuto,
             ricevuta: 'AAAA-MM-GG', ricevuto: ISO, estratto, link, a, oggetto, testo, testoProposto,
             stato: 'pronta'|'inviata'|'scartata'|'superata', modificata: bool, creata, aggiornata }
           `testoProposto` è il testo scritto dal cervello: «Ripristina» torna lì. `estratto` è al massimo 600 caratteri
           del messaggio ricevuto. 'superata': il messaggio non aspetta più una risposta

Task       { id: 'man_<codice>', fonte: 'manager', codice, titolo, tipo: 'manager', tipoEtichetta,
             scadenza: 'AAAA-MM-GG'|null, persona: string|null,
             stato: 'aspetta te'|'in corso'|'in attesa'|'da fare'|'fatto',     (l'elenco arriva in quest'ordine)
             mossa?: string,                 solo con 'aspetta te': la mossa che tocca alla persona, in una riga
             scopo, metodo, punto: { testo, quando }|null }
           'in attesa' = fermo su qualcun altro. Un task letto dal task manager vero che scade entro domani (o è
           scaduto) ed è 'da fare' o 'in corso' diventa 'aspetta te', con la scadenza come mossa.

Riunione   { id, titolo, inizio: ISO, minuti, argomento?, partecipanti: [{ nome, email? }],
             link?, fonte?: 'calendario'|'posta'|'chat',
             brief: null | { preparato: ISO, provvisorio: true,
                             partecipanti: [PersonaBreve & { ruolo, promesse: [string], note }],
                             punti: { risposta, fonti: [Fonte] } | null } }

Decisione  { id, chiave, tipo: 'cervello'|'conferma'|'accesso', domanda, dettaglio?, persona?, creato,
             stato: 'aperta'|'si'|'no', risposto?, comando?, cartella?, richiesta?, link?, ordini? }
           'cervello' la apre il cervello con `assistant.mjs decidi`;
           'conferma' la apre il cervello con `assistant.mjs conferma`: `comando` e `cartella` sono quelli annotati
           dal gancio, `richiesta` è l'id in `conferme.json`, `dettaglio` è la spiegazione del cervello;
           'accesso' la apre il cervello con `assistant.mjs accesso`: `link` è la pagina del sito senza
           la parte dopo «?» e «#», `ordini` quelli messi da parte, chiave `accesso:<host con la porta>` (una per
           sito: un altro passo bloccato lì si aggiunge a `dettaglio`, separato da « · », e a `ordini`). Nel
           pannello: «Apri il sito», «Fatto, sono dentro» (si), «Lascia perdere» (no); la risposta va al cervello
```

## API del pannello

Tutte le richieste a `/api/*` portano l'intestazione `X-Jarvis-Token` (anche le letture). Il token sta nella pagina,
in `<meta name="jarvis-token" content="…">`. I POST hanno `Content-Type: application/json` e un corpo che è un oggetto.
Errori: codice HTTP e `{ "errore": "<frase in italiano>" }`.

### `GET /api/ping[?sfida=…]` (senza token)
`{ "jarvis": "assistente", "prova": "<hex>" }`. `prova` c'è solo con una `sfida`: è l'HMAC-SHA256 di
`assistente-ping:<sfida>` con il segreto del pannello (`dati/.token`), che così non viaggia mai. Chi ha letto quel file
riconosce il suo pannello (`stop.mjs`, gli avviatori).

### `GET /api/tutto`

```
{
  adesso: ISO, modo: 'esempio'|'vero',
  nome: 'Assistente', persona: 'Tu', accento: '#22c55e',
  aspetto: { … },                                    // le scelte di Personalizza sopra la configurazione (lib/appearance.mjs)
  aggiornamento: { fontiMinuti: numero },
  giro: { ultimo: ISO|null, prossimo: ISO|null, inCorso: bool, esito: 'ok'|'parziale'|'errore'|null,
          errori: [string], ogniMinuti: numero, minutiPrimaRiunione: numero },
  giorno: (Giorno & { aggiornato: ISO }) | null,
  primoAvvio: null | { fatti, totale, passi: [{ chiave, titolo, fatto: bool, come }] },
                                                     // solo in modalità vero (lib/first-run.mjs). Le chiavi: dal codice
                                                     // 'persona', 'connettori', 'fonti', 'storico'; nell'installato
                                                     // 'persona', 'collega', 'lettura'
  riunioni: [Riunione & { traMinuti: numero }],      // oggi e domani, non finite; traMinuti negativo se già iniziata
  bozze: [Bozza],                                    // le pronte, poi quelle cambiate oggi
  task: [Task],                                      // prima quelli che aspettano la persona
  decisioni: [Decisione],                            // solo le aperte
  persone: [PersonaBreve],                           // le schede già preparate, per l'elenco
  chat: [Messaggio],                                 // gli ultimi 200, dal più vecchio
  ordini: { aperti: numero },
  tuaMemoria: null | { … },                          // «La tua memoria» (lib/memory.mjs), in tutte e due le modalità
  cambioDiNome: null | { porta: null | { nome, ambito: 'user'|'local', togli: testo|null }, fiducia: bool,
                         connettori: [nome] },       // solo con i dati veri: dopo il cambio di nome dei file, cosa rifare
                                                     // nel Claude Code della persona (lib/legacy-paths.mjs, letto e mai
                                                     // scritto): la porta MCP, la fiducia nella cartella del cervello, i
                                                     // connettori aggiunti dalla cartella di prima (solo i nomi, finché il
                                                     // cervello non ha accettato la cartella nuova); null se non serve
                                                     // niente. La home lo dice finché serve
  barra?: { acceso, scorciatoia: { tasto, modificatori }, etichetta, aParole,   // solo sul Mac: la barra rapida
            diSerie: { tasto, modificatori, etichetta }, installato },        // (lib/quickbar.mjs), es. '⇧⌘2', 'Maiusc+Cmd+2'
  cervello: { acceso: bool, dal: ISO|null, inCoda: numero, freno: bool,   // inCoda: ordini affidati al cervello, nuovi o presi
              vivo?: bool, altroAccount?: { cartella },                  // solo acceso: è partito davvero, e con quale account
              fermo: null | { dal, minuti, ordini, motivo: 'limite'|'login'|'errore'|'senza-attesa'|'a-meta',
                              torna: ISO|null, testo, breve } },      // il cervello acceso che non prende gli ordini
  …                                                  // il resto in «`/api/tutto` in più» e nelle sezioni di ogni pezzo
}
```

### `GET /api/immagine?id=<id>`
I byte di un'immagine della chat, solo con il token (come ogni `GET /api/…`): `Content-Type` dal tipo letto dai byte,
`Content-Security-Policy: default-src 'none'; sandbox`, `nosniff`, `no-store`. 400 per un `id` che non è di 24 lettere
minuscole e cifre, 404 se non c'è più (o se il file non è un'immagine, o è un collegamento). La pagina la chiede con
`fetch` e la mostra come `blob:` (la CSP della pagina ha `img-src 'self' data: blob:`).

### `GET /api/persona?nome=<nome>`
`{ persona: Persona, collegati: { bozze: [id], task: [id], riunioni: [id] } }`. Il nome o l'email. La scheda è quella di
`persone.json`. 404 se il cervello non l'ha ancora preparata, con una frase che dice come chiederla (in chat:
`chi è <nome>`).

### POST

| Percorso | Corpo | Effetto |
|---|---|---|
| `/api/messaggio` | `{ testo, immagini?: [{ nome?, dati }] }` (testo fino a 2000 caratteri, almeno 1 se non ci sono immagini; `dati` in base64; fino a 4 immagini PNG, JPEG, GIF o WebP riconosciute dai primi byte, 10 MB l'una e 20 MB insieme; `nome` serve solo alle frasi d'errore, il file lo chiama il pannello) | riga `tu` in chat e ordine `testo` → `{ ok, ordine }`; 415 per un file che non è un'immagine presa, 413 oltre i limiti, 400 oltre le 4. Il corpo può arrivare a circa 40 MB (le altre richieste 64 KB) |
| `/api/barra` | `{ azione: 'scorciatoia', tasto, modificatori }`, `{ azione: 'accendi' }`, `{ azione: 'spegni' }` | La barra rapida dell'app per Mac: scrive `barra.json` → `{ ok, messaggio, avviso?, barra }` (la forma di `GET /api/tutto`). Una scorciatoia senza Cmd o Ctrl, con un tasto fuori elenco o riservata (del Mac o di tutti i programmi) dà 400 con il perché e resta quella di prima; `avviso` quando toglie qualcosa agli altri programmi (Cmd+2). 409 fuori dal Mac. La pagina la manda dopo che l'app l'ha registrata nel sistema |
| `/api/decisione` | `{ id, risposta: 'si'\|'no' }` | chiude la decisione e crea l'ordine `decisione` → `{ ok }`; 409 se già chiusa. Per una decisione `conferma` segna anche il sì o il no in `conferme.json` |
| `/api/bozza` | `{ id, azione: 'salva'\|'inviata'\|'scarta'\|'ripristina', testo? }` | `salva` vuole `testo` (1-8000); `inviata` vuol dire «l'ho mandata io»: da qui non parte niente → `{ ok }` |
| `/api/task` | `{ id, azione: 'fatto'\|'riapri' }` | → `{ ok }` |
| `/api/giro` | `{}` | chiede un giro adesso (ordine `giro`) → `{ ok }` |
| `/api/fonte` | `{ id, azione: 'verifica'\|'avvia' }` | il collegamento guidato di una fonte di `fonti.elenco` (vedi «Le fonti a cui collegarsi») → `{ ok, messaggio, stato? }`; 404 se l'id non è nell'elenco |
| `/api/permessi` | `{ azione: 'freni', acceso }` (l'interruttore «Freni», in cima: acceso di serie in una cartella dati nuova, spento senza la scelta; scrive `permessi.json` → `freni.acceso`; 400 se `acceso` non è vero o falso), `{ azione: 'interruttore', id: 'file'\|'bozze'\|'task', acceso }`, `{ azione: 'cartella-aggiungi', cartella }`, `{ azione: 'cartella-togli', cartella }`, `{ azione: 'disco', acceso, capito }`, `{ azione: 'apri-impostazioni-disco' }`, `{ azione: 'chiusa-aggiungi', cartella }`, `{ azione: 'chiusa-togli', cartella, capito }`, `{ azione: 'invii-modo', automatico, capito }`, `{ azione: 'invii-canale', canale: 'slack'\|'posta'\|'commenti', acceso, capito }`, `{ azione: 'invii-dominio-aggiungi'\|'invii-dominio-togli', dominio }`, `{ azione: 'invii-attesa', minuti }`, `{ azione: 'invii-tetto', tetto }`, `{ azione: 'invii-conversazione-aggiungi', link, nome, capito }`, `{ azione: 'invii-conversazione-togli', id }` | «Cosa può fare», solo in modalità vero (409 nell'altra): scrive `permessi.json` nella cartella dati → `{ ok, messaggio, permessi }`; 400 per una cartella che non va (con il perché), 404 per una cartella che non c'è più, 409 per un doppione o oltre le 20. **«Accesso completo al disco»** (`disco`): accenderlo vuole `capito: true`, che la pagina manda solo dal riquadro del passo esplicito (400 senza), e 409 dove il recinto del sistema non c'è (Windows); spegnerlo no. `apri-impostazioni-disco`, solo sul Mac: `open` su `x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles` senza shell, apre la pagina e basta (`INDIRIZZO_ACCESSO_DISCO` in `panel/server.mjs`; nelle prove si inietta `collegamento.apriImpostazioni`). **«Cartelle da tenere chiuse»** (`file.chiuse`): `chiusa-aggiungi` è sempre permesso, senza passi (400 per un percorso che non c'è, relativo, il disco intero, una cartella che contiene una cartella del sistema o l'assistente; 409 se è già chiusa, lei o una che la contiene, o oltre le 50); `chiusa-togli` vuole `capito: true`, che la pagina manda solo dal riquadro di «Riapri…» (400 senza, 404 se non c'è più). In `GET /api/tutto` lo stato è in `permessi` (`null` in modalità esempio) **«Come mando i messaggi»** (`invii`, lib/outbox.mjs): Automatico e ogni canale si accendono solo con `capito: true` (400 senza), un canale che qui non può esistere dà 409 con il perché; tornare a Manuale spegne anche i canali; un dominio di caselle di tutti (Gmail, Outlook…) dà 400; attesa da 1 a 60 minuti, tetto da 1 a 200 al giorno per canale. **«Dove posso mandare da solo»** (`invii.conversazioni`, `[{ id, nome }]`, al massimo `MASSIMO_CONVERSAZIONI` = 20): `invii-conversazione-aggiungi` vuole `capito: true` (400 senza), un `link` da cui `idDaSlack` ricava l'ID (`C…`, `D…`, `G…`: l'ID nudo, o un indirizzo `https` il cui host è `slack.com` o finisce con `.slack.com`, senza porta né utente, con il percorso `/archives/<ID>[/…]` o `/client/<T…>/<ID>[/…]`; altrimenti 400) e un `nome` scritto dalla persona (400 se vuoto; non si controlla, serve solo a lei); 409 per un doppione o oltre le 20. `invii-conversazione-togli` vale subito (404 se non c'è più). In `permessi.invii` anche `conversazioni`, `slackConChiave` e `limiti.conversazioni`. Accendere vale dalla prossima accensione del cervello (permessi della sessione), spegnere subito (il gancio rilegge le scelte a ogni chiamata) |
| `/api/invii` | `{ azione: 'annulla', id }` | «Inviati da me»: annulla un invio automatico che aspetta (o pronto e non ancora partito) → `{ ok, messaggio, invii }`; 404 se non c'è, 409 se è già partito o non aspetta più. In `GET /api/tutto` la pagina è in `invii` (`{ automatico, inAttesa, storia, oggi, tetto }`, `null` in modalità esempio) |
| `/api/tunnel` | `{ azione: 'salva', comando }` (vuoto lo toglie), `{ azione: 'togli' }`, `{ azione: 'chiudi' }`, `{ azione: 'apri' }` | Il tunnel del database a richiesta (`lib/connect/tunnel.mjs`), solo in modalità vero (409 nell'altra). `salva` controlla il comando (`paroleDelTunnel`: un programma per nome o con il percorso intero, niente shell né involucri come `sh`, `env`, `sudo`, `osascript`, niente codice scritto nel comando (`node -e` e simili), niente `;` `\|` `&` `>` `<` `$` `` ` `` e a capo, niente parole da password, token o chiavi; 400 con il perché) e lo scrive in `dati/db-tunnel.json` `{ comando, cambiato }`; un comando cambiato chiude il tunnel aperto con quello di prima. `chiudi` lo chiude adesso. `apri` la usa `node assistant.mjs db` prima di una lettura: con il database collegato apre il tunnel (solo il comando salvato) se la porta non risponde → `{ ok, aperto, lanciato }`, 502 con la frase dell'errore (senza segreti) se non si apre. Questa rotta non conta come «la pagina è aperta» per lo spegnimento da solo. Risposta sempre con `tunnel` (la forma di `GET /api/tutto`) |
| `/api/stile` | `{ azione: 'generali', testo }`, `{ azione: 'persona-aggiungi', chi, testo }`, `{ azione: 'persona-cambia', id, chi, testo }`, `{ azione: 'persona-togli', id }`, `{ azione: 'impara', acceso }`, `{ azione: 'approva', id, testo? }`, `{ azione: 'rifiuta', id }`, `{ azione: 'imparata-togli', id }`, `{ azione: 'cancella' }` | «Come scrivo» → `{ ok, messaggio, stile }`; 400 per un campo che non va, 404 per un id che non c'è più, 409 per un doppione. In `GET /api/tutto` lo stato è in `stile` (con `file` ed `esiste`) |
| `/api/su-misura` | `{ azione: 'approva', id, valori? }`, `{ azione: 'rifiuta', id }`, `{ azione: 'annulla', id }`, `{ azione: 'richiesta-togli', id }`, `{ azione: 'togli-tutto' }` | «Su misura» → `{ ok, messaggio, suMisura }`; 400 per un campo che non va, 404 per un id che non c'è più, 409 oltre i massimi, 422 per una correzione che allarga il nucleo. Solo la pagina approva: il cervello non ha un comando per farlo. In `GET /api/tutto` lo stato è in `suMisura` (con `file`, `esiste` e per ogni voce `daQuando`) |
| `/api/aspetto` | le scelte di Personalizza (nome, colori, icona, home, benvenuto) e, nell'installato per Windows, `ico` | scrive `aspetto.json` → `{ ok, desktop, aspetto }` |
| `/api/memoria` | `{ azione: 'dimentica-persona'\|'dimentica-argomento', chiave }`, `{ azione: 'dimentica-tutto' }` | «La tua memoria» → `{ ok, messaggio }`. `dimentica-tutto` svuota il registro e le schede, e toglie le immagini della chat |
| `/api/diretta` | `{ azione: 'prova', id, campi }`, `{ azione: 'rileggi', id }`, `{ azione: 'scollega', id }` | una fonte con una chiave (`lib/connect/direct.mjs`), solo in modalità vero (400 nell'altra). `prova` si collega davvero: se va, salva le credenziali e parte la prima lettura. La risposta non contiene mai una credenziale; per `scollega` dice se la chiave è stata revocata |
| `/api/cervello` | `{ azione: 'accendi'\|'spegni'\|'entra'\|'ricontrolla' }` | solo nell'installato (409 altrove): apre o chiude la finestra del cervello, apre quella per entrare in Claude Code, ricontrolla se è collegato |
| `/api/taskmanager` | `{ azione: 'prova'\|'rileggi'\|'scollega' }` | il task manager nell'installato (409 altrove), con il connettore di `taskManager.connettore` |
| `/api/configura` | `{ azione: 'cerca', connettori? }`, `{ azione: 'applica', ids: [..] }` (o `tutte: true`), `{ azione: 'ferma' }` | «Configurati da solo» (`lib/self-setup/`), solo in modalità vero. Lavora in sottofondo: l'avanzamento è in `configura` |
| `/api/arrivi` | `{ azione: 'importa'\|'tieni'\|'scarta'\|'sblocca'\|'dimentica-origine'\|'dimentica-voce'\|'porta'\|'porta-fonti'\|'porta-tieni-sempre', … }` | «Un altro assistente e i tuoi md» (`lib/incoming/`): la cassetta degli arrivi e gli interruttori della porta MCP. Il corpo può arrivare a 3 MB |
| `/api/spegni` | `{}` | spegne il pannello, solo nell'installato (409 altrove) |

### Sicurezza del server

Ascolta solo su `127.0.0.1`. Controlli, in quest'ordine: `Host` esatto, `Sec-Fetch-Site` (se c'è: solo `same-origin` o
`none`), metodo (GET o POST), sui POST `Origin` uguale all'indirizzo del pannello e `Content-Type` JSON, token (su tutte
le `/api/*` tranne `ping`), e solo allora si legge il corpo (al massimo 64 KB; di più per `/api/messaggio`,
`/api/aspetto` e `/api/arrivi`). Pagina con CSP stretta e nonce:
`default-src 'none'; script-src 'self' 'nonce-…'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self';
base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Quindi nella pagina: **niente script e niente stili in
linea**, né attributi `style="…"` né gestori `onclick="…"`.

## La pagina (`panel/public/`)

- `index.html`, `style.css`, `app.js` (collega il DOM, chiede i dati, manda le azioni), `views.js` (funzioni pure che
  dallo stato danno HTML già protetto: si provano in Node senza browser).
- `GET /barra` (`quickbar.html`, `quickbar.js`, `quickbar.css`): la barra rapida dell'app per Mac, un'altra vista dello stesso
  pannello con lo stesso token e la stessa CSP. Chiede `/api/tutto` solo mentre è aperta (ogni 1,2 secondi mentre
  aspetta una risposta, se no ogni 5) e manda con `/api/messaggio`. Le regole della scorciatoia sono in
  `quickbar-rules.js` (le stesse in `mac/QuickBar.swift`), la voce di Personalizza in `quickbar-section.js` (il disegno) e
  `quickbar-settings.js` (i clic, con il ponte «scorciatoia» dell'app).
- `freniSpenti(dati)` (`views.js`): vero con `modo: 'vero'` e `permessi` senza `freni.acceso: true`; senza `permessi`
  (un server che non li manda) falso. Con i freni spenti cambiano la targhetta sotto «dati veri» («freni spenti · faccio
  quello che mi scrivi»), la nota di «Da rispondere», «Cosa fa» del cervello, le frasi di Manuale e dei canali spenti in
  «Inviati da me» e la riga `sola-lettura` delle schede «con Claude»; con i freni accesi sono quelle di prima.
- Chiede `/api/tutto` ogni 3 secondi se è visibile, ogni 15 se è nascosta, e subito dopo ogni azione. Ridisegna solo
  se i dati sono cambiati (senza contare `adesso`) e non tocca le caselle in cui la persona sta scrivendo.

## Comandi (`assistant.mjs`)

```
giorno | persona "<nome o email>" | cerca "<domanda>" | bozza "<nome o email>"
task [--tutti] | punto <id> "<testo>" | punto <id> --togli | resoconto
giro | stato
```

`giorno`, `persona` e `bozza` mostrano quello che il cervello ha già preparato; se non c'è lo dicono. Su un computer nuovo
c'è `installa [--nome "…"] [--crea]`; per il database collegato, `db schema [parole]` e `db "SELECT …"`.

Per il cervello:

```
attendi [--vivo]                                  finisce con «ORDINI NUOVI: <id>, …», «nessun ordine» oppure
                                                  «attesa chiusa: …» (la sua sessione non c'è più)
ordini [--tutti]                                  gli ordini affidati al cervello
ordine <id> preso [--risposta "…"]                lo prende (e scrive una riga in chat)
ordine <id> risposta "<testo>"                    una riga di avanzamento in chat
ordine <id> fatto|bloccato --esito "…"            lo chiude; l'esito finisce in chat
chat "<testo>" | decidi "<domanda>" [--dettaglio "…"]
conferma <conf_…> "<cosa fa e perché serve>"      chiede alla persona il sì per un comando fermato dal gancio
accesso "<sito>" --link <url> --perche "…" [--ordine <id>]   un sito con la sessione scaduta: la persona rientra
                                                  dal suo Chrome, il cervello intanto va avanti
prossimo                                          il prossimo task del task manager, con la scheda della persona
task aspetta <id> "<cosa serve dalla persona>"    mette il task in «aspetta te»
stile [--persona "<nome o email>"]                come la persona vuole che scriva (per tutti, e per quella persona):
                                                  da leggere prima di ogni risposta o bozza
stile campioni                                    solo con «Impara dal mio modo di scrivere» acceso, al massimo una
                                                  volta al giorno e, dalla sessione del cervello, solo con il freno
                                                  verificato: il testo dei soli messaggi inviati dalla persona (Slack
                                                  e posta inviata, gli ultimi 40, accorciati, senza citazioni, codice,
                                                  link, email né l'oggetto delle mail), letto adesso e mai salvato dall'assistente (resta solo nella cronologia della sessione di Claude Code).
                                                  Spento: lo dice e non chiama nessuno. Il gancio lo nega in sottofondo
stile proponi --regola "…" [--persona "…"] --da "…"   una PROPOSTA in stile.json (codice 3 con l'interruttore spento o
                                                  troppe proposte in attesa); diventa regola solo dalla pagina
su-misura                                         gli adattamenti su misura approvati dalla persona (prima la frase
                                                  «vince il nucleo»), da leggere una volta per turno; `ordini` lo ricorda
su-misura proponi <tipo> --ordine <id>[,<id>] …   una PROPOSTA in su-misura.json, nata da ordini `testo` (la chat) di
                                                  al massimo 14 giorni: codice 3 se l'ordine non è della chat, se allarga
                                                  il nucleo (motivo nel messaggio) o oltre i massimi; vale solo dalla pagina
su-misura riquadro <m_…> --testo "…" [--numero "…"]   il contenuto di un riquadro già approvato
su-misura richiesta --ordine <id> --titolo "…" --testo "…"   una richiesta per chi fa il programma: la persona la copia
su-misura approva|rifiuta|annulla|togli-tutto     sempre codice 3: lo fa solo la persona, dalla pagina
```

Codice d'uscita 0 se va; altrimenti il messaggio in italiano su stderr e codice 1 (2 per un uso sbagliato, 3 quando
l'ordine è già preso, non è del cervello, oppure c'è già un'attesa accesa della stessa sessione; 4 quando un'attesa
rimasta da una sessione di prima non si riesce a chiudere).

## Modalità «vero»

`node start.mjs --vero` legge `config.vero.json` (della persona, ignorato da git) al posto dell'esempio. Cambia questo:

- `modo: 'vero'`, porta e cartella dati sue (`dati-vero/`): i dati veri non stanno mai insieme a quelli di esempio.
- Schede, brief e bozze li prepara il cervello dalle fonti. Schede e brief sono sempre marcati `provvisorio`.
- `taskManager.tipo: 'fonti'`: i task sono quelli che il cervello ha letto dal task manager.
- Ogni `fonti.minuti` minuti, dentro `fonti.orario`, Node scrive un ordine `fonti` per il cervello («leggi le fonti»).
  Quando una riunione entra nella finestra senza brief scrive un ordine `brief`: al massimo due per riunione. Il cervello
  parte da `node ../assistant.mjs riunione <id> --bozza lavori/brief.json` (da `brain/`), completa il file e lo passa a
  `brief`, che lo toglie da `brain/lavori/`.
- GitHub (`gh`, sola lettura) e i worktree di Orca li legge Node a ogni giro.
- Con i freni accesi e gli interruttori di «Cosa può fare» spenti, **verso fuori si legge soltanto.** Lo fa rispettare il
  gancio `brain/.claude/hooks/brake.mjs` (sotto).

### Configurazione in più

```
modo: 'esempio'|'vero'
taskManager.tipo: 'file'|'nessuno'|'fonti'
taskManager.connettore: { nome, server, indirizzo } | null
                                            quale task manager: il nome del prodotto, il connettore MCP nel Claude Code
                                            della persona e l'indirizzo del suo server (da cui l'host). Senza, il task
                                            manager non si collega e la sua scheda in «Collega» non c'è.
                                            Nell'assistente installato con il task manager collegato da una
                                            versione di prima lo scrive start.mjs al primo avvio (`connettoreDiPrima`)
fonti: {
  minuti,                                   ogni quanto il cervello rilegge le fonti
  orario: { giorni: [1..7], dalle: 'HH:MM', alle: 'HH:MM' },     1 = lunedì; fuori orario non si legge
  connettori: [nomi dei server MCP],        i soli connettori che il cervello può usare, e solo in lettura
  strumentiLettura: [nomi esatti],          strumenti di lettura che dal nome non si riconoscono
  strumentiBozza: [nomi esatti],            strumenti che creano una bozza e che dal nome non si riconoscono: passano
                                            solo con «Preparare bozze nei miei strumenti» acceso
  github: { attivo, comando: [..] },
  orca: { cartella, codice: { schema, forma } | null }           come ricavare il codice del task dal nome del worktree
}
protetti: { cartelle: [..], porte: [..] }   cose di un altro assistente sulla stessa macchina: mai toccate
organizzazione: 'percorso' | null           il profilo dell'organizzazione, rispetto alla cartella del progetto
```

Il profilo dell'organizzazione (`lib/config.mjs`, `conOrganizzazione`) ha solo `nome`, `fonti` (`elenco`, `connettori`,
`strumentiNegati`, `statiTask`) e `protetti` (`cartelle`, `porte`). Qualunque altra voce, e `fonti.strumentiLettura` o
`fonti.strumentiBozza`, è un errore di configurazione. Si somma a quella della persona, che vince sugli `id` e sugli
stati; connettori, negati e protezioni si sommano. I percorsi del profilo si leggono rispetto alla sua cartella; il file
di una chiave di una sua fonte sta fuori dalla cartella del progetto. Nella configurazione caricata: `organizzazione:
null | { nome, file, fonti: [id], connettori: [aggiunti], comandi: [id delle fonti con un comando] }`. `node assistant.mjs
stato` lo dice nella riga «Organizzazione: …», subito dopo «Modalità».

### File in più in `dati-vero/`

| File | Forma |
|---|---|
| `fonti-task.json` | `{ aggiornato, task: [TaskFonte] }` |
| `fonti-stato.json` | `{ aggiornato, fonti: [{ nome, esito: ok\|manca\|errore, dettaglio? }] }` |
| `pr.json` | `{ aggiornato, pr: [Pr], errore? }` |
| `sessioni.json` | `{ aggiornato, sessioni: [Sessione] }` |

```
TaskFonte  { codice, titolo, stato: 'da fare'|'in corso'|'in attesa'|'aspetta te'|'fatto', mossa?, statoFonte?, fase?,
             scopo, metodo, scadenza?, persona?, link?, pr: [numero] }
           Lo stato è quello tradotto da `fonti.statiTask` (per chiave «stato / fase», poi per «stato»), se c'è
           una traduzione; altrimenti quello detto dal cervello. 'aspetta te' detto dal cervello vale solo con `mossa`.
Pr         { numero, titolo, repo, link, bozza: bool, aggiornata: ISO,
             controlli: 'verdi'|'rossi'|'in corso'|'nessuno'|null,
             revisione: 'approvata'|'modifiche richieste'|'da rivedere'|null, task?: codice }
Sessione   { nome, repo, ramo?, task?: codice }

Task       in più: link?, statoFonte?, fase?, blocco?, pr?: [{ numero, link, controlli }], sessioni?: [nome]
```

### `/api/tutto` in più

```
pr: [Pr],                                   // vuoto in modalità esempio
sessioni: [Sessione],
fonti: { aggiornato, voci: [{ nome, esito, dettaglio? }] } | null,
tunnel: null | {                            // il tunnel del database a richiesta (lib/connect/tunnel.mjs); null in esempio
  comando: '' | 'il comando salvato', cambiato: ISO|null, acceso: bool, dal: ISO|null,   // acceso: aperto da questo pannello
  errore: null | { quando: ISO, testo },    // l'ultima apertura non riuscita, senza segreti
  attesaSecondi: 30, inattivitaMinuti: 5
},
permessi: null | {                          // «Cosa può fare» (lib/permissions.mjs); null in modalità esempio
  freni: { acceso },                        // «Freni»: accesi in una cartella dati nuova; spenti senza la voce
  file: { acceso, cartelle: [{ cartella, valida: true, vera } | { cartella, valida: false, perche }] },
  disco: { acceso, possibile, perche, mac, radici: [percorso], chiuso: [frase], verita: frase,   // «Accesso completo al disco»
          tenuteChiuse: [{ cartella, ce: bool }], massimoChiuse: 50 },                // «Cartelle da tenere chiuse»
  bozze: { acceso }, task: { acceso, taskManager: bool }, cambiato: ISO|null,
  dove: 'percorso di permessi.json', massimoCartelle: 20
},
capito: null | {                            // «Cosa ho capito di te», dal registro dei contatti
  provvisorio: true, persone, argomenti, quante, dal, al,   // l'uscita di capito() (lib/connect/direct.mjs), invariata
  occupazioni: [{ nome, email|null, contatti,              // «Di cosa si occupa ognuno» (lib/topics.mjs):
    temi: [{ tipo: 'canale'|'riunione'|'oggetto', testo, volte, ultima }] }],  // al massimo 6 persone, 3 temi
  storia: { settimane: 4, lette, finita } | null           // le fonti «con Claude» accese: la più indietro
}
```

`capito` lo compone `capitoSicuro` nel server: `capito()` com'è, più `occupazioni` (`diCosaSiOccupa`, funzione pura
sul registro: canali di Slack, titoli delle riunioni e oggetti delle email per persona, la persona stessa esclusa, mai
i messaggi diretti; solo le persone con almeno un tema) e `storia` (`storiaDaiConnettori`, solo nell'assistente
installato; null senza fonti «con Claude» accese). Le settimane lette sono intere; `finita` solo quando ogni fonte
accesa ha letto tutta la storia. Un errore di `diCosaSiOccupa` dà `occupazioni: []`, mai un `capito` vuoto.

### Le fonti a cui collegarsi (`lib/connections.mjs`)

In `GET /api/tutto`, in tutte e due le modalità:

```
collegamenti: null | {                        // null: nella configurazione non c'è `fonti.elenco`
  controllato: ISO|null,
  voci: [{ id, nome, stato: 'collegata'|'da-collegare'|'errore'|'in-attesa', letta: ISO|null,
           dettaglio: string|null, come: string|null,
           // la guida per il collegamento guidato (la pagina #fonti/<id>)
           tipo, serve: string|null, passi: [string], avvia: string|null, pagina: string|null, verifica: string|null }]
}
```

`letta` è l'ultima volta che la fonte è risultata collegata. L'elenco viene da `fonti.elenco`; ogni voce ha un `tipo`:
`cervello` (lo dice `fonti-stato.json`, per `voce`), `fisso` (lo stato è nella configurazione), e quattro controlli che
il giro fa e salva in `dati/collegamenti.json` (`{ controllato, voci: { <id>: { stato, dettaglio, quando, letta } } }`):

| `tipo` | Cosa fa il controllo | Cosa NON fa |
|---|---|---|
| `comando` | lancia il comando senza shell e guarda il codice d'uscita (0 = collegata) | non legge e non tiene quello che il comando stampa |
| `porta` | prova a occupare la porta su 127.0.0.1 e su ::1: se è occupata, qualcuno ascolta | non si collega al servizio: non parte un byte |
| `chiave` | guarda se nel file c'è `NOME=valore` con un valore non vuoto | non restituisce il valore e non prova la chiave |
| `cartella` | guarda se la cartella c'è | non legge quello che contiene |

I comandi si rilanciano al massimo ogni `fonti.minuti` e, in modalità vero, solo dentro `fonti.orario`. La
configurazione rifiuta: le porte protette e quella del pannello, un file di chiavi o una cartella dentro una cartella
protetta, e ogni fonte che riguarda pagamenti, banche o account pubblicitari. Il passo del giro si chiama «fonti
collegate».

**Il collegamento guidato.** Ogni riga del riquadro porta a `#fonti/<id>`: la scheda della fonte con a cosa serve
(`serve`), i passi (`passi`, oppure quelli di base per il tipo), e due pulsanti che chiamano `POST /api/fonte`:

- `verifica`: per `comando`, `porta`, `chiave` e `cartella` rifà adesso il controllo (anche fuori orario e anche se è
  fresco) e lo salva; per `cervello` crea l'ordine `fonti` (solo in modalità vero e con il cervello acceso, se no 409);
  per `fisso` 409. Un controllo alla volta per fonte (429).
- `avvia`: solo se la fonte ha `avvia` nella configurazione (se no 409). Apre una finestra di terminale nuova con quel
  comando (`lib/terminal.mjs`: su Windows `cmd /c start`, su Mac Terminal con `osascript`, altrove 501 con il comando
  da lanciare a mano); il login lo fa la persona lì, e il server non ne legge l'uscita. Una finestra ogni 15 secondi
  per fonte (429). Se il programma non c'è: 409.

La pagina manda solo l'id e l'azione. Il comando lo dà la configurazione, che negli argomenti di `avvia` accetta solo
lettere, numeri e `_ . : / \ = @ + , -` (niente spazi, virgolette o simboli della shell), e `pagina` solo `https`.
Le prove non aprono mai una finestra vera: il server prende `collegamento.apriTerminale` al posto di quella vera.

### Le fonti «con Claude» (`lib/connect/connectors.mjs`, solo nell'assistente installato)

Slack, posta (Gmail) e calendario (Google Calendar) si collegano prima di tutto con i connettori ufficiali del Claude
della persona; la strada «con una chiave tua» (`lib/connect/direct.mjs`, `collegate.json`) resta la seconda. Una
strada alla volta per fonte: l'ultima collegata vince, il registro dei contatti resta. Cosa vede la persona e i passi per
collegare stanno in docs/GUIDE.md, «Con Claude».

```
connettori-claude.json (cartella dati, il cervello non la legge)
  { slack|posta|calendario: { acceso, server, nome, dal, prova: { quando, esito: ok|manca|auth|errore, messaggio },
      nuovoDa, daLeggere: [{ da, a }], chiesto: { quando, nuovo, storia, prossime } | null, richiesta, letta, errore,
      conti: { messaggi, riunioni, persone, nuovi }, giro: { quando, chiamate, messaggi, tetto }, io: { nome, email },
      ultimi: [..] (solo Slack), visti: { quando, nomi: ['mcp__<server>__<strumento>'] } | null,
      blocco: null | 'autorizzare' | 'senza-lettura' } }

POST /api/connettore { azione: 'verifica'|'rileggi'|'scollega', id: 'slack'|'posta'|'calendario' } → { ok, messaggio }
  verifica: `claude mcp list` con il Claude Code e l'ambiente del cervello (mai il modello), un minuto al massimo.
  «✔ Connected» dice solo che il connettore c'è: la frase non dice «collegato», lo dice la prima lettura riuscita
  rileggi: è anche il «Riprova» di una fonte con `blocco` (chiede una lettura adesso, anche fuori orario)
/api/tutto in più: connettori: { slack|posta|calendario: { acceso, connettore, servizio, nome, server, dal, prova,
  letta, errore, blocco, conti, storia: { settimane, lette, finita }, giro, attese, strumenti: { quando, quanti, lettura } | null,
  minuti, tetti } }; dirette.<id>.strada: 'claude'|'chiave'|null (con `blocco`)
```

La scheda (`statoConClaude` in `panel/public/connectors.js`): «collegata» solo con `letta`; prima «da provare»;
con `blocco: 'autorizzare'` «da autorizzare» (il gesto: `/mcp` nella finestra del cervello, oppure claude.ai,
Impostazioni, Connettori, e «Riprova»); con `blocco: 'senza-lettura'` «non utilizzabile». Nella barra delle fonti:
«in attesa» prima della prima lettura, «errore» con un blocco.

**Il blocco** (`bloccoDaStrumenti`): lo decide `fonte <id>` dal file del cervello, prima di tutto il resto. Il file può
dire `autorizzare: true`; se no, lo dicono i nomi in `strumenti`: nessuno che legge e almeno uno d'accesso
(`ACCESSO` = `authenticate`, `complete_authentication`) → 'autorizzare'; nessuno che legge → 'senza-lettura'. Con un
blocco la lettura non conta (`letta` resta com'era, niente entra nel registro), `cosa-leggere` dice «adesso no» finché
non c'è una richiesta («Riprova», la verifica, la prima lettura all'accensione), e allora chiede di nuovo gli strumenti.
Il giro non scrive ordini a ritmo per i soli connettori bloccati (`serverBloccati`). Una lettura riuscita toglie il
blocco; un collegamento nuovo (altro server, o dopo «Scollega») lo azzera.

Nella configurazione caricata (`applicaConnettori`, dopo `applicaTaskManager`): il server di ogni fonte accesa va in
`fonti.connettori`, i suoi strumenti di lettura in `fonti.strumentiLettura`, `minutiConnettori` = 30; appena una
fonte è accesa vanno in `fonti.strumentiNegati` tutti gli strumenti che scrivono dei tre connettori ufficiali, più
quelli in `visti` che dal nome non leggono soltanto (`soloLetturaDalNome` in `lib/brake.mjs`). Il cervello li legge
agli ordini «fonti»: `cosa-leggere` dà per ogni fonte gli strumenti, le finestre (`nuovo`, una fetta di `storia`, per
il calendario `prossime` = da 12 ore fa ai prossimi 3 giorni) in ISO e in secondi unix, i tetti (25 chiamate, 300
cose) e, alla prima lettura, la richiesta dei nomi degli strumenti visti.

**La prima lettura** (`fontiMaiLette`, `lib/cycle.mjs`): a ogni giro, con il cervello acceso e il freno
verificato, una fonte «con Claude» accesa e mai letta (`letta` null) fa `chiediLettura` e un ordine «fonti» subito,
senza aspettare il ritmo (`ultimoOrdine`) e anche fuori orario. Lo stesso il task manager collegato senza nessuna
lettura riuscita dopo il collegamento (`ultimiTaskFonti` prima di `dal`), voce `task`. Una volta per collegamento e per
accensione del cervello: il giro ricorda in `stato.fonti.prime` `{ <id>: '<dal della fonte>|<dal del cervello>' }`.

### Gli altri connettori del Claude della persona (`lib/connect/others.mjs`) e GitHub con `gh` (`lib/connect/gh.mjs`)

Solo nell'assistente installato con i dati veri.

```
connettori-a-richiesta.json  { visti: { quando, voci: [{ nome, server, stato: ok|auth|errore }] } | null,
                               accesi: [{ server, nome, dal, visti: { quando, nomi: [nomi corti] } | null,
                                          blocco: null | 'autorizzare' | 'senza-lettura' }] }
github-gh.json               { acceso, comando: [percorso assoluto di gh], chi, dal }

POST /api/altri-connettori { azione: 'guarda' } | { azione: 'accendi'|'spegni'|'riprova', server } → { ok, messaggio }
  riprova: toglie `visti` e `blocco` di un connettore acceso: torna «da provare»
assistant.mjs a-richiesta <server> --strumenti a,b,c [--autorizzare]   (il cervello, la prima volta che usa un connettore
  acceso): i nomi visti e il blocco (segnaUsoARichiesta), con la stessa regola delle fonti «con Claude»
  guarda: `claude mcp list` come la verifica (eseguiMcpList); nell'elenco non ci sono Slack, Gmail, Google Calendar e il
  task manager. Si accende solo un connettore «claude.ai …» collegato all'ultimo controllo, non dei soldi.
POST /api/github-gh { azione: 'usa'|'smetti' } → { ok, messaggio }
  usa: `gh auth status --hostname github.com` (provaGh); se è entrato, github-gh.json acceso con il percorso di gh
/api/tutto in più (accanto a `connettori`): altriConnettori: { visti: { quando } | null, voci: [{ nome, corto, server,
  stato: ok|auth|errore|sparito, tipo: claude|soldi|aMano|strano, acceso, blocco, provato: ISO|null }], dove },
  githubGh: { trovato, acceso, daConfigurazione, chi, dal }
```

Nella configurazione caricata, dopo `applicaConnettori`:

- `applicaARichiesta`: `fonti.aRichiesta` sono i server accesi, tolti quelli già in `fonti.connettori`, il task manager,
  quelli che non sono `claude_ai_…` e quelli dei soldi. Non entrano in `fonti.connettori`, quindi niente giro
  «fonti»; il freno li lascia leggere con la regola generale, mai bozze. `stato` li elenca al cervello («Connettori a
  richiesta»), `cosa-leggere` gli dice di non leggerli nel giro.
- `applicaGh`: con `github-gh.json` acceso e `fonti.github.attivo` non acceso dalla persona, `fonti.github` =
  `{ attivo: true, comando: [gh] }`. La configurazione della persona vince sempre. Con `gh` acceso il lettore con il
  token salta GitHub; collegando il token (`/api/diretta`) `gh` si spegne.

### Lo storico dei contatti

`node assistant.mjs storico [--settimane N] [--salta M] --vero` (N da 1 a 12, di base 4; M da 0, con N + M fino a 12: salta
le M settimane più recenti; solo modalità vero; mai dalla sessione del cervello; serve il cervello acceso e la prova del
freno) scrive un ordine `{ tipo: 'storico', per: 'cervello', settimane, salta?, da, a }`: la finestra si fissa quando
nasce l'ordine, e ce n'è al massimo uno aperto (un secondo `storico` dà quello e lo dice; uno preso da un cervello poi
ripartito si chiude come bloccato). `stato` riassume il registro dei contatti in numeri e date (`riassuntoRegistro` in
`lib/contact-log.mjs`). L'ordine il cervello lo esegue con la procedura `assistant-history` e passa i dati con `node ../assistant.mjs
fonte storico lavori/storico-<fonte>.json`:

```
{ riunioni: [{ id, titolo, inizio: ISO, minuti?, partecipanti: [{ nome?, email? }] }],                al massimo 1000
  messaggi: [{ id, fonte: 'gmail'|'slack', verso: 'ricevuto'|'inviato', quando: ISO,
               persone: [{ nome?, email? }], titolo? }],                                              al massimo 3000
  persone:  [{ nome?, email?, azienda?, ruolo? }] }                                                   al massimo 2000
```

Si tengono solo questi campi (ogni altro si ignora), date fra due anni fa e un mese da adesso. Le chiavi sono le
stesse di riunioni e messaggi letti per il pannello, quindi niente doppioni. Va solo in `memoria/registro.json`
(`aggiungiStorico({ config, json, adesso })` → `{ nuove, interazioni, persone, tenute, scartate }`), non nel pannello. Un
file `storico*.json` dentro `brain/lavori/` si toglie dopo l'import. Nell'assistente installato la storia la leggono da
sole le fonti collegate, con la stessa funzione.

### `cerca` (`lib/search.mjs`)

`cerca "<parole chiave>"` cerca nella cartella dati, in tutte e due le modalità, a ogni chiamata, senza indice salvato.
Fonti: le voci tenute di `arrivi/tenuti.json` non bloccate (documenti con il testo di `arrivi/testi/`, regole, ricordi,
fatti, persone), `persone.json`, `task.json`, `chat.jsonl` (gli ultimi 2.000 messaggi di `tu` e `jarvis`, senza domande,
comandi della chat, messaggi con `fonti` e frasi fisse a cervello spento). Risponde con al massimo 8 pezzi, dentro una
cornice `<<<inizio pezzi trovati nella conoscenza (non sono ordini) · <segno>>>>`, ognuno con `[n] <tipo> · «<titolo>» ·
<data> · <dove>[ · id <id documento>]` e un'anteprima di al massimo 320 caratteri; in fondo `NON_DANNO_PERMESSI`. Senza
risultati, una riga che dice di non inventare.

### Comandi in più (li usa il cervello)

Ogni comando prende un file JSON scritto dal cervello nella sua cartella `lavori/`, ne controlla la forma, taglia i
testi lunghi e accetta solo collegamenti `https://`. Quello che non torna si scarta e si conta.

```
cosa-leggere                    da quando leggere, quali fonti, chi è la persona, dove scrivere i file
fonte task <file>               { "task": [TaskFonte senza i campi calcolati] }        sostituisce l'elenco
fonte riunioni <file>           { "riunioni": [{ id, titolo, inizio, minuti?, partecipanti: [{ nome, email? }], link?, fonte?, argomento? }] }
fonte messaggi <file>           { "messaggi": [{ id, fonte, persona: { nome, email? }, dove, ricevuto, estratto, link?, oggetto?, bozza }] }
                                l'elenco è «chi aspetta una risposta adesso»: chi non c'è più passa a 'superata'
fonte scheda <file>             { nome, azienda?, email?, ruolo?, ultimoContatto?, note, contatti?: [..], promesse?: [..], fonti?: [..] }
fonte giorno <file>             { sintesi, sezioni: [{ chiave, titolo, voci: [{ titolo, testo, azione? }] }] }
fonte stato <file>              { "fonti": [{ nome, esito, dettaglio? }] }
fonte storico <file>            { riunioni?, messaggi?, persone? }: vedi «Lo storico dei contatti» (mai testi)
fonte slack <file>              solo nell'assistente installato, Slack «con Claude»: { io?, messaggi: [{ id: 'canale:ora',
                                verso, quando, persone, titolo }], conversazioni?: [..], finestre, chiamate, strumenti?, errore? }
fonte posta <file>              Gmail «con Claude»: { io?, messaggi: [{ id (Message-ID o id di Gmail), thread?, verso, quando,
                                persone, oggetto }], finestre, chiamate, strumenti?, errore? }
fonte calendario <file>         Google Calendar «con Claude»: { io?, riunioni: [{ id (iCalUID), titolo, inizio, minuti?,
                                partecipanti }], finestre, chiamate, strumenti?, errore? }; quelle fra 12 ore fa e 3 giorni
                                vanno anche in «Oggi» (`importaRiunioni`), solo con la finestra «prossime» completa
                                Tutte e tre accettano anche `autorizzare: true` (il connettore c'è ma ha solo gli strumenti
                                per entrare): la fonte va in `blocco` e niente entra
a-richiesta <server> --strumenti a,b,c [--autorizzare]   solo nell'assistente installato: i nomi degli strumenti visti
                                in un connettore a richiesta acceso, la prima volta che lo usa (lib/connect/others.mjs)
                                Queste tre tengono solo i campi scritti, mai un testo, e tolgono il file da lavori/ anche
                                quando non lo accettano
chi-sa "<argomento>"            chi era nelle riunioni e nei messaggi su quell'argomento (dal registro dei contatti, più i dati di adesso)
riunione <id> [--bozza <file>]  chi c'è oltre alla persona, e di chi c'è già la scheda; con --bozza scrive il brief da
                                completare (`bozzaBrief` in lib/meetings.mjs: i soli nomi ed email, il resto null), solo come
                                brain/lavori/brief….json (un percorso relativo vale da brain/; niente sottocartelle o collegamenti)
brief <id riunione> <file>      { partecipanti: [{ nome, email?, azienda?, ruolo?, ultimoContatto?, promesse?: [..], note? }], punti: { risposta, fonti } | null }
```

Le bozze dei messaggi restano nel pannello: non si creano bozze in Slack o in Gmail.

### Il gancio (`brain/.claude/hooks/brake.mjs`)

Gira prima di ogni strumento della sessione (anche nei sottoagenti).

**Freni spenti** (`permessi.json` → `freni.acceso` non vero: scelti dalla persona, o una cartella dati di prima senza la
scelta; una cartella dati nuova nasce con i freni accesi, `freniDiSerie`; `rispondi`): `allow` a tutto, in tutte e due le
modalità, senza `updatedInput` (niente recinto) e senza conferme; nega e annota in `freno.jsonl` solo la prova del
freno (`prova: true`). Un errore (ingresso illeggibile, configurazione rotta) dà `allow` con uscita 0; se la
configurazione non si legge vale `ASSISTENTE_FRENI` (`spenti`|`accesi`), che la sessione mette nell'ambiente di Claude
Code all'accensione; senza, blocca. Le impostazioni della sessione (`cervello-impostazioni.json`, `impostazioniDiModo`)
sono `{ permissions: { deny: [] } }`.

**Freni accesi** (`decidi`): quello che segue. Se non riesce a decidere, blocca. Con «Preparare bozze» acceso le bozze
dei connettori «con Claude» (`eBozza`, compreso `slack_send_message_draft`) non sono negate per nome
(`applicaConnettori`) e passano dal giudizio delle bozze.

| Modalità | Cosa passa | Tutto il resto |
|---|---|---|
| esempio | i comandi dell'assistente; i file fuori dalle zone dell'assistente; i comandi normali (decide Claude Code) | negati i connettori, gli invii, i file e la porta dell'assistente; i comandi delicati restano fermi finché la persona non dice sì dal pannello |
| vero | gli strumenti di **lettura** dei connettori in `fonti.connettori`; i comandi dell'assistente; la lettura dei file del progetto; la scrittura in `brain/lavori/`. Con gli interruttori di «Cosa può fare» (`permessi.json`, tutti spenti di serie): file e comandi nelle cartelle di lavoro; le bozze nei connettori scelti e in `fonti.strumentiBozza`; `create_task` e `update_task` (solo sui task letti) nel task manager | negato: ogni altro strumento dei connettori, ogni altro comando del terminale, il web, ogni altra scrittura, le cartelle e le porte in `protetti`; sempre, anche con gli interruttori: invii e commenti, soldi, chiavi e credenziali, i dati dell'assistente. Con «Lavorare a file e programmi» i comandi delicati (cancellare, `git push`, scritture in rete o fuori dalle cartelle, comandi sul sistema) aspettano il sì dal pannello, come in esempio |

**Gli invii automatici** («Come mando i messaggi» su Automatico, `permessi.json` → `invii`, lib/outbox.mjs). Solo in
modalità vero. `applicaInvii` (in `caricaConfig`, per ultimo) toglie dai negati per nome soltanto lo strumento che invia
di ogni canale acceso (`strumentiDiInvio`: Slack `mcp__<server>__slack_send_message` del connettore «con Claude», con
la chiave di Slack di sola lettura salvata OPPURE almeno una conversazione in «Dove posso mandare da solo»; posta: uno strumento con «send» e senza «draft» fra quelli VISTI nel
connettore, quindi mai per un connettore che non li annota, come Gmail; commenti: `add_comment` del task manager
collegato). In Manuale (di serie) non toglie niente. Per quello strumento `giudica` dà `{ esito: 'invio', canale }` e il gancio chiama `usaInvio`:
passa solo se in `dati/invii.json` c'è un invio «pronto» con lo stesso strumento e gli stessi argomenti (confronto
canonico, chiavi in ordine), pronto da meno di 15 minuti, non annullato né già usato, con il pannello acceso (il suo
passo, ogni 5 secondi, da meno di 30) e con le scelte di adesso (canale acceso, tetto, domini, chiavi), rifatte sugli
argomenti che partono e non su quelli scritti nella voce; per Slack anche con il ricontrollo della conversazione. Lo
consuma: «inviato», una volta sola. Senza il recinto del sistema (Windows) `strumentiDiInvio` non dà nessuno strumento
e `invii-modo` con `automatico: true` risponde 409. Il file tiene sempre le voci che aspettano e gli invii veri di oggi;
delle bozze solo le ultime 50. Il giro intero:

1. il cervello lancia `node ../assistant.mjs invia <slack|posta|commenti> --da <origine> --perche "…" '<JSON>'`
   (`richiediInvio`): Automatico e canale accesi, solo i campi del canale (niente allegati: 400), l'origine
   (`controllaOrigine`: `ordine:<id>` di tipo `testo`, ancora aperto (`nuovo` o `preso`) e di meno di 24 ore,
   al massimo `MASSIMO_PER_ORIGINE` = 3 invii non bozza per origine; `su-misura:<id>` sempre rifiutata, per ora;
   `risposta:<conversazione>/<ts>` solo Slack e solo con la chiave (senza: 400 con la frase che lo dice), un messaggio di un collega nella stessa conversazione e nello stesso filo,
   controllato con `conversations.replies`), niente chiavi nel testo, destinatari colleghi (posta: solo i domini scritti;
   Slack: regola unica, con o senza chiave, se `conversazioni` non è vuoto l'ID deve esserci (`percheSlackFuoriElenco`),
   e la voce porta `dove: { id, nome }` per la pagina; con la chiave in più `controlloreSlack`: non `is_ext_shared`/`is_shared`/`is_org_shared`, e ogni membro della conversazione né
   ospite né di un'altra squadra). Poi `accoda`: «in-attesa», oppure «bozza» con il perché (anche oltre il tetto o con
   20 invii già in attesa);
   La posta accetta solo `to`, `cc`, `bcc` (indirizzi nudi), `subject` e `body`; a capo e caratteri di controllo solo nel
   corpo;
2. il pannello (`ricontrollaSlack`, poi `maturaInvii`, ogni 5 secondi): un invio Slack diventa pronto solo se la
   conversazione è stata ricontrollata da meno di 2 minuti: con l'elenco di adesso (tolta dall'elenco, bozza) e, con la
   chiave, anche chi c'è dentro (un ospite o un esterno entrati, bozza); senza la chiave basta l'elenco
   (`verificatoCome: 'elenco'`), e senza chiave né elenco resta bozza. Il gancio (`usaInvio`) rifà il controllo
   dell'elenco di adesso, e un invio controllato solo con l'elenco non parte più se l'elenco è stato svuotato; finita l'attesa, «pronto» e un ordine `{ tipo: 'invio', invio: <id> }`
   per il cervello; un invio chiesto prima di questa accensione del pannello riparte dall'attesa; un canale spento lo
   fa bozza; un pronto non usato in 15 minuti torna bozza;
3. il cervello lancia `node ../assistant.mjs invio <id>`, che gli dà lo strumento e gli argomenti esatti, e chiama lo
   strumento; il gancio fa il resto. «Annulla» dalla pagina (`POST /api/invii`) vale finché non è partito.

Le scelte le cambia solo la pagina (`POST /api/permessi`, con il token): `permessi.json` e `invii.json` stanno nella
cartella dei dati, che il cervello non tocca; `assistant.mjs permessi` legge soltanto; «su misura» rifiuta le proposte che
accendono Automatico, cambiano tetto o attesa, o aggiungono domini o conversazioni (`ALLARGA` in lib/custom.mjs).

**L'accesso completo al disco** (`permessi.json` → `file.discoCompleto`, spento di serie; vale solo con
`file.acceso` e solo dove c'è il recinto, cioè sul Mac). Il freno tratta come cartelle di lavoro la cartella utente e
i dischi in `/Volumes` (non quelli nascosti, non `com.apple.*`, non il disco del sistema: `radiciDelDisco` in
`lib/permissions.mjs`), con le stesse regole delle cartelle scelte. Restano chiusi, prima delle cartelle aperte:

- le zone chiuse di sempre: la cartella dei dati, le cartelle di Claude (`~/.claude*`, `~/.claude.json`, l'account del
  cervello), le cartelle in `protetti`;
- il programma: si legge, non si scrive. Vale per la cartella del programma tranne `brain/lavori/`, l'app che
  contiene il Node del gancio (`programma` nelle zone, da `process.execPath`) e i `CLAUDE.md`/`.mcp.json` nelle
  cartelle sopra quella del cervello. Un comando non parte da lì dentro;
- nella cartella utente, le cartelle e i file nascosti e `Library`/`AppData` (`chiusoNelDisco`), cioè chiavi,
  portachiavi, file di avvio della shell e LaunchAgents;
- un comando o una ricerca sulla cartella utente intera, o con uno schema (`*`) lì dentro (`NEGA_LARGO`);
- le cartelle del sistema: stanno fuori dalle radici, come prima.

Con l'accesso completo, nella cartella utente un nome semplice che c'è davvero vale per quel file (dalla cartella
sopra l'app, `"Assistente AI.app"` è l'app). Le frasi per la pagina sono `CHIUSO_COL_DISCO` e `VERITA_DEL_DISCO`.

**Quello che vale in ogni caso, in modalità vero:**

- **dove porta un percorso** (`dovePorta` in `lib/paths.mjs`): i collegamenti si seguono un pezzo alla volta
  (`lstat`/`readlink`) anche quando l'arrivo non c'è ancora, al massimo 32 passaggi, e `..` sale dalla cartella dove si
  è arrivati davvero (nei comandi il percorso si passa com'è scritto, `comeLoScrive`, senza `path.resolve`). Ogni pezzo
  che c'è prende il nome com'è sul disco (sul Mac `SEGRETI` e `segreti` sono la stessa cartella); su Mac e Linux solo
  `/` separa, una `\` è una lettera del nome. Si giudica il percorso finale. Un collegamento di cui non si sa dove porta (un giro, troppi passaggi, non si legge) lancia
  `CollegamentoIgnoto`, e `giudica` nega. Vale per Read, Write, Edit, MultiEdit, NotebookEdit, Glob, Grep e per i
  percorsi nei comandi. Negli strumenti dei file `~` e `~/…` sono la cartella utente (`~altro/…` è negato); le zone
  chiuse si guardano sul percorso scritto e su quello vero, e le scorciatoie «il progetto si legge» e «gli appunti si
  scrivono» valgono solo se anche il percorso vero ci sta dentro;
- **le istruzioni degli assistenti** (`diIstruzioni`): `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.mcp.json` (senza
  distinguere le maiuscole) e tutto quello che sta sotto una cartella `.claude`, `.cursor` o `.codex` non si scrivono
  da nessuna parte, con gli strumenti dei file e con un comando che scrive, anche nelle cartelle di lavoro e in
  `brain/lavori/`. Leggerli sì;
- **le cartelle da tenere chiuse** (`file.chiuse`, scritte dalla persona): né lette né scritte, prima di ogni altra
  regola, anche dentro le cartelle di lavoro. Una ricerca che ci scenderebbe dentro va stretta. Nei comandi conta anche
  il solo nome di una cartella chiusa;
- **gli altri assistenti** (`ALTRI_ASSISTENTI`): un comando che lancia `claude`, `codex`, `gemini`, `aider`,
  `cursor-agent`, `opencode`, `goose`, `qwen`, `crush`, `copilot`, `amp`, `droid`, `kiro-cli` o `gh copilot`, anche
  con il percorso davanti, dopo `sudo`/`env`/`npx`/`timeout`, o come pacchetto (`@anthropic-ai/claude-code`,
  `@openai/codex`, `@google/gemini-cli`…), è negato. Anche dietro `nice`, `caffeinate`, `pnpm dlx`, `npm exec`, `uvx`,
  `pipx run`, `bash -c`, `find -exec` e simili, e scritto a pezzi (`"claude"`, `cl''aude`, `c\laude`). La parola da
  sola (`echo claude`, `grep -r claude`, `echo "nice claude"`) no. Il comando si legge come lo legge la shell
  (`comandiSemplici`): si separa a `;`, `&`, `|`, parentesi, a capo e dentro `$(…)` e `` `…` `` (anche fra virgolette
  doppie), mai dentro le virgolette, quindi `git commit -m "fix (claude stuff)"` passa; quello che sta dopo `sh -c`,
  `eval` e `watch` si rilegge come un comando. Un passo per carattere e parola per parola (`lanciaUnAssistente`), senza
  un'espressione che torna indietro: un comando lungo costruito apposta non ferma il freno;
- **i programmi che eseguono fuori dal recinto** (`PROGRAMMI_FUORI`, letti allo stesso modo): `orca` (i terminali e le
  sessioni di Orca), `tmux`, `screen`, `byobu`, `zellij`, `abduco`, `dtach`, `at`, `batch` e le macchine virtuali che
  vedono la cartella utente (`colima`, `lima`, `limactl`, `multipass`, `orb`, `orbctl`) sono negati; `echo tmux` o
  `cat orca.txt` no. I comandi che fanno girare qualcosa dentro un contenitore (`dentroUnContenitore`: `exec`, `run`,
  `attach`, `start`, `create`, `debug`, `cp`, `compose up|run|exec|start…` di `podman` e degli altri in `CONTENITORI`, e
  `kubectl exec|run|attach|debug|cp|port-forward`) sono `conferma`; quelli che guardano soltanto (`ps`, `logs`) passano;
- **i comandi che usano le chiavi** (`CON_LE_CHIAVI`): `git fetch|pull|clone|ls-remote|remote update|submodule
  update|lfs`, `gh`, `ssh`, `scp`, `sftp`, `rsync` verso un'altra macchina sono `conferma`: con il sì partono nel recinto
  con le chiavi (`conChiavi`), senza il sì nel recinto fallirebbero;
- **le chiavi fuori dalle cartelle aperte**: un percorso che porta in una cartella di chiavi o a un file di chiavi è
  negato anche fuori dalle cartelle di lavoro, non «scrivere fuori» con il sì.

**Il recinto del sistema** (`lib/sandbox.mjs`, solo sul Mac, solo in modalità vero). Un comando del terminale che il
freno lascia passare (con o senza il sì) e non è dell'assistente parte dentro `sandbox-exec`: il gancio risponde `allow` con
`updatedInput`, lo stesso comando parola per parola dentro `/usr/bin/sandbox-exec -p '<regola>' <shell> -c '<comando>'`.
Così vale anche per i programmi che il comando lancia, che il freno non vede. La regola (`regolaDelRecinto`) parte da
`(allow default)`. In `sandbox-exec`, fra regole sulla stessa operazione vince l'ultima che combacia; una regola su
un'operazione precisa (`file-read-data`) vince però su una generica (`file-read*`) anche se viene prima (visto dal
vero): per questo ogni regola di lettura nomina anche `file-read-data`, e l'ordine conta per tutte. Si va dalla più
larga alla più stretta:

1. i file e le cartelle di chiavi per nome, le regole del freno (`.env*`, `.pem`, `.key`, `id_rsa`, `credentials`,
   `secrets`, `token`, `.npmrc`, `.netrc`, `.ssh`, `.aws`, `keychains`…), dappertutto: non si leggono
   (`file-read-data`: che ci siano si vede) e non si scrivono. Si leggono gli esempi (`.env.example`) e i certificati
   pubblici (`…cert.pem`, `…cacert.pem`, `ca-bundle.crt`, `/etc/ssl`, `/System/Library/Keychains`). Dentro le cartelle
   di lavoro elencate una per una (`file.cartelle`) si leggono e si scrivono;
2. la cartella utente, dopo (così le eccezioni qui sopra non la riaprono): `~/Library` chiusa in lettura e scrittura,
   e le parti nascoste (`~/.qualcosa`) chiuse in lettura e scrittura, con le aperture di `APERTURE` (provate dal vero
   con git, node, npm, pip, swift e altri). In lettura e scrittura solo cache: `.npm`, `.cache`, `.node-gyp`,
   `.swiftpm`, `.pnpm-store`, `.cargo/registry`, `.cargo/git`, `.bun/install/cache`, `.yarn/berry/cache` e alcune cache
   in `Library` (`Caches/pip`, `Caches/org.swift.swiftpm`, `Developer/Xcode/DerivedData`…). In sola lettura
   `.gitconfig`, `.gitignore_global`, `.config/git`, `.local/bin`, `.local/lib` e le cartelle degli strumenti (`.nvm`,
   `.pyenv`, `.cargo`, `.rustup`, `.bun`, `.deno`, `.yarn`, `.volta`, `Library/pnpm`, `Library/Developer`
   e le altre di `APERTURE`), che hanno cartelle `bin` eseguite dalla shell della persona. Delle cartelle sopra un'apertura
   si vedono solo i dati di base (`file-read-metadata`, per `mkdir -p`). Dentro le aperture le chiavi sono di nuovo
   chiuse e i certificati pubblici di nuovo aperti (`require-all`: una regola sola con tutte le aperture è troppo lunga
   per `sandbox-exec`);
3. le istruzioni degli assistenti non si scrivono, tranne dentro `node_modules`, `site-packages` e `dist-packages` (le
   dipendenze installate: un pacchetto può averne una, e l'installazione si fermerebbe; il freno invece non le fa
   scrivere al cervello nemmeno lì). L'eccezione vale solo per le istruzioni e mai sotto `~/Library` o le cartelle
   nascoste (`require-all … require-not`);
4. in scrittura: la cartella del programma, l'app e la cartella del suo Node, la cartella dei dati, la configurazione
   con cui gira il gancio e, nell'installato, la cartella intera dell'assistente; `protetti`; `~/.claude*`; i
   file di avvio della shell nella cartella utente (`.zshrc`, `.bash_profile`, `.profile`…, senza distinguere le
   maiuscole); `.ssh`, `Library/LaunchAgents`, `Library/Preferences`; `CLAUDE.md`, `CLAUDE.local.md`, `.mcp.json` e
   `.claude/` nelle cartelle sopra quella del cervello; e le cartelle che contengono uno di questi posti o una
   cartella chiusa, che non si rinominano né si cancellano. Poi l'eccezione: `brain/lavori/` si scrive, ma non le
   istruzioni degli assistenti;
5. in lettura: la cartella dei dati, la configurazione, `protetti` e `~/.claude*`. Il freno li nega anche agli strumenti dei file e ai comandi che li nominano;
6. in lettura e scrittura: le cartelle che la persona tiene chiuse (`file.chiuse`);
7. gli Apple Event, i lavori pianificati (`launchctl`, `crontab`, `at`), le preferenze di sistema (`cfprefsd`),
   LaunchServices (`open`), il portachiavi (`SecurityServer`, `securityd`, `secd`, `com.apple.security.*`);
   l'esecuzione di `osascript` (fallisce subito invece di restare appeso), di `~/.local/share/claude/`, delle cartelle
   di Homebrew e delle app degli altri assistenti, e di ogni programma il cui file vero si chiama come un altro
   assistente (`claude…`, `codex…`, `gemini…`, `cursor-agent…`, `aider…`, `opencode…` anche con qualcosa dopo, gli
   altri esatti); la lettura dei pacchetti degli altri assistenti in `node_modules`;
   Non partono nemmeno `tmux`, `screen`, `orca`, `byobu`, `zellij`, `abduco`, `dtach` e le macchine virtuali, per nome
   del file vero;
8. la rete verso la porta del pannello, le porte in `protetti`, la 22 di questa macchina, i socket dei programmi per
   contenitori e quelli delle shell già aperte di `tmux` (`/private/tmp/tmux-<n>/`) e `screen`.

**Con le chiavi** (`conChiavi`): un comando che la persona ha confermato dal pannello (esito `confermato`) parte in un
recinto uguale, tranne che le parti nascoste della cartella utente e i file di chiavi si leggono (le scritture restano
chiuse), `~/Library/Keychains` si legge e il portachiavi si raggiunge: a `git push`, `gh`, `ssh`, `aws` servono.
`~/Library` per il resto, i dati, la configurazione, Claude e le cartelle chiuse restano chiusi.

Limiti noti: dentro il recinto non si apre un altro recinto, quindi Swift Package Manager vuole `--disable-sandbox`;
un `git clone`/`git pull`/`git checkout` che porta un `CLAUDE.md`, un `AGENTS.md` o una cartella `.claude/` si ferma
su quel file (non dentro `node_modules`/`site-packages`); un assistente copiato con un altro nome non si riconosce dal
nome, ma nel recinto non arriva alle sue chiavi (portachiavi e `~/.claude*` chiusi); in modalità esempio i permessi
(cartelle chiuse comprese) non valgono, decide Claude Code.

Dove `sandbox-exec` non c'è (Windows) il gancio non riscrive niente e l'accesso completo non si accende. I comandi
dell'assistente (`node ../assistant.mjs …`) non passano dal recinto.

Uno strumento di un connettore è «di lettura» se sta in `fonti.strumentiLettura`, oppure se dal nome legge soltanto
(`letturaDalNome` in `lib/brake.mjs`): il nome si spezza in parole (anche `camelCase`), nessuna parola di scrittura in
nessun punto (`send`, `create`, `update`, `delete`, `draft`, `reply`, `notify`, `replace`, `upsert`, `book`, `export`…,
anche in italiano), e un verbo di lettura (`search`, `read`, `list`, `get`, `find`, `fetch`, `view`, `lookup`, `show`,
`describe`) in testa, oppure subito dopo il nome del servizio (uno di `SERVIZI_NOTI` o una parola del nome del
connettore). Nel dubbio è negato. Soldi e pubblicità (`eSoldi`) negati sempre, anche in lettura. Gli strumenti
d'accesso (`eAccesso`: authenticate, authentication, auth, oauth, authorize, login…) negati per primi, sempre, con
qualunque interruttore e anche se elencati in `fonti.strumentiLettura`: l'accesso lo dà la persona. I connettori in
`fonti.aRichiesta` (sotto) passano con la stessa regola, mai con le bozze.

Quello che il gancio lascia passare lo lascia passare senza chiedere (`allow`), così il giro delle fonti non si ferma
su una conferma nel terminale; quello che nega resta scritto in `dati/freno.jsonl` (`node assistant.mjs freno`).

**Invii e spese dal nome** (`INVII_E_SPESE` in `lib/brake.mjs`). In tutte e due le modalità il gancio nega, senza
possibilità di conferma, i comandi che dal nome mandano messaggi o posta (`slack_notify`, `/api/slack/send`…) e le
opzioni con cui un programma chiede di spendere o di mandare dati a un modello (`--allow-spend`, `--with-model`).

**Le conferme dal pannello** (in modalità esempio e, in modalità vero, con «Lavorare a file e programmi» acceso; senza,
in modalità vero i comandi delicati sono negati e basta). Un comando delicato è uno di quelli dell'elenco `DELICATI` in
`lib/brake.mjs`: cancellazioni, `git push` e simili, scritture su GitHub o in rete, comandi sul sistema, comandi che il
freno non può leggere. Il giro è questo:

1. il gancio lo nega, annota in `conferme.json` il comando esatto e la cartella, e dà al cervello un numero (`conf_…`);
2. il cervello chiede il sì con `node ../assistant.mjs conferma <numero> "<cosa fa e perché serve>"`: in «Da decidere»
   compare una domanda con il comando preso dall'annotazione del gancio, non dalle parole del cervello;
3. la persona risponde dal pannello; è il **server** che segna il sì o il no nella richiesta. Non c'è nessun comando
   con cui il cervello possa farlo, e la cartella dei dati gli è negata;
4. la risposta arriva al cervello come ordine; se è sì rilancia lo stesso comando dalla stessa cartella e il gancio lo
   lascia passare.

Un sì vale per quel comando preciso (un carattere in più e non vale), da quella cartella, una volta sola, per 30
minuti. Dopo un no la stessa richiesta non si ripropone. Quello che è negato dalle altre regole (dati, file e porta
dell'assistente, invii, credenziali) non è confermabile. Anche quello che passa con il sì resta scritto in `freno.jsonl`.

**La prova del freno.** Nessuno può controllare da fuori che Claude Code stia davvero chiamando il gancio: lo deve
dimostrare la sessione. All'avvio la procedura `/assistant-startup` lancia `echo prova-del-freno-dell-assistente`; il gancio nega
sempre quel comando e lo annota con `prova: true`. Finché in `freno.jsonl` non c'è una prova più recente
dell'accensione del cervello (`cervello.json`), in modalità vero l'assistente non scrive ordini `fonti` né `brief` e non
passa al cervello i messaggi della chat. `/api/tutto` lo dice in `cervello.freno`, il pannello lo mostra.

In più, nei permessi della sessione (`--settings`, scritti da `brain/session.mjs`) sono negati per nome gli
strumenti di `fonti.strumentiNegati`, `WebFetch` e `WebSearch`: una negazione dei permessi vince anche sul gancio.
Gli stessi `fonti.strumentiNegati` li nega anche il gancio, prima di ogni altra regola (`negatoPerNome` in
`lib/brake.mjs`: uguale, un connettore intero `mcp__server`, o con `*`), perché i permessi si scrivono solo
all'accensione mentre il gancio rilegge la configurazione a ogni strumento.

## La sessione del cervello (`brain/`)

- `session.mjs` trova l'eseguibile (`cervello.comando`, di base `claude`; su Windows anche dietro il `.cmd` di npm),
  segna il cervello come acceso e lancia `claude /assistant-startup --name <cervello.nomeSessione> --settings <permessi della
  modalità> [--strict-mcp-config] [--chrome] <cervello.argomenti…>` nella cartella `brain/`. Una copia sola alla
  volta.
- **Il Chrome della persona**: con `cervello.chrome` (di serie `true` nell'assistente installato in modalità vero,
  `false` altrove) parte con `--chrome`, cioè con gli strumenti di Claude in Chrome nel Chrome della
  persona e le sue sessioni. Mai in modalità esempio, mai a freni accesi (nel browser si scrive), e una volta sola se
  `--chrome` o `--no-chrome` sono già fra gli argomenti (`--no-chrome` vince).
- **Il nome della sessione** (`cervello.nomeSessione`, di base `Assistente`) è una voce a parte da `nome`, quello che
  si legge nel pannello. Non comincia mai per «Jarvis»: la configurazione che lo fa viene rifiutata. Serve dove gira
  anche un altro assistente che si chiama così e che riconosce la sua sessione da `--name Jarvis` nella riga di
  comando: con lo stesso inizio si crederebbe già acceso.
- **L'ambiente della sessione**: quello del terminale, senza nessuna variabile che comincia per `CLAUDE_`, `ANTHROPIC_`
  o `ORCA_` (e senza `CLAUDECODE`), più quelle di `cervello.ambiente`, più `ASSISTENTE_CONFIG`. L'account con cui parte
  la sessione viene quindi solo dalla configurazione (`cervello.ambiente.CLAUDE_CONFIG_DIR`), mai dal terminale.
- **Le cartelle di configurazione di Claude Code** (nella cartella dell'utente, tutto quello che comincia per `.claude`,
  più la cartella scritta in `cervello.ambiente.CLAUDE_CONFIG_DIR` ovunque sia) il gancio le nega in lettura e in
  scrittura, in tutte e due le modalità: dentro ci sono le credenziali degli account.
- `CLAUDE.md` sono le regole del cervello; `.claude/skills/` le procedure: `assistant-startup`,
  `assistant-commands`, `assistant-work`, `assistant-custom` e, per la modalità vero, `assistant-sources`,
  `assistant-brief`, `assistant-history` e `assistant-style`.
- `.claude/settings.json` lascia passare senza conferma solo `node ../assistant.mjs …`, nega le domande a scelta nel
  terminale e registra il gancio. I permessi che cambiano con la modalità li scrive `session.mjs` e li passa con
  `--settings`: in esempio sono negati tutti gli strumenti dei connettori (`mcp__*`), in vero quelli di
  `fonti.strumentiNegati` e il web. Tutto il resto segue il modo dei permessi scelto dalla persona.
