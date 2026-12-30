# Application architecture

~~~mermaid
flowchart LR
  React[React SPA] -->|Session and CSRF| Laravel[Laravel routes]
  Laravel --> Scope[Company and role checks]
  Scope --> Ledger[Financial transactions]
  Ledger --> SQL[(MySQL)]
  Laravel --> Private[Private disk]
  Scheduler --> Queue[Database queue]
  Queue --> Reminders[DeadlineReminders]
  Reminders --> SQL
~~~

Vite builds backend/public/ui. Laravel returns the index at root. Hash routing keeps navigation on one origin. TanStack Query fetches the authorized dataset. Laravel gates changes, locks periods and entries, and writes audit events within financial transactions. React derives management reports. Private originals and supporting documents have separate download routes.
