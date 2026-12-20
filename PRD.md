# mediateka-api: Product Requirements

## Product

A REST API where each person keeps a private list of books, movies, series and games they plan to consume, are consuming, or have finished. There is no frontend; clients call the API over HTTP. This is a learning project with fictional data.

**Users:** individuals tracking their own media. Each user sees only their own items.

## Features

- **Accounts:** register, log in, log out, get the current user. Login creates a cookie session.
- **Media items:** create, read, update and delete your own items. An item has a title, type, status, optional rating and completion date.
- **List:** paginated list of your items, newest first or sorted by rating, optionally filtered by status and type.

## Business rules

### Media items

1. Type is one of `book`, `movie`, `series`, `game`.
2. Status is one of `planned`, `in_progress`, `completed`. New items default to `planned`.
3. Title is required, trimmed, 1–100 characters.
4. Rating is a whole number from 1 to 5.
5. Rating is allowed only when the item is `completed`. Sending a rating for any other status is rejected.
6. `completedAt` is set by the server when an item becomes `completed`. Users cannot set or change it. _(Confirmed by owner.)_
7. An item that stays `completed` keeps its original `completedAt`.
8. When an item leaves `completed`, its rating and `completedAt` are cleared permanently. _(Confirmed by owner.)_
9. A user can only see, change or delete their own items. Another user's item behaves as if it does not exist.
10. An update must change at least one field. Unknown fields are rejected.

### List

11. Page size defaults to 20, maximum 100. Page numbers start at 1.
12. Items are ordered newest first (creation time, then id). With `sort=rating` they are ordered by rating instead: `order=desc` (the default) from 5 down to 1, `order=asc` from 1 up to 5. Items without a rating rank below rating 1 in both directions. Items with the same rating, and items without a rating, stay newest first. `sort` and `order` values are case-insensitive; a repeated parameter uses its last value; a wrong value is rejected; `order` without `sort` is ignored.

### Accounts and sessions

13. Email must be valid and unique. It is stored and compared in lowercase.
14. Password is at least 8 characters.
15. A session lasts 7 days from login and is not extended by activity.
16. Login gives the same error for an unknown email and a wrong password.

## Open questions

The owner has not decided these yet. Until they do, keep the current behaviour.

| #   | Question                                                                                                                          | Current behaviour                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Q1  | Is a rating required for a `completed` item? Can a user remove a rating (set it to `null`)?                                       | Optional; cannot be removed except by leaving `completed`. |
| Q2  | Are duplicates allowed (same title and type for one user)? Case-sensitive?                                                        | Allowed.                                                   |
| Q3  | Are all status transitions allowed (e.g. `planned` straight to `completed`, or back)?                                             | Any transition is allowed.                                 |
| Q4  | Can an item's type change after creation?                                                                                         | Allowed.                                                   |
| Q5  | Does the list need title search?                                                                                                  | No title search.                                           |
| Q6  | Who calls the API: only HTTP tools, or a browser frontend on another origin (needs CORS, rate limiting)?                          | No CORS, no rate limiting.                                 |
| Q7  | Should the password have a maximum length? bcrypt uses only the first 72 bytes.                                                   | No maximum.                                                |
| Q8  | Should sessions extend on activity, be limited in number, or support "log out everywhere"? Should expired sessions be cleaned up? | Fixed 7 days; expired ones deleted only when used.         |
| Q9  | Should unknown query parameters on the list be rejected, like unknown body fields?                                                | Ignored.                                                   |
| Q10 | Is 100 characters the right title limit? Should titles be normalised (case, inner spaces)?                                        | 100; only trimmed.                                         |
