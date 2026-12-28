# Developing and running Coracle

## Developing

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r api/requirements-dev.txt
pre-commit install          # hooks on every commit
direnv allow                # optional: .envrc activates .venv whenever you cd in

cd api && python -m pytest && mypy app && cd ..
cd web && nvm use && npm ci && npm test       # every typed drill, run for real
npm run dev    # http://localhost:5173, hot reload, /api proxied to :8000
```

With `docker compose up`, the API reloads when you save a file in `api/app/`.

## Layout

```
api/            FastAPI app (app/) and tests (tests/)
web/            React app (src/), public pages (site/), tests (tests/), Caddyfile, Dockerfile
rive/           the optional animated boat
compose.yaml    the stack; compose.override.yaml adds dev ports; compose.tailnet.yaml adds Tailscale
scripts/        backup.sh (Postgres dump + .env, gpg-encrypted)
docs/           this page, deploying on Railway, and architecture decision records
```

## Decks

The library is Markdown in `api/app/library/`: a `## Section` becomes the topic, and

```markdown
**The question?** The answer, over as many lines as you like.

**Count the ERROR lines in `app.log`** Why this works.
run$ grep -c ERROR app.log

**List pods in every namespace** Why this works.
$ kubectl get pods -A
```

`run$` lines are run and judged by their result. `$` lines are compared as text. After changing a file,
press **Update** in the Library: your progress stays, and so do cards you edited yourself. The same
format works for **Import a file** on any deck.

## The public pages

The front page, the page for each deck, `/privacy` and the 404 page are in `web/site/`. The build turns them
into plain HTML, so they work without JavaScript; the app itself is at `/app`. `npm run dev` serves both.

- **After changing a deck**, run `npm run samples` in `web/`. The pages show some of its cards, from a copy
  in `site/samples.json`, and `npm test` fails if the copy is out of date.
- **A new deck** needs an entry in `site/decks.ts`: its address, and the words people search for.
- **A new address for the site** goes in `site/url.ts`. Links for search engines and link previews use it.

## Levels and master exams

A library card ends with its level and the exam objective it belongs to:

```
level: 2, CKA: Troubleshooting
```

The names of a deck's three levels are in its `levels:` line. Its master exam's questions are in
`api/app/library/exams/<deck>.md`; `api/app/exams.py` explains the format.

## Admin

```bash
docker compose exec api python -m app.cli reset-password their-username
docker compose exec api python -m app.cli set-plan their-username pro     # commercial edition only
```

## Run it on a Tailscale network

Put a Tailscale auth key in `.env` as `TS_AUTHKEY` first.

```bash
docker compose -f compose.yaml -f compose.tailnet.yaml build
docker compose -f compose.yaml -f compose.tailnet.yaml up -d
```

## Backups

`./scripts/backup.sh` writes `backups/coracle-<time>.tar.gz.gpg`, encrypted to the
`BACKUP_KEY` public key. Copy it off the machine and test a restore now and then.
