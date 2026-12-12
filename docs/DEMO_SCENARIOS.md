# ZestFlow — Reproducible Hackathon Demo Scenarios

Executed cleanly via `cd backend && python -m core.demo_scenarios` (`demo_scenarios.py`). Values below are directly measured from `SimulationEngine` executions.

| Scenario | Algorithm | Orders | Riders Used | Pooled Orders | ETA Before -> After | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **A. Immediate Delivery** | `A_STAR` | 1 | 1 | 0 | `10.02m -> 0.0m` | Completed full state machine through `final_state=DELIVERED` |
| **B. Intelligent Food Pooling** | `A_STAR` | 2 | 1 | 2 | `15.02m / 13.54m` | Shared rider `R1`, `pooled=2`, `freshness_violated=0` |
| **C. Timely Ordering** | `A_STAR` | 1 | 1 | 0 | `55.0m -> 0.0m` | Held in `SCHEDULED_HOLD`, fired KOT on schedule (`kot_fired=True`), `final=DELIVERED` |
| **D. Dynamic Traffic & Kitchen Delay** | `A_STAR` | 1 | 1 | 0 | `11.02m -> 21.55m` | Injected `3.0x` segment traffic + `8.0m` delay (`eta_delta=+10.53m`) |
| **E. Freshness-Sensitive + Surge GBFS** | `GREEDY_BEST_FIRST` | 4 | 2 | 3 | `10.43m -> 10.43m` | Switched to `GREEDY_BEST_FIRST` at 4 orders; isolated `8m` ice cream onto dedicated `R2` (`ice_pooled=False`) |
