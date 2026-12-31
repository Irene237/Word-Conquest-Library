<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\OrderDownloadController;
use App\Http\Controllers\Api\ShippingRateController;
use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\AdminInvoiceController;
use App\Http\Controllers\Api\UserAddressController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminCatalogController;
use App\Http\Controllers\Api\AdminPackController;
use App\Http\Controllers\Api\RefundController;

Route::get('/categories', [CatalogController::class, 'categories']);
Route::get('/packs', [CatalogController::class, 'packs']);
Route::get('/books', [CatalogController::class, 'books']);
Route::get('/books/{book:slug}', [CatalogController::class, 'show']);
Route::get('/books/{book:slug}/reviews', [ReviewController::class, 'index']);
Route::get('/shipping-rates', [ShippingRateController::class, 'index']);

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/payments/flutterwave/webhook', [PaymentController::class, 'webhook']);

Route::post('/web/register', [AuthController::class, 'webRegister'])->middleware('throttle:5,1');
Route::post('/web/login', [AuthController::class, 'webLogin'])->middleware('throttle:5,1');
Route::post('/admin/login', [AuthController::class, 'adminLogin'])->middleware('throttle:5,1');

Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.verify');

Route::post('/email/verification-notification', [AuthController::class, 'resendVerification'])
    ->middleware('throttle:3,1');

Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
    ->middleware('throttle:3,1');

Route::get('/password/reset/{token}', function (string $token, \Illuminate\Http\Request $request) {
    return redirect(
        rtrim(config('app.frontend_url', 'http://localhost:5173'), '/')
        . '/reinitialiser-mot-de-passe?token=' . urlencode($token)
        . '&email=' . urlencode((string) $request->query('email'))
    );
})->name('password.reset');

Route::post('/password/reset', [AuthController::class, 'resetPassword'])
    ->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function () {
Route::get('/admin/dashboard', [AdminDashboardController::class, 'index'])->middleware('role:admin');
    Route::get('/admin/categories', [AdminCatalogController::class, 'categories'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::post('/admin/categories', [AdminCatalogController::class, 'storeCategory'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::put('/admin/categories/{category}', [AdminCatalogController::class, 'updateCategory'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::delete('/admin/categories/{category}', [AdminCatalogController::class, 'destroyCategory'])->middleware('role:admin,gestionnaire_bibliotheque');

    Route::get('/admin/books', [AdminCatalogController::class, 'books'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::post('/admin/books', [AdminCatalogController::class, 'storeBook'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::put('/admin/books/{book}', [AdminCatalogController::class, 'updateBook'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::delete('/admin/books/{book}', [AdminCatalogController::class, 'destroyBook'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::get('/admin/packs', [AdminPackController::class, 'packs'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::post('/admin/packs', [AdminPackController::class, 'storePack'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::put('/admin/packs/{pack}', [AdminPackController::class, 'updatePack'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::delete('/admin/packs/{pack}', [AdminPackController::class, 'destroyPack'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::get('/admin/promotions', [AdminPackController::class, 'promotions'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::post('/admin/promotions', [AdminPackController::class, 'storePromotion'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::put('/admin/promotions/{promotion}', [AdminPackController::class, 'updatePromotion'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::delete('/admin/promotions/{promotion}', [AdminPackController::class, 'destroyPromotion'])->middleware('role:admin,gestionnaire_bibliotheque');
    Route::get('/notifications', [\App\Http\Controllers\Api\NotificationController::class, 'index']);
    Route::patch('/notifications/{id}/read', [\App\Http\Controllers\Api\NotificationController::class, 'markAsRead']);
    Route::post('/notifications/read-all', [\App\Http\Controllers\Api\NotificationController::class, 'markAllAsRead']);
    Route::post('/books/{book:slug}/reviews', [ReviewController::class, 'store']);
    Route::get('/my-reviews', [ReviewController::class, 'mine']);
    Route::get('/admin/orders', [AdminOrderController::class, 'index'])->middleware('role:admin,gestionnaire_commandes');
    Route::put('/admin/orders/{order}', [AdminOrderController::class, 'update'])->middleware('role:admin,gestionnaire_commandes');
    Route::get('/admin/orders/{order}/history', [AdminOrderController::class, 'history'])->middleware('role:admin,gestionnaire_commandes');
    Route::get('/admin/orders/{order}/invoice', [AdminInvoiceController::class, 'download'])->middleware('role:admin,gestionnaire_commandes');
    Route::post('/admin/shipping-rates', [ShippingRateController::class, 'store'])->middleware('role:admin,gestionnaire_commandes');
    Route::put('/admin/shipping-rates/{shippingRate}', [ShippingRateController::class, 'update'])->middleware('role:admin,gestionnaire_commandes');
    Route::delete('/admin/shipping-rates/{shippingRate}', [ShippingRateController::class, 'destroy'])->middleware('role:admin,gestionnaire_commandes');
    Route::get('/cart', [CartController::class, 'index']);
    Route::put('/cart/sync', [CartController::class, 'sync']);
    Route::put('/cart/items/{book}', [CartController::class, 'update']);
    Route::delete('/cart/items/{book}', [CartController::class, 'destroy']);
    Route::delete('/cart', [CartController::class, 'clear']);
    Route::post('/cart/packs/{pack}', [CartController::class, 'addPack']);
    Route::put('/cart/packs/{pack}', [CartController::class, 'updatePack']);
    Route::delete('/cart/packs/{pack}', [CartController::class, 'destroyPack']);

    Route::get('/favorites', [FavoriteController::class, 'index']);
    Route::get('/favorites/{book}', [FavoriteController::class, 'contains']);
    Route::post('/favorites/{book}', [FavoriteController::class, 'store']);
    Route::delete('/favorites/{book}', [FavoriteController::class, 'destroy']);

    Route::post('/orders/{order}/payment', [PaymentController::class, 'initialize']);
    Route::post('/orders/{order}/payment/verify', [PaymentController::class, 'verify']);

    Route::get('/orders/{item}/download', [OrderDownloadController::class, 'download']);
    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::get('/orders/{order}/refunds', [RefundController::class, 'indexMine']);
    Route::post('/orders/{order}/refunds', [RefundController::class, 'store']);

    Route::get('/admin/refunds', [RefundController::class, 'adminIndex'])->middleware('role:admin,gestionnaire_commandes');
    Route::patch('/admin/refunds/{refundRequest}/review', [RefundController::class, 'review'])->middleware('role:admin,gestionnaire_commandes');
    Route::patch('/admin/refunds/{refundRequest}/complete', [RefundController::class, 'complete'])->middleware('role:admin,gestionnaire_commandes');
    Route::get('/admin/refunds/{refundRequest}/evidence', [RefundController::class, 'downloadEvidence'])->middleware('role:admin,gestionnaire_commandes');

    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/web/logout', [AuthController::class, 'webLogout']);
    Route::get('/addresses', [UserAddressController::class, 'index']);
    Route::post('/addresses', [UserAddressController::class, 'store']);
    Route::put('/addresses/{address}', [UserAddressController::class, 'update']);
    Route::delete('/addresses/{address}', [UserAddressController::class, 'destroy']);
    Route::get('/user', [AuthController::class, 'profile']);
    Route::put('/user', [AuthController::class, 'updateProfile']);
    Route::put('/user/preferences', [AuthController::class, 'updatePreferences']);
    Route::put('/user/password', [AuthController::class, 'changePassword']);
});


