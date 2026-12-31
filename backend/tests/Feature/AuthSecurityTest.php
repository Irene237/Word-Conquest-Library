<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class AuthSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_creates_an_unverified_account_and_sends_verification_email(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/web/register', [
            'name' => 'Irene Test',
            'email' => 'irene@example.com',
            'phone' => '+237699000000',
            'password' => 'SecurePass123',
            'password_confirmation' => 'SecurePass123',
        ]);

        $response->assertCreated()
            ->assertJsonPath('requires_verification', true);

        $user = User::where('email', 'irene@example.com')->firstOrFail();

        $this->assertNull($user->email_verified_at);

        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_unverified_user_cannot_login(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'unverified@example.com',
            'password' => Hash::make('SecurePass123'),
        ]);

        $response = $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/web/login', [
            'email' => $user->email,
            'password' => 'SecurePass123',
        ]);

        $response->assertUnprocessable();
    }

    public function test_verified_user_can_login(): void
    {
        $user = User::factory()->create([
            'email' => 'verified@example.com',
            'password' => Hash::make('SecurePass123'),
        ]);

        $response = $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/web/login', [
            'email' => $user->email,
            'password' => 'SecurePass123',
        ]);

        $response->assertSuccessful()
            ->assertJsonPath('user.email', 'verified@example.com');

        $this->assertAuthenticatedAs($user);
    }

    public function test_signed_verification_link_verifies_email(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'verification@example.com',
        ]);

        $verificationUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            [
                'id' => $user->id,
                'hash' => sha1($user->email),
            ]
        );

        $response = $this->get($verificationUrl);

        $response->assertRedirect();

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_forgot_password_sends_reset_notification(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'reset@example.com',
        ]);

        $response = $this->postJson('/api/forgot-password', [
            'email' => $user->email,
        ]);

        $response->assertSuccessful();

        Notification::assertSentTo($user, ResetPassword::class);
    }
    public function test_password_change_preserves_current_token_and_revokes_other_tokens(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('OldPassword123'),
        ]);

        $currentToken = $user->createToken('current-device');
        $oldToken = $user->createToken('old-device');

        $response = $this->withToken($currentToken->plainTextToken)
            ->putJson('/api/user/password', [
                'current_password' => 'OldPassword123',
                'password' => 'NewPassword456',
                'password_confirmation' => 'NewPassword456',
            ]);

        $response->assertSuccessful();

        $this->assertTrue(Hash::check('NewPassword456', $user->fresh()->password));

        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $currentToken->accessToken->id,
        ]);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $oldToken->accessToken->id,
        ]);
    }

    public function test_mobile_logout_revokes_current_token(): void
    {
        $user = User::factory()->create();

        $token = $user->createToken('mobile-device');

        $response = $this->withToken($token->plainTextToken)
            ->postJson('/api/logout');

        $response->assertSuccessful();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $token->accessToken->id,
        ]);
    }
}