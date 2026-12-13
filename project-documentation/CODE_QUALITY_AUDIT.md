# Code Quality and Evidence Audit

## Addressed in the current implementation

- Server-side Gemini is used for discovery classification and customer-need organization.
- AI output is constrained to an action/category schema and rejected if it violates the allowed result contract.
- Customer-entered tasks are not added without explicit confirmation.
- Unsupported hardcoded maintenance intervals were removed; dates are optional and user-selected.
- The organizer does not book, message, export, set reminders or persist a plan.
- Input length is bounded; provider errors are surfaced, with bounded retries for transient HTTP errors.
- Common contact details and identifying-number patterns are rejected before Gemini; a per-instance 12-request/minute limit is in place but is not distributed.
- Unit/API tests, lint, production build and focused browser tests cover core behavior.

## Evidence and product risks still open

### AI quality is not human-validated

- 856 app-store reviews have first-pass model labels, but no 20-item human-labelled golden set or agreement score is available.
- The 30-case agent evaluation data is explicitly synthetic; it is not user evidence or a human gold set.
- No 2–3 real model corrections are documented.

### Discovery source coverage is narrow

- Customer-feedback evidence covers Apple and Google Play only. Public-review selection bias remains; the proxy-silent heuristic is not a sample of silent non-returners.
- User statements and feedback do not verify booking history or the 90-day business metric.

### Primary research gaps

- The overview reports five real, consented in-person interviews and the supplied response matrix has 47 prompts. Fieldwork metadata is not independently audited.
- P1 and P2 lifetime booking totals are unknown.
- The sample is small and purposive; no second coder, member check or reliability score exists.

### MVP validation and business impact

- No observed real-user usability sessions are documented.
- The AI organizer needs evaluation against synthetic cases and then with at least three target users.
- No first-party monthly anchor cohort, baseline return rate or causal experiment is available.
- Customer notes are sent to Gemini; avoid personal and sensitive data. The prototype does not persist notes, but provider handling follows the provider's terms.

## Operational follow-up

- Run `npm run eval:agent` against an explicitly chosen endpoint to collect a synthetic scenario report. Do not describe that report as user testing.
- Add durable, distributed abuse controls before broad external use of the public AI endpoint.
