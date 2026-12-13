# Product KPI Framework

## KPI definitions

| KPI | Formula | Why it matters | Tracking implementation |
|---|---|---|---|
| 90-day repeat completion | qualifying completed later bookings / qualifying anchor bookings | Direct assignment business metric | Requires consented first-party booking joins |
| Plan activation | users selecting at least one genuine need / users starting the planner | Measures usefulness of the core flow | Add anonymous activation event |
| Need-selection quality | genuine needs confirmed / total need suggestions created | Detects false or unwanted nudges | Add post-selection confirmation |
| Plan revisit | users returning to a plan within 30 days / users activating a plan | Measures whether planning persists and remains useful | Browser anonymous ID or authenticated account |
| Service-category transition | later bookings by category / repeat bookings | Identifies cross-category behavior | Booking analytics |
| Mark-handled rate | handled items / created plan items | Weak proxy for user action, not booking completion | Local or consented event |
| Unneeded-service reports | “no need/not useful” responses / plan creations | Guardrail against pressure | In-app feedback |
| Plan deletion/opt-out | deletions or opt-outs / plan activations | Disengagement guardrail | Analytics event |
| Discovery classification agreement | correct golden labels / 20 or expanded golden set | AI/rule quality | Offline evaluation report |
| Evidence source coverage | items successfully classified per source / source items ingested | Data quality | Ingestion pipeline |
| Evidence load success | successful JSON loads / load attempts | Technical reliability | Client monitoring |
| Time to create plan | time from entry to first plan render | Usability | Performance/user event telemetry |
| Mobile completion rate | completed plan users on mobile / mobile initiations | Usability parity | Device split analytics |
| Cancellation influence | cancellations before planned booking / relevant planned items | Guardrail/proxy | Requires operational integration |

## Primary metric

The product's ultimate metric is the 90-day repeat completion rate defined in the assignment. This prototype currently cannot calculate it.

## Leading indicators

- plan activation;
- user-confirmed genuine need;
- revisit;
- category selection;
- mark-handled.

## Guardrails

- unneeded-service report rate;
- deletion/opt-out;
- customer complaint or distrust;
- false service suggestion rate;
- no increase in cancellation or negative feedback.

## Analytics absent

No analytics SDK, event names or anonymous identifiers exist in source. Local React state cannot support business measurement across sessions or users.
