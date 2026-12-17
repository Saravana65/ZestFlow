# Advanced Gesture Coordination (`ZestFlow-Mobile`)

- **Horizontal vs. Vertical Isolation**: `VelocityTiltCard` uses `.activeOffsetX([-12, 12])`, and `BottomSheet` uses `.activeOffsetY([-10, 10])` so vertical scrolling and horizontal carousels do not steal each other's gestures.
- **Elastic Overscroll (`ElasticScrollContainer`)**: Applied selectively to horizontal `FoodCategorySection` rather than competing with native vertical `FlatList`s.
- **Destructive Action Safety**: `HoldToConfirmButton` cancels on early release, unmount, or focus loss, preventing accidental cart clear or order cancellation.
