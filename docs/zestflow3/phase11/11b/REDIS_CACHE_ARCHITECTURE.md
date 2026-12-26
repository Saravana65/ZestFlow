# Redis Cache Architecture

- **Pattern:** Cache-aside in `RedisService.get_json` / `set_json` with versioned SHA-256 keys (`zf:{env}:cache:{domain}:{version}:{digest}`).
- **Measured Impact on `/ml/predict-eta`:** Under `c=15` (cold/first burst), throughput was `25.7 RPS` (median `477.777 ms`); under `c=30` (warmed cache-aside), throughput rose to **`145.2 RPS`** (median `188.888 ms`) with `0` errors.
- **Privacy Guard:** Private customer order records are never cached in shared global keys.
