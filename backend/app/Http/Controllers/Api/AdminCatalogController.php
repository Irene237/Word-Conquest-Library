<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Category;
use App\Models\User;
use App\Notifications\CustomerAnnouncementNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminCatalogController extends Controller
{
    public function categories(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => Category::withCount('books')->orderBy('name')->paginate(20),
        ]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['slug'] = Str::slug($validated['name']);

        if ($request->hasFile('image')) {
            $validated['image'] = $request->file('image')->store('categories', 'public');
        }

        $category = Category::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Catégorie créée.',
            'data' => $category,
        ], 201);
    }

    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        if ($request->hasFile('image')) {
            if ($category->image) {
                Storage::disk('public')->delete($category->image);
            }
            $validated['image'] = $request->file('image')->store('categories', 'public');
        }

        $category->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Catégorie mise à jour.',
            'data' => $category->fresh(),
        ]);
    }

    public function destroyCategory(Category $category): JsonResponse
    {
        if (Book::withTrashed()->where('category_id', $category->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cette catégorie contient des livres. Désactivez-la plutôt que de la supprimer.',
            ], 422);
        }

        if ($category->image) {
            Storage::disk('public')->delete($category->image);
        }

        $category->delete();

        return response()->json([
            'success' => true,
            'message' => 'Catégorie supprimée.',
        ]);
    }

    public function books(Request $request): JsonResponse
    {
        $query = Book::with('category:id,name,slug')->latest();

        if ($request->filled('search')) {
            $search = trim($request->string('search')->toString());
            $query->where(function ($q) use ($search) {
                $q->where('title', 'ilike', "%{$search}%")
                    ->orWhere('author', 'ilike', "%{$search}%");
            });
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        return response()->json([
            'success' => true,
            'data' => $query->paginate(15),
        ]);
    }

    public function storeBook(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'title' => ['required', 'string', 'max:255'],
            'author' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'purchase_price' => ['required', 'numeric', 'min:0'],
            'selling_price' => ['required', 'numeric', 'min:0'],
            'stock_quantity' => ['required', 'integer', 'min:0'],
            'cover_image' => ['nullable', 'image', 'max:4096'],
            'language' => ['required', 'string', 'max:50'],
            'publication_date' => ['nullable', 'date'],
            'status' => ['required', Rule::in(['available', 'draft', 'inactive'])],
            'format' => ['required', Rule::in(['physical', 'digital'])],
            'digital_file' => ['nullable', 'file', 'max:30720', 'extensions:pdf,epub'],
            'digital_download_limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'digital_access_days' => ['nullable', 'integer', 'min:1'],
        ]);

        if ($validated['format'] === 'digital' && !$request->hasFile('digital_file')) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'digital_file' => 'Un fichier PDF ou EPUB est obligatoire.',
            ]);
        }

        $validated['slug'] = $this->uniqueBookSlug($validated['title']);

        if ($request->hasFile('cover_image')) {
            $validated['cover_image'] = $request->file('cover_image')->store('books/covers', 'public');
        }

        if ($request->hasFile('digital_file')) {
            $validated['digital_file_path'] = $request->file('digital_file')->store('books/digital', 'local');
        }
        unset($validated['digital_file']);

        $book = Book::create($validated)->load('category:id,name,slug');

        if ($book->status === 'available') {
            User::query()
                ->where('role', 'client')
                ->chunkById(200, function ($clients) use ($book) {
                    foreach ($clients as $client) {
                        $client->notify(new CustomerAnnouncementNotification(
                            'new_book',
                            'Nouveau livre disponible',
                            "Découvrez notre nouveau livre : {$book->title}.",
                            [
                                'book_id' => $book->id,
                                'book_title' => $book->title,
                                'book_slug' => $book->slug,
                            ]
                        ));
                    }
                });
        }

        return response()->json([
            'success' => true,
            'message' => 'Livre ajouté au catalogue.',
            'data' => $book,
        ], 201);
    }

    public function updateBook(Request $request, Book $book): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['sometimes', 'required', 'exists:categories,id'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'author' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'purchase_price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'selling_price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'stock_quantity' => ['sometimes', 'required', 'integer', 'min:0'],
            'cover_image' => ['nullable', 'image', 'max:4096'],
            'language' => ['sometimes', 'required', 'string', 'max:50'],
            'publication_date' => ['nullable', 'date'],
            'status' => ['sometimes', 'required', Rule::in(['available', 'draft', 'inactive'])],
            'format' => ['sometimes', 'required', Rule::in(['physical', 'digital'])],
            'digital_file' => ['nullable', 'file', 'max:30720', 'extensions:pdf,epub'],
            'digital_download_limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'digital_access_days' => ['nullable', 'integer', 'min:1'],
        ]);

        if (($validated['format'] ?? $book->format) === 'digital'
            && !$request->hasFile('digital_file')
            && !$book->digital_file_path) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'digital_file' => 'Un fichier PDF ou EPUB est obligatoire.',
            ]);
        }

        if ($request->hasFile('digital_file')) {
            $validated['digital_file_path'] = $request->file('digital_file')->store('books/digital', 'local');
        }
        unset($validated['digital_file']);

        if (isset($validated['title'])) {
            $validated['slug'] = $this->uniqueBookSlug($validated['title'], $book->id);
        }

        if ($request->hasFile('cover_image')) {
            if ($book->cover_image) {
                Storage::disk('public')->delete($book->cover_image);
            }
            $validated['cover_image'] = $request->file('cover_image')->store('books/covers', 'public');
        }

        $wasAvailable = $book->status === 'available';
        $previousStock = (int) $book->stock_quantity;

        $book->update($validated);
        $book->refresh();

        $isBackInStock = $previousStock === 0
            && (int) $book->stock_quantity > 0
            && $book->status === 'available';

        if ($isBackInStock) {
            $book->favorites()
                ->with('user')
                ->chunkById(200, function ($favorites) use ($book) {
                    foreach ($favorites as $favorite) {
                        if ($favorite->user && $favorite->user->role === 'client') {
                            $favorite->user->notify(new CustomerAnnouncementNotification(
                                'book_back_in_stock',
                                'Livre de nouveau disponible',
                                "Le livre {$book->title} que vous avez ajouté à vos favoris est de nouveau disponible.",
                                [
                                    'book_id' => $book->id,
                                    'book_title' => $book->title,
                                    'book_slug' => $book->slug,
                                ]
                            ));
                        }
                    }
                });
        }

        $isOutOfStock = $previousStock > 0
            && (int) $book->stock_quantity === 0
            && $book->status === 'available';

        if ($isOutOfStock) {
            $book->favorites()
                ->with('user')
                ->chunkById(200, function ($favorites) use ($book) {
                    foreach ($favorites as $favorite) {
                        if ($favorite->user && $favorite->user->role === 'client') {
                            $favorite->user->notify(new CustomerAnnouncementNotification(
                                'book_out_of_stock',
                                'Livre épuisé',
                                "Le livre {$book->title} que vous avez ajouté à vos favoris est actuellement épuisé. Nous vous informerons dès son réapprovisionnement.",
                                [
                                    'book_id' => $book->id,
                                    'book_title' => $book->title,
                                    'book_slug' => $book->slug,
                                ]
                            ));
                        }
                    }
                });
        }
        if (!$wasAvailable && $book->status === 'available') {
            User::query()
                ->where('role', 'client')
                ->chunkById(200, function ($clients) use ($book) {
                    foreach ($clients as $client) {
                        $client->notify(new CustomerAnnouncementNotification(
                            'new_book',
                            'Nouveau livre disponible',
                            "Découvrez notre nouveau livre : {$book->title}.",
                            [
                                'book_id' => $book->id,
                                'book_title' => $book->title,
                                'book_slug' => $book->slug,
                            ]
                        ));
                    }
                });
        }

        return response()->json([
            'success' => true,
            'message' => 'Livre mis à jour.',
            'data' => $book->fresh()->load('category:id,name,slug'),
        ]);
    }

    public function destroyBook(Book $book): JsonResponse
    {
        $book->delete();

        return response()->json([
            'success' => true,
            'message' => 'Livre retiré du catalogue. Son historique est conservé.',
        ]);
    }

    private function uniqueBookSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::slug($title);
        $slug = $base;
        $counter = 1;

        while (
            Book::withTrashed()
                ->where('slug', $slug)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = $base . '-' . $counter++;
        }

        return $slug;
    }
}
