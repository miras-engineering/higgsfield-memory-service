# Changelog

All notable changes to this project are documented in this file.

## [1.0.0] - 2026-05-15

### Added

- Implemented a Docker-deployable memory service for an AI agent.
- Added Fastify-based HTTP API.
- Added SQLite persistence for raw conversation turns and extracted structured memories.
- Added SQLite FTS5 search over memory content.
- Added structured memory extraction from user messages.
- Added recall endpoint that returns agent-ready user context.
- Added search endpoint for querying active memories.
- Added contradiction handling for evolving user facts.
- Added user-level and session-level delete endpoints.
- Added approximate token budget handling for recall responses.
- Added Dockerfile and Docker Compose configuration.
- Added automated tests with Vitest.
- Added README documentation with setup instructions, API examples, architecture notes, and known limitations.

### API

Implemented the following endpoints:

- `GET /health`
- `POST /turns`
- `GET /users/:user_id/memories`
- `POST /recall`
- `POST /search`
- `DELETE /sessions/:session_id`
- `DELETE /users/:user_id`

### Memory Extraction

Added rule-based extraction for the following memory types:

- Current company
- Current city
- Previous city
- Dog name
- Answer style preference
- TypeScript opinion

Examples:

```txt
I work at Stripe.
```

Extracts:

```txt
employment.current_company = Stripe
```

```txt
I just moved to Berlin from NYC last month.
```

Extracts:

```txt
location.current_city = Berlin
location.previous_city = NYC
```

```txt
My dog is named Biscuit.
```

Extracts:

```txt
pet.dog.name = Biscuit
```

### Contradiction Handling

Added supersession logic for mutable user facts.

When a new active memory has the same semantic key as an existing active memory but a different value, the old memory is marked as inactive and the new memory receives a `supersedes` reference.

Example:

```txt
I work at Stripe.
I just joined Notion.
```

Result:

```txt
Stripe active = 0
Notion active = 1
Notion supersedes Stripe
```

### Recall

Added `POST /recall`.

The recall flow ranks memories using:

- active memory status
- query relevance
- semantic key relevance
- confidence score
- update recency
- approximate token budget

The endpoint returns:

- formatted context for the AI agent
- citations pointing back to source turns

### Search

Added `POST /search`.

Search uses SQLite FTS5 over structured memory content and returns structured results instead of prose.

Only active memories are returned.

### Persistence

Added persistent SQLite storage.

Local default database path:

```txt
./memory.db
```

Docker database path:

```txt
/data/memory.db
```

Docker Compose stores the database in the `memory_data` volume so data survives container restarts.

### Tests

Added Vitest coverage for:

- health check
- turn ingestion
- structured memory extraction
- user memory listing
- recall
- search
- contradiction handling
- malformed input validation

### Documentation

Added README sections for:

- project overview
- local setup
- Docker setup
- API examples
- memory extraction strategy
- recall strategy
- search strategy
- contradiction handling
- persistence
- tests
- known limitations
- design tradeoffs

## [0.1.0] - 2026-05-15

### Added

- Initialized Node.js and TypeScript project.
- Added Fastify server setup.
- Added `/health` endpoint.
- Added initial SQLite schema.
- Added base Docker configuration.
