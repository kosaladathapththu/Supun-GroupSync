<?php

use App\Workbook;

require __DIR__.'/../vendor/autoload.php';
foreach (array_slice($argv, 1) as $f) {
    $a = Workbook::read($f);
    $n = count($a['rows']);
    echo "$n cells, ".count(array_filter($a['rows'], fn ($r) => is_null($r['amount']))).' missing, '.count(array_filter($a['totals'], fn ($t) => abs($t['difference']) >= .01))." differences >= 0.01\n";
    if (! in_array($n, [120, 240]) || count($a['totals']) * ($n == 120 ? 10 : 12) != $n) {
        exit(1);
    }
}
