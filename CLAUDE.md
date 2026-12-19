# mediateka-api

REST API for a personal media list (books, movies, series, games). Express 5, Prisma 7 + SQLite, Zod 4, TypeScript run directly by Node 24 (no build step).

## Docs

- `PRD.md`: product scope, business rules and open questions. Read it before you change validation, status/rating/completion behaviour, or add a feature or endpoint.
- `ROADMAP.md`: planned tasks in priority order. Read it when you choose the next task or finish one.
- `specs/`: one spec per feature. Read the feature's spec before you build or change that feature.
- `docs/openapi.yaml`: OpenAPI description of every endpoint, served with Swagger UI at `/docs` (`src/docs/`).

When you change an endpoint, update `docs/openapi.yaml` in the same change.

## Checks

Run all three before you report a change as done:

```sh
npm run lint
npm run typecheck
npm run format:check
```

## Reuse before you write

Layering: router (wires `validate` + controller) → controller (HTTP only) → service (Prisma). There is no repository layer.

| Need                             | Use                                                                                                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validate body, query or params   | `validate({ body, query, params })` in `src/middleware/validate.ts`. Body replaces `req.body`; parsed query and params land in `res.locals.query` / `res.locals.params`, so controllers read them from there. |
| Require login                    | `authenticate` (`src/middleware/authenticate.ts`); `mediaRouter` already applies it to every route.                                                                                                           |
| Current user in a controller     | `getAuthUser(res)` (`src/middleware/authenticate.ts`)                                                                                                                                                         |
| Session cookie                   | `readSessionToken`, `setSessionCookie`, `clearSessionCookie` (`src/middleware/authenticate.ts`)                                                                                                               |
| Hash a session token             | `hashToken` (`src/helpers/hash-token.ts`)                                                                                                                                                                     |
| Status, rating, completedAt      | `applyCompletionRule` (`src/media/completion-rule.ts`). Every create and update goes through it.                                                                                                              |
| Fields returned for a media item | `mediaSelect` (`src/media/media.service.ts`); it keeps `userId` out of responses.                                                                                                                             |
| HTTP errors                      | `createError(status, message)` from `http-errors`; `errorHandler` turns it into JSON.                                                                                                                         |
| Env vars                         | `env` from `src/config/env.ts`                                                                                                                                                                                |
| DB / logging                     | `prisma` (`src/db/prisma.ts`), `logger` (`src/logger.ts`)                                                                                                                                                     |

Schemas to extend rather than duplicate:

- `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `titleSchema` (module-private), `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`.
- `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema` (email is lowercased).
- `src/config/env.ts`: `envSchema`.

## Gotchas

- **Imports end in `.ts`.** `tsconfig.json` uses `erasableSyntaxOnly`, so write union types and `as const` objects instead of TS `enum`, `namespace` or constructor parameter properties.
- **Prisma enums come from the generated client**: `generated/prisma/enums.ts`. `generated/` is gitignored and created by `npm run setup`.
- **Async handlers need no wrapper.** Express 5 forwards rejected promises to `errorHandler`.
- **Validation errors are `ZodError`.** `errorHandler` maps them to 400 `{ message, errors: { field: [...] } }`. Cross-field rules throw a `ZodError` too (see `applyCompletionRule`), so all 400s share one shape.
- **Request bodies use `z.strictObject`**: unknown keys are a 400. The list query uses plain `z.object`, so unknown query params are ignored.
- **Scope every media query by `userId`.** Another user's item is a 404, never a 403, so its existence stays hidden.
- **Enums, rating 1–5 and title length live only in Zod.** The SQLite columns are plain TEXT/INTEGER, so every write path must validate.
- **`npm run db:reset` deletes all data in `dev.db`.** Ask the user before you run it.
- **`NODE_ENV`** is read by `src/config/env.ts` but is missing from `.env.example`. `production` makes the session cookie `secure`; `test` silences the logger.
