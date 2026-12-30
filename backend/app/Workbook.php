<?php

namespace App;

use PhpOffice\PhpSpreadsheet\Reader\Xlsx;

class Workbook
{
    public static function read($path, ?string $selected = null, array $mapping = [])
    {
        $z = new \ZipArchive;
        if ($z->open($path) !== true || $z->numFiles > 500) {
            throw new \DomainException;
        }
        $size = 0;
        for ($i = 0; $i < $z->numFiles; $i++) {
            $f = $z->statIndex($i);
            $size += $f['size'];
            if ($size > 24000000 || preg_match('/vbaProject|embeddings/i', $f['name'])) {
                throw new \DomainException;
            }
        }
        $z->close();
        $reader = new Xlsx;
        $sheets = $reader->listWorksheetNames($path);
        if ($selected !== null && ! in_array($selected, $sheets, true)) {
            throw new \DomainException;
        }
        $sheet = $selected ?? (in_array('GroupSync', $sheets, true) ? 'GroupSync' : (in_array('GROUP REV', $sheets, true) ? 'GROUP REV' : '2026'));
        if ($mapping || ! in_array($sheet, ['GROUP REV', '2026'], true)) {
            $s = $reader->setLoadSheetsOnly([$sheet])->load($path)->getSheetByName($sheet);
            if (! $mapping) {
                $headers = $s->rangeToArray('A1:G1', null, false, false)[0];
                foreach ($headers as $index => $field) {
                    if ($field === 'Revenue') {
                        $field = 'Amount';
                    }
                    if (in_array($field, MonthlyTemplate::FIELDS, true)) {
                        $mapping[$field] = chr(65 + $index);
                    }
                }
            }
            if (array_diff(['Company', 'Month', 'Amount'], array_keys($mapping)) || count(array_unique($mapping)) !== count($mapping)) {
                throw new \DomainException;
            }

            return MonthlyTemplate::parse($s, $mapping);
        }
        $old = $sheet === 'GROUP REV';
        $s = $reader->setLoadSheetsOnly([$sheet])->load($path)->getSheetByName($sheet);
        if (! $s || $s->getCell($old ? 'B4' : 'C4')->getValue() != 'COMPANY') {
            throw new \DomainException;
        }
        $rows = $totals = [];
        foreach ($old ? range('C', 'N') : array_merge(range('D', 'M'), range('O', 'X')) as $col) {
            $header = trim($s->getCell($col.'5')->getValue());
            $m = array_search(substr($header, 0, 3), explode(' ', '- JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'), true);
            $warn = $header == 'AIG 26';
            if ($warn) {
                $m = 8;
            }
            if (! $m || ! preg_match('/ (25|26)$/', $header)) {
                throw new \DomainException;
            }
            $month = '20'.substr($header, -2).sprintf('-%02d', $m);
            $sum = '0';
            foreach ($old ? [6, 7, 8, 9, 10, 13, 14, 15, 16, 17] : [6, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 19] as $i) {
                $name = trim($s->getCell(($old ? 'B' : 'C').$i)->getValue());
                $cell = $col.$i;
                $c = $s->getCell($cell);
                $raw = $c->getValue();
                $v = $c->isFormula() ? $c->getOldCalculatedValue() : $raw;
                $amount = is_numeric($v) ? number_format((float) $v, 4, '.', '') : null;
                if ($amount !== null) {
                    $sum = bcadd($sum, $amount, 4);
                }
                $rows[] = compact('name', 'sheet', 'header', 'month', 'cell', 'raw', 'amount', 'warn');
            }
            $t = $s->getCell($col.($old ? 20 : 22));
            $reported = $t->isFormula() ? $t->getOldCalculatedValue() : $t->getValue();
            $totals[$month] = ['reported' => $reported, 'sum' => $sum, 'difference' => is_numeric($reported) ? bcsub($sum, number_format($reported, 4, '.', ''), 4) : null, 'formula' => $t->getValue()];
        }

        return compact('rows','totals');
    }
}
