# SBK Assistant

**by Bhblasted** · a work assistant that lives on your computer, remembers the people you work with, and has
things ready before you ask.

[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](LICENSE)
![Node.js 22+](https://img.shields.io/badge/node-22%2B-22c55e)
![macOS and Windows](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-lightgrey)
![Status: early](https://img.shields.io/badge/status-early-orange)

![The "Today" page: the next meeting with its brief, a decision waiting for you, and the chat](docs/img/today.png)

<sub>Every screenshot uses example mode: invented people at invented companies.</sub>

> [!NOTE]
> **The interface is in Italian for now.** The panel, the messages and the detailed docs are in Italian, and the
> app installs as "Assistente AI" ("AI assistant"). This README is the English entry point.

## What it does

Every few minutes it does a round through your work and gets ready what you are going to need:

- **Your day at a glance.** A summary of the day: your meetings, who is waiting for you, your tasks.
- **Replies with the draft already written.** It finds the messages that need an answer and drafts one in your
  voice. You read it and you send it.
- **A brief before every meeting.** Who is in the room, when you last talked, what is still open between you.
- **The people you work with.** Who you are losing touch with, who can introduce you to someone, who knows what about
  a topic.
- **Tasks that keep moving.** It follows your tasks and asks you only when the decision is yours.
- **A chat.** Ask it anything about your work, or tell it what to do.

![Drafts ready to send: three replies, each one written from the conversation it answers](docs/img/drafts.png)

## How it works

```mermaid
flowchart LR
    S["Your sources<br/>chat · mail · calendar · tasks · code"] --> A["SBK Assistant<br/>panel + rounds, on your computer"]
    M["SBK<br/>memory of people"] <--> A
    A <--> B["The brain<br/>your Claude Code session"]
    A --> Y["You<br/>127.0.0.1 only"]
```

There are three parts:

- **The assistant.** The panel you open in the browser, plus a round every few minutes that reads your sources. It
  runs only on your computer and listens only on `127.0.0.1`.
- **[SBK](https://github.com/BhblastedIT/sbk) (Super Brain Kernel).** The memory: who your people are, what you said
  to each other, what is still open.
- **The brain.** A [Claude Code](https://docs.anthropic.com/en/docs/claude-code) session that you start, on your
  own Claude account. It follows what you write in the chat and prepares briefs and drafts.

## Try it in one minute

You need [Node.js](https://nodejs.org) 22 or newer. There are no dependencies to install.

```sh
git clone https://github.com/pasqualef-web/sbk-assistant.git
cd sbk-assistant
node avvia.mjs --apri
```

The panel opens at `http://127.0.0.1:4990` in **example mode**: invented people, invented companies and a fake
SBK, so you can look around without connecting anything. To stop it, run `node ferma.mjs` from another terminal.

## Use it on your real work

1. Check what you have. This command only checks: it installs nothing.
   ```sh
   sh installa.sh
   ```
2. Create your configuration from the example:
   ```sh
   node jarvis.mjs installa --nome "Your Name" --crea
   ```
3. Open `config.vero.json` and choose your Claude Code connectors, your task manager
   (`taskManager.connettore`) and the folders the assistant must never touch. Git ignores this file.
4. Start it:
   ```sh
   node avvia.mjs --vero
   ```
   This starts the panel, the rounds and the brain on your real sources. The panel runs at `http://127.0.0.1:4991`.

You need [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and logged in. Without it the
rounds still run, but nobody follows your requests in the chat. To start the brain on its own, in a second terminal:
`node cervello/sessione.mjs`.

![The network: who talks to whom, the groups, and who can introduce you](docs/img/network.png)

## Your data and the brakes

- **Everything stays on your computer.** The assistant writes only to its own data folder: `dati/` (or
  `dati-vero/`) when you run from source, `~/Library/Application Support/Assistente AI` for the Mac app.
- **Message bodies are not saved.** Only who, when, where and the subject.
- **What it reads:** your Claude Code connectors (Slack, Gmail, Google Calendar, your task manager…), and if you
  connect them yourself, Slack with a read-only token, mail headers over IMAP, a calendar's private iCal address,
  work tools with read-only keys (GitHub, Sentry, PostHog, Clarity, CloudWatch), a read-only PostgreSQL database, and
  SBK. What the brain reads passes through Claude, as in any Claude Code session.
- **The brakes are on by default.** With the brakes on, the outside world is read-only and the assistant prepares
  drafts that you send yourself. You turn the brakes off in the panel, on the "Cosa può fare" ("What it can do")
  page.

<details>
<summary><b>The brakes in detail</b></summary>

<br>

Every tool call of the brain goes through a hook (`cervello/ganci/freno.mjs`). At startup the brain runs a harmless
command that the hook must deny: that is how the panel knows the hook is in place. With the brakes on, no source is
read until that check passes.

**Brakes on (the default).** Every new installation starts this way: the Mac app, the Windows installer and a fresh
copy run from source. The choice is written once, when the data folder is created (`permessi.json`), and from then
on only you change it. Only the read tools of the connectors you chose pass, plus the assistant's own commands.
Everything else is denied, sending included. Three switches, all off at first, each add one capability:

- working on files and programs in folders you choose;
- preparing drafts inside your tools;
- updating your own tasks.

Delicate commands (deleting, `git push`, writing to the network) stop and ask you in the panel. On the Mac a system
sandbox (`sandbox-exec`) adds a second fence. Chrome stays off.

**Sending.** By default ("Manuale") you send every draft yourself. With "Automatico", switched on channel by channel,
the assistant sends only to colleagues, after a delay you can cancel, under a daily cap, and the hook checks every
send against the queue in the panel.

**Brakes off.** The hook allows everything the brain asks for: files, shell commands, every connector in read and
write mode, keys and `.env` files included, sending included, without asking. What is left are the brain's own rules
(`cervello/CLAUDE.md`): it asks in the chat before doing something that cannot be undone and that you did not ask
for. In the installed app the brain can also work in your Chrome through the Claude in Chrome extension. It never
types passwords, verification codes or card details. To keep Chrome off, set `"cervello": { "chrome": false }`.

The switch takes effect in the hook right away. Restart the brain so its session settings, and Chrome, follow. A data
folder created by a version older than this default keeps the brakes off until you change them.

</details>

## The Mac app

You need Apple's Command Line Tools (`xcode-select --install`). To bundle SBK you also need
[uv](https://docs.astral.sh/uv/) and an Apple Silicon Mac. The first build downloads Node, Python and the Python
packages, then keeps them in `mac/cache`.

```sh
sh mac/costruisci.sh            # Apple Silicon, with SBK bundled
sh mac/costruisci.sh --intel    # Intel, without SBK
sh mac/costruisci.sh --prova    # a test copy with its own name, port and data folder
```

The script builds only from a clean commit. Every download is pinned (versions, SHA-256 checksums, the SBK commit),
and Node is used only if the Node.js Foundation signed it. You get
`mac/build/Assistente-AI-<version>-<commit>.dmg` and its `.sha256`. The `.dmg` contains a `.pkg` that installs the app
for the current user only, without admin rights, in `~/Applications/Assistente AI.app`. It needs macOS 13.5 or
newer. What the build downloads, and under which licenses, is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

A Windows installer is in `windows/` (see the developer diary).

## Requirements

| | |
|---|---|
| **Node.js 22+** | to run from source. No npm dependencies. |
| **Claude Code** | installed and logged in, for the brain. |
| **macOS 13.5+** | for the Mac app. |
| **SBK** | bundled in the Apple Silicon Mac app. On Intel Macs and from source it is optional and you connect it yourself (see the developer diary). |
| Optional | GitHub CLI (`gh`) for your pull requests; Docker or uv to run SBK outside the Mac app. |

## Known limits

- **No Apple notarization yet.** The app has only an ad-hoc signature, so the first time Gatekeeper blocks it. Open it
  from System Settings → Privacy & Security → "Open Anyway". Check the `.dmg` against its SHA-256 first, received
  through a separate channel.
- No uninstaller: remove the app and its data folder by hand.
- The Intel build is built but not tested.
- Your task manager connector must offer tools with these names: `list_tasks`, `get_task`, `config`,
  `team_workload` and `list_releases` to read, `create_task` and `update_task` to write.
- The MCP port for your own Claude Code works only on the same computer.

## Tests

```sh
node --test "prove/*.test.mjs"
```

The tests run in temporary folders with a fake SBK, a fake Claude Code and fake connectors. They don't open a browser
or a terminal window, and they don't touch anything outside their temporary folder. Windows-only tests are skipped on
other systems. On a busy machine a test can time out: run it again before blaming the code.

## More

- [docs/diario-sviluppo.md](docs/diario-sviluppo.md): the developer diary, in Italian. Every feature, the installers,
  the configuration and the tests in detail. When the app points you to the docs, it means its sections.
- [docs/CONTRATTO.md](docs/CONTRATTO.md) and [docs/CONTRATTO-SBK.md](docs/CONTRATTO-SBK.md): the data contracts.
- [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), Copyright (c) 2026 Bhblasted.

SBK is a separate project with its own MIT license. The components that the Mac and Windows builds download keep
their own licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
