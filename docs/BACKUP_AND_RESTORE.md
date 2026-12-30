# Recovery runbook

Use cPanel/WHM Backup Configuration to enable scheduled account and database backups, configure retention and an encrypted independent remote destination, and monitor job completion. Verify that private documents, the release identifier and database are included. Escrow the matching APP_KEY separately. Never place backup files beneath public or commit them.

For a consistent release snapshot pause application writes and workers. Using a restricted client option file outside the web root, substitute actual private paths and schema names. Verify free space and use a unique output name for every run.

~~~sh
umask 077
mysqldump --defaults-extra-file=/private/backup.cnf --single-transaction --no-tablespaces --skip-lock-tables --result-file=/private/UNIQUE.sql SCHEMA
tar -czf /private/UNIQUE-documents.tar.gz storage/app/private
~~~

Check exit codes and integrity before transferring encrypted copies. Resume writes only when the snapshot is recorded. For rehearsal create a new empty isolated schema, separate restricted user and offline staging release with email and cron disabled. Import into that schema with mysql --defaults-extra-file=/private/restore.cnf EMPTY_SCHEMA < /private/UNIQUE.sql. Inspect the document archive before unpacking into the clean release. Restore the matching key and private files, update DB credentials and run config:clear. Compare migration state, user scopes, row counts, cash and revenue totals, tax deadlines and sample file downloads. Verify sign-in and record recovery time. Never overwrite the original installation during rehearsal. Obtain approval before any production cutover.

## Built-in MySQL backup

Set MYSQLDUMP_BINARY to the MySQL 8 executable and GROUPSYNC_BACKUP_PASSWORD to an independently escrowed random passphrase of at least 24 characters. Run php artisan group:backup. The command writes a temporary SQL dump in storage/app/backups, creates an AES-encrypted ZIP and verifies the extracted contents against the dump before finalizing. Protect the entire directory and check for temporary files after interrupted runs. Set GROUPSYNC_BACKUP_TIME to HH:MM for daily scheduling with the Laravel scheduler. The Settings page shows local archive names. Retention, encrypted offsite transfer, the key and matching private document backups remain separate operational responsibilities.

For restoration extract database.sql in a private recovery directory using an AES-compatible archive tool and the escrowed passphrase. Follow the fresh-schema restore steps above. A local rehearsal verified a disposable MySQL test archive against a separate empty gs_restore schema. No real financial records were restored.
