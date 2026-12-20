# ZestFlow project abstract

Students often have a short interval between classes, a limited delivery budget, and a fixed campus handover point. ZestFlow is a campus delivery simulator that connects a student ordering application to an engineering dashboard. The student can choose a campus stop, request a scheduled delivery, opt into pooling, and follow the simulated order. The dashboard observes the same order and simulator clock in the local rehearsal.

The engineering work combines time-weighted road graph search, freshness-aware pooling, backward kitchen scheduling, state-dependent ETA, and a 48-hour review signal. In the archived same-gate three-biryani fixture, pooling reduced dispatched riders from three to one and modeled delivery cost from ₹39.05 to ₹16.85 per student. Mean delivery time rose from 12 to 13.5 minutes. A mixed hot-and-frozen fixture still produced a freshness violation. These are simulator outcomes and do not estimate Swiggy operating costs or field performance.

The release candidate demonstrates a shared customer and dashboard order in a browser, with session-scoped tracking. Full recording remains gated by the remaining checks in [Known limitations](KNOWN_LIMITATIONS.md).
