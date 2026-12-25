# Connected checkout

Start the isolated servers as described in BACKEND_INTEGRATION_BRANCH_GUIDE. Open http://localhost:8081/connected and enable Connected Mode. The Home, Orders, Cart and search entries route connected traffic to this surface. Demo Mode retains the original cart, discounts, menus and order store. The customer flow loads the backend catalogue, accepts one restaurant, validates a campus location, shows a five-minute quote and requires an explicit simulated payment selection. No payment data is collected.

Only immediate standard simulation orders are enabled. The receipt shows engine state, server time of creation, campus endpoints and available ETA. OpenFreeMap markers represent pickup and drop-off only. Refresh retrieves server status. Rider movement, customer sockets and Live-Pulse submission are deferred.
