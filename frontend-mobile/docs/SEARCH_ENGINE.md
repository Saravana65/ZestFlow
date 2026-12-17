# Search Engine (`services/searchEngine.ts` & `services/searchIndex.ts`)

## Architecture

- **Lazy Cached Index (`getSearchIndex()`)**: Built once from the 105-restaurant, 1,078-dish catalogue and reused across all keystrokes.
- **Two-Pass Retrieval**:
  1. Direct exact, prefix, multi-word, partial, and synonym (`data/searchSynonyms.ts`) matching.
  2. Bounded Levenshtein fuzzy matching (`utils/fuzzySearch.ts`) triggered only when Pass 1 yields zero matches, preventing noisy false positives.
- **Student Budget Query Parser (`parseStudentBudgetQuery()`)**: Deterministic regex parser extracting price caps (`under ₹150`, `below 200`, `meals under 99`) and dietary hints (`veg`) without any external AI dependency.
