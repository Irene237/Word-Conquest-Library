<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\CartItem;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $items = CartItem::where('user_id', $request->user()->id)
            ->with('book.category')
            ->get()
            ->filter(fn ($item) => $item->book !== null)
            ->values();

        $packs = $request->user()->cartPackItems()
            ->with('pack.books.category')
            ->get()
            ->filter(fn ($item) => $item->pack !== null)
            ->values();

        return response()->json([
            'data' => $items,
            'packs' => $packs,
        ]);
    }

    public function sync(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['present', 'array'],
            'items.*.book_id' => ['required', 'integer', 'exists:books,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        DB::transaction(function () use ($request, $validated) {
            foreach ($validated['items'] as $item) {
                $book = Book::find($item['book_id']);

                if (!$book || $book->stock_quantity < 1) {
                    continue;
                }

                $existing = CartItem::where('user_id', $request->user()->id)
                    ->where('book_id', $book->id)
                    ->first();

                $quantity = ($existing?->quantity ?? 0) + $item['quantity'];
                $quantity = min(50, $book->stock_quantity, $quantity);

                CartItem::updateOrCreate(
                    [
                        'user_id' => $request->user()->id,
                        'book_id' => $book->id,
                    ],
                    ['quantity' => $quantity]
                );
            }
        });

        return $this->index($request);
    }

    public function update(Request $request, Book $book): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:0', 'max:50'],
        ]);

        $quantity = min($validated['quantity'], $book->stock_quantity);

        if ($quantity === 0) {
            CartItem::where('user_id', $request->user()->id)
                ->where('book_id', $book->id)
                ->delete();
        } else {
            CartItem::updateOrCreate(
                [
                    'user_id' => $request->user()->id,
                    'book_id' => $book->id,
                ],
                ['quantity' => $quantity]
            );
        }

        return $this->index($request);
    }

    public function destroy(Request $request, Book $book): JsonResponse
    {
        CartItem::where('user_id', $request->user()->id)
            ->where('book_id', $book->id)
            ->delete();

        return $this->index($request);
    }

    public function clear(Request $request): JsonResponse
    {
        CartItem::where('user_id', $request->user()->id)->delete();
        \App\Models\CartPackItem::where('user_id', $request->user()->id)->delete();

        return response()->json(['data' => [], 'packs' => []]);
    }

    public function addPack(Request $request, \App\Models\BookPack $pack): JsonResponse
    {
        abort_unless($pack->isCurrentlyActive(), 404);

        $data = $request->validate([
            'quantity' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        \App\Models\CartPackItem::updateOrCreate(
            ['user_id' => $request->user()->id, 'book_pack_id' => $pack->id],
            ['quantity' => min(50, (int) ($data['quantity'] ?? 1))]
        );

        return response()->json(['message' => 'Pack ajouté au panier.']);
    }

    public function updatePack(Request $request, \App\Models\BookPack $pack): JsonResponse
    {
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'min:0', 'max:50'],
        ]);

        $query = \App\Models\CartPackItem::where('user_id', $request->user()->id)
            ->where('book_pack_id', $pack->id);

        if ($data['quantity'] === 0) {
            $query->delete();
        } else {
            abort_unless($pack->isCurrentlyActive(), 404);
            $query->update(['quantity' => $data['quantity']]);
        }

        return response()->json(['message' => 'Panier mis à jour.']);
    }

    public function destroyPack(Request $request, \App\Models\BookPack $pack): JsonResponse
    {
        \App\Models\CartPackItem::where('user_id', $request->user()->id)
            ->where('book_pack_id', $pack->id)->delete();

        return response()->json(['message' => 'Pack retiré du panier.']);
    }
}
