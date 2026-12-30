<?php

namespace App;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

final class Intercompany
{
    private static function invoices()
    {
        return DB::table('entries')->whereIn('kind', ['Intercompany', 'Opening balance'])
            ->whereNotNull('buyer')->where('state', 'Published')
            ->where(fn ($q) => $q->whereIn('company', entities()->select('id'))->orWhereIn('buyer', entities()->select('id')));
    }

    public static function report(): array
    {
        if (! in_array(Auth::user()->role, ['admin', 'cfo', 'accountant', 'assistant', 'director', 'auditor'])) {
            return ['incoming' => [], 'reconciliations' => []];
        }
        $incoming = self::invoices()->whereNotIn('company', entities()->select('id'))->get(['id', 'company', 'buyer', 'amount', 'date', 'due_date', 'kind', 'state', 'reference']);
        $payments = DB::table('entries')->whereIn('parent', $incoming->pluck('id'))->where('state', 'Published')
            ->whereIn('kind', ['Payment', 'Reschedule', 'Credit note', 'Debit note'])
            ->get(['id', 'company', 'parent', 'amount', 'date', 'kind', 'state']);

        return [
            'incoming' => $incoming->concat($payments),
            'reconciliations' => DB::table('reconciliation_records')->whereIn('entry', self::invoices()->select('id'))->latest('id')->get(),
        ];
    }

    public static function reconcile(Request $r): void
    {
        abort_unless(in_array(Auth::user()->role, ['admin', 'cfo', 'accountant']), 403);
        $data = $r->validate(['entry' => 'required|integer', 'state' => 'required|in:Disputed,Confirmed,Reconciled', 'reason' => 'required|string|max:500']);
        $invoice = self::invoices()->lockForUpdate()->find($data['entry']);
        abort_unless($invoice, 403);
        requireOpen(substr($invoice->date, 0, 7));
        abort_if($data['state'] === 'Reconciled' && (! manager() || Auth::id() === $invoice->author), 403);
        abort_if($data['state'] === 'Confirmed' && ! entities()->find($invoice->buyer), 403);
        $previous = DB::table('reconciliation_records')->where('entry', $invoice->id)->latest('id')->lockForUpdate()->first();
        abort_if($data['state'] === 'Reconciled' && (! $previous || $previous->state !== 'Confirmed' || $previous->actor === Auth::id()), 409, 'Another user must first confirm the invoice');
        DB::table('reconciliation_records')->insert($data + ['actor' => Auth::id()]);
        auditEvent('Reconciliation', $data + ['before' => $previous?->state, 'company' => $invoice->company]);
    }

    public static function outstanding($parent, $children): string
    {
        return $children->reduce(fn ($b, $row) => match ($row->kind) {
            'Payment','Credit note' => bcsub($b, $row->amount, 4),
            'Debit note' => bcadd($b, $row->amount, 4),
            default => $b,
        }, $parent->amount);
    }
}
