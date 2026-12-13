# Remaining Validation Roadmap

| Priority | Remaining item | Required evidence | Owner |
|---|---|---|---|
| P0 | Label the 20-item blind set | Human labels, agreement, class-level errors and adjudication notes | Fellow/reviewer |
| P0 | Document genuine AI corrections | 2–3 reviewed model outputs, corrected labels, rationale and prompt/schema change | Fellow/reviewer |
| P0 | Observe MVP use | At least 3 target-segment users on real tasks; record action accuracy, confusion, unwanted additions and changes | Fellow |
| P0 | Resolve missing interview counts | P1/P2 lifetime completed booking totals, if respondents can confirm; otherwise keep unknown | Interviewer/respondents |
| P1 | Broaden public customer-feedback evidence | Additional permitted sources with URLs, collection method, date and deduplicated counts | Researcher |
| P1 | Evaluate agent action selection | Run the synthetic scenario evaluator, then review failure cases; do not treat synthetic scores as user evidence | Engineer/reviewer |
| P1 | Validate the problem definition | Code interview evidence systematically; include contradictions and alternative explanations | Researcher |
| P2 | Measure 90-day business outcome | Authorized anchor cohort, exclusion logic and completed 90-day follow-up | Urban Company data owner |
| P2 | Establish causal impact | Pre-registered randomized experiment with no-discount constraints and guardrails | Product/data team |
| P2 | Harden public AI endpoint | Rate limiting, abuse monitoring and provider-cost controls | Engineer |

## Evidence rules

- Never fill missing counts, labels, interview observations or user-test outcomes by inference.
- Keep synthetic cases labelled as synthetic and separate from customer evidence.
- Public reviews are not a representative sample of non-returners.
- User research and synthetic model evaluation cannot establish retention lift; that requires authorized booking data and an experiment.
