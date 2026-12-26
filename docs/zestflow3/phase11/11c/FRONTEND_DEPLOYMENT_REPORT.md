# Frontend Deployment Report

- **Image:** `zestflow3-frontend:p11c` (`nginxinc/nginx-unprivileged:1.27-alpine`, `uid=101`, `frontend/nginx.zestflow3.conf` SPA `try_files`).
- **Kubernetes Pod:** `zestflow3-frontend-7dd459558b-g2bcb` (`1/1 Running`).
- **Routing:** `CommandCentrePage.tsx` detects port `8080` and uses `window.location.origin` for API & WebSocket calls without baking dev URLs or admin credentials into the image.
