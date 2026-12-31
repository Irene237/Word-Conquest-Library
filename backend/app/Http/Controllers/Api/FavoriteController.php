<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Favorite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FavoriteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $favorites = Favorite::where('user_id', $request->user()->id)
            ->with('book.category')
            ->latest()
            ->get()
            ->pluck('book')
            ->filter()
            ->values();

        return response()->json(['data' => $favorites]);
    }

    public function store(Request $request, Book $book): JsonResponse
    {
        $favorite = Favorite::firstOrCreate([
            'user_id' => $request->user()->id,
            'book_id' => $book->id,
        ]);

        return response()->json([
            'message' => 'Livre ajouté aux favoris.',
            'is_favorite' => true,
        ], $favorite->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(Request $request, Book $book): JsonResponse
    {
        Favorite::where('user_id', $request->user()->id)
            ->where('book_id', $book->id)
            ->delete();

        return response()->json([
            'message' => 'Livre retiré des favoris.',
            'is_favorite' => false,
        ]);
    }

    public function contains(Request $request, Book $book): JsonResponse
    {
        $exists = Favorite::where('user_id', $request->user()->id)
            ->where('book_id', $book->id)
            ->exists();

        return response()->json(['is_favorite' => $exists]);
    }
}
