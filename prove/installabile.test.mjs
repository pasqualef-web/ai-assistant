// Prove degli installabili senza costruirli: la configurazione che scrive `avvia.mjs --installato`, i passi «Per
// cominciare» dell'installato, i file della cartella windows/ coerenti fra loro (porta, cartella, icona, Node controllato
// con l'impronta, icona di base valida), gli script del pacchetto per Mac, il nome del progetto preso da lib/nome.mjs e
// il kit. La prova vera (installa, primo avvio, benvenuto, disinstalla) si fa dopo la costruzione: docs/GUIDA.md,
// «L'installabile per Windows».

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PORTA_INSTALLATO, preparaInstallato } from '../avvia.mjs';
import { RADICE, caricaConfig } from '../lib/config.mjs';
import { NOME } from '../lib/nome.mjs';
import { primoAvvio } from '../lib/primoavvio.mjs';
import { ico } from '../windows/icona.mjs';
import { nomiNostriIn, cartellaTemporanea } from './aiuti.mjs';

const leggi = (f) => fs.readFileSync(path.join(RADICE, 'windows', f), 'utf8');
const leggiMac = (f) => fs.readFileSync(path.join(RADICE, 'mac', f), 'utf8');

test('--installato: la configurazione nella cartella dell\'assistente, dati veri, la sua porta e l\'icona, uguale su ogni sistema; mai riscritta', (t) => {
  const casa = path.join(cartellaTemporanea(t), 'Assistente AI');
  const scritte = ['win32', 'darwin', 'linux'].map((piattaforma) => {
    fs.rmSync(path.join(casa, 'config.json'), { force: true });
    return fs.readFileSync(preparaInstallato(casa, { piattaforma }), 'utf8');
  });
  assert.equal(new Set(scritte).size, 1, 'Windows, Mac e Linux: la stessa configurazione');
  assert.deepEqual(Object.keys(JSON.parse(scritte[0])), ['modo', 'installato', 'pannello', 'cartellaDati', 'icona', 'taskManager']);
  const file = preparaInstallato(casa);
  assert.equal(file, path.join(casa, 'config.json'));
  const { config } = caricaConfig({ file });
  assert.deepEqual([config.modo, config.installato, config.porta, config.taskManager.tipo], ['vero', true, PORTA_INSTALLATO, 'nessuno']);
  assert.equal(config.cartellaDati, path.join(casa, 'dati'));
  assert.equal(config.icona, path.join(casa, 'assistente.ico'));
  assert.equal(config.nome, 'Assistente');
  // la porta non è quella di nessun altro pannello che può girare su questo PC
  assert.ok(![4977, 4990, 4991].includes(PORTA_INSTALLATO));
  // una configurazione che c'è già (magari cambiata a mano) non si tocca
  fs.writeFileSync(file, JSON.stringify({ modo: 'vero', installato: true, pannello: { porta: 4986 }, cartellaDati: path.join(casa, 'dati'), taskManager: { tipo: 'nessuno' } }));
  preparaInstallato(casa);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).pannello.porta, 4986);
  // senza installabile il segno non c'è
  // (letto con una radice temporanea: la cartella dati dell'esempio, relativa, nasce lì e non nel progetto)
  assert.equal(caricaConfig({ file: path.join(RADICE, 'config.esempio.json'), radice: cartellaTemporanea(t) }).config.installato, false);
});

test('--installato senza la cartella dell\'assistente non parte, e dice perché', () => {
  let uscita = '';
  try {
    execFileSync(process.execPath, [path.join(RADICE, 'avvia.mjs'), '--installato'], { env: { ...process.env, ASSISTENTE_CASA: '', TELEGRAM_MCP_AUTOSTART: 'false' }, encoding: 'utf8', stdio: 'pipe', timeout: 20000 });
  } catch (e) {
    uscita = `${e.stdout}${e.stderr}`;
    assert.equal(e.status, 2);
  }
  assert.match(uscita, /«--installato» vuole in ASSISTENTE_CASA il percorso completo della cartella dell'assistente/);
});

test('Per cominciare, nell\'installato: chi sei, una fonte collegata, la prima lettura; niente terminale né file da scrivere', () => {
  const config = { modo: 'vero', installato: true, persona: 'Tu', fonti: {} };
  const adesso = new Date('2026-03-12T09:00:00Z');
  const vuoto = primoAvvio({ config, dirette: { slack: { collegata: false }, posta: { collegata: false }, calendario: { collegata: false } }, adesso });
  assert.deepEqual(vuoto.passi.map((p) => [p.chiave, p.fatto]), [['persona', false], ['collega', false], ['lettura', false]]);
  assert.equal(vuoto.totale, 3);
  for (const p of vuoto.passi) assert.doesNotMatch(p.come, /config|node |README|terminale|--/, p.chiave);
  const collegata = primoAvvio({ config: { ...config, persona: 'Marta' }, dirette: { slack: { collegata: true, letta: null } }, adesso });
  assert.deepEqual(collegata.passi.map((p) => p.fatto), [true, true, false]);
  const letta = primoAvvio({ config: { ...config, persona: 'Marta' }, dirette: { calendario: { collegata: true, letta: '2026-03-12T08:00:00Z' } }, adesso });
  assert.equal(letta.fatti, 3);
  // senza lo stato delle fonti (non si legge): niente è fatto, ma niente si rompe
  assert.equal(primoAvvio({ config, dirette: null, adesso }).fatti, 0);
  // fuori dall'installato i passi restano quelli di sempre
  assert.equal(primoAvvio({ config: { ...config, installato: false }, adesso }).passi[0].come, 'scrivi il tuo nome in config.vero.json, alla voce «persona», e riaccendi');
});

test('i file dell\'installabile dicono le stesse cose: cartella, porta, icona, avviatore; solo per l\'utente, senza amministratore', () => {
  const iss = leggi('installabile.iss');
  const avviatore = leggi('Avviatore.cs');
  assert.match(iss, /^PrivilegesRequired=lowest$/m);
  assert.match(iss, /^DefaultDirName=\{autopf\}\\\{#AppName\}$/m);
  // nome e AppId di base sono quelli della 0.1.0: installata sopra, la aggiorna (la variante di prova li cambia)
  assert.match(iss, /^#ifndef AppName\r?\n\s+#define AppName "Assistente AI"\r?\n#endif$/m);
  assert.match(iss, /^#ifndef AppGuid\r?\n\s+#define AppGuid "5B0E2C7A-3F4D-4C1B-9E2A-7D6F1A8C4B90"\r?\n#endif$/m);
  assert.match(iss, /^#define AppExe "AssistenteAI\.exe"$/m);
  // l'icona del collegamento sta nella cartella dell'assistente, dove la scrive il pannello (config.icona)
  assert.equal((iss.match(/IconFilename: "\{localappdata\}\\\{#AppName\}\\assistente\.ico"/g) || []).length, 2);
  assert.match(iss, /Source: "\{#Cartella\}\\assistente\.ico"; DestDir: "\{localappdata\}\\\{#AppName\}"; Flags: onlyifdoesntexist/);
  // l'aggiornamento: prima di cambiare i file chiude la finestra e spegne il pannello con l'avviatore che c'è
  assert.match(iss, /function PrepareToInstall[\s\S]*ExpandConstant\('\{app\}\\\{#AppExe\}'\)[\s\S]*Exec\(Vecchio, '\/ferma'/);
  assert.doesNotMatch(iss, /PrepareToInstall[\s\S]*(DelTree|DeleteFile)/, 'l\'aggiornamento non cancella niente');
  // …tranne il kit di prima, che si sostituisce tutto (un file tolto dal kit non resta); mai la cartella dei dati
  assert.match(iss, /\[InstallDelete\](\r?\n;[^\n]*)*\r?\nType: filesandordirs; Name: "\{app\}\\kit"\r?\n/);
  assert.equal((iss.match(/^\[InstallDelete\][\s\S]*?(?=^\[)/m)?.[0].match(/^Type:/gm) ?? []).length, 1, 'all\'installazione si toglie solo il kit');
  // alla disinstallazione: prima si spegne il pannello, poi via anche configurazione, dati e fonti collegate
  assert.match(iss, /\[UninstallRun\](\r?\n;[^\n]*)*\r?\nFilename: "\{app\}\\\{#AppExe\}"; Parameters: "\/ferma"; Flags: runhidden waituntilterminated/);
  assert.match(iss, /\[UninstallDelete\]\r?\nType: filesandordirs; Name: "\{localappdata\}\\\{#AppName\}"/);
  // l'avviatore: stessa cartella, stessa porta di avvia.mjs, Node e kit dentro l'installazione, senza finestra
  assert.match(avviatore, /const string NomeCartella = "Assistente AI";/);
  assert.match(avviatore, new RegExp(`const int PortaDiBase = ${PORTA_INSTALLATO};`));
  assert.match(avviatore, /avvia\.mjs"\) \+ "\\" --installato"/);
  assert.match(avviatore, /p\.CreateNoWindow = true;/);
  assert.match(avviatore, /"\/ferma"/);
  // nessun indirizzo esterno nell'avviatore: apre solo la pagina locale
  assert.deepEqual([...avviatore.matchAll(/https?:\/\/[^"\s]+/g)].map((m) => m[0]).filter((u) => !u.startsWith('http://127.0.0.1:')), []);
  // la variante di prova ha cartella e porta sue: una prova vera non tocca mai l'assistente installato
  const prova = avviatore.match(/#if PROVA\r?\n\s+const string NomeCartella = "([^"]+)";\r?\n\s+const int PortaDiBase = (\d+);/);
  assert.ok(prova, 'la variante di prova');
  assert.notEqual(prova[1], 'Assistente AI');
  assert.ok(![4977, 4985, 4990, 4991].includes(Number(prova[2])), prova[2]);
});

test('la finestra: l\'assistente si apre in una finestra sua, mai in una scheda del browser, e l\'indirizzo locale non si vede', () => {
  const avviatore = leggi('Avviatore.cs');
  const finestra = leggi('Finestra.cs');
  // l'avviatore apre la finestra; nessun Process.Start della pagina col browser di sempre
  assert.match(avviatore, /return Finestra\.Apri\("http:\/\/127\.0\.0\.1:" \+ portaAperta \+ "\/", casa\);/);
  assert.doesNotMatch(avviatore, /new ProcessStartInfo\("http/);
  assert.match(avviatore, /Finestra\.Chiudi\(casa\);/, '/ferma chiude anche la finestra');
  // WebView2 senza barra di stato, strumenti per sviluppatori, password salvate e pagina d'errore del browser
  for (const r of [/IsStatusBarEnabled = false/, /AreDevToolsEnabled = false/, /IsPasswordAutosaveEnabled = false/, /IsGeneralAutofillEnabled = false/, /IsBuiltInErrorPageEnabled = false/]) assert.match(finestra, r);
  // il titolo è quello della pagina (il nome scelto), mai un indirizzo
  assert.match(finestra, /core\.DocumentTitleChanged \+=/);
  assert.match(finestra, /titolo\.Contains\("127\.0\.0\.1"\) \? "Assistente"/);
  // nella finestra si resta sulla pagina dell'assistente; i collegamenti verso fuori vanno nel browser, solo https
  assert.match(finestra, /e\.Cancel = true;\s+ApriFuori\(e\.Uri\);/);
  assert.match(finestra, /e\.Handled = true;\s+ApriFuori\(e\.Uri\);/);
  assert.match(finestra, /u\.Scheme != Uri\.UriSchemeHttps\) return;/);
  // il profilo della finestra sta nella cartella dell'assistente (la disinstallazione lo toglie con il resto)
  assert.match(finestra, /CoreWebView2Environment\.CreateAsync\(null, Path\.Combine\(casa, "finestra"\), opzioni\)/);
  // una sola finestra per cartella; senza WebView2, Edge in modalità applicazione (mai una scheda)
  assert.match(finestra, /new Mutex\(true, Nome\(casa\), out nuova\)/);
  assert.match(finestra, /"--app=\\"" \+ indirizzo/);
  // la finestra si apre grande quanto basta per la home a quattro colonne (in punti dello schermo, anche ingrandito), e
  // alla riapertura ha la misura e il posto dell'ultima volta
  assert.match(finestra, /scala = Math\.Max\(1f, g\.DpiX \/ 96f\)/);
  assert.match(finestra, /Size = new Size\(Math\.Min\(\(int\)\(1600 \* scala\), area\.Width \* 92 \/ 100\)/);
  assert.match(finestra, /Path\.Combine\(casa, "finestra\.txt"\)/);
  assert.match(finestra, /protected override void OnFormClosing[\s\S]*File\.WriteAllText\(FilePosto\(\)/);
  // l'icona della finestra è quella del collegamento, e si aggiorna quando cambia
  assert.match(finestra, /new FileSystemWatcher\(casa, "assistente\.ico"\)/);
  // dopo «Spegni» la pagina chiede di chiudere la finestra (window.close()): si chiude, solo per la pagina dell'assistente
  assert.match(finestra, /core\.WindowCloseRequested \+= ChiusuraChiesta;/);
  // …e siccome il motore della finestra ignora window.close() quando la cronologia è lunga, la pagina va su
  // «#chiudi-finestra» e la finestra si chiude da sé (provato nella finestra vera: docs/GUIDA.md, «L'installabile per Windows»)
  assert.match(finestra, /core\.SourceChanged \+= IndirizzoCambiato;/);
  assert.match(finestra, /if \(Nostro\(dove\) && dove\.EndsWith\("#chiudi-finestra", StringComparison\.Ordinal\)\) BeginInvoke\(new Action\(Close\)\);/);
  assert.match(fs.readFileSync(path.join(RADICE, 'pannello', 'pubblico', 'app.js'), 'utf8'), /window\.location\.hash = 'chiudi-finestra';/);
  assert.match(finestra, /void ChiusuraChiesta\(object mittente, object e\)\s+\{\s+if \(Nostro\(pagina\.CoreWebView2\.Source\)\) BeginInvoke\(new Action\(Close\)\);\s+\}/);
});

test('la costruzione: Node solo dal sito ufficiale e con la sua impronta, niente prove né configurazioni nel kit; lo script ha il BOM', () => {
  const grezzo = fs.readFileSync(path.join(RADICE, 'windows', 'costruisci.ps1'));
  assert.deepEqual([...grezzo.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'PowerShell 5.1 legge bene gli accenti solo con il BOM');
  const ps = grezzo.toString('utf8');
  // Node: versione e impronta fissate nel repo, lo zip solo dal sito ufficiale, e node.exe firmato da OpenJS
  assert.match(ps, /^\$NodeVersione = 'v\d+\.\d+\.\d+'$/m);
  assert.match(ps, /^\$NodeImpronta = '[0-9a-f]{64}'$/m);
  assert.match(ps, /Invoke-WebRequest -UseBasicParsing "https:\/\/nodejs\.org\/dist\/\$NodeVersione\/\$zip"/);
  assert.match(ps, /Get-FileHash \$fileZip -Algorithm SHA256/);
  assert.match(ps, /if \(\$calcolata -ne \$NodeImpronta\)/);
  assert.match(ps, /Firmato \(Join-Path \$app 'node\\node\.exe'\) 'OpenJS Foundation'/);
  assert.doesNotMatch(ps, /latest-v|SHASUMS256/, 'niente versione «ultima»: la decide il repo');
  // solo da un commit: con modifiche o file nuovi si ferma; il kit esce da git archive HEAD, filtrato da kit.json
  assert.match(ps, /status --porcelain --untracked-files=all[\s\S]*if \(\$sporco\) \{\s+throw/);
  assert.match(ps, /git -C \$radice archive --format=zip -o \$archivioKit HEAD/);
  assert.match(ps, /Join-Path \$qui 'kit\.json'/);
  assert.doesNotMatch(ps, /ls-files/, 'niente file non versionati nel kit');
  // l'impronta del setup in un file accanto
  assert.match(ps, /Get-FileHash \$uscita -Algorithm SHA256[\s\S]*"\$uscita\.sha256"/);
  // la versione dell'avviatore viene dalla costruzione, non scritta a mano
  assert.doesNotMatch(leggi('Avviatore.cs'), /AssemblyVersion\(/);
  assert.match(ps, /AssemblyVersion\(`"\$quattro`"\)/);
  assert.match(fs.readFileSync(path.join(RADICE, 'windows', '.gitignore'), 'utf8'), /^build\/$/m);
  assert.match(fs.readFileSync(path.join(RADICE, 'windows', '.gitignore'), 'utf8'), /^build-prova\/$/m);
  // WebView2: il pacchetto ufficiale, versione e impronta fissate, e ogni libreria firmata da Microsoft
  assert.match(ps, /^\$WebView2 = '\d+\.\d+\.\d+\.\d+'$/m);
  assert.match(ps, /^\$WebView2Impronta = '[0-9a-f]{64}'$/m);
  assert.match(ps, /https:\/\/api\.nuget\.org\/v3-flatcontainer\/microsoft\.web\.webview2\//);
  assert.match(ps, /\$firma\.Status -ne 'Valid' -or \$firma\.SignerCertificate\.Subject -notmatch "\^CN=\$chi,"/);
  assert.match(ps, /foreach \(\$l in \$librerie\) \{ Firmato \(Join-Path \$app \(Split-Path \$l -Leaf\)\) 'Microsoft Corporation' \}/);
  assert.match(ps, /\(Join-Path \$qui 'Avviatore\.cs'\) \(Join-Path \$qui 'Finestra\.cs'\)/);
});

test('il pacchetto per Mac: l\'avviatore, Node con impronta e firma, il kit e nient\'altro; Apple Silicon e Intel cambiano solo per l\'architettura', () => {
  // qui si leggono gli script: il pacchetto vero si costruisce solo su un Mac
  const sh = leggiMac('costruisci.sh');
  // da fuori si scarica solo Node, dal sito ufficiale, con l'impronta fissata e la firma della Node.js Foundation
  assert.deepEqual([...sh.matchAll(/https?:\/\/[^"'\s]+/g)].map((m) => m[0]).filter((u) => !/^http:\/\/www\.apple\.com\/DTDs\//.test(u)), ['https://nodejs.org/dist/$NODE_VERSIONE/$ARCHIVIO']);
  assert.match(sh, /^NODE_IMPRONTA_ARM64='[0-9a-f]{64}'$/m);
  assert.match(sh, /^NODE_IMPRONTA_X64='[0-9a-f]{64}'$/m);
  assert.match(sh, /^if \[ "\$CALCOLATA" != "\$NODE_IMPRONTA" \]; then$/m);
  assert.equal((sh.match(/codesign --verify --strict -R="anchor apple generic and certificate leaf\[subject\.OU\] = \\"\$NODE_SQUADRA\\""/g) || []).length, 2, 'la firma di Node, prima e dopo quella dell\'app');
  // stesso Node della versione per Windows
  assert.equal(/^NODE_VERSIONE='([^']+)'$/m.exec(sh)[1], /^\$NodeVersione = '([^']+)'\r?$/m.exec(leggi('costruisci.ps1'))[1]);
  // in Contents/Resources: il kit, la licenza di Node, le due icone
  assert.deepEqual([...new Set([...sh.matchAll(/Contents\/Resources\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]))].sort(), ['AppIcon.icns', 'Node-LICENSE.txt', 'assistente.ico', 'kit']);
  // l'opzione --intel sceglie architettura, impronta e nome del file, una volta sola
  assert.equal((sh.match(/"\$INTEL" = 1/g) || []).length, 1);
  assert.match(sh, /if \[ "\$INTEL" = 1 \]; then\n {2}ARCH='x64'; ARCH_APPLE='x86_64'; NODE_IMPRONTA="\$NODE_IMPRONTA_X64"; SUFFISSO='-Intel';/);
  // solo da un commit, e il kit è lo stesso elenco di Windows
  assert.match(sh, /status --porcelain --untracked-files=all/);
  assert.match(sh, /show HEAD:windows\/kit\.json/);
  // la variante di prova ha nome, identificativo e cartella sue
  assert.match(sh, /NOME='Assistente AI Prova'; ID='local\.assistente-ai\.prova'; BUILD="\$QUI\/build-prova"/);
  assert.match(sh, /NOME='Assistente AI'; ID='local\.assistente-ai'; BUILD="\$QUI\/build"/);
});

test('l\'avviatore per Mac: la configurazione della variante di prova ha gli stessi campi di quella vera, e il pannello si spegne con il programma di questa app', (t) => {
  const swift = leggiMac('Avviatore.swift');
  const grezzo = /func configurazioneDiProva[\s\S]*?let grezzo: \[String: Any\] = \[([\s\S]*?)\n {2}\]/.exec(swift)?.[1];
  assert.ok(grezzo, 'la configurazione di prova');
  const casa = cartellaTemporanea(t);
  const vera = JSON.parse(fs.readFileSync(preparaInstallato(casa), 'utf8'));
  assert.deepEqual([...grezzo.matchAll(/"(\w+)": /g)].map((m) => m[1]).filter((c) => c !== 'porta' && c !== 'tipo').sort(), Object.keys(vera).sort());
  // dopo un aggiornamento la copia del kit è ancora quella di prima, con altri nomi per le variabili d'ambiente: per
  // spegnere il pannello si usa sempre ferma.mjs dell'app
  assert.deepEqual([...swift.matchAll(/unisci\((\w+), "ferma\.mjs"\)\], casa: casa, kit: (\w+)\)/g)].map((m) => [m[1], m[2]]), [['KIT_NELL_APP', 'KIT_NELL_APP']]);
  for (const avviatore of [swift, leggi('Avviatore.cs')]) {
    assert.match(avviatore, /\["ASSISTENTE_CASA"\] = casa/);
    assert.match(avviatore, /\["ASSISTENTE_CONFIG"\] = /);
    // chi è il pannello lo dice solo la prova fatta con il segreto della cartella, non quello che c'è scritto nella risposta
    assert.match(avviatore, /assistente-ping:/);
    assert.doesNotMatch(avviatore, /\\"jarvis\\"/);
  }
});

test('il nome del progetto sta solo in lib/nome.mjs: i pacchetti lo prendono da lì quando si costruiscono', () => {
  // i due script si fermano con un nome che rovinerebbe i file dove finisce
  const ammesso = '^[A-Za-z0-9][A-Za-z0-9 .-]{0,59}$';
  assert.match(NOME, new RegExp(ammesso));
  const sh = leggiMac('costruisci.sh');
  const ps = leggi('costruisci.ps1');
  const iss = leggi('installabile.iss');
  for (const script of [sh, ps]) assert.ok(script.includes(ammesso), 'lo stesso controllo');
  const PACCHETTO = fs.readdirSync(path.join(RADICE, 'mac', 'pacchetto')).map((f) => `pacchetto/${f}`);
  const testi = [...['costruisci.sh', 'Avviatore.swift', 'Barra.swift', ...PACCHETTO].map((f) => [f, leggiMac(f)]),
    ...['costruisci.ps1', 'installabile.iss', 'Avviatore.cs', 'Finestra.cs', 'kit.json'].map((f) => [f, leggi(f)])];
  for (const [file, testo] of testi) assert.ok(!testo.toLowerCase().includes(NOME.toLowerCase()), `${file}: il nome del progetto non si scrive qui`);
  // Mac: Info.plist, benvenuto e Leggimi
  assert.match(sh, /MODULO="\$RADICE\/lib\/nome\.mjs" "\$ESEGUI_NODE"/);
  assert.match(sh, /<key>NSHumanReadableCopyright<\/key><string>\$PROGETTO · Copyright/);
  for (const f of ['benvenuto.html', 'Leggimi.txt']) assert.match(leggiMac(`pacchetto/${f}`), /@PROGETTO@, a codice aperto con licenza MIT/, f);
  // ogni segnaposto dei file del pacchetto lo riempie lo script
  const riempiti = new Set([...sh.matchAll(/-e "s\|(@[A-Z]+@)\|/g)].map((m) => m[1]));
  for (const f of PACCHETTO) for (const [s] of leggiMac(f).matchAll(/@[A-Z]+@/g)) assert.ok(riempiti.has(s), `${f}: ${s}`);
  // Windows: le informazioni dell'installabile e del programma installato. Il nome dell'app non cambia
  assert.match(ps, /lib\\nome\.mjs/);
  assert.match(ps, /"\/DProgetto=\$progetto"/);
  assert.match(iss, /^#ifndef Progetto\r?\n\s+#error /m);
  assert.match(iss, /^AppComments=\{#Progetto\}, a codice aperto con licenza MIT\r?$/m);
  assert.match(iss, /^VersionInfoCopyright=\{#Progetto\} - /m);
  assert.match(iss, /^AppName=\{#AppName\}\r?$/m);
});

test('l\'icona di base: un .ico con tre misure, ognuna un PNG quadrato', () => {
  const b = ico();
  assert.deepEqual([b.readUInt16LE(0), b.readUInt16LE(2), b.readUInt16LE(4)], [0, 1, 3]);
  const lati = [];
  for (let n = 0; n < 3; n += 1) {
    const o = 6 + n * 16;
    const inizio = b.readUInt32LE(o + 12);
    const png = b.subarray(inizio, inizio + b.readUInt32LE(o + 8));
    assert.ok(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
    assert.equal(png.readUInt32BE(16), png.readUInt32BE(20));
    lati.push(png.readUInt32BE(16));
  }
  assert.deepEqual(lati, [256, 48, 32]);
});

/** I file versionati che vanno nel kit dell'installato, come li sceglie costruisci.ps1 (windows/kit.json). */
function fileDelKitInstallato() {
  const { dentro } = JSON.parse(leggi('kit.json'));
  const versionati = execFileSync('git', ['-C', RADICE, '-c', 'core.quotepath=off', 'ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  return versionati.filter((f) => dentro.some((d) => f === d || (d.endsWith('/') && f.startsWith(d))));
}

test('il kit dell\'installato: solo quello che usa, il cervello compreso; niente esempi, prove, porte o nomi di chi l\'ha costruito', () => {
  const kit = fileDelKitInstallato();
  assert.deepEqual(JSON.parse(leggi('kit.json')).dentro, ['avvia.mjs', 'ferma.mjs', 'usa-questo-claude.mjs', 'package.json', 'jarvis.mjs', 'lib/', 'mcp/', 'pannello/', 'cervello/', 'LICENSE', 'THIRD_PARTY_NOTICES.md']);
  // la licenza e quelle dei pezzi di altri viaggiano con l'app, su Mac e su Windows
  assert.ok(kit.includes('LICENSE') && kit.includes('THIRD_PARTY_NOTICES.md'));
  // solo programmi di Node, pagine, testi e configurazione: niente in altri linguaggi
  assert.deepEqual(kit.filter((f) => !/\.(mjs|js|css|html|json|md)$/.test(f)), ['LICENSE']);
  for (const f of ['avvia.mjs', 'ferma.mjs', 'package.json', 'jarvis.mjs', 'lib/config.mjs', 'lib/cassaforte.mjs', 'lib/accensione.mjs', 'lib/memoria.mjs', 'pannello/server.mjs', 'pannello/pubblico/index.html',
    'cervello/sessione.mjs', 'cervello/CLAUDE.md', 'cervello/.claude/settings.json', 'cervello/ganci/freno.mjs',
    // la porta MCP che il Claude Code della persona lancia con il Node dell'app, e la cassetta degli arrivi
    'mcp/porta.mjs', 'lib/arrivi/cassetta.mjs', 'lib/configura/da-dove.mjs',
    // «--usa-questo-claude» (l'app per Mac lancia questo script con il suo Node) ed «Entra adesso»
    'usa-questo-claude.mjs', 'lib/account-claude.mjs', 'cervello/entra-in-claude.mjs']) assert.ok(kit.includes(f), f);
  // fuori: i dati inventati della modalità esempio, i documenti, le prove, gli script dei pacchetti
  assert.deepEqual(kit.filter((f) => /^(docs|esempio|prove|windows|mac)\/|^(installa\.|config\.|organizzazione\.|README)/.test(f)), []);
  // porte degli altri pannelli e nomi di persone vere: in nessun file (le porte scritte a pezzi, così la prova non trova
  // sé stessa). Le righe di copyright delle licenze di altri si riportano come sono.
  const vietati = [new RegExp(`(?<![0-9])(${49}${77}|${49}${91})(?![0-9])`), { test: (testo) => nomiNostriIn(testo).length > 0 }, /C:[\\/]+Users[\\/]+Utente/i];
  // il task manager non è più scritto nel codice: nome, connettore e indirizzo stanno nella configurazione della persona
  // («taskManager.connettore»), quindi la parola non c'è nemmeno nel modulo del task manager
  const testo = (f) => fs.readFileSync(path.join(RADICE, f), 'utf8').split('\n').filter((r) => f !== 'THIRD_PARTY_NOTICES.md' || !/^Copyright \(c\) /.test(r)).join('\n');
  const dove = kit.filter((f) => vietati.some((r) => r.test(testo(f))));
  assert.deepEqual(dove, []);
  assert.ok(kit.includes('lib/collega/taskmanager.mjs'), 'la ricerca guarda anche il modulo del task manager');
});

test('nel kit c\'è tutto quello che i suoi programmi importano; resta fuori solo chi scrive i dati inventati, che l\'installato non chiama', () => {
  const { dentro } = JSON.parse(leggi('kit.json'));
  const nelKit = (f) => dentro.some((d) => f === d || (d.endsWith('/') && f.startsWith(d)));
  const visti = new Set();
  const fuori = [];
  const segui = (file) => {
    if (visti.has(file)) return;
    visti.add(file);
    const testo = fs.readFileSync(path.join(RADICE, file), 'utf8');
    for (const m of testo.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*(?:new URL\(\s*)?|^import\s+)(['"])(\.{1,2}\/[^'"]+)\1/gm)) {
      const preso = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[2]));
      if (!nelKit(preso)) fuori.push(`${file} -> ${preso}${m[0].includes('(') ? ' (solo quando serve)' : ''}`);
      else if (/\.m?js$/.test(preso)) segui(preso);
    }
  };
  for (const f of fileDelKitInstallato().filter((f) => /\.m?js$/.test(f) && fs.existsSync(path.join(RADICE, f)))) segui(f);
  assert.ok(visti.size > 80, String(visti.size));
  assert.deepEqual(fuori, ['avvia.mjs -> esempio/prepara.mjs (solo quando serve)']);
});

test('il kit dell\'installato, da solo in una cartella, si accende: pagina e pannello rispondono, e si spegne', { timeout: 60000 }, async (t) => {
  // il percorso vero: sul Mac la cartella temporanea passa da un collegamento (/var è /private/var), e avvia.mjs parte
  // solo se il percorso con cui lo si lancia è quello del modulo
  const cartella = fs.realpathSync(cartellaTemporanea(t, 'assistente-kit-'));
  const kit = path.join(cartella, 'kit');
  for (const f of fileDelKitInstallato()) {
    fs.mkdirSync(path.dirname(path.join(kit, f)), { recursive: true });
    fs.copyFileSync(path.join(RADICE, f), path.join(kit, f));
  }
  const casa = path.join(cartella, 'Assistente AI Prova');
  fs.mkdirSync(casa, { recursive: true });
  // la configurazione dell'installato, con una porta scelta dal sistema (mai quella dell'assistente installato)
  fs.writeFileSync(path.join(casa, 'config.json'), JSON.stringify({ modo: 'vero', installato: true, pannello: { porta: 0 }, cartellaDati: path.join(casa, 'dati'), icona: path.join(casa, 'assistente.ico'), taskManager: { tipo: 'nessuno' } }));
  const { spawn } = await import('node:child_process');
  // un computer senza Claude Code: l'installato acceso chiede il login a Claude Code (`claude auth status`), e nessuna
  // prova lancia quello vero. Il PATH ha solo il Node, la cartella utente è quella della prova (HOME, e USERPROFILE
  // su Windows: lì l'installazione ufficiale lo mette in ~/.local/bin)
  const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nome]) => !/^path$/i.test(nome)));
  Object.assign(ambiente, { PATH: path.dirname(process.execPath), HOME: cartella, USERPROFILE: cartella });
  const figlio = spawn(process.execPath, [path.join(kit, 'avvia.mjs'), '--installato'], { cwd: kit, env: { ...ambiente, ASSISTENTE_CASA: casa, ASSISTENTE_CONFIG: path.join(casa, 'config.json'), TELEGRAM_MCP_AUTOSTART: 'false' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const uscito = new Promise((risolvi) => figlio.once('exit', risolvi));
  t.after(() => figlio.kill());
  let testo = '';
  figlio.stdout.on('data', (p) => { testo += p; });
  figlio.stderr.on('data', (p) => { testo += p; });
  const indirizzo = await new Promise((risolvi, rifiuta) => {
    const fine = setTimeout(() => rifiuta(new Error(`il pannello non si accende: ${testo}`)), 40000);
    const guarda = () => {
      const m = testo.match(/Pannello: (http:\/\/127\.0\.0\.1:\d+)/);
      if (m) {
        clearTimeout(fine);
        risolvi(m[1]);
      }
    };
    figlio.stdout.on('data', guarda);
    figlio.once('exit', () => rifiuta(new Error(`il pannello si è fermato: ${testo}`)));
  });
  const pagina = await fetch(`${indirizzo}/`);
  assert.equal(pagina.status, 200);
  assert.match(await pagina.text(), /<meta name="jarvis-token" content="[0-9a-f]{64}">/);
  assert.equal((await (await fetch(`${indirizzo}/api/ping`)).json()).jarvis, 'assistente');
  fs.writeFileSync(path.join(casa, 'dati', 'ferma.richiesta'), 'prova\n');
  assert.equal(await uscito, 0, 'si spegne con la richiesta, come da ferma.mjs');
});
