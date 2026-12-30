# Windows development

On the configured workstation, open PowerShell at the project root. The profile selects Laragon PHP 8.5.4 and the local extension configuration and starts the existing private MySQL data directory on port 33316 if needed. Port 8000 belongs to another application. The app key and database credentials are already configured in backend/.env.

~~~powershell
. .\scripts\local.ps1
Set-Location backend
php artisan migrate:status
php artisan group:user your-name@example.com admin
php artisan group:user other-person@example.com cfo
php artisan serve --host=127.0.0.1 --port=8136 --no-reload
~~~

Create accounts only once with real addresses and unique passwords. Skip serve if [GroupSync](http://127.0.0.1:8136) is running. In separate terminals load the profile, enter backend and run php artisan schedule:work and php artisan queue:work for continuous reminders. Restart workers after changes.

On another machine follow the fresh-install steps in README. Use Node 24 for tests. For Vite set GROUPSYNC_API to the Laravel origin before npm run dev. For compiled assets run npm ci, npm test and npm run build inside frontend.

Run php vendor/bin/phpunit inside backend for SQLite. For MySQL use a separate disposable schema and user restricted to that schema. Set DB_CONNECTION, DB_DATABASE, DB_USERNAME, DB_PASSWORD, DB_PORT and DB_HOST in a fresh process. RefreshDatabase rebuilds that schema. Never point tests at a development or live database.

For the Edge test use a separate Laravel test instance on port 8138 with a seeded disposable database and test accounts admin@example.invalid and cfo@example.invalid sharing an ephemeral TEST_SECRET. Run npx playwright test e2e in frontend with that environment variable. Use only fictional data there.

The ignored .local folder contains private credentials and database files. Exclude it from deployments. To stop the isolated instance from the project root run

~~~powershell
& 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqladmin.exe' "--defaults-file=$pwd\.local\admin.cnf" shutdown
~~~

On this workstation run powershell.exe -NoProfile -File .\scripts\test-local.ps1 from the root to run the dedicated MySQL and browser checks in a new process. This resets groupsync_ci only and generates ephemeral fictional users. Run npm run build in frontend first. Keep the test service separate from the development server.
