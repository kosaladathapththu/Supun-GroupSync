<?php

use App\Policies\EntryPolicy;
use App\Settings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::post('entries/{id}/documents', function (Request $r, int $id, EntryPolicy $policy) {
    Settings::allow('attach');
    $file = $r->validate(['file' => 'required|file|max:4096|mimes:pdf,jpg,jpeg,png|extensions:pdf,jpg,jpeg,png'])['file'];

    return DB::transaction(function () use ($id, $file, $policy, $r) {
        $entry = visibleEntries()->find($id);
        abort_unless($entry, 403);
        requireOpen(substr($entry->date, 0, 7));
        $entry = visibleEntries()->lockForUpdate()->find($id);
        abort_unless($entry && $policy->attach($r->user(), $entry), 403);
        $path = $file->store('documents', 'local');
        abort_unless($path, 500);
        $doc = DB::table('attachments')->insertGetId(['entry' => $id, 'author' => $r->user()->id, 'path' => $path, 'extension' => $file->extension()]);
        auditEvent('Attachment', compact('id', 'doc'));

        return ['id' => $doc];
    });
})->middleware('throttle:15,1');
Route::get('documents/{id}', function (int $id) {
    $doc = DB::table('attachments')->whereIn('entry', visibleEntries()->select('id'))->find($id);
    abort_unless($doc, 404);
    auditEvent('Document download', ['id' => $id, 'entry' => $doc->entry]);

    return Storage::disk('local')->download($doc->path, "Attachment-$id.".$doc->extension, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
});
