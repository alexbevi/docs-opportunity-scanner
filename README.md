# Docs Opportunity Scanner

Dashboard application to crawl documentation websites, store markdown snapshots in MongoDB, track MongoDB vs competitor mentions, and surface review signals over time.

## Stack

- Next.js App Router + TypeScript
- MongoDB (native driver)
- Node worker + scheduler
- Recharts for dashboard trend charts

## Features

- Add and manage documentation sites
- On-demand scan job enqueueing
- Scheduled scans via cron per site
- Sitemap-first discovery with robots-aware crawl fallback
- HTML to markdown conversion (local, optional Cloudflare fallback)
- Mention analysis for MongoDB and default competitor DB technologies
- Relevance-first persistence: only pages matching tracked terms/rules are stored as snapshots
- Page classification: `exclusive`, `comparative`, `absent`, plus `competitorOnly`
- Snapshot diffing and mention delta tracking
- Live scrape progress indicator with auto-refresh (`processed/total`, relevant pages, errors)
- Purge action per site to delete scraped contents while preserving site configuration
- Alert generation for:
  - new competitor mentions
  - MongoDB mention drop >= 20% vs trailing 3-run baseline
  - docs structure shift >= 30%
- Dashboard drilldown: site summary, trends, run history, page list, snapshot detail

## Default Tracked Technologies

- MongoDB
- PostgreSQL
- MySQL
- MariaDB
- SQLite
- Redis
- Elasticsearch
- DynamoDB
- Cassandra
- Firestore
- Supabase

## Local Development

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Start MongoDB (Docker or local instance), then run app + worker + scheduler:

```bash
npm run dev
npm run worker
npm run scheduler
```

4. Optional seed:

```bash
npm run seed
```

## Docker Deployment

```bash
cp .env.example .env
docker compose up --build
```

Services:

- App: `http://localhost:3000`
- MongoDB: `mongodb://localhost:27017`
- Worker: background scan processor
- Scheduler: cron scheduler synchronizer

## API Endpoints

- `POST /api/sites`
- `GET /api/sites`
- `PATCH /api/sites/:siteId`
- `POST /api/sites/:siteId/runs`
- `GET /api/sites/:siteId/runs`
- `GET /api/sites/:siteId/runs?limit=1` (for live progress polling)
- `GET /api/sites/:siteId/runs/:runId`
- `GET /api/sites/:siteId/metrics?granularity=run|day`
- `GET /api/sites/:siteId/pages?classification=&tech=&changed=&runId=`
- `GET /api/sites/:siteId/pages/history?url=`
- `GET /api/sites/:siteId/ruleset`
- `PUT /api/sites/:siteId/ruleset`
- `POST /api/sites/:siteId/purge`
- `GET /api/alerts?siteId=&status=`
- `POST /api/alerts/:alertId/ack`

## Notes

- v1 is single-tenant and assumes network-level access control.
- English-only analysis is applied for metrics in v1.
- Full snapshot history is retained indefinitely by default.
