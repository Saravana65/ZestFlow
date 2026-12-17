# Review Sentiment (`services/sentimentService.ts`)

- Lightweight deterministic keyword and negation-aware classifier (`positive`, `neutral`, `negative`, `mixed`, `insufficient`).
- Uses selected tags (`data/reviewTags.ts`) and normalized written feedback tokens.
- Never calls Gemini or any external AI service, and never overrides explicit star ratings.
