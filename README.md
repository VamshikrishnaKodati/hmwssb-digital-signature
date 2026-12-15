# HMWSSB Works Management System

**From the first estimate to the payment record**

[Project abstract](#project-abstract) · [Sample work](#one-pipeline-repair) · [Workflow](#how-a-work-moves-between-teams) · [Developer guide](#developer-guide)

> Independent demonstration project for discussion with the Hyderabad Metropolitan Water Supply and Sewerage Board (HMWSSB). The workflow is illustrative and has not been endorsed or certified by the Board.

## Project abstract

When a contractor submits a bill for a pipeline repair, a reviewer needs to know three things. **What was approved? What did the site engineer measure? What is being billed?**

The Works Management System (WMS) brings those records together across engineering, procurement, field operations, billing and finance. Engineers prepare itemised estimates using location details, quantities and Schedule of Rates (SoR) items. Reviewers can return an estimate for corrections, examine revisions and record approval and signing decisions. Tender and award records identify the selected agency and document the handover to the field team.

During execution, site engineers record progress and completed quantities in the Measurement Book. Billing officers prepare bills for review, and finance staff record receipt and cheque details. Pending queues help officers find their next action. Managers can use reports, version history and audit logs to trace how a work reached its current stage.

## One pipeline repair

*Illustrative figures for a demonstration*

An engineer proposes replacing **100 metres** of pipe. At the first billing stage, the site engineer records **80 metres** in the Measurement Book. The contractor claims **90 metres**.

| Record | Quantity | Question for the reviewer |
| --- | ---: | --- |
| Approved estimate | 100 m | What scope was sanctioned? |
| Measurement Book | 80 m | How much work has been recorded on site? |
| Current claim | 90 m | What supports the additional 10 m claimed? |

The reviewer can ask the field team to reconcile the 10 m difference before recommending payment. This example illustrates a human review of the records. It assumes no previous bills for this item.

## How a work moves between teams

| Stage | Responsible team | Record or decision |
| --- | --- | --- |
| 01 · Estimate | Engineering | Select the administrative area, enter items and quantities, and prepare the cost abstract. |
| 02 · Review | Manager, DGM and GM | Submit, return with remarks, respond to corrections, approve and sign. |
| 03 · Tender | Tender team | Prepare and publish tender details for the approved work. |
| 04 · Award | Procurement | Record the selected agency and prepare the Letter of Acceptance (LoA) and contract documents. |
| 05 · Execution | Site engineering | Track commencement, progress and completion. |
| 06 · Measurement | Site engineering | Enter measured quantities against work items in the Measurement Book. |
| 07 · Billing | Billing and reviewing officers | Prepare a bill, examine supporting measurements and route it for approval. |
| 08 · Finance | Finance | Register the incoming bill and record cheque issuance. |
| 09 · Closure | Authorised officers | Review completion, archive the work and retain its history for reporting. |

### What management can review

- **Pending decisions** — Open the approval queue and follow the movement history to see where a file is waiting.
- **Changes to scope** — Compare estimate versions and review the response to a returned estimate.
- **Delivery and expenditure** — Follow an agency’s work through progress, measurement, billing and finance records.
- **Supporting documents** — Review printable estimates, award letters and bills, with PDF and Excel exports for estimates.

### Suggested demonstration

Follow one sample work through a returned estimate, a corrected submission and an award. Then open the Measurement Book beside the bill and finish with the finance entry and audit trail. The main question for departmental review is which officers should verify each handover under the Board’s procedures.

---

## Developer guide

[Setup](#quick-start) · [Configuration](#environment-variables) · [Project structure](#project-structure) · [API](#api-endpoints) · [Tests](#running-tests)

For production packaging, configuration, acceptance gates and recovery, follow the [release runbook](docs/deployment/RELEASE_READINESS.md) and [test-case matrix](docs/deployment/TEST_CASES.md). Use the explicit `docker-compose.production.yml`; local seed and laboratory commands are development tools. Production contractor review, registration and external bidding remain disabled by the approved release scope. WMS procurement operates independently; no official eProcurement integration is claimed.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite 8, Tailwind CSS 3.4, React Router 7 |
| Backend | Node.js 22, Express 4, pg (node-postgres) |
| Database | PostgreSQL 17 in deployment images |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Documents | PDFKit (PDF), ExcelJS (workbook export) |
| Tests | Node built-in test runner (`node --test`) |

## Requirements

- Node.js 22.12+ (deployment image uses Node 22)
- PostgreSQL 16+ (deployment image uses PostgreSQL 17)

## Quick Start

### Local Development

```bash
# Install dependencies (root + client + server)
npm run install:all

# Copy the env template and set DATABASE_URL / JWT_SECRET
copy server\.env.example server\.env

# Create the database (e.g. hmwssb), then run migrations and seeds
npm run migrate
npm run seed

# Start server + client together
npm run dev
```

- Client: http://localhost:5173
- API: http://localhost:5001
- Health: http://localhost:5001/api/health

Or run separately:

```bash
# Terminal 1 - Server
cd server && npm run dev

# Terminal 2 - Client
cd client && npm run dev
```

### Local development with Docker

```bash
docker compose up --build
```

## Environment Variables

Copy `server/.env.example` to `server/.env`:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string, e.g. `postgresql://postgres:postgres@localhost:5432/hmwssb` |
| `JWT_SECRET` | Yes | Signing secret. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PORT` | No | Server port (default: 5001) |
| `JWT_EXPIRES_IN` | No | Token lifetime (default: 8h) |
| `NODE_ENV` | No | `development` / `production` / `test` |

## Demo Accounts

All accounts share the password `password123`.

| Username | Role |
|----------|------|
| `manager` | Manager |
| `dgm` | DGM |
| `gm` | GM |
| `soradmin` | SoR Admin |
| `tender_officer` | Tender Officer |
| `director_admin` | Director of Administration |
| `site_engineer` | Site Engineer |
| `billing_officer` | Billing Officer |
| `admin_officer` | Administrator |

## Project Structure

```
├── db/                      # SQL migrations + seeds
│   ├── migrations/          # versioned SQL schema changes
│   ├── scripts/             # migration runner
│   └── seeds/               # core seed data
├── server/                  # Backend API (Express + pg)
│   ├── config/              # DB pool configuration
│   ├── controllers/         # Route handlers
│   ├── middleware/          # Auth, error handling
│   ├── routes/              # Express route groups
│   ├── seeds/               # users, SOR items, golden test data
│   ├── tests/               # node:test golden tests
│   └── utils/               # calc, PDF/Excel exporters, number-to-words
├── client/                  # Frontend SPA (React + Vite + Tailwind)
│   └── src/
│       ├── components/      # UI components
│       ├── contexts/        # Auth context
│       ├── pages/           # Route pages
│       └── utils/           # API client, helpers
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## API Endpoints

Main groups (all under `/api`):

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/logout` | Logout (clears client session) |
| GET | `/api/auth/profile` | Current user profile |
| PUT | `/api/auth/change-password` | Change password |
| GET/POST | `/api/estimates` | List / create estimates |
| GET/PUT | `/api/estimates/:id` | Get / update estimate |
| GET | `/api/estimates/:id/versions` | Version history |
| POST | `/api/workflow/:id/submit` | Submit for review |
| POST | `/api/workflow/:id/{revert,approve,sign,publish-tender,select-agency,start-work,complete-work,submit-bill,archive}` | Workflow transitions |
| GET | `/api/workflow/pending` | Pending approvals |
| GET | `/api/workflow/:id/history` | Workflow history |
| GET | `/api/items` | SOR item master (search/filter) |
| GET | `/api/lookups/*` | Regions, zones, divisions, circles, wards, users |
| GET | `/api/reports/*` | estimate-register, pending, approved, tender, agency, work-progress, billing, estimate-movement |
| GET | `/api/exports/:id/{pdf,excel}` | Complete PDF / Excel document export |
| GET | `/api/dashboard/stats` | Dashboard statistics |

## Running Tests

```bash
cd server
npm test
```

Use a dedicated test database for workflows that seed sample records.

## Common Commands

```bash
npm run migrate     # run DB migrations (node db/migrate.mjs)
npm run seed        # seed hierarchy, users and item master
npm run build       # production build of client
npm run dev         # server + client concurrently
```

## License

ISC
