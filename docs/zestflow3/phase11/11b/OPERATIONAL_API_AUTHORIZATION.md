# Operational API Authorization

Verified in `backend/tests/test_phase11b_distributed.py::test_operational_endpoints_enforce_rbac`:
- `POST /routing/compute`, `POST /ml/predict-eta`, `POST /allocation/execute`, `POST /batching/execute`, `POST /quality/assess-execute`, `POST /des/start`, `POST /des/run`, `POST /des/compare`: require `(FleetOperator, EngineeringAdmin)`; `Customer` and `ReadOnlyAnalyst` receive `403`.
- `GET /des/runs`, `GET /des/benchmarks`: allow `(ReadOnlyAnalyst, FleetOperator, EngineeringAdmin)`; `Customer` receives `403`.
- When `ZESTFLOW_AUTH_ENFORCED=true`, anonymous requests receive `401`.
