# Higgsfield AI Engineering Challenge — Memory Service

A Docker-deployable memory service for an AI agent.

The service stores raw conversation turns, extracts structured memories, handles evolving facts, and returns relevant context for future agent calls.

## Features

- Stores raw conversation turns
- Extracts structured memories from user messages
- Supports user-level memory recall
- Supports keyword search over memories
- Handles contradictions and evolving facts
- Persists data in SQLite
- Runs with Docker Compose
- Includes automated tests

## Tech Stack

- Node.js
- TypeScript
- Fastify
- SQLite
- SQLite FTS5
- Zod
- Vitest
- Docker Compose

## Project Structure

```txt
higgsfield-memory-service/
├─ Dockerfile
├─ docker-compose.yml
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ README.md
├─ CHANGELOG.md
├─ .env.example
├─ .gitignore
├─ src/
│  ├─ app.ts
│  ├─ server.ts
│  ├─ db/
│  │  ├─ connection.ts
│  │  └─ schema.ts
│  ├─ modules/
│  │  ├─ turns/
│  │  ├─ memories/
│  │  ├─ recall/
│  │  └─ search/
│  ├─ services/
│  │  ├─ extraction.service.ts
│  │  ├─ memory.service.ts
│  │  └─ recall.service.ts
│  └─ utils/
│     └─ token-budget.ts
└─ tests/
   └─ app.test.ts
```

## Local Setup

Install dependencies:

```bash
npm install
```

Run the service locally:

```bash
npm run dev
```

The API will be available at:

```txt
http://localhost:8080
```

Health check:

```bash
curl http://localhost:8080/health
```

Expected response:

```json
{
  "status": "ok",
  "service": "higgsfield-memory-service"
}
```

## Run with Docker

Build and start the service:

```bash
docker compose up --build
```

Stop the service:

```bash
docker compose down
```

Stop the service and delete the persistent database volume:

