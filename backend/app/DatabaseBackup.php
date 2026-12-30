<?php

namespace App;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use RuntimeException;
use Symfony\Component\Process\Process;
use ZipArchive;

final class DatabaseBackup
{
    public static function create(): string
    {
        $config = DB::connection()->getConfig();
        $password = config('group.backup_password');
        if ($config['driver'] !== 'mysql' || strlen((string) $password) < 24 || ! preg_match('/^[a-zA-Z0-9_]+$/D', $config['database'])) {
            throw new RuntimeException('Configure MySQL and a separate backup passphrase of at least 24 characters.');
        }
        $directory = storage_path('app/backups');
        File::ensureDirectoryExists($directory, 0700);
        $file = $directory.'/'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(8));
        $sql = $file.'.sql';
        $temp = $file.'.partial';
        try {
            $dump = new Process([config('group.dump'), '--no-defaults', '--single-transaction', '--quick', '--no-tablespaces', '--skip-lock-tables', '--skip-add-drop-table', '--set-gtid-purged=OFF',
                '--host='.$config['host'], '--port='.$config['port'], '--user='.$config['username'], '--result-file='.$sql, $config['database']], null, ['MYSQL_PWD' => $config['password']]);
            $dump->setTimeout(1800);
            $dump->mustRun();
            if (! is_file($sql) || filesize($sql) === 0) {
                throw new RuntimeException('Empty SQL dump');
            }
            $zip = new ZipArchive;
            if ($zip->open($temp, ZipArchive::CREATE | ZipArchive::EXCL) !== true || ! $zip->addFile($sql, 'database.sql') ||
                ! $zip->setEncryptionName('database.sql', ZipArchive::EM_AES_256, $password) || ! $zip->close()) {
                throw new RuntimeException('Archive failed');
            }
            $check = new ZipArchive;
            if ($check->open($temp) !== true || ! $check->setPassword($password) || $check->statIndex(0)['encryption_method'] !== ZipArchive::EM_AES_256) {
                throw new RuntimeException('Backup verification failed');
            }
            $stream = $check->getStream('database.sql');
            if (! $stream) {
                throw new RuntimeException('Archive unreadable');
            }
            $digest = hash_init('sha256');
            hash_update_stream($digest, $stream);
            fclose($stream);
            $check->close();
            if (! hash_equals(hash_file('sha256', $sql), hash_final($digest))) {
                throw new RuntimeException('Backup does not match dump');
            }
            if (! rename($temp, $file.'.zip')) {
                throw new RuntimeException('Cannot finalize backup');
            }

            return basename($file.'.zip');
        } finally {
            foreach ([$sql, $temp] as $path) {
                if (is_file($path)) {
                    unlink($path);
                }
            }
        }
    }
}
