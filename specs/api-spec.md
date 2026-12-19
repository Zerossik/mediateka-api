# API docs

## Goal

A person who opens the API in a browser can read what every endpoint does and call it from the same page. The description lives in `docs/openapi.yaml` (OpenAPI) and stays true to the API as it behaves today.

## Behaviour

Done when:

### Access

- `GET /docs` and `GET /docs/` both return the Swagger UI page.
- `GET /docs/openapi.yaml` returns the raw spec, ready to import into other tools.
- The page's own files (Swagger UI scripts, styles, icon) are served from the `swagger-ui-dist` package under `GET /docs-assets/<file>`, outside `/docs`, so that every other path under `/docs/` stays a 404.
- All of these work without a session cookie and for every `NODE_ENV` value, including `production`.

### Content of the spec

- Every endpoint the API serves under `/auth` and `/media` is described: method, path, parameters, request body and every response.
- Each endpoint lists every status it can return, success and error, with an example body that matches what the API actually sends (status code and `message` text).
- Validation errors are described with the shared 400 shape `{ message, errors: { field: [...] } }`. This covers unknown body fields, malformed JSON, an empty update and the rating/status rule (PRD rules 5 and 10).
- Every limit and default from PRD rules 1–4 and 11 is in the spec: allowed types and statuses, `status` default `planned`, title 1–100 characters after trim, rating 1–5, `page` default 1, `perPage` default 20 and maximum 100.
- The business rules a client can observe are stated: rating only for `completed` items, `completedAt` set by the server and kept while the item stays `completed`, rating and `completedAt` cleared when the item leaves `completed`, newest-first ordering, another user's item is a 404 (PRD rules 5–9, 12).
- `/auth/me` and every `/media` endpoint are marked as needing the `session` cookie. `/auth/register`, `/auth/login` and `/auth/logout` are marked as open.
- Where `PRD.md` lists an open question (Q1–Q10), the spec describes the current behaviour as plain fact.
- All text is in English.

### Try it out

- Every endpoint can be called from the page.
- The page sends its calls to the origin it was loaded from, on any host and port.
- After a successful `POST /auth/login` or `POST /auth/register` on the page, later calls from the page are authenticated: the browser keeps the `session` cookie and sends it.
- `POST /auth/logout` on the page ends the session, and later calls to protected endpoints return 401.

### Demo login

- The `POST /auth/login` request body on the page is filled in with the demo user by default: `demo@example.com` / `password123`.
- On a seeded database, a person who sends that body unchanged is logged in as the demo user. `GET /media` then returns the demo user's items, so every endpoint can be tried on demo data with no typing.
- Both hold for every `NODE_ENV` value, including `production`: the page shows the demo login there too, and the production database has the demo user.

### Keeping it current

- `CLAUDE.md` contains the line: "When you change an endpoint, update `docs/openapi.yaml` in the same change."
- `README.md` has a short section that says where the docs page is and how to log in from it.

## Edge cases

- Any other path under `/docs/`, such as `GET /docs/unknown`, returns 404 `{"message":"Route not found"}`.
- `GET /docs-assets/` and any file that is not in `swagger-ui-dist`, such as `GET /docs-assets/unknown`, return 404 `{"message":"Route not found"}`.
- Any method other than `GET` on `/docs`, `/docs/` or `/docs/openapi.yaml`, such as `POST /docs`, returns 404 `{"message":"Route not found"}`.
- A call from the page to a protected endpoint without a login returns 401 `{"message":"Unauthorized"}`, as from any other client.
- An expired session behaves on the page as it does anywhere: 401, and the user logs in again.
- Register on the page creates a real user in the database the server uses.
- On a database without the seed, the demo login returns 401 `{"message":"Invalid email or password"}`, as for any unknown email.
- Changes made on the page as the demo user are real: they change the demo data in the database the server uses.

## Out of scope

- Changes to API behaviour: endpoints, fields, status codes and error messages stay as they are. A mismatch found while writing the spec is reported, and the spec describes the real behaviour.
- CORS, rate limiting and auth changes (PRD Q6 stays open).
- A field on the page to paste a session cookie by hand.
- Offline use of the page.
- A JSON copy of the spec.
- A description of the `/docs` routes inside the spec.
- An automated check that the spec matches the code.
- Translations of the spec.

## Open questions

None.
