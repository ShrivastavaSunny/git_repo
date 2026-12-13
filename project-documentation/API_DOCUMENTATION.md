# API Documentation

## Runtime APIs

The application has one serverless API for the customer-side AI organizer. It also loads two public, static review files:

The browser application makes only static file fetch requests:

```text
GET ./data/apple_reviews.json
GET ./data/play_reviews.json
POST /api/organize-need
```

The static JSON responses are arrays. Relevant fields are:

| Field | Type | Source |
|---|---|---|
| `source` | string | Export script |
| `rating` | number | App store |
| `title` | string | App store |
| `text` | string | App store |
| `date` | string | App store |
| `url` | string | Export script |

### `POST /api/organize-need`

Accepts one existing customer need as JSON. The note is checked for common identifying details and length before being sent to Gemini. The response is restricted to a decision, service category, and optional fixed clarification code; the endpoint does not book, recommend a provider, or persist the note.

```json
{ "text": "The kitchen tap is leaking." }
```

Possible decisions: `plan_existing_need`, `ask_clarifying_question`, `no_action`, and `safety_notice`. Invalid input returns `400` or `413`; requests over the per-instance limit return `429`; missing provider configuration returns `503`. The current 12-requests-per-minute limit is in-memory and per serverless instance, not a distributed abuse-control system.

## External collection interfaces

### Apple iTunes RSS

`scripts/export_apple_reviews.mjs` requests:

```text
https://itunes.apple.com/in/rss/customerreviews/id=1032480595/sortBy=mostRecent/json
```

This is build/refresh code, not a runtime API. It:

1. makes an HTTP fetch;
2. validates the HTTP status;
3. extracts entries with ratings;
4. writes `public/data/apple_reviews.json`.

### Google Play public package

`scripts/export_play_reviews.mjs` uses `google-play-scraper` with:

- package: `com.urbanclap.urbanclap`
- country: `in`
- language: `en`
- sort: newest
- requested count: 150

It writes `public/data/play_reviews.json`.

## Errors

The evidence loader has no dedicated error state. If a static JSON request fails or returns an invalid response, the code may treat it as an empty collection.

## Other APIs not implemented

- no booking API;
- no customer account API;
- no service provider API;
- no authentication API;
- no reminder API;
- no analytics API;
- no database API;
- no Urban Company scraping endpoint.
