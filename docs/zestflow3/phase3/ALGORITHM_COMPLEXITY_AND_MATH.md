# ZestFlow 3.0 — Phase 3 Algorithms & Complexity Reference

| Algorithm | Mathematical Guarantee | Time Complexity (Binary Heap) | Space | Notes |
|---|---|---|---|---|
| **Dijkstra** | Optimal (non-negative weights) | $O((V + E)\log V)$ | $O(V)$ | Baseline reference |
| **A\*** | Optimal (admissible Haversine / $v_{\max}$) | $O((V + E)\log V)$ | $O(V)$ | Fewer nodes than Dijkstra; Haversine trig adds per-edge CPU cost in Python |
| **GBFS** | **Not optimal** | $O((V + E)\log V)$ | $O(V)$ | Observed up to `27.03%` optimality gap on 50k grid |
| **Bidirectional Dijkstra** | Optimal (directed `adj` + `reverse_adj`) | $O((V + E)\log V)$ | $O(V)$ | Stopping condition: $\text{top}_f + \text{top}_b \ge \mu$ |
| **Bidirectional A\*** | Optimal (consistent avg potential $p_f(u)=\frac{1}{2}(h_f(u)-h_r(u))$) | $O((V + E)\log V)$ | $O(V)$ | `2,029.9` vs `2,563.6` nodes on 10k grid |
| **ALT (6 landmarks)** | Optimal (triangle inequality lower bound) | Preprocessing $O(k(V+E)\log V)$; fast query | $O(kV)$ | `5.183ms` median (`252.2` nodes) vs Dijkstra `80.327ms` on 10k grid |
| **Yen's K-Shortest** | Top-$K$ loopless paths | $O(K V (V + E)\log V)$ | $O(KV)$ | Returns up to $K$ distinct loopless alternatives |
