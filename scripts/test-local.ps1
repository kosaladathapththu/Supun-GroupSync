# Run in a fresh PowerShell process. Uses only the disposable groupsync_ci instance.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
. .\scripts\local.ps1
if (!(Test-Path .local\test-secret) -or (Test-Path backend\bootstrap\cache\config.php)) {
    throw 'Requires a dedicated test account and uncached Laravel configuration.'
}
$env:APP_ENV = 'testing'
$env:DB_CONNECTION = 'mysql'
$env:DB_URL = ''
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '33316'
$env:DB_DATABASE = 'groupsync_ci'
$env:DB_USERNAME = 'groupsync_ci'
$env:DB_PASSWORD = Get-Content .local\test-secret
$env:TEST_SECRET = [guid]::NewGuid().ToString('N')
$env:APP_URL = 'http://127.0.0.1:8138'
$env:SESSION_COOKIE = 'groupsync_test'
$env:MAIL_MAILER = 'array'
Set-Location backend
php vendor/bin/phpunit
if ($LASTEXITCODE) { throw 'MySQL suite failed' }
php tests/browser.php
if ($LASTEXITCODE) { throw 'Fixture setup failed' }
$server = Start-Process (Get-Command php.exe).Source -PassThru -ArgumentList '-S 127.0.0.1:8138 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php' -WindowStyle Hidden -WorkingDirectory "$pwd\public" -RedirectStandardOutput "$pwd\..\.local\browserhttp.log" -RedirectStandardError "$pwd\..\.local\edgeserver.log"
try {
    Start-Sleep -Seconds 1
    if ($server.HasExited) { throw 'Test server did not start' }
    Set-Location ../frontend
    node node_modules/@playwright/test/cli.js test e2e --reporter=line --output=../.local/results
    if ($LASTEXITCODE) { throw 'Browser tests failed' }
} finally {
    if (!$server.HasExited) { Stop-Process -Id $server.Id }
}