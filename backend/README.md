# Backend

Express + Bun backend for **Cron Job Monitor**.

## Setup

1. Install dependencies:

```bash
bun install
```

2. Copy `.env.example` to `.env` and configure MongoDB, Better Auth, OAuth credentials (optional), and notification settings (optional).

## Scripts

```bash
bun run dev        # Watch mode (src/index.ts)
bun run start      # Start server (src/index.ts)
bun run typecheck  # TypeScript check (tsc --noEmit)
bun test           # Unit tests (MongoDB & Redis tests are opt-in)
```

For full architecture, testing, and deployment documentation, see [docs/README.md](../docs/README.md).
