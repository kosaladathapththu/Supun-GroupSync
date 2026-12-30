# Dot-source this file from the project root on the configured workstation.
$project = Split-Path -Parent $PSScriptRoot
$runtime = 'D:\laragon\bin\php\php-8.5.4-nts-Win32-vs17-x64'
if ((Test-Path "$runtime\php.exe") -and (Test-Path "$project\.local\ini\dev.ini")) {
    $env:Path = "$runtime;$env:Path"
    $env:PHP_INI_SCAN_DIR = "$project\.local\ini"
}
$env:GROUPSYNC_API = 'http://127.0.0.1:8136'
$dbDirectory = "$project\.local\mysql"
if ((Test-Path "$dbDirectory\auto.cnf") -and !(Get-NetTCPConnection -State Listen -LocalPort 33316 -ErrorAction SilentlyContinue)) {
    $probe = New-Object System.Net.Sockets.TcpClient
    try { $probe.Connect('127.0.0.1',33316) } catch { }
    if (!$probe.Connected) {
        Start-Process 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe' -WindowStyle Hidden -ArgumentList ('--no-defaults --datadir="'+$dbDirectory+'" --bind-address=127.0.0.1 --port=33316 --mysqlx=OFF --local-infile=OFF')
        Start-Sleep -Seconds 5
    }
    $probe.Dispose()
}