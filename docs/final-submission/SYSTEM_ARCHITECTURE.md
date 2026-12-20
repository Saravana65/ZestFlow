# System architecture

![Shared local architecture](diagrams/01-system.png)

The synchronized rehearsal uses one FastAPI lifespan and one simulation clock. The customer listener exposes a narrow catalogue and order surface. The engineering listener is bound to loopback and holds operational controls. The browser interfaces run on separate local ports. The order ID is the common evidence across quote acceptance, simulator state and support telemetry.

```mermaid
flowchart LR
    C["Expo customer UI · 8092"] --> CA["Customer listener · 8293"]
    D["Vite dashboard · 5173"] --> EA["Engineering listener · 8294"]
    CA --> E["One FastAPI lifespan and simulation engine"]
    EA --> E
    E --> S["Disposable SQLite · receipts and cache"]
    E --> CA
    E --> EA
    CA -->|Owned order events| C
    EA -->|Simulation snapshots| D
```

Local checkout uses loopback HTTP. The deployed customer site uses HTTPS and the customer API boundary, including scoped WebSocket grants. Those hosted engineering and customer paths still target separate Render services. See the [security verification](../../SECURITY_VERIFICATION.md) and [deployment report](../../RENDER_VERCEL_CONNECTION_REPORT.md).

## Presentation figures

Each PNG is 3200 × 1800. SVG versions retain editable labels and shapes. Regenerate from the [source data](diagrams/diagram-data.json) with `python docs/final-submission/diagrams/render.py`.

| Figure | PNG | Editable SVG |
|---|---|---|
| ZestFlow system architecture | [PNG](diagrams/01-system.png) | [SVG](diagrams/01-system.svg) |
| Customer and engineering interfaces | [PNG](diagrams/02-interfaces.png) | [SVG](diagrams/02-interfaces.svg) |
| Shared backend and API boundaries | [PNG](diagrams/03-api.png) | [SVG](diagrams/03-api.svg) |
| Order lifecycle | [PNG](diagrams/04-lifecycle.png) | [SVG](diagrams/04-lifecycle.svg) |
| A* and GBFS switching | [PNG](diagrams/05-routing.png) | [SVG](diagrams/05-routing.svg) |
| Campus Food Pooling | [PNG](diagrams/06-pooling.png) | [SVG](diagrams/06-pooling.svg) |
| Reverse KOT scheduling | [PNG](diagrams/07-reverse-kot.png) | [SVG](diagrams/07-reverse-kot.svg) |
| Dynamic ETA by delivery state | [PNG](diagrams/08-eta.png) | [SVG](diagrams/08-eta.svg) |
| Live-Pulse review engine | [PNG](diagrams/09-live-pulse.png) | [SVG](diagrams/09-live-pulse.svg) |
| WebSocket synchronization | [PNG](diagrams/10-sockets.png) | [SVG](diagrams/10-sockets.svg) |
