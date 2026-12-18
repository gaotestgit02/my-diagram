# diagram-io

A simple Excalidraw-style whiteboard with Rough.js rendering and unlimited sketches stored in Postgres.

## Stack

- **Web:** Vite + React + TypeScript + Canvas + roughjs
- **API:** Hono + Drizzle
- **DB:** Postgres (`diagram-io` database)

## Getting Started

### Prerequisites

- **Node.js** >= 20
- **pnpm** 9 (`corepack enable` or `npm i -g pnpm`)
- **PostgreSQL** (local install or Docker)

### 1. Clone & install

```bash
git clone <repo-url>
cd diagram-io
pnpm install
```

### 2. Start Postgres & create the database

If you don't already have Postgres running on the machine, spin one up with Docker:

```bash
docker run -d --name diagram-io-pg \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=diagram-io \
  -p 5432:5432 \
  postgres:18
```

Or with an existing local Postgres install:

```bash
createdb diagram-io
```

### 3. Configure the API env

```bash
cp .env.example apps/api/.env
```

Update `DATABASE_URL` in `apps/api/.env` with your Postgres credentials and port (for the Docker command above, use `postgresql://postgres:postgres@localhost:5432/diagram-io`).

### 4. Run migrations & start

```bash
pnpm db:migrate
pnpm dev
```

`pnpm dev` builds `@diagram-io/shared`, starts the API on port `3001` (or the next free port if `3001` is busy), and starts Vite with `/api` automatically proxied to it.

Open **http://localhost:5173** in your browser.

## Docker

One container serves the SPA + API and joins an external Docker network shared with Postgres.

```bash
# Put DOCKER_DATABASE_URL and DOCKER_NETWORK in a repo-root .env
# (see .env.docker.example)
pnpm docker:compose
pnpm docker:compose:logs
pnpm docker:compose:down
```

Or build and run against host-mapped Postgres:

```bash
pnpm docker:up          # build + run on localhost:3030
```

On the shared network the service is reachable as `http://diagram-io:3000`.

> **Note:** The API has no authentication. Do not expose it on a public network without a reverse proxy / auth layer.

## Features

- Tools: select, rectangle, diamond, ellipse, arrow, line, freehand, text
- Pan (Space + drag / middle mouse), zoom (wheel)
- Move / resize, undo / redo, delete, duplicate
- Stroke / fill / width / rough vs solid
- Home library: create, open, rename, delete (unlimited boards)
- Autosave to Postgres, JSON import/export, PNG export

### Shortcuts

| Key | Action |
|-----|--------|
| V R D O A L P T | Tools |
| Delete / Backspace | Delete selection |
| Ctrl/Cmd+Z | Undo |
| Ctrl/Cmd+Shift+Z | Redo |
| Ctrl/Cmd+D | Duplicate |
