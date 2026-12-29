# Help build Coracle

Thank you for looking. You don't need to be an expert, or to write code: if you've just learned
something, you know best what was confusing about it.

## Ways to help

- **Fix a card.** Wrong, out of date, or hard to follow? The decks are Markdown files in
  [`api/app/library`](api/app/library), and you can edit them on GitHub without installing anything.
- **Write a deck** for a tool you know well. Open an issue first, so that we can agree what goes in it.
- **Add a terminal job** based on something that really broke. They're in
  [`web/src/practice/jobs.ts`](web/src/practice/jobs.ts).
- **Improve the code.** Python and FastAPI in `api/`, React and TypeScript in `web/`.
- **Tell me what's broken.** [Report a bug](https://github.com/AtticusArquette/coracle-feedback/issues/new?template=bug.yml),
  even if you can't fix it.

For anything bigger than a small fix, please open an issue before you start. I'd hate you to spend a
weekend on something that doesn't fit.

## Making a change

1. Fork the repository, and make a branch.
2. Make one change. Two small pull requests are easier to say yes to than one big one.
3. Run the checks below, if you've changed more than some words.
4. Open a pull request that says what was wrong and how you checked that it's right.

```bash
cd api && python -m pytest && mypy app && cd ..
cd web && npm test && npm run build && cd ..
```

[Developing and running Coracle](docs/development.md) explains how to set it up, and the format of the decks.

## What makes a good card

- **One idea.** If the answer has an "also", it's probably two cards.
- **About running things for real:** what a tool is for, what breaks, what to check first.
- **Your own words.** Please don't copy from courses, books, documentation or real exam papers.
- **Checked.** Run the command, or link to the documentation in your pull request.
- **A level**, on its last line, such as `level: 2, CKA: Troubleshooting`.

After changing a deck, run `npm run samples` in `web/`, because the public pages show some of its cards. If you
edited it on GitHub, leave that to me.

## The Chinese, and other languages

Coracle is in English and Simplified Chinese, and corrections from people who read Chinese every day are very
welcome. The Chinese is in `web/src/zh/`: `words.ts` for the app, `cards.json` for the decks and `exams.json` for
the master exams. Each entry is the English, then the Chinese. Keep `{names}`, `<tags>` and anything in backticks as
they are.

You don't have to translate a card you add or change: the English shows until somebody does. `npm run translations`
in `web/` lists what is missing. For another language, open an issue first.

## What happens next

I look at every pull request myself, so it can take a few days. Once yours is
merged, it goes live with the next release, and your name stays on the commit.

Be kind to each other. Everyone here is learning something. Contributions are under the [MIT licence](LICENSE).
