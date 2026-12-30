<?php

return [
    'dump' => env('MYSQLDUMP_BINARY', 'mysqldump'),
    'backup_password' => env('GROUPSYNC_BACKUP_PASSWORD'),
    'backup_time' => env('GROUPSYNC_BACKUP_TIME'),
    'mail_reminders' => env('GROUPSYNC_EMAIL_REMINDERS', false),
];
