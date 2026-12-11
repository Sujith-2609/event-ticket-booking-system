# Test report

The release was checked on Windows with Node.js 24.22.3, on-disk SQLite databases and headless Google Chrome driven by Playwright.

| Check | Result |
| --- | --- |
| TypeScript strict type check | Passed |
| Vite production build | Passed |
| HTTP integration suite | 13 passed |
| Browser suite | 3 passed |

The API suite measured **98.48% line coverage**, **94.37% branch coverage** and **97.62% function coverage** across the server modules loaded by those tests. These figures cover the API integration run. The browser and CLI checks are reported separately. [Complete API test and coverage output](api-test-results.txt)

## Cases exercised

- **Accounts and access.** Registration, normalized duplicate email handling, password and token storage, login, protected routes and organizer permissions.
- **Catalog.** Upcoming-only ordering, combined inclusive filters, event validation, duplicate codes on create and update, replenishment, edits, removal and visibility of past events in organizer inventory.
- **Booking integrity.** Invalid ticket counts, insufficient stock, competing reservations, historical price totals, per-user history, ownership checks, exact start-time boundaries, cancellation and repeated cancellation.
- **Customer browser journey.** Create an account, filter to a single event, book two tickets, inspect the wallet, cancel, sign out and sign back in.
- **Organizer browser journey.** Grant organizer access through the CLI, sign in, create and edit a listing, add seven seats, check inventory and delete the listing.
- **Mobile browser journey.** Open the catalog at 390 × 844 pixels, verify it fits the viewport and confirm the sold-out event has a disabled booking control.

See the [README](../README.md#tests) to reproduce the checks.