```bash
docker compose down -v
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP server port | `8080` |
| `DATABASE_PATH` | SQLite database path | `./memory.db` |

Docker Compose uses:

```txt
DATABASE_PATH=/data/memory.db
```

The `/data` directory is stored in a Docker named volume, so the database survives container restarts.

## API

### GET `/health`

Returns service status.

Example:

```bash
curl http://localhost:8080/health
```

Response:

```json
{
  "status": "ok",
  "service": "higgsfield-memory-service"
}
```

---

### POST `/turns`

Stores a conversation turn and extracts structured memories.

Request:

```json
{
  "session_id": "smoke-1",
  "user_id": "user-1",
  "messages": [
    {
      "role": "user",
      "content": "I just moved to Berlin from NYC last month. I work at Stripe. My dog is named Biscuit. I prefer concise answers. I love TypeScript."
    }
  ],
  "metadata": {}
}
```

Response:

```json
{
  "id": "turn_...",
  "extracted_memories_count": 6
}
```

PowerShell example:

```powershell
$body = @{
  session_id = "smoke-1"
  user_id = "user-1"
  messages = @(
    @{
      role = "user"
      content = "I just moved to Berlin from NYC last month. I work at Stripe. My dog is named Biscuit. I prefer concise answers. I love TypeScript."
    }
  )
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Method Post -Uri "http://localhost:8080/turns" -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 10
```

---

### GET `/users/:user_id/memories`

Returns structured memories for a user.

Example:

```bash
curl http://localhost:8080/users/user-1/memories
```

Response example:

```json
{
  "memories": [
    {
      "id": "mem_...",
      "type": "fact",
      "topic": "location",
      "key": "location.current_city",
      "value": "Berlin",
      "confidence": 0.9,
      "source_session": "smoke-1",
      "source_turn": "turn_...",
      "created_at": "2026-05-15T15:04:10.538Z",
      "updated_at": "2026-05-15T15:04:10.538Z",
      "supersedes": null,
      "active": 1
    }
  ]
}
```

---

### POST `/recall`

Returns agent-ready context for a user query.

Request:

```json
{
  "query": "Where does this user live?",
  "user_id": "user-1",
  "max_tokens": 512
}
```

Response example:

```json
{
  "context": "## Known facts about this user\n- Current city: Berlin\n- Previous city: NYC",
  "citations": [
    {
      "turn_id": "turn_...",
      "score": 1.4,
      "snippet": "Current city: Berlin"
    }
  ]
}
```

PowerShell example:

```powershell
$body = @{
  query = "Where does this user live?"
  user_id = "user-1"
  max_tokens = 512
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Method Post -Uri "http://localhost:8080/recall" -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 10
```

---

### POST `/search`

Searches active memories.

Request:

```json
{
  "query": "Berlin",
  "user_id": "user-1",
  "limit": 10
}
```

Response example:

```json
{
  "results": [
    {
      "content": "Berlin",
      "score": 0.9,
      "session_id": "smoke-1",
      "timestamp": "2026-05-15T15:04:10.538Z",
      "metadata": {
        "key": "location.current_city",
        "topic": "location"
      }
    }
  ]
}
```

PowerShell example:

```powershell
$body = @{
  query = "Berlin"
  user_id = "user-1"
  limit = 10
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Method Post -Uri "http://localhost:8080/search" -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 10
```

---

### DELETE `/sessions/:session_id`

Deletes all turns and memories for a session.

Example:

```bash
curl -X DELETE http://localhost:8080/sessions/smoke-1
```

---

### DELETE `/users/:user_id`

Deletes all turns and memories for a user.

Example:

```bash
curl -X DELETE http://localhost:8080/users/user-1
```

## Memory Extraction

The service extracts structured memories from raw message text.

Supported memory examples:

| Input | Extracted memory |
|---|---|
| `I work at Stripe.` | `employment.current_company = Stripe` |
| `I just joined Notion.` | `employment.current_company = Notion` |
| `I just moved to Berlin from NYC last month.` | `location.current_city = Berlin` |
| `I just moved to Berlin from NYC last month.` | `location.previous_city = NYC` |
| `My dog is named Biscuit.` | `pet.dog.name = Biscuit` |
| `I prefer concise answers.` | `preference.answer_style = concise` |
| `I love TypeScript.` | `opinion.typescript = positive` |

## Contradiction Handling

Some memories are mutable. For example, current company can change over time.

If the service receives:

```txt
I work at Stripe.
```

and later:

```txt
I just joined Notion.
```

The old memory is marked as inactive:

```txt
Stripe active = 0
```

The new memory becomes active:

```txt
Notion active = 1
```

The new memory also references the old memory through `supersedes`.

This allows the service to preserve history while using the latest active fact for recall.

## Recall Strategy

Recall uses active structured memories and ranks them by:

- query relevance
- memory key relevance
- confidence
- recent updates

The response is formatted as agent-ready context:

```md
## Known facts about this user
- Current city: Berlin
- Current company: Notion
- Dog name: Biscuit
```

The `max_tokens` field is respected approximately using a lightweight token estimator.

## Search Strategy

The service uses SQLite FTS5 for lexical search over memory content.

Only active memories are returned by default.

## Persistence

The service stores data in SQLite.

Local default database:

```txt
memory.db
```

Docker database:

```txt
/data/memory.db
```

Docker Compose stores `/data` in a named volume:

```txt
memory_data
```

This keeps data after container restarts.

## Tests

Run tests:

```bash
npm test
```

Run TypeScript build:

```bash
npm run build
```

Recommended final check:

```bash
npm run build
npm test
docker compose up --build
```

## Known Limitations

- Extraction is rule-based and intentionally limited.
- The service does not call an external LLM.
- Semantic similarity is approximated through structured keys and SQLite FTS.
- Token counting is approximate.
- The current extraction rules focus on a small set of user facts and preferences.

## Design Tradeoffs

SQLite was chosen because it keeps the service simple, portable, and easy to run with Docker Compose.

Rule-based extraction was chosen to make the service deterministic, testable, and functional without external API keys.

The memory model stores both raw turns and structured memories, which allows the service to support traceability and recall citations.
