# ZestFlow 3.0 — Database ER Diagram

```mermaid
erDiagram
    scheduled_orders ||--o{ schedule_revisions : "order_id (ON DELETE CASCADE)"
    scheduled_orders {
        text order_id PK
        text restaurant_id
        text schedule_status
        integer revision
    }
    schedule_revisions {
        serial id PK
        text order_id FK
        integer revision
        text schedule_status
    }
    kot_events {
        text order_id PK
        text fired_at
        text slot_key
    }
    reviews {
        text review_id PK
        text restaurant_id
        double rating
        double created_at_ts
    }
    order_telemetry {
        text order_id PK
        text restaurant_id
        integer freshness_violated
    }
    spatial_locations {
        text id PK
        text entity_type
        double latitude
        double longitude
        geography location_geog
    }
```
