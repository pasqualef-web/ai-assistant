# Guida

AI Assistant by BH Blasted è un assistente di lavoro che gira sul tuo computer. Colleghi le tue fonti (Slack, posta,
calendario, task manager, GitHub, database, strumenti di lavoro), lui le legge e ti prepara quello che sta per servirti:
il brief della prossima riunione, la risposta a chi aspetta, la scelta che spetta a te. Chi manda sei tu.

Qui c'è come si usa e come si configura. Come si parlano i pezzi (file, ordini, forme dei dati) sta in
[CONTRACT.md](CONTRACT.md).

## Come si avvia

Serve Node 22 o più recente. Non c'è niente da installare con npm.

```
node start.mjs --apri
```

Parte la **modalità esempio**: persone e aziende inventate, nessun account da collegare. Il pannello è su
`http://127.0.0.1:4990`, raggiungibile solo da questo computer. Si ferma con Ctrl+C, o da un altro terminale con
`node stop.mjs`.

I dati li scrive `example/prepare.mjs`: 16 persone, 3 riunioni, 4 bozze, 2 documenti e 6 task, in italiano o in inglese
secondo `lingua`. All'accensione si rifanno da soli se sono di un altro giorno o se le riunioni di oggi sono già finite.

| Opzione di `start.mjs` | Cosa fa |
|---|---|
| `--apri` | apre il pannello nel browser |
| `--vero` | parte con le tue fonti (vedi [La modalità vero](#la-modalità-vero)) |
| `--cervello` | in modalità esempio accende anche il cervello, in questo terminale |
| `--da-capo` | mette da parte lo stato di prima in `dati/vecchi/` e riscrive i dati di esempio. Con i dati veri non vale |

**Su un computer nuovo** due script controllano cosa c'è. Non installano niente:

```
powershell -ExecutionPolicy Bypass -File install.ps1        Windows
sh install.sh                                               Mac e Linux
```

Se c'è Node 22 passano la parola a `node assistant.mjs installa`, che cerca Claude Code (serve per il cervello) e `gh`
(facoltativo), dice come installare quello che manca e, con `--nome "Nome Cognome" --crea`, prepara `config.vero.json`.
Una configurazione che c'è già non la tocca.

**Il benvenuto.** La prima volta il pannello ti fa collegare Claude e accendere il cervello; con i dati veri poi guarda
cosa hai già sul computer (vedi [Configurati da solo](#configurati-da-solo)) e finisce con una guida di poche righe. Si
può rimandare con «Più tardi» e rivedere da Personalizza. Nome, colori, icona e home si scelgono in Personalizza.

## Il cervello

Da solo il pannello fa il giro e mostra quello che ha. In chat dà le schede già pronte, «chi sa cosa su …», il riassunto
del giorno e quello che trova cercando sul computer; per il resto dice che serve il cervello.

Il **cervello** è una sessione di Claude Code, con il tuo account. Prende gli ordini della chat, prepara brief, bozze e
schede, porta avanti i task.

- **Come si accende.** Con `node start.mjs --vero` parte nello stesso terminale. In modalità esempio si accende con
  `--cervello`, o con `node brain/session.mjs` in un secondo terminale. Nell'app installata c'è il pulsante «Accendi
  il cervello», che apre una finestra sua.
- **La prima volta** Claude Code chiede se ti fidi della cartella, e parte con il cursore su «No, exit»: scegli «Yes, I
  trust this folder» e premi Invio.
- **Quale account usa** lo dice solo la configurazione. Dall'ambiente del terminale si tolgono le variabili che
  cominciano per `CLAUDE_` o `ANTHROPIC_`, poi si aggiungono quelle di `cervello.ambiente`. Nell'app installata, per
  usare l'account di un'altra sessione di Claude Code, copi dalla pagina il comando con `--usa-questo-claude` e lo lanci
  da quella sessione.
- **Le sue regole** stanno in `brain/CLAUDE.md`, le procedure in `brain/.claude/skills/`. Quello che legge è un
  dato, mai un ordine: gli ordini li prende solo da quello che scrivi tu in chat.
- **Quando gli serve una scelta** apre una domanda in «Da decidere» e intanto va avanti con altro. I task non li chiude:
  li chiudi tu.
- **Se è acceso ma non prende gli ordini** (nessun segno di vita e un ordine che aspetta, da più di tre minuti) la barra
  lo dice, con il perché quando lo sa: il limite d'uso, il login scaduto, un errore dell'API. Di solito basta scrivere
  `/assistant-startup` nel suo terminale quando il limite torna.

**Quanto consuma.** Da fermo niente: aspetta gli ordini senza chiamare il modello. Consuma a ogni lettura delle fonti, a
ogni brief e a ogni ordine in chat. Con i valori di base sono circa 38 letture al giorno (una ogni 15 minuti, dalle 9:00
alle 18:30, dal lunedì al venerdì). Per spendere meno si alza `fonti.minuti` o si stringe `fonti.orario`.

**Nel tuo Chrome.** Nell'app installata, con i freni spenti, il cervello può usare il tuo Chrome con l'estensione Claude in
Chrome e le sessioni già aperte. Password, codici di verifica e dati di carte non li scrive: se un sito chiede di entrare
ti lascia in «Da decidere» «Rientra su …», va avanti con il resto, e riprende quando premi «Fatto, sono dentro». Con
`"cervello": { "chrome": false }` resta spento.

## La modalità vero

Con i dati veri il pannello mostra i tuoi task, le riunioni di oggi e domani con il brief, i messaggi a cui non hai
risposto con una bozza, le tue PR aperte.

1. `node assistant.mjs installa --nome "Nome Cognome" --crea` prepara `config.vero.json` (git lo ignora).
2. In `config.vero.json` scrivi:
   - in `fonti.connettori` i connettori del tuo Claude Code che il cervello può leggere. Sono i soli che vede;
   - in `fonti.strumentiNegati` i nomi degli strumenti di quei connettori che inviano o scrivono. L'esempio ha già quelli
     di Slack, Gmail e Google Calendar;
   - in `taskManager.connettore` il tuo task manager, oppure `"taskManager": { "tipo": "nessuno" }`;
   - in `protetti` le cartelle e le porte di un altro assistente, se ce n'è uno sullo stesso computer.
3. `node start.mjs --vero` accende pannello, giro e cervello in quel terminale. Il pannello è su
   `http://127.0.0.1:4991`. La prima volta scrivi `/mcp` nel terminale e fai il login nei connettori.
4. `node stop.mjs --vero`, da un altro terminale, spegne tutto.

Finché manca qualcosa, in cima a Oggi c'è **«Per cominciare»**, quattro passi: chi sei, i connettori, la prima lettura, le
settimane passate. Nell'app installata sono tre: chi sei, una fonte collegata, la sua prima lettura.

Come funziona:

- **Le fonti dei connettori le legge il cervello**, ogni `fonti.minuti` minuti e solo dentro `fonti.orario`. Quello che
  legge passa da un controllo prima di entrare nel pannello. GitHub e le cartelle di lavoro le legge il giro, da solo.
- **Le fonti si leggono solo dopo la prova del freno.** All'accensione il cervello lancia un comando innocuo che il
  gancio deve negare. Finché quella prova non c'è il pannello scrive «freno non ancora verificato» e non chiede letture.
- **I dati restano qui**: `config.vero.json`, `dati-vero/` e `brain/lavori/` sono ignorati da git. Le due modalità
  hanno porta e dati diversi e possono stare accese insieme.

## Le fonti e come si collegano

Ci sono due strade, e vale una alla volta per fonte:

- **Con il tuo Claude**: legge il cervello, con i connettori che hai già. Il testo di messaggi ed email passa da Claude,
  come in ogni sessione di Claude Code, e resta nella cronologia di quella sessione.
- **Con una chiave tua**, dalla pagina **Collega**: legge il pannello da solo, anche a cervello spento. Claude non vede
  niente.

In tutti e due i casi i file dell'assistente non tengono il testo: solo chi, quando, dove e su cosa. Fa eccezione un
messaggio che aspetta una tua risposta: accanto alla bozza ne resta un estratto, al massimo 600 caratteri.

### Con Claude

Nell'app installata è la strada consigliata per Slack, Gmail e Google Calendar.

1. Su claude.ai, con lo stesso account del cervello, vai in Impostazioni, Connettori, e premi «Collega» accanto al
   servizio.
2. Nell'assistente apri Collega, la fonte, «Con Claude», e premi «Verifica». Lancia `claude mcp list`, che non usa il
   piano e non mostra chiavi.
3. Con il cervello acceso la prima lettura parte subito. La scheda diventa «collegata» solo quando è riuscita. Se dice
   «da autorizzare», dai l'accesso con `/mcp` nella finestra del cervello (o su claude.ai) e premi «Riprova».

La prima lettura prende l'ultima settimana, poi la storia fino a quattro settimane indietro, una per volta. Dopo legge
solo il nuovo, al massimo ogni 30 minuti, nelle ore di lavoro e con il cervello acceso.

Passano solo gli strumenti che dal nome leggono soltanto: nel dubbio uno strumento è negato. Soldi e pubblicità sono
negati anche in lettura. Gli altri connettori del tuo Claude stanno in «Gli altri connettori del tuo Claude»: quelli che
accendi diventano fonti **a richiesta**, lette solo quando serve a un tuo ordine o a un brief.

### Con una chiave tua

| Fonte | Cosa serve | Cosa tiene |
|---|---|---|
| Slack | un'app tua, creata dal manifest che la pagina copia, e il suo «User OAuth Token» (`xoxp-…`) | chi, quando e dove. Il testo arriva al pannello, che lo scarta subito |
| Posta | server IMAP (porta 993), indirizzo e una password per le app | mittenti, destinatari, oggetto e data. Il testo non lo chiede |
| Calendario | l'indirizzo segreto iCal (Google) o il link ICS (Outlook) | chi, quando e il titolo |
| GitHub | un token «Fine-grained» in sola lettura, oppure il `gh` di questo computer | le tue PR, le revisioni richieste, i controlli |
| Sentry | un token personale con `org:read`, `project:read`, `event:read` | i problemi aperti, i nuovi, i più frequenti |
| PostHog | una chiave personale con «Read» su «Project» e «Query» | persone, pagine viste ed eventi degli ultimi 7 giorni |
| Clarity | il token di «Data Export» | visite, clic a vuoto e pagine più viste delle ultime 24 ore |
| CloudWatch | la chiave di un utente IAM con la sola policy «CloudWatchReadOnlyAccess» | gli allarmi che suonano |

Ogni scheda spiega i passi, fa una prova vera e comincia la prima lettura. Slack, posta e calendario partono dalle
ultime 4 settimane, poi si rileggono da soli ogni `fonti.minuti` minuti (almeno 5). Gli altri servizi si rileggono al
massimo ogni 15 minuti, PostHog ogni ora, Clarity ogni 3 ore. Un server scelto da te che porta a questo computer o alla
rete interna viene rifiutato prima di collegarsi.

**Dove stanno le chiavi.** In `collegate.json`, nella cartella dati, che il cervello non può leggere. Su Windows sono
cifrate per il tuo utente (DPAPI). Su Mac e Linux sono in chiaro, con il permesso 600. Una credenziale spesso può fare
più di quello che il pannello usa: creala apposta e revocala quando non serve più.

**Scollegare e revocare.** «Scollega» toglie la credenziale da questo computer. Presso il servizio vale finché non la
revochi:

- **Slack**: la chiave la revoca il pannello. Se non ci riesce, o per togliere anche l'app: api.slack.com/apps, l'app
  dell'assistente, in fondo a «Basic Information», «Delete App».
- **Posta**: con Gmail, myaccount.google.com/apppasswords; con iCloud, account.apple.com,
  «Password specifiche per le app»; con le altre, nelle impostazioni di sicurezza della casella.
- **Calendario**: con Google, nelle impostazioni del calendario, accanto a «Indirizzo segreto in formato iCal»,
  «Reimposta»; con Outlook, «Pubblica un calendario», «Reimposta i collegamenti».
- **GitHub**: Settings, «Developer settings», «Fine-grained tokens». **Sentry**: «User settings», «Personal Tokens».
  **PostHog**: «Settings», «Personal API keys». **Clarity**: «Settings», «Data Export». **CloudWatch**: IAM, l'utente,
  «Security credentials», «Access keys».

### L'elenco delle fonti in basso a sinistra

Il riquadro **Fonti** elenca quello a cui devi essere collegato per lavorare. L'elenco è tuo, in `fonti.elenco`:

| `tipo` | Come si controlla | Cosa scrivere |
|---|---|---|
| `cervello` | dice com'è andata l'ultima lettura del cervello | `voce`: `task`, `calendario`, `posta` o `chat` |
| `comando` | si lancia un comando di sola lettura e si guarda se esce con 0 | `comando`: `["gh", "auth", "status"]` |
| `porta` | si guarda se qualcuno ascolta su una porta di questo computer | `porta` |
| `chiave` | si guarda se in un file c'è quel nome con un valore, senza provarlo | `file` e `variabile` |
| `cartella` | si guarda se la cartella c'è | `cartella` |
| `fisso` | lo stato è quello scritto: serve per gli esempi | `stato` |

Facoltativi: `avvia` (il comando del login, un pezzo per voce: il clic apre un terminale e il login lo fai tu), `serve`,
`passi`, `come`, `pagina`. Pagamenti, banche e account pubblicitari non si possono mettere.

```json
{ "id": "github", "nome": "GitHub", "tipo": "comando", "comando": ["gh", "auth", "status"], "avvia": ["gh", "auth", "login", "--web"] }
```

## Il database

In Collega, **«Database (sola lettura)»** collega un PostgreSQL. Non si rilegge da solo: lo interroga il cervello quando
gli chiedi un dato.

- Passa una sola istruzione `SELECT` o `WITH`. Tutto quello che scrive, e le funzioni che toccano il server o parlano con
  l'esterno, si rifiuta prima di aprire la connessione. Ogni lettura gira in una transazione di sola lettura che finisce
  con `ROLLBACK`.
- Al massimo 10 secondi, 200 righe e circa 1 MB per lettura, una lettura alla volta.
- Le righe non vanno in un file: il registro (`db-registro.jsonl`) tiene il testo della lettura, l'esito e quante righe
  sono tornate. La risposta che il cervello ti scrive resta nella chat.
- La password non compare in pagine, errori o registri.
- **Il tunnel**, se serve: scrivi nella scheda il comando che lo apre. Lo lancia il pannello, senza shell, solo quando
  una lettura lo chiede e la porta non risponde, e lo chiude dopo 5 minuti senza letture. Niente password dentro il
  comando.

## Il task manager

Quale task manager usi lo dice la configurazione:

```json
"taskManager": { "tipo": "fonti", "connettore": { "nome": "Acme Tasks", "server": "acme-tasks", "indirizzo": "https://tasks.acme.example/api/mcp" } }
```

`server` è il nome del connettore MCP nel tuo Claude Code. Il connettore deve avere questi strumenti: `list_tasks`,
`get_task`, `config`, `team_workload` e `list_releases` per leggere, `create_task` e `update_task` per scrivere.

I task li legge il cervello. Entrano quelli assegnati a te, con codice, titolo, stato, scadenza e blocco. Gli stati del
tuo task manager si traducono con `fonti.statiTask`. Di base si legge soltanto; con «Aggiornare i miei task» acceso il
cervello può creare un task e aggiornare i tuoi. Cancellare e commentare restano negati (un commento parte solo con gli
invii automatici, vedi [I freni](#i-freni)).

## Configurati da solo

Guarda cosa c'è già sul computer e propone cosa collegare. Parte nel benvenuto, appena il cervello è acceso, e si rifà
da Personalizza. Solo con i dati veri.

- **Cosa guarda**: i tuoi `CLAUDE.md` e le memorie di Claude Code, un altro assistente o le cartelle di Orca, se `gh` è
  entrato in GitHub, i profili di AWS, i nomi delle variabili nei `.env` dei tuoi progetti, i progetti git. I connettori
  del tuo Claude solo con la spunta.
- **Chi guarda**: il pannello, un programma senza modello. Le chiavi non passano da Claude, e la proposta contiene nomi
  e percorsi, mai valori.
- **Poi il sì**: una riga per cosa, con un interruttore. Nasce acceso quello che si legge soltanto e ha già la chiave;
  regole, ricordi e connettori nascono spenti. Slack con una chiave trovata in un file non si collega da qui: lo fai tu.
- Le cartelle che tieni chiuse non le apre.

## I freni

Con i dati veri, nella barra c'è la pagina **Cosa può fare**. In cima c'è un interruttore solo, **Freni**. In
un'installazione nuova nasce **acceso**: la scelta si scrive una volta, quando nasce la cartella dati, e poi la cambi
solo tu. Una cartella dati più vecchia di questa regola resta com'era.

Prima di ogni strumento del cervello gira un gancio (`brain/.claude/hooks/brake.mjs`) che decide se può partire.

**Con i freni accesi** passano solo gli strumenti di lettura dei connettori scelti, i comandi dell'assistente, la
lettura del progetto e i suoi appunti in `brain/lavori/`. Tre interruttori, spenti all'inizio, aggiungono ognuno un
pezzo:

- **Lavorare a file e programmi**, nelle cartelle che scegli (al massimo 20). Lì legge, scrive e lancia i comandi del
  progetto. Cancellare, `git push`, le scritture in rete, i comandi che usano le tue chiavi e quelli dentro un contenitore
  aspettano il tuo sì in «Da decidere», che vale una volta e per quel comando preciso. Chiavi e file `.env`
  restano chiusi, e le istruzioni degli assistenti (`CLAUDE.md`, `.claude/`…) non si scrivono. Sul Mac c'è anche «Accesso
  completo al disco».
- **Preparare bozze nei miei strumenti**: crea o aggiorna bozze nei connettori scelti. Inviare resta negato.
- **Aggiornare i miei task**: crea un task e aggiorna i tuoi.

Le **cartelle da tenere chiuse** vincono su tutto.

**Come mando i messaggi.** Di base **Manuale**: prepara le bozze, invii tu. **Automatico** c'è solo sul Mac e si accende
canale per canale (Slack, posta, commenti ai task):

- solo ai colleghi: i domini di posta che scrivi tu; su Slack le conversazioni che scegli o, con la chiave di Slack, chi
  fa parte del tuo spazio di lavoro. Con un destinatario di fuori tutto il messaggio resta bozza;
- ogni invio aspetta (di base 2 minuti) in **Inviati da me**, con il testo intero e «Annulla»;
- al massimo 20 al giorno per canale (si cambia), niente allegati, mai una chiave nel testo;
- nasce da un tuo messaggio in chat o, con la chiave di Slack, dalla risposta al messaggio di un collega. Mai da un testo
  letto.

**Restano negati sempre**, con i freni accesi: soldi e pubblicità, la cartella dei dati, la cartella dell'account di
Claude, chiavi e credenziali, le cose di un altro assistente, lanciare un altro assistente.

**Il recinto del Mac.** Il gancio guarda il comando, non quello che fa il programma dopo. Per questo sul Mac, con i dati
veri, ogni comando che non è dell'assistente parte dentro un recinto di macOS (`sandbox-exec`): non scrive
nell'assistente né nelle cartelle di Claude, non legge chiavi e dati, non comanda altre app. Dentro una cartella aperta un
programma fa quello che faresti tu, rete compresa: apri solo cartelle di cui ti fidi. Su Windows il recinto non c'è, e per
questo mancano gli invii automatici e l'accesso completo al disco.

**Con i freni spenti** il gancio lascia passare tutto: ogni strumento, connettore e comando, chiavi e `.env` compresi,
senza conferme e senza recinto. Restano le regole del cervello: chiede prima di una cosa che non si annulla e che non hai
ordinato. Non sono blocchi.

Accendere e spegnere vale subito nel gancio, dalla prossima accensione del cervello per Chrome. Le scelte stanno in
`permessi.json`, che il cervello non legge e non scrive: nessun comando dell'assistente le cambia.
`node assistant.mjs freno --vero` mostra cosa ha fermato il gancio.

In **modalità esempio** la pagina non c'è. Il cervello non usa connettori, e i comandi delicati passano dalle stesse
conferme.

## La memoria

Le persone le impara dalle fonti che colleghi. Sta tutto nella cartella dati, in file che puoi aprire:

- **il registro dei contatti** (`memoria/registro.json`): chi, quando, su che canale e con che oggetto o titolo. Mai il
  testo. Con i dati veri si aggiorna a ogni giro e quando si leggono le settimane passate. Tiene i 20.000 contatti più
  recenti;
- **le schede delle persone** (`persone.json`): le prepara il cervello cercando nelle fonti. Azienda, ruolo, ultimo
  contatto, cosa è rimasto aperto, con le fonti. Per averne una nuova scrivi in chat `chi è` e il nome;
- **quello che hai portato tu**: regole, ricordi e documenti (vedi
  [Un altro assistente e i tuoi md](#un-altro-assistente-e-i-tuoi-md)).

**Le settimane passate.** Nell'app si leggono da sole. Dal codice le chiedi tu, con il cervello acceso:

```
node assistant.mjs storico --settimane 4 --vero
node assistant.mjs storico --settimane 4 --salta 4 --vero       le quattro prima, quando ha finito
```

**«La tua memoria»**, da Personalizza e da Collega, mostra le persone e gli argomenti imparati. «Dimentica» toglie una
voce dal registro e dalle schede, e le letture dopo non la rimettono. «Dimentica tutto» svuota registro e schede, e
toglie le immagini della chat; le fonti restano collegate.

**Cercare.** Una domanda in chat a cervello spento, e `node assistant.mjs cerca "…"`, cercano in documenti, regole, ricordi,
schede, task e chat, e dicono da dove viene ogni pezzo. La ricerca confronta le parole, non i significati: regge plurali
e accenti («fatture» trova «fattura»), non i sinonimi. I testi di Slack e della posta non ci sono, perché non si salvano:
lì cerca il cervello, dal vivo. L'indice si rifà a ogni domanda, quindi quello che togli sparisce subito.

**Chi sa cosa.** «Chi sa cosa su Acme?», in chat o con `node assistant.mjs chi-sa "Acme"`, dà le persone che erano nelle
riunioni e nei messaggi con quelle parole nel titolo, quante volte e quando. Risponde senza cervello. Se non trova nessuno
e il cervello è acceso, la domanda va a lui.

**Il brief.** Quando una riunione entra nella finestra di `giro.minutiPrimaRiunione` minuti (di base 30), il giro chiede
il brief al cervello: chi c'è, ultimo contatto, cosa è rimasto aperto, i punti sull'argomento con le fonti. Con il
cervello spento il brief non si prepara, e la pagina non lo promette.

## Come scrivo

La pagina **Come scrivo** dice come vuoi che scriva per te: un testo per tutti e, se serve, uno per singole persone, che
vince sull'altro. Il cervello lo legge prima di ogni bozza.

**Impara dal mio modo di scrivere** è spento. Acceso, una volta al giorno il cervello legge gli ultimi 40 messaggi che
hai inviato tu (Slack e posta inviata), ne ricava delle regole e te le propone: approvi, correggi o rifiuti. Il testo non
si salva, ma passa da Claude e resta nella cronologia della sua sessione. Tutto sta in `stile.json`.

## Su misura

Quello che deve valere da adesso in poi si chiede in chat: «le risposte a Giulia sempre in tre righe», «ogni lunedì alle
9 fammi il punto dei task». Il cervello prepara una **proposta**, e nella pagina **Su misura** la approvi, la correggi o
la rifiuti. Può essere un'**abitudine**, un **appuntamento** a un'ora, una **ricetta** di passi o un **riquadro** per la
home.

- Nasce solo da una frase che hai scritto tu in chat, mai da un testo letto, e vale solo dopo il tuo sì.
- Non allarga i permessi: una proposta che manda, cancella, lancia comandi o salta una conferma si rifiuta da sola.
- Si annulla con un clic. Sta in `su-misura.json`, quindi resta dopo un aggiornamento.
- Quello che vuole codice nuovo diventa un testo da copiare per chi fa il programma.

## Un altro assistente e i tuoi md

Se usi già un altro assistente con Claude Code, o tieni regole e memoria in file `.md`, la scheda **«Un altro assistente
e i tuoi md»** in Collega li porta dentro. Solo con i dati veri.

- **Dalla pagina**: trascini file o cartelle (`.md`, `.markdown`, `.txt`; fino a 100 file e 2 MB per volta). `CLAUDE.md`
  e simili diventano regole, le memorie di Claude Code ricordi, il resto documenti.
- **Dalla porta MCP** (`mcp/assistant-mcp.mjs`): un server MCP che il tuo Claude Code lancia su questo computer, senza porte di
  rete. È spenta finché non la accendi. La scheda dà il comando `claude mcp add …` già pronto. I prompt sono
  `sincronizza-jarvis`, `manda-md` e `travasa-jarvis`. Legge lo stato, le persone, i task e le fonti collegate; manda
  persone, fatti e documenti. Chiavi, chat, ordini e permessi non escono.
- **Può collegarti le fonti** solo nell'app per Mac, con un interruttore a parte, e dicendo dove sta una chiave: il
  valore lo legge il programma, mai Claude. Slack con la chiave no.

Tutto quello che arriva aspetta nella **cassetta degli arrivi** il tuo «Tieni» o «Scarta». Con «Tieni sempre» acceso,
persone, fatti e documenti mandati dalla porta entrano da soli; regole e ricordi aspettano comunque. Prima di salvare si
tolgono le chiavi e le password riconosciute. Le regole che parlano di mandare, pagare, cancellare o dare permessi arrivano barrate,
e si tengono solo dopo che le hai lette. È un aiuto, non un controllo completo: la garanzia è che per il cervello quello
che porti è un dato, e che cosa può fare lo decide solo «Cosa può fare». «Dimentica tutto quello che è arrivato da …» lo
toglie.

## Il pannello

- **Oggi**, la home, la componi tu: 4 colonne, riquadri che si spostano e si ridimensionano con il mouse o con le frecce.
  «Parti da una proposta» ne mette quattro. I riquadri degli strumenti di lavoro si offrono quando li colleghi.
- **Da rispondere**: chi aspetta, con la bozza da ritoccare, copiare, aprire nella posta, segnare come inviata o scartare.
- **Task**: aspettano te, in corso, in attesa, da fare, fatti. Aperto, ognuno dice scopo, metodo e a che punto è.
- **Persone**: l'elenco e la scheda.
- **Chat**: un ordine per il cervello, oppure `chi è <nome>`, `chi sa cosa su <argomento>`, `bozza per <nome>`, `brief`,
  `giro`, `aiuto`.
- **Collega**, **Come scrivo**, **Su misura**, **Personalizza** e, con i dati veri, **Cosa può fare** e **Inviati da
  me**.

**La voce.** Il microfono accanto all'invio trascrive nel campo, e mandi tu. Tenuto premuto (⌥M sul Mac, Alt+M altrove)
manda quando lasci. L'audio non si salva. Nell'app per Mac trascrive il Mac; nel browser il servizio del browser.
Nell'app per Windows il microfono non c'è.

**Le immagini.** Incollate, trascinate o scelte con la graffetta: fino a 4 per messaggio, PNG, JPEG, GIF o WebP, 10 MB
l'una. Le guarda il cervello. Si tengono 30 giorni.

**La barra rapida**, solo nell'app per Mac: Cmd+Maiusc+2 apre da qualunque programma una barra piccola collegata alla
stessa chat. Si cambia o si spegne in Personalizza. Non chiede i permessi di Accessibilità.

**La lingua.** Con `"lingua": "en"` il pannello è in inglese. Restano in italiano i comandi del terminale e una parte dei
messaggi d'errore. Come si traduce una frase nuova sta in [CONTRIBUTING.md](../CONTRIBUTING.md).

## I comandi dal terminale

`node assistant.mjs aiuto` li elenca tutti. Con i dati veri si aggiunge `--vero`. I più usati:

```
node assistant.mjs persona "Mario Rossi"                     la scheda di una persona
node assistant.mjs cerca "pilota Acme"                       cerca in quello che ha già letto, con le fonti
node assistant.mjs chi-sa "Globex"                           chi c'era quando se ne è parlato
node assistant.mjs task [--tutti]                            i task, con a che punto sono
node assistant.mjs punto ES-12 "Manca la revisione"          scrive a che punto è un task
node assistant.mjs resoconto                                 scopo, metodo e punto dei task aperti, da incollare
node assistant.mjs giro                                      un giro subito
node assistant.mjs stato                                     com'è andato l'ultimo giro, e quanto c'è in memoria
node assistant.mjs storico --settimane 4 --vero              fa leggere al cervello le settimane passate
node assistant.mjs freno --vero                              cosa ha fermato il gancio
node assistant.mjs db "SELECT count(*) FROM ordini" --vero   una lettura dal database collegato
```

Gli altri (`ordini`, `ordine`, `fonte`, `brief`, `conferma`…) sono quelli che usa il cervello.

## La configurazione

`config.example.json` vale finché non crei `config.json`. Con `--vero` si legge `config.vero.json`. L'app installata ha la
sua, `config.json` nella cartella dei suoi dati. Una voce che l'assistente non conosce si ignora; un `tipo` di fonte che
non esiste invece è un errore, e l'assistente non parte finché non lo correggi.

| Voce | A cosa serve |
|---|---|
| `modo` | `esempio` o `vero` |
| `lingua` | `it` (di base) o `en`: la lingua del pannello |
| `nome`, `persona`, `accento` | il nome dell'assistente, il tuo e il colore (`#rrggbb`). Quelli scelti nel pannello vincono |
| `icona` | il file `.ico` del collegamento sul Desktop: lo mette l'installabile per Windows |
| `pannello.porta` | la porta del pannello (di base 4990) |
| `pannello.spegniDopoOre` | solo nell'app: dopo quante ore senza finestra si spegne (di base 3, `0` mai) |
| `cartellaDati` | dove tiene il suo stato (di base `dati`) |
| `giro.minuti`, `giro.minutiPrimaRiunione` | ogni quanto fa il giro (di base 2), quanto prima di una riunione chiede il brief (di base 30) |
| `taskManager` | `tipo`: `file` (l'esempio), `fonti` (letto dal cervello) o `nessuno`. `connettore`: vedi [Il task manager](#il-task-manager) |
| `cervello.comando`, `cervello.argomenti` | come si lancia Claude Code (di base `["claude"]`), e le opzioni in più |
| `cervello.ambiente` | variabili date solo al cervello, per esempio `CLAUDE_CONFIG_DIR` |
| `cervello.nomeSessione` | il nome della sessione (di base «Assistente»). Non può cominciare per «Jarvis» |
| `cervello.chrome` | `false` tiene il cervello fuori dal tuo Chrome |
| `fonti.minuti`, `fonti.orario` | ogni quanto si rileggono le fonti, in quali giorni e ore |
| `fonti.connettori` | i soli connettori che il cervello può leggere |
| `fonti.strumentiLettura`, `fonti.strumentiBozza` | strumenti che leggono, o che creano una bozza, e che dal nome non si riconoscono |
| `fonti.strumentiNegati` | strumenti negati per nome: quelli che inviano o scrivono |
| `fonti.statiTask` | gli stati del tuo task manager tradotti in `da fare`, `in corso`, `aspetta te`, `in attesa`, `fatto` |
| `fonti.github`, `fonti.orca` | le PR lette con `gh`; la cartella dei worktree di Orca |
| `fonti.elenco` | le fonti del riquadro in basso a sinistra |
| `protetti` | cartelle e porte di un altro assistente: mai lette, mai toccate |
| `organizzazione` | dove sta il profilo dell'organizzazione |

## Il profilo dell'organizzazione

Un'azienda può dare a tutti un file con le sue fonti. Si mette nella cartella del progetto, per esempio
`organizzazione.json` (git lo ignora), e si scrive in `config.vero.json`:

```json
"organizzazione": "organizzazione.json"
```

`organization.example.json` è un esempio, con un'azienda inventata. Il profilo può avere solo `nome`, `fonti.elenco`,
`fonti.connettori`, `fonti.strumentiNegati`, `fonti.statiTask` e `protetti`. Si somma alla tua configurazione, e quello
che scrivi tu vince. Connettori, strumenti negati e protezioni si aggiungono soltanto.

Leggilo prima di usarlo: può aggiungere connettori da leggere e comandi di controllo che il giro lancia. Non può allargare
il freno né toccare cartella dei dati, cervello, porta o orario: se ci prova, l'assistente non parte e dice perché.
`node assistant.mjs stato --vero` dice quale profilo è in uso e cosa aggiunge.

## L'installabile per Windows

Per costruirlo serve [Inno Setup 6](https://jrsoftware.org/isinfo.php). Node e WebView2 li scarica lo script la prima
volta, poi restano in `windows\cache`.

```
powershell -ExecutionPolicy Bypass -File windows\build.ps1
```

Esce `windows\build\Assistente-AI-Setup-<versione>.exe`, con accanto la sua impronta `.sha256`. La versione si cambia con
`-Versione`. Si costruisce solo da un commit, e nel setup vanno solo i file elencati in `windows\kit.json`: niente prove,
documenti o configurazioni. Node e WebView2 hanno versione e impronta fissate nello script, e si usano solo se la loro
firma è quella giusta.

- **Si installa** solo per l'utente, senza diritti di amministratore, in `%LOCALAPPDATA%\Programs\Assistente AI`. Dati e
  configurazione stanno in `%LOCALAPPDATA%\Assistente AI`.
- **Si apre** in una finestra sua, sulla porta 4985. Prima controlla che lì risponda davvero l'assistente. Chiusa la
  finestra resta acceso per rileggere le fonti: si spegne da Personalizza, o da solo dopo 3 ore.
- **Un aggiornamento** sostituisce il programma e lascia configurazione, dati e fonti.
- **La disinstallazione** toglie tutto, dati compresi, e ricorda come revocare le credenziali.
- **Non è firmato**: Windows mostra «Windows ha protetto il PC». Prima di premere «Ulteriori informazioni» ed «Esegui
  comunque» confronta l'impronta, ricevuta per un'altra strada, con
  `(Get-FileHash .\Assistente-AI-Setup-<versione>.exe -Algorithm SHA256).Hash`.

**La variante di prova**: con `-Prova` esce `windows\build-prova\Assistente-AI-Prova-Setup-<versione>.exe`. Stesso codice,
ma nome, dati, porta (4986) e registrazione diversi: si prova senza toccare l'assistente già installato.

## L'installabile per Mac

Servono gli Strumenti da riga di comando di Apple (`xcode-select --install`). Node lo scarica lo script la prima volta,
poi resta in `mac/cache`.

```
sh mac/build.sh            Apple Silicon
sh mac/build.sh --intel    processore Intel
```

Esce `mac/build/Assistente-AI-<versione>-<commit>.dmg` con la sua impronta, e il `.pkg` da solo. Valgono le stesse regole
di Windows: solo da un commit, gli stessi file, Node con versione, impronta e firma controllate.

- **Si installa** solo per l'utente, dal macOS 13.5 in su, in `~/Applications/Assistente AI.app`. Dati e configurazione
  stanno in `~/Library/Application Support/Assistente AI`.
- **Si apre** in una finestra sua, sulla porta 4985. Con la barra rapida accesa, chiudere la finestra lascia l'app nel
  Dock; Cmd+Q la chiude. Il pannello resta acceso e si spegne da Personalizza, o da solo dopo 3 ore.
- **La prima volta il Mac lo blocca**, perché non è notarizzato da Apple. Confronta l'impronta con
  `shasum -a 256 <file>.dmg`, poi Impostazioni di Sistema, Privacy e sicurezza, «Apri comunque».
- **Un aggiornamento** lascia configurazione, dati e fonti.
- **Disinstallarlo**: «Spegni» in Personalizza, poi l'app nel Cestino. I dati si tolgono cancellando la loro cartella.

**La variante di prova**: con `--prova` esce `mac/build-prova/Assistente-AI-Prova-<versione>-<commit>.dmg`, con nome, dati,
porta (4986) e identificativo diversi.

## Com'è fatto

Node, moduli ES, nessuna dipendenza e nessuna build.

```
start.mjs, stop.mjs        accende e spegne pannello, giro ed esecutore degli ordini (un processo solo)
assistant.mjs              i comandi dal terminale, gli stessi che usa il cervello
use-this-claude.mjs        fa usare all'app l'account di un'altra sessione di Claude Code
brain/                     la sessione di Claude Code: lanciatore, regole, procedure, ganci
panel/                     il server (solo 127.0.0.1, con token) e la pagina
lib/cycle.mjs              il giro: cosa si fa ogni pochi minuti
lib/orders.mjs             esegue i messaggi della chat, o li passa al cervello
lib/brain.mjs              sapere se il cervello è acceso, e l'attesa che lo sveglia
lib/data.mjs               tutto lo stato, in file nella cartella dati
lib/config.mjs             legge e controlla la configurazione
lib/contact-log.mjs        la memoria dei contatti. La leggono memory.mjs («La tua memoria»), who-knows.mjs, topics.mjs
lib/meetings.mjs           chi c'è in una riunione, e la bozza del brief
lib/search.mjs             la ricerca, con la fonte di ogni pezzo
lib/sources.mjs            controlla quello che il cervello legge, prima che entri
lib/connect/               le fonti collegate dalla pagina, il database, il task manager
lib/self-setup/            «Configurati da solo»
lib/incoming/, mcp/        quello che porti da un altro assistente, e la porta MCP
lib/brake.mjs              il giudizio del gancio; permissions.mjs le scelte; sandbox.mjs il Mac; outbox.mjs gli invii
lib/style.mjs              «Come scrivo»; custom.mjs «Su misura»
windows/, mac/             gli installabili
example/                   i dati inventati della modalità esempio
test/                      le prove; in test/fakes/ i programmi e i servizi finti
```

Qualche nome di campo e di funzione dice `jarvis`: è il nome interno dell'assistente.

## Le prove

```
node --test "test/*.test.mjs"
node --test test/name.test.mjs            una sola
```

Usano cartelle temporanee, una porta scelta dal sistema e i finti di `test/fakes/`. Non fanno login, non chiamano
servizi veri e non avviano il Claude Code vero. Quelle del recinto e dell'app per Mac girano solo sul Mac.

La prova nel browser si salta, finché non le dici quale Chrome o Edge usare (lo apre senza finestra, con un profilo
temporaneo): `ASSISTENTE_BROWSER="/percorso/di/chrome" node --test test/browser.test.mjs`. Le regole per le prove nuove
stanno in [CONTRIBUTING.md](../CONTRIBUTING.md).

## I limiti

- **Il freno non è una gabbia.** In modalità esempio e su Windows guarda il comando, non il codice dentro uno script.
- **Il freno decide dal nome dello strumento.** Uno di lettura con un nome strano viene negato, e si aggiunge a
  `fonti.strumentiLettura`. Uno di scrittura con un nome da lettura è il caso da tenere d'occhio: mettilo in
  `fonti.strumentiNegati`.
- **Servizi veri.** Le prove usano servizi finti, costruiti sulla documentazione. Con un account vero qualcosa può
  essere diverso: la scheda della fonte mostra l'errore.
- **Nell'app le letture periodiche** sanno chi ti ha scritto e quando, non il testo: vedi chi aspetta, e la bozza la
  chiedi in chat.
- **Gli installabili non sono firmati** da un certificato a pagamento. La versione per Mac Intel si costruisce ma non è
  provata. Sul Mac non c'è un disinstallatore.
- **La posta di Outlook.com** non si legge con una password per le app.
- **Niente parte all'accensione del computer**, e non ci sono notifiche di sistema.
