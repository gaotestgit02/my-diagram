# diagram-io

A simple Excalidraw-style whiteboard with Rough.js rendering and unlimited sketches stored in Postgres.

## Stack

- **Web:** Vite + React + TypeScript + Canvas + roughjs
- **API:** Hono + Drizzle
- **DB:** Postgres (`diagram-io` database)

## Setup

```bash
pnpm install
```

Configure the API env (already gitignored):

```bash
# apps/api/.env
# Host access (API on your machine):
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/diagram-io?schema=public

# Docker network access (API sharing a network with Postgres):
# DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@postgres:5432/diagram-io?schema=public
```

Ensure the `diagram-io` database exists, then migrate:

```bash
pnpm db:migrate
```

## Develop

```bash
pnpm install
pnpm --filter @diagram-io/shared build   # once (or use `pnpm dev`, which builds shared first)
pnpm db:migrate
pnpm dev
```

- Web: http://localhost:5173  
- API: prefers http://localhost:3001 (`/api` proxied from Vite). If 3001 is taken, `pnpm dev` picks the next free port and points the Vite proxy at it automatically.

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
