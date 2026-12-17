# Time-Decay Formula

- `ageHours = (nowMs - createdMs) / 3_600_000`
- `λ = ln(2) / 6`
- `w = exp(-λ × ageHours)`
- `Live-Pulse Score = Σ(rating × w) / Σ(w)`

| Review age | Expected weight |
|---|---|
| 0 hours | 1.000000 |
| 6 hours | 0.500000 |
| 12 hours | 0.250000 |
| 18 hours | 0.125000 |
| 24 hours | 0.062500 |
| 36 hours | 0.015625 |
| 48 hours | 0.003906 |
