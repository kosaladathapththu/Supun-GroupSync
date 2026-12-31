<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../vendor/autoload.php';

$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (! $app->environment('testing') || DB::connection()->getDatabaseName() !== 'groupsync_ci'
    || DB::connection()->getConfig('username') !== 'groupsync_ci' ||
    DB::connection()->getConfig('host') !== '127.0.0.1' ||
    strlen((string) getenv('TEST_SECRET')) < 24 ||
    DB::table('users')->exists() || DB::table('entries')->exists()) {
    throw new RuntimeException('Requires a fresh, isolated local groupsync_ci test instance.');
}
(new DatabaseSeeder)->run();
foreach (['admin', 'cfo'] as $role) {
    User::forceCreate(['role' => $role, 'email' => $role.'@example.invalid', 'name' => 'Fictional '.$role, 'password' => getenv('TEST_SECRET')]);
}

$book = new PhpOffice\PhpSpreadsheet\Spreadsheet;
$sheet = $book->getActiveSheet();
$sheet->setTitle('GroupSync');
$sheet->fromArray([['Company','Month','Revenue'],['Supun Traders','2024-01',15],['Supun Traders','2024-02',20],['Supun Traders','2024-03',null]]);
(new PhpOffice\PhpSpreadsheet\Writer\Xlsx($book))->save(__DIR__.'/../../.local/fictional-import.xlsx');
