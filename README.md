# SQLChat AI

SQLChat AI is a production-oriented internal AI data assistant built with Next.js App Router, TypeScript, Tailwind CSS, shadcn-style UI components, the official OpenAI Node SDK, and safe read-only MSSQL access. It ships with a full demo mode, admin console, audit logging, query/result caching, streaming responses, and an optional semantic retrieval layer for long-text columns.

This scaffold targets `Next.js 16.2` and uses `GPT-5.4` / `GPT-5.4-mini` as the default configurable models in `.env.example`, based on the official docs current on April 22, 2026.

## What’s included

- ChatGPT-style chat UI with sessions, starter prompts, markdown answers, retry/copy actions, and a debug panel
- Server-side OpenAI integration using the Responses API
- Tool-calling orchestration so the model never directly touches SQL Server
- Safe structured query planning with Zod validation and a T-SQL compiler
- Hard guards against unsafe SQL and non-read-only operations
- Demo mode with seeded business data and a curated catalog
- Optional semantic retrieval with in-memory or local file storage
- Admin console for status checks, catalog editing, logs, cache clearing, runtime settings, and schema introspection
- Health, readiness, and metrics endpoints
- Vitest coverage for routing, validation, SQL compilation, guards, tools, persistence, API routes, and semantic adapters

## Project tree

```text
.
|-- app
|   |-- (chat)/page.tsx
|   |-- admin/page.tsx
|   |-- api
|   |   |-- admin
|   |   |   |-- cache/route.ts
|   |   |   |-- catalog/route.ts
|   |   |   |-- introspect/route.ts
|   |   |   |-- logs/route.ts
|   |   |   |-- settings/route.ts
|   |   |   `-- status/route.ts
|   |   |-- chat/route.ts
|   |   |-- chats/route.ts
|   |   |-- chats/[id]/route.ts
|   |   |-- health/route.ts
|   |   |-- metrics/route.ts
|   |   `-- ready/route.ts
|   |-- globals.css
|   |-- layout.tsx
|   `-- providers.tsx
|-- components
|   |-- admin/admin-console.tsx
|   |-- chat/*
|   |-- theme-toggle.tsx
|   `-- ui/*
|-- config
|   |-- data-catalog.demo.json
|   |-- data-catalog.example.json
|   |-- joins.example.json
|   |-- metrics.example.json
|   `-- synonyms.example.json
|-- data/demo/demo-data.json
|-- lib
|   |-- admin
|   |-- cache
|   |-- catalog
|   |-- chat
|   |-- config
|   |-- db
|   |-- export
|   |-- openai
|   |-- orchestrator
|   |-- persistence
|   |-- security
|   |-- semantic
|   |-- telemetry
|   `-- tools
|-- scripts
|   |-- introspect-mssql-schema.ts
|   |-- seed-sample-data.ts
|   `-- sync-embeddings.ts
|-- tests
|-- Dockerfile
|-- docker-compose.yml
|-- package.json
`-- vitest.config.ts
```

## Quick start

1. Install dependencies

```bash
npm install
```

2. Copy the environment file

```bash
cp .env.example .env
```

3. Add your OpenAI API key to `.env`

```env
OPENAI_API_KEY=your_key_here
```

4. Seed demo chats and local app state

```bash
npm run seed-sample-data
```

5. Start the app

```bash
npm run dev
```

6. Open:

- Chat UI: `http://localhost:3000`
- Admin console: `http://localhost:3000/admin`
- Health: `http://localhost:3000/api/health`
- Ready: `http://localhost:3000/api/ready`
- Metrics: `http://localhost:3000/api/metrics`

## Environment and model configuration

Edit `.env` to control runtime behavior:

- `OPENAI_ROUTER_MODEL`, `OPENAI_ANALYST_MODEL`, `OPENAI_SUMMARY_MODEL`: model routing
- `DEMO_MODE=true|false`: demo dataset vs real MSSQL
- `CATALOG_PATH`: curated data catalog file used by the planner
- `ADMIN_ALLOW_RAW_SQL`: optional advanced raw SQL mode, disabled by default
- `SEMANTIC_SEARCH_ENABLED`: optional semantic retrieval toggle
- `SEMANTIC_STORE`, `SEMANTIC_STORE_PATH`: semantic index backend and storage path
- `REDIS_URL`: optional Redis cache; otherwise the app falls back to in-memory LRU caching

## Where to edit the MSSQL catalog and configs

These are the main files you will customize for your real schema:

- Data catalog: [config/data-catalog.demo.json](./config/data-catalog.demo.json)
- Example catalog template: [config/data-catalog.example.json](./config/data-catalog.example.json)
- Metrics: [config/metrics.example.json](./config/metrics.example.json)
- Synonyms: [config/synonyms.example.json](./config/synonyms.example.json)
- Join map: [config/joins.example.json](./config/joins.example.json)

The planner and SQL compiler rely on the curated catalog. They do not dump the full live schema into the model context.

## Switching from demo mode to a real local SQL Server

1. Set `DEMO_MODE=false` in `.env`.
2. Fill in the MSSQL connection values:

```env
MSSQL_SERVER=localhost
MSSQL_PORT=1433
MSSQL_USER=sa
MSSQL_PASSWORD=YourStrong!Passw0rd
MSSQL_DATABASE=YourDatabase
MSSQL_ENCRYPT=false
MSSQL_TRUST_SERVER_CERT=true
```

3. Run schema introspection:

```bash
npm run introspect-schema
```

This writes `config/data-catalog.generated.json`.

4. Review the generated catalog carefully.

- Mark only safe sources as `allowed: true`
- Add business-friendly descriptions for sources and columns
- Keep only the joins and semantic columns you actually want the model to use

5. Point `CATALOG_PATH` to your reviewed catalog file.

## Semantic search later

Structured SQL Q&A works without semantic search.

To enable long-text retrieval later:

1. Set `SEMANTIC_SEARCH_ENABLED=true`
2. Choose a store:

```env
SEMANTIC_STORE=file
SEMANTIC_STORE_PATH=./data/semantic/index.json
```

3. Make sure your catalog marks the text columns you want indexed in `semanticColumns`
4. Run:

```bash
npm run sync-embeddings
```

This chunks text content, creates embeddings using the OpenAI embeddings API, and stores vectors locally.

## Admin console

The admin console lets you:

- test OpenAI and DB connectivity
- inspect runtime status
- edit and save the catalog JSON
- run schema introspection
- toggle debug mode, semantic search, and raw SQL mode
- inspect audit logs
- clear caches

## Security model

- The browser never connects directly to MSSQL
- The OpenAI API key stays server-side
- The model only gets curated catalog context, not the full live schema
- Default SQL execution uses structured query plans, not raw SQL text
- All identifiers are validated against the whitelist
- Query values become SQL parameters
- Unsafe SQL keywords and multi-statement batches are blocked
- Read-only behavior is the default
- Tool calls and SQL executions are audit logged
- Rate limiting and cache controls are built in

## Commands

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run introspect-schema`
- `npm run sync-embeddings`
- `npm run seed-sample-data`

## Notes for production hardening

- Put the admin surface behind your company SSO or reverse proxy auth
- Use a dedicated SQL login with read-only permissions
- Point `REDIS_URL` at a shared Redis instance for multi-node caching
- Forward structured logs to your central log pipeline
- Add your organization’s auth layer before exposing this beyond an internal network
- The local chat/log/settings store is file-backed by default for easy setup on machines without native SQLite build tooling
