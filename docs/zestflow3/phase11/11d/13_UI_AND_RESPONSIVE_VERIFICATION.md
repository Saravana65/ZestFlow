# UI & Responsive Browser Verification

Captured via headless Chromium (Playwright) against live `k3d` Ingress (`http://127.0.0.1:8080`) and port-forwarded Grafana (`:3000`) / Jaeger (`:16686`).

| Artifact | Viewport | Route | Console Errors |
| :--- | :--- | :--- | :--- |
| `artifacts/phase11d/p11d_command_centre_1920.png` | `1920x1080` | `/command-centre` (`ML & System Health`) | `0` |
| `artifacts/phase11d/p11d_command_centre_1440.png` | `1440x900` | `/command-centre` | `0` |
| `artifacts/phase11d/p11d_command_centre_768.png` | `768x1024` | `/command-centre` | `0` |
| `artifacts/phase11d/p11d_command_centre_390.png` | `390x844` | `/command-centre` | `0` |
| `artifacts/phase11d/p11d_customer_app_1440.png` | `1440x900` | `/` | `0` |
| `artifacts/phase11d/p11d_grafana_overview.png` | `1440x900` | Grafana `01 Fleet API Overview` | N/A |
| `artifacts/phase11d/p11d_jaeger_traces.png` | `1440x900` | Jaeger `zestflow-backend` search | N/A |

All 5 application captures recorded `[]` in `artifacts/phase11d/console_errors.json`.
