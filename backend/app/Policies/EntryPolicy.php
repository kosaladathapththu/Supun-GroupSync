<?php

namespace App\Policies;

use App\Models\User;

class EntryPolicy
{
    public function attach(User $user, object $entry): bool
    {
        return $user->id == $entry->author && $entry->state === 'Draft' &&
            in_array($user->role, ['admin', 'cfo', 'accountant', 'assistant', 'warehouse']);
    }
}
