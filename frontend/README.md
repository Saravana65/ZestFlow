# ZestFlow Frontend

Frontend workspace for the ZestFlow real-time campus food delivery and logistics simulator.

## Tech Stack

- **Framework:** React 19 + TypeScript (strict mode)
- **Build Tool:** Vite (port `5173`, `strictPort: true`)
- **Styling:** Tailwind CSS v4
- **Mapping:** Leaflet + React-Leaflet
- **State & Validation:** Zustand + Zod
- **UI & Animation:** Lucide React + Motion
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

## Scripts

```bash
npm install
npm run dev         # Start Vite dev server on http://localhost:5173
npm run lint        # Run ESLint
npm run typecheck   # Run TypeScript type checking
npm run test        # Run Vitest unit & component tests
npm run build       # Typecheck and build production bundle
npm run test:e2e    # Run Playwright end-to-end tests
```
