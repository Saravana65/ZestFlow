# ZestFlow 3.0 — PostGIS Spatial Architecture

- **SRID:** WGS84 (`4326`), `geography(Point, 4326)` for meter-accurate geodesic distance.
- **Coordinate Ordering:** `ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography` (X = longitude `[-180, 180]`, Y = latitude `[-90, 90]`).
- **Synchronization:** `location_geog` is a PostgreSQL `GENERATED ALWAYS AS ... STORED` column derived from `longitude` and `latitude`, guaranteeing scalar and spatial representations never diverge.
- **Validation:** `validate_lon_lat()` rejects `NaN`, `Inf`, and out-of-bounds coordinates; database `CHECK` constraints enforce `[-90, 90]` and `[-180, 180]`.
- **Routing Separation:** PostGIS straight-line proximity queries (`ST_DWithin`, `ST_Distance`, `<->`) do **not** replace OSRM, A*, Dijkstra, or GBFS road-network routing.
