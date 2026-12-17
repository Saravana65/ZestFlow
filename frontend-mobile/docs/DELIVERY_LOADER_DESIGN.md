# Delivery Loader Design (`DeliveryLoader`)

- **Components**: `components/common/DeliveryLoader.tsx`, `AnimatedClockRing.tsx`, `ZestFlowMascot.tsx`.
- **Composition**: Theme-aware background, indeterminate rotating orange progress arc (`1400ms` linear loop, static under reduced motion), original ZestFlow courier badge character checking wristwatch, and friendly status text (`"Great food takes good timing"`).
- **Honesty**: Indeterminate ring only; never displays fabricated progress percentages. Integrated in `app/showcase/motion-lab.tsx` and exported for async loading states.
