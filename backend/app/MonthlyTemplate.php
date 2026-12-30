<?php

namespace App;

use DomainException;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

final class MonthlyTemplate
{
    public const FIELDS = ['Company', 'Month', 'Amount', 'Kind', 'Category', 'Version', 'Reference'];

    public static function parse(Worksheet $sheet, array $columns): array
    {
        if ($sheet->getHighestDataRow() > 2001) {
            throw new DomainException;
        }
        $rows = $totals = $seen = [];
        for ($i = 2; $i <= $sheet->getHighestDataRow(); $i++) {
            $data = [];
            foreach (self::FIELDS as $field) {
                $col = $columns[$field] ?? null;
                if (! $col) {
                    continue;
                }
                $cell = $sheet->getCell($col.$i);
                if ($cell->isFormula() || $cell->getDataType() === 'e') {
                    throw new DomainException;
                }
                $data[$field] = $cell->getValue();
            }
            $name = trim((string) ($data['Company'] ?? ''));
            $month = (string) ($data['Month'] ?? '');
            $kind = trim((string) ($data['Kind'] ?? 'Revenue'));
            $category = trim((string) ($data['Category'] ?? ''));
            $version = trim((string) ($data['Version'] ?? ''));
            $reference = trim((string) ($data['Reference'] ?? ''));
            $raw = $data['Amount'] ?? null;
            if ((isset($columns['Kind']) && empty($data['Kind'])) || ! $name || mb_strlen($name) > 150 || ! preg_match('/^[1-9]\d{3}-(0[1-9]|1[012])$/D', $month)
                || mb_strlen($category) > 120 || mb_strlen($version) > 60 || mb_strlen($reference) > 200
                || ! in_array($kind, ['Revenue', 'Net sales', 'Cost of sales', 'Expense', 'Budget', 'Discounts', 'Sales returns', 'Sales tax', 'Operating income', 'Finance income', 'Finance costs', 'Income tax', 'Capital expenditure'], true)
                || ($raw !== null && (is_bool($raw) || ! preg_match('/^-?\d{1,14}(?:\.\d{1,4})?$/D', (string) $raw)))) {
                throw new DomainException;
            }
            if ($kind !== 'Revenue' && ! $reference) {
                throw new DomainException;
            }
            if ($kind === 'Budget' && (! $version || ! in_array($category, ['Revenue', 'Expense', 'Net profit', 'Payment', 'Capital expenditure', 'Cash in', 'Cash out'], true))) {
                throw new DomainException;
            }
            $key = $kind === 'Revenue' ? 'Revenue' : hash('sha256', json_encode([$kind, mb_strtolower($reference), $version]));
            if (isset($seen[$month][$name][$key])) {
                throw new DomainException;
            }
            $seen[$month][$name][$key] = true;
            $amount = $raw === null ? null : bcadd($raw, 0, 4);
            $bucket = implode(' · ', array_filter([$month, $kind, $category, $version]));
            $totals[$bucket] ??= ['reported' => null, 'sum' => null, 'difference' => null, 'formula' => null];
            if ($amount !== null) {
                $totals[$bucket]['sum'] = bcadd($totals[$bucket]['sum'] ?? 0, $amount, 4);
            }
            $rows[] = compact('name', 'month', 'kind', 'category', 'version', 'reference', 'raw', 'amount', 'bucket', 'key') + [
                'header' => $kind.' '.$category.' '.$version, 'sheet' => $sheet->getTitle(), 'cell' => $columns['Amount'].$i, 'warn' => false,
            ];
        }
        if (! $rows) {
            throw new DomainException;
        }

        return compact('rows','totals');
    }
}
