# Feature Documentation

| Feature | Description | Status | Relevant files | Remaining limits |
|---|---|---|---|---|
| Navigation | Hash routes for the Home Care Plan and Discovery Engine; links to public evidence and deck | Implemented | `src/App.jsx` | No authentication or account integration |
| AI need organizer | Gemini classifies one user-written need as organize, clarify, no action or fixed safety notice; customer confirms before adding | Implemented; real user testing pending | `src/features/agent/HomeCarePlan.jsx`, `api/organize-need.js` | Model decision quality needs evaluation; note is sent to Gemini |
| Customer-owned plan | User-selected needs and optional dates; no generated intervals or additional service suggestions | Implemented | `src/features/agent/HomeCarePlan.jsx` | State is session-only; no reminders |
| Discovery workflow | Loads 856 deduplicated Apple/Google Play reviews, supports pasted evidence, regex baseline and server-side Gemini classification | Implemented | `src/features/discovery/DiscoveryEngine.jsx`, `api/classify.js` | Only two feedback source types; model labels lack human evaluation |
| Evidence log | Source counts, AI output status, interview summary and evidence limitations | Implemented | `scripts/generate_evidence_page.mjs`, `public/evidence.html` | Golden labels, real AI corrections, and observed MVP sessions remain absent |
| Human research import | De-identifies the five-participant response matrix and separately imports overview metadata | Implemented | `scripts/import_interview_responses.mjs`, `scripts/import_interview_overview.mjs` | P1/P2 lifetime booking totals remain unknown; source metadata is user-reported |
| Metrics and risks | Defines business, leading and guardrail metrics plus limitations | Documented | `public/deck.html` | No first-party cohort data or causal experiment |
| Agent scenario evaluation | 30 clearly labelled synthetic cases and optional endpoint runner | Implemented as test scaffolding | `data/tool_eval_set.csv`, `evals/run_agent_decision_eval.mjs` | No production predictions or real-user evaluation reported yet |
| PDF deck | 10-slide HTML deck rendered to PDF | Implemented | `public/deck.html`, `scripts/export_deck.mjs` | Regenerate after content changes |

## Home Care Plan

1. The user may describe one existing need in the AI organizer.
2. The note is sent to Gemini for a constrained decision.
3. The interface either offers the original note for user confirmation, asks a fixed clarification question, presents a fixed safety notice, or does nothing.
4. No note is added without user confirmation; the user may remove it or optionally choose a date.
5. The prototype does not book, message, export, set reminders or persist a plan after the session.

## Discovery Engine

1. The user loads the public app-review sample or pastes permitted text.
2. The transparent regex baseline provides exploratory theme comparisons.
3. The user may run the server-side Gemini classifier on up to 20 items.
4. AI labels are exploratory until a human-labelled set and error review are completed.
5. Public reviews do not represent silent non-returners or verify actual booking history.
