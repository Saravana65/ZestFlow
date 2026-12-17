# Required Backend Extensions (Before Full Production Connected Checkout)

1. **Multi-Item Cart & Customization Support (`POST /orders/create`)**:
   - Current `OrderBaseRequest` in `ZestFlow/backend/models/requests.py` accepts a single `menu_item_id` / `food_item` per order without `items[]`, `quantity`, or paid customization/add-on selections.
   - Required extension (Phase 17C, on an isolated integration branch): support `items: [{ menu_item_id, quantity, customization_option_ids, special_instructions }]` and server-authoritative total/tax/fee calculation.
2. **Idempotency Keys**:
   - Add `Idempotency-Key` support on `POST /orders/create` to safely prevent duplicate orders on mobile network retries.
3. **Session & WebSocket Scoping**:
   - `X-Customer-Session` is a client-generated `sess_<uuid>` header without cryptographic signing; `/ws/simulation` broadcasts global simulation state. Before public deployment, scope WebSocket customer updates and enforce signed session/JWT auth.
4. **Catalogue Scale & Coordinates**:
   - Backend currently serves 5 Keesara/Hyderabad restaurants and 5 campus locations (`17.5080–17.5230, 78.6180–78.6338`), whereas mobile Demo Mode has 105 local restaurants. Mobile Connected Mode restricts discovery/search strictly to the 5 verified backend restaurants.
5. **Browser CORS Origin (`FRONTEND_ORIGINS`)**:
   - `ZestFlow/backend/config.py` currently allows `http://localhost:5173`, `http://127.0.0.1:5173`, and `https://zestflow-frontend-lovat.vercel.app`.
   - Expo Web preview on `http://localhost:8081` requires adding `http://localhost:8081` to `FRONTEND_ORIGINS` on an isolated integration branch before browser-based Connected Mode requests succeed (native Android `fetch` is unaffected by browser CORS).
