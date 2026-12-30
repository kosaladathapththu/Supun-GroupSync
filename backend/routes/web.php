<?php

use App\Workbook;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

Route::get('/api/session', fn () => ['token' => csrf_token(), 'user' => Auth::user()]);
Route::post('/api/login', function (Request $r) {
    abort_unless(Auth::attempt($r->validate(['email' => 'required|email', 'password' => 'required|string'])), 422, 'Check email and password');
    $r->session()->regenerate();
})->middleware('throttle:6,1');
Route::middleware('auth:sanctum')->prefix('api')->group(function () {
    Route::post('logout', function (Request $r) {
        Auth::guard('web')->logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();
    });
    Route::get('data', function () {
        $companies = entities()->get();
        $q = DB::table('entries')->whereIn('company', $companies->pluck('id'));
        if (Auth::user()->role == 'warehouse') {
            $q->where('kind', 'Stock transfer');
        }
        if (Auth::user()->role == 'director') {
            $q->where('state', 'Published');
        }

        return ['companies' => $companies, 'entries' => $q->orderByDesc('id')->get(), 'closed' => DB::table('periods')->where('closed', 1)->pluck('month'), 'audit' => manager() ? DB::table('events')->latest('id')->limit(500)->get() : []];
    });
    Route::post('change', function (Request $r) {
        return DB::transaction(function () use ($r) {
            $op = $r->input('op');
            $role = Auth::user()->role;
            abort_if(in_array($role, ['director', 'auditor', 'viewer']), 403);
            if ($op == 'company') {
                abort_unless($role == 'admin', 403);
                $a = $r->validate(['name' => 'required|string|max:150', 'category' => 'required|string|max:50', 'active' => 'required|boolean', 'details' => 'nullable|string|max:3000']);
                $a['details'] = json_encode($a['details'] ?? '');
                if ($r->id) {
                    DB::table('companies')->where('id', $r->id)->update($a);
                } else {
                    DB::table('companies')->insert($a);
                }
                auditEvent($op, $r->only('name', 'category', 'active', 'id'));
            } elseif ($op == 'period') {
                abort_unless(manager(), 403);
                $m = $r->validate(['month' => 'required|date_format:Y-m'])['month'];
                $closed = ! periodLock($m)->closed;
                DB::table('periods')->where('month', $m)->update(compact('closed'));
                auditEvent($op, compact('m', 'closed'));
            } elseif ($op == 'add') {
                $a = $r->validate(['company' => 'required|integer', 'date' => 'required|date_format:Y-m-d', 'kind' => 'required|in:Revenue,Cost of sales,Expense,Budget,Payable,Receivable,Tax,Payment,Reschedule,Stock transfer,Intercompany,Cash in,Cash out,Adjustment', 'amount' => 'required|numeric|decimal:0,4|between:-99999999999999,99999999999999', 'reference' => 'required|string|max:200', 'parent' => 'nullable|integer']);
                if (in_array($a['kind'], ['Payment', 'Reschedule'])) {
                    $p = DB::table('entries')->where('company', $a['company'])->whereIn('kind', ['Tax', 'Payable', 'Receivable'])->where('state', 'Published')->find($a['parent'] ?? 0);
                    abort_unless($p && ($a['kind'] == 'Payment' ? $a['amount'] > 0 : $a['amount'] == 0), 422, 'Select a published obligation. Use zero for rescheduling.');
                } else {
                    unset($a['parent']);
                    if (in_array($a['kind'], ['Tax', 'Payable', 'Receivable'])) {
                        abort_if($a['amount'] <= 0, 422, 'Enter a positive balance');
                    }
                }
                recordEntry($a);
            } elseif ($op == 'workflow') {
                $id = $r->validate(['id' => 'required|integer', 'target' => 'required|string', 'comment' => 'nullable|string|max:500'])['id'];
                $row = DB::table('entries')->whereIn('company', entities()->select('id'))->find($id);
                abort_unless($row, 403);
                $target = $r->target;
                $comment = $r->comment;
                abort_if(periodLock(substr($row->date, 0, 7))->closed, 409, 'Closed month');
                $e = DB::table('entries')->lockForUpdate()->find($id);
                $next = ['Draft' => ['Submitted', 'Cancelled'], 'Submitted' => ['Review', 'Rejected'], 'Review' => ['Approved', 'Rejected'], 'Approved' => ['Published'], 'Published' => ['Reversed']];
                abort_unless(in_array($target, $next[$e->state] ?? []), 409, 'Refresh the workflow');
                abort_unless($e->state == 'Draft' ? $e->author == Auth::id() : manager() && $e->author != Auth::id(), 403, 'A separate reviewer is required');
                if ($target == 'Published' && $e->parent) {
                    $p = DB::table('entries')->lockForUpdate()->find($e->parent);
                    $paid = DB::table('entries')->where('parent', $p->id)->where('state', 'Published')->where('kind', 'Payment')->lockForUpdate()->pluck('amount');
                    $balance = array_reduce($paid->all(), fn ($b, $v) => bcsub($b, $v, 4), $p->amount);
                    abort_if($p->state != 'Published' || bccomp($e->amount, $balance, 4) > 0, 409, 'Invalid settlement');
                }
                if ($target == 'Reversed') {
                    abort_if(DB::table('entries')->where('parent', $id)->where('state', 'Published')->exists(), 409, 'Reverse dependent records first');
                }
                DB::table('entries')->where('id', $id)->update(['state' => $target, 'updated_at' => now()] + (in_array($target, ['Cancelled', 'Rejected', 'Reversed']) ? ['slot' => null] : []));
                auditEvent($op, compact('id', 'target', 'comment'));
            } elseif ($op == 'preview' || $op == 'import') {
                abort_unless(manager(), 403);
                if ($op == 'preview') {
                    $file = $r->validate(['file' => 'required|file|max:4096|extensions:xlsx'])['file'];
                    try {
                        $batch = Workbook::read($file->path());
                    } catch (Throwable) {
                        abort(422, 'Unsupported or damaged workbook');
                    }
                    $batch['filename'] = $file->getClientOriginalName();
                    $batch['key'] = bin2hex(random_bytes(16));
                    cache()->put('batch'.Auth::id(), $batch, 1800);

                    return $batch;
                }
                $batch = cache('batch'.Auth::id());
                abort_unless($batch && $batch['key'] === $r->input('key'), 409, 'Preview expired');
                $ids = $r->validate(['selected' => 'required|array|min:1', 'selected.*' => 'integer|distinct', 'mapping' => 'required|array', 'mapping.*' => 'nullable|integer'])['selected'];
                foreach ($ids as $i) {
                    $s = $batch['rows'][$i] ?? null;
                    abort_if(! $s || $s['amount'] === null, 422);
                    $company = $r->input('mapping')[$s['name']] ?? null;
                    recordEntry(['company' => $company, 'date' => $s['month'].'-01', 'kind' => 'Revenue', 'amount' => $s['amount'], 'reference' => 'Excel '.$s['cell']], $s + ['filename' => $batch['filename'], 'batch' => $batch['key'], 'total' => $batch['totals'][$s['month']]]);
                }
                auditEvent('Import', ['count' => count($ids), 'batch' => $batch['key']]);
            } else {
                abort(422);
            }

            return ['ok' => true];
        }, 3);
    });
});
Route::get('/', fn () => response()->file(public_path('ui/index.html')));

