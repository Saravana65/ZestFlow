# Test Coverage Report

Measured via `pytest -q --cov=core --cov=database` in Codespace `shiny-halibut-x5qpjw9j57jv296q6`:

- **Total Backend Tests:** `242 passed in 138.86s (0:02:18)` (`0` failures)
- **Overall Coverage (`core` + `database`):** **`85%`** (`8,264` statements, `1,253` missed)
- **Key Module Coverage:**
  - `core/allocation.py`: `99%`
  - `core/ml_trainer.py`: `100%`
  - `core/ml_inference.py`: `93%`
  - `core/des_simulator.py`: `93%`
  - `database/ml_repository.py`: `100%`
  - `database/quality_repository.py`: `100%`
  - `database/spatial_repository.py`: `95%`
- **Frontend Tests:** `15` test files, **`88 passed in 33.67s`** (`vitest run`).
