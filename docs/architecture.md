# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List valid activity records newest first and create valid records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team, and the user must belong to that team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. An omitted `members` field defaults to an empty list; reject an explicit `null`. Adding existing members updates each user's team and removes them from their previous team's member list. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address, ignoring email case and surrounding whitespace. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Use the shared API client and a shared data-loading hook; render each capability's content and accessible loading, empty, and error states in its page.
- Logic tier decision: Keep request validation and domain behavior in service functions; return deliberate 4xx responses for invalid input or missing resources.
- Data tier decision: Require each model's contract fields in Mongoose, normalize and uniquely index user emails, and default team members to an empty array.
- Activity tracking approach: Validate activity input and existing user/team IDs, award one point per submitted minute, and timestamp the created activity.
- Team management approach: Require a name and mascot, accept an optional list of existing member IDs, keep each user's team reference and the team's members list consistent when transferring members, and preserve members in list responses.
- Leaderboard approach: Sum activity points per team and assign 1-based ranks in descending point order.
- Workout suggestions approach: Find the user by email, select a workout matching their goal or recent activity, explain the match, and return 404 for an unknown user.

## Test plan

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — Passed (5/5); failures indicate model validation or seed persistence/reconciliation regressions.
- API command: `npm run test:api --prefix octofit-tracker/backend` — Passed (4/4); failures indicate incorrect request validation, status codes, or API response behavior.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — Passed (15/15); failures indicate incorrect API rendering or missing accessible loading, empty, or error states.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — Passed; failures indicate backend TypeScript compilation errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — Passed; failures indicate frontend TypeScript or Vite production-build errors.
