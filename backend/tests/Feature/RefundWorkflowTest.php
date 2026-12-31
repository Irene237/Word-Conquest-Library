<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Payment;
use App\Models\RefundRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class RefundWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function createPaidOrder(): array
    {
        $client = User::factory()->create(['role' => 'client']);
        $admin = User::factory()->create(['role' => 'admin']);

        $order = Order::create([
            'user_id' => $client->id,
            'order_number' => 'WCL-' . uniqid(),
            'subtotal' => 10000,
            'discount_amount' => 0,
            'delivery_fee' => 0,
            'total_amount' => 10000,
            'currency' => 'XAF',
            'delivery_method' => 'pickup',
            'recipient_name' => 'Client Test',
            'recipient_phone' => '690000000',
            'status' => 'confirmed',
            'payment_status' => 'paid',
        ]);

        $payment = Payment::create([
            'order_id' => $order->id,
            'provider' => 'flutterwave',
            'tx_ref' => 'TX-' . uniqid(),
            'amount' => 10000,
            'currency' => 'XAF',
            'status' => 'successful',
            'paid_at' => now(),
        ]);

        return compact('client', 'admin', 'order', 'payment');
    }

    public function test_client_can_submit_refund_request(): void
    {
        Notification::fake();
        $data = $this->createPaidOrder();

        $response = $this->actingAs($data['client'], 'sanctum')
            ->postJson("/api/orders/{$data['order']->id}/refunds", [
                'amount' => 4000,
                'reason' => 'Commande non conforme.',
            ]);

        $response->assertCreated()
            ->assertJsonPath('refund.status', 'pending');

        $this->assertDatabaseHas('refund_requests', [
            'order_id' => $data['order']->id,
            'amount' => 4000,
            'status' => 'pending',
        ]);

        $this->assertDatabaseHas('order_histories', [
            'order_id' => $data['order']->id,
            'action' => 'refund_requested',
        ]);
    }

    public function test_client_cannot_request_more_than_paid_amount(): void
    {
        Notification::fake();
        $data = $this->createPaidOrder();

        $this->actingAs($data['client'], 'sanctum')
            ->postJson("/api/orders/{$data['order']->id}/refunds", [
                'amount' => 12000,
                'reason' => 'Remboursement demandé.',
            ])
            ->assertUnprocessable();

        $this->assertDatabaseCount('refund_requests', 0);
    }

    public function test_admin_can_approve_refund_request(): void
    {
        Notification::fake();
        $data = $this->createPaidOrder();

        $refund = RefundRequest::create([
            'order_id' => $data['order']->id,
            'payment_id' => $data['payment']->id,
            'user_id' => $data['client']->id,
            'amount' => 4000,
            'reason' => 'Demande de test.',
            'status' => 'pending',
        ]);

        $this->actingAs($data['admin'], 'sanctum')
            ->patchJson("/api/admin/refunds/{$refund->id}/review", [
                'decision' => 'approved',
                'admin_note' => 'Demande validée.',
            ])
            ->assertOk()
            ->assertJsonPath('refund.status', 'approved');

        $this->assertDatabaseHas('refund_requests', [
            'id' => $refund->id,
            'status' => 'approved',
            'reviewed_by' => $data['admin']->id,
        ]);
    }

    public function test_admin_can_reject_refund_request(): void
    {
        Notification::fake();
        $data = $this->createPaidOrder();

        $refund = RefundRequest::create([
            'order_id' => $data['order']->id,
            'payment_id' => $data['payment']->id,
            'user_id' => $data['client']->id,
            'amount' => 4000,
            'reason' => 'Demande de test.',
            'status' => 'pending',
        ]);

        $this->actingAs($data['admin'], 'sanctum')
            ->patchJson("/api/admin/refunds/{$refund->id}/review", [
                'decision' => 'rejected',
                'admin_note' => 'Conditions non remplies.',
            ])
            ->assertOk()
            ->assertJsonPath('refund.status', 'rejected');
    }

    public function test_admin_can_confirm_completed_partial_refund(): void
    {
        Notification::fake();
        $data = $this->createPaidOrder();

        $refund = RefundRequest::create([
            'order_id' => $data['order']->id,
            'payment_id' => $data['payment']->id,
            'user_id' => $data['client']->id,
            'amount' => 4000,
            'reason' => 'Demande de test.',
            'status' => 'approved',
        ]);

        $this->actingAs($data['admin'], 'sanctum')
            ->call('PATCH', "/api/admin/refunds/{$refund->id}/complete", [
                'provider_reference' => 'REF-TEST-001',
            ], [], [
                'evidence' => UploadedFile::fake()->create('refund-proof.pdf', 100, 'application/pdf'),
            ], ['HTTP_ACCEPT' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('refund.status', 'refunded');

        Storage::disk('local')->assertExists($refund->fresh()->evidence_path);

        $this->assertDatabaseHas('refund_requests', [
            'id' => $refund->id,
            'status' => 'refunded',
            'provider_reference' => 'REF-TEST-001',
        ]);

        $this->assertDatabaseHas('orders', [
            'id' => $data['order']->id,
            'payment_status' => 'partially_refunded',
        ]);

        $this->assertDatabaseHas('order_histories', [
            'order_id' => $data['order']->id,
            'action' => 'refund_completed',
        ]);
    }
}