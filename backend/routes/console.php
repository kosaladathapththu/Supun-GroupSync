<?php

use App\DatabaseBackup;
use App\Jobs\DeadlineReminders;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('group:user {email} {role} {scope?}', function () {
    $r = $this->argument('role');
    $ids = array_map('intval', array_filter(explode(',', (string) $this->argument('scope'))));
    if (! in_array($r, ['admin', 'cfo', 'director', 'accountant', 'assistant', 'warehouse', 'auditor']) || (! in_array($r, ['admin', 'cfo', 'director']) && ! $ids)) {
        return $this->error('Check role and company IDs');
    }
    $p = $this->secret('Password (12+ characters)');
    if (strlen($p) < 12) {
        return $this->error('Too short');
    }
    User::forceCreate(['email' => $this->argument('email'), 'name' => $this->ask('Name'), 'role' => $r, 'scope' => json_encode($ids), 'password' => bcrypt($p)]);
});

Schedule::job(new DeadlineReminders)->hourly();

Artisan::command('group:backup', function () {
    $this->info(DatabaseBackup::create());
})->purpose('Create and verify an encrypted MySQL backup');
if (config('group.backup_time')) {
    Schedule::command('group:backup')->dailyAt(config('group.backup_time'))->withoutOverlapping();
}
