<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminOrderController extends Controller
{
    private function authorizeAdmin(Request $request): void
    {
        abort_unless(in_array($request->user()?->role, ['admin', 'gestionnaire_commandes'], true), 403);
    }

    public function index(Request $request)
    {
        $this->authorizeAdmin($request);

        return response()->json(
            Order::with(['user', 'items', 'packItems', 'payments'])
                ->latest()
                ->paginate(20)
        );
    }

    public function update(Request $request, Order $order)
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'status' => 'required|in:confirmed,preparing,shipped,delivered,cancelled',
            'admin_notes' => 'nullable|string|max:2000',
            'shipping_provider' => 'nullable|string|max:150',
            'tracking_number' => 'nullable|string|max:150',
            'tracking_url' => 'nullable|url|max:1000',
        ]);

        $updatedOrder = DB::transaction(function () use ($order, $data, $request) {
            $order = Order::whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->payment_status !== 'paid') {
                throw ValidationException::withMessages([
                    'payment' => 'Impossible de traiter une commande non payée.',
                ]);
            }

            $current = $order->status;
            $next = $data['status'];

            if (in_array($current, ['delivered', 'cancelled'], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Cette commande est déjà terminée.',
                ]);
            }

            $allowedTransitions = [
                'pending' => ['confirmed', 'cancelled'],
                'confirmed' => ['preparing', 'cancelled'],
                'preparing' => $order->delivery_method === 'delivery'
                    ? ['shipped', 'cancelled']
                    : ['delivered', 'cancelled'],
                'shipped' => ['delivered'],
            ];

            if (!in_array($next, $allowedTransitions[$current] ?? [], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Transition de statut non autorisée.',
                ]);
            }

            if ($next === 'shipped' && empty($data['tracking_number'])) {
                throw ValidationException::withMessages([
                    'tracking_number' => 'Le numéro de suivi est obligatoire avant expédition.',
                ]);
            }

            $updates = [
                'status' => $next,
                'admin_notes' => $data['admin_notes'] ?? $order->admin_notes,
            ];

            if ($next === 'confirmed') {
                $updates['confirmed_at'] = now();
            }

            if ($next === 'shipped') {
                $updates['shipped_at'] = now();
                $updates['delivery_status'] = 'shipped';
            }

            if ($next === 'delivered') {
                $updates['delivered_at'] = now();

                if ($order->delivery_method === 'delivery') {
                    $updates['delivery_status'] = 'delivered';
                }
            }

            if ($next === 'cancelled') {
                $updates['cancelled_at'] = now();

                if (!$order->inventory_restored_at) {
                    $order->loadMissing(['items', 'packItems']);

                    foreach ($order->items as $item) {
                        if ($item->format === 'physical' && $item->book_id) {
                            $book = \App\Models\Book::whereKey($item->book_id)
                                ->lockForUpdate()->first();

                            if ($book) {
                                $book->increment('stock_quantity', $item->quantity);
                            }
                        }
                    }

                    foreach ($order->packItems as $packItem) {
                        $snapshots = DB::table('order_pack_item_books')
                            ->where('order_pack_item_id', $packItem->id)
                            ->where('format', 'physical')
                            ->get();

                        foreach ($snapshots as $snapshot) {
                            if ($snapshot->book_id) {
                                $book = \App\Models\Book::whereKey($snapshot->book_id)
                                    ->lockForUpdate()->first();

                                if ($book) {
                                    $book->increment('stock_quantity', $snapshot->total_quantity);
                                }
                            }
                        }
                    }

                    $updates['inventory_restored_at'] = now();
                }
            }

            foreach ([
                'shipping_provider',
                'tracking_number',
                'tracking_url',
            ] as $field) {
                if (array_key_exists($field, $data)) {
                    $updates[$field] = $data[$field];
                }
            }

            $oldValues = [];

            foreach (array_keys($updates) as $field) {
                $oldValues[$field] = $order->getAttribute($field);
            }

            $order->update($updates);

            DB::table('order_histories')->insert([
                'order_id' => $order->id,
                'user_id' => $request->user()->id,
                'action' => 'order_updated',
                'old_values' => json_encode($oldValues),
                'new_values' => json_encode($order->only(array_keys($updates))),
                'description' => "Commande {$order->order_number} : statut {$current} vers {$next}.",
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $order->fresh();
        });

        if ($updatedOrder->status === 'confirmed') {
            $updatedOrder->user->notify(new OrderLifecycleNotification(
                $updatedOrder,
                'order_confirmed',
                'Commande confirmee',
                "Votre commande {$updatedOrder->order_number} a ete confirmee."
            ));
        } elseif ($updatedOrder->status === 'shipped') {
            $updatedOrder->user->notify(new OrderLifecycleNotification(
                $updatedOrder,
                'order_shipped',
                'Commande expédiée',
                "Votre commande {$updatedOrder->order_number} a été expédiée."
            ));
        } elseif ($updatedOrder->status === 'delivered') {
            $updatedOrder->user->notify(new OrderLifecycleNotification(
                $updatedOrder,
                'order_delivered',
                'Commande livrée',
                "Votre commande {$updatedOrder->order_number} a été livrée."
            ));
        } elseif ($updatedOrder->status === 'preparing') {
            $updatedOrder->user->notify(new OrderLifecycleNotification(
                $updatedOrder,
                'order_preparing',
                'Commande en préparation',
                "Votre commande {$updatedOrder->order_number} est en préparation."
            ));
        } elseif ($updatedOrder->status === 'cancelled') {
            $updatedOrder->user->notify(new OrderLifecycleNotification(
                $updatedOrder,
                'order_cancelled',
                'Commande annulée',
                "Votre commande {$updatedOrder->order_number} a été annulée."
            ));
        }

        return response()->json([
            'message' => 'Commande mise à jour.',
            'order' => $updatedOrder->load(['user', 'items', 'packItems', 'payments']),
        ]);
    }

    public function history(Request $request, Order $order)
    {
        $this->authorizeAdmin($request);

        $history = DB::table('order_histories')
            ->leftJoin('users', 'order_histories.user_id', '=', 'users.id')
            ->where('order_histories.order_id', $order->id)
            ->select(
                'order_histories.id',
                'order_histories.action',
                'order_histories.old_values',
                'order_histories.new_values',
                'order_histories.description',
                'order_histories.created_at',
                'users.name as administrator',
                'users.email as administrator_email'
            )
            ->latest('order_histories.created_at')
            ->paginate(30);

        return response()->json($history);
    }
}
