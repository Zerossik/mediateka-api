# Filter by type

## Goal

A user can narrow their media list to one type: `book`, `movie`, `series` or `game`. Without a type filter, the list holds every type, as today. The type filter works together with the `status` filter, with sorting and with pages.

## Behaviour

Done when:

### Filter

- `GET /media?type=book` returns only the user's items of type `book`. The same holds for `movie`, `series` and `game`.
- `GET /media` without `type` returns items of every type, as today.
- `totalItems` and `totalPages` count only the items that match the filter.
- The order is the same as without the filter: newest first, or by rating with `sort=rating` (PRD rule 12).
- The response shape does not change: same item fields, same page fields.

### With other parameters

- `type` and `status` combine: `GET /media?type=book&status=completed` returns only completed books.
- `type` combines with `sort` and `order`: the list holds only items of that type, in the requested order.
- `page` and `perPage` work as today (PRD rule 11) over the filtered items. Every matching item appears on exactly one page, and no item repeats across pages.

### Parameter values

`type` follows the same value rules as `status`:

- The value is case-sensitive: `type=Book` returns 400.
- A value other than `book`, `movie`, `series` or `game` returns 400.
- An empty value (`type=`) returns 400.
- `type` sent more than once returns 400.
- Every 400 uses the shared shape `{ message, errors: { field: [...] } }`.

### Docs

- `PRD.md` describes the feature: the List section names the type filter, and open question Q5 asks only about title search.
- `docs/openapi.yaml` describes `type` on `GET /media`: allowed values, case-sensitivity, the 400 for a wrong, empty or repeated value, and that the totals count only matching items. Its text no longer says the list has no type filter.

## Edge cases

- `GET /media?type=game` when the user has no games returns 200 with empty `items`, `totalItems: 0` and `totalPages: 0`.
- `GET /media?type=book&status=planned` when the user has books but none `planned` returns 200 with an empty list.
- `GET /media?type=movie&sort=rating&order=asc` returns movies only: those without a rating first, then rating 1 up to 5.
- `GET /media?type=Book` returns 400.
- `GET /media?type=podcast` returns 400.
- `GET /media?type=` returns 400.
- `GET /media?type=book&type=movie` returns 400.
- A page after the last one returns an empty `items` list, as without the filter.
- An item whose type changed (PRD Q4) appears under its current type only.
- Another user's items never appear in the list, whatever the type (PRD rule 9).

## Out of scope

- Filtering by more than one type in one request.
- Title search (stays open in PRD Q5).
- Changes to the response shape.
- Changes to how `status`, `sort`, `order`, `page` and `perPage` behave.

## Open questions

None. The owner decided every question raised so far.
