# Container Security & Trivy Rescan Report

## Before vs. After Comparison (`HIGH,CRITICAL`)

| Image | Phase 11C Baseline | Phase 11D (`p11d`) | `--ignore-unfixed` (`p11d`) |
| :--- | :--- | :--- | :--- |
| `zestflow3-frontend` | 78 OS CVEs (75 HIGH, 3 CRITICAL) on Alpine 3.21.3 EOS; 0 npm | **0** OS CVEs on Alpine 3.23.4; **0** npm | **0** fixable |
| `zestflow3-backend` | 53 OS CVEs on Debian 13.8; 0 Python | 53 OS CVEs (0 CRITICAL, 53 HIGH) on Debian 13.8; **0** Python | **0** fixable |

## Remediation Details
- `frontend/Dockerfile.zestflow3`: Switched runtime image to `nginxinc/nginx-unprivileged:1.29-alpine` (Alpine 3.23.4) and ran `apk upgrade --no-cache` before dropping to `USER 101`.
- `backend/Dockerfile.zestflow3`: Added `apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*` in the runtime stage before `USER 10001:10001`.
- All remaining 53 HIGH findings in `zestflow3-backend:p11d` are upstream Debian 13.8 packages without vendor-released patches (`--ignore-unfixed` = `0`).
