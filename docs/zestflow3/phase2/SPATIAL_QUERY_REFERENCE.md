# ZestFlow 3.0 — Spatial Query Reference

Implemented in `backend/database/spatial_repository.py` (`PostGISSpatialRepository`):

- `validate_lon_lat(lon, lat)` — validates finite WGS84 `lon ∈ [-180, 180]`, `lat ∈ [-90, 90]`.
- `upsert_location(...)` — parameterized `INSERT ... ON CONFLICT (id) DO UPDATE`.
- `find_within_radius(..., radius_meters, entity_type, status, limit)` — uses `ST_DWithin(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography, :radius_meters)` and `ST_Distance` in meters.
- `find_nearest(..., entity_type, status, limit)` — uses GiST `<->` nearest-neighbor operator ordered by geodesic distance in meters.

*Note:* These queries compute straight-line geodesic distance and do not replace OSRM, A*, Dijkstra, or GBFS road-network routing.
