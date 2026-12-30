# Project: Supun GroupSync

## 1. Project objective

Build a complete, professional, production-oriented, web-based financial intelligence and compliance management system named **Supun GroupSync** for Supun Group of Companies in Sri Lanka.

Develop the application from the beginning. Do not create only a frontend demonstration, static HTML dashboard or UI prototype.

Create a fully functional application with a React frontend, Laravel backend and centralized MySQL database.

The system will be used by the Group CFO, directors, accountants, assistant accountants and authorized management employees.

The main objective is to centralize financial information from multiple companies, monitor financial performance, compare revenue and profitability, manage intercompany transactions, manage outstanding payables and receivables, monitor tax obligations and support management decision-making.

This application is a financial intelligence and management platform. It is not intended to replace every existing ERP, POS, payroll or accounting system.

## 2. Technology stack

Use the following technologies:

- Frontend: React with TypeScript
- Build tool: Vite
- Backend: Laravel with PHP
- Database: MySQL
- UI framework: Tailwind CSS and shadcn/ui
- Charts: Apache ECharts
- Calendar: FullCalendar
- Routing: React Router
- Server state management: TanStack Query
- Form validation: React Hook Form and Zod
- Authentication: Laravel Sanctum
- Authorization: Laravel Policies and role-based permissions
- Excel processing: PhpSpreadsheet or Laravel Excel
- PDF generation: Dompdf
- Background tasks: Laravel Queue
- Scheduled tasks: Laravel Scheduler
- Icons: Lucide React
- Version control: Git and GitHub

Use stable and mutually compatible package versions. Inspect the development environment before installing dependencies.

Use a modular monolith architecture. Do not introduce unnecessary microservices.

The application must be suitable for hosting on a Namecheap VPS running AlmaLinux and cPanel.

The production application should run under one domain:

