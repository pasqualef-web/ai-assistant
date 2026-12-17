<br />
<p align="center">
  <a href="https://www.bhblasted.com/open-source">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="docs/img/logo-light.svg">
      <img src="docs/img/logo-light.svg" height="52" alt="BH Blasted" />
    </picture>
  </a>
</p>
<h1 align="center">SBK Assistant</h1>
<h3 align="center">
  Your work, ready before you ask.
</h3>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-F8018D?style=flat-square&labelColor=3A3A38" alt="License: MIT" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-22%2B-6B6B67?style=flat-square&labelColor=3A3A38" alt="Node.js 22 or newer" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/npm%20dependencies-0-6B6B67?style=flat-square&labelColor=3A3A38" alt="Zero npm dependencies" /></a>
  <a href="#get-started"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-6B6B67?style=flat-square&labelColor=3A3A38" alt="macOS and Windows" /></a>
  <a href="#your-data-stays-with-you"><img src="https://img.shields.io/badge/runs-on%20your%20computer-6B6B67?style=flat-square&labelColor=3A3A38" alt="Runs on your computer" /></a>
</p>
<p align="center">
  <a href="#get-started">Get started</a> ·
  <a href="#what-it-does">What it does</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#the-brakes">The brakes</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>
<br />

SBK Assistant is an open-source work assistant that runs on your own computer. Through the day it goes through your
chat, mail, calendar and tasks, and gets ready what you are about to need: the brief for the next meeting, the reply
someone is waiting for, the decision only you can take.

