# Frontend

React + TypeScript + Vite frontend for **Cron Job Monitor**.

## Setup

1. Install dependencies:

```bash
bun install
```

2. Copy `.env.example` to `.env` and set `VITE_API_URL` (defaults to `http://localhost:3000`).

## Scripts

```bash
bun run dev     # Start Vite dev server
bun run lint    # Run Oxlint
bun run build   # Type-check and build production bundle (dist/)
bun run preview # Preview production bundle locally
```

For full architecture, design, and testing documentation, see [docs/README.md](../docs/README.md).
