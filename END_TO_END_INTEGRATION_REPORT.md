# End-to-end integration

See SHARED_SIMULATION_VERIFICATION.md for the measured order and the reproducible verification script. The script uses a real HTTP quote/order, the engineering API and a browser-compatible WebSocket. Offline simulator geometry is not a road-routing verification or a commercial rider GPS feed.

The isolated backend regression run passed 173 tests with three warnings. The suite includes contract snapshots, checkout, timing, pooling behavior, reviews and ETA. These tests supplement the shared HTTP and WebSocket verification. They do not establish a full browser lifecycle.
