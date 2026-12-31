<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Order;
use App\Models\Review;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    /**
     * Afficher les avis d'un livre et sa note moyenne.
     */
    public function index(Book $book)
    {
        $reviews = $book->reviews()
            ->with('user:id,name')
            ->latest()
            ->paginate(10);

        $currentUser = auth('sanctum')->user();

        return response()->json([
            'average_rating' => round(
                (float) ($book->reviews()->avg('rating') ?? 0),
                1
            ),
            'reviews_count' => $book->reviews()->count(),
            'my_review' => $currentUser
                ? $book->reviews()
                    ->where('user_id', $currentUser->id)
                    ->first()
                : null,
            'reviews' => $reviews->through(function ($review) use ($currentUser) {
                return [
                    'id' => $review->id,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'created_at' => $review->created_at,
                    'user_name' => $review->user->name,
                    'is_mine' => $currentUser
                        ? $review->user_id === $currentUser->id
                        : false,
                ];
            }),
        ]);
    }

    /**
     * Ajouter ou modifier l'avis d'un client.
     */
    public function store(Request $request, Book $book)
    {
        $validated = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $user = $request->user();

        $hasPurchasedAndReceivedBook = Order::query()
            ->where('user_id', $user->id)
            ->where('payment_status', 'paid')
            ->where('status', 'delivered')
            ->whereHas('items', function ($query) use ($book) {
                $query->where('book_id', $book->id);
            })
            ->exists();

        if (! $hasPurchasedAndReceivedBook) {
            return response()->json([
                'message' => 'Vous devez avoir acheté et reçu ce livre avant de pouvoir publier un avis.',
            ], 403);
        }

        $review = Review::updateOrCreate(
            [
                'user_id' => $user->id,
                'book_id' => $book->id,
            ],
            [
                'rating' => $validated['rating'],
                'comment' => $validated['comment'] ?? null,
            ]
        );

        return response()->json([
            'message' => 'Votre avis a été enregistré avec succès.',
            'review' => [
                'id' => $review->id,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at,
                'user_name' => $user->name,
                'is_mine' => true,
            ],
        ], 200);
    }
    /**
     * Afficher les avis publiés par le client connecté.
     */
    public function mine(Request $request)
    {
        $reviews = Review::query()
            ->with('book:id,title,slug,cover_image,selling_price')
            ->where('user_id', $request->user()->id)
            ->latest()
            ->paginate(10);

        return response()->json([
            'reviews' => $reviews,
        ]);
    }
}