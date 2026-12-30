<?php

namespace App;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

final class Settings
{
    public const PERMISSIONS = ['entry', 'workflow', 'export', 'attach', 'reconcile', 'period', 'import'];

    public static function values(): array
    {
        $saved = DB::table('system_settings')->where('key', 'general')->value('value');

        return json_decode($saved ?? '{}', true) + [
            'name' => 'Supun Group',
            'days' => config('app.reminder_days'),
            'tax_types' => 'VAT,SSCL,Corporate Income Tax,APIT,WHT,AIT,SET,Other',
            'expenses' => 'Salaries and wages,Rent,Electricity,Transport,Administration,Marketing,Maintenance,Depreciation,Other',
        ];
    }

    public static function configure(Request $r): void
    {
        abort_unless(Auth::user()->role === 'admin', 403);
        if ($r->input('op') === 'profile') {
            $data = $r->validate(['name' => 'required|string|max:80|unique:access_profiles,name', 'role' => 'required|in:cfo,accountant,assistant,warehouse,auditor,director', 'permissions' => 'array', 'permissions.*' => 'in:'.implode(',', self::PERMISSIONS)]);
            $data['permissions'] = json_encode($data['permissions'] ?? []);
            $id = DB::table('access_profiles')->insertGetId($data);
            auditEvent('Access profile', $data + ['id' => $id]);

            return;
        }
        $before = self::values();
        $values = $r->validate(['name' => 'required|string|max:150', 'days' => 'required|regex:/^\d{1,3}(,\d{1,3}){0,29}$/D', 'tax_types' => 'required|string|max:800', 'expenses' => 'required|string|max:1000']);
        DB::table('system_settings')->updateOrInsert(['key' => 'general'], ['value' => json_encode($values)]);
        auditEvent('Settings', compact('before', 'values'));
    }

    public static function permissions(): array
    {
        $user = Auth::user();
        if (! $user->profile_id) {
            return self::PERMISSIONS;
        }
        $permissions = DB::table('access_profiles')->where('role', $user->role)->where('id', $user->profile_id)->value('permissions');

        return json_decode($permissions ?? '[]', true);
    }

    public static function allow(string $permission): void
    {
        abort_unless(in_array($permission, self::permissions(), true), 403);
    }

    public static function company(Request $r): void
    {
        abort_unless(Auth::user()->role === 'admin', 403);
        $data = $r->validate([
            'id' => 'nullable|integer|exists:companies,id',
            'name' => 'required|string|max:150', 'category' => 'required|string|max:50', 'active' => 'required|boolean',
            'code' => 'nullable|string|max:32', 'year_start' => 'integer|between:1,12', 'reporting_group' => 'nullable|string|max:120', 'details' => 'nullable|string|max:3000',
            'parent_id' => 'nullable|integer|exists:companies,id', 'profile' => 'array:registered,registration,tin,vat,address,contact,tax_types,logo',
            'profile.*' => 'nullable|string|max:800', 'profile.logo' => 'nullable|url:https|max:500',
        ]);
        $id = $data['id'] ?? null;
        unset($data['id']);
        $companies = DB::table('companies')->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        $parent = $data['parent_id'] ?? null;
        $seen = [];
        while ($parent) {
            abort_if($parent == $id || isset($seen[$parent]), 422, 'Company hierarchy cannot contain a cycle');
            $seen[$parent] = true;
            $parent = $companies[$parent]->parent_id;
        }
        foreach (['name', 'code'] as $key) {
            if (! empty($data[$key])) {
                abort_if(DB::table('companies')->where($key, $data[$key])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists(), 422, "Duplicate company $key");
            }
        }
        $before = $companies->get($id);
        $data['details'] = json_encode($data['details'] ?? '');
        if (isset($data['profile'])) {
            $data['profile'] = json_encode($data['profile']);
        }
        if ($id) {
            DB::table('companies')->where('id', $id)->update($data);
        } else {
            $id = DB::table('companies')->insertGetId($data);
        }
        auditEvent('Company',compact('id','before','data'));
    }
}
