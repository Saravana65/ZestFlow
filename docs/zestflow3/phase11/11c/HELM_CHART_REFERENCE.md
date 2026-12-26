# Helm Chart Reference

- **Location:** `infrastructure/helm/zestflow3/` (`Chart.yaml`, `values.yaml`, `values-local.yaml`, `values-codespaces.yaml`, `values-test.yaml`, `values-prod.yaml`, 9 templates).
- **Verified Operations:**
  - `helm lint infrastructure/helm/zestflow3`: `1 chart(s) linted, 0 chart(s) failed`
  - `helm template ...` validated cleanly
  - `helm install` (Rev 1) -> `helm upgrade` (Rev 2) -> failed upgrade (Rev 3, `nonexistent-fail`) -> `helm rollback zestflow3 2` (Rev 4, healthy).
- **Secrets Policy:** No real secrets committed; values files contain `CHANGE_ME` placeholders overridden via `--set` or external secrets (`secrets.create: false` in `values-prod.yaml`).
