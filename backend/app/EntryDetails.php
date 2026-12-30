<?php

namespace App;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class EntryDetails
{
    const EXTRA = ['Consolidation policy', 'Official extension', 'Debit note', 'Credit note', 'Discounts', 'Sales returns', 'Sales tax', 'Operating income', 'Finance income', 'Finance costs', 'Income tax', 'Bank balance', 'Opening balance', 'Return filed', 'Calendar event', 'Stock receipt', 'Elimination', 'Net sales', 'Internal sales', 'Internal costs', 'Capital expenditure'];

    public static function prepare(Request $r, array $a): array
    {
        $kind = $a['kind'];
        $meta = [];
        $a['company'] = (int) $a['company'];
        if ($kind === 'Revenue') {
            $meta = $r->validate(['frequency' => 'nullable|in:Daily,Monthly', 'category' => 'nullable|string|max:120', 'branch' => 'nullable|string|max:120', 'channel' => 'nullable|in:Internal,External,Mixed']);
            $a['frequency'] = $meta['frequency'] ?? 'Monthly';
        }
        if (in_array($kind, ['Intercompany', 'Opening balance'])) {
            $a += $r->validate(['buyer' => 'required|integer|different:company', 'due_date' => 'required|date_format:Y-m-d|after_or_equal:date']);
            abort_unless(entities()->where('active', 1)->find($a['buyer']) && (int) $a['buyer'] !== $a['company'], 403);
            $meta = $r->validate(['tax' => 'required|numeric|decimal:0,4|min:0', 'description' => 'required|string|max:400']);
            abort_if(bccomp($meta['tax'], $a['amount'], 4) > 0 || $a['amount'] <= 0, 422, 'Check invoice gross and tax');
            $meta['net'] = bcsub($a['amount'], $meta['tax'], 4);
            $a['invoice_key'] = hash('sha256', $a['company'].'/'.mb_strtolower(trim($a['reference'])));
            abort_if(DB::table('entries')->where('invoice_key', $a['invoice_key'])->exists(), 409, 'Duplicate invoice');
        }
        if (in_array($kind, ['Payable', 'Receivable'])) {
            $a += $r->validate(['due_date' => 'nullable|date_format:Y-m-d|after_or_equal:date']);
        }
        if ($kind === 'Tax') {
            $meta = $r->validate(['tax_type' => 'nullable|string|max:80', 'tax_period' => 'nullable|string|max:80', 'planned' => 'nullable|date_format:Y-m-d', 'return_due' => 'nullable|date_format:Y-m-d', 'owner' => 'nullable|string|max:150', 'notes' => 'nullable|string|max:500']);
        }
        if ($kind === 'Payment') {
            $meta = $r->validate(['method' => 'nullable|string|max:90', 'bank' => 'nullable|string|max:100', 'notes' => 'nullable|string|max:500']);
        }
        if ($kind === 'Calendar event') {
            $meta = $r->validate(['category' => 'required|string|max:100', 'owner' => 'required|string|max:150', 'direction' => 'required|in:In,Out,None', 'repeat' => 'required|in:0,1,3,12', 'occurrences' => 'required|integer|between:1,60']);
            abort_if($a['amount'] < 0, 422);
        }
        if (in_array($kind, ['Budget', 'Expense', 'Bank balance', 'Elimination'])) {
            $meta = $r->validate(['category' => 'nullable|string|max:120', 'version' => 'nullable|string|max:60']);
            if ($kind === 'Elimination') {
                abort_unless(manager(), 403);
                $meta += $r->validate(['target' => ['required', Rule::in(['Net sales', 'Cost of sales', 'Expense', 'Operating income', 'Inventory profit'])], 'group' => 'required|string|max:120']);
                abort_unless(entities()->where('reporting_group', $meta['group'])->find($a['company']), 422);
            }
        }
        if ($kind === 'Consolidation policy') {
            abort_unless(manager(), 403);
            $meta = $r->validate(['group' => 'required|string|max:120', 'policy' => 'required|string|max:1000', 'basis' => 'required|in:Manual,Reconciled invoices']);
            $meta['members'] = entities()->where('reporting_group', $meta['group'])->orderBy('id')->pluck('id')->all();
            abort_unless(in_array($a['company'], $meta['members']) && count($meta['members']) >= 2 && $a['amount'] == 0, 422, 'Select a member of a reporting group with at least two entities and a zero amount');
            $a['invoice_key'] = hash('sha256', 'policy/'.json_encode($meta['members']).substr($a['date'], 0, 7));
            abort_if(DB::table('entries')->where('invoice_key', $a['invoice_key'])->exists(), 409, 'Group already has a policy for this month');
        }
        if ($kind === 'Stock transfer') {
            $meta = $r->validate(['destination' => 'required|integer|exists:companies,id', 'warehouse' => 'required|string|max:100', 'receiving' => 'required|string|max:100', 'item' => 'required|string|max:150', 'unit' => 'required|string|max:30', 'quantity' => 'required|numeric|decimal:0,4|gt:0|max:999999999', 'cost' => 'required|numeric|decimal:0,4|min:0|max:999999999', 'transport' => 'nullable|string|max:200', 'movement' => 'required|in:Internal,Sale,Non-sale']);
            abort_unless(entities()->find($meta['destination']), 403);
            abort_if(($meta['movement'] === 'Internal') !== ((int) $meta['destination'] === $a['company']), 422, 'Check movement type');
            $a['amount'] = bcmul($meta['quantity'], $meta['cost'], 4);
            abort_if(bccomp($a['amount'], '99999999999999', 4) > 0, 422);
        }
        if ($kind === 'Stock receipt') {
            $meta = $r->validate(['quantity' => 'required|numeric|decimal:0,4|gt:0|max:999999999']);
        }
        if ($meta) {
            $a['metadata'] = json_encode($meta);
        }

        return $a;
    }

    public static function validateChild(object $entry): void
    {
        $parent = DB::table('entries')->lockForUpdate()->find($entry->parent);
        abort_unless($parent && $parent->state === 'Published' && $entry->company == $parent->company, 409, 'Parent no longer published');
        $related = DB::table('entries')->where('parent', $parent->id)->where('state', 'Published')->where('kind', $entry->kind)->lockForUpdate()->get();
        if ($entry->kind === 'Official extension') {
            abort_if($entry->date <= max($parent->date, $related->max('date')), 422, 'Extension must be later than the current statutory date');
        }
        if ($entry->kind === 'Return filed') {
            abort_if($related->isNotEmpty(), 409, 'Already filed');
        }
        if (in_array($entry->kind, ['Credit note', 'Payment'])) {
            $balance = Intercompany::outstanding($parent, DB::table('entries')->where('parent', $parent->id)->where('state', 'Published')->lockForUpdate()->get());
            abort_if(bccomp($entry->amount, $balance, 4) > 0, 409, 'Invalid settlement');
        }
        if ($entry->kind === 'Stock receipt') {
            $remaining = $related->reduce(fn ($b, $v) => bcsub($b, json_decode($v->metadata)->quantity, 4), json_decode($parent->metadata)->quantity ?? '0');
            abort_if(bccomp(json_decode($entry->metadata)->quantity, $remaining, 4) > 0, 409, 'Receipt exceeds dispatched quantity');
        }
    }
}
