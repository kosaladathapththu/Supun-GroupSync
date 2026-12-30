# Private staging and production

Use the proposed staging origin https://groupsync-stage.supuncompanies.com. Reserve https://groupsync.supuncompanies.com for a separately approved production release. These steps have not been exercised on the VPS.

1. On AlmaLinux create an isolated cPanel account in WHM or add an unused subdomain in Domains. Confirm DNS ownership and that no existing site will be changed. Point the document root only at the release's backend/public. Enable AutoSSL and HTTPS redirection, Apache rewrite and the supplied .htaccess. Disable directory listing. React uses hash routes. Only the public assets and front controller should be served.
2. In MySQL Database Wizard create a fresh utf8mb4 schema and a randomly credentialed user with rights only on this schema. Use separate runtime and migration users where possible. Confirm cPanel prefixes. Never reuse development passwords or database files.
3. Select PHP 8.4 with the README extensions for both CLI and web. On a build machine run npm ci, npm test and npm run build from frontend. Upload the release including backend/public/ui, composer.lock and hidden server files. Exclude .local, .env, uploads, vendor, tests and node_modules. In backend run composer install --no-dev --prefer-dist --optimize-autoloader.
4. Copy the matching .env.staging.example or .env.production.example into a private .env. Verify APP_URL, DB_ settings, APP_DEBUG=false, SESSION_SECURE_COOKIE=true, database queue and cookie name. Generate APP_KEY once for a new instance. Keep the key stable across releases. Grant only the application identity write access to storage and bootstrap/cache. Persist storage/app/private and .env across releases. Restrict .env to the owner.
5. Back up before migration. Run php artisan migrate --force, then only on first install php artisan db:seed --force. Create named accounts with group:user as described in README. Run php artisan config:cache. Confirm /api/data denies anonymous requests.
6. In cPanel Cron Jobs schedule the following every minute with actual absolute paths. Use a supervised worker if available, otherwise use the second cron line with a lock.
~~~sh
cd /home/ACCOUNT/current/backend && /path/to/php artisan schedule:run
cd /home/ACCOUNT/current/backend && flock -n /home/ACCOUNT/queue.lock /path/to/php artisan queue:work --stop-when-empty --tries=3 --max-time=50
~~~
7. In-app reminders work without SMTP. For reset email configure MAIL_MAILER=smtp, scheme, server, port, username, password and verified sender. Rebuild config cache and verify delivery to an authorized test mailbox. GROUPSYNC_EMAIL_REMINDERS defaults to false. Enable only after validating SMTP and authorizing delivery to every admin and CFO.
8. Test segregated roles, filing and settlement flows, reconciliation, exports, private documents and restore. For upgrades pause writes with artisan down, stop workers, take a matched backup, apply migrations, switch release, rebuild cache, restart workers, then artisan up. Roll back to the prior release only with a compatible schema. Otherwise restore a matched backup after reconciling intervening writes. Never run migrate:fresh on a live database.

The GitHub workflow validates builds and database tests only. No deployment step is configured.
