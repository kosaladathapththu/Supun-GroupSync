# Development status

The application is for local validation. No public deployment, accounting sign-off or production data import has taken place.

| Area | Implemented | Further work |
|---|---|---|
| Identity | Sanctum sessions, seven built-in roles, scope checks, user administration, optional TOTP and SMTP reset flow | Custom restriction profiles are supported. Remaining work includes verified email delivery, lost authenticator recovery and independent security review |
| Master data | Codes, classification, archive, group and fiscal month | Registration history, managed logo files and group membership history |
| Imports | Both historical layouts, GroupSync sheet, source retention, preview, correction and atomic rollback | Multi-row layouts, broader scoped imports and independent source review |
| Financial | Daily or monthly source, exact amount reporting, P&L components, category and version labels, paired comparison | Full account mappings, complete daily coverage checks, line-level budget version governance and report packs |
| Internal trade | One invoice or opening balance, dated allocations, notes, settlements, dispute and confirmation history, aging and matrix | Split allocations, external party master data and full reconstructed historical plans |
| Stock | Product, unit cost, quantity, movement type, dispatch by publication and partial receipts | Multi-item dispatch, distinct transport stages and optional linked sale |
| Tax | Original deadlines, payment plans, payments, returns, private evidence, periodic drafts, queued notifications | Tax registration history and SMTP delivery validation |
| Reporting | Management alerts, projections, CFO policies and provisional consolidation, register exports and print views | Fully validated scope eliminations, complete inventory adjustments, recurring financial reporting |
| Operations | MySQL migrations, unit, feature and browser tests, CI configuration and deployment guides | Staging exercise, scheduled offsite backups and full restore rehearsal, pagination, concurrency and load tests |

Group periods currently freeze on request. Partial months may be represented by a single daily entry. A submitted source may be incomplete even when monthly checks match. Review historic correction dates and reporting group membership explicitly. Performance of the full ledger query and large JS bundle needs evaluation. No automated task should be interpreted as a statutory calendar feed.

## Local checks on 30 December 2026

- PHP 8.5.4, Laravel 12 and MySQL 8.0.46. All ten migrations ran locally. The development database contains 14 seeded entities, no accounts and no financial entries. Use the administrator and reviewer commands in [Local setup](LOCAL_SETUP.md).
- PHPUnit passed 18 tests with 172 assertions each on in-memory SQLite and disposable MySQL. The test suite covers role and company restrictions, correction and approval, closure and lock, tax extensions, reminder deduplication, intercompany settlement and independent reconciliation, policy approval, stock receipt limits, uploads, workbook validation, import rollback, authentication and password recovery.
- Node 24 passed 8 calculation tests. TypeScript and Vite built the application. Vite warned about a roughly 1.83 MB minified main chunk. No frontend lint script is configured.
- One headless Edge test created a fictional draft and published it with another account. It opened administration, reporting, calendar and workflow screens. This is a smoke test, not exhaustive interaction coverage.
- Read-only inspection of both supplied workbooks found 120 monthly positions in the first and 240 in the second. Missing counts were 0 and 34 respectively. No monthly cached-total discrepancy reached LKR 0.01. Source formulas, classifications and accounting accuracy are not independently certified.
- Laravel dispatched the hourly deadline job and processed it with a local queue worker. Continuous workers must be started separately. No email was sent. A separate fictional test schema backup was encrypted, read back and restored into an isolated schema with matching counts and aggregate amount.
- The application root returned HTTP 200 and the unauthenticated financial data request returned HTTP 401. The CI workflow was added locally and has not run on GitHub.

## Additional gaps

No VPS changes were made. Complete the security and accounting reviews before staging with sensitive data. The UI uses React and Tailwind with native controls. The requested shadcn migration, complete navigation taxonomy, full comparison chart catalogue, per-report branded Excel/PDF downloads, per-company periods, full audit history for scoped auditors, ERP integration controls, all alert types and production session and performance verification are pending. The group administrator and CFO should validate tax bases, daily coverage, account mappings, inventory recognition, cash timing and approved eliminations. No general accounting policy is supplied by the application.
