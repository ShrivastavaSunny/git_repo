# Technical Architecture

## Technology

| Area | Implementation |
|---|---|
| Framework | Vite 8.3.8 |
| UI | React 19.3.1 |
| Language | JavaScript ES modules |
| Styling | Plain CSS |
| Data collection | Node scripts plus `google-play-scraper` |
| Browser automation | Playwright |
| Static server | Vite preview/development server |
| Production hosting | Vercel |
| Deployment automation | GitHub Actions workflow for GitHub Pages |

The repository does not contain Next.js. `package.json` does not include `next`, Next-specific directories or Next server/runtime dependencies.

## High-level architecture

```mermaid
flowchart LR
  U[User] --> SPA[React SPA]
  SPA --> R[React state]
  R --> H[Home Care Plan view]
  R --> E[Discovery Engine view]
  E --> J1[Apple JSON]
  E --> J2[Google Play JSON]
  H --> C[Browser-only state]
  H --> A[POST /api/organize-need]
  A --> G[Gemini API]
  B[Node collection scripts] --> J1
  B --> J2
  P[Apple RSS] --> B
  G[Google Play public package] --> B
  V[Vite build] --> D[Static deployment]
  D --> U
```

## Frontend architecture

The frontend is a small component tree contained in `src/App.jsx`:

- `App`
  - navigation state;
  - `Mvp`;
  - `Engine`.

`Mvp` owns household, selected service, anchor date and handled-state data. `Engine` owns pasted text, source selection, loaded evidence and opportunity totals. There is no route library or URL routing; application views are selected with React state.

Global styling has two files:

- `src/index.css`: Vite template/global shell styles.
- `src/App.css`: actual application-specific layout and component styles.

Some template remnants remain, including Vite/React asset files that are not referenced by `src/App.jsx`.

## Backend architecture

The Vercel deployment includes a serverless runtime endpoint for the customer-side AI organizer. It sends a bounded, privacy-screened note to Gemini and returns a constrained decision. The endpoint does not persist notes or perform booking/account actions. A per-instance in-memory rate limit is not distributed.

Evidence collection is performed at build/maintenance time by Node scripts:

- `scripts/export_apple_reviews.mjs`
- `scripts/export_play_reviews.mjs`
- `scripts/export_deck.mjs`

The browser loads static review JSON from `public/data/` and calls `/api/organize-need` only when the customer submits a note to the organizer.

## Database architecture

No database exists.

Persistent repository data is limited to static JSON:

- `public/data/apple_reviews.json`
- `public/data/play_reviews.json`

Runtime customer plan selections are not persisted outside React memory.

## Authentication and authorization

No authentication or authorization exists. The app is fully public and has no account/user identity.

## API communication

There are two static browser fetches and two external collection-time integrations:

| Call | Location | Purpose |
|---|---|---|
| `fetch('./data/apple_reviews.json')` | `src/App.jsx` | Load static Apple review data |
| `fetch('./data/play_reviews.json')` | `src/App.jsx` | Load static Play review data |
| `POST /api/organize-need` | `src/features/agent/HomeCarePlan.jsx` | Classify an existing need through the server-side Gemini integration |
| Apple iTunes RSS HTTP request | `scripts/export_apple_reviews.mjs` | Refresh static Apple data |
| `google-play-scraper` | `scripts/export_play_reviews.mjs` | Refresh static Play data |
| Gemini generateContent HTTP request | `api/organize-need.js` | Return a constrained organizer action |

No runtime Urban Company API or booking/action API is used.

## Data flow

```mermaid
sequenceDiagram
  participant User
  participant React
  participant JSON as Static JSON
  participant Rules as Lexical rules
  participant API as Vercel serverless API
  participant Gemini

  User->>React: Select existing need and optional date
  React->>User: Show customer-owned task list
  User->>React: Submit one note to organizer
  React->>API: POST /api/organize-need
  API->>Gemini: Send screened note with constrained schema
  Gemini-->>API: Structured decision
  API-->>React: Validated action/category
  React->>User: Ask confirmation before adding a task
  User->>React: Paste evidence / load public reviews
  React->>JSON: Fetch static review files
  JSON-->>React: Review records
  React->>Rules: classify(text)
  Rules-->>React: Opportunity labels and weights
  React->>User: Render bars and evidence table
```

## Deployment

The production app is on Vercel. `dist/` contains the built static application and static artefacts. `.github/workflows/deploy.yml` defines a GitHub Actions workflow intended to publish `dist/` to GitHub Pages, but repository Pages configuration was not verifiable from source alone.

The workflow trigger includes `main` and `urbancompany-repeat`.
