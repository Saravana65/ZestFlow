# ZestFlow — Judge Q&A Preparation

**Q1: How does ZestFlow keep extra API costs at ₹0?**
We use MapLibre GL JS with OpenFreeMap tiles, OpenStreetMap geographic data, OSRM road routing (with an explicit offline schematic fallback), and free-tier Vercel + Render hosting.

**Q2: How is Campus Food Pooling different from naive batching?**
Orders are only pooled if the backend confirms compatible campus drop zones, available rider capacity, and that food stays within its freshness limit.

**Q3: How does customer session security work?**
Hosted web uses `HttpOnly` session cookies proxied through Vercel (`/v1/customer/*`), native Android uses `SecureStore` bearer tokens, checkout IDs use `secrets.token_hex(12)`, and WebSocket tracking requires a one-time `POST /v1/customer/orders/{id}/grant` token.

**Q4: What is the difference between Demo Mode and Connected Mode?**
Demo Mode is a standalone local 105-restaurant experience for offline demos. Connected Mode talks directly to the FastAPI logistics backend with zero silent fictional order fallback.
