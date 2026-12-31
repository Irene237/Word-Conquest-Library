import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  ShoppingBag,
  UserRound,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  BookMarked,
  Eye,
  SlidersHorizontal,
  LoaderCircle,
  ShieldCheck,
  Truck,
  Plus,
  Minus,
  Headphones,
} from "lucide-react";
import {
  getBooks,
  getCategories,
  type Book,
  type Category,
} from "./lib/catalog";
import "./App.css";
import { useTranslation } from "./lib/translations";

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
    <span className="brand-logo-svg" aria-hidden="true">
      <img
        src="/world-conquest-library-logo.png"
        alt=""
        width="55"
        height="42"
        style={{ objectFit: "contain" }}
      />
    </span>
  );
}

function App() {
  const t = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"latest" | "price_asc" | "price_desc">(
    "latest",
  );
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [cart, setCart] = useState<Book[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (window.location.hash !== "#catalogue") return;

    const timer = window.setTimeout(() => {
      document.getElementById("catalogue")?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() =>
        setError(
          "Impossible de charger les catÃƒÂ©gories. VÃƒÂ©rifiez la connexion au serveur.",
        ),
      );
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getBooks({
        search: search.trim() || undefined,
        category: category || undefined,
        sort,
        page,
        per_page: 12,
      });
      setBooks(result.data);
      setLastPage(result.meta.last_page);
      setTotal(result.meta.total);
    } catch {
      setError(
        "Le catalogue est momentanÃƒÂ©ment inaccessible. VÃƒÂ©rifiez que le serveur est dÃƒÂ©marrÃƒÂ©.",
      );
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, [search, category, sort, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadBooks(), 300);
    return () => window.clearTimeout(timer);
  }, [loadBooks]);

  const cartCount = cart.length;
  const cartTotal = useMemo(
    () => cart.reduce((sum, book) => sum + Number(book.selling_price), 0),
    [cart],
  );

  function addToCart(book: Book) {
    setCart((current) => [...current, book]);
    setNotice(`${book.title} ajoutÃƒÂ© au panier`);
    window.setTimeout(() => setNotice(""), 2500);
  }

  function removeFromCart(index: number) {
    setCart((current) => current.filter((_, i) => i !== index));
  }

  function chooseCategory(slug: string) {
    setCategory(slug);
    setPage(1);
    document
      .getElementById("catalogue")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function handleHeaderSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    document
      .getElementById("catalogue")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="store">
      <div className="topbar">
        <span>Livres chrétiens • Études bibliques • Développement personnel</span>
        <span>Livraison partout au Cameroun&nbsp; | &nbsp;Paiement sécurisé&nbsp; | &nbsp;Support client</span>
      </div>
      <header className="site-header">
        <a className="brand" href="#accueil" aria-label="Word Conquest Library, accueil">
          <BrandLogo />
          <span className="brand-name">WORD CONQUEST<span>LIBRARY</span></span>
        </a>
        <nav className={mobileMenu ? "main-nav nav-open" : "main-nav"}>
          <a className="nav-active" href="#accueil" onClick={() => setMobileMenu(false)}>Accueil</a>
          <a href="#categories" onClick={() => setMobileMenu(false)}>Catégories</a>
          <a href="#catalogue" onClick={() => setMobileMenu(false)}>Catalogue</a>
          <a href="#avantages" onClick={() => setMobileMenu(false)}>Nos services</a>
        </nav>
        <div className="header-actions">
          <form className="header-search" onSubmit={handleHeaderSearchSubmit}>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Rechercher un livre..." aria-label="Rechercher un livre" />
            <button type="submit" aria-label="Lancer la recherche"><Search size={17} /></button>
          </form>
          <a className="icon-action account-button" href="/connexion" aria-label="Mon compte">
            <UserRound size={20} /><span>{t("Compte")}</span>
          </a>
          <button className="icon-action cart-button" onClick={() => setCartOpen(true)} aria-label="Ouvrir le panier">
            <ShoppingBag size={20} /><b className="cart-badge">{cartCount}</b><span>{t("Panier")}</span>
          </button>
          <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">
            {mobileMenu ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>
      <main>
        <section className="hero-section" id="accueil">
          <div className="hero-content">
            <span className="hero-kicker">BIENVENUE DANS VOTRE LIBRAIRIE</span>
            <h1>Word Conquest<br /><span>Library</span></h1>
            <p className="hero-tagline">Lire • Apprendre • Grandir dans la foi</p>
            <p className="hero-description">Découvrez des ouvrages inspirants pour nourrir votre foi, enrichir vos connaissances et accompagner votre développement personnel.</p>
            <div className="hero-buttons">
              <a className="primary-button" href="#catalogue">Explorer le catalogue <ArrowRight size={17} /></a>
              <a className="secondary-button" href="#categories">Découvrir les catégories</a>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="hero-glow"></div>
            <div className="hero-books">
              <div className="hero-book hero-book-back">LA FOI AU QUOTIDIEN</div>
              <div className="hero-book hero-book-middle">GRANDIR EN SAGESSE</div>
              <div className="hero-bible"><span>✝</span><strong>SAINTE BIBLE</strong><small>PAROLE • VIE • VÉRITÉ</small></div>
            </div>
            <div className="hero-cup"><span>W</span></div>
            <div className="hero-sparkle">✦</div>
          </div>
        </section>

        <section className="benefits" id="avantages">
          <div className="benefit-item">
            <span className="benefit-icon"><ShieldCheck size={25} /></span>
            <span><strong>Paiement sécurisé</strong><small>Vos données sont protégées</small></span>
          </div>
          <div className="benefit-item">
            <span className="benefit-icon"><Truck size={25} /></span>
            <span><strong>Livraison rapide</strong><small>Partout au Cameroun</small></span>
          </div>
          <div className="benefit-item">
            <span className="benefit-icon"><Headphones size={25} /></span>
            <span><strong>Support 24/7</strong><small>Nous sommes là pour vous</small></span>
          </div>
          <div className="benefit-item">
            <span className="benefit-icon"><BookMarked size={25} /></span>
            <span><strong>Livres de qualité</strong><small>Une sélection rigoureuse</small></span>
          </div>
        </section>
        <section className="categories-section" id="categories">
          <div className="section-heading">
            <h2>Nos catÃƒÂ©gories</h2>
            <button className="text-link" onClick={() => chooseCategory("")}>
              Tout voir <ArrowRight size={16} />
            </button>
          </div>
          <div className="category-grid">
            <button
              className={
                category === "" ? "category-card selected" : "category-card"
              }
              onClick={() => chooseCategory("")}
            >
              <span className="category-icon">
                <BookOpen size={28} strokeWidth={1.6} />
              </span>
              <strong>{t("Tous les livres")}</strong>
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                className={
                  category === item.slug
                    ? "category-card selected"
                    : "category-card"
                }
                onClick={() => chooseCategory(item.slug)}
              >
                <span className="category-icon">
                  <BookMarked size={28} strokeWidth={1.6} />
                </span>
                <strong>{item.name}</strong>
                <small>{item.books_count}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="catalog-section" id="catalogue">
          <div className="section-heading catalog-heading">
            <div>
              <h2>Notre sÃƒÂ©lection</h2>
              <p>Des ouvrages pour apprendre, rÃƒÂªver et aller plus loin.</p>
            </div>
            <label className="sort-control">
              <SlidersHorizontal size={16} />
              <span>{t("Trier par")}</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as typeof sort);
                  setPage(1);
                }}
              >
                <option value="latest">NouveautÃƒÂ©s</option>
                <option value="price_asc">{t("Prix croissant")}</option>
                <option value="price_desc">Prix dÃƒÂ©croissant</option>
              </select>
            </label>
          </div>

          <div className="catalog-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher un livre, un auteur, un ISBN..."
              />
            </div>
            <span className="result-count">
              {total} livre{total > 1 ? "s" : ""}
            </span>
          </div>

          {error && <div className="error-panel">{error}</div>}

          {loading ? (
            <div className="loading-state">
              <LoaderCircle className="spin" size={28} />
              <span>Chargement du catalogue...</span>
            </div>
          ) : books.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <BookOpen size={30} />
              </span>
              <h3>
                {search || category
                  ? "Aucun livre trouvÃƒÂ©"
                  : "Notre catalogue se prÃƒÂ©pare"}
              </h3>
              <p>
                {search || category
                  ? "Essayez une autre recherche ou choisissez une autre catÃƒÂ©gorie."
                  : "Les ouvrages seront affichÃƒÂ©s ici dÃƒÂ¨s leur enregistrement dans la librairie."}
              </p>
              {(search || category) && (
                <button
                  className="secondary-button dark-outline"
                  onClick={() => {
                    setSearch("");
                    setCategory("");
                    setPage(1);
                  }}
                >
                  RÃƒÂ©initialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <div className="book-grid">
              {books.map((book) => (
                <article className="book-card" key={book.id}>
                  <button
                    className="book-cover"
                    onClick={() => setSelectedBook(book)}
                    aria-label={`Voir ${book.title}`}
                  >
                    {coverUrl(book.cover_image) ? (
                      <img
                        src={coverUrl(book.cover_image)!}
                        alt={`Couverture de ${book.title}`}
                        loading="lazy"
                      />
                    ) : (
                      <span className="cover-placeholder">
                        <BookOpen size={36} />
                        <b>{book.title}</b>
                        <small>{book.author}</small>
                      </span>
                    )}
                    <span className="cover-view">
                      <Eye size={15} /> AperÃƒÂ§u
                    </span>
                  </button>
                  <div className="book-info">
                    <span className="book-category">
                      {book.category?.name ?? "Livre"}
                    </span>
                    <button
                      className="book-title"
                      onClick={() => setSelectedBook(book)}
                    >
                      {book.title}
                    </button>
                    <span className="book-author">{book.author}</span>
                    <div className="book-bottom">
                      <strong>
                        {money.format(Number(book.selling_price))}
                      </strong>
                      <button
                        onClick={() => addToCart(book)}
                        aria-label={`Ajouter ${book.title} au panier`}
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && lastPage > 1 && (
            <div className="pagination">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={18} /> PrÃƒÂ©cÃƒÂ©dent
              </button>
              <span>
                Page {page} sur {lastPage}
              </span>
              <button
                disabled={page >= lastPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Suivant <ChevronRight size={18} />
              </button>
            </div>
          )}
        </section>

        <section className="newsletter">
          <div>
            <h2>La lecture ne s'arrÃƒÂªte jamais.</h2>
            <p>
              Explorez rÃƒÂ©guliÃƒÂ¨rement notre catalogue pour dÃƒÂ©couvrir de nouveaux
              ouvrages.
            </p>
          </div>
          <a href="#catalogue" className="primary-button newsletter-button">
            Explorer la bibliothÃƒÂ¨que <ArrowRight size={17} />
          </a>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#accueil">
          <BrandLogo />
          <span className="brand-name">
            WORD CONQUEST
            <span>LIBRARY</span>
          </span>
        </a>
        <p>Le savoir est une conquÃƒÂªte qui commence par une page.</p>
        <span>
          Ã‚Â© {new Date().getFullYear()} Word Conquest Library. Tous droits
          rÃƒÂ©servÃƒÂ©s.
        </span>
      </footer>

      {selectedBook && (
        <div className="modal-backdrop" onClick={() => setSelectedBook(null)}>
          <section
            className="book-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="DÃƒÂ©tails du livre"
          >
            <button
              className="modal-close"
              onClick={() => setSelectedBook(null)}
              aria-label="Fermer"
            >
              <X />
            </button>
            <div className="modal-cover">
              {coverUrl(selectedBook.cover_image) ? (
                <img src={coverUrl(selectedBook.cover_image)!} alt="" />
              ) : (
                <span className="cover-placeholder">
                  <BookOpen size={42} />
                  <b>{selectedBook.title}</b>
                </span>
              )}
            </div>
            <div className="modal-details">
              <span className="section-kicker">
                {selectedBook.category?.name ?? "OUVRAGE"}
              </span>
              <h2>{selectedBook.title}</h2>
              <p className="modal-author">Par {selectedBook.author}</p>
              <strong className="modal-price">
                {money.format(Number(selectedBook.selling_price))}
              </strong>
              <p>
                {selectedBook.description ||
                  "Description non disponible pour le moment."}
              </p>
              <div className="modal-meta">
                {selectedBook.publisher && (
                  <span>Ãƒâ€°diteur : {selectedBook.publisher}</span>
                )}
                {selectedBook.language && (
                  <span>Langue : {selectedBook.language}</span>
                )}
                {selectedBook.isbn && <span>ISBN : {selectedBook.isbn}</span>}
                <span>
                  DisponibilitÃƒÂ© : {selectedBook.stock_quantity} exemplaire(s)
                </span>
              </div>
              <button
                className="primary-button modal-add"
                onClick={() => addToCart(selectedBook)}
              >
                Ajouter au panier <ShoppingBag size={17} />
              </button>
            </div>
          </section>
        </div>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-heading">
              <div>
                <span className="section-kicker">VOTRE SÃƒâ€°LECTION</span>
                <h2>Mon panier ({cartCount})</h2>
              </div>
              <button onClick={() => setCartOpen(false)} aria-label="Fermer">
                <X />
              </button>
            </div>
            {cart.length === 0 ? (
              <div className="empty-cart">
                <ShoppingBag size={35} />
                <h3>Votre panier est vide</h3>
                <p>Ajoutez des livres pour les retrouver ici.</p>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((book, index) => (
                    <div className="cart-item" key={`${book.id}-${index}`}>
                      <div className="cart-item-cover">
                        <BookOpen size={20} />
                      </div>
                      <div className="cart-item-info">
                        <strong>{book.title}</strong>
                        <small>{book.author}</small>
                        <b>{money.format(Number(book.selling_price))}</b>
                      </div>
                      <button
                        onClick={() => removeFromCart(index)}
                        aria-label="Retirer"
                      >
                        <Minus size={17} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="cart-summary">
                  <div>
                    <span>{t("Sous-total")}</span>
                    <strong>{money.format(cartTotal)}</strong>
                  </div>
                  <small>
                    Les frais de livraison seront calculÃƒÂ©s ÃƒÂ  la commande.
                  </small>
                  <button
                    className="primary-button"
                    onClick={() =>
                      setNotice(
                        "La commande sera disponible aprÃƒÂ¨s connexion au compte client.",
                      )
                    }
                  >
                    Continuer <ArrowRight size={17} />
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {notice && <div className="toast-message">{notice}</div>}
    </div>
  );
}

export default App;


