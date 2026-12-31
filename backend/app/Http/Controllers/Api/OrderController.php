<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Book;
use App\Models\BookPack;
use App\Models\ShippingRate;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request)
    {
        return response()->json(
            $request->user()->orders()
                ->with(['items', 'packItems', 'payments'])
                ->latest()
                ->paginate(10)
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'delivery_method' => 'required|in:delivery,pickup,digital',
            'recipient_name' => 'nullable|string|max:150',
            'recipient_phone' => 'nullable|string|max:30',
            'delivery_address' => 'nullable|string|max:500',
            'delivery_city' => 'nullable|string|max:100',
            'country_code' => 'nullable|string|size:2',
            'country' => 'nullable|string|max:100',
            'state' => 'nullable|string|max:100',
            'postal_code' => 'nullable|string|max:20',
            'delivery_notes' => 'nullable|string|max:1000',
            'customer_notes' => 'nullable|string|max:1000',
        ]);

        $user = $request->user();

        $order = DB::transaction(function () use ($user, $data) {
            $cartItems = $user->cartItems()->get();
            $cartPackItems = $user->cartPackItems()->get();

            if ($cartItems->isEmpty() && $cartPackItems->isEmpty()) {
                throw ValidationException::withMessages([
                    'cart' => 'Votre panier est vide.',
                ]);
            }

            $subtotal = 0;
            $discountAmount = 0;
            $bookLines = [];
            $packLines = [];
            $bookRequirements = [];
            $hasPhysical = false;

            foreach ($cartItems as $cartItem) {
                $bookRequirements[$cartItem->book_id] =
                    ($bookRequirements[$cartItem->book_id] ?? 0)
                    + $cartItem->quantity;
            }

            foreach ($cartPackItems as $cartPackItem) {
                $pack = BookPack::whereKey($cartPackItem->book_pack_id)
                    ->lockForUpdate()
                    ->first();

                if (!$pack || !$pack->isCurrentlyActive()) {
                    throw ValidationException::withMessages([
                        'cart' => 'Un pack de votre panier est indisponible.',
                    ]);
                }

                $packBooks = $pack->books()->get();

                if ($packBooks->isEmpty()) {
                    throw ValidationException::withMessages([
                        'cart' => "Le pack {$pack->name} ne contient aucun livre.",
                    ]);
                }

                foreach ($packBooks as $book) {
                    if ($book->status !== 'available') {
                        throw ValidationException::withMessages([
                            'cart' => "Un livre du pack {$pack->name} est indisponible.",
                        ]);
                    }

                    $required = $cartPackItem->quantity * $book->pivot->quantity;

                    $bookRequirements[$book->id] =
                        ($bookRequirements[$book->id] ?? 0) + $required;

                    if ($book->format === 'physical') {
                        $hasPhysical = true;
                    }
                }

                $packLines[] = [
                    'pack' => $pack,
                    'books' => $packBooks,
                    'quantity' => $cartPackItem->quantity,
                    'unit_price' => (float) $pack->fixed_price,
                ];

                $subtotal += (float) $pack->fixed_price * $cartPackItem->quantity;
            }

            $lockedBooks = Book::whereIn('id', array_keys($bookRequirements))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($bookRequirements as $bookId => $requiredQuantity) {
                $book = $lockedBooks->get($bookId);

                if (!$book || $book->status !== 'available') {
                    throw ValidationException::withMessages([
                        'cart' => 'Un livre de votre panier est indisponible.',
                    ]);
                }

                if ($book->format === 'physical'
                    && $book->stock_quantity < $requiredQuantity) {
                    throw ValidationException::withMessages([
                        'cart' => "Stock insuffisant pour : {$book->title}.",
                    ]);
                }

                if ($book->format === 'physical') {
                    $hasPhysical = true;
                }
            }

            foreach ($cartItems as $cartItem) {
                $book = $lockedBooks->get($cartItem->book_id);

                $originalPrice = (float) $book->selling_price;

                $promotion = $book->promotions()
                    ->where('is_active', true)
                    ->get()
                    ->first(fn ($p) => $p->isCurrentlyActive());

                $unitPrice = $promotion
                    ? round(
                        $originalPrice * (
                            1 - (float) $promotion->discount_percentage / 100
                        ),
                        2
                    )
                    : $originalPrice;

                $lineOriginal = $originalPrice * $cartItem->quantity;

                $subtotal += $lineOriginal;
                $discountAmount += $lineOriginal
                    - ($unitPrice * $cartItem->quantity);

                $bookLines[] = [
                    'book' => $book,
                    'quantity' => $cartItem->quantity,
                    'unit_price' => $unitPrice,
                ];
            }

            if ($hasPhysical && $data['delivery_method'] === 'digital') {
                throw ValidationException::withMessages([
                    'delivery_method' => 'Les articles physiques nécessitent un mode de réception.',
                ]);
            }

            if (!$hasPhysical && $data['delivery_method'] !== 'digital') {
                throw ValidationException::withMessages([
                    'delivery_method' => 'Cette commande contient uniquement des articles numériques.',
                ]);
            }

            $deliveryFee = 0;
            $currency = 'XAF';

            if ($hasPhysical) {
                if (empty($data['recipient_name']) || empty($data['recipient_phone'])) {
                    throw ValidationException::withMessages([
                        'recipient_name' => 'Le nom et le téléphone du destinataire sont obligatoires.',
                    ]);
                }

                if ($data['delivery_method'] === 'delivery') {
                    foreach (['delivery_address', 'delivery_city', 'country_code', 'country'] as $field) {
                        if (empty($data[$field])) {
                            throw ValidationException::withMessages([
                                $field => 'Ce champ est obligatoire pour la livraison.',
                            ]);
                        }
                    }

                    $code = strtoupper($data['country_code']);

                    $rate = ShippingRate::where('is_active', true)
                        ->where('country_code', $code)
                        ->where('currency', 'XAF')
                        ->where(function ($query) use ($data) {
                            $query->whereNull('city')
                                ->orWhereRaw('LOWER(city) = ?', [
                                    mb_strtolower(trim($data['delivery_city']))
                                ]);
                        })
                        ->orderByRaw('CASE WHEN city IS NULL THEN 1 ELSE 0 END')
                        ->first();

                    if (!$rate) {
                        throw ValidationException::withMessages([
                            'delivery_city' => 'Aucun tarif de livraison actif pour cette destination.',
                        ]);
                    }

                    $deliveryFee = (float) $rate->price;
                    $currency = $rate->currency;
                }
            }

            $order = Order::create([
                'user_id' => $user->id,
                'order_number' => 'WCL-' . strtoupper(Str::random(12)),
                'subtotal' => $subtotal,
                'discount_amount' => $discountAmount,
                'delivery_fee' => $deliveryFee,
                'total_amount' => $subtotal - $discountAmount + $deliveryFee,
                'currency' => $currency,
                'delivery_method' => $data['delivery_method'],
                'delivery_status' => 'pending',
                'recipient_name' => $data['recipient_name'] ?? null,
                'recipient_phone' => $data['recipient_phone'] ?? null,
                'delivery_address' => $data['delivery_address'] ?? null,
                'delivery_city' => $data['delivery_city'] ?? null,
                'country_code' => isset($data['country_code']) ? strtoupper($data['country_code']) : null,
                'country' => $data['country'] ?? null,
                'state' => $data['state'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'delivery_notes' => $data['delivery_notes'] ?? null,
                'customer_notes' => $data['customer_notes'] ?? null,
                'status' => 'pending',
                'payment_status' => 'unpaid',
            ]);

            foreach ($bookLines as $line) {
                $book = $line['book'];

                $order->items()->create([
                    'book_id' => $book->id,
                    'book_title' => $book->title,
                    'book_author' => $book->author,
                    'book_isbn' => $book->isbn,
                    'book_cover_image' => $book->cover_image,
                    'unit_price' => $line['unit_price'],
                    'quantity' => $line['quantity'],
                    'subtotal' => $line['unit_price'] * $line['quantity'],
                    'format' => $book->format,
                ]);
            }

            foreach ($packLines as $line) {
                $orderPackItem = $order->packItems()->create([
                    'book_pack_id' => $line['pack']->id,
                    'pack_name' => $line['pack']->name,
                    'unit_price' => $line['unit_price'],
                    'quantity' => $line['quantity'],
                    'subtotal' => $line['unit_price'] * $line['quantity'],
                ]);

                foreach ($line['books'] as $book) {
                    DB::table('order_pack_item_books')->insert([
                        'order_pack_item_id' => $orderPackItem->id,
                        'book_id' => $book->id,
                        'book_title' => $book->title,
                        'format' => $book->format,
                        'quantity_per_pack' => $book->pivot->quantity,
                        'total_quantity' => $line['quantity'] * $book->pivot->quantity,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            foreach ($bookRequirements as $bookId => $requiredQuantity) {
                $book = $lockedBooks->get($bookId);

                if ($book->format === 'physical') {
                    $book->decrement('stock_quantity', $requiredQuantity);
                }
            }

            $user->cartItems()->delete();
            $user->cartPackItems()->delete();

            return $order;
        });

        $user->notify(new OrderLifecycleNotification(
            $order,
            'order_created',
            'Commande enregistrée',
            "Votre commande {$order->order_number} a été enregistrée et attend votre paiement."
        ));

        return response()->json([
            'message' => 'Commande créée. Procédez maintenant au paiement.',
            'order' => $order->load(['items', 'packItems']),
        ], 201);
    }

    public function show(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 403);

        return response()->json(
            $order->load(['items', 'packItems', 'payments'])
        );
    }
}