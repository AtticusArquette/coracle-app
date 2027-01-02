# Coracle

**Free flashcards for DevOps, with answers you type into a Bash shell in your browser.**

Study a little each day, and each card comes back just before you'd forget it. The decks are about
running things for real: what a tool is for, what breaks, and what to check first.

**[Open Coracle](https://coracleflashcardapp.online)**: free, and no email address needed. There is
room for 250 people for now.

No account? Press **Try it now** and everything is open to you, but your progress goes when you close
the tab. Make an account before then and you keep it. There is also a link straight to
[the terminal](https://coracleflashcardapp.online/app#/terminal).

[![Watch the two-minute video](docs/images/video.jpg)](https://www.youtube.com/watch?v=cOYcOjj4mcs)

![The harbour: today's cards, your streak and your decks](docs/images/harbour.png)

## What's in it

- **12 decks:** Bash, Python, Go, Docker, Kubernetes, GitOps, Argo, Terraform, Prometheus and three
  for AWS. The live site has a 13th, if you can find the key
- **Three levels in each**, graded against published exam objectives where an exam exists (CKA, LFCS,
  Terraform Associate, CGOA, CAPA, AWS and others)
- **Typed answers:** Bash commands really run, and are judged by what they do
- **A practice terminal** with jobs to solve. Bash is real; Docker, Kubernetes, Terraform and AWS are
  safe imitations that remember what you did, so there is nothing to install and nothing to pay for
- **A timed master exam** for every deck, and a badge from the crew when you pass
- **Your own decks:** write cards, or import them from Markdown or CSV
- **English and 简体中文**: switch at the top of the front page
- **No email address needed**, no adverts and no tracking. Download everything, or delete your
  account, from Settings

| The library | The terminal |
| --- | --- |
| ![Decks in the library, with their levels](docs/images/library.png) | ![The practice terminal running Bash](docs/images/terminal.png) |

## Help build it

I'd love your help, whether that's a card that needs correcting, a new deck, a terminal job or some code.
You don't have to be an expert. [How to join in](CONTRIBUTING.md) has everything you need.

## Get in touch

- **Found a bug?** [Report it here](https://github.com/AtticusArquette/coracle-feedback/issues/new?template=bug.yml).
- **Private commissions:** I take them. Contact me through
  [my GitHub profile](https://github.com/AtticusArquette).
- **More like this:** I post DevOps and home lab videos on [YouTube](https://www.youtube.com/@AtticusArquette).
- **Coracle helped you?** You can [buy me a coffee](https://ko-fi.com/nepenthefox).

## How it's built

| Part | Tech |
| --- | --- |
| API | Python 3.14, FastAPI, SQLModel, Postgres 17, Argon2 and JWT |
| Web | React 19 and TypeScript, built with Vite, served by Caddy |
| Scheduling | FSRS or SM-2, your choice |
| Bash in the browser | just-bash |
| Run | Docker Compose, or Railway |
| Quality | pytest, mypy (strict), ruff, gitleaks, and CI with every action pinned by commit |
| Metrics | Prometheus: requests, errors and duration per route, reviews by grade, cards due |
| Claude | An MCP server, so Claude can add cards and quiz you |

## Run your own

You need Docker and Git.

```bash
git clone https://github.com/AtticusArquette/coracle-app.git && cd coracle-app
cp .env.example .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^SECRET_KEY=.*/SECRET_KEY=$(openssl rand -hex 32)/" .env
docker compose up --build -d
docker compose ps          # all three healthy after about 30 seconds
```

Open http://localhost:8090, make an account and choose your decks. The API's own docs are at
http://localhost:8000/api/docs. When you upgrade, the database is brought up to date as the API starts.

To connect Claude Code, press **Make a key** in Settings and run the command it shows:

```bash
claude mcp add --transport http coracle http://localhost:8090/mcp --header "Authorization: Bearer <key>"
```

## More

- [Developing, writing decks, admin and backups](docs/development.md)
- [Putting it on the internet with Railway](docs/deploy-railway.md)
- [Why it's built this way](docs/decisions)
- [What changed in each version](CHANGELOG.md)

## Licence

[MIT](LICENSE): use it, change it and share it, as long as you keep the copyright notice.
