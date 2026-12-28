# Coracle on Railway

One Railway project with three services. Only `web` can be reached from the internet.

```
browser --HTTPS--> web (Caddy: the React app) --private network--> api (FastAPI) --> Postgres
```

## Services

| | web | api | Postgres |
| --- | --- | --- | --- |
| Source | this repo, root `/web` | this repo, root `/api` | Railway's template |
| Public domain | **yes** | **no** | **no** (remove its TCP proxy) |
| Health check | `/` | `/api/readyz` | |
| Replicas | 1 | **1** (rate limits are counted in memory) | 1 |
| Sleeps when idle | no | no | no |
| Memory limit | 0.25 GB | 0.5 GB | 0.5 GB |

Both build from the Dockerfile in their root folder. Migrations run when the API starts.

## Variables

**api**

| Name | Value |
| --- | --- |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (the private address) |
| `SECRET_KEY` | `openssl rand -hex 32`. Changing it logs everyone out |
| `SIGNUPS_OPEN` | `true` lets anyone make an account |
| `SIGNUP_CODE` | Instead of that, for people you choose: `openssl rand -hex 12`. With a code set, everyone needs it |
| `BOOTY_KEY` | `openssl rand -hex 12`. Opens the Hidden Booty deck in the Library. Empty means nobody sees it |
| `SLEEPS_WHEN_IDLE` | `false`, or `true` if you let the API sleep |
| `EDITION` | `personal` |

**web**

| Name | Value |
| --- | --- |
| `API_UPSTREAM` | `api.railway.internal:8000` |

Type the secrets into Railway yourself; they never go in git or in a chat.

## What protects it

Railway sets `RAILWAY_ENVIRONMENT_NAME` in every container, and that switches these on
(`api/app/guardrails.py`):

- Nobody can make an account until you set `SIGNUPS_OPEN` or `SIGNUP_CODE`, and there can be at most
  50 accounts (`MAX_ACCOUNTS`)
- With `SIGNUPS_OPEN`, people can also skip login: at most 100 guests at a time (`MAX_GUESTS`), 10 an
  hour from one address, with 1,500 cards each (`MAX_CARDS_GUEST`). They are deleted after about a day
- 5 wrong passwords in 15 minutes locks that address out of that account; there are wider limits
  per address and per account
- 300 requests a minute per address
- 50 decks and 5,000 cards per account
- The API docs are hidden

Caddy adds the browser rules (only our own scripts may run) and refuses uploads over 3 MB. The
counts start again when the API restarts or wakes up.

## Cost

Hobby costs $5 a month and includes $5 of usage, shared by **every** project in the workspace.
Above that, the extra is billed. Memory is most of it, at $10 per GB per month:

| | Memory | Always on | Sleeping when idle |
| --- | --- | --- | --- |
| api | 0.15 GB | $1.50 | cents |
| web | 0.05 GB | $0.50 | cents |
| Postgres | 0.10 GB, plus disk | $1.20 | $1.20 |

These are estimates from memory measured on a test machine. Check the real figure under
Workspace > Usage after a day or two.

Sleeping (Settings > Deploy > Serverless) saves about $2 a month. Its price is a wait of some
seconds on the first visit. `web` keeps trying the API for 30 seconds, but Railway may answer the
very first request with a 502: refresh the page.

Set an email alert in Workspace > Usage. A hard limit is there too, but it takes **all** the
workspace's projects offline when it is reached.

## Backups

Before every deploy that changes the database, and once a week: Postgres > Backups > Create.
Settings > Download everything in Coracle gives you your own decks and cards as a file.
