# PostGIS Query Analysis

`EXPLAIN (ANALYZE, BUFFERS)` output captured on `bench_spatial_p10` at `100,000` rows (`ST_DWithin(geog, point, 1200, true)`, returning `9,637` rows):

## 1. Without Spatial Index (`100k_no_index`)
```text
Seq Scan on bench_spatial_p10  (cost=0.00..1325868.18 rows=11 width=4) (actual time=378.187..512.934 rows=9637 loops=1)
  Filter: st_dwithin(geog, '0101000020E61000000000000000A85340A4703D0AD7833140'::geography, '1200'::double precision, true)
  Rows Removed by Filter: 90363
  Buffers: shared hit=834
  Planning Time: 0.097 ms
  JIT: Functions: 4, Total 365.008 ms
  Execution Time: 513.641 ms
```

## 2. With GiST Spatial Index (`100k_gist_index`)
```text
Bitmap Heap Scan on bench_spatial_p10  (cost=722.33..171567.23 rows=10 width=4) (actual time=6.064..22.186 rows=9637 loops=1)
  Filter: st_dwithin(geog, '0101000020E61000000000000000A85340A4703D0AD7833140'::geography, '1200'::double precision, true)
  Rows Removed by Filter: 3771
  Heap Blocks: exact=227
  Buffers: shared hit=501
  ->  Bitmap Index Scan on ix_bench_spatial_p10_geog  (cost=0.00..722.33 rows=13590 width=0) (actual time=5.128..5.129 rows=13408 loops=1)
        Index Cond: (geog && _st_expand(...))
        Buffers: shared hit=274
  Planning Time: 0.618 ms
  Execution Time: 23.054 ms
```

## 3. Analysis
- The GiST index reduces execution time from `513.641 ms` to `23.054 ms` (**22.28x** plan execution speedup) and reduces buffer hits from `834` to `501` (`274` index + `227` heap) by filtering `90,363` non-matching rows down to `13,408` bounding-box candidates.
