# ZestFlow — Dish-Level Aspect Sentiment Analysis (`backend/core/sentiment.py`)

## Supported Aspects (10 Dimensions)

`AspectSentimentAnalyzer` evaluates review text across:
- `TASTE`
- `PORTION_SIZE`
- `SPICINESS`
- `FOOD_TEMPERATURE`
- `PACKAGING`
- `PREPARATION_SPEED`
- `DELIVERY_EXPERIENCE`
- `FOOD_QUALITY`
- `ORDER_ACCURACY`
- `VALUE_FOR_MONEY`

Each detected aspect produces `POSITIVE`, `NEGATIVE`, or `NEUTRAL` along with supporting review text evidence.

## Deterministic Baseline & Negation Handling

- Splits sentences on punctuation and contrast conjunctions (`but`, `however`, `although`, `yet`) so mixed reviews evaluate each clause independently.
- Evaluates a 4-token lookback negation window (`not`, `never`, `no`, `wasn't`, `isn't`, `without`, `lack`, etc.) so phrases like *"not spicy"*, *"not fresh"*, *"not enough quantity"*, and *"packaging was not good"* resolve cleanly to `NEGATIVE`, while *"not cold"* resolves to `POSITIVE`.
- Detects quantified kitchen delays (e.g., *"preparation took 40 minutes"* -> `PREPARATION_SPEED: NEGATIVE`).

## Optional Gemini Sentiment Mode (`REVIEW_AI_SENTIMENT_ENABLED`)

- Disabled by default (`false`).
- When enabled, sanitizes review text (`<<<...>>>` untrusted framing stripping embedded instructions), caches results by text hash in SQLite `review_sentiment_cache`, enforces `AIBudgetGuard`, preserves `supporting_review_id`, and falls back deterministically to rule-based extraction on any timeout, quota block, or schema mismatch.
- Never called during the 1-second WebSocket broadcast loop.
