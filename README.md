# Box Office

Box Office is a full-stack ticket booking system. Attendees can search an upcoming program, reserve multiple seats, review their tickets and cancel before an event starts. Organizers can publish events, change their details, add seats and remove listings. It uses a React single-page application, HTML5, Tailwind CSS, TypeScript, Express and a SQLite database on disk.

![The event catalog showing dated listings, availability and booking controls](docs/screenshots/catalog.png)

## Run locally

Install **Node.js 24.12 or later** and npm. Run these commands from the repository root.

```sh
npm ci
npm run seed
npm run build
npm start
```

Open [Box Office on localhost](http://127.0.0.1:3001). Choose **Create an account** and register with your email and a password of 8–128 characters. The first seed adds six sample events scheduled relative to the run date. Running the seed again preserves those events and their inventory. You can skip the seed to start with an empty catalog.

Express serves the built frontend and the API on the same port. For frontend development, leave `npm start` running and run `npm run dev` in a second terminal. Open the local URL printed by Vite. Its development proxy sends requests under `/api` to port 3001.

### Organizer access

Register the account in the app first. In a second terminal, run the following command with that account’s email.

```sh
npm run admin -- organizer@example.com
```

Sign out and sign back in. Open **Manage events** to create a listing, edit event details, add seats or delete the listing. Administrator privileges are granted by the local operator. New registrations receive the attendee role.

### Configuration

| Setting | Default | Purpose |
| --- | --- | --- |
| `DB_PATH` | `data/boxoffice.sqlite` | Persistent SQLite file shared by the server, seed and administrator command |
| `PORT` | `3001` | HTTP listener |
| `HOST` | `127.0.0.1` | Listening interface |

All commands use the repository root as their working directory. The server creates its database and tables on first use. The development proxy assumes the default backend port.

## Booking model

A booking reserves an integer number of seats in a SQLite write transaction. The service reads the event, checks its start time and inventory, decrements the seats and inserts the booking under the same write lock. A failed reservation rolls back. The booking stores its owner, event ID, ticket count, booking time, status and total in integer cents. Later price changes leave the original total intact. The interface displays prices in USD.

Only the owner can cancel a confirmed booking before the event starts. Cancellation restores inventory in the same transaction that changes the status. Removing an event archives the listing, preserving booking history and eligible cancellations. Archived event codes stay reserved. Event codes are trimmed and normalized to uppercase before enforcing uniqueness.

Tokens expire after seven days. The database stores token digests and salted scrypt password hashes. The browser keeps its bearer token in session storage. Times are stored in UTC and displayed in the browser’s local timezone.

## HTTP API

Send JSON bodies with `Content-Type: application/json`. Registration and login return `{ token, user }`. Send `Authorization: Bearer <token>` on every protected request. Errors contain an `error` message.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create an account with `email` and `password` |
| `POST /api/auth/login` | Public | Exchange credentials for a session |
| `GET /api/events` | Signed in | List upcoming events in chronological order |
| `GET /api/events/search` | Signed in | Combine name, venue, category, date and price filters |
| `POST /api/events` | Admin | Create an event |
| `PUT /api/events/:id` | Admin | Update supplied event fields |
| `DELETE /api/events/:id` | Admin | Remove a listing |
| `GET /api/admin/events` | Admin | List active listings including past events |
| `POST /api/events/:id/add-seats` | Admin | Add seats with `{"seats": 50}` |
| `POST /api/events/:id/book` | Signed in | Reserve seats with `{"tickets": 2}` |
| `GET /api/bookings/me` | Signed in | List the current user’s bookings |
| `POST /api/bookings/:id/cancel` | Owner | Cancel a confirmed booking before the start |

Example event body

```json
{
  "code": "NIGHT-01",
  "name": "Night Shift",
  "venue": "The Foundry",
  "category": "Concert",
  "startsAt": "2030-07-10T18:00:00Z",
  "price": 19.95,
  "seatsAvailable": 40
}
```

Search accepts case-insensitive substrings in `name`, `venue` and `category`. Use `from` and `to` for inclusive UTC dates in `YYYY-MM-DD` format. Use `minPrice` and `maxPrice` for inclusive dollar amounts. For example, `/api/events/search?venue=foundry&category=concert&maxPrice=35` returns affordable upcoming concerts at matching venues.

## Tests

```sh
npm run typecheck
npm test
npm run coverage
npm run build
npx playwright install chromium
npm run test:browser
```

API tests run against independent on-disk databases and an HTTP server. The browser suite seeds a temporary database and drives the production build on a free local port. Set `CHROMIUM_PATH` to an installed Chrome or Chromium executable to use that browser. Set `CAPTURE_SCREENSHOTS=1` when running the browser suite to refresh the screenshots.

The history includes failing specifications for authentication, events, bookings and browser journeys, the corresponding implementations, and a refactor separating event queries from validation. [Test report](docs/test-report.md)

## Application screenshots

| Customer ticket wallet | Organizer inventory |
| --- | --- |
| ![A confirmed two-ticket booking with its historical total](docs/screenshots/my-bookings.png) | ![Organizer event inventory with edit, add seats and delete controls](docs/screenshots/organizer.png) |

[Mobile catalog screenshot](docs/screenshots/mobile.png)

## My AI Usage

OpenAI Codex was the AI tool used in this assessment. The requester supplied the assessment, selected Node.js and authorized the GitHub submission. Codex read the requirements, wrote the automated tests, implemented the backend and frontend, ran the application, captured the screenshots and drafted this documentation. AI-assisted commits include a co-author trailer.

Using AI made it practical to exercise failure cases alongside the ordinary booking flow. The competing-reservations and double-cancellation tests made the inventory guarantees observable. Browser testing also caught a mistake in the test itself when it looked for a text box even though the name search used an HTML search input. Correcting the selector and running the journey again verified booking and cancellation through the UI.

The development conversation is recorded in the [prompts directory](prompts/).
