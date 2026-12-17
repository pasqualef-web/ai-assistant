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
<h1 align="center">AI Assistant by BH Blasted</h1>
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

AI Assistant is an open-source work assistant that runs on your own computer. You connect the sources you work with:
Slack, mail, calendar, task manager, GitHub, a database, your work tools. Through the day it reads them and gets ready
what you are about to need: the brief for the next meeting, the reply someone is waiting for, the decision only you can
take.

Most assistants wait for a prompt. This one starts from your day. It builds its own memory of the people you work with
from those sources, and keeps it on your computer. It thinks with
[Claude Code](https://docs.anthropic.com/en/docs/claude-code), on your own account.

It is careful by design: **in a new installation it reads, it prepares, and you are the one who sends.**
[Try it in one minute →](#get-started)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/today-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/img/today-light.png">
  <img src="docs/img/today-light.png" alt="The Today page: the next meeting, with its brief ready, a question waiting for a yes or a no, and the chat" />
</picture>

<p align="center"><sub>The <b>Today</b> page. Every screenshot is the real app, with invented people.</sub></p>

## What it does

### Walk into a meeting already briefed

Half an hour before it starts, the brief is ready: who will be there, when you last talked, what you promised each other
and what is still open, with the email or the call it comes from.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/brief-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/brief-light.png">
    <img width="680" src="docs/img/brief-light.png" alt="The brief of a call that is about to start: two people, one open promise each, and the two points still open with their sources" />
  </picture>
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
</p>

### Remember everyone you work with

One card per person: their role, when you last talked, what is still open between you. Ask who knows about a topic and
it looks at who was in the meetings and the messages about it. The memory comes from the sources you connect: you can
see what it learned and delete it, one person at a time or everything.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/people-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/people-light.png">
    <img width="680" src="docs/img/people-light.png" alt="The card of Giulia Conti: her role, when you last talked, and one open promise" />
  </picture>
</p>

### See what is waiting for you

The tasks of your task manager in one list, with the ones that need you on top. Open one to read what it is for, how it
is being done and where it stands.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/tasks-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/tasks-light.png">
    <img width="680" src="docs/img/tasks-light.png" alt="The task list: the tasks waiting for you on top, then the others" />
  </picture>
</p>

### Ask, and see where the answer comes from

Ask about a deal, a person or a decision. The answer comes with the place it was found in: a document, a card, a task, an
earlier chat. With [the brain](#how-it-works) on, it also looks in your connected sources, and the chat takes orders,
such as preparing a reply.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/chat-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/chat-light.png">
    <img width="680" src="docs/img/chat-light.png" alt="The chat: the question is what was agreed with Acme on the pilot, the answer comes with its sources" />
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

The panel opens at `http://127.0.0.1:4990` in **example mode**, with invented people and companies. The first time, two
screens stand between you and the page at the top of this README:

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/img/start-1-dark.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/img/start-1-light.png">
        <img src="docs/img/start-1-light.png" alt="The welcome screen, with the Next button" />
      </picture><br>
      <b>1.</b> Click <b>Next</b>, then <b>Start</b>.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/img/start-2-dark.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/img/start-2-light.png">
        <img src="docs/img/start-2-light.png" alt="The empty home page, with the button that fills it with four tiles" />
      </picture><br>
      <b>2.</b> Click <b>Start from a suggestion</b>, then <b>Done</b>.
    </td>
  </tr>
</table>

Then look around: **Replies** has the drafts, **People** the people, **Tasks** the tasks. In the chat, try
`What did we agree with Acme on the pilot?` or `who knows about Globex`. The brain is off here, so the chat answers with
what is already on your computer: the cards, who knows about what, the summary of the day and a search. For the rest it
tells you that it needs the brain.

The panel speaks English or Italian. For Italian, set `"lingua": "it"` in the configuration: copy `config.esempio.json`
to `config.json` here, or edit `config.vero.json` with your real data.

You can ask from a second terminal too, in the same folder:

```console
$ node jarvis.mjs persona "Giulia Conti"
Giulia Conti · Globex
giulia.conti@globex.example
Ultimo contatto: 2026-12-16 (ieri)

Ruoli nel tempo:
- Head of Partnerships · Globex

Promesse aperte:
- Answer on the two open points of the term sheet, before the call (entro il 2026-12-17)
```

That is the start of the card: the latest contacts and the notes follow. The labels of the terminal commands are in
Italian.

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

3. Open `config.vero.json` and write which of your Claude Code connectors to read (`fonti.connettori`), your task
   manager (`taskManager.connettore`) and the folders the assistant must never touch (`protetti.cartelle`). Git ignores
   this file.

4. Start the panel, the rounds and the brain on your real sources:

   ```sh
   node avvia.mjs --vero
   ```

The brain runs in that terminal: the first time, type `/mcp` there to log in to your connectors. The panel is at
`http://127.0.0.1:4991`, and its **Today** page lists the steps that are left, such as reading the past weeks so that it
knows the people you work with. To stop everything: `node ferma.mjs --vero`.

### Option 3: build the app

The app carries its own Node and needs nothing from this repository. You still need Claude Code on your account.

```sh
sh mac/costruisci.sh            # on a Mac with Apple Silicon: a .dmg
sh mac/costruisci.sh --intel    # the same for a Mac with an Intel processor
```

On Windows: `powershell -ExecutionPolicy Bypass -File windows\costruisci.ps1`

<details>
<summary><b>What the build needs and what you get</b></summary>

<br>

Both scripts build only from a clean commit. Every download is pinned (version and SHA-256 checksum) and is used only if
its publisher signed it. The packages install for the current user only, without admin rights. Both take an option for a
test copy with its own name, port and data folder: `--prova` on the Mac, `-Prova` on Windows.

**Mac.** You need Apple's Command Line Tools (`xcode-select --install`). The first build downloads Node, then keeps it in
`mac/cache`. You get `mac/build/Assistente-AI-<version>-<commit>.dmg` with its `.sha256`. It runs on macOS 13.5 or newer
and installs in `~/Applications/Assistente AI.app`.

**Windows.** You need [Inno Setup 6](https://jrsoftware.org/isinfo.php). The first build downloads Node and WebView2,
then keeps them in `windows\cache`. You get `windows\build\Assistente-AI-Setup-<version>.exe` with its `.sha256`. It
installs in `%LOCALAPPDATA%\Programs\Assistente AI`.

The [guide](docs/GUIDA.md) has the details, in Italian.

</details>

## How it works

```mermaid
flowchart LR
    S["<b>Your sources</b><br/>chat · mail · calendar<br/>tasks · code · data"] --> A["<b>AI Assistant</b><br/>panel and rounds<br/>on your computer"]
    M["<b>The memory</b><br/>who, when, about what<br/>files on your computer"] <--> A
    A <--> B["<b>The brain</b><br/>your Claude Code session"]
    A --> Y["<b>You</b><br/>decide and send"]
```

- **The assistant** is the panel in your browser plus a round every few minutes: it updates the page, prepares what is
  next and, every 15 minutes during the working hours you set, has your sources read again. It is plain Node.js, with no
  npm dependencies, and the panel listens only on `127.0.0.1`.
- **The memory** is made of plain files in the assistant's data folder: the contacts it found in your sources (who, when
  and the subject), the cards of people, the tasks, your chat and the documents you bring in. The **Your memory** page
  shows the people and the topics it learned, and removes the ones you don't want it to keep.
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

With your real data, you switch them in the panel, on the **What it can do** page. The assistant has no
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

**Automatic sending.** By default ("Manual") you send every draft yourself. With "Automatic", on the Mac only, the hook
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

- **No server of ours.** There is no cloud behind this project and no account to create with us. The assistant writes in
  its own data folder: `dati/` or `dati-vero/` from source, `~/Library/Application Support/Assistente AI` for the Mac
  app, `%LOCALAPPDATA%\Assistente AI` for the Windows one.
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

This is one of the tools that [BH Blasted](https://www.bhblasted.com), a tech company based in Italy, builds for itself
and opens when they are ready. We use it ourselves. The others are on our
[open source page](https://www.bhblasted.com/open-source).

## Known limits

We would rather tell you here than have you find out later.

- **It is young.** The panel is in English, but some error messages, the terminal commands, the code comments and the
  detailed docs are still in Italian, and the app installs in Italian, as "Assistente AI" ("AI assistant").
- **The Mac app is not notarized by Apple yet.** The first time, Gatekeeper blocks it: open it from System Settings →
  Privacy & Security → "Open Anyway". Check the `.dmg` against its SHA-256 first.
- **The Intel build** is built but not tested.
- **The search compares words, not meanings.** It understands plurals and accents, but a question asked with other words
  than the ones in your documents can come back empty. With the brain on, it also looks in your sources.
- **In the installed app** the rounds read who wrote to you and when, not the text. You see who is waiting, and the reply
  is drafted when you ask for it in the chat.
- **Your task manager connector** must offer tools with these names: `list_tasks`, `get_task`, `config`, `team_workload`
  and `list_releases` to read, `create_task` and `update_task` to write.
- **The Mac app has no uninstaller:** remove the app and its data folder by hand.

## Documentation

- [Guide](docs/GUIDA.md), in Italian: every feature, the sources, the configuration, the installers and the tests. When
  the app points you to the docs, it means its sections.
- [Data contracts](docs/CONTRATTO.md), in Italian: the files, the orders and what the panel and the round say to each
  other.
- [Third-party notices](THIRD_PARTY_NOTICES.md): what the builds download, and under which licenses.

## Contributing

Issues and pull requests are welcome, in English or Italian. Start from [CONTRIBUTING.md](CONTRIBUTING.md), and run the
tests before you send a change:

```sh
node --test "prove/*.test.mjs"
```

They use temporary folders, a fake Claude Code and fake connectors, so they never touch your accounts. On a busy machine
a test can time out: run it again before blaming the code.

Found a way around the brakes? Please don't open a public issue: follow [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The BH Blasted name and logo are not covered by the MIT license.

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
