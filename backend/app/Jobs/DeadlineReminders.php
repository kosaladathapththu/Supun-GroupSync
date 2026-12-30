<?php

namespace App\Jobs;

use App\Intercompany;
use App\Settings;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class DeadlineReminders implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        $today = today();
        $days = array_map('intval', explode(',', Settings::values()['days']));
        DB::table('entries')->where('state', 'Published')->whereIn('kind', ['Tax', 'Calendar event', 'Payable', 'Receivable', 'Intercompany', 'Opening balance'])->chunkById(200, function ($rows) use ($today, $days) {
            foreach ($rows as $row) {
                $children = DB::table('entries')->where('parent', $row->id)->where('state', 'Published')->whereDate('date', '<=', $today)->get();
                $remaining = Intercompany::outstanding($row, $children);
                $dates = [];
                if ($row->kind === 'Calendar event' || bccomp($remaining, 0, 4) > 0) {
                    $dates[$row->kind] = $row->kind === 'Tax' ? (DB::table('entries')->where('parent', $row->id)->where('kind', 'Official extension')->where('state', 'Published')->max('date') ?? $row->date) : ($row->due_date ?? $row->date);
                }
                if ($row->kind === 'Tax' && ! $children->contains('kind', 'Return filed')) {
                    $dates['Return'] = json_decode($row->metadata ?? '{}')->return_due ?? null;
                }
                foreach (array_filter($dates) as $category => $due) {
                    $distance = (int) $today->diffInDays($due, false);
                    if ($distance < 0 || in_array($distance, $days, true)) {
                        $created = DB::table('reminders')->insertOrIgnore(['entry' => $row->id, 'due' => $due, 'category' => $category, 'sent' => $today->toDateString()]);
                        if ($created && config('group.mail_reminders') && config('mail.default') === 'smtp') {
                            foreach (DB::table('users')->whereIn('role', ['admin', 'cfo'])->pluck('email') as $email) {
                                Mail::raw("A GroupSync deadline requires review. Sign in to check item #$row->id.", fn ($message) => $message->to($email)->subject('GroupSync deadline reminder'));
                            }
                        }
                    }
                }
            }
        });
    }
}
