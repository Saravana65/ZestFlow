# Deployment Guide — ZestFlow 3.0

## 1. Local Development (SQLite or PostgreSQL)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```
```bash
cd frontend
npm ci
npm run dev
```

## 2. Docker Compose (PostgreSQL 16.4 + PostGIS 3.4.3)
```bash
docker compose -f docker-compose.zestflow3.yml up -d
cd backend && DATABASE_BACKEND=postgresql alembic upgrade head
```

## 3. Kubernetes (`k3d`) & Helm (`infrastructure/helm/zestflow3/`)
```bash
k3d cluster create zestflow3-dev --agents 0 --port "8080:80@loadbalancer" --wait
docker build -f backend/Dockerfile.zestflow3 -t zestflow3-backend:p11d backend
docker build -f frontend/Dockerfile.zestflow3 -t zestflow3-frontend:p11d frontend
k3d image import zestflow3-backend:p11d zestflow3-frontend:p11d -c zestflow3-dev
helm upgrade --install zestflow3 infrastructure/helm/zestflow3 \
  --namespace zestflow3 --create-namespace \
  -f infrastructure/helm/zestflow3/values-codespaces.yaml \
  --set secrets.postgresPassword=<pg-pass> \
  --set secrets.redisPassword=<redis-pass> \
  --set secrets.jwtSecretKey=<32-plus-char-jwt-secret> \
  --set secrets.adminApiKey=<admin-key>
```
Port-forward observability UIs when needed:
- Prometheus: `kubectl -n zestflow3 port-forward svc/zestflow3-prometheus 9090:9090`
- Grafana: `kubectl -n zestflow3 port-forward svc/zestflow3-grafana 3000:3000`
- Jaeger: `kubectl -n zestflow3 port-forward svc/zestflow3-jaeger 16686:16686`
