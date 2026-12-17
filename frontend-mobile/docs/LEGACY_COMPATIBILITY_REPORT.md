# Compatibility

The original dashboard continues using POST /orders/create, a single menu_item_id, X-Idempotency-Key and the existing review token mechanism. Customer v1 calls the original grounding function with an explicit owner and a collision-resistant ORD_ identifier. Existing sequential IDs are unchanged for legacy calls. No search algorithm, scheduler, pooling rule, eligibility rule or review aggregation formula was replaced. Customer order writes are separate from the legacy global cache. See PHASE_17C_RUNTIME_QA for coverage and limitations.
