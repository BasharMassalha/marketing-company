# Plan

Working interface for a performance marketing company. Deploy on Vercel.  
Raw spreadsheet stays immutable; app runs on cleaned JSON from the cleaning script.

## Two sides

1. **Admin** — marketing company team. Portfolio health + what needs attention.
2. **Brand** — each brand sees only its own data, and only what it is allowed to see.

## Rules added before build

- **Login from day one** — no open admin/brand pages without a session.
- **Internal data filtered on the backend** — brand clients never receive costs, profit, internal comments, Brands internal notes, or staff-only flags. Projection happens in server code (Route Handlers / server loaders), not by hiding fields in the UI.

---

## Phases

### Phase 0 — Clean data
Script reads `weekly-and-daily-reports.xlsx`, applies `data-issues.md`, writes `data/clean/*.json` (+ flags). App never reads the raw xlsx.

### Phase 1 — App shell + auth + data access
- Next.js on Vercel.
- **Login page** (`/login`) — simple credentials (e.g. env-based users: admin + one login per brand). Session cookie after success.
- Middleware: unauthenticated users → `/login`; brand users cannot hit `/admin`; brand users only their slug.
- **`lib/access` + API/loaders**: admin session → full cleaned payloads; brand session → server-side projection (weekly/daily/brand master stripped to brand-safe fields only).

### Phase 2 — Admin UI
Portfolio overview, attention queue from `flags.json`, brand detail (weekly, balance, daily when present, internal P&L).

### Phase 3 — Brand UI
Brand-safe metrics only (same spirit as BRAND spreadsheet tabs): balance, top-ups, spend, fee, delivery, orders/new customers/revenue, CPA vs their target. Data loaded only through the backend projection layer.

### Phase 4 — Deploy
Vercel. Run `data:clean` before deploy so `data/clean/` is what ships. Auth secrets in Vercel env.

---

## File structure

```text
marketing-company/
├── weekly-and-daily-reports.xlsx      # raw, immutable
├── data-issues.md
├── PLAN.md
├── package.json
├── README.md
├── .env.example                       # AUTH secrets, demo users
│
├── scripts/
│   └── clean-spreadsheet.mjs          # Phase 0
│
├── data/
│   └── clean/
│       ├── meta.json
│       ├── brands.json                # full master (includes internal notes)
│       ├── weeks.json                 # full weeks (includes costs/profit/comments)
│       ├── daily.json
│       └── flags.json                 # staff attention only
│
└── app/
    ├── layout.tsx
    ├── page.tsx                       # redirect by role
    ├── login/
    │   └── page.tsx
    ├── admin/
    │   ├── page.tsx
    │   └── brands/[slug]/page.tsx
    ├── brand/
    │   └── [slug]/page.tsx
    ├── api/
    │   ├── auth/
    │   │   ├── login/route.ts
    │   │   └── logout/route.ts
    │   ├── admin/
    │   │   └── …                      # full data, admin session required
    │   └── brand/
    │       └── …                      # projected data, brand session required
    ├── components/
    │   ├── admin/…
    │   └── brand/…
    ├── middleware.ts                  # session gate + role/path rules
    └── lib/
        ├── data.ts                    # read clean JSON (server-only)
        ├── metrics.ts
        ├── auth.ts                    # session create/verify
        └── access.ts                  # toBrandSafeBrand / toBrandSafeWeeks / …
```

---

## Backend filtering (brand-safe)

| Included for brand | Admin only (stripped server-side) |
|---|---|
| Name, target CPA, fee % | Internal notes, AM internals as needed |
| Weekly: top-up, balance, spend, fee, delivery, purchases, orders, new customers, revenue, CPAs, AOV | Our costs, our profit, internal comment |
| Daily campaign rows (if any) | `flags.json` attention items |
| Partial-week context if useful | Other brands’ data |

Clean JSON on disk may still hold full admin fields; **HTTP responses and server-rendered brand props must use `access` projections only.**

---

## Auth (simple v1)

- Credential login against env users (admin + `nordwell` / `lumera` / `peak`).
- Signed httpOnly session cookie (role + brand slug).
- Enough for a real gate on Vercel; replace with proper IdP later if needed.

---

## Phase 0 JSON (unchanged intent)

- **brands** — master + targets + fee % + notes  
- **weeks** — cleaned weekly rows (admin fields present in file)  
- **daily** — Nordwell + Lumera  
- **flags** — attention items for admin  

Brand filtering is **not** done by writing a second JSON set; it is enforced in `lib/access` when serving brand requests.

---

## Build order

1. Cleaning script → `data/clean/`  
2. Next.js scaffold + login + middleware + access projections  
3. Admin UI  
4. Brand UI  
5. Vercel deploy + env  

**Status:** Phase 0–3 done (clean data, auth/access, admin + brand UIs). Next: Phase 4 deploy to Vercel.
