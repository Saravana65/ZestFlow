# End-to-end integration

See SHARED_SIMULATION_VERIFICATION.md for the measured order and the reproducible verification script. The script uses a real HTTP quote/order, the engineering API and a browser-compatible WebSocket. Offline simulator geometry is not a road-routing verification or a commercial rider GPS feed.

The isolated backend regression run passed 173 tests with three warnings. The suite includes contract snapshots, checkout, timing, pooling behavior, reviews and ETA. These tests supplement the shared HTTP and WebSocket verification. They do not establish a full browser lifecycle.

The final launcher matched ORD_9cdac66682318dbde3afd06b across the customer receipt, engineering snapshot and customer socket. It reported RIDER_WAITING_AT_RESTAURANT, ETA 9.68 minutes and a 6000-paise discount. The engineering listener rejected an untrusted Host with 403. A previous verification run timed out during checkout while the backend continued the order, so the verifier now allows a 90-second response and preserves the same key on replay.

Fresh npm installs did not make Expo, Vite, TypeScript and Vitest executables available before the integration run. Browser verification could not connect to the Expo dev listener. Original Vite build and test commands could not invoke their tools. TypeScript, Jest, Expo Doctor and Expo export in the isolated worktree remain unverified. Connected pooling, scheduled Reverse KOT, cancellation and delivered-order review are covered by backend regressions but were not all replayed in a synchronized browser session.
