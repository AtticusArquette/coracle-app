// The files in the practice terminal's home folder. The Bash deck's drills are written
// against these, and tests/drills.test.ts checks that every drill's answers really work.

const requests: [string, string, string, number, number][] = [
  ["10.0.4.17", "GET", "/", 200, 5120],
  ["10.0.4.17", "GET", "/static/app.js", 200, 88211],
  ["192.0.2.55", "GET", "/wp-login.php", 404, 153],
  ["192.0.2.55", "GET", "/.env", 404, 153],
  ["10.0.7.3", "POST", "/api/login", 200, 312],
  ["192.0.2.55", "GET", "/admin", 404, 153],
  ["10.0.7.3", "GET", "/api/decks", 200, 2044],
  ["192.0.2.55", "POST", "/xmlrpc.php", 404, 153],
  ["10.0.4.17", "GET", "/api/decks", 500, 21],
  ["10.0.9.88", "GET", "/", 200, 5120],
];

const accessLog = requests
  .map(
    ([ip, method, path, status, bytes], i) =>
      `${ip} - - [25/Dec/2026:09:${String(10 + i)}:00 +0000] "${method} ${path} HTTP/1.1" ${status} ${bytes}`,
  )
  .join("\n");

const appLog = `2026-12-25T09:00:01Z INFO  starting coracle-api 1.0.0
2026-12-25T09:00:02Z INFO  connected to db:5432
2026-12-25T09:04:40Z WARN  slow query: 1240 ms
2026-12-25T09:11:07Z ERROR db: connection refused
2026-12-25T09:11:08Z INFO  retrying in 1s
2026-12-25T09:11:09Z ERROR db: connection refused
2026-12-25T09:11:11Z INFO  connected to db:5432
2026-12-25T09:30:00Z INFO  backup finished
2026-12-25T09:42:13Z WARN  disk 81% full
2026-12-25T10:02:55Z ERROR payment-api: timeout after 5s
2026-12-25T10:03:00Z INFO  payment-api: recovered
2026-12-25T10:15:00Z INFO  42 reviews in the last hour`;

const lines = (text: string) => `${text}\n`;

export const HOME = "/home/user";

export const FILES: Record<string, string> = {
  "app.log": lines(appLog),
  "access.log": lines(accessLog),
  "servers.csv": lines(`name,env,region,cpu,memory
web-1,production,eu-west-2,2,4
web-2,production,eu-west-2,2,4
db-1,production,eu-west-2,8,32
web-s,staging,eu-west-1,1,2
ci-1,shared,eu-west-1,4,8`),
  "config.json": lines(
    JSON.stringify(
      {
        app: "coracle",
        port: 8000,
        database: { host: "db.internal", port: 5432, name: "coracle" },
        features: ["reviews", "terminal", "mcp"],
      },
      null,
      2,
    ),
  ),
  "deploy.yaml": lines(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: staging
  labels:
    env: staging
spec:
  replicas: 2`),
  "notes.txt": lines(`rotate the backup key
TODO: add an alert for disk space
ask about the VPN`),
  ".env.example": lines(`POSTGRES_PASSWORD=
SECRET_KEY=`),
  "scripts/backup.sh": lines(`#!/usr/bin/env bash
set -euo pipefail
# TODO: test a restore
echo "backing up"`),
  "scripts/deploy.sh": lines(`#!/usr/bin/env bash
set -euo pipefail
echo "deploying \${1:-staging}"`),
  "logs/2026-12-23.log": lines("INFO  quiet day"),
  "logs/2026-12-24.log": lines("WARN  certificate expires in 14 days"),
  "logs/old/2025-12-24.log": lines("INFO  last year"),
};
