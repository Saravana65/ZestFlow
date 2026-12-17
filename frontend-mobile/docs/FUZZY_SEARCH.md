# Typo-Tolerant Fuzzy Search (`utils/fuzzySearch.ts`)

- **Algorithm**: Early-exit bounded Levenshtein distance (`boundedLevenshtein`).
- **Length-Based Thresholds**:
  - `<= 3` chars: `0` edits (exact/prefix only)
  - `4–5` chars: `1` edit (e.g., `Piza` -> `Pizza`)
  - `>= 6` chars: `2` edits (e.g., `Biriyani` -> `Biryani`, `Burgar` -> `Burger`, `Shwarma` -> `Shawarma`, `Mommos` -> `Momos`)
- **Vocabulary Scope**: Runs against the deduplicated `vocabularyTokens` extracted from the local catalogue, and only surfaces `"Did you mean ...?"` when a valid catalogue correction exists.