[https://groupsync.supuncompanies.com](https://groupsync.supuncompanies.com)

Serve the compiled React frontend and Laravel API from the same production origin. Do not require a separate Node.js production server.

## 3. Start development from the beginning

Inspect the current repository and development environment.

If the repository is empty, initialize the complete project.

Create:

- React frontend project
- Laravel backend project
- MySQL database configuration
- Database migrations
- Database seeders
- REST API
- Authentication system
- Application layout
- Environment configuration
- Automated tests
- README documentation
- Windows local development instructions
- Production deployment instructions

Use the current repository. Do not create unnecessary branches or separate repositories.

Recommended project structure:

```
Supun-GroupSync/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── modules/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── utils/
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── Models/
│   │   ├── Http/
│   │   ├── Services/
│   │   ├── Policies/
│   │   ├── Jobs/
│   │   └── Imports/
│   ├── config/
│   ├── database/
│   ├── routes/
│   ├── storage/
│   └── tests/
├── docs/
├── scripts/
├── .gitignore
└── README.md
```

Configure local development for Windows using VS Code, PHP, Composer, Node.js and MySQL.

Do not use SQLite, Firebase, Supabase or browser local storage as the primary production database.

## 4. Branding and UI design

System name: Supun GroupSync

Subtitle: Group Financial Intelligence & Compliance Platform

Tagline: Connect Companies. Control Finances. Drive Growth.

Design a modern enterprise financial application suitable for CFOs, accountants and directors.

Use the Supun GroupSync logo if provided. Otherwise, create a temporary brand placeholder that can easily be replaced.

Preferred colour palette:

- Primary navy: #102A43
- Secondary blue: #2563EB
- Accent orange: #F59E0B
- Success green: #16A34A
- Warning amber: #D97706
- Error red: #DC2626
- Light background: #F5F7FA

Create a professional design similar in quality to modern enterprise financial analytics applications.

Include:

- Collapsible left sidebar
- Top navigation bar
- Global company selector
- Global financial period selector
- Global search
- Notifications
- User profile
- Breadcrumb navigation
- Light and dark modes
- Responsive desktop, tablet and mobile layouts
- Interactive charts
- Sortable and filterable tables
- Loading skeletons
- Empty states
- Error messages
- Confirmation dialogs
- Toast notifications

Do not create an oversized, colourful or childish dashboard. Avoid unnecessary gradients and excessive rounded cards.

Use compact, readable financial tables and meaningful charts.

## 5. Main navigation structure

Create the following sidebar navigation groups.

### Overview

- Executive Dashboard
- Company Dashboard
- Management Alerts

### Financial Intelligence

- Revenue Overview
- Revenue Register
- Advanced Comparisons
- Profit & Loss
- Expense Analysis
- Budget vs Actual
- Financial Consolidation

### Intercompany Finance

- Intercompany Overview
- Accounts Receivable
- Accounts Payable
- Intercompany Transactions
- Payments and Settlements
- Balance Reconciliation
- Aging Analysis

### Operations

- Stock Transfers
- Stock Movement History
- Warehouses and Branches

### Treasury and Compliance

- Financial Calendar
- IRD Tax Obligations
- Tax Payments
- Payment Rescheduling
- Tax Return Submissions
- Cash Flow Planning
- Bank Balances
- Compliance Reports

### Reporting

- Management Reports
- Company Reports
- Comparison Reports
- Excel Import
- Report Export

### Administration

- Company Management
- User Management
- Roles and Permissions
- Approval Centre
- Financial Periods
- Audit Logs
- Notifications
- System Settings
- Backup Management

Only display menu items that the current user has permission to access.

## 6. Company management

The group contains multiple companies and business units.

Initial reporting entities include:

- Supun Super Residency
- Supun Aerosoft Pvt Ltd
- Supun Super Center
- Supun Traders
- Supun Globle Pvt Ltd
- Supun Traders Pvt Ltd
- Fuji Indrustrial Pvt Ltd
- Aerostar
- Camy Smart
- New Camy Smart
- Rodsons
- Keep & Care
- Supun Supermart Pvt Ltd

There is also a stock destination referred to as Blumandal.

Use the uploaded Excel reports to verify company names and spelling.

Do not automatically merge companies with similar names. Supun Traders and Supun Traders Pvt Ltd must remain separate until an authorized user confirms otherwise.

Allow the administrator to classify entities as:

- Legal company
- Subsidiary
- Business unit
- Branch
- Warehouse
- Stock destination

Do not assume Blumandal is a separate legal company. Allow its actual classification to be configured.

Each company must support:

- Company code
- Company name
- Registered name
- Registration number
- TIN
- VAT registration number
- Parent company
- Reporting group
- Address
- Contact information
- Financial year
- Company logo
- Active or inactive status

Allow companies to be added, edited, archived and assigned to reporting groups without changing source code.

## 7. Excel import and historical data

I will provide the following Excel reports:

1. GROUP REVENUE REPORT OCT 2026.xlsx
2. Revenue Report -Jan 25 - Dec 2025.xlsx

These files contain actual Supun Group revenue information.

Before implementing the import logic, inspect both workbooks completely.

Identify:

- Worksheets
- Company names
- Reporting sections
- Monthly revenue columns
- Annual totals
- YTD totals
- Gross revenue
- Net revenue, if available
- Gross profit
- VAT and other tax information
- Comparison percentages
- Formula cells
- Missing values
- Duplicate or inconsistent records

Preserve the original source values and company classifications.

Create an Excel import wizard containing:

1. Upload Excel file
2. Select worksheet
3. Preview detected data
4. Map Excel columns to database fields
5. Validate company names and financial periods
6. Identify missing values and duplicates
7. Display calculation differences
8. Review and approve import
9. Save to MySQL
10. Display import summary

Support both existing report formats and a standardized GroupSync Excel template.

Allow future monthly financial reports to be imported without requiring code changes.

Important rules:

- Never generate fake historical financial records.
- Do not convert missing values into zero.
- Distinguish missing, unreported and confirmed zero values.
- Do not blindly import Excel calculated totals as separate revenue transactions.
- Prevent duplicate imports.
- Recalculate totals from validated source records.
- Preserve original reported totals separately for reconciliation.
- Store the source filename, worksheet, cell reference, import date and imported user.
- Provide import rollback and correction functionality with audit records.
- Do not silently correct inconsistent Excel formulas.
- Flag inconsistencies for accountant review.
- Protect against malicious spreadsheet formulas and unsafe file uploads.
- Do not execute Excel macros.

Keep uploaded financial files private and outside publicly accessible folders.

Do not commit actual financial Excel files, private records or database dumps to GitHub.

If the files are unavailable in the repository or development environment, continue developing the import system and clearly document where they should be placed. Do not invent replacement financial data.

## 8. Executive dashboard

Create a comprehensive dashboard for the Group CFO and management.

Include KPI cards for:

- Total reported revenue
- Net revenue, when available
- External revenue
- Intercompany revenue
- Consolidated revenue
- Gross profit
- Gross profit margin
- Operating profit
- Net profit
- Net profit margin
- Total expenses
- Total receivables
- Total payables
- Overdue receivables
- Upcoming payments
- Upcoming tax obligations
- Outstanding tax liabilities
- Available bank balances
- Expected cash flow
- Pending approvals

Add comparisons against the previous month, same month last year and previous YTD period.

Include interactive charts for:

- Monthly revenue comparison
- Current year vs previous year
- Revenue and profit trend
- Revenue vs expenses
- Revenue contribution by company
- Company performance ranking
- Profit margin ranking
- Quarterly revenue
- Cumulative revenue
- Payables vs receivables
- Tax payment trends
- Upcoming financial commitments

Add a management alerts section displaying:

- Companies with declining revenue
- Companies with negative profit
- Missing financial reports
- Overdue receivables
- Upcoming payments
- Overdue tax obligations
- Unreconciled intercompany balances
- Pending approvals

Every KPI and chart must use actual database records.

Display "Not available" when the required financial information has not been entered.

Never present missing or incomplete financial information as confirmed results.

## 9. Revenue management

Create a complete revenue management module.

Support:

- Monthly revenue entry
- Daily revenue entry where required
- Company-wise revenue
- Branch-wise revenue
- Revenue by category
- Internal revenue
- External revenue
- Gross revenue
- Discounts
- Sales returns
- Applicable taxes
- Net revenue
- Excel imports
- Manual corrections
- Supporting document attachments

Prevent daily revenue records and monthly summary imports from being counted twice.

Configure the authoritative revenue source for each company and reporting period.

Allow accountants to create drafts, submit records for review and correct rejected records.

Published financial reports should use approved records by default.

## 10. Advanced financial comparisons

Make this one of the strongest modules of the application.

Implement a complete Comparison Explorer.

Users must be able to select two or more companies, financial periods and financial metrics.

Include:

- Month-on-month comparison
- Year-on-year comparison
- Year-to-date comparison
- Quarter-on-quarter comparison
- Annual comparison
- Custom date-range comparison
- Company vs company comparison
- Multiple company comparison
- Reporting group comparison
- Branch comparison
- Revenue contribution comparison
- Gross profit comparison
- Net profit comparison
- Profit margin comparison
- Expense comparison
- Budget vs actual comparison
- Tax payment comparison
- Payable comparison
- Receivable comparison
- Cash flow comparison
- Stock transfer comparison

Display:

- Current period value
- Previous period value
- Absolute difference
- Percentage difference
- Growth or decline indicator
- Data completeness
- Comparison period
- Company ranking

Provide the following chart types:

- Grouped bar charts
- Stacked bar charts
- Line charts
- Area charts
- Doughnut charts
- Waterfall charts
- Heatmaps
- Treemaps
- Horizontal ranking charts

Add interactive chart tooltips, zooming, legends and drill-down functionality.

Allow users to switch between absolute values, percentages and contribution shares.

Support reported revenue comparisons and like-for-like comparisons using matching company-period records.

If a previous period value is zero or missing, do not display invalid or misleading growth percentages.

Add Excel and PDF export functionality.

## 11. Profit and Loss management

Create company-wise and group-level Profit and Loss reports.

Allow authorized accountants to import or manually enter financial information.

Support:

- Gross sales
- Sales discounts
- Sales returns
- Net revenue
- Cost of goods sold
- Gross profit
- Other operating income
- Salaries and wages
- Rent
- Electricity
- Transport expenses
- Administrative expenses
- Marketing expenses
- Maintenance expenses
- Depreciation
- Other operating expenses
- Operating profit
- Finance income
- Finance costs
- Profit before tax
- Income tax expense
- Net profit

Support configurable financial account categories and account mapping.

Calculate gross profit, operating profit, net profit and margins using validated financial information.

Provide monthly, quarterly, annual and YTD reports.

Include side-by-side company comparisons.

Allow approved consolidated P&L adjustments.

Do not calculate net profit from revenue alone. If expense or cost information is unavailable, display the relevant profit metrics as unavailable.

## 12. Intercompany financial management

Supun Group companies supply products and services to each other.

For example:

- Aerostar supplies goods to Supun Traders.
- Camy Smart supplies goods to Supun Traders.
- New Camy Smart supplies goods to Supun Traders.
- Stock may be sent to Blumandal.

The supplying company may have an accounts receivable balance. The receiving company may have a corresponding accounts payable balance.

Create a single intercompany transaction that automatically creates the corresponding financial relationship for both companies.

Example:

Aerostar supplies goods worth LKR 1,000,000 to Supun Traders.

- Aerostar receivable: LKR 1,000,000
- Supun Traders payable: LKR 1,000,000

If Supun Traders pays LKR 600,000:

- Aerostar remaining receivable: LKR 400,000
- Supun Traders remaining payable: LKR 400,000

Do not require users to enter the same invoice twice.

Each intercompany transaction must contain:

- Transaction number
- Selling company
- Purchasing company
- Transaction type
- Invoice number
- Invoice date
- Due date
- Description
- Net amount
- Tax amount
- Gross amount
- Paid amount
- Outstanding amount
- Supporting documents
- Approval status
- Reconciliation status

Support:

- Opening balances
- Internal sales invoices
- Internal purchase invoices
- Credit notes
- Debit notes
- Adjustments
- Full payments
- Partial payments
- Multiple payments
- Payment allocation
- Payment reversals
- Disputed balances
- Reconciliation
- Outstanding statements

Use database transactions to ensure both company balances remain consistent.

Prevent duplicate invoices, overpayments and invalid payment allocations unless an explicit approved advance-payment workflow is used.

## 13. Payables and receivables

Create separate Accounts Payable and Accounts Receivable dashboards.

Include:

- Internal balances
- External customer balances
- External supplier balances
- Total outstanding
- Overdue amounts
- Upcoming payments
- Expected collections
- Company-wise balances
- Counterparty-wise statements
- Invoice-level outstanding records

Implement aging analysis:

- Not yet due
- 1–30 days overdue
- 31–60 days overdue
- 61–90 days overdue
- More than 90 days overdue

Create an intercompany balance matrix where rows represent receivable companies and columns represent payable companies.

Allow management to identify which company owes money to which company.

Provide historical balance comparisons as of selected dates using opening balances, transaction dates and payment allocations.

Do not reconstruct historical balances using only today's outstanding amount.

## 14. Stock transfer management

Create a stock movement tracking module.

Support stock transfers between:

- Companies
- Branches
- Warehouses
- Stock destinations

Include:

- Transfer reference
- Source company
- Destination company
- Source warehouse
- Destination warehouse
- Transfer date
- Product or item
- Quantity
- Unit
- Unit cost
- Transfer value
- Dispatch date
- Received date
- Transport information
- Remarks
- Supporting documents

Support statuses:

- Draft
- Pending approval
- Approved
- Dispatched
- In transit
- Partially received
- Received
- Rejected
- Cancelled

Distinguish between:

1. Internal warehouse transfers within the same legal company.
2. Intercompany transfers involving a sale.
3. Intercompany transfers that do not create an immediate sale.

A warehouse transfer must not automatically become revenue.

Only create intercompany financial records when the approved transaction type requires them.

Avoid duplicating transactions that are already recorded in existing ERP systems.

## 15. Financial consolidation

Create a group financial consolidation module.

This is important because summing the revenue of every company can double-count internal sales.

Example:

Aerostar sells goods to Supun Traders for LKR 1,000,000.

Supun Traders sells the goods to external customers for LKR 1,400,000.

Combined individual company revenue is LKR 2,400,000.

Consolidated external revenue is LKR 1,400,000, assuming both companies belong to the same consolidation scope and all other requirements are satisfied.

Implement:

- Configurable consolidation groups
- Company reporting scope
- Internal sales elimination
- Internal purchase and cost elimination
- Intercompany receivable elimination
- Intercompany payable elimination
- Internal income and expense elimination
- Approved consolidation adjustments
- Unrealized intercompany inventory profit adjustments
- Consolidation reconciliation report
- Individual vs consolidated financial reports

Keep original company financial records unchanged.

Consolidation adjustments must be separate, traceable and approved.

Do not treat reported gross sales as consolidated net revenue.

When sufficient financial information is unavailable, mark consolidated results as incomplete or provisional.

Allow the CFO to review and approve accounting policies and consolidation rules.

Do not claim statutory accounting compliance without accountant verification.

## 16. Financial calendar

Create a complete financial calendar using FullCalendar.

This calendar must be created and managed manually by authorized users.

Do not integrate an IRD API.

Do not automatically scrape or synchronize official IRD calendars.

The CFO or accountant will refer to official information and manually create calendar entries.

Support these calendar categories:

- IRD tax payments
- Tax return submissions
- Supplier payments
- Customer collections
- Loan installments
- Salary payments
- Audit deadlines
- Monthly report submissions
- Annual financial statements
- Other financial commitments

Support:

- Monthly calendar view
- Weekly calendar view
- Agenda view
- List view
- Company filters
- Category filters
- Responsible person filters
- Status filters
- Search
- Recurring events
- Calendar event details
- Manual date changes
- Approval workflow
- Reminder notifications
- PDF export

Display calendar events using meaningful category and status colours.

Allow recurring events to be configured for monthly, quarterly and annual obligations. Generated tax dates must be reviewed before being treated as confirmed statutory deadlines.

## 17. IRD tax obligation management

Create a tax management module for Sri Lankan tax obligations.

Provide configurable tax types, including:

- VAT
- SSCL
- Corporate Income Tax
- APIT
- WHT
- AIT
- SET
- Other tax obligations

Do not hardcode tax rates or official deadlines.

Allow authorized users to configure applicable tax types for each company.

Each tax obligation must include:

- Company
- Tax type
- Tax period
- Obligation reference
- Assessment or payment reference
- Total tax payable
- Confirmed official due date
- Planned payment date
- Tax return submission deadline
- Responsible employee
- Payment status
- Submission status
- Approval status
- Notes
- Supporting documents

Allow the CFO and accountants to create, edit, approve and monitor tax obligations.

Provide company-wise and group-wide tax dashboards.

Display:

- Total tax payable
- Total paid
- Total outstanding
- Upcoming tax payments
- Overdue tax payments
- Upcoming return submissions
- Overdue return submissions
- Rescheduled payments
- Tax payment history

Keep tax payment status and tax return submission status separate.

## 18. Tax payments and rescheduling

Allow users to record:

- Full payment
- Partial payment
- Multiple installments
- Payment date
- Payment method
- Bank account
- Payment reference
- Bank slip
- IRD receipt
- Additional notes

Automatically calculate the outstanding balance.

Allow authorized users to request a payment reschedule.

Each rescheduling record must include:

- Original official deadline
- Existing planned payment date
- Requested new payment date
- Outstanding amount
- Rescheduling reason
- Requested user
- Approved user
- Approval date
- Supporting documents

Important:

An internal payment reschedule must never overwrite the original statutory IRD deadline.

Only an official extension, supported by evidence and approved by an authorized user, can change the effective statutory deadline.

An internally rescheduled obligation must still be shown as overdue when the statutory deadline has passed.

Maintain complete rescheduling history.

## 19. Notifications and reminders

Implement an in-app notification system using Laravel.

Provide configurable reminders for:

- 30 days before a deadline
- 14 days before
- 7 days before
- 3 days before
- 1 day before
- On the deadline
- Overdue obligations

Support:

- Tax deadlines
- Return submission deadlines
- Supplier payments
- Customer collections
- Missing reports
- Pending approvals
- Financial period closing

Use Laravel Scheduler and background jobs.

Prevent duplicate reminders.

Allow optional email notifications when SMTP has been configured.

The system must function without external messaging services.

## 20. Cash flow planning

Create a cash flow planning module that connects approved receivables, payables, tax obligations and other financial commitments.

Allow users to enter company-wise bank balances manually.

Track:

- Available bank balances
- Expected customer collections
- Expected intercompany collections
- Supplier payments
- Intercompany payments
- Tax payments
- Salary payments
- Loan repayments
- Other expected expenses

Provide forecasts for:

- Next 7 days
- Next 14 days
- Next 30 days
- Next 60 days
- Next 90 days
- Custom date ranges

Calculate:

Expected closing cash = Opening cash + Expected inflows - Expected outflows.

Include charts for daily and weekly cash flow forecasts.

Highlight projected cash shortages.

Allow scenario planning without modifying actual financial records.

Prevent double-counting obligations that appear in both the payable register and financial calendar.

When viewing consolidated group cash flow, eliminate internal cash movements within the selected consolidation group.

## 21. Budget management

Allow company-wise monthly and annual budgets.

Support:

- Revenue budget
- Expense budget
- Profit budget
- Tax payment budget
- Capital expenditure budget
- Cash flow budget

Support manual entry and Excel import.

Display:

- Budget amount
- Actual amount
- Absolute variance
- Percentage variance
- Favourable or unfavourable variance

Allow budgets to be created in versions and approved.

Preserve previously approved budget versions.

## 22. User roles and permissions

Implement secure authentication and role-based access control.

Initial roles:

### Super Administrator

Full system configuration, user management and technical administration.

### Group CFO

Access all authorized group companies, financial reports, approvals, tax obligations and cash flow information.

### Director

Read-only management dashboards and approved reports.

### Company Accountant

Manage financial records, tax obligations and intercompany transactions for assigned companies.

### Assistant Accountant

Enter financial information, upload reports and submit records for review.

### Warehouse Officer

Manage permitted stock transfers and stock movement records.

### Auditor

Read-only access to authorized financial information, documents and audit logs.

A user can be assigned to one or multiple companies.

Enforce company-level permissions in Laravel backend queries and policies.

Frontend visibility alone is not sufficient.

Allow administrators to create additional roles and configure individual permissions.

## 23. Approval workflows

Implement approval workflows for:

- Revenue imports
- P&L entries
- Financial adjustments
- Intercompany transactions
- Payments
- Stock transfers
- Tax obligations
- Tax rescheduling
- Budgets
- Consolidation adjustments
- Financial period closing

Default workflow:

Draft → Submitted → Under Review → Approved → Published

Also support:

- Rejected
- Correction requested
- Cancelled
- Reversed

Configure approval permissions.

Record who submitted, reviewed, approved or rejected each record.

Support approval comments.

Prevent unauthorized users from approving their own financial entries where separation of duties is required.

Approved financial transactions should not be silently overwritten or permanently deleted.

Use correction and reversal workflows.

## 24. Financial period management

Create financial years and monthly reporting periods.

Support:

- Open periods
- Under-review periods
- Closed periods
- Locked periods

Allow each company to configure its financial year.

Support both calendar-year and financial-year comparisons.

Prevent unauthorized changes to locked periods.

Only authorized users can reopen periods, with a recorded reason and audit history.

## 25. MySQL database design

Design a normalized relational database.

Use migrations, foreign keys, indexes and appropriate unique constraints.

Include tables for:

- companies
- company_groups
- branches
- warehouses
- users
- roles
- permissions
- company_user
- financial_years
- financial_periods
- chart_of_accounts
- financial_account_mappings
- revenue_records
- financial_entries
- profit_loss_entries
- expense_categories
- expense_records
- budgets
- budget_versions
- budget_items
- counterparties
- opening_balances
- intercompany_transactions
- intercompany_transaction_lines
- payments
- payment_allocations
- reconciliation_records
- stock_transfers
- stock_transfer_items
- bank_accounts
- bank_balances
- cash_flow_forecasts
- calendar_events
- recurring_events
- tax_types
- company_tax_registrations
- tax_obligations
- tax_payments
- tax_reschedules
- tax_return_submissions
- tax_deadline_extensions
- consolidation_groups
- consolidation_adjustments
- approvals
- approval_history
- notifications
- reminder_settings
- attachments
- import_batches
- import_rows
- audit_logs
- system_settings

Adjust the schema when necessary to prevent duplicated sources of financial truth.

Use DECIMAL for financial amounts, not FLOAT or DOUBLE.

Use appropriate precision for monetary values, quantities, percentages and unit costs.

Default currency: LKR.

Default timezone: Asia/Colombo.

Use proper date and timestamp storage.

Use database transactions for financial operations.

Create useful indexes for company, reporting period, transaction date, status and counterparty.

## 26. Reports and exports

Create professional printable financial reports with company branding.

Include:

- Monthly revenue report
- Annual revenue report
- YTD comparison report
- Company performance report
- Monthly P&L report
- Consolidated financial report
- Budget variance report
- Intercompany balance report
- Payable aging report
- Receivable aging report
- Tax payment report
- IRD compliance report
- Financial calendar report
- Cash flow forecast
- Outstanding payment report
- Management summary report

Allow export to Excel, CSV and PDF where appropriate.

Reports must include selected filters, reporting period, generated date, company name and relevant data completeness warnings.

Provide formatted LKR amounts with thousand separators and two decimal places where required.

Do not include confidential information in reports for unauthorized users.

## 27. Security requirements

Financial information is confidential.

Implement:

- Secure password hashing
- Laravel Sanctum authentication
- Secure session management
- CSRF protection
- Backend authorization
- Company-level data restrictions
- Rate limiting
- Input validation
- SQL injection protection
- XSS protection
- Secure file uploads
- Private attachment storage
- Authorized document downloads
- Audit logging
- Login attempt protection
- Password reset
- Session timeout
- Optional multi-factor authentication

Never expose database credentials, API secrets or private files in the frontend.

Never commit .env files, real credentials or financial documents to GitHub.

Do not create publicly accessible financial API endpoints.

Do not use default production passwords.

Provide a secure method to create the first administrator.

## 28. Audit logs

Record:

- User
- Company
- Action
- Record type
- Record ID
- Previous values
- New values
- Reason
- Date and time

Track important login events, financial data imports, approvals, payment changes, rescheduling, exports and period-locking actions.

Make audit records read-only through the normal application interface.

Do not store passwords, authentication tokens or other sensitive secrets in audit logs.

## 29. System settings

Create configurable settings for:

- Group name
- Company branding
- Currency
- Timezone
- Financial year
- Tax types
- Approval requirements
- Notification preferences
- Reminder intervals
- Report formatting
- Session timeout
- Financial account categories
- Backup configuration

Do not hardcode settings that authorized administrators should manage.

## 30. Testing requirements

Create automated backend and frontend tests.

Test:

- Login and logout
- Company-level permissions
- Unauthorized API access
- Excel imports
- Duplicate import prevention
- Missing financial data
- Revenue calculations
- Monthly comparisons
- YoY and YTD calculations
- Profit calculations
- Intercompany balance consistency
- Opening balance handling
- Partial payments
- Payment allocations
- Historical outstanding balances
- Aging calculations
- Consolidation adjustments
- Tax obligation creation
- Tax payments
- Tax rescheduling
- Statutory deadline preservation
- Recurring calendar entries
- Notifications
- Approval workflows
- Financial period locking
- Cash flow calculations
- Report exports

Include end-to-end tests for major user workflows.

Verify imported revenue calculations against the original Excel reports.

Create a reconciliation report showing whether imported values match source totals.

Do not claim tests have passed unless they have actually been executed successfully.

Use clearly labelled fictional records only in development and test environments. Do not insert fictional financial records into the production database.

## 31. Deployment requirements

Prepare the application for deployment on a Namecheap VPS with cPanel and AlmaLinux.

Production domain:

[https://groupsync.supuncompanies.com](https://groupsync.supuncompanies.com)

Staging domain:

[https://groupsync-stage.supuncompanies.com](https://groupsync-stage.supuncompanies.com)

Provide instructions for:

- Creating the cPanel account or subdomain
- Creating the MySQL database
- Creating a restricted MySQL user
- Configuring Laravel .env
- Installing PHP dependencies
- Building the React frontend
- Serving Laravel through its public directory
- Configuring React SPA routing
- Running database migrations
- Creating the first administrator
- Setting file permissions
- Configuring HTTPS
- Configuring Laravel Scheduler through cron
- Configuring queue workers
- Configuring email notifications
- Configuring automatic database backups
- Restoring backups
- Updating the application safely
- Rolling back failed deployments

Provide separate development, staging and production configurations.

Include a GitHub Actions workflow for build and test validation.

Do not deploy automatically to the live Supun VPS without explicit authorization.

Do not overwrite an existing website or database.

Do not use destructive production migration commands.

## 32. Documentation

Create:

- README.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/API.md
- docs/LOCAL_SETUP.md
- docs/EXCEL_IMPORT.md
- docs/FINANCIAL_CALCULATIONS.md
- docs/USER_ROLES.md
- docs/TAX_MANAGEMENT.md
- docs/DEPLOYMENT.md
- docs/BACKUP_AND_RESTORE.md
- docs/USER_GUIDE.md
- docs/IMPLEMENTATION_STATUS.md

Include database ER diagrams and application architecture diagrams.

Document financial calculation formulas, data requirements and assumptions.

Explain how to run the project locally on Windows.

Explain how to import the provided Excel files.

Maintain an implementation status document showing completed modules, pending modules, tests and known limitations.

## 33. Development execution order

Implement the application in the following order.

Phase 1:

- Project initialization
- MySQL configuration
- Authentication
- User permissions
- Company management
- Application layout

Phase 2:

- Excel import
- Historical financial data
- Revenue management
- Executive dashboard
- Advanced comparisons

Phase 3:

- Profit & Loss
- Expenses
- Budget management
- Financial account categories

Phase 4:

- Intercompany transactions
- Payables
- Receivables
- Payments and settlements
- Reconciliation
- Stock transfers

Phase 5:

- Financial calendar
- IRD tax obligations
- Tax payments
- Tax rescheduling
- Return submissions
- Notifications

Phase 6:

- Cash flow forecasting
- Financial consolidation
- Management reports

Phase 7:

- Approval workflow completion
- Financial period locking
- Security testing
- End-to-end testing
- Documentation
- Production deployment preparation

Build and test each phase before moving to the next.

Do not stop after creating the initial dashboard.

## 34. Final instructions to Codex

Act as a senior full-stack software engineer, database architect, UI/UX designer, software tester and financial application developer.

Start implementing the project immediately.

Do not only provide an explanation, development plan or sample code in the response. Create the actual application files in the repository.

Make reasonable technical decisions when requirements are not fully specified. Document important assumptions. Do not invent accounting policies, tax deadlines or actual company financial values.

If a dependency or development tool is unavailable, identify the exact blocker and continue implementing all unaffected functionality.

Make all buttons, forms, filters, charts, tables, imports, exports and navigation functional.

Avoid placeholder pages and hardcoded dashboard data.

Ensure all financial records are connected to the MySQL database through the Laravel backend.

Prioritize financial accuracy, security, maintainability and usability.

Maintain professional and consistent UI design throughout the application.

Do not unnecessarily remove implemented functionality when developing new modules.

Regularly run available builds, lint checks and tests.

At the end, provide:

1. Completed features.
2. Pending features and limitations.
3. Database setup instructions.
4. Environment configuration instructions.
5. Local startup commands.
6. Administrator account creation instructions.
7. Excel import instructions.
8. Test results.
9. Production deployment instructions.

The final objective is a fully functional, secure, modern, web-based group financial management platform named Supun GroupSync, ready for staging, financial validation and eventual deployment on the Supun Group VPS.