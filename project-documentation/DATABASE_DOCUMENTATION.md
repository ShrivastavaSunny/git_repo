# Database Documentation

## Status

No database or data model exists.

The repository does not contain:

- SQL migrations;
- ORM configuration;
- Prisma/Drizzle/Sequelize models;
- Supabase/Firebase configuration;
- Redis;
- server-side storage;
- customer data tables;
- booking data;
- analytics events.

## Data currently stored

| Data | Storage | Lifetime |
|---|---|---|
| Apple public reviews | `public/data/apple_reviews.json` | Repository/deployment lifetime |
| Google Play public reviews | `public/data/play_reviews.json` | Repository/deployment lifetime |
| Selected household | React state | Page/session memory |
| Selected needs | React state | Page/session memory |
| Anchor date | React state | Page/session memory |
| Handled items | React state | Page/session memory |
| Pasted evidence | React state | Page/session memory |
| Opportunity totals | Computed React state/memo | Page/session memory |

## Privacy implications

The app currently stores no personal identity or account information. Static review data is public data. Pasted evidence is not sent to a server in the implementation; it exists only in browser memory.

Refresh or navigation outside the React app can discard unsaved input.

## Required future schema

A future production implementation would need explicitly consented data models, for example:

- anonymous session;
- household preference;
- service need;
- planning window;
- plan status;
- analytics event;
- consent/audit record.

No such implementation exists, and no schema should be inferred from this prototype.
