# Project Overview

## Repository and delivery

- Repository: `ShrivastavaSunny/git_repo`
- Framework: React 19 with Vite 8
- Production host: Vercel
- No database, authentication, customer account identity or Urban Company integration.

## Product

The project addresses the 90-day repeat-booking goal with two customer-side capabilities:

1. **Home Care Plan:** a Gemini-powered organizer for a need the customer has already identified. It can organize, clarify, take no action, or show a fixed safety notice. The customer confirms before adding a note.
2. **Discovery Engine:** compares public feedback using a transparent baseline and a server-side Gemini classifier.

The organizer does not book, message, recommend a provider, infer a maintenance interval, set reminders or save customer notes after the browser session. Its input is sent to Gemini for classification; users are warned not to submit identifying or sensitive details.

## Evidence status

- 856 unique Apple App Store and Google Play reviews have first-pass AI labels. They are exploratory and not human-validated; these are two feedback source types.
- The participant overview reports five real, consented in-person interviews and the separate response matrix has 47 prompts. Three participants report a return within 90 days and two report no return. These details remain self-reported and are not independently audited.
- Exact lifetime booking counts are available for three interview participants; P1 and P2 remain unknown.
- No human-labelled golden set, real AI-output corrections, or observed MVP usability sessions are documented.
- The interview evidence and public reviews do not establish the selected-month cohort rate or causal retention impact.

## Current validation gates

- Hand-label the 20-item blind sample and review model disagreements.
- Record 2–3 genuine AI corrections and why each was made.
- Run at least three observed MVP sessions with target users.
- Expand permitted customer-feedback sources beyond app-store reviews.
- Obtain P1/P2 lifetime booking totals if available; otherwise preserve them as unknown.
- Use authorized first-party booking data and an experiment to estimate actual 90-day return and causal lift.

Synthetic fixtures and scenario evaluations are test data only and must not be presented as customer research.
