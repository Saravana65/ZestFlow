# ZestFlow — Team Responsibilities

## Person 1 — Backend, Simulation & AI (Current Branch: `feat/backend`)
- Own `backend/`, `contracts/`, and backend/contract documentation in `docs/`.
- Maintain backward compatibility with `docs/API_CONTRACT.md` and `contracts/simulation.schema.json`.
- Publish updated shared contracts to `main` whenever contract changes are agreed upon.
- Implement FastAPI endpoints, WebSocket streaming, simulation state machine, validation, and automated `pytest` coverage.
- Implement Phase 2/3 map grounding, graph search routing, and Live-Pulse modules inside `backend/agents/`, `backend/core/`, and `backend/database/`.

## Person 2 — Frontend & Visualization (`frontend/`)
- Own `frontend/` (React + React-Leaflet UI).
- Develop against the mock server using `contracts/simulation.schema.json` and `docs/API_CONTRACT.md`.
- Consume `WS /ws/simulation` 1000ms snapshots and call REST endpoints (`/orders/create`, `/chaos/*`, `/simulation/*`).
- Surface any contract questions via `docs/API_CONTRACT.md` before changing field expectations.
