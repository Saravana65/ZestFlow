# ZestFlow — Deployment & Free Hosting Evaluation Guide (Phase 10)

## 1. Local & Containerized Deployment (Recommended for Hackathon Demo)
Because `SimulationEngine` maintains shared in-memory state (`orders`, `riders`, `sim_clock`) alongside local SQLite WAL databases, run **exactly one backend worker** (`--workers 1`).

### Local Run
```bash
cd backend
cp .env.example .env   # keep keys empty unless live Gemini/TomTom testing is desired
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1
```
**Offline Backup Mode (zero internet required):**
```bash
OFFLINE_DEMO_MODE=true uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
```

### Docker Run
```bash
docker compose up --build
```
- Uses `backend/Dockerfile` (`python:3.12-slim`, single Uvicorn worker, `HEALTHCHECK` on `GET /health`, persistent volume mounted at `/app/data`).
- Set `CHAOS_ENABLED=false` or configure `ADMIN_API_KEY=<secret>` before exposing any hosted instance publicly.

---

## 2. Free Hosting Evaluation (Verified Against Current Provider Terms)
| Platform | Free Tier | WebSocket Support | Persistent Disk (SQLite) | Cold Start / Limits | Suitability for ZestFlow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Fly.io** | Limited free allowance (card verification often required) | Yes | Up to `5 GB` persistent volumes on base tier | Single instance only for SQLite; idle sleep if configured | **Best cloud option** if card verification is completed |
| **Render** | Free Web Services available | Yes | **No** (Persistent Disks require paid workspace/tier) | Spins down after 15 mins idle, dropping active WS & resetting SQLite | Unsuitable without paid disk |
| **Railway** | No perpetual free tier (trial / usage-based hobby billing) | Yes | Supported (metered per GB/month) | Requires paid/trial credits | Requires billing setup |

**Recommendation:** Run **locally / via Docker Compose** for the hackathon demo (`localhost` or LAN) rather than risking free-tier cold starts or ephemeral disk wipes; use **Fly.io** with a mounted `/app/data` volume and `ADMIN_API_KEY` if cloud hosting is explicitly needed.
