# Contributing

Thanks for your interest in SBK Assistant. The project is young, so please open an issue to discuss a change before
you send a large pull request. It is released under the [MIT license](LICENSE): by sending a pull request you agree
that your contribution is released under the same license.

## Before you start

- Node.js 22 or newer. There are no npm dependencies: please don't add any without discussing it first.
- The code, the comments, the user interface and the detailed docs are in Italian. Keep new text in Italian so the
  project stays consistent. Issues and pull requests can be in English or Italian.
- Read [docs/diario-sviluppo.md](docs/diario-sviluppo.md) for how things work, and [docs/CONTRATTO.md](docs/CONTRATTO.md)
  for the data formats.

## Making a change

1. Work on a branch, one topic per pull request.
2. Add or update tests in `prove/` for what you change. Tests must not touch the network, real accounts, real
   browsers or anything outside their temporary folder: use the fakes in `prove/finti/`.
3. Run the whole suite and make it pass:

   ```sh
   node --test "prove/*.test.mjs"
   ```

   On a busy machine a test can time out: run it again before assuming the code is wrong.
4. Don't weaken the brakes (`cervello/ganci/freno.mjs`, `lib/freno.mjs`, `lib/permessi.mjs`) or change their defaults
   in a pull request about something else. Changes there need their own pull request and their own tests.
5. Never commit real data: keys, tokens, real names, email addresses, personal paths. Use invented people and `.example`
   domains. Before each release the maintainers also check every file for real names.

## Reporting bugs

Open an issue with what you did, what you expected and what happened, plus your OS and Node version. Remove
personal data from logs before you paste them. For security problems, follow [SECURITY.md](SECURITY.md) instead.
