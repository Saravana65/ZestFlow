# Distributed Simulation Lifecycle

- Any replica receiving `/des/runs/{run_id}/pause|resume|stop|cancel` executes locally if owned, or forwards via Redis `sim_ctrl` + awaits owner ACK (`zf:{env}:sim:{run_id}:ack:{cmd_id}`).
- Verified live across Kubernetes pods: simulation started on Pod A (`954c5fcfc-26hng`) was queried, paused (`PAUSED`), resumed (`RUNNING`) on Pod A, and cancelled (`CANCELLED`) on Pod B (`954c5fcfc-74qmt`).
