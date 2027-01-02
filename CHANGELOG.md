# Changelog

## 1.15.2 (2 Jan 2027)

- The README says there is room for 250 people, to match the live site

## 1.15.1 (29 Dec 2026)

- The `www` address sends you to the one without it

## 1.15.0 (29 Dec 2026)

- **简体中文:** Coracle is now in Simplified Chinese too: the app, all 12 decks, the master exams, the terminal
  jobs, the exam guide and the public pages. Choose **English** or **简体中文** at the top of the front page, on the
  login page, on the Harbour or in Settings. A browser set to Chinese opens the app in Chinese
- Commands, product names and exam objectives stay in English, as they are in the exams. So does what the
  terminal prints
- Your decks and progress are the same in both languages, and cards you've edited stay as you wrote them
- The public pages have their own Chinese addresses, such as `/zh/docker-flashcards`
- The privacy page says that your browser remembers your language

## 1.14.1 (28 Dec 2026)

- **Homepage:** a link back to the front page, from the app and from each deck's page
- The crew move on the front page, and react when you point at them. Try the hermit crab. They stay still if
  your device is set to reduce motion

## 1.14.0 (28 Dec 2026)

- **A front page** that says what Coracle is, with three Bash challenges you can type straight away
- **A page for every deck**, with nine of its cards to try and a list of the rest, so that people can
  find them with a search engine
- **A new address:** https://coracleflashcardapp.online. The Railway one still works, but each address keeps its
  own login, so you log in once more on the new one
- **The app is now at `/app`.** Old links, bookmarks and installed copies are sent there, and so is anyone
  who is logged in. `/?home` always shows the front page
- **Try it now** goes straight in without an account. From a deck's page, it brings that deck
- **Help build it:** a guide to contributing, and an invitation on the front page
- **About Coracle** on the front page, with my GitHub, YouTube and Ko-fi
- Addresses that don't exist say so (404) instead of opening the app
- A sitemap and `robots.txt`

## 1.13.1 (28 Dec 2026)

- **Skip login:** the warning that progress will be lost is pinned to the top of every page
- After the walkthrough, a guest lands on the Harbour

## 1.13.0 (28 Dec 2026)

- **Skip login opens everything:** decks, study, exams, badges and your own cards, not only the
  terminal. It lasts as long as the tab
- **Create an account to keep it:** the guest becomes the account, with its decks and reviews
- Guests don't count towards `MAX_ACCOUNTS`. They have limits of their own (`MAX_GUESTS`,
  `MAX_CARDS_GUEST`), and are deleted after about a day
- The database changes (migration 0005), so make a backup before you update

## 1.12.0 (28 Dec 2026)

- **Skip login** opens the practice terminal without an account. Finished jobs are lost when the tab
  closes, and it says so. Log in from the same tab and they are kept
- The login page says what Coracle is
- The Railway guide has sleeping turned off, now that strangers visit

## 1.11.0 (28 Dec 2026)

- **YouTube:** a link in the menu, on the login page and in Settings, and the video in the README
- **Shared links have a picture**, a title and a description, on LinkedIn, Discord and the like
- **direnv:** no error in a fresh clone that has no `.venv` yet

## 1.10.0 (27 Dec 2026)

- **Ready for the Microsoft Store:** the web app manifest has a full description, screenshots and
  shortcuts to Study and Terminal, and `/privacy` leads to the privacy page

## 1.9.2 (26 Dec 2026)

- **Log out** no longer drops off the bottom of the menu on shorter screens, and phones, which had no
  way to log out, have it in Settings

## 1.9.1 (26 Dec 2026)

- **MIT licence**
- A public server takes up to 50 accounts by default, not 25
- `scripts/publish.sh` makes the public copy of the code

## 1.9.0 (26 Dec 2026)

- **Captain Atticus Arquette:** a pirate badge, behind bars at the foot of the badges page. The key
  to the Hidden Booty frees him. He doesn't count towards the KubeSeal
- **A word about Ko-fi** when you log in, from the second time on. Tick "Don't show this again" to
  stop it. The count stays in your browser

## 1.8.0 (26 Dec 2026)

- **No more email addresses:** accounts have a username. Nobody is locked out: existing accounts keep
  logging in with their email address until they swap it for a username in Settings
- **Recovery codes:** given once when you make an account, for setting a new password if you forget
  yours. Each works once. Existing accounts can make one in Settings
- **Privacy page:** what is kept, where and for how long, linked from the login page and Settings
- Wording in the exam guide and the Python deck is for everyone now, not only for me

## 1.7.0 (26 Dec 2026)

- **Hidden Booty:** a locked deck. With `BOOTY_KEY` set, the Library
  shows a pirate's treasure map under a padlock until you type the key, and its exam and badge stay out of sight. A public
  server with no key doesn't show the deck at all. If you already have it, nothing is locked:
  press Update to rename your copy
- **Report a bug:** a link in the menu, on the login page and in Settings, to a public feedback repo
- **README** rewritten for people meeting Coracle for the first time; the rest is now in
  `docs/development.md`

## 1.6.0 (26 Dec 2026)

- **Compact cards on phones:** decks, levels, master exams and badges sit two to a row. In the
  Library, Show details brings back the descriptions and level names

