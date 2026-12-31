<?php

use App\EntryDetails;
use App\Intercompany;
use App\Models\User;
use App\Settings;
use App\Workbook;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

Route::get('/api/session', fn () => ['token' => csrf_token(), 'user' => Auth::user()]);
require __DIR__.'/security.php';
Route::middleware('auth:sanctum')->prefix('api')->group(function () {
    require __DIR__.'/documents.php';
    Route::get('imports/{batch}', function (string $batch) {
        abort_unless(manager(), 403);
        Settings::allow('import');
        $item = DB::table('import_batches')->find($batch);
        abort_unless($item, 404);
        auditEvent('Source download', compact('batch'));

        return Storage::disk('local')->download($item->path, "Source-$batch.xlsx");
    });
    Route::post('logout', function (Request $r) {
        auditEvent('Logout', []);
        Auth::guard('web')->logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();
    });
    Route::get('data', function () {
        $companies = entities()->get();
        $q = visibleEntries();

        return Intercompany::report() + ['backups' => Auth::user()->role === 'admin' ? array_map('basename', glob(storage_path('app/backups/*.zip')) ?: []) : [], 'backup_time' => config('group.backup_time'), 'settings' => Settings::values(), 'permissions' => Settings::permissions(), 'profiles' => Auth::user()->role === 'admin' ? DB::table('access_profiles')->get() : [], 'batches' => manager() && in_array('import', Settings::permissions()) ? DB::table('import_batches')->latest('created_at')->get(['id', 'filename', 'created_at', 'author']) : [],
            'documents' => DB::table('attachments')->whereIn('entry', visibleEntries()->select('id'))->get(['id', 'entry', 'extension']),
            'reminders' => DB::table('reminders')->where('sent', today()->toDateString())->whereIn('entry', visibleEntries()->where('state', 'Published')->select('id'))->get(),
            'periods' => manager() ? DB::table('periods')->get() : [],
            'users' => Auth::user()->role === 'admin' ? User::all() : [],
            'companies' => $companies, 'entries' => $q->orderByDesc('id')->get(), 'closed' => DB::table('periods')->where('closed', 1)->pluck('month'), 'audit' => manager() ? DB::table('events')->latest('id')->limit(500)->get() : []];
    });
    Route::post('change', function (Request $r) {
        return DB::transaction(function () use ($r) {
            $op = $r->input('op');
            $role = Auth::user()->role;
            abort_if(in_array($role, ['director', 'auditor', 'viewer']), 403);
            $permission = match ($op) {
                'add','correct' => 'entry','workflow','bulk' => 'workflow','reconcile' => 'reconcile','period' => 'period','preview','import','rollback' => 'import',default => null
            };
            if ($permission) {
                Settings::allow($permission);
            }
            if (in_array($op, ['settings', 'profile'], true)) {
                Settings::configure($r);
            } elseif ($op === 'reconcile') {
                Intercompany::reconcile($r);
            } elseif ($op === 'user') {
                abort_unless($role === 'admin', 403);
                $data = $r->validate([
                    'id' => 'nullable|integer|exists:users,id',
                    'name' => 'required|string|max:150',
                    'email' => 'required|email|max:200',
                    'role' => 'required|in:admin,cfo,director,assistant,accountant,warehouse,auditor',
                    'profile_id' => 'nullable|integer|exists:access_profiles,id', 'scope' => 'array', 'scope.*' => 'integer|distinct|exists:companies,id',
                    'password' => 'nullable|string|min:12|max:72',
                ]);
                if (! empty($data['profile_id'])) {
                    abort_unless(DB::table('access_profiles')->where('role', $data['role'])->where('id', $data['profile_id'])->exists(), 422, 'Choose matching base role');
                }
                $data['profile_id'] ??= null;
                $id = $data['id'] ?? null;
                abort_if($id == Auth::id(), 403);
                abort_if(! $id && empty($data['password']), 422, 'Password required');
                abort_if(! in_array($data['role'], ['admin', 'cfo', 'director']) && empty($data['scope']), 422, 'Select companies');
                abort_if(DB::table('users')->where('email', $data['email'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists(), 422, 'Email in use');
                $user = $id ? User::findOrFail($id) : new User;
                $before = $user->only(['role', 'scope', 'profile_id']);
                unset($data['id']);
                if (empty($data['password'])) {
                    unset($data['password']);
                }
                $data['scope'] = json_encode(array_map('intval', $data['scope'] ?? []));
                $user->forceFill($data)->save();
                if ($id) {
                    DB::table('sessions')->where('user_id', $id)->delete();
                }
                auditEvent('User access', ['id' => $user->id, 'before' => $before, 'after' => $user->only(['role', 'scope', 'profile_id'])]);
            } elseif ($op == 'company') {
                Settings::company($r);
            } elseif ($op == 'period') {
                abort_unless(manager(), 403);
                $m = $r->validate(['month' => 'required|date_format:Y-m'])['month'];
                $period = periodLock($m);
                $action = $r->input('action', 'request');
                $reason = $r->validate(['reason' => 'nullable|string|max:500'])['reason'] ?? null;
                $changes = match (true) {
                    $action === 'request' && ! $period->closed && ! $period->requested_by => ['requested_by' => Auth::id()],
                    $action === 'close' && $period->requested_by && $period->requested_by != Auth::id() => ['closed' => true, 'requested_by' => null],
                    $action === 'lock' && $period->closed && ! $period->locked => ['locked' => true],
                    $action === 'reopen' && ($period->closed || $period->requested_by) && $reason && (! $period->locked || $role === 'admin') => ['closed' => false, 'locked' => false, 'requested_by' => null],
                    default => abort(409, 'Check period status, independent approval and reason')
                };
                DB::table('periods')->where('month', $m)->update($changes);
                auditEvent('Period', compact('m', 'action', 'period', 'changes', 'reason'));
            } elseif ($op == 'add') {
                $a = $r->validate(['company' => 'required|integer', 'date' => 'required|date_format:Y-m-d', 'kind' => 'required|in:Revenue,Cost of sales,Expense,Budget,Payable,Receivable,Tax,Payment,Reschedule,Stock transfer,Intercompany,Cash in,Cash out,Adjustment,'.implode(',', EntryDetails::EXTRA), 'amount' => 'required|numeric|decimal:0,4|between:-99999999999999,99999999999999', 'reference' => 'required|string|max:200', 'parent' => 'nullable|integer']);
                $a = EntryDetails::prepare($r, $a);
                if (in_array($a['kind'], ['Payment', 'Reschedule', 'Stock receipt', 'Return filed', 'Official extension', 'Debit note', 'Credit note'])) {
                    $p = DB::table('entries')->where('company', $a['company'])->whereIn('kind', match ($a['kind']) {
                        'Credit note','Debit note' => ['Opening balance', 'Intercompany'],'Return filed','Official extension' => ['Tax'],'Stock receipt' => ['Stock transfer'],default => ['Tax', 'Payable', 'Receivable', 'Opening balance', 'Intercompany']
                    })->where('state', 'Published')->find($a['parent'] ?? 0);
                    abort_unless($p && (! in_array($p->kind, ['Opening balance', 'Intercompany', 'Stock transfer']) || $a['date'] >= $p->date) && (in_array($a['kind'], ['Payment', 'Debit note', 'Credit note']) ? $a['amount'] > 0 : $a['amount'] == 0), 422, 'Select a published obligation. Use zero for rescheduling.');
                } else {
                    unset($a['parent']);
                    if (in_array($a['kind'], ['Tax', 'Payable', 'Receivable'])) {
                        abort_if($a['amount'] <= 0, 422, 'Enter a positive balance');
                    }
                }
                $count = $a['kind'] === 'Calendar event' && $r->repeat ? (int) $r->occurrences : 1;
                for ($i = 0; $i < $count; $i++) {
                    recordEntry(['date' => CarbonImmutable::parse($a['date'])->addMonthsNoOverflow($i * (int) $r->repeat)->toDateString()] + $a);
                }
            } elseif ($op === 'correct') {
                $data = $r->validate(['id' => 'required|integer', 'amount' => 'required|numeric|decimal:0,4|between:-99999999999999,99999999999999', 'reason' => 'required|string|max:500']);
                $entry = visibleEntries()->lockForUpdate()->find($data['id']);
                abort_unless($entry && $entry->author === Auth::id() && in_array($entry->state, ['Draft', 'Correction requested']), 403);
                requireOpen(substr($entry->date, 0, 7));
                abort_unless(in_array($entry->kind, ['Revenue', 'Expense', 'Budget', 'Cost of sales', 'Tax', 'Payable', 'Receivable', 'Cash in', 'Cash out', 'Payment', 'Net sales', 'Discounts', 'Sales returns', 'Sales tax', 'Operating income', 'Finance income', 'Finance costs', 'Income tax', 'Bank balance']), 422);
                abort_if(in_array($entry->kind, ['Tax', 'Payable', 'Receivable', 'Payment']) && $data['amount'] <= 0, 422);
                DB::table('entries')->where('id', $entry->id)->update(['amount' => $data['amount'], 'state' => 'Draft', 'updated_at' => now()]);
                auditEvent('Correction', $data + ['before' => $entry->amount, 'company' => $entry->company]);
            } elseif (in_array($op, ['workflow', 'bulk'], true)) {
                $bulk = $op === 'bulk';
                $r->validate(['target' => $bulk ? 'required|in:Review,Approved,Published,Finish' : 'required|string', 'comment' => 'nullable|string|max:500']);
                if ($bulk) {
                    abort_unless(manager(), 403);
                    $ids = $r->validate(['ids' => 'required|array|min:1|max:500', 'ids.*' => 'required|integer|distinct'])['ids'];
                    sort($ids, SORT_NUMERIC);
                } else {
                    $ids = [$r->validate(['id' => 'required|integer'])['id']];
                }
                foreach ($ids as $id) {
                    $row = DB::table('entries')->whereIn('company', entities()->select('id'))->find($id);
                    abort_unless($row, 403);

                    $comment = $r->comment;
                    requireOpen(substr($row->date, 0, 7));
                    $e = DB::table('entries')->lockForUpdate()->find($id);
                    abort_if($bulk && $e->kind !== 'Revenue', 422, 'Bulk actions are for revenue only');
                    $steps = $bulk && $r->target === 'Finish' ? match ($e->state) {
                        'Submitted' => ['Review', 'Approved', 'Published'],
                        'Review' => ['Approved', 'Published'],
                        'Approved' => ['Published'],
                        default => abort(409, 'Refresh the revenue list'),
                    } : [$r->target];
                    foreach ($steps as $target) {
                        $next = ['Draft' => ['Submitted', 'Cancelled'], 'Submitted' => ['Review', 'Rejected', 'Correction requested'], 'Review' => ['Approved', 'Rejected', 'Correction requested'], 'Correction requested' => ['Draft', 'Cancelled'], 'Approved' => ['Published'], 'Published' => ['Reversed']];
                        abort_unless(in_array($target, $next[$e->state] ?? []), 409, 'Refresh the workflow');
                        abort_unless(in_array($e->state, ['Draft', 'Correction requested']) ? $e->author == Auth::id() : manager() && $e->author != Auth::id(), 403, 'A separate reviewer is required');
                        abort_if(in_array($target, ['Correction requested', 'Reversed', 'Rejected']) && ! $comment, 422, 'Reason required');
                        abort_if($role === 'warehouse' && ! in_array($e->kind, ['Stock transfer', 'Stock receipt']), 403);
                        if ($e->kind === 'Consolidation policy' && $target === 'Approved') {
                            abort_unless($role === 'cfo', 403, 'CFO approval required');
                        }
                        if ($e->kind === 'Official extension' && in_array($target, ['Submitted', 'Approved', 'Published'])) {
                            abort_unless(DB::table('attachments')->where('entry', $id)->exists(), 422, 'Attach evidence of the official extension');
                        }
                        if ($target == 'Published' && $e->parent) {
                            EntryDetails::validateChild($e);
                        }
                        if ($target === 'Reversed' && $e->kind === 'Debit note') {
                            $parent = DB::table('entries')->lockForUpdate()->find($e->parent);
                            $others = DB::table('entries')->where('parent', $e->parent)->where('state', 'Published')->where('id', '!=', $id)->lockForUpdate()->get();
                            abort_if(bccomp(Intercompany::outstanding($parent, $others), 0, 4) < 0, 409, 'Reverse dependent settlements first');
                        }
                        if ($target == 'Reversed') {
                            abort_if(DB::table('entries')->where('parent', $id)->where('state', 'Published')->exists(), 409, 'Reverse dependent records first');
                        }
                        DB::table('entries')->where('id', $id)->update(['state' => $target, 'reversed_on' => $target === 'Reversed' ? today() : null, 'feedback' => $comment ?? $e->feedback, 'updated_at' => now()] + (in_array($target, ['Cancelled', 'Rejected', 'Reversed']) ? ['slot' => null, 'invoice_key' => null] : []));
                        auditEvent($op, ['before' => $e->state, 'company' => $e->company] + compact('id', 'target', 'comment'));
                        $e->state = $target;
                    }
                }
            } elseif ($op === 'rollback') {
                abort_unless(manager(), 403);
                $data = $r->validate(['batch' => 'required|string|size:32', 'reason' => 'required|string|max:500']);
                $items = DB::table('entries')->where('batch', $data['batch'])->whereNotNull('slot')->orderBy('date')->lockForUpdate()->get();
                abort_if($items->isEmpty(), 409, 'No active import');
                foreach ($items as $item) {
                    requireOpen(substr($item->date, 0, 7));
                    abort_if($item->author == Auth::id(), 403, 'Separate reviewer required');
                    $state = $item->state === 'Published' ? 'Reversed' : 'Cancelled';
                    DB::table('entries')->where('id', $item->id)->update(['slot' => null, 'state' => $state, 'reversed_on' => $state === 'Reversed' ? today() : null, 'updated_at' => now()]);
                    auditEvent('Import rollback', $data + ['id' => $item->id, 'before' => $item->state, 'after' => $state]);
                }
            } elseif ($op == 'preview' || $op == 'import') {
                abort_unless(manager(), 403);
                if ($op == 'preview') {
                    $file = $r->validate(['file' => 'required|file|max:4096|extensions:xlsx', 'sheet' => 'nullable|string|max:31', 'columns' => 'array:Company,Month,Amount,Kind,Category,Version,Reference', 'columns.*' => 'required|regex:/^[A-Z]{1,2}$/D'])['file'];
                    try {
                        $batch = Workbook::read($file->path(), $r->input('sheet'), $r->input('columns', []));
                    } catch (Throwable) {
                        abort(422, 'Unsupported or damaged workbook');
                    }
                    $batch['filename'] = $file->getClientOriginalName();
                    $batch['key'] = bin2hex(random_bytes(16));
                    cache()->put('source'.$batch['key'], base64_encode(file_get_contents($file->path())), 1800);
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
                    recordEntry(['company' => $company, 'date' => $s['month'].'-01', 'kind' => $s['kind'] ?? 'Revenue', 'metadata' => isset($s['kind']) ? json_encode(['category' => $s['category'], 'version' => $s['version']]) : null, 'amount' => $s['amount'], 'reference' => ($s['reference'] ?? '') ?: 'Excel '.$s['cell']], $s + ['filename' => $batch['filename'], 'batch' => $batch['key'], 'total' => $batch['totals'][$s['bucket'] ?? $s['month']]]);
                }
                $raw = cache('source'.$batch['key']);
                abort_unless($raw, 409, 'Source expired');
                $path = 'imports/'.$batch['key'].'.xlsx';
                abort_unless(Storage::disk('local')->put($path, base64_decode($raw)), 500);
                DB::table('import_batches')->insert(['id' => $batch['key'], 'author' => Auth::id(), 'filename' => $batch['filename'], 'preview' => json_encode($batch), 'path' => $path]);
                DB::afterCommit(fn () => cache()->forget('batch'.Auth::id()));
                auditEvent('Import', ['state' => 'Published', 'count' => count($ids), 'batch' => $batch['key']]);
            } else {
                abort(422);
            }

            return ['ok' => true];
        }, 3);
    });
});
Route::get('/', fn () => response()->file(public_path('ui/index.html'), ['Cache-Control' => 'no-store']));

Route::get('/api/export/{format}', function (Request $r, string $format) {
    $r->validate(['month' => 'required|date_format:Y-m', 'company' => 'nullable|integer', 'search' => 'nullable|string|max:200']);
    Settings::allow('export');
    $names = entities()->pluck('name', 'id');
    $q = DB::table('entries')->whereIn('company', $names->keys())->where('date', 'like', $r->month.'-%');
    if ($r->company) {
        $q->where('company', $r->company);
    }
    if (Auth::user()->role == 'warehouse') {
        $q->whereIn('kind', ['Stock transfer', 'Stock receipt']);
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
    $summary = 'Generated '.now()->toDateTimeString().' | '.($names[$r->company] ?? 'Authorized companies').' | Filter '.($r->search ?? 'All').' | Includes matching register states. Missing values are not zero.';
    $file = 'GroupSync-'.$r->month;
    if ($format === 'csv') {
        return response()->streamDownload(function () use ($rows, $summary, $file) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [$file, $summary], ',', '"', '');
            foreach ($rows as $row) {
                fputcsv($out, array_map(fn ($v) => preg_match('/^\s*[=+@-]/u', (string) $v) && ! is_numeric($v) ? "'".$v : $v, $row), ',', '"', '');
            }
            fclose($out);
        }, $file.'.csv');
    }
    if ($format == 'pdf') {
        $html = '<h2>Supun GroupSync | Register '.e($r->month).'</h2><p>'.e($summary).'</p><table cellpadding="5" border="1" style="font-size:10pt;border-collapse:collapse">';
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
    $s->getStyle('A1:H1')->getFont()->setBold(true);
    if (count($rows) > 1) {
        $s->getStyle('G2:G'.count($rows))->getNumberFormat()->setFormatCode('#,##0.00##');
    }
    $book->createSheet()->setTitle('Report details')->setCellValueExplicit('A1', $file, 's')->setCellValueExplicit('A2', $summary, 's');

    return response()->streamDownload(fn () => (new Xlsx($book))->save('php://output'), $file.'.xlsx');
})->middleware('auth:sanctum')->whereIn('format', ['xlsx', 'pdf', 'csv']);
