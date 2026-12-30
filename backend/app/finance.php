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
function requireOpen($month)
{
    $period = periodLock($month);
    abort_if($period->closed || $period->requested_by, 409, 'Month under review or closed');
}
function recordEntry($a, $source = null)
{
    $month = substr($a['date'], 0, 7);
    requireOpen($month);
    abort_unless(entities()->where('active', 1)->where('id', $a['company'])->exists(), 403);
    if (Auth::user()->role == 'warehouse') {
        abort_unless(in_array($a['kind'], ['Stock transfer', 'Stock receipt']), 403);
    }
    $slot = $a['kind'] == 'Revenue' ? $a['company'].'/'.$month : null;
    if ($slot) {
        $daily = ($a['frequency'] ?? 'Monthly') === 'Daily';
        unset($a['frequency']);
        $existing = DB::table('entries')->where('slot', 'like', $slot.'-%')->lockForUpdate()->first();
        abort_if(! $daily && $existing, 409, 'Daily records already cover this month');
        if ($daily) {
            abort_if(DB::table('entries')->where('slot', $slot)->lockForUpdate()->first(), 409, 'Monthly record already covers this month');
            $slot = $a['company'].'/'.$a['date'];
        }
        abort_if(DB::table('entries')->where('slot', $slot)->exists(), 409, "Duplicate revenue $slot");
    }
    if ($source && $a['kind'] !== 'Revenue') {
        $slot = 'import/'.$a['company'].'/'.$month.'/'.$source['key'];
        abort_if(DB::table('entries')->where('slot', $slot)->lockForUpdate()->first(), 409, 'Duplicate financial reference');
    }
    $id = DB::table('entries')->insertGetId($a + ['batch' => $source['batch'] ?? null, 'author' => Auth::id(), 'slot' => $slot, 'source' => $source ? json_encode($source) : null, 'state' => $source ? 'Submitted' : 'Draft', 'created_at' => now(), 'updated_at' => now()]);
    auditEvent('Created', compact('id'));
}

function visibleEntries()
{
    $q = DB::table('entries')->whereIn('company', entities()->select('id'));
    if (Auth::user()->role === 'warehouse') {
        $q->whereIn('kind', ['Stock transfer', 'Stock receipt']);
    }
    if (Auth::user()->role === 'director') {
        $q->where('state', 'Published');
    }

    return $q;
}
