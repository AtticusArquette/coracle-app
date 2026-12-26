# Coracle web: build the React app with Node, then serve the static files with Caddy,
# which also forwards /api/* to the API container.

# lts-alpine follows Node's current long-term-support line, the same as `.nvmrc` (lts/*).
FROM node:lts-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
# npm ci installs exactly what package-lock.json says, and fails if the two disagree.
# --ignore-scripts: nothing here needs to run code at install time, and just-bash has optional
# parts that would otherwise try to compile themselves (they aren't used in a browser).
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /build/dist /srv
