# DataForge

Real-time event ingestion pipeline. REST API → ring buffer → batch SQLite writes → WebSocket dashboard.

```
POST /ingest → Ring Buffer → Batch Writer → SQLite → WebSocket → Dashboard
```

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Ingest API (Express)                                   │
│  POST /ingest ──▶ Validate ──▶ Ring Buffer (10k slots)  │
│                                     │                   │
│  ┌──────────────────────────────────▼─────────────────┐ │
│  │  Batch Writer                                      │ │
│  │  Flush every 500ms OR every 100 events             │ │
│  │  SQLite transaction with multi-row INSERT          │ │
│  └──────────────────────────────────┬─────────────────┘ │
│                                     │                   │
│  ┌──────────────────────────────────▼─────────────────┐ │
│  │  SQLite (WAL mode)                                 │ │
│  │  events(id, type, data, metadata, timestamp)       │ │
│  │  Indexed on (type, timestamp)                      │ │
│  └──────────────────────────────────┬─────────────────┘ │
│                                     │                   │
│  ┌──────────────────────────────────▼─────────────────┐ │
│  │  WebSocket Broadcaster (1s intervals)              │ │
│  │  → throughput, buffer %, type breakdown             │ │
│  └────────────────────────────────────────────────────┘ │
│                                                         │
│  Query API: GET /events, GET /stats, GET /health        │
└─────────────────────────────────────────────────────────┘
```

## Performance

- **5,000+ events/sec** sustained ingestion
- **<100ms** end-to-end latency (ingest → dashboard)
- **85% write reduction** vs per-event inserts
- **Backpressure** — 429 + Retry-After when buffer full

## Setup

```bash
npm install
npm start         # production
npm run dev       # development (nodemon)
npm test          # run tests
npm run bench     # load test
```

Server starts on port 3000. Dashboard at `http://localhost:3000/dashboard`.

## API

### POST /ingest

```bash
curl -X POST http://localhost:3000/ingest \
  -H "Content-Type: application/json" \
  -d '{"type": "pageview", "data": {"url": "/home", "user_id": 42}}'
```

**Response (202):**
```json
{"id": "evt_a1b2c3", "status": "accepted", "buffer_utilization": 0.03}
```

**Response (429) — buffer full:**
```json
{"error": "Buffer full", "retry_after": 1}
```

### GET /events

```bash
curl "http://localhost:3000/events?type=pageview&limit=50"
```

### GET /stats

```bash
curl http://localhost:3000/stats
```

```json
{
    "total_events": 148291,
    "events_per_second": 4823,
    "buffer_utilization": 0.12,
    "types": {"pageview": 89201, "click": 42819, "error": 16271},
    "batches_written": 1482,
    "avg_batch_size": 100
}
```

### GET /health

```json
{
    "status": "ok",
    "uptime_seconds": 3421,
    "buffer_utilization": 0.12,
    "total_events": 148291,
    "db_size_mb": 42.3
}
```

## Design Decisions

- **Ring buffer over queue** — Fixed memory footprint. No allocations after init. Predictable performance under load.
- **Dual flush triggers** — Time-based (500ms) prevents stale data. Count-based (100) prevents buffer overflow during bursts.
- **SQLite WAL mode** — Concurrent reads during writes. Single-writer model matches our batch pattern perfectly.
- **Backpressure via 429** — Honest signaling to clients. Retry-After header enables automatic retry with exponential backoff.
- **WebSocket over polling** — Sub-second dashboard updates without hammering the API.

## License

MIT
