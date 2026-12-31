import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import {
  Bell,
  BookOpen,
  Search,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Heart,
  UserRound,
  SlidersHorizontal,
  LoaderCircle,
  Plus,
  Check,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  getBooks,
  getCategories,
  getPacks,
  type Book,
  type BookPack,
  type Category,
} from "../lib/catalog";
import { useCart } from "../lib/cart-context";
import { useAuth } from "../lib/auth-context";
import { getFavorites, addFavorite, removeFavorite } from "../lib/favorites";
import "./CatalogPage.css";

interface ClientNotification {
  id: string;
  type: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

const money = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "XAF",
  maximumFractionDigits: 0,
});

function coverUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = (import.meta.env.VITE_API_URL as string).replace(
    /\/api\/?$/,
    "",
  );
  return `${origin}/storage/${path.replace(/^\/+/, "")}`;
}

function BrandLogo() {
  return (
    <Link
      to="/"
      className="catalog-brand"
      aria-label="Word Conquest Library, accueil"
    >
      <img
        src="/world-conquest-library-logo.png"
        alt=""
        width="48"
        height="38"
        style={{ objectFit: "contain" }}
      />
      <span className="catalog-brand-text">
        <strong>WORD CONQUEST</strong>
        <small>LIBRARY</small>
      </span>
    </Link>
  );
}

