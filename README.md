# Campaign Desk

Performance marketing reporting for the agency (admin) and each brand.

## Setup

```bash
npm install
npm run data:clean
cp .env.example .env.local   # if needed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo logins

| User | Password | Lands on |
|---|---|---|
| `admin` | `admin123` | `/admin` |
| `nordwell` | `nordwell123` | `/brand/nordwell` |
| `lumera` | `lumera123` | `/brand/lumera` |
| `peak` | `peak123` | `/brand/peak` |

## Data

1. Keep `weekly-and-daily-reports.xlsx` as the raw source.
2. `npm run data:clean` applies `data-issues.md` and writes `data/clean/*.json`.
3. The app reads only the clean JSON on the server.

Brand responses are projected in `lib/access.ts` (no costs, profit, internal notes, or flags).
