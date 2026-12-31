<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Notifications\OrderLifecycleNotification;
use App\Services\FlutterwaveService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class PaymentController extends Controller
{
    public function initialize(Request $request, Order $order, FlutterwaveService $flutterwave)
    {
        abort_unless($order->user_id === $request->user()->id, 403);

        if ($order->payment_status === 'paid' || (float) $order->total_amount <= 0) {
            throw ValidationException::withMessages([
                'payment' => 'Cette commande ne peut pas être payée.',
            ]);
        }

                $existing = $order->payments()
            ->where('status', 'pending')
            ->where('provider', 'flutterwave')
            ->latest()
            ->first();

        $txRef = $existing?->tx_ref ?? ('WCL-' . strtoupper(Str::random(20)));

        $payment = $existing ?? $order->payments()->create([
            'provider' => 'flutterwave',
            'tx_ref' => $txRef,
            'amount' => $order->total_amount,
            'currency' => $order->currency,
            'status' => 'pending',
        ]);

        try {
            $data = $flutterwave->createPayment([
                'tx_ref' => $txRef,
                'amount' => (float) $order->total_amount,
                'currency' => $order->currency,
                'redirect_url' => rtrim(config('app.frontend_url', 'http://localhost:5173'), '/') . '/payment/return',
                'customer' => [
                    'email' => $request->user()->email,
                    'name' => $request->user()->name,
                    'phonenumber' => $request->user()->phone ?? '',
                ],
                'customizations' => [
                    'title' => 'Word Conquest Library',
                    'description' => 'Paiement de la commande ' . $order->order_number,
                ],
                'meta' => [
                    'order_id' => $order->id,
                ],
            ]);

            return response()->json([
                'message' => 'Paiement initialisé.',
                'payment_link' => $data['link'],
                'tx_ref' => $txRef,
            ]);
        } catch (\Throwable $e) {
            $payment->update([
                'status' => 'failed',
                'failure_reason' => $e->getMessage(),
            ]);

            throw $e;
        }
    }

    public function verify(Request $request, Order $order, FlutterwaveService $flutterwave)
    {
        abort_unless($order->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'transaction_id' => 'required|string|max:100',
            'tx_ref' => 'required|string|max:100',
        ]);

        $payment = $order->payments()
            ->where('tx_ref', $data['tx_ref'])
            ->where('provider', 'flutterwave')
            ->firstOrFail();

        if ($payment->status === 'successful') {
            return response()->json([
                'message' => 'Paiement déjà confirmé.',
                'payment_status' => 'paid',
                'order' => $order->fresh(),
            ]);
        }

        $result = $flutterwave->verifyTransaction($data['transaction_id']);
        $transaction = $result['data'] ?? [];

        $valid = ($result['status'] ?? '') === 'success'
            && ($transaction['status'] ?? '') === 'successful'
            && (string) ($transaction['id'] ?? '') === (string) $data['transaction_id']
            && (string) ($transaction['tx_ref'] ?? '') === $payment->tx_ref
            && strtoupper((string) ($transaction['currency'] ?? '')) === strtoupper($payment->currency)
            && number_format((float) ($transaction['amount'] ?? 0), 2, '.', '') === number_format((float) $payment->amount, 2, '.', '');

        if (!$valid) {
            return response()->json([
                'message' => 'Le paiement n’a pas pu être vérifié ou les montants ne correspondent pas.',
                'payment_status' => 'unpaid',
            ], 422);
        }

        $paymentConfirmed = false;
        DB::transaction(function () use ($payment, $order, $transaction, $data, &$paymentConfirmed) {
            $lockedPayment = Payment::whereKey($payment->id)->lockForUpdate()->first();
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->first();

            if ($lockedPayment->status === 'successful') {
                return;
            }

            $lockedPayment->update([
                'transaction_id' => (string) $data['transaction_id'],
                'status' => 'successful',
                'gateway_response' => $transaction,
                'paid_at' => now(),
                'verified_at' => now(),
            ]);

            $lockedOrder->update([
                'payment_status' => 'paid',
                'status' => 'confirmed',
                'confirmed_at' => now(),
            ]);
            $this->finalizePaidOrder($lockedOrder);
            $paymentConfirmed = true;
        });

        if ($paymentConfirmed) {
            $order->user->notify(new OrderLifecycleNotification(
                $order,
                'payment_confirmed',
                'Paiement confirmé',
                "Le paiement de votre commande {$order->order_number} a été confirmé."
            ));
        }

        return response()->json([
            'message' => 'Paiement confirmé avec succès.',
            'payment_status' => 'paid',
            'order' => $order->fresh()->load('items'),
        ]);
    }

    public function webhook(Request $request, FlutterwaveService $flutterwave)
    {
        $signature = (string) $request->header('verif-hash', '');

        if (!$flutterwave->verifyWebhook($signature)) {
            abort(401, 'Signature webhook invalide.');
        }

        $payload = $request->all();

        if (($payload['event'] ?? '') !== 'charge.completed') {
            return response()->json(['message' => 'Evenement ignore.']);
        }

        $transactionId = $payload['data']['id'] ?? null;

        if (!$transactionId) {
            return response()->json(['message' => 'Transaction manquante.'], 400);
        }

        $result = $flutterwave->verifyTransaction((string) $transactionId);
        $transaction = $result['data'] ?? [];

        if ((string) ($transaction['id'] ?? '') !== (string) $transactionId) {
            return response()->json(['message' => 'Identifiant de transaction invalide.'], 422);
        }

        if (($result['status'] ?? '') !== 'success'
            || ($transaction['status'] ?? '') !== 'successful') {
            return response()->json(['message' => 'Paiement non confirme.'], 422);
        }

        $payment = Payment::where('tx_ref', $transaction['tx_ref'] ?? '')
            ->where('provider', 'flutterwave')
            ->first();

        if (!$payment) {
            return response()->json(['message' => 'Paiement introuvable.'], 404);
        }

        $valid = strtoupper((string) ($transaction['currency'] ?? ''))
                === strtoupper($payment->currency)
            && number_format((float) ($transaction['amount'] ?? 0), 2, '.', '')
                === number_format((float) $payment->amount, 2, '.', '');

        if (!$valid) {
            return response()->json(['message' => 'Montant ou devise invalide.'], 422);
        }

        $paymentConfirmed = false;
        DB::transaction(function () use ($payment, $transaction, $transactionId, &$paymentConfirmed) {
            $lockedPayment = Payment::whereKey($payment->id)->lockForUpdate()->first();

            if ($lockedPayment->status === 'successful') {
                return;
            }

            $order = Order::whereKey($lockedPayment->order_id)->lockForUpdate()->first();

            $lockedPayment->update([
                'transaction_id' => (string) $transactionId,
                'status' => 'successful',
                'gateway_response' => $transaction,
                'paid_at' => now(),
                'verified_at' => now(),
            ]);

            $order->update([
                'payment_status' => 'paid',
                'status' => 'confirmed',
                'confirmed_at' => now(),
            ]);
            $this->finalizePaidOrder($order);
            $paymentConfirmed = true;
        });

        if ($paymentConfirmed) {
            $order = Order::with('user')->findOrFail($payment->order_id);
            $order->user->notify(new OrderLifecycleNotification(
                $order,
                'payment_confirmed',
                'Paiement confirmé',
                "Le paiement de votre commande {$order->order_number} a été confirmé."
            ));
        }

        return response()->json(['message' => 'Paiement confirme.']);
        }

    private function finalizePaidOrder(Order $order): void
    {
        // Le stock est déjà réservé et décrémenté lors de la création
        // de la commande. Ne pas le décrémenter une seconde fois.
    }
}