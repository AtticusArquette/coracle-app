# 0002: Schedulers, typed cards and editions

Date: 25 Dec 2026. Status: accepted.

## Decisions

- **Two schedulers behind one interface.** SM-2, written here, and FSRS, from the `fsrs` package.
  Both take a `Memory` and a grade and return a new `Memory`. FSRS is the default; SM-2 is what
  the Free plan will get.
- **Typed cards run in the browser.** `just-bash`, a Bash interpreter in TypeScript, over files in
  memory. A drill is judged by its result (output and files), so any command that works passes.
  Commands that can't run there (`kubectl`, `terraform`, PromQL) are compared as text.
- **`EDITION` decides about limits.** `personal`: everyone is Pro. `commercial`: accounts start on
  Free, with limits. The rules stay in `app/plans.py`, and the tests run them in both.
- **The library is Markdown in the repo** (`api/app/library/`), in a format that is easy to
  read and write by hand. Installing again updates cards, keeps progress, and never overwrites a
  card you edited.
- **Migrations run when the API starts**, under a Postgres lock so two copies can't collide.

## Why not

- *Run typed commands on the server?* It would mean giving users a shell on my machine. In the
  browser, the worst they can do is break their own tab.
- *A container per user?* Real `kubectl`, but slow, costly, and a security project of its own.
- *Stripe now?* Nothing is for sale yet. `user.plan` is where its webhook will plug in.

## Consequences

- just-bash isn't GNU Bash: a few options are missing (`cp -a`). `npm test` runs every drill in it,
  so a drill it can't do is caught before it ships.
- The interpreter is 1.3 MB (366 kB compressed), loaded only when a terminal opens.
