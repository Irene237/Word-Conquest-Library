<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\RefundRequest;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class RefundController extends Controller
{
    public function indexMine(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 403);

        return response()->json(
            $order->refundRequests()
                ->where('user_id', $request->user()->id)
                ->with('payment:id,provider,transaction_id,amount,currency')
                ->latest()
                ->paginate(10)
        );
    }

    public function store(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'amount' => 'required|numeric|gt:0',
            'reason' => 'required|string|max:1000',
        ]);

        $refund = DB::transaction(function () use ($request, $order, $data) {
            $lockedOrder = Order::whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedOrder->payment_status !== 'paid'
                || $lockedOrder->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'order' => 'Cette commande ne peut pas faire l’objet d’un remboursement.',
                ]);
            }

            $payment = Payment::where('order_id', $lockedOrder->id)
                ->where('status', 'successful')
                ->latest()
                ->lockForUpdate()
                ->first();

            if (!$payment) {
                throw ValidationException::withMessages([
                    'payment' => 'Aucun paiement confirmé pour cette commande.',
                ]);
            }

            $reserved = (float) RefundRequest::where('payment_id', $payment->id)
                ->whereIn('status', ['pending', 'approved', 'processing', 'refunded'])
                ->sum('amount');

            $available = (float) $payment->amount - $reserved;
            $amount = round((float) $data['amount'], 2);

            if ($amount > $available) {
                throw ValidationException::withMessages([
                    'amount' => 'Le montant demandé dépasse le montant encore remboursable.',
                ]);
            }

            $refund = RefundRequest::create([
                'order_id' => $lockedOrder->id,
                'payment_id' => $payment->id,
                'user_id' => $request->user()->id,
                'amount' => $amount,
                'reason' => $data['reason'],
                'status' => 'pending',
            ]);

            DB::table('order_histories')->insert([
                'order_id' => $lockedOrder->id,
                'user_id' => $request->user()->id,
                'action' => 'refund_requested',
                'new_values' => json_encode([
                    'refund_id' => $refund->id,
                    'amount' => $amount,
                    'status' => 'pending',
                ]),
                'description' => 'Demande de remboursement soumise.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $refund;
        });

        $request->user()->notify(new OrderLifecycleNotification(
            $order,
            'refund_requested',
            'Demande de remboursement reçue',
            "Votre demande de remboursement de {$refund->amount} {$order->currency} pour la commande {$order->order_number} a été enregistrée."
        ));

        return response()->json([
            'message' => 'Demande de remboursement enregistrée.',
            'refund' => $refund->load('payment'),
        ], 201);
    }

    public function adminIndex(Request $request)
    {
        $query = RefundRequest::with([
            'order:id,order_number,currency,total_amount',
            'user:id,name,email',
            'payment:id,provider,transaction_id,amount,currency',
            'reviewer:id,name',
        ])->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->validate([
                'status' => 'in:pending,approved,rejected,processing,refunded,failed',
            ])['status']);
        }

        return response()->json($query->paginate(20));
    }

    public function review(Request $request, RefundRequest $refundRequest)
    {
        $data = $request->validate([
            'decision' => 'required|in:approved,rejected',
            'admin_note' => 'required|string|max:2000',
        ]);

        $refund = DB::transaction(function () use ($request, $refundRequest, $data) {
            $refund = RefundRequest::whereKey($refundRequest->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($refund->status !== 'pending') {
                throw ValidationException::withMessages([
                    'refund' => 'Cette demande a déjà été traitée.',
                ]);
            }

            $oldStatus = $refund->status;

            $refund->update([
                'status' => $data['decision'],
                'admin_note' => $data['admin_note'],
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            DB::table('order_histories')->insert([
                'order_id' => $refund->order_id,
                'user_id' => $request->user()->id,
                'action' => 'refund_reviewed',
                'old_values' => json_encode(['status' => $oldStatus]),
                'new_values' => json_encode([
                    'refund_id' => $refund->id,
                    'status' => $data['decision'],
                    'admin_note' => $data['admin_note'],
                ]),
                'description' => 'Décision administrative sur la demande de remboursement.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $refund->load(['order', 'user']);
        });

        $refund->user->notify(new OrderLifecycleNotification(
            $refund->order,
            'refund_' . $refund->status,
            $refund->status === 'approved'
                ? 'Demande de remboursement approuvée'
                : 'Demande de remboursement rejetée',
            $refund->status === 'approved'
                ? "Votre demande est approuvée. Le remboursement reste à effectuer. Référence : {$refund->order->order_number}."
                : "Votre demande a été rejetée. Motif : {$refund->admin_note}"
        ));

        return response()->json([
            'message' => 'Décision enregistrée.',
            'refund' => $refund,
        ]);
    }

    public function complete(Request $request, RefundRequest $refundRequest)
    {
        $data = $request->validate([
            'provider_reference' => 'required|string|max:150',
            'evidence' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120',
            'admin_note' => 'nullable|string|max:2000',
        ]);

        $refund = DB::transaction(function () use ($request, $refundRequest, $data) {
            $refund = RefundRequest::whereKey($refundRequest->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (!in_array($refund->status, ['approved', 'processing'], true)) {
                throw ValidationException::withMessages([
                    'refund' => 'Seule une demande approuvée peut être finalisée.',
                ]);
            }

            $duplicate = RefundRequest::where('provider_reference', $data['provider_reference'])
                ->where('id', '!=', $refund->id)
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'provider_reference' => 'Cette référence est déjà utilisée.',
                ]);
            }

            $refund->update([
                'status' => 'refunded',
                'provider_reference' => $data['provider_reference'],
                'evidence_path' => $request->file('evidence')->store('refund-evidence', 'local'),
                'admin_note' => $data['admin_note'] ?? $refund->admin_note,
                'refunded_at' => now(),
            ]);

            $payment = Payment::whereKey($refund->payment_id)
                ->lockForUpdate()
                ->firstOrFail();

            $totalRefunded = (float) RefundRequest::where('payment_id', $payment->id)
                ->where('status', 'refunded')
                ->sum('amount');

            $order = Order::whereKey($refund->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($totalRefunded >= (float) $payment->amount) {
                $order->update(['payment_status' => 'refunded']);
            } elseif ($totalRefunded > 0) {
                $order->update(['payment_status' => 'partially_refunded']);
            }

            DB::table('order_histories')->insert([
                'order_id' => $refund->order_id,
                'user_id' => $request->user()->id,
                'action' => 'refund_completed',
                'new_values' => json_encode([
                    'refund_id' => $refund->id,
                    'amount' => $refund->amount,
                    'provider_reference' => $refund->provider_reference,
                    'status' => 'refunded',
                ]),
                'description' => 'Exécution du remboursement confirmée par le gestionnaire.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $refund->load(['order', 'user']);
        });

        $refund->user->notify(new OrderLifecycleNotification(
            $refund->order,
            'refund_completed',
            'Remboursement effectué',
            "Le remboursement de {$refund->amount} {$refund->order->currency} pour la commande {$refund->order->order_number} a été confirmé. Référence : {$refund->provider_reference}."
        ));

        return response()->json([
            'message' => 'Remboursement marqué comme effectué.',
            'refund' => $refund,
        ]);
    }

    public function downloadEvidence(RefundRequest $refundRequest)
    {
        abort_unless($refundRequest->evidence_path, 404);
        abort_unless(Storage::disk('local')->exists($refundRequest->evidence_path), 404);

        return Storage::disk('local')->download($refundRequest->evidence_path);
    }
}