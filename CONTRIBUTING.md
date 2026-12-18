# Contributing

Thanks for your interest in AI Assistant by BH Blasted. The project is young, so please open an issue to discuss a
change before you send a large pull request. It is released under the [MIT license](LICENSE): by sending a pull request
you agree that your contribution is released under the same license.

## Before you start

- Node.js 22 or newer. There are no npm dependencies: please don't add any without discussing it first.
- The code, the comments and the detailed docs are in Italian. So are the texts of the panel, which a separate layer
  translates into English. Keep new text in Italian so the project stays consistent, and add the English of every new
  panel sentence to `panel/public/language-en.js`, in `FRASI` if it never changes or in `MODELLI` if a part of it
  does. `test/language.test.mjs` fails if a page of the example mode still shows Italian. What people wrote is never
  translated: the element that shows it needs `translate="no"`.
- Issues and pull requests can be in English or Italian.
- Read [docs/GUIDE.md](docs/GUIDE.md) for how things work, and [docs/CONTRACT.md](docs/CONTRACT.md) for the data
  formats.

## Making a change

1. Work on a branch, one topic per pull request.
2. Add or update tests in `test/` for what you change. Tests must not touch the network, real accounts, real
   browsers or anything outside their temporary folder: use the fakes in `test/fakes/`.
3. Run the whole suite and make it pass:

   ```sh
   node --test "test/*.test.mjs"
   ```

   On a busy machine a test can time out: run it again before assuming the code is wrong. macOS is the reference. The
   tests of the system sandbox and of the Swift app are skipped elsewhere, and on Windows some tests that expect a Mac
   fail: compare with the result you had before your change.
4. Don't weaken the brakes (`brain/.claude/hooks/brake.mjs`, `lib/brake.mjs`, `lib/permissions.mjs`) or change their defaults
   in a pull request about something else. Changes there need their own pull request and their own tests.
5. The name of the project is written once for the code, in `lib/name.mjs`. `test/name.test.mjs` says which documents
   repeat it.
6. Never commit real data: keys, tokens, real names, email addresses, personal paths. Use invented people and `.example`
   domains. Before each release the maintainers also check every file for real names.

## Reporting bugs

Open an issue with what you did, what you expected and what happened, plus your OS and Node version. Remove
personal data from logs before you paste them. For security problems, follow [SECURITY.md](SECURITY.md) instead.
