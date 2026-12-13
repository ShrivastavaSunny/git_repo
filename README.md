# Urban Company 90-Day Repeat Project

A Vite 8 + React 19 customer-side prototype for studying the 90-day repeat-booking challenge.

## Public deliverables

- [Production MVP](https://dist-pink-one-67.vercel.app/)
- [Discovery Engine](https://dist-pink-one-67.vercel.app/#/discovery)
- [AI Evidence Log](https://dist-pink-one-67.vercel.app/evidence.html)
- [10-slide PDF](https://dist-pink-one-67.vercel.app/NL_UrbanCompany_RepeatBooking.pdf)

## Current implementation

- Home Care Plan: a Gemini-powered organizer that chooses to organize an existing need, ask a clarifying question, show a fixed safety notice, or do nothing. The customer must confirm before a note is added. Dates are optional and user-selected; the app generates no maintenance intervals or extra service suggestions.
- Discovery Engine: loads the deduplicated, redacted public review set (856 unique items from Apple and Google Play), with a transparent regex baseline and server-side Gemini classifier. Two official investor documents were reviewed as business context, not customer feedback.
- Gemini 3.5 Flash-Lite produced first-pass labels for all 856 items. They are exploratory and not human-validated; the seeded 20-item blind gold set still needs human labels.
- Customer-feedback source coverage is limited to 2 app-store source types. The supplied interview overview reports five real, consented in-person interviews and the separate response matrix has 47 prompts; this metadata is not independently audited. Two participants' lifetime booking totals remain unknown.
- No real AI corrections or observed MVP usability sessions have been documented. The 30-case agent evaluation set is synthetic and must not be presented as customer evidence.

The working hypothesis is provisional and is not supported by causal retention data. The MVP has no account identity or Urban Company integration; Gemini credentials remain server-side. Do not treat synthetic fixtures or model labels as human-validated evidence.

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` serves the UI only. Use `vercel dev` to exercise the server-side Gemini APIs locally; configure the required environment variables through Vercel's local environment workflow.

## Build and test

```bash
npm run build
npm test
npm run lint
```

Resume or run corpus classification (the runner checkpoints each batch and preserves source metadata):

```bash
npm run classify:corpus -- --endpoint https://dist-pink-one-67.vercel.app/api/classify --model gemini-3.5-flash-lite
```

## Evidence exports

```bash
npm run export:evidence
npm run export:play
```

Evaluate the AI organizer against the clearly labelled synthetic scenarios. This sends 30 test requests to the specified endpoint and does not create user evidence:

```bash
AGENT_EVAL_ENDPOINT=https://your-deployment.example/api/organize-need npm run eval:agent
```

## Deployment

Production deployment is Vercel. GitHub Pages deployment is intentionally not used for this prototype.

## Privacy and scope

The MVP never books, messages Urban Company or professionals, scrapes Urban Company, or changes an account. The browser does not persist customer plans.
