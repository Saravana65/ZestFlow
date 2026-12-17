# Checkout Root Cause Analysis (`ZestFlow-Mobile`)

1. **Expo Web Preview Crash (`EMFILE` / `HTTP 500`)**:
   - **Observed Error**: `EMFILE: too many open files, open '.../back-icon-mask.png'` and `HTTP 500 Project is not setup correctly for static rendering` when navigating from `/home` to `/restaurant/[id]` on `http://localhost:8081`.
   - **Root Cause**: `app.json` specified `"web": { "output": "static" }`, causing `expo start --web` to run both the client Metro bundler and `@expo/router-server/node/render.js` SSR bundler simultaneously on Windows, exhausting file handles.
   - **Fix**: Updated `app.json` `"web.output"` to `"single"`.
2. **Stale Checkout Status & Empty Cart Flash (`app/checkout.tsx`)**:
   - **Root Cause**: `useCheckoutStore` set `checkoutStatus = 'completed'` before `router.replace('/order-confirmation/...')`, which could flash `"Your cart is empty"` after `clearCart()` or leave `checkoutStatus` stale if `CheckoutScreen` was re-entered.
   - **Fix**: Reset stale `'completed'` / `'failed'` status on `CheckoutScreen` mount and suppress the empty-cart view while `checkoutStatus === 'completed'`.