Most assistants wait for a prompt. This one starts from your day. It remembers the people you work with through
[SBK](https://github.com/BhblastedIT/sbk), our open-source second brain, and it thinks with
[Claude Code](https://docs.anthropic.com/en/docs/claude-code), on your own account.

It is careful by design: **in a new installation it reads, it prepares, and you are the one who sends.**
[Try it in one minute →](#get-started)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/today-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/img/today-light.png">
  <img src="docs/img/today-light.png" alt="The Today page: the next meeting, with its brief ready, a question waiting for a yes or a no, and the chat" />
</picture>

<p align="center"><sub>The <b>Oggi</b> ("Today") page. Every screenshot is the real app, with invented people. The interface is in Italian.</sub></p>

## What it does

### Walk into a meeting already briefed

Half an hour before it starts, the brief is ready: who will be there, how well you know them, what you promised each
other and what is still open, with the email or the call it comes from.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/brief-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/brief-light.png">
    <img width="680" src="docs/img/brief-light.png" alt="The brief of a call that is about to start: two people, one open promise each, and the two points still open with their sources" />
  </picture>
  <br><sub><b>Promesse aperte</b>: open promises. <b>Punti aperti</b>: open points, with their sources.</sub>
</p>

### Start from a draft

It finds the messages that are waiting for you and writes a reply to each, following the style you asked for. You edit
it, copy it or open it in your mail, and you send it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/drafts-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/drafts-light.png">
    <img width="680" src="docs/img/drafts-light.png" alt="A reply ready to send to Giulia Conti about the term sheet, and below it the next draft in the list" />
  </picture>
  <br><sub>The buttons, from the left: copy, open in your mail, I sent it, discard.</sub>
</p>

### Remember everyone you work with

One card per person: the role they have now and the one they had before, when you last talked, what is still open. It
also tells you who you are losing touch with, who knows about a topic and who can introduce you to someone.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/people-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/people-light.png">
    <img width="680" src="docs/img/people-light.png" alt="The card of Giulia Conti: 58 email threads and 11 meetings, her current and previous role, and one open promise" />
  </picture>
  <br><sub><b>Ruoli nel tempo</b>: roles over time, each with its source. <b>Promesse aperte</b>: open promises.</sub>
</p>

### See what is waiting for you

Tasks from your task manager and from SBK, in one list, with the ones that need you on top. Open one to read what it is
for, how it is being done and where it stands.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/tasks-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/tasks-light.png">
    <img width="680" src="docs/img/tasks-light.png" alt="The task list: five tasks waiting for you, three of them due today" />
  </picture>
  <br><sub><b>Aspettano te</b>: waiting for you. <b>Scade oggi</b>: due today.</sub>
</p>

### Ask, and see where the answer comes from

Ask about a deal, a person or a decision. The answer lists the emails and calls it was found in. With
[the brain](#how-it-works) on, the chat also takes orders, such as preparing a reply.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/chat-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/chat-light.png">
    <img width="680" src="docs/img/chat-light.png" alt="The chat: the question is what was agreed with Acme on the pilot, the answer comes with an email and a call as sources" />
  </picture>
</p>

## Get started

### Option 1: look around in one minute

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to `npm install` and no account to connect.

```sh
git clone https://github.com/pasqualef-web/sbk-assistant.git
cd sbk-assistant
node avvia.mjs --apri
```

The panel opens at `http://127.0.0.1:4990` in **example mode**, with invented people and a stand-in for SBK. The first
time, two screens stand between you and the page at the top of this README:

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/img/start-1-dark.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/img/start-1-light.png">
        <img src="docs/img/start-1-light.png" alt="The welcome screen, with the Avanti button" />
      </picture><br>
      <b>1.</b> Click <b>Avanti</b> ("Next"), then <b>Comincia</b> ("Start").
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/img/start-2-dark.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/img/start-2-light.png">
        <img src="docs/img/start-2-light.png" alt="The empty home page, with the button that fills it with four tiles" />
      </picture><br>
      <b>2.</b> Click <b>Parti da una proposta</b> ("Start from a suggestion"), then <b>Fatto</b> ("Done").
    </td>
  </tr>
</table>

Then look around: **Da rispondere** has the drafts, **Persone** the people, **Task** the tasks. In the chat, try
`What did we agree with Acme on the pilot?` or `chi sa cosa su Globex` ("who knows what about Globex").

The same memory answers from a second terminal, in the same folder:

```console
$ node jarvis.mjs cerca "payment terms Globex"
Giulia's markup leaves two points open: payment terms at net 60 instead of net 30,
and a 5% cap on the price increase at each renewal. She raised the same two points
on Monday's call

Fonti:
- email · 2026-12-16 · Term sheet markup
- recording · 2026-12-14 · Globex terms call
```

To stop everything, run `node ferma.mjs`.

### Option 2: use it on your real work

You also need [Claude Code](https://docs.anthropic.com/en/docs/claude-code), installed and logged in.

1. Check what your computer has. This command installs nothing:

   ```sh
   sh installa.sh
   ```

   On Windows: `powershell -ExecutionPolicy Bypass -File installa.ps1`

2. Create your configuration:

   ```sh
   node jarvis.mjs installa --nome "Your Name" --crea
   ```

3. Open `config.vero.json` and choose your Claude Code connectors, your task manager (`taskManager.connettore`) and
   the folders the assistant must never touch. Git ignores this file.

4. Start the panel, the rounds and the brain on your real sources:

   ```sh
   node avvia.mjs --vero
   ```

The brain runs in that terminal: the first time, type `/mcp` there to log in to your connectors. The panel is at
`http://127.0.0.1:4991`. To stop everything: `node ferma.mjs --vero`.

### Option 3: build the app

On a Mac you get a `.dmg` with everything inside, SBK included on Apple Silicon.

```sh
sh mac/costruisci.sh            # Apple Silicon, with SBK bundled
sh mac/costruisci.sh --intel    # Intel, without SBK
```

<details>
<summary><b>What the build needs and what you get</b></summary>

<br>

You need Apple's Command Line Tools (`xcode-select --install`), and [uv](https://docs.astral.sh/uv/) to bundle SBK. The
app runs on macOS 13.5 or newer. The first build downloads Node, Python and the Python packages, then keeps them in
`mac/cache`.

The script builds only from a clean commit. Every download is pinned (versions, SHA-256 checksums, the SBK commit), and
Node is used only if the Node.js Foundation signed it. You get `mac/build/Assistente-AI-<version>-<commit>.dmg` with its
`.sha256`. The package installs for the current user only, without admin rights, in
`~/Applications/Assistente AI.app`. Add `--prova` for a test copy with its own name, port and data folder.

The Windows installer is in `windows/`: the [developer diary](docs/diario-sviluppo.md) explains how to build it.

</details>

## How it works

```mermaid
flowchart LR
    S["<b>Your sources</b><br/>chat · mail · calendar<br/>tasks · code"] --> A["<b>SBK Assistant</b><br/>panel and rounds<br/>on your computer"]
    M["<b>SBK</b><br/>memory of people"] <--> A
    A <--> B["<b>The brain</b><br/>your Claude Code session"]
    A --> Y["<b>You</b><br/>decide and send"]
```

- **The assistant** is the panel in your browser plus a round every few minutes: it updates the page, prepares what is
  next and, every 15 minutes during the working hours you set, has your sources read again. It is plain Node.js, with no
  npm dependencies, and the panel listens only on `127.0.0.1`.
- **[SBK](https://github.com/BhblastedIT/sbk), Super Brain Kernel,** is the memory: who your people are, what you said to
  each other, what is still open.
- **The brain** is a Claude Code session on your own account. It follows what you write in the chat and prepares
  briefs and drafts. Every tool it wants to use goes through [the brakes](#the-brakes) first.

## The brakes

An assistant that can read your mail should not be trusted on its word. Every tool call of the brain goes through a hook
([`cervello/ganci/freno.mjs`](cervello/ganci/freno.mjs)) that decides **before** the tool runs. At startup the brain
tries a harmless command that the hook must deny: until that check passes, the assistant does not ask the brain to read
your sources.

| | Brakes on (default) | Brakes off (your choice) |
|---|---|---|
| **Reading** | only the connectors you chose, and its own files | everything Claude Code can reach, keys and `.env` files included |
| **Writing to your tools** | denied. You can allow drafts and updates to your own tasks | allowed |
| **Sending** | you send. On a Mac you can turn on automatic sending, channel by channel: only to colleagues, after a delay in which you can cancel, up to a daily cap | allowed, without asking |
| **Files and commands** | off until you pick the folders. Deleting, `git push` and network writes ask you first | allowed |

With your real data, you switch them in the panel, on the **Cosa può fare** ("What it can do") page. The assistant has no
command to turn the brakes off, and while they are on the hook keeps it away from the panel and from the file where your
choice is stored.

<details>
<summary><b>The brakes in detail</b></summary>

<br>

**Where the default comes from.** Every new installation starts with the brakes on: the Mac app, the Windows installer
and a fresh copy run from source. The choice is written once, when the data folder is created (`permessi.json`), and
from then on only you change it. A data folder created by a version older than this default keeps the brakes off until
you change them.

**Brakes on.** Only the read tools of the connectors you chose pass, plus the assistant's own commands. Three switches,
all off at first, each add one capability: working on files and programs in folders you choose, preparing drafts inside
your tools, updating your own tasks. Chrome stays off.

**Where the hook is not enough.** The hook reads the command, not what a program does once it runs. On the Mac, with your
real data, every command that is not the assistant's own also runs in a system sandbox (`sandbox-exec`), which keeps it
out of the assistant, the panel and Claude's folders, and out of your keychain unless you confirmed that command. Windows
has no such sandbox yet: there, open only folders with code you trust.

**Automatic sending.** By default ("Manuale") you send every draft yourself. With "Automatico", on the Mac only, the hook
checks every send against the queue you see in the panel. Colleagues are the email domains you list and, on Slack, the
members of your workspace or the conversations you pick: without a Slack key the assistant cannot check who is in them.

**Brakes off.** The hook allows everything the brain asks for. What is left are the brain's own rules
([`cervello/CLAUDE.md`](cervello/CLAUDE.md)): it asks in the chat before doing something that cannot be undone and that
you did not ask for. In the installed app it can also work in your Chrome, through the Claude in Chrome extension. The
same rules forbid typing passwords, verification codes and card details. To keep Chrome off, set
`"cervello": { "chrome": false }`.

The switch takes effect in the hook right away. Restart the brain so that its session settings, and Chrome, follow.

</details>

## Your data stays with you

- **No server of ours.** There is no SBK Assistant cloud and no account to create with us. The assistant writes in its
  own data folder: `dati/` or `dati-vero/` from source, `~/Library/Application Support/Assistente AI` for the Mac app.
- **What goes to Claude.** What the brain reads passes through Claude, on your account, as in any Claude Code session.
- **What it keeps of your messages.** The history of your contacts holds who, when, where and the subject, never the
  text. For a message that is waiting for your reply it keeps a short excerpt, up to 600 characters, next to the draft.
  Drafts, briefs and your chat with the assistant are saved in the same folder. If you let it learn how you write, it
  reads some of the messages you sent and does not store them.
- **What it can read.** Your Claude Code connectors (Slack, Gmail, Google Calendar, your task manager) and, if you connect
  them yourself: Slack with a read-only token, mail headers over IMAP, a calendar's private iCal address, GitHub,
  Sentry, PostHog, Clarity and CloudWatch with read-only keys, a PostgreSQL database in read-only mode.
- **Where your keys are.** In the data folder. On the Mac they are plain text readable only by your user (mode 600), not
  in the Keychain. On Windows they are encrypted for your user.

## Part of something bigger

| Project | What it is |
|---|---|
| **[SBK](https://github.com/BhblastedIT/sbk)** | The second brain underneath: your sources in, knowledge out. It works on its own too. |
| **SBK Assistant** | This repository: the assistant that acts on that memory. |
| **[BH Blasted open source](https://www.bhblasted.com/open-source)** | The tools we build for ourselves, opened when they are ready. |

SBK Assistant is built by [BH Blasted](https://www.bhblasted.com), a tech company based in Italy. We use it ourselves.

## Known limits

We would rather tell you here than have you find out later.

- **It is young.** The interface, the code comments and the detailed docs are in Italian, and the app installs as
  "Assistente AI" ("AI assistant").
- **The Mac app is not notarized by Apple yet.** The first time, Gatekeeper blocks it: open it from System Settings →
  Privacy & Security → "Open Anyway". Check the `.dmg` against its SHA-256 first.
- **The Intel build** is built but not tested.
- **From source, on Windows and on Intel Macs** SBK is optional and you connect it yourself. Without it you
  do not get the network of people or the warnings about who you are losing touch with.
- **In the installed app** the rounds read who wrote to you and when, not the text. You see who is waiting, and the reply
  is drafted when you ask for it in the chat.
- **Your task manager connector** must offer tools with these names: `list_tasks`, `get_task`, `config`, `team_workload`
  and `list_releases` to read, `create_task` and `update_task` to write.
- **The Mac app has no uninstaller:** remove the app and its data folder by hand.

## Documentation

- [Developer diary](docs/diario-sviluppo.md), in Italian: every feature, the installers, the configuration and the tests.
  When the app points you to the docs, it means its sections.
- [Data contracts](docs/CONTRATTO.md) and [the contract with SBK](docs/CONTRATTO-SBK.md), in Italian.
- [Third-party notices](THIRD_PARTY_NOTICES.md): what the builds download, and under which licenses.

## Contributing

Issues and pull requests are welcome, in English or Italian. Start from [CONTRIBUTING.md](CONTRIBUTING.md), and run the
tests before you send a change:

```sh
node --test "prove/*.test.mjs"
```

They use temporary folders, a fake SBK, a fake Claude Code and fake connectors, so they never touch your accounts. On a
busy machine a test can time out: run it again before blaming the code.

Found a way around the brakes? Please don't open a public issue: follow [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), Copyright (c) 2026 Bhblasted. SBK is a separate project with its own MIT license. The BH Blasted name and
logo are not covered by the MIT license.

<br />
<p align="center">
  <a href="https://www.bhblasted.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="docs/img/logo-light.svg">
      <img src="docs/img/logo-light.svg" height="24" alt="BH Blasted" />
    </picture>
  </a>
</p>
