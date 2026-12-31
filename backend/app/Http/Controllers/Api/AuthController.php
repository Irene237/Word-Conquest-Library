<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Auth\Events\Verified;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        return $this->createAccount($request, true);
    }

    public function webRegister(Request $request)
    {
        return $this->createAccount($request, false);
    }

    private function createAccount(Request $request, bool $mobile)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email'))),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'email' => ['required', 'email:rfc', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[+\d\s().-]{7,30}$/'],
            'password' => [
                'required', 'string', 'min:10', 'confirmed',
                'regex:/[a-z]/',
                'regex:/[A-Z]/',
                'regex:/[0-9]/',
            ],
        ]);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'role' => 'client',
        ]);

        $user->sendEmailVerificationNotification();

        return response()->json([
            'message' => 'Compte crÃƒÆ’Ã‚Â©ÃƒÆ’Ã‚Â©. Consultez votre boÃƒÆ’Ã‚Â®te e-mail pour vÃƒÆ’Ã‚Â©rifier votre adresse.',
            'requires_verification' => true,
            'user' => $user,
        ], 201);
    }

    public function login(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower(trim($validated['email'])))->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Les identifiants sont incorrects.'],
            ]);
        }

        if (!$user->hasVerifiedEmail()) {
            throw ValidationException::withMessages([
                'email' => ['Veuillez vÃƒÆ’Ã‚Â©rifier votre adresse e-mail avant de vous connecter.'],
            ]);
        }

        return response()->json([
            'message' => 'Connexion rÃƒÆ’Ã‚Â©ussie.',
            'user' => $user,
            'token' => $user->createToken('word-conquest-mobile')->plainTextToken,
        ]);
    }

    public function webLogin(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $credentials = [
            'email' => strtolower(trim($validated['email'])),
            'password' => $validated['password'],
        ];

        if (!Auth::guard('web')->attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => ['Les identifiants sont incorrects.'],
            ]);
        }

        $user = Auth::guard('web')->user();

        if (!$user->hasVerifiedEmail()) {
            Auth::guard('web')->logout();

            throw ValidationException::withMessages([
                'email' => ['Veuillez vÃƒÆ’Ã‚Â©rifier votre adresse e-mail avant de vous connecter.'],
            ]);
        }

        $request->session()->regenerate();

        return response()->json([
            'message' => 'Connexion rÃƒÆ’Ã‚Â©ussie.',
            'user' => $user,
        ]);
    }

    public function adminLogin(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $credentials = [
            'email' => strtolower(trim($validated['email'])),
            'password' => $validated['password'],
        ];

        if (!Auth::guard('web')->attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => ['Identifiants incorrects.'],
            ]);
        }

        $user = Auth::guard('web')->user();

        if (!in_array($user->role, [
            'admin',
            'gestionnaire_bibliotheque',
            'gestionnaire_commandes',
        ], true)) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            abort(403, 'Ce compte ne possède pas les droits administrateur.');
        }

        if (!$user->hasVerifiedEmail()) {
            Auth::guard('web')->logout();

            throw ValidationException::withMessages([
                'email' => ['Veuillez vérifier votre adresse e-mail.'],
            ]);
        }

        $request->session()->regenerate();

        return response()->json([
            'message' => 'Connexion administrateur réussie.',
            'user' => $user,
        ]);
    }
    public function verifyEmail(Request $request, string $id, string $hash)
    {
        $user = User::findOrFail($id);

        if (!hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            abort(403, 'Lien de vÃƒÆ’Ã‚Â©rification invalide.');
        }

        if (!$user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
            event(new Verified($user));
        }

        return redirect(
            rtrim(config('app.frontend_url', 'http://localhost:5173'), '/') . '/catalogue'
            
        );
    }

    public function resendVerification(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', strtolower(trim($validated['email'])))->first();

        if ($user && !$user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return response()->json([
            'message' => 'Si un compte non vÃƒÆ’Ã‚Â©rifiÃƒÆ’Ã‚Â© correspond ÃƒÆ’Ã‚Â  cette adresse, un nouvel e-mail sera envoyÃƒÆ’Ã‚Â©.',
        ]);
    }

    public function forgotPassword(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        Password::sendResetLink([
            'email' => strtolower(trim($validated['email'])),
        ]);

        return response()->json([
            'message' => 'Si cette adresse correspond ÃƒÆ’Ã‚Â  un compte, un lien de rÃƒÆ’Ã‚Â©initialisation sera envoyÃƒÆ’Ã‚Â©.',
        ]);
    }

    public function resetPassword(Request $request)
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => [
                'required', 'string', 'min:10', 'confirmed',
                'regex:/[a-z]/',
                'regex:/[A-Z]/',
                'regex:/[0-9]/',
            ],
        ]);

        $status = Password::reset(
            [
                'email' => strtolower(trim($validated['email'])),
                'password' => $validated['password'],
                'password_confirmation' => $request->input('password_confirmation'),
                'token' => $validated['token'],
            ],
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => $password,
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Le lien est invalide ou a expirÃƒÆ’Ã‚Â©. Demandez-en un nouveau.',
            ], 422);
        }

        return response()->json([
            'message' => 'Votre mot de passe a ÃƒÆ’Ã‚Â©tÃƒÆ’Ã‚Â© rÃƒÆ’Ã‚Â©initialisÃƒÆ’Ã‚Â©.',
        ]);
    }

    public function logout(Request $request)
    {
        $token = $request->user()->currentAccessToken();

        if ($token && method_exists($token, 'delete')) {
            $token->delete();
        }

        return response()->json(['message' => 'DÃƒÆ’Ã‚Â©connexion rÃƒÆ’Ã‚Â©ussie.']);
    }

    public function webLogout(Request $request)
    {
        if ($request->hasSession()) {
            Auth::guard('web')->logout();

            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'DÃƒÆ’Ã‚Â©connexion rÃƒÆ’Ã‚Â©ussie.',
        ]);
    }

    public function profile(Request $request)
    {
        return response()->json(['user' => $request->user()]);
    }

    public function updateProfile(Request $request)
{
    $user = $request->user();

    $validated = $request->validate([
        'name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
        'email' => [
            'sometimes',
            'required',
            'email:rfc',
            'max:255',
            Rule::unique('users', 'email')->ignore($user->id),
        ],
        'phone' => [
            'sometimes',
            'nullable',
            'string',
            'max:30',
            'regex:/^[+\d\s().-]{7,30}$/',
        ],
    ]);

    if (isset($validated['email'])) {
        $validated['email'] = strtolower(trim($validated['email']));
    }

    $emailChanged = isset($validated['email'])
        && $validated['email'] !== $user->email;

    $user->fill($validated);

    if ($emailChanged) {
        $user->email_verified_at = null;
    }

    $user->save();

    if ($emailChanged) {
        $user->tokens()->delete();
        $user->sendEmailVerificationNotification();

        if ($request->hasSession()) {
            Auth::guard('web')->logout();

            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'Adresse modifiÃƒÆ’Ã‚Â©e. VÃƒÆ’Ã‚Â©rifiez votre nouvelle adresse e-mail.',
            'requires_verification' => true,
        ]);
    }

    return response()->json([
        'message' => 'Profil mis ÃƒÆ’Ã‚Â  jour.',
        'user' => $user,
    ]);
}

    public function updatePreferences(Request $request)
    {
        $validated = $request->validate([
            'theme' => ['sometimes', 'required', 'in:clair,sombre,vert,bleu,rose'],
            'language' => ['sometimes', 'required', 'in:fr,en'],
        ]);

        $user = $request->user();
        $user->fill($validated);
        $user->save();

        return response()->json([
            'message' => 'Préférences enregistrées.',
            'user' => $user,
        ]);
    }
    public function changePassword(Request $request)
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => [
                'required',
                'string',
                'min:10',
                'confirmed',
                'regex:/[a-z]/',
                'regex:/[A-Z]/',
                'regex:/[0-9]/',
            ],
        ]);

        $user = $request->user();
        $currentToken = $user->currentAccessToken();

        $user->password = $validated['password'];
        $user->setRememberToken(Str::random(60));
        $user->save();

        if ($currentToken && $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken) {
            $user->tokens()
                ->where('id', '!=', $currentToken->getKey())
                ->delete();
        } else {
            $user->tokens()->delete();
        }

        if ($request->hasSession()) {
            $request->session()->getHandler()->destroy(
                $request->session()->getId()
            );

            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Mot de passe modifiÃƒÆ’Ã‚Â©. Les autres connexions ont ÃƒÆ’Ã‚Â©tÃƒÆ’Ã‚Â© rÃƒÆ’Ã‚Â©voquÃƒÆ’Ã‚Â©es.',
        ]);
    }
}

