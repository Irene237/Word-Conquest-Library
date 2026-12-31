import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, ShoppingCart, Plus, Minus, BookOpen, Star,
  LoaderCircle, Check, AlertCircle, Heart, Share2
} from "lucide-react";

import { getBook, getBooks, getBookReviews, submitBookReview, type Book, type BookReview } from "../lib/catalog";
import { useCart } from "../lib/cart-context";
import { useAuth } from "../lib/auth-context";
import {
  isFavorite,
  addFavorite,
  removeFavorite
} from "../lib/favorites";

import "./BookDetailPage.css";

const money = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "XAF",
  maximumFractionDigits: 0,
});

function coverUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;

  const origin = (import.meta.env.VITE_API_URL as string).replace(/\/api\/?$/, "");
  return `${origin}/storage/${path.replace(/^\/+/, "")}`;
}

export default function BookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart } = useCart();
  const { user } = useAuth();

  const [book, setBook] = useState<Book | null>(null);
  const [similarBooks, setSimilarBooks] = useState<Book[]>([]);
  const [quantity, setQuantity] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [favorite, setFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [myReview, setMyReview] = useState<BookReview | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewMessageType, setReviewMessageType] = useState<"success" | "error">("success");

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  useEffect(() => {
    if (!slug) return;

    let active = true;

    setLoading(true);
    setError("");
    setBook(null);
    setSimilarBooks([]);
    setFavorite(false);

    getBook(slug)
      .then(async result => {
        if (!active) return;

        setBook(result);
        setQuantity(1);

        if (result.category) {
          setSimilarLoading(true);

          try {
            const response = await getBooks({
              category: result.category.slug,
              per_page: 6,
            });

            if (active) {
              setSimilarBooks(
                response.data.filter(item => item.id !== result.id).slice(0, 4)
              );
            }
          } catch {
            if (active) setSimilarBooks([]);
          } finally {
            if (active) setSimilarLoading(false);
          }
        }
      })
      .catch(() => {
        if (active) {
          setError("Ce livre est introuvable ou n'est plus disponible.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!book || !user) {
      setFavorite(false);
      return;
    }

    let active = true;

    isFavorite(book.id)
      .then(value => {
        if (active) setFavorite(value);
      })
      .catch(() => {
        if (active) setFavorite(false);
      });

    return () => {
      active = false;
    };
  }, [book, user]);

  useEffect(() => {
    if (!slug) return;

    let active = true;

    setReviews([]);
    setAverageRating(0);
    setReviewsCount(0);
    setMyReview(null);
    setRating(5);
    setReviewComment("");
    setReviewMessage("");

    getBookReviews(slug)
      .then(data => {
        if (!active) return;

        setReviews(data.reviews.data);
        setAverageRating(data.average_rating);
        setReviewsCount(data.reviews_count);
        setMyReview(data.my_review);

        if (data.my_review) {
          setRating(data.my_review.rating);
          setReviewComment(data.my_review.comment || "");
        }
      })
      .catch(() => {})
      ;

    return () => {
      active = false;
    };
  }, [slug]);

  async function handleReviewSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slug || reviewLoading) return;

    setReviewLoading(true);
    setReviewMessage("");

    try {
      await submitBookReview(slug, { rating, comment: reviewComment });
      const data = await getBookReviews(slug);

      setReviews(data.reviews.data);
      setAverageRating(data.average_rating);
      setReviewsCount(data.reviews_count);
      setMyReview(data.my_review);

      setReviewMessage("Votre avis a été enregistré avec succès.");
      setReviewMessageType("success");
    } catch (error: any) {
      setReviewMessage(
        error.response?.data?.message ||
        error.message ||
        "Impossible d'enregistrer votre avis. Vérifiez votre connexion."
      );
      setReviewMessageType("error");
    } finally {
      setReviewLoading(false);
    }
  }

  async function handleFavorite() {
    if (!book) return;

    if (!user) {
      showNotice("Connectez-vous pour enregistrer ce livre dans vos favoris.");
      return;
    }

    if (favoriteLoading) return;

    setFavoriteLoading(true);

    try {
      if (favorite) {
        await removeFavorite(book.id);
        setFavorite(false);
        showNotice("Livre retirÃ© de vos favoris.");
      } else {
        await addFavorite(book.id);
        setFavorite(true);
        showNotice("Livre ajoutÃ© Ã  vos favoris.");
      }
    } catch {
      showNotice("Impossible de modifier vos favoris. RÃ©essayez.");
    } finally {
      setFavoriteLoading(false);
    }
  }

  async function handleShare() {
    if (!book) return;

    const shareUrl = window.location.href;
    const shareData = {
      title: book.title,
      text: `Découvrez ${book.title} de ${book.author} sur Word Conquest Library.`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showNotice("Lien du livre copié !");
        return;
      }
    } catch {}

    try {
      const textarea = document.createElement("textarea");
      textarea.value = shareUrl;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();

      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);

      if (copied) {
        showNotice("Lien du livre copié !");
        return;
      }
    } catch {}

    window.prompt("Copiez le lien de ce livre :", shareUrl);
  }

  function handleAddToCart() {
    if (!book || book.stock_quantity <= 0) return;

    addToCart(book, quantity);
    showNotice(`${quantity} exemplaire(s) ajoutÃ©(s) au panier.`);
  }

  if (loading) {
    return (
      <main className="book-detail-state">
        <LoaderCircle className="book-detail-spinner" size={36} />
        <p>Chargement du livre...</p>
      </main>
    );
  }

  if (error || !book) {
    return (
      <main className="book-detail-state">
        <AlertCircle size={38} />
        <h2>Livre indisponible</h2>
        <p>{error || "Impossible de trouver ce livre."}</p>
        <Link to="/catalogue" className="book-back-link">
          <ArrowLeft size={17} /> Retour au catalogue
        </Link>
      </main>
    );
  }

  const image = coverUrl(book.cover_image);

  return (
    <main className="book-detail-page">
      <header className="book-detail-header">
        <Link to="/catalogue" className="book-detail-brand">
          <span className="book-detail-brand-logo">
            <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          </span>
          <span>Word Conquest <strong>Library</strong></span>
        </Link>

        <Link to="/catalogue" className="book-back-link">
          <ArrowLeft size={17} /> Retour au catalogue
        </Link>
      </header>

      <div className="book-detail-container">
        <div className="book-detail-breadcrumb">
          <Link to="/catalogue">Catalogue</Link>
          <span>/</span>
          <span>{book.title}</span>
        </div>

        <section className="book-detail-content">
          <div className="book-detail-cover">
            {image ? (
              <img src={image} alt={`Couverture de ${book.title}`} />
            ) : (
              <div className="book-detail-no-cover">
                <BookOpen size={65} />
                <span>Couverture indisponible</span>
              </div>
            )}
          </div>

          <div className="book-detail-information">
            {book.category && (
              <span className="book-detail-category">{book.category.name}</span>
            )}

            <h1>{book.title}</h1>
            <p className="book-detail-author">Par {book.author}</p>

            <div className="book-detail-price">
              {money.format(Number(book.promotion?.discounted_price ?? book.selling_price))}
            </div>
            {book.promotion && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                <del style={{ color: "#888", fontSize: 14 }}>
                  {money.format(Number(book.original_price ?? book.selling_price))}
                </del>
                <strong style={{ color: "#b13b3b", fontSize: 13 }}>
                  -{book.promotion.discount_percentage} %
                </strong>
                <span style={{ fontSize: 12 }}>{book.promotion.name}</span>
              </div>
            )}

            <div className={`book-detail-stock ${book.stock_quantity > 0 ? "available" : "unavailable"}`}>
              <span />
              {book.stock_quantity > 0
                ? `${book.stock_quantity} exemplaire(s) disponible(s)`
                : "Rupture de stock"}
            </div>

            <div className="book-detail-description">
              <h2>Description</h2>
              <p>
                {book.description ||
                  "Aucune description n'a encore Ã©tÃ© renseignÃ©e pour ce livre."}
              </p>
            </div>

            <div className="book-detail-metadata">
              <div>
                <span>Format</span>
                <strong>{book.format === "digital" ? "Numérique" : "Physique"}</strong>
              </div>
              {book.language && (
                <div><span>Langue</span><strong>{book.language}</strong></div>
              )}
              {book.publication_date && (
                <div>
                  <span>Date de publication</span>
                  <strong>
                    {new Date(book.publication_date).toLocaleDateString("fr-FR")}
                  </strong>
                </div>
              )}
            </div>

            <div className="book-detail-purchase">
              <div className="book-quantity-control">
                <button
                  type="button"
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Diminuer la quantitÃ©"
                >
                  <Minus size={17} />
                </button>

                <span>{quantity}</span>

                <button
                  type="button"
                  onClick={() => setQuantity(q => Math.min(book.stock_quantity, q + 1))}
                  disabled={quantity >= book.stock_quantity}
                  aria-label="Augmenter la quantitÃ©"
                >
                  <Plus size={17} />
                </button>
              </div>

              <button
                type="button"
                className="book-detail-add-button"
                onClick={handleAddToCart}
                disabled={book.stock_quantity <= 0}
              >
                <ShoppingCart size={19} />
                Ajouter au panier
              </button>
            </div>

            <div className="book-detail-extra-actions">
              <button
                type="button"
                onClick={handleFavorite}
                disabled={favoriteLoading}
                className={favorite ? "is-favorite" : ""}
              >
                <Heart size={19} fill={favorite ? "currentColor" : "none"} />
                {favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
              </button>

              <button type="button" onClick={handleShare}>
                <Share2 size={19} />
                Partager
              </button>
            </div>

            {notice && (
              <div className="book-detail-notice">
                <Check size={17} /> {notice}
              </div>
            )}
          </div>
        </section>

        <section className="book-reviews">
          <div className="book-reviews-heading">
            <div>
              <span>AVIS DES LECTEURS</span>
              <h2>Notes et commentaires</h2>
            </div>
            <div className="book-reviews-average">
              <strong>{averageRating.toFixed(1)}</strong>
              <div className="book-review-stars">
                {[1, 2, 3, 4, 5].map(n => (
                  <Star key={n} size={18} fill={n <= Math.round(averageRating) ? "currentColor" : "none"} />
                ))}
              </div>
              <small>{reviewsCount} avis</small>
            </div>
          </div>

          {user ? (
            <form className="book-review-form" onSubmit={handleReviewSubmit}>
              <h3>{myReview ? "Modifier votre avis" : "Donner votre avis"}</h3>
              <p>Vous devez avoir acheté et reçu ce livre pour publier un avis.</p>
              {reviewMessage && (
                <div className={`book-review-message ${reviewMessageType}`} role="alert">
                  {reviewMessage}
                </div>
              )}
              <div className="book-review-rating">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" aria-label={`${n} étoiles`}
                    aria-pressed={rating === n}
                    title={`${n} étoile(s)`}
                    onClick={() => { setRating(n); setReviewMessage(""); }}>
                    <Star size={27} fill={n <= rating ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
              <textarea value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                placeholder="Partagez votre expérience de lecture..."
                maxLength={2000} />
              <button type="submit" disabled={reviewLoading}>
                {reviewLoading ? "Enregistrement..." : myReview ? "Modifier mon avis" : "Publier mon avis"}
              </button>
            </form>
          ) : (
            <p className="book-review-login">
              <Link to="/connexion">Connectez-vous</Link> pour donner votre avis.
            </p>
          )}

          <div className="book-reviews-list">
            {reviews.length ? reviews.map(review => (
              <article className="book-review-card" key={review.id}>
                <div className="book-review-card-top">
                  <strong>{review.user_name}</strong>
                  <span>{new Date(review.created_at).toLocaleDateString("fr-FR")}</span>
                </div>
                <div className="book-review-stars">
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star key={n} size={16} fill={n <= review.rating ? "currentColor" : "none"} />
                  ))}
                </div>
                {review.comment && <p>{review.comment}</p>}
              </article>
            )) : <p className="book-review-empty">Aucun avis pour le moment. Soyez le premier à partager votre expérience !</p>}
          </div>
        </section>
        <section className="book-detail-similar">
          <div className="book-detail-similar-heading">
            <div>
              <span>POUR ALLER PLUS LOIN</span>
              <h2>Livres similaires</h2>
            </div>
            <Link to="/catalogue">Voir le catalogue</Link>
          </div>

          {similarLoading ? (
            <p>Recherche de livres similaires...</p>
          ) : similarBooks.length > 0 ? (
            <div className="book-detail-similar-grid">
              {similarBooks.map(similar => {
                const similarImage = coverUrl(similar.cover_image);

                return (
                  <Link
                    to={`/livres/${similar.slug}`}
                    className="book-detail-similar-card"
                    key={similar.id}
                  >
                    <div className="book-detail-similar-cover">
                      {similarImage ? (
                        <img src={similarImage} alt={similar.title} />
                      ) : (
                        <BookOpen size={35} />
                      )}
                    </div>

                    <div>
                      <h3>{similar.title}</h3>
                      <p>{similar.author}</p>
                      <strong>
                        {money.format(Number(similar.selling_price))}
                      </strong>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="book-detail-no-similar">
              Aucun autre livre disponible dans cette catÃ©gorie pour le moment.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

