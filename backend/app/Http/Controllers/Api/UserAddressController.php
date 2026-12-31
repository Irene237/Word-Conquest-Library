<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\UserAddress;

class UserAddressController extends Controller
{
    public function index(Request $request)
    {
        return response()->json(
            $request->user()->addresses()->orderByDesc('is_default')->latest()->get()
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'label' => 'required|string|max:60',
            'recipient_name' => 'required|string|max:255',
            'phone' => 'required|string|max:30',
            'address_line' => 'required|string|max:255',
            'city' => 'required|string|max:255',
            'country' => 'required|string|max:255',
            'is_default' => 'sometimes|boolean',
        ]);

        $user = $request->user();

        $address = DB::transaction(function () use ($user, $data) {
            if (($data['is_default'] ?? false) || !$user->addresses()->exists()) {
                $user->addresses()->update(['is_default' => false]);
                $data['is_default'] = true;
            }

            return $user->addresses()->create($data);
        });

        return response()->json($address, 201);
    }

    public function update(Request $request, UserAddress $address)
    {
        abort_unless($address->user_id === $request->user()->id, 404);

        $data = $request->validate([
            'label' => 'sometimes|required|string|max:60',
            'recipient_name' => 'sometimes|required|string|max:255',
            'phone' => 'sometimes|required|string|max:30',
            'address_line' => 'sometimes|required|string|max:255',
            'city' => 'sometimes|required|string|max:255',
            'country' => 'sometimes|required|string|max:255',
            'is_default' => 'sometimes|boolean',
        ]);

        DB::transaction(function () use ($address, $data) {
            if ($data['is_default'] ?? false) {
                $address->user->addresses()->update(['is_default' => false]);
            }
            $address->update($data);
        });

        return response()->json($address->fresh());
    }

    public function destroy(Request $request, UserAddress $address)
    {
        abort_unless($address->user_id === $request->user()->id, 404);

        $user = $request->user();
        $wasDefault = $address->is_default;

        DB::transaction(function () use ($address, $user, $wasDefault) {
            $address->delete();

            if ($wasDefault) {
                $next = $user->addresses()->latest()->first();
                if ($next) $next->update(['is_default' => true]);
            }
        });

        return response()->json(['message' => 'Adresse supprimée.']);
    }
}