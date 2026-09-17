# diagram-io

A simple Excalidraw-style whiteboard with Rough.js rendering and unlimited sketches stored in Postgres.

## Stack

- **Web:** Vite + React + TypeScript + Canvas + roughjs
- **API:** Hono + Drizzle
- **DB:** Postgres (`diagram-io` database on your existing `postgres18` / `pg18-postgres` instance)

## Setup

```bash
pnpm install
```

Configure the API env (already gitignored):

```bash
# apps/api/.env
# Host access (API on your machine):
DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5433/diagram-io?schema=public

# Docker network access (API in same network as postgres18):
# DATABASE_URL=postgresql://postgres:PASSWORD@postgres18:5432/diagram-io?schema=public
```

Ensure the `diagram-io` database exists, then migrate:

```bash
pnpm db:migrate
```

## Develop

```bash
pnpm dev
```

- Web: http://localhost:5173  
- API: http://localhost:3001 (`/api` proxied from Vite)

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
