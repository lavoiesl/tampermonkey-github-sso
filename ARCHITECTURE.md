# Architecture

## Overview

This is a Tampermonkey userscript that automates GitHub SSO sign-in for multiple organizations. Instead of manually clicking through 3+ pages per org, you click one button and the script handles the rest.

The core technique is a **URL-routed state machine persisted in a cookie**. Since the SSO flow involves full page navigations (GitHub → IdP → GitHub), the script must survive page reloads. On each page load it reads its state from a cookie, checks the current URL, and decides what to do next.

## Why This Approach

A previous iteration (`reference.js`) relied on the global SSO banner on the GitHub homepage. That banner is rendered inconsistently and broke frequently. This version targets `/settings/sso` directly — a stable page with a predictable DOM structure listing all organizations and their SSO status.

## State Machine

The script operates as a finite state machine. Each state transition corresponds to a page navigation:

```mermaid
stateDiagram-v2
    [*] --> IDLE : page load, no cookie
    IDLE --> SCANNING : trigger button clicked
    SCANNING --> NAVIGATING : orgs found, navigate to first
    SCANNING --> IDLE : no orgs found
    NAVIGATING --> CONFIRMING : on SSO confirmation page
    CONFIRMING --> WAITING_FOR_IDP : submit clicked
    WAITING_FOR_IDP --> BACK_ON_SETTINGS : IdP completes, redirect back
    BACK_ON_SETTINGS --> NAVIGATING : more orgs in queue
    BACK_ON_SETTINGS --> DONE : queue empty
    DONE --> IDLE : cookie deleted
    CONFIRMING --> SKIPPED : retry exhausted
    SKIPPED --> BACK_ON_SETTINGS : navigate to settings
```

### URL Routing Table

| URL Pattern | Cookie State | Action |
|---|---|---|
| `/settings/sso` | absent / idle | Inject trigger button |
| `/settings/sso` | running | Resume: process next org in queue |
| `/orgs/*/sso*` | running | Click submit button (with retry) |
| `/orgs/*/sso*` | absent / idle | No action |

## Sequence of Events (Happy Path)

```mermaid
sequenceDiagram
    participant User
    participant Script
    participant DOM
    participant Cookie
    participant GitHub

    User->>Script: clicks "SSO sign in all"
    Script->>DOM: getPendingOrgs()
    DOM-->>Script: ["org-a", "org-b"]
    Script->>Cookie: saveState({isRunning: true, queue: ["org-b"], currentOrg: "org-a"})
    Script->>GitHub: navigate to /orgs/org-a/sso?return_to=/settings/sso

    Note over Script: Page reload — SSO confirmation page
    Script->>Cookie: loadState()
    Script->>DOM: clickSubmitButton() (with retry)
    DOM-->>GitHub: form POST → IdP redirect

    Note over Script: IdP authenticates → redirect back to /settings/sso
    Script->>Cookie: loadState()
    Script->>Cookie: saveState({completed: ["org-a"], queue: [], currentOrg: "org-b"})
    Script->>GitHub: navigate to /orgs/org-b/sso?return_to=/settings/sso

    Note over Script: Repeat for org-b...

    Script->>Cookie: clearState()
    Script->>DOM: console.log("Complete — 2 signed in")
```

## Module Structure

The source is split into focused modules for testability, then bundled into a single `.user.js` file via esbuild:

```
src/
├── main.js          # Entry point: URL routing and wiring
├── state.js         # Cookie read/write/clear
├── url-matching.js  # URL pattern matchers
├── retry.js         # Generic retry utility
├── flow.js          # State transition logic (startRun, resume, confirm, finish)
└── dom.js           # DOM queries and mutations
```

### Dependencies between modules

```
main.js
├── state.js         (loadState, saveState, clearState)
├── url-matching.js  (isSettingsSsoPage, isSsoConfirmationPage)
├── retry.js         (retry)
├── flow.js          (startRun, resumeFromSettings, handleConfirmationPage)
└── dom.js           (getPendingOrgs, injectTriggerButton, clickSubmitButton)

flow.js
└── url-matching.js  (SETTINGS_SSO_URL constant)
```

## Key Techniques

### Cookie-Based State Persistence

State is stored as URL-encoded JSON in a cookie with a 3-minute TTL. The short expiry acts as a natural timeout — if the IdP flow stalls, the cookie expires and the script returns to idle on the next page load.

```javascript
// State shape
{
  isRunning: true,
  queue: ["org-b", "org-c"],   // remaining orgs
  completed: ["org-a"],         // successful sign-ins
  skipped: [],                  // failed orgs
  currentOrg: "org-b"          // in-flight org
}
```

### Retry with Backoff

The SSO confirmation page may render its submit button asynchronously. The script retries `button[type=submit]` detection up to 10 times at 250ms intervals (2.5s total) before giving up and skipping the org.

### Dependency Injection for Testability

Flow functions accept a `deps` object containing `saveState`, `clearState`, `navigate`, `clickSubmitButton`, and `retry`. This allows unit tests to run without a real browser environment — navigation becomes a mock, DOM clicks become stubs.

### DOM Selectors (from live testing)

| Purpose | Selector |
|---|---|
| Org row | `[data-testid^="sso-org-row"]` |
| Pending sign-in link | `a[href^="/orgs/"][href*="/sso?"]` within row |
| Section heading (button anchor) | `h2.SsoOrgsSettingsList-module__heading__sL_zX` |
| Submit button (confirmation page) | `button[type=submit]` |

These selectors were validated by navigating the actual GitHub SSO flow with Playwright.

## Build

The userscript is assembled from the source modules using esbuild:

```bash
npm run build    # produces github-sso-auto-signin.user.js
npm run test     # vitest with jsdom + fast-check property tests
npm run lint     # biome check
```

The build prepends the Tampermonkey metadata block and bundles all modules into a single IIFE.
