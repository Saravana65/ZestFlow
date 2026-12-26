# Access Control Matrix

| Role | Permitted Operations (`ROLE_PERMISSIONS`) | Denied Operations |
|---|---|---|
| `Customer` | `orders:create`, `orders:read_own`, `orders:cancel_own`, `reviews:create` | Cross-account orders (`403`), `/metrics` (`403`), `/ws/simulation` (`1008`), fleet/DES controls (`403`) |
| `RestaurantOperator` | `prep:read_own`, `prep:manage_own`, `orders:read_restaurant` | Fleet dispatch, DES controls, `/metrics` |
| `DeliveryPartner` | `assignments:read_own`, `assignments:update_own` | `/ws/simulation` (`1008`), `/metrics` (`403`), DES controls |
| `FleetOperator` | `fleet:operate`, `routing:compute`, `allocation:execute`, `batching:execute`, `quality:execute`, `des:control`, `orders:read_all`, `metrics:read` | Admin-only user/system management |
| `ReadOnlyAnalyst` | `metrics:read`, `benchmarks:read`, `des:read`, `orders:read_all` | Any state mutation (`403`) |
| `EngineeringAdmin` | `admin:all` (full operational, simulation, benchmark, and metrics access) | — |
