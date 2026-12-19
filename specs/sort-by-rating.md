# Sort by rating

## Goal

A user can order their media list by rating, highest or lowest first. Without a sort request, the list keeps its current order: newest first. Sorting works together with the `status` filter and with pages.

## Behaviour

Done when:

### Sort order

- `GET /media?sort=rating&order=desc` returns items from rating 5 down to rating 1, then items without a rating.
- `GET /media?sort=rating&order=asc` returns items without a rating first, then items from rating 1 up to rating 5.
- `GET /media?sort=rating` without `order` returns the same order as `order=desc`.
- An item without a rating ranks below rating 1 in both directions.
- Items with the same rating, including the group without a rating, are ordered newest first: by creation time, then by id. This holds in both directions.
- `GET /media` without `sort` returns items newest first, as today (PRD rule 12).

### With filter and pages

- `status` and `sort` combine: the list holds only items with that status, in the requested order.
- `page` and `perPage` work as today (PRD rule 11). Pages follow the requested order, so every item appears on exactly one page and no item repeats across pages.
- `totalItems` and `totalPages` are the same with or without `sort`.
- The response shape does not change: same item fields, same page fields.

### Parameters

- A query parameter the API does not know is ignored, as today.
- `sort` and `order` values are case-insensitive: `sort=Rating` and `order=DESC` work like `sort=rating` and `order=desc`.
- A known parameter with a wrong value returns 400 with the shared shape `{ message, errors: { field: [...] } }`. This covers `sort` with any value other than `rating` and `order` with any value other than `asc` or `desc`, with or without `sort`.
- A valid `order` without `sort` is ignored: the list is newest first.
- When `sort` or `order` is sent more than once, only the last value counts. That value follows the rules above.

### Docs

- `PRD.md` describes the feature: the List section and rule 12 name the rating sort, and open question Q5 no longer says the list has no sort options.
- `docs/openapi.yaml` describes `sort` and `order` on `GET /media`: allowed values, case-insensitivity, the default direction, where items without a rating go, the tie order, the last-value rule for repeats, and the 400 for a wrong value. Its text no longer says the list has no other sort order.

## Edge cases

- `GET /media?status=planned&sort=rating`: no `planned` item has a rating, so the list is newest first.
- `GET /media?sort=rating&order=asc` when no item has a rating: the list is newest first.
- `GET /media?sort=title` returns 400.
- `GET /media?sort=rating&order=up` returns 400.
- `GET /media?sort=` (empty value) returns 400.
- `GET /media?order=asc` returns the list newest first.
- `GET /media?order=up` (wrong value, no `sort`) returns 400.
- `GET /media?sort=RATING&order=Asc` returns the same list as `sort=rating&order=asc`.
- `GET /media?sort=rating&order=asc&order=desc` returns the list highest rating first.
- `GET /media?sort=rating&sort=title` returns 400, because the last `sort` value is wrong.
- A page after the last one returns an empty `items` list, as without `sort`.
- Another user's items never appear in the list, whatever the sort (PRD rule 9).

## Out of scope

- Sorting by any field other than rating: title, creation date, completion date, type.
- Sorting by more than one field at once.
- Filtering by type (a separate roadmap task).
- Changes to the response shape.
- Changes to how `status`, `page` and `perPage` handle letter case or repeated values.

## Open questions

None. The owner decided every question raised so far.