## 1.5.0 (26 Dec 2026)

- **GitOps deck:** the principles and patterns whichever tool you use, following the GitOps
  Associate exam (CGOA), then running it for real
- **Argo deck:** Argo CD, Rollouts, Workflows and Events, following the Argo Project Associate exam
  (CAPA), then running them for a team
- Each has three levels, a master exam, a badge and a creature of its own: a sea turtle, and the
  ship Argo. Both certificates are in the exam guide

## 1.4.0 (26 Dec 2026)

- **The KubeSeal of approval:** a badge ringed with starfish, for mastering every deck
- **Progress bars** under the badges: how much of each deck you have learned
- **A note at the daily limit:** when today's new cards are done and more are waiting, the study
  screen and the harbour say so, and point to the setting that raises the limit

## 1.3.0 (26 Dec 2026)

- **Badges page**, in the menu: every badge there is, faded until you pass its master exam. The
  name shows when you point at one, and always on a touch screen

## 1.2.0 (25 Dec 2026)

- **Levels:** every library card is graded 1 to 3 and tied to a line of a real exam's published
  objectives (Linux Foundation, LPI, Python Institute, HashiCorp, AWS, Docker). Go and the
  locked deck have no exam, so they are graded by difficulty. New cards arrive level by level.
  Press Update in the Library to get the levels: your progress and your own edits stay
- **Master exams:** a timed paper for every deck, 120 new multiple-choice questions plus typed
  tasks. Pass it (75%) to earn the deck's badge, shown next to your name
- **Terminal sections:** General Bash, Docker, Kubernetes, Terraform and AWS, with 18 jobs to work
  through and one-liners people really use. The tools are practice versions, in your browser only
- **The crew:** an animated sea creature for each deck, also as Rive scenes (`rive/crew`)
- 22 new cards where a level was thin: Swarm, Kubernetes security, LFCS, AWS DevOps
- Display names, colour-graded exam guide, and a link to the author's GitHub

## 1.1.0 (25 Dec 2026)

Ready for the public internet, on Railway (`docs/deploy-railway.md`).

- On Railway these switch on by themselves: accounts only with an invite code, limits on wrong
  passwords and on requests, ceilings on accounts, decks and cards, and hidden API docs
- Browser rules (Content-Security-Policy, HSTS) and a 3 MB upload limit in Caddy
- `SLEEPS_WHEN_IDLE` lets Railway put the API to sleep; the web service waits while it wakes
- `LIBRARY_HIDDEN` leaves chosen library decks out
- The port and the API's address can be set, and `postgres://` addresses work

## 1.0.1 (25 Dec 2026)

- Ko-fi link in the menu and in Settings, and a Sponsor button for the GitHub repo

## 1.0.0 (25 Dec 2026)

The full app: roadmap versions 0.2, 0.3, 0.4, 0.7 and 0.8 together.

- **Studying:** a daily queue over all decks, four grades, undo, and a limit on new cards per day.
  FSRS or SM-2 scheduling, your choice in Settings
- **Typed cards:** answer by typing a command. Bash runs for real, in the browser, on practice files
- **Terminal:** the same Bash to play in, with history and Tab completion
- **Library:** eleven decks (Bash, Python, Go, Docker, Kubernetes, Terraform, Prometheus, three for
  AWS, and one more)
- **Exam guide:** what exists for each topic, with official links
- **Log:** streak, retention, a six-month map, a two-week forecast, and the cards that keep slipping
- **Decks:** search, topics, card editor, import and export (Markdown, CSV, Anki text), read aloud
- **Claude connector** at `/mcp`, with keys made in Settings
- **Account:** password change, download everything, delete account
- `EDITION=personal` (everything unlocked) or `commercial` (Free plan limits)
- Alembic migrations, run at start-up. A v0.1 database is upgraded in place
- Metrics: `coracle_reviews_total{grade}` and `coracle_cards_due`
- New look, a walkthrough on first login, and installable as an app over HTTPS
- An optional animated boat made with Rive (`rive/`)

## 0.1.1 (12 Dec 2026)

- `/api/docs` serves Swagger UI's files from the API itself (swagger-ui-dist 5.36.0, fetched
  from npm when the image is built) instead of cdn.jsdelivr.net, so the docs page works
  offline and on networks that can't reach the CDN. Falls back to the CDN outside Docker.
- 16 API tests

## 0.1.0 (12 Dec 2026)

First version, as Coracle (planned as "Flashcards (SRS)").

- Accounts: register, log in (Argon2 password hashes, JWT bearer tokens), `/api/auth/me`
- Decks and cards: create, list, update, delete, bulk add; owners see only their own (404 otherwise)
- Free-tier limits enforced in the API (3 decks, 100 cards per deck), tunable from `.env`; Pro has none
- `/api/healthz` (liveness), `/api/readyz` (checks the database), `/api/version`, `/metrics` (RED)
- React web app: log in or register, decks, cards
- Docker Compose stack (Postgres 17, API, Caddy), dev override, Tailscale sidecar
- CI: pre-commit hooks, full-history gitleaks, mypy + pytest, web build, images to GHCR; actions pinned by SHA
- Encrypted backup script
- 15 API tests
