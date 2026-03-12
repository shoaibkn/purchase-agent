# Purchase Agent

Next.js app for managing procurement workflows with Prisma + Neon.

## Tech Stack

- Next.js App Router
- Prisma ORM
- Neon Postgres
- Tailwind + shadcn UI

## Environment Setup

1. Copy `.env.example` to `.env` or `.env.local`.
2. Fill Neon credentials:

```bash
DATABASE_URL="postgresql://...&pgbouncer=true"
DIRECT_URL="postgresql://..."
```

Use pooled URL for runtime (`DATABASE_URL`) and direct URL for migrations (`DIRECT_URL`).

## Install and Run

```bash
bun install
bun run prisma:generate
bun run prisma:migrate
bun run db:seed
bun run dev
```

## Domain Modules

- Materials: CRUD with SKU, stock, unit cost, category
- Suppliers: CRUD with contact details and active flag
- Purchase Orders: CRUD with line items, supplier relation, status, and total calculation

## API Routes

- `GET/POST /api/materials`
- `GET/PATCH/DELETE /api/materials/:id`
- `GET/POST /api/suppliers`
- `GET/PATCH/DELETE /api/suppliers/:id`
- `GET/POST /api/purchase-orders`
- `GET/PATCH/PUT/DELETE /api/purchase-orders/:id`
