<?php

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

function manager()
{
    return in_array(Auth::user()->role, ['admin', 'cfo']);
}
function entities()
{
    $u = Auth::user();
    $q = DB::table('companies');

    return manager() || $u->role == 'director' ? $q : $q->whereIn('id', json_decode($u->scope ?? '[]'));
}
function auditEvent($action, $details)
{
    DB::table('events')->insert(['actor' => Auth::id(), 'action' => $action, 'details' => json_encode($details)]);
}
function periodLock($month)
{
    DB::table('periods')->insertOrIgnore(['month' => $month]);

    return DB::table('periods')->where('month', $month)->lockForUpdate()->first();
}
function recordEntry($a, $source = null)
{
    $month = substr($a['date'], 0, 7);
    abort_if(periodLock($month)->closed, 409, 'Closed month');
    abort_unless(entities()->where('active', 1)->where('id', $a['company'])->exists(), 403);
    if (Auth::user()->role == 'warehouse') {
        abort_unless($a['kind'] == 'Stock transfer', 403);
    }
    $slot = $a['kind'] == 'Revenue' ? $a['company'].'/'.$month : null;
    if ($slot) {
        abort_if(DB::table('entries')->where('slot', $slot)->exists(), 409, "Duplicate revenue $slot");
    }
    $id = DB::table('entries')->insertGetId($a + ['author' => Auth::id(), 'slot' => $slot, 'source' => $source ? json_encode($source) : null, 'state' => $source ? 'Submitted' : 'Draft', 'created_at' => now(), 'updated_at' => now()]);
    auditEvent('Created', compact('id'));
}
