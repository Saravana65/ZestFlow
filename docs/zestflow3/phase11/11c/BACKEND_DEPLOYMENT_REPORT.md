# Backend Deployment Report

- **Image:** `zestflow3-backend:p11c` (multi-stage non-root `uid=10001`, `--workers 1`, `--timeout-graceful-shutdown 15`).
- **Pods Verified:** `zestflow3-backend-954c5fcfc-26hng` (`1/1 Running`) and `zestflow3-backend-954c5fcfc-74qmt` (`1/1 Running`).
- **Probes:** `startupProbe` (`/health/live`), `readinessProbe` (`/health/ready`), `livenessProbe` (`/health/live`), `terminationGracePeriodSeconds: 20`.
- **Resources:** `requests: 100m CPU / 320Mi`, `limits: 750m CPU / 800Mi` (`values-codespaces.yaml`).
