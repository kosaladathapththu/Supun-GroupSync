# Same-origin API

Send Accept application/json, cookies and the current X-CSRF-TOKEN for writes. GET /api/session provides the token and user. POST /api/login takes email and password. Refresh session data after login. POST /api/logout invalidates the session.

GET /api/data returns scoped records and role-limited administration data. POST /api/change supports these operations.

| op | Fields |
|---|---|
| add | company, kind, date, reference, amount, optional parent and kind-specific fields in EntryDetails |
| correct | id, amount, reason |
| workflow | id, target, comment |
| period | month, action request/close/lock/reopen, reason |
| preview | multipart file |
| import | key, selected row indices, mapping from source names to IDs |
| rollback | batch, reason |
| company | optional id, name, category, active, code, year_start, reporting_group, details |
| user | optional id, email, name, role, scope array, password for new users |

POST /api/entries/{id}/documents takes a multipart file on an owned draft. GET /api/documents/{id} downloads an authorized document. GET /api/imports/{batch} is for managers. GET /api/export/{pdf|xlsx|csv} accepts month (YYYY-MM), company and search.

Handle 401 by signing in, 403 as denied, 409 by checking current data, 419 by refreshing session, 422 by correcting input and 429 by waiting. Check the register before retrying a write.

POST /api/authenticator takes password and action begin, enable or disable. Supply a new code for enable or disable. Login accepts code. POST /api/forgot takes email and /api/reset requires email, token, password and password_confirmation. Additional change operations include reconcile (entry, state, reason), profile (name, role, permissions) and settings (name, days, tax_types, expenses). Buyers receive limited published invoice and settlement data under incoming.
