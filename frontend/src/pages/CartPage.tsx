import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, Minus, Plus, Trash2, Package } from "lucide-react";
import { useCart } from "../lib/cart-context";
import type { Book } from "../lib/catalog";
import "./CartPage.css";

interface CartItem {
  book: Book;
  quantity: number;
}

const money = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0,
});

function coverUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;

  const apiUrl = String(import.meta.env.VITE_API_URL ?? "");
  const origin = apiUrl.replace(/\/api\/?$/, "").replace(/\/$/, "");

  if (path.startsWith("/")) {
    return origin ? `${origin}${path}` : path;
  }

  return origin ? `${origin}/storage/${path}` : `/storage/${path}`;
}

export default function CartPage() {
  const {
    cart,
    cartPacks,
    setQuantity,
    setPackQuantity,
    removePackFromCart,
    clearCart,
    syncing,
  } = useCart();

  const items: CartItem[] = Object.values(
    cart.reduce<Record<number, CartItem>>((groups, book) => {
      if (!groups[book.id]) {
        groups[book.id] = { book, quantity: 0 };
      }
      groups[book.id].quantity++;
      return groups;
    }, {})
  );

  const booksTotal = items.reduce(
    (sum, item) => sum + Number(item.book.promotion?.discounted_price ?? item.book.selling_price) * item.quantity,
    0
  );

  const packsTotal = cartPacks.reduce(
    (sum, item) => sum + Number(item.pack.fixed_price) * item.quantity,
    0
  );

  const total = booksTotal + packsTotal;
  const articleCount = cart.length + cartPacks.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className="cart-page">
      <header className="cart-header">
        <Link to="/catalogue" className="cart-brand">
          <span className="cart-brand-logo">
            <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          </span>
          <span>Word Conquest <strong>Library</strong></span>
        </Link>
        <span className="cart-header-secure">✓ Paiement sécurisé</span>
      </header>

      <section className="cart-content">
        <div className="cart-title-row">
          <h1 className="cart-heading">
            Mon panier <span>({articleCount} articles)</span>
          </h1>

          {syncing && (
            <span className="cart-syncing">Synchronisation...</span>
          )}
        </div>

        {items.length === 0 && cartPacks.length === 0 ? (
          <div className="cart-empty">
            <BookOpen size={48} strokeWidth={1.4} />
            <h2>Votre panier est vide</h2>
            <p>Découvrez notre sélection de livres et trouvez votre prochaine lecture.</p>
            <Link to="/catalogue" className="cart-empty-button">
              Découvrir les livres
            </Link>
          </div>
        ) : (
          <div className="cart-layout">
            <section
              className="cart-items-card"
              aria-label="Articles dans le panier"
            >
              {items.map(({ book, quantity }) => (
                <article className="cart-item" key={`book-${book.id}`}>
                  <div className="item-cover">
                    {book.cover_image ? (
                      <img
                        src={coverUrl(book.cover_image) ?? ""}
                        alt={`Couverture de ${book.title}`}
                      />
                    ) : (
                      <div className="item-cover-placeholder">
                        <BookOpen size={30} />
                        <span>{book.title}</span>
                      </div>
                    )}
                  </div>

                  <div className="item-info">
                    <h2 className="item-title">{book.title}</h2>
                    <p className="item-author">{book.author}</p>
                    {book.promotion && (
                      <p className="item-author">
                        Promotion : -{book.promotion.discount_percentage} %
                      </p>
                    )}
                    <p className="item-price">
                      {money.format(Number(book.promotion?.discounted_price ?? book.selling_price))} FCFA
                    </p>
                    {book.promotion && (
                      <del className="item-author">
                        {money.format(Number(book.selling_price))} FCFA
                      </del>
                    )}
                  </div>

                  <div className="item-actions">
                    <div
                      className="quantity-box"
                      role="group"
                      aria-label={`Quantité pour ${book.title}`}
                    >
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={quantity <= 1}
                        onClick={() => setQuantity(book.id, quantity - 1)}
                        aria-label="Diminuer la quantité"
                      >
                        <Minus size={16} />
                      </button>

                      <span className="qty-value">{quantity}</span>

                      <button
                        type="button"
                        className="qty-btn"
                        disabled={quantity >= Math.min(50, book.stock_quantity)}
                        onClick={() => setQuantity(book.id, quantity + 1)}
                        aria-label="Augmenter la quantité"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => setQuantity(book.id, 0)}
                      aria-label={`Supprimer ${book.title}`}
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>
                </article>
              ))}

              {cartPacks.map(({ pack, quantity }) => (
                <article className="cart-item" key={`pack-${pack.id}`}>
                  <div className="item-cover">
                    {pack.cover_image ? (
                      <img
                        src={coverUrl(pack.cover_image) ?? ""}
                        alt={`Couverture de ${pack.name}`}
                      />
                    ) : (
                      <div className="item-cover-placeholder">
                        <Package size={30} />
                        <span>{pack.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="item-info">
                    <h2 className="item-title">{pack.name}</h2>
                    <p className="item-author">Pack de livres</p>
                    <p className="item-price">
                      {money.format(Number(pack.fixed_price))} FCFA
                    </p>
                    <p className="item-author">
                      {pack.books.map(book =>
                        `${book.title} × ${book.pivot?.quantity ?? 1}`
                      ).join(", ")}
                    </p>
                  </div>

                  <div className="item-actions">
                    <div
                      className="quantity-box"
                      role="group"
                      aria-label={`Quantité pour ${pack.name}`}
                    >
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={quantity <= 1}
                        onClick={() => setPackQuantity(pack.id, quantity - 1)}
                        aria-label="Diminuer la quantité"
                      >
                        <Minus size={16} />
                      </button>

                      <span className="qty-value">{quantity}</span>

                      <button
                        type="button"
                        className="qty-btn"
                        disabled={quantity >= 50}
                        onClick={() => setPackQuantity(pack.id, quantity + 1)}
                        aria-label="Augmenter la quantité"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => removePackFromCart(pack.id)}
                      aria-label={`Supprimer ${pack.name}`}
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>
                </article>
              ))}

              <div className="cart-items-footer">
                <span>{items.length} livre(s) différent(s) · {cartPacks.length} pack(s)</span>
                <button type="button" onClick={clearCart}>
                  Vider le panier
                </button>
              </div>
            </section>

            <aside className="cart-summary-card">
              <div className="summary-header">
                <span className="summary-label">Total</span>
                <p className="summary-total">
                  {money.format(total)} FCFA
                </p>
              </div>

              <div className="summary-details">
                <span>Livres</span>
                <strong>{money.format(booksTotal)} FCFA</strong>
              </div>

              <div className="summary-details">
                <span>Packs</span>
                <strong>{money.format(packsTotal)} FCFA</strong>
              </div>

              <div className="summary-details">
                <span>{articleCount} article(s)</span>
                <strong>{money.format(total)} FCFA</strong>
              </div>

              <p className="summary-shipping">
                Les frais de livraison seront calculés lors de la commande.
              </p>

              <Link to="/commande" className="btn-checkout">
                Passer la commande <span aria-hidden="true">→</span>
              </Link>

              <Link to="/catalogue" className="link-continue">
                Continuer mes achats
              </Link>

              <div className="cart-secure-note">
                <span>✓</span>
                Paiement sécurisé après confirmation.
              </div>
            </aside>
          </div>
        )}

        <Link to="/catalogue" className="back-catalog">
          <ArrowLeft size={17} />
          Retour au catalogue
        </Link>
      </section>
    </main>
  );
}