# SBK Assistant

**SBK Assistant by Bhblasted.** A local, proactive work assistant. It reads your work sources (chat, mail,
calendar, tasks, pull requests), keeps a memory of the people you work with through
[SBK](https://github.com/BhblastedIT/sbk) (Super Brain Kernel), and every few minutes prepares what you need: a
summary of the day, replies waiting for you with a draft, a brief before each meeting, tasks moving forward. It asks
you only when a decision is yours.

It runs on your computer. The panel listens only on `127.0.0.1`. The "brain" is a [Claude
Code](https://docs.anthropic.com/en/docs/claude-code) session that you start and that uses your own Claude account.

Status: work in progress. The user interface, the code comments and the detailed docs are in Italian, and the app
installs as "Assistente AI" (Italian for "AI assistant").

## Requirements

- **Node.js 22 or newer** to run from source. No npm dependencies: there is nothing to `npm install`.
- **Claude Code**, installed and logged in, for the brain. Without it the assistant still runs its rounds, but it
  can't follow free-form requests or read sources that exist only as Claude Code connectors.
- **macOS 13.5 or newer** for the Mac app. That is the minimum for the Node build bundled inside it.
- **SBK is bundled only in the Apple Silicon build** of the Mac app. On Intel Macs, and when running from source,
  SBK is optional and you connect it yourself (see the developer diary).
- Optional: GitHub CLI (`gh`) for your pull requests, Docker or uv for running SBK outside the Mac app.

A Windows installer also exists (`windows/`, see the developer diary).

## Quick start (from source)

```sh
node avvia.mjs              # example mode: invented people and data, a fake SBK
node avvia.mjs --apri       # same, and opens the panel in your browser
node ferma.mjs              # stops it, from another terminal
```

The panel runs at `http://127.0.0.1:4990`. To use your real sources:

```sh
sh installa.sh                                  # checks what is installed and what is missing; installs nothing
node jarvis.mjs installa --nome "Your Name" --crea   # writes config.vero.json from config.vero.esempio.json
node avvia.mjs --vero                           # panel, rounds and brain on your real sources
```

Edit `config.vero.json` (git ignores it) to choose your Claude Code connectors, your task manager
(`taskManager.connettore`: name, MCP server name and address; without it the task manager stays "not connected")
and the folders the assistant must never touch.

To start the brain by hand, in a second terminal: `node cervello/sessione.mjs`.

## Building the Mac app

You need Apple's Command Line Tools (`xcode-select --install`). For the bundled SBK you also need `uv` and an Apple
Silicon Mac. The first build needs the network to download Node, Python and the Python packages. After that,
everything stays in `mac/cache`.

```sh
sh mac/costruisci.sh            # Apple Silicon, with SBK bundled
sh mac/costruisci.sh --intel    # Intel, without SBK
sh mac/costruisci.sh --prova    # a test variant with its own name, port and data folder
```

The script builds only from a clean commit. Every download is pinned (versions, SHA-256 checksums, the SBK commit),
and Node is used only if the Node.js Foundation signed it. The output is
`mac/build/Assistente-AI-<version>-<commit>.dmg`, with its `.sha256` next to it. The `.dmg` contains a `.pkg` that installs the app for the current user only, without
admin rights, in `~/Applications/Assistente AI.app`. What the build downloads, and under which licenses, is listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## What it reads and what it writes

**Reads**
- Through the brain, your Claude Code connectors (for example Slack, Gmail, Google Calendar, your task manager). What
  the brain reads goes through Claude, like anything else a Claude Code session reads.
- On its own, without Claude, only if you connect them: Slack with your own read-only token, mail headers over IMAP,
  your calendar's private iCal address, and work tools (GitHub through `gh` or a read-only token, Sentry, PostHog,
  Clarity, CloudWatch) with read-only keys.
- PostgreSQL, read-only and only when you ask.
- SBK's memory of people and relationships.

**Writes**
- Only on your computer, in its data folder: `dati/` or `dati-vero/` from source,
  `~/Library/Application Support/Assistente AI` for the Mac app. That covers the configuration, the state of your
  sources, the chat, drafts and briefs. Message bodies are not saved: only who, when, where and the subject.
- Credentials you connect are stored in that folder. On the Mac they are plain text with mode 600, not in the Keychain.
- The brain writes its working files in `cervello/lavori/`.

With the brakes on (the default), the assistant prepares drafts and you send them ("Manuale"). With "Automatico",
switched on channel by channel, it sends only to colleagues, after a delay you can cancel and under a daily cap, and
the hook checks every send against the queue in the panel. With the brakes off the brain can also send through your
connectors: see below.

## The brakes

The brain is a Claude Code session, and every tool call goes through a hook (`cervello/ganci/freno.mjs`).

- **The brakes are on by default.** A new installation starts with them on: the Mac app, the Windows installer and
  a fresh copy run from source, in example mode and in real mode. The choice is written once, when the data folder is
  created (`permessi.json`, `"freni": { "acceso": true }`), and from then on only you change it.
- **With the brakes on**, the outside world is read-only. Only the read tools of the connectors you chose pass, plus
  the assistant's own commands. Everything else is denied, sending included (except "Automatico", above). Three
  switches, all off by default, each add one capability:
  - working on files and programs in folders you choose;
  - preparing drafts inside your tools;
  - updating your own tasks.

  Delicate commands (deleting, `git push`, network writes) stop and ask you in the panel. On the Mac a system sandbox
  (`sandbox-exec`) adds a second fence. Chrome stays off.
- **With the brakes off**, the hook allows everything the brain asks for: files, shell commands, every connector, in
  read and write mode, keys and `.env` files included, sending included, without asking. The only limits are the
  brain's own rules (`cervello/CLAUDE.md`): it asks in chat before doing something that can't be undone and that you
  didn't ask for. In the installed app the brain also works in your own Chrome through the Claude in Chrome extension.
  It never types passwords, verification codes or card details. Turn Chrome off with
  `"cervello": { "chrome": false }`.
- At startup the brain runs a harmless command that the hook must deny, so the panel knows the hook is in place. With
  the brakes on, no source is read until that check passes.

**To turn the brakes off**, open the panel in real mode, go to the "Cosa può fare" page ("What it can do") and turn
off the "Freni" switch at the top. It takes effect in the hook right away; restart the brain for its session settings
(and Chrome) to follow. The same switch turns them back on. Example mode has no such page: there the brakes stay as
the data folder was created, on. A data folder that already exists keeps its choice when you update: if it has none,
as in versions before this default, the brakes stay off.

## Known limits

- **No Apple notarization.** The Mac app has only an ad-hoc signature and the package is not signed. The first time,
  Gatekeeper blocks it: open it from System Settings → Privacy & Security → "Open Anyway". Check the `.dmg` against
  its SHA-256 first, received through a separate channel.
- No uninstaller: you remove the app and its data folder by hand.
- The Intel build is built but not tested.
- The task manager connector must expose tools with these names: `list_tasks`, `get_task`, `config`,
  `team_workload` and `list_releases` to read, and `create_task` and `update_task` to write.
- The MCP port for your own Claude Code works only on the same computer.

## Tests

```sh
node --test "prove/*.test.mjs"
```

The tests use temporary folders, fake SBK, fake Claude Code and fake connectors. They don't open browsers or
terminal windows and don't touch anything outside their temporary folder. Windows-only tests are skipped on other
systems. Under heavy machine load a test can time out: run it again before blaming the code.

## More documentation

- [docs/diario-sviluppo.md](docs/diario-sviluppo.md): the full developer diary, in Italian. It explains every feature,
  the installers, the configuration and the tests in detail. Messages in the app that point you to the docs refer to
  its sections.
- [docs/CONTRATTO.md](docs/CONTRATTO.md) and [docs/CONTRATTO-SBK.md](docs/CONTRATTO-SBK.md): the data contracts.
- [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), Copyright (c) 2026 Bhblasted.

SBK is a separate project with its own MIT license. The components that the Mac and Windows builds download keep
their own licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
