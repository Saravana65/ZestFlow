# ZestFlow Frontend

Frontend workspace for the ZestFlow real-time campus food delivery and logistics simulator.

## Tech Stack

- **Framework:** React 19 + TypeScript (strict mode)
- **Build Tool:** Vite (port `5173`, `strictPort: true`)
- **Styling:** Tailwind CSS v4
- **Mapping:** Leaflet + React-Leaflet
- **State & Validation:** Zustand + Zod
- **UI & Animation:** Lucide React + Motion
- **Mock Server:** Node.js HTTP + `ws` (`mock-server/`)
- **Testing & Quality:** Vitest, React Testing Library, Playwright, ESLint, Prettier

## Environment Setup

Copy `.env.example` to `.env` if custom backend URLs are needed:

```bash
cp .env.example .env
```

Default environment variables:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000/ws/simulation
```

> **Port 8000 Notice:** Both the development mock server (`npm run mock`) and Person 1's FastAPI backend listen on port `8000`. They **cannot** run simultaneously on port `8000`. Stop the mock server before starting the real FastAPI backend, or point `VITE_API_BASE_URL` / `VITE_WS_URL` in `.env` to the appropriate target.

## Scripts

```bash
npm install
npm run dev           # Start Vite frontend on http://localhost:5173
npm run mock          # Start stateful development mock server on port 8000
npm run dev:mock      # Start both mock server (:8000) and Vite frontend (:5173)
npm run lint          # Run ESLint across src/, mock-server/, and tests/
npm run typecheck     # Run TypeScript strict type checking
npm run test          # Run Vitest unit & component tests
npm run build         # Typecheck and build production bundle
npm run format:check  # Check Prettier formatting
npm run test:e2e      # Run Playwright end-to-end tests
```