export default function CatalogPage() {
  const navigate = useNavigate();
  const { cart, addToCart: addSharedToCart, addPackToCart, removeFromCart } = useCart();
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [packs, setPacks] = useState<BookPack[]>([]);
  const [catalogView, setCatalogView] = useState<"books" | "packs" | "promotions">("books");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState({
    min_price: "",
    max_price: "",
    in_stock: false,
  });
  const [sort, setSort] = useState<"latest" | "price_asc" | "price_desc">(
    "latest",
  );
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    let active = true;
    setNotificationsLoading(true);

    api.get("/notifications")
      .then((response) => {
        if (!active) return;
        const payload = response.data;
        setNotifications(payload.data?.data ?? []);
        setUnreadCount(Number(payload.unread_count ?? 0));
      })
      .catch(() => {
        if (active) setNotificationError("Impossible de charger les notifications.");
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  async function markNotificationAsRead(id: string) {
    const notification = notifications.find((item) => item.id === id);
    if (!notification || notification.read_at) return;

    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((items) =>
        items.map((item) =>
          item.id === id ? { ...item, read_at: new Date().toISOString() } : item
        )
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      setNotificationError("Impossible de marquer cette notification comme lue.");
    }
  }

  async function markAllNotificationsAsRead() {
    try {
      await api.post("/notifications/read-all");
      const now = new Date().toISOString();
      setNotifications((items) =>
        items.map((item) => ({ ...item, read_at: item.read_at ?? now }))
      );
      setUnreadCount(0);
    } catch {
      setNotificationError("Impossible de mettre à jour les notifications.");
    }
  }
  useEffect(() => {
    if (!user) {
      setFavoriteIds([]);
      return;
    }

    let active = true;

    getFavorites()
      .then((items) => {
        if (active) setFavoriteIds(items.map((item) => item.id));
      })
      .catch(() => {
        if (active) setFavoriteIds([]);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    getPacks().then(setPacks).catch(() => setPacks([]));
    getCategories()
      .then(setCategories)
      .catch(() => setError("Impossible de charger les catégories."));
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const result = await getBooks({
          search: search.trim() || undefined,
          category: category || undefined,
          min_price: appliedFilters.min_price
            ? Number(appliedFilters.min_price)
            : undefined,
          max_price: appliedFilters.max_price
            ? Number(appliedFilters.max_price)
            : undefined,
          in_stock: appliedFilters.in_stock || undefined,
          promotions_only: catalogView === "promotions" ? 1 : undefined,
          sort,
          page,
          per_page: 12,
        });
        if (!active) return;
        setBooks(result.data);
        setLastPage(result.meta.last_page);
        setTotal(result.meta.total);
      } catch {
        if (!active) return;
        setBooks([]);
        setError(
          "Le catalogue est momentanément inaccessible. Vérifiez que le serveur est démarré.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, category, sort, page, appliedFilters, retryCount, catalogView]);

  function selectCategory(slug: string) {
    setCategory(slug);
    setPage(1);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
  }

  function applyFilters(event: FormEvent) {
    event.preventDefault();

    if (
      (minPrice !== "" && Number(minPrice) < 0) ||
      (maxPrice !== "" && Number(maxPrice) < 0)
    ) {
      setError("Les prix doivent être positifs.");
      return;
    }

    if (
      minPrice !== "" &&
      maxPrice !== "" &&
      Number(minPrice) > Number(maxPrice)
    ) {
      setError("Le prix minimum ne peut pas dépasser le prix maximum.");
      return;
    }

    setError("");
    setAppliedFilters({
      min_price: minPrice,
      max_price: maxPrice,
      in_stock: inStock,
    });
    setPage(1);
  }

  function resetFilters() {
    setMinPrice("");
    setMaxPrice("");
    setInStock(false);
    setAppliedFilters({ min_price: "", max_price: "", in_stock: false });
    setSearch("");
    setCategory("");
    setSort("latest");
    setPage(1);
  }

  function addPack(pack: BookPack) {
    addPackToCart(pack);
    setNotice(`${pack.name} ajouté au panier`);
    window.setTimeout(() => setNotice(""), 2500);
  }

  function addToCart(book: Book) {
    addSharedToCart(book);
    setNotice(`${book.title} ajouté au panier`);
    window.setTimeout(() => setNotice(""), 2500);
  }

  async function toggleFavorite(book: Book, event: React.MouseEvent) {
    event.stopPropagation();

    if (!user) {
      navigate("/connexion");
      return;
    }

    const alreadyFavorite = favoriteIds.includes(book.id);

    try {
      if (alreadyFavorite) {
        await removeFavorite(book.id);
        setFavoriteIds((current) => current.filter((id) => id !== book.id));
        setNotice("Livre retiré de vos favoris.");
      } else {
        await addFavorite(book.id);
        setFavoriteIds((current) => [...current, book.id]);
        setNotice("Livre ajouté à vos favoris.");
      }
    } catch {
      setNotice("Impossible de modifier vos favoris. Réessayez.");
    }

    window.setTimeout(() => setNotice(""), 2500);
  }

  const selectedCategory = categories.find((item) => item.slug === category);

  return (
    <div className="catalog-page">
      <header className="catalog-header">
        <BrandLogo />

        <form className="catalog-search" onSubmit={submitSearch}>
          <Search size={19} />
          <input
            type="search"
            placeholder="Rechercher un livre, un auteur..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            aria-label="Rechercher un livre ou un auteur"
          />
          <button type="submit">Rechercher</button>
        </form>

        <div className="catalog-header-actions">
          <button
            className="catalog-header-icon notification-trigger"
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen((open) => !open);
              setNotificationError("");
            }}
          >
            <Bell size={21} />
            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
          <Link
            to="/mon-compte"
            className="catalog-header-icon"
            aria-label="Mon compte"
            title="Mon compte"
          >
            <UserRound size={21} />
          </Link>
          <Link
            to="/panier"
            className="catalog-cart-button"
            aria-label="Ouvrir le panier"
          >
            <ShoppingCart size={21} />
            <span>Panier</span>
            <b>{cart.length}</b>
          </Link>
        </div>
      </header>
      {notificationsOpen && (
        <section className="notification-panel" aria-label="Mes notifications">
          <div className="notification-panel-header">
            <div>
              <h2>Mes notifications</h2>
              <span>{unreadCount} non lue(s)</span>
            </div>
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              aria-label="Fermer les notifications"
            >
              <X size={19} />
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              className="notification-read-all"
              onClick={markAllNotificationsAsRead}
            >
              Tout marquer comme lu
            </button>
          )}

          {notificationError && (
            <p className="notification-error">{notificationError}</p>
          )}

          {notificationsLoading ? (
            <p className="notification-empty">Chargement...</p>
          ) : !user ? (
            <p className="notification-empty">Connectez-vous pour consulter vos notifications.</p>
          ) : notifications.length === 0 ? (
            <p className="notification-empty">Vous n'avez aucune notification.</p>
          ) : (
            <div className="notification-list">
              {notifications.map((item) => {
                const title = String(
                  item.data?.title ?? item.data?.message ?? "Nouvelle notification"
                );
                const message = item.data?.body
                  ? String(item.data.body)
                  : item.data?.title
                    ? String(item.data.message ?? "")
                    : "";
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`notification-item ${item.read_at ? "is-read" : "is-unread"}`}
                    onClick={async () => {
                      await markNotificationAsRead(item.id);
                      setNotificationsOpen(false);
                      if (item.data?.order_id) navigate("/mes-commandes");
                    }}
                  >
                    <span className="notification-item-indicator" />
                    <span className="notification-item-content">
                      <strong>{title}</strong>
                      {message && <span>{message}</span>}
                      <time dateTime={item.created_at}>
                        {new Date(item.created_at).toLocaleString("fr-FR", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </time>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="catalog-layout">
        <aside className="catalog-sidebar">
          <div className="catalog-sidebar-heading">
            <SlidersHorizontal size={18} />
            <h2>Catégories</h2>
          </div>

          <button
            className={`catalog-category ${category === "" ? "active" : ""}`}
            onClick={() => selectCategory("")}
            type="button"
          >
            <span className="category-symbol">⊕</span>
            Toutes les catégories
          </button>

          <div className="catalog-category-list">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`catalog-category ${category === item.slug ? "active" : ""}`}
                onClick={() => selectCategory(item.slug)}
              >
                <span className="category-symbol">⊕</span>
                <span>{item.name}</span>
                <small>{item.books_count}</small>
              </button>
            ))}
          </div>

          <div className="catalog-sidebar-note">
            <BookOpen size={22} />
            <p>La connaissance ouvre de nouveaux horizons.</p>
          </div>

          <form className="catalog-filter-panel" onSubmit={applyFilters}>
            <h3>Filtrer les livres</h3>

            <label>
              Prix minimum (FCFA)
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                placeholder="Ex. 1000"
              />
            </label>

            <label>
              Prix maximum (FCFA)
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                placeholder="Ex. 10000"
              />
            </label>

            <label className="catalog-stock-filter">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(event) => setInStock(event.target.checked)}
              />
              Livres disponibles uniquement
            </label>

            <button type="submit">Appliquer les filtres</button>
            <button type="button" onClick={resetFilters}>
              Réinitialiser
            </button>
          </form>
        </aside>

        <main className="catalog-main">
          <div className="catalog-title-row">
            <div>
              <span className="catalog-eyebrow">EXPLOREZ NOTRE COLLECTION</span>
              <h1>Catalogue des livres</h1>
              <p>
                Découvrez des ouvrages pour nourrir votre esprit et enrichir
                votre parcours.
              </p>
            </div>

            <label className="catalog-sort">
              <span>Trier par</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as typeof sort);
                  setPage(1);
                }}
              >
                <option value="latest">Plus récents</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
              </select>
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, margin: "18px 0", flexWrap: "wrap" }}>
            <button type="button" onClick={() => { setCatalogView("packs"); setPage(1); }}
              style={{ padding: "10px 20px", borderRadius: 8, border: "1px solid #E8B948", background: catalogView === "packs" ? "#083121" : "white", color: catalogView === "packs" ? "white" : "#083121", cursor: "pointer" }}>
              Packs
            </button>
            <button type="button" onClick={() => { setCatalogView("promotions"); setPage(1); }}
              style={{ padding: "10px 20px", borderRadius: 8, border: "1px solid #E8B948", background: catalogView === "promotions" ? "#083121" : "white", color: catalogView === "promotions" ? "white" : "#083121", cursor: "pointer" }}>
              Promotions
            </button>
          </div>

          <div className="catalog-results-bar">
            <span>
              {selectedCategory ? selectedCategory.name : "Tous les livres"}
              <b>
                {total} ouvrage{total > 1 ? "s" : ""}
              </b>
            </span>
            {search && (
              <button type="button" onClick={() => setSearch("")}>
                Effacer la recherche <X size={14} />
              </button>
            )}
          </div>

          {catalogView === "packs" && !loading && !error && packs.length > 0 && (
            <section style={{ margin: "24px 0 32px" }}>
              <h2 style={{ marginBottom: 16 }}>Nos packs de livres</h2>
              <div className="catalog-book-grid">
                {packs.map((pack) => (
                  <article className="catalog-book-card" key={`pack-${pack.id}`}>
                    <div className="catalog-cover-wrap">
                      {coverUrl(pack.cover_image) ? (
                        <img className="catalog-book-cover" src={coverUrl(pack.cover_image)!} alt={pack.name} loading="lazy" />
                      ) : (
                        <div className="catalog-cover-placeholder">
                          <BookOpen size={35} />
                          <strong>{pack.name}</strong>
                        </div>
                      )}
                    </div>
                    <div className="catalog-book-info">
                      <span className="catalog-book-category">PACK</span>
                      <h3>{pack.name}</h3>
                      <p className="catalog-book-author">{pack.books.map((book) => book.title).join(" • ")}</p>
                      {pack.description && <p>{pack.description}</p>}
                      <strong className="catalog-book-price">{money.format(Number(pack.fixed_price))}</strong>
                      <button type="button" className="catalog-add-button" onClick={() => addPack(pack)}
                        disabled={!pack.books.length || pack.books.some((book) => book.stock_quantity < (book.pivot?.quantity ?? 1))}>
                        <Plus size={17} /> Ajouter le pack au panier
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {catalogView !== "packs" && (
          loading ? (
            <div className="catalog-state">
              <LoaderCircle className="catalog-spinner" size={34} />
              <p>Chargement des livres...</p>
            </div>
          ) : error ? (
            <div className="catalog-state catalog-error">
              <BookOpen size={36} />
              <h3>Une erreur est survenue</h3>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((current) => current + 1)}
              >
                Réessayer
              </button>
            </div>
          ) : books.length === 0 ? (
            <div className="catalog-state">
              <BookOpen size={38} />
              <h3>Aucun livre trouvé</h3>
              <p>
                Essayez une autre recherche ou sélectionnez une autre catégorie.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  selectCategory("");
                }}
              >
                Voir tous les livres
              </button>
            </div>
          ) : (
            <div className="catalog-book-grid">
              {books.map((book) => (
                <article
                  className="catalog-book-card"
                  key={book.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => navigate(`/livres/${book.slug}`)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") navigate(`/livres/${book.slug}`);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <div className="catalog-cover-wrap">
                    {coverUrl(book.cover_image) ? (
                      <img
                        className="catalog-book-cover"
                        src={coverUrl(book.cover_image)!}
                        alt={`Couverture de ${book.title}`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="catalog-cover-placeholder">
                        <BookOpen size={35} />
                        <strong>{book.title}</strong>
                        <span>{book.author}</span>
                      </div>
                    )}
                  </div>

                  <div className="catalog-book-info">
                    {book.category && (
                      <span className="catalog-book-category">
                        {book.category.name}
                      </span>
                    )}
                    <h3 title={book.title}>{book.title}</h3>
                    <p className="catalog-book-author">{book.author}</p>
                    <strong className="catalog-book-price">
                      {money.format(Number(book.selling_price))}
                    </strong>
                    <button
                      type="button"
                      aria-label={
                        favoriteIds.includes(book.id)
                          ? "Retirer des favoris"
                          : "Ajouter aux favoris"
                      }
                      title={
                        favoriteIds.includes(book.id)
                          ? "Retirer des favoris"
                          : "Ajouter aux favoris"
                      }
                      onClick={(event) => toggleFavorite(book, event)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        padding: "7px 0",
                        color: favoriteIds.includes(book.id)
                          ? "#c84b63"
                          : "inherit",
                      }}
                    >
                      <Heart
                        size={19}
                        fill={
                          favoriteIds.includes(book.id)
                            ? "currentColor"
                            : "none"
                        }
                      />
                      <span>
                        {favoriteIds.includes(book.id)
                          ? "Dans mes favoris"
                          : "Ajouter aux favoris"}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="catalog-add-button"
                      onClick={(event) => {
                        event.stopPropagation();
                        addToCart(book);
                      }}
                      disabled={book.stock_quantity <= 0}
                    >
                      {book.stock_quantity <= 0 ? (
                        "Indisponible"
                      ) : (
                        <>
                          <Plus size={17} /> Ajouter au panier
                        </>
                      )}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ))}

          {catalogView !== "packs" && !loading && !error && lastPage > 1 && (
            <nav
              className="catalog-pagination"
              aria-label="Pagination du catalogue"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft size={18} /> Précédent
              </button>
              <span>
                Page <strong>{page}</strong> sur {lastPage}
              </span>
              <button
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((current) => current + 1)}
              >
                Suivant <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </main>
      </div>

      {notice && (
        <div className="catalog-toast">
          <Check size={17} /> {notice}
        </div>
      )}

      {cartOpen && (
        <div
          className="catalog-drawer-backdrop"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="catalog-cart-drawer"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="catalog-drawer-heading">
              <div>
                <span>VOTRE SÉLECTION</span>
                <h2>Mon panier ({cart.length})</h2>
              </div>

              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Fermer le panier"
              >
                <X />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="catalog-empty-cart">
                <ShoppingCart size={36} />
                <h3>Votre panier est vide</h3>
                <p>Ajoutez des livres pour les retrouver ici.</p>
              </div>
            ) : (
              <>
                <div className="catalog-cart-items">
                  {cart.map((book, index) => (
                    <div
                      className="catalog-cart-item"
                      key={`${book.id}-${index}`}
                    >
                      <div>
                        <strong>{book.title}</strong>
                        <small>{book.author}</small>
                        <b>{money.format(Number(book.selling_price))}</b>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(index)}
                        aria-label="Retirer du panier"
                      >
                        <X size={17} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="catalog-cart-total">
                  <span>Sous-total</span>
                  <strong>
                    {money.format(
                      cart.reduce(
                        (sum, book) => sum + Number(book.selling_price),
                        0,
                      ),
                    )}
                  </strong>
                </div>

                <p className="catalog-cart-hint">
                  La commande sera finalisée dans votre espace client.
                </p>
              </>
            )}
            <form className="catalog-filter-panel" onSubmit={applyFilters}>
              <h3>Filtrer les livres</h3>

              <label>
                Prix minimum (FCFA)
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                  placeholder="Ex. 1000"
                />
              </label>

              <label>
                Prix maximum (FCFA)
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                  placeholder="Ex. 10000"
                />
              </label>

              <label className="catalog-stock-filter">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(event) => setInStock(event.target.checked)}
                />
                Livres disponibles uniquement
              </label>

              <button type="submit">Appliquer les filtres</button>
              <button type="button" onClick={resetFilters}>
                Réinitialiser
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
