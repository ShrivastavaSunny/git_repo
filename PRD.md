# Urban Company Repeat-Booking Capstone PRD

## Goal

Explore customer-side opportunities to increase the share of eligible customers completing another valid booking within 90 days of a core-category anchor booking. The prototype must not book, message, change prices, offer discounts/memberships, or change professional earnings or management.

## MVP

The Home Care Plan lets a customer describe one need they already identified. A server-side Gemini organizer chooses one constrained action:

- organize the existing need for user confirmation;
- ask a fixed clarifying question;
- show a fixed safety notice and add nothing; or
- take no action.

The user may optionally choose a date. The MVP generates no service intervals, adjacent service suggestions, reminders or account actions, and does not persist notes after the browser session. The note is sent to Gemini for classification; users are warned not to submit personal or sensitive information.

## Research and delivery status

- Discovery workflow: deployed; 856 app-store reviews have first-pass AI labels across two customer-feedback source types. No hand-labelled gold set or real AI corrections yet.
- Primary research: overview reports five real, consented in-person interviews and a separate response matrix contains 47 prompts. Three self-report returning within 90 days and two self-report not returning. The overview's provenance is not independently audited; P1/P2 lifetime booking totals are unknown.
- MVP user testing: no observed real-user sessions documented.
- Metrics and risks: defined in the 10-slide deck, but no first-party cohort data or causal test is available.

## Non-goals

- Booking a service, sending a message, interacting with a customer account, or scraping Urban Company.
- Making maintenance, diagnosis, urgency, safety or provider-quality claims.
- Presenting synthetic evaluation results as customer research.
- Claiming repeat-booking lift without authorized booking data and a causal experiment.

## Remaining release gates

1. Human-label the blind sample and report agreement and failures.
2. Record 2–3 genuine AI corrections.
3. Test the deployed MVP with at least three eligible users on real tasks.
4. Expand permitted public customer-feedback sources.
5. Keep missing P1/P2 totals unknown unless confirmed.
6. Use authorized first-party cohort data and a randomized experiment to evaluate business impact.
