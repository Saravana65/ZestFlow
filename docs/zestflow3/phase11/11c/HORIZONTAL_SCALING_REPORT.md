# Horizontal Scaling Report

- **Verified Manual Scaling (`kubectl scale deployment zestflow3-backend`):**
  - `2 -> 3` replicas: `deployment "zestflow3-backend" successfully rolled out` (`zestflow3-backend-954c5fcfc-26hng`, `-74qmt`, `-9x587` all `1/1 Running`).
  - `3 -> 2` replicas: `deployment "zestflow3-backend" successfully rolled out`.
- **HPA Note:** Horizontal Pod Autoscaler is not enabled in the single-node 2-vCPU Codespace; all horizontal scaling experiments were bounded to 1–3 replicas on the fixed 2-vCPU host.
