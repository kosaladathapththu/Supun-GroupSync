# Database

~~~mermaid
erDiagram
  USERS ||--o{ ENTRIES : authors
  COMPANIES ||--o{ ENTRIES : owns
  COMPANIES o|--o{ ENTRIES : buys
  ENTRIES o|--o{ ENTRIES : settles
  ENTRIES ||--o{ ATTACHMENTS : supports
  ENTRIES ||--o{ REMINDERS : triggers
  USERS ||--o{ EVENTS : performs
  USERS ||--o{ IMPORT_BATCHES : uploads
  IMPORT_BATCHES o|--o{ ENTRIES : supplies
  USERS o|--o{ PERIODS : requests
~~~

Entries hold DECIMAL(19,4) LKR and kind-specific JSON metadata. Revenue slots, seller invoice keys and reminder keys enforce uniqueness. Cancellation, rejection and reversal release financial keys. Parent links identify allocations, filings, plan changes and stock receipts. Buyer balances derive from seller invoices. Batch is an indexed logical link for compatibility with older records. Scope is a JSON list of company IDs. Periods currently cover the group.

The later migrations add append-only reconciliation_records, profile data and parent links on companies, access_profiles and system_settings, private import batch paths, dated reversals, reviewer feedback and encrypted TOTP enrollment data. Original tax deadlines remain on Tax entries. Official extensions are separately published children with evidence.
