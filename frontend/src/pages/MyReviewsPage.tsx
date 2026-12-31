import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, LoaderCircle, Star, MessageSquare, BookOpen, CalendarDays } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import "./MyReviewsPage.css";

interface Review {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  book: {
    id: number;
    title: string;
    slug: string;
    cover_image: string | null;
    selling_price: number;
  };
}

export default function MyReviewsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate("/connexion", { replace: true });
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;

    async function loadReviews() {
      try {
        setError("");
        const { data } = await api.get("/my-reviews");
        const result = data.reviews;
        setReviews(Array.isArray(result) ? result : result?.data ?? []);
      } catch (err: any) {
        setError(err.response?.data?.message || "Impossible de charger vos avis.");
      } finally {
        setFetching(false);
      }
    }

    loadReviews();
  }, [user]);

  if (loading || !user || fetching) {
    return (
      <div className="reviews-loading">
        <LoaderCircle className="spin" size={30} />
        <span>Chargement de vos avis...</span>
      </div>
    );
  }

  return (
    <div className="reviews-page">
      <header className="reviews-hero">
        <div className="reviews-hero-inner">
          <div className="reviews-topbar">
            <Link to="/catalogue" className="reviews-brand">
              <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
              <span>Word Conquest <b>Library</b></span>
            </Link>
            <Link to="/mon-compte" className="reviews-back">
              <ArrowLeft size={17} /> Retour à mon compte
            </Link>
          </div>
          <div className="reviews-heading">
            <div>
              <span className="reviews-eyebrow">VOTRE ESPACE PERSONNEL</span>
              <h1>Mes avis</h1>
              <p>Retrouvez et consultez les avis que vous avez partagés avec notre communauté.</p>
            </div>
            <div className="reviews-hero-icon"><MessageSquare size={42} /></div>
          </div>
        </div>
      </header>

      <main className="reviews-content">
        <div className="reviews-section-title">
          <div>
            <span className="reviews-eyebrow">VOS CONTRIBUTIONS</span>
            <h2>Mes avis publiés</h2>
          </div>
          <span className="reviews-count">{reviews.length} avis</span>
        </div>

        {error && (
          <div className="reviews-error">
            <p>{error}</p>
            <button onClick={() => window.location.reload()}>Réessayer</button>
          </div>
        )}

        {!error && reviews.length === 0 && (
          <div className="reviews-empty">
            <div className="reviews-empty-icon"><BookOpen size={34} /></div>
            <h3>Vous n'avez pas encore publié d'avis</h3>
            <p>Après réception d'un livre commandé, vous pourrez partager votre expérience et aider les autres lecteurs.</p>
            <Link to="/catalogue" className="reviews-catalog-button">Découvrir le catalogue</Link>
          </div>
        )}

        {!error && reviews.length > 0 && (
          <div className="reviews-list">
            {reviews.map((review) => (
              <article className="reviews-card" key={review.id}>
                <div className="reviews-book">
                  <Link to={`/livres/${review.book.slug}`} className="reviews-cover">
                    {review.book.cover_image ? (
                      <img src={review.book.cover_image} alt={review.book.title} />
                    ) : (
                      <BookOpen size={30} />
                    )}
                  </Link>
                  <div className="reviews-book-info">
                    <span className="reviews-book-label">LIVRE ÉVALUÉ</span>
                    <Link to={`/livres/${review.book.slug}`} className="reviews-book-title">
                      {review.book.title}
                    </Link>
                    <span className="reviews-price">
                      {Number(review.book.selling_price).toLocaleString("fr-FR")} FCFA
                    </span>
                  </div>
                </div>

                <div className="reviews-divider" />

                <div className="reviews-rating-row">
                  <div className="reviews-stars" aria-label={`${review.rating} sur 5 étoiles`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={19}
                        fill={index < review.rating ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                  <span className="reviews-rating-text">{review.rating}/5</span>
                </div>

                <p className="reviews-comment">
                  {review.comment || "Aucun commentaire ajouté pour cet avis."}
                </p>

                <div className="reviews-date">
                  <CalendarDays size={15} />
                  Publié le {new Date(review.created_at).toLocaleDateString("fr-FR")}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}