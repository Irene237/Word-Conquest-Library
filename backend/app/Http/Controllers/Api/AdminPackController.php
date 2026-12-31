<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\BookPack;
use App\Models\BookPromotion;
use App\Models\User;
use App\Notifications\CustomerAnnouncementNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminPackController extends Controller
{
    public function packs(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => BookPack::with('books:id,title,author,selling_price,cover_image')
                ->latest()->paginate(15),
        ]);
    }

    public function storePack(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'fixed_price' => ['required', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.book_id' => ['required', 'integer', 'distinct', 'exists:books,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        $pack = DB::transaction(function () use ($validated) {
            $pack = BookPack::create([
                'name' => $validated['name'],
                'slug' => Str::slug($validated['name']) . '-' . Str::lower(Str::random(6)),
                'description' => $validated['description'] ?? null,
                'fixed_price' => $validated['fixed_price'],
                'is_active' => $validated['is_active'] ?? true,
                'starts_at' => $validated['starts_at'] ?? null,
                'ends_at' => $validated['ends_at'] ?? null,
            ]);

            foreach ($validated['items'] as $item) {
                $pack->items()->create($item);
            }

            return $pack->load('books:id,title,author,selling_price,cover_image');
        });

        if ($pack->isCurrentlyActive()) {
            User::query()
                ->where('role', 'client')
                ->chunkById(200, function ($clients) use ($pack) {
                    foreach ($clients as $client) {
                        $client->notify(new CustomerAnnouncementNotification(
                            'new_pack',
                            'Nouveau pack disponible',
                            "Découvrez notre nouveau pack : {$pack->name}.",
                            [
                                'pack_id' => $pack->id,
                                'pack_name' => $pack->name,
                                'pack_slug' => $pack->slug,
                            ]
                        ));
                    }
                });
        }

        if ($pack->isCurrentlyActive()) { $pack->forceFill(['notification_sent_at' => now()])->save(); }

        return response()->json(['success' => true, 'data' => $pack], 201);
    }

    public function updatePack(Request $request, BookPack $pack): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'fixed_price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'items' => ['sometimes', 'required', 'array', 'min:1'],
            'items.*.book_id' => ['required_with:items', 'integer', 'distinct', 'exists:books,id'],
            'items.*.quantity' => ['required_with:items', 'integer', 'min:1', 'max:50'],
        ]);

        DB::transaction(function () use ($validated, $pack) {
            $data = collect($validated)->except('items')->all();

            if (isset($data['name'])) {
                $data['slug'] = Str::slug($data['name']) . '-' . Str::lower(Str::random(6));
            }

            $wasActive = $pack->isCurrentlyActive();

            $pack->update($data);
            $pack->refresh();

            if (!$wasActive && $pack->isCurrentlyActive()) {
                $pack->load('books:id,title,author,selling_price,cover_image');

                User::query()
                    ->where('role', 'client')
                    ->chunkById(200, function ($clients) use ($pack) {
                        foreach ($clients as $client) {
                            $client->notify(new CustomerAnnouncementNotification(
                                'new_pack',
                                'Nouveau pack disponible',
                                "Découvrez notre nouveau pack : {$pack->name}.",
                                [
                                    'pack_id' => $pack->id,
                                    'pack_name' => $pack->name,
                                    'pack_slug' => $pack->slug,
                                ]
                            ));
                        }
                    });
            }

            if (!$wasActive && $pack->isCurrentlyActive()) {
                $pack->forceFill(['notification_sent_at' => now()])->save();
            }

            if (isset($validated['items'])) {
                $pack->items()->delete();
                foreach ($validated['items'] as $item) {
                    $pack->items()->create($item);
                }
            }
        });

        return response()->json([
            'success' => true,
            'data' => $pack->fresh()->load('books:id,title,author,selling_price,cover_image'),
        ]);
    }

    public function destroyPack(BookPack $pack): JsonResponse
    {
        $pack->delete();
        return response()->json(['success' => true, 'message' => 'Pack supprimé.']);
    }

    public function promotions(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => BookPromotion::with('books:id,title,author,selling_price')
                ->latest()->paginate(15),
        ]);
    }

    public function storePromotion(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'discount_percentage' => ['required', 'numeric', 'gt:0', 'lte:100'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'book_ids' => ['required', 'array', 'min:1'],
            'book_ids.*' => ['required', 'integer', 'distinct', 'exists:books,id'],
        ]);

        $promotion = DB::transaction(function () use ($validated) {
            $promotion = BookPromotion::create([
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'discount_percentage' => $validated['discount_percentage'],
                'is_active' => $validated['is_active'] ?? true,
                'starts_at' => $validated['starts_at'] ?? null,
                'ends_at' => $validated['ends_at'] ?? null,
            ]);

            $promotion->books()->sync($validated['book_ids']);
            return $promotion->load('books:id,title,author,selling_price');
        });

        if ($promotion->is_active
            && (!$promotion->starts_at || $promotion->starts_at->lte(now()))
            && (!$promotion->ends_at || $promotion->ends_at->gte(now()))) {
            User::query()
                ->where('role', 'client')
                ->chunkById(200, function ($clients) use ($promotion) {
                    foreach ($clients as $client) {
                        $client->notify(new CustomerAnnouncementNotification(
                            'new_promotion',
                            'Nouvelle promotion',
                            "Profitez de {$promotion->discount_percentage}% de réduction : {$promotion->name}.",
                            [
                                'promotion_id' => $promotion->id,
                                'promotion_name' => $promotion->name,
                                'discount_percentage' => $promotion->discount_percentage,
                            ]
                        ));
                    }
                });
        }

        if ($promotion->isCurrentlyActive()) { $promotion->forceFill(['notification_sent_at' => now()])->save(); }

        return response()->json(['success' => true, 'data' => $promotion], 201);
    }

    public function updatePromotion(Request $request, BookPromotion $promotion): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'discount_percentage' => ['sometimes', 'required', 'numeric', 'gt:0', 'lte:100'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'book_ids' => ['sometimes', 'required', 'array', 'min:1'],
            'book_ids.*' => ['required_with:book_ids', 'integer', 'distinct', 'exists:books,id'],
        ]);

        DB::transaction(function () use ($validated, $promotion) {
            $bookIds = $validated['book_ids'] ?? null;
            unset($validated['book_ids']);
            $wasActive = $promotion->is_active
                && (!$promotion->starts_at || $promotion->starts_at->lte(now()))
                && (!$promotion->ends_at || $promotion->ends_at->gte(now()));

            $promotion->update($validated);
            $promotion->refresh();

            $isNowActive = $promotion->is_active
                && (!$promotion->starts_at || $promotion->starts_at->lte(now()))
                && (!$promotion->ends_at || $promotion->ends_at->gte(now()));

            if (!$wasActive && $isNowActive) {
                User::query()
                    ->where('role', 'client')
                    ->chunkById(200, function ($clients) use ($promotion) {
                        foreach ($clients as $client) {
                            $client->notify(new CustomerAnnouncementNotification(
                                'new_promotion',
                                'Nouvelle promotion',
                                "Profitez de {$promotion->discount_percentage}% de réduction : {$promotion->name}.",
                                [
                                    'promotion_id' => $promotion->id,
                                    'promotion_name' => $promotion->name,
                                    'discount_percentage' => $promotion->discount_percentage,
                                ]
                            ));
                        }
                    });
            }

            if (!$wasActive && $isNowActive) {
                $promotion->forceFill(['notification_sent_at' => now()])->save();
            }

            if ($bookIds !== null) {
                $promotion->books()->sync($bookIds);
            }
        });

        return response()->json([
            'success' => true,
            'data' => $promotion->fresh()->load('books:id,title,author,selling_price'),
        ]);
    }

    public function destroyPromotion(BookPromotion $promotion): JsonResponse
    {
        $promotion->delete();
        return response()->json(['success' => true, 'message' => 'Promotion supprimée.']);
    }
}