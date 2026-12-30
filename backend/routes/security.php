<?php

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

Route::post('/api/login', function (Request $r, Google2FA $otp) {
    $data = $r->validate(['email' => 'required|email|max:254', 'password' => 'required|string', 'code' => 'nullable|digits:6']);
    $user = DB::transaction(function () use ($data, $otp) {
        $user = User::whereEmail($data['email'])->lockForUpdate()->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            if ($user) {
                DB::table('events')->insert(['actor' => $user->id, 'action' => 'Failed sign-in', 'details' => '{}']);
            }

            return null;
        }
        if ($user->mfa_enabled) {
            $counter = ! empty($data['code']) ? $otp->verifyKeyNewer($user->otp_secret, $data['code'], $user->otp_counter, 1) : false;
            if (! $counter) {
                DB::table('events')->insert(['actor' => $user->id, 'action' => 'Failed authenticator', 'details' => '{}']);

                return null;
            }
            $user->forceFill(['otp_counter' => $counter])->save();
        }

        return $user;
    });
    abort_unless($user, 422, 'Check email, password and any required authenticator code');
    Auth::guard('web')->login($user);
    $r->session()->regenerate();
    $r->session()->forget('enrollment');
    auditEvent('Login', []);
})->middleware('throttle:6,1');

Route::post('/api/authenticator', function (Request $r, Google2FA $otp) {
    $data = $r->validate(['password' => 'required|string|current_password:web', 'action' => 'required|in:begin,enable,disable', 'code' => 'required_unless:action,begin|nullable|digits:6']);

    return DB::transaction(function () use ($r, $data, $otp) {
        $user = User::lockForUpdate()->findOrFail(Auth::id());
        $disable = $data['action'] === 'disable';
        abort_unless($disable === $user->mfa_enabled, 409, 'Refresh your account');
        if ($data['action'] === 'begin') {
            $key = $otp->generateSecretKey();
            $r->session()->put('enrollment', [$user->id, $key, now()->addMinutes(10)->timestamp]);

            return response()->json(['key' => $key])->header('Cache-Control', 'no-store');
        }
        if (! $disable) {
            [$owner,$key,$expiry] = $r->session()->get('enrollment', [null, null, 0]);
            abort_unless($owner === $user->id && $expiry > time(), 409, 'Start setup again');
        }
        $counter = $otp->verifyKeyNewer($disable ? $user->otp_secret : $key, $data['code'], $user->otp_counter, 1);
        abort_unless($counter, 422, 'Use a new authenticator code');
        $user->forceFill(['otp_secret' => $disable ? null : $key, 'mfa_enabled' => ! $disable, 'otp_counter' => $disable ? 0 : $counter])->save();
        $r->session()->forget('enrollment');
        DB::table('sessions')->where('user_id', $user->id)->where('id', '!=', $r->session()->getId())->delete();
        auditEvent('Authenticator', ['enabled' => ! $disable]);

        return ['ok' => true];
    });
})->middleware(['auth:sanctum', 'throttle:6,1']);

Route::post('/api/forgot', function (Request $r) {
    abort_unless(config('mail.default') === 'smtp' || app()->environment('testing'), 503, 'Email recovery is offline. Contact your administrator.');
    $credentials = $r->validate(['email' => 'required|email']);
    ResetPassword::createUrlUsing(fn ($user, $token) => rtrim(config('app.url'), '/').'/#/recover?'.http_build_query(['token' => $token, 'email' => $user->email]));
    Password::sendResetLink($credentials);

    return ['ok' => true];
})->middleware('throttle:3,1');

Route::post('/api/reset', function (Request $r) {
    $credentials = $r->validate(['email' => 'required|email', 'token' => 'required|string', 'password' => 'required|string|confirmed|min:12|max:72']);
    $result = Password::reset($credentials, function (User $user, $password) {
        DB::transaction(function () use ($user, $password) {
            $user->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            DB::table('events')->insert(['actor' => $user->id, 'action' => 'Password reset', 'details' => '{}']);
        });
    });
    abort_unless($result === Password::PASSWORD_RESET,422,'Invalid or expired reset link');

    return ['ok' => true];
})->middleware('throttle:6,1');