Route::get('/api/export/{format}', function (Request $r, string $format) {
    $r->validate(['month' => 'required|date_format:Y-m', 'company' => 'nullable|integer', 'search' => 'nullable|string|max:200']);
    $names = entities()->pluck('name', 'id');
    $q = DB::table('entries')->whereIn('company', $names->keys())->where('date', 'like', $r->month.'-%');
    if ($r->company) {
        $q->where('company', $r->company);
    }
    if (Auth::user()->role == 'warehouse') {
        $q->where('kind', 'Stock transfer');
    }
    if (Auth::user()->role == 'director') {
        $q->where('state', 'Published');
    }
    $rows = [['ID', 'Date', 'Company', 'Type', 'Reference', 'Parent', 'Amount LKR', 'Status']];
    foreach ($q->orderByDesc('id')->get() as $e) {
        $name = $names[$e->company];
        if (! str_contains(mb_strtolower("$e->reference $name $e->kind $e->state $e->id"), mb_strtolower($r->search ?? ''))) {
            continue;
        }
        $rows[] = [$e->id, $e->date, $name, $e->kind, $e->reference, $e->parent, $e->amount, $e->state];
    }
    auditEvent('Export', ['format' => $format, 'month' => $r->month, 'records' => count($rows) - 1]);
    $file = 'GroupSync-'.$r->month;
    if ($format == 'pdf') {
        $html = '<h2>Supun GroupSync | Register '.e($r->month).'</h2><table cellpadding="5" border="1" style="font-size:10pt;border-collapse:collapse">';
        foreach ($rows as $row) {
            $html .= '<tr><td>'.implode('</td><td>', array_map(fn ($v) => e((string) $v), $row)).'</td></tr>';
        }

        return Pdf::loadHTML($html.'</table>')->setPaper('a4', 'landscape')->download($file.'.pdf');
    }
    $book = new Spreadsheet;
    $s = $book->getActiveSheet();
    foreach ($rows as $i => $row) {
        foreach ($row as $j => $v) {
            $s->setCellValueExplicit([$j + 1, $i + 1], (string) $v, $i && $j == 6 ? 'n' : 's');
        }
    }
    foreach (range('A', 'H') as $c) {
        $s->getColumnDimension($c)->setAutoSize(true);
    }
    $s->freezePane('A2');

    return response()->streamDownload(fn () => (new Xlsx($book))->save('php://output'), $file.'.xlsx');
})->middleware('auth:sanctum')->whereIn('format',['xlsx', 'pdf']);
