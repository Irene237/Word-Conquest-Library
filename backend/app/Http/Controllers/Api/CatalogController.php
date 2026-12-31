<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Category;
use App\Models\BookPack;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CatalogController extends Controller
{
    private function publicBookData(Book $book): array
    {
        return $book->only([
            'id',
            'category_id',
            'title',
            'slug',
            'author',
            'description',
            'selling_price',
            'stock_quantity',
            'format',
            'cover_image',
            'language',
            'publication_date',
        ]) + [
            'original_price' => (float) $book->selling_price,
            'promotion' => ($promotion = $book->promotions->first(fn ($p) => $p->isCurrentlyActive())) ? [
                'name' => $promotion->name,
                'discount_percentage' => (float) $promotion->discount_percentage,
                'discounted_price' => round((float) $book->selling_price * (1 - (float) $promotion->discount_percentage / 100), 2),
            ] : null,
            'category' => $book->category
                ? $book->category->only(['id', 'name', 'slug'])
                : null,
        ];
    }


    public function packs(): JsonResponse
    {
        $packs = BookPack::query()
            ->select([
                'id',
                'name',
                'slug',
                'description',
                'fixed_price',
                'cover_image',
                'starts_at',
                'ends_at',
            ])
            ->with(['books' => fn ($q) => $q
                ->select([
                    'books.id',
                    'books.title',
                    'books.slug',
                    'books.author',
                    'books.description',
                    'books.selling_price',
                    'books.stock_quantity',
                    'books.format',
                    'books.cover_image',
                    'books.language',
                    'books.publication_date',
                    'books.category_id',
                ])
                ->where('status', 'available')
                ->where('stock_quantity', '>', 0)
                ->with('category:id,name,slug')])
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->whereHas('books')
            ->whereDoesntHave('books', fn ($q) => $q
                ->where('status', '!=', 'available')
                ->orWhere('stock_quantity', '<=', 0))
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'data' => $packs,
        ]);
    }
    public function categories(): JsonResponse
    {
        $categories = Category::query()
            ->where('is_active', true)
            ->withCount([
                'books' => fn ($query) => $query->where('status', 'available'),
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'description', 'image']);

        return response()->json([
            'success' => true,
            'data' => $categories,
        ]);
    }

    public function books(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:latest,price_asc,price_desc'],
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0'],
            'in_stock' => ['nullable', 'boolean'],
            'promotions_only' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:48'],
        ]);

        if (
            isset($validated['min_price'], $validated['max_price'])
            && (float) $validated['min_price'] > (float) $validated['max_price']
        ) {
            throw ValidationException::withMessages([
                'min_price' => ['Le prix minimum ne peut pas dépasser le prix maximum.'],
            ]);
        }

        $query = Book::query()
            ->select([
                'id',
                'category_id',
                'title',
                'slug',
                'author',
                'description',
                'selling_price',
                'stock_quantity',
            'format',
                'cover_image',
                'language',
                'publication_date',
            ])
            ->with(['category:id,name,slug', 'promotions' => fn ($q) => $q->where('is_active', true)])
            ->where('status', 'available');

        if ($request->boolean('promotions_only')) {
            $now = now();

            $query->whereHas('promotions', function ($q) use ($now) {
                $q->where('is_active', true)
                    ->where(function ($dates) use ($now) {
                        $dates->whereNull('starts_at')
                            ->orWhere('starts_at', '<=', $now);
                    })
                    ->where(function ($dates) use ($now) {
                        $dates->whereNull('ends_at')
                            ->orWhere('ends_at', '>=', $now);
                    });
            });
        }

        if (!empty($validated['search'])) {
            $search = trim($validated['search']);

            $query->where(function ($q) use ($search) {
                $q->where('title', 'ilike', "%{$search}%")
                    ->orWhere('author', 'ilike', "%{$search}%");
            });
        }

        if (!empty($validated['category'])) {
            $query->whereHas('category', function ($q) use ($validated) {
                $q->where('slug', $validated['category'])
                    ->where('is_active', true);
            });
        }

        if (isset($validated['min_price'])) {
            $query->where('selling_price', '>=', $validated['min_price']);
        }

        if (isset($validated['max_price'])) {
            $query->where('selling_price', '<=', $validated['max_price']);
        }

        if ($request->boolean('in_stock')) {
            $query->where('stock_quantity', '>', 0);
        }

        match ($validated['sort'] ?? 'latest') {
            'price_asc' => $query->orderBy('selling_price')->orderByDesc('id'),
            'price_desc' => $query->orderByDesc('selling_price')->orderByDesc('id'),
            default => $query->latest(),
        };

        $books = $query->paginate($validated['per_page'] ?? 12);

        return response()->json([
            'success' => true,
            'data' => collect($books->items())
                ->map(fn (Book $book) => $this->publicBookData($book))
                ->values(),
            'meta' => [
                'current_page' => $books->currentPage(),
                'last_page' => $books->lastPage(),
                'per_page' => $books->perPage(),
                'total' => $books->total(),
            ],
        ]);
    }

    public function show(Book $book): JsonResponse
    {
        abort_unless($book->status === 'available', 404);

        $book->load('category:id,name,slug');

        return response()->json([
            'success' => true,
            'data' => $this->publicBookData($book),
        ]);
    }
}
