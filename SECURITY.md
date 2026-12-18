# Security

## Reporting a vulnerability

Please don't open a public issue for a security problem. Use GitHub's private vulnerability reporting on this
repository ("Security" tab → "Report a vulnerability"). Include what is affected, how to reproduce it and what an
attacker could do. You will get an answer as soon as possible. Please give us reasonable time to fix the problem
before you disclose it.

## What counts

The most important protections are:

- the panel listens only on `127.0.0.1`, accepts only its exact host and same-origin requests, and its API needs the
  token of its data folder;
- the hook that judges every tool call of the brain (`brain/.claude/hooks/brake.mjs`) and the sandbox on macOS, when the
  brakes are on;
- credentials of connected sources are stored only in the data folder, go only to the service they belong to, and never
  appear in pages, errors or logs;
- the build pins and verifies everything it downloads.

A way around any of these is a vulnerability. So is a way for text the assistant reads (a message, an email, a web
page) to make the brain do something you didn't ask for while the brakes are on.

## Not a vulnerability

- With the brakes off, the brain can do whatever Claude Code can do. That is the documented behavior: the brakes are
  on by default in a new installation, and turning them off is your choice.
- The Mac app has only an ad-hoc signature and is not notarized (a known limit, see the README).
- On the Mac, connected credentials are stored as plain text with mode 600 in the data folder (a known limit).
