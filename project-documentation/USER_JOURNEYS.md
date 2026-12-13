# User Journeys

## Primary MVP journey

```mermaid
journey
  title Customer creates a 90-day home-care plan
  section Entry
    Open public MVP: 5: Customer
    Choose household type: 4: Customer
  section Need selection
    Identify genuine household needs: 3: Customer
    Select service areas: 4: Customer
    Set latest visit or problem date: 3: Customer
  section Plan
    Review suggested windows: 4: Customer
    Decide a task is genuinely needed: 3: Customer
    Mark an item handled: 3: Customer
  section Follow-up
    Refresh or leave: 1: Customer
    Lose unsaved plan: 1: Customer
```

### Outcome

The intended outcome is awareness and recall, not a booking.

## Discovery engine journey

```mermaid
sequenceDiagram
  participant PM as Product manager/reviewer
  participant App
  participant Evidence as Static JSON
  participant Rules

  PM->>App: Open Discovery Engine
  PM->>App: Paste lines or load public reviews
  App->>Evidence: Fetch static review JSON
  Evidence-->>App: Review text
  App->>Rules: classify each row
  Rules-->>App: labels and weights
  App-->>PM: opportunity bars and evidence excerpts
  PM->>App: Open Evidence Log
  App-->>PM: sources and golden-set summary
```

## Main personas

### Household decision-maker

- manages recurring home maintenance;
- may be influenced by family members or household needs;
- expects a low-effort, useful planning view;
- needs confidence that the app is not pushing unnecessary services.

### Primary research participant

- completed a core booking in the last six months;
- may be a 90-day returner or non-returner;
- can report the post-service period and later workaround behavior.

### Product reviewer or mentor

- evaluates whether the concept follows the assignment;
- tries to complete a real task on the deployed MVP;
- examines evidence and honest limitations.
