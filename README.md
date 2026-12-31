# Supun GroupSync • development build
This is a working first implementation for controlled local testing. Do not use it for official statements, tax filings or production data entry. Original specifications in docs/requirements.md describe the target, not completed work. No uploaded workbooks, passwords or production records are included.

## Current local instance

[Open GroupSync](http://127.0.0.1:8136) on this workstation. The dedicated MySQL 8 instance uses port 33316. For restart and administrator setup see [Local setup](docs/LOCAL_SETUP.md). Use the following fresh-install instructions only on a new installation.

See [Implementation status](docs/IMPLEMENTATION_STATUS.md), [User guide](docs/USER_GUIDE.md), [API](docs/API.md), [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [Roles](docs/USER_ROLES.md), [Calculations](docs/FINANCIAL_CALCULATIONS.md), [Tax](docs/TAX_MANAGEMENT.md), [Import](docs/EXCEL_IMPORT.md), [Deployment](docs/DEPLOYMENT.md) and [Recovery](docs/BACKUP_AND_RESTORE.md).

## Windows setup in VS Code
Use PHP 8.4 CLI and web PHP with bcmath, ctype, curl, dom, fileinfo, gd, mbstring, openssl, pdo_mysql, tokenizer, XML and zip. Install Composer 2, MySQL 8 and Node 22.12+ with npm. Use pdo_sqlite only for isolated PHPUnit tests. Check php --ini if an extension is missing.

In MySQL as a database administrator, use a fresh schema and replace the example password with a unique secret.

~~~sql
CREATE DATABASE groupsync CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'groupsync'@'localhost' IDENTIFIED BY 'REPLACE_WITH_RANDOM_SECRET';
GRANT ALL PRIVILEGES ON groupsync.* TO 'groupsync'@'localhost';
~~~

From the extracted project root in PowerShell run

~~~powershell
cd backend
Copy-Item .env.example .env
composer install
php artisan key:generate
~~~

Edit backend/.env in VS Code. Set APP_URL=http://127.0.0.1:8000, DB_CONNECTION=mysql, DB_HOST=localhost, DB_PORT=3306, DB_DATABASE=groupsync, DB_USERNAME=groupsync and DB_PASSWORD to the quoted password. Keep the generated APP_KEY private and stable. Use a dedicated development database. Then run

~~~powershell
php artisan config:clear
php artisan migrate --seed
php artisan group:user admin@example.com admin
php artisan group:user reviewer@example.com cfo
cd ../frontend
npm ci
npm run build
cd ../backend
php artisan serve --host=127.0.0.1 --port=8000
~~~

Use real account emails and different people for submission and approval. Each command prompts for a password and name. Open http://127.0.0.1:8000 in a browser. The compiled frontend is also supplied. Rebuild after changes. For hot reload run npm run dev inside frontend while Laravel runs and open http://127.0.0.1:5173/ui/. Use the same hostname for both.

Admin and cfo have group access. Director has published group access. Scoped accounts require a comma-separated list of company IDs from Companies, e.g. php artisan group:user person@example.com accountant 1,3. Other scoped roles are assistant, warehouse and auditor. Assistant and accountant share entry rights. Warehouse is restricted to stock entries. Auditor has read access to scoped register data. Audit history itself is limited to admin and cfo. Bootstrap through CLI. Administrators can then use Users and Settings.

## Operating guide
- Select company and month. New entry saves a draft. In Register select the entry month, submit it, then sign in as the other reviewer for Review, Approved and Published. Reports include published records only. Use Reversed with a reason before replacing published revenue. Closed months block changes. Record costs as positive amounts. Choose either one monthly revenue aggregate or one entry per day per company-month. YTD uses calendar years and sums available months. Never interpret missing months as confirmed zeros.
- Excel import is available to admin and cfo. Start with the 2025 workbook. Check company mapping, monthly totals, raw cells and formula caches. Confirm the identity of Supun Super Residency Pvt Ltd before mapping to Supun Super Residency. Do not combine the Traders entities. Select eligible cells and submit. Imported records appear immediately in reports. Manual entries retain independent review. Preview expires after 30 minutes. Then load the October 2026 report. Existing company-month slots are excluded even during approval. AIG 26 is a proposed August mapping excluded from bulk selection. Confirm before ticking individual rows. Recalculate trusted workbooks independently before importing. Source formulas are never evaluated by the reader.
- The 2025 GROUP REV range C:N uses rows 6–10 and 13–17. Rows 23–26 including Supermart fall outside Grand Total and are excluded. The 2026 sheet uses D:M and O:X, rows 6–11 and 14–19. Both are tax-inclusive. Subtotals, comparison percentages, YTD and annual formulas are excluded. Reconciliation compares all included monthly source cells with cached Grand Total before selection. It does not certify selected totals or underlying transactions. No separate GP or VAT is inferred. The March summary and underlying transaction tabs are outside import scope. See docs/profile.txt for worksheet counts. Four supporting sheets contain cached errors.
- For manual IRD tracking create Tax with the original due date and reference. Publish it. Add Payment with the payment date and positive amount or Reschedule with the new date, zero amount and reason. Select the same company and original obligation. Publish through the same steps. Latest published reschedule controls the plan. The effective statutory date requires a separate evidenced official extension. Calendar shows open amounts. No IRD connection or assumed deadlines. Explicit Cash in and Cash out records feed cash movements. Payments do not automatically post cash entries.
- Register downloads CSV, PDF and Excel for the selected month and search. Check status before sharing. Management comparisons are indicative, especially where sales include tax. No accounting policy or elimination is applied.

## Verification

Run php vendor/bin/phpunit from backend, and npm test and npm run build from frontend. See [Local setup](docs/LOCAL_SETUP.md) for MySQL and browser tests. Workbooks remain private. Check them with the separate [reader command](docs/EXCEL_IMPORT.md). See [status](docs/IMPLEMENTATION_STATUS.md) before using any output.

## Namecheap AlmaLinux / cPanel staging checklist
1. Use a private staging subdomain and separate MySQL schema. Keep the project outside public_html. Set the subdomain document root to backend/public only, enable Apache rewrite and HTTPS, and deny directory listing. Never expose the project root.
2. Build with npm ci and npm run build on the development machine. Deploy backend including public/ui, hidden .htaccess and composer.lock. Run composer install --no-dev --optimize-autoloader with matching PHP extensions. Only storage and bootstrap/cache require application write access.
3. Set a private .env with APP_ENV=production, APP_DEBUG=false, APP_URL set to the actual HTTPS origin, SESSION_SECURE_COOKIE=true and cPanel-prefixed DB credentials. Generate the key once. Back up the database before migrations. Run php artisan migrate --force and on first setup php artisan db:seed --force. Create named users through CLI. Run php artisan config:cache. No Node server required.
4. Verify login, access boundaries, logout, duplicate uploads, settlements, period locks, exports and restores on staging. Compare published values with accountant-approved figures. Keep encrypted offsite database and key backups, test restoration and retain the prior release. Roll back code and restore a matched database snapshot if necessary after coordinating writes. Configure the scheduler and database worker as described in docs/DEPLOYMENT.md.
5. Only after security review, finance sign-off and completion of required controls use https://groupsync.supuncompanies.com as APP_URL with its own TLS certificate and production schema. No hosting or DNS changes were made.
