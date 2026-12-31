import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Heart, LoaderCircle, Trash2, BookOpen } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import "./ProfilePage.css";

interface FavoriteBook {
  id: number;
  title: string;
  slug: string;
  author?: string;
  selling_price: number;
  cover_image: string | null;
  stock_quantity?: number;
}

export default function FavoritesPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [books, setBooks] = useState<FavoriteBook[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate("/connexion", { replace: true });
  }, [loading, user, navigate]);

  async function loadFavorites() {
    try {
      setError("");
      const { data } = await api.get("/favorites");
      setBooks(Array.isArray(data.data) ? data.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Impossible de charger vos favoris.");
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    if (user) loadFavorites();
  }, [user]);

  async function removeFavorite(bookId: number) {
    setRemovingId(bookId);
    setError("");
    try {
      await api.delete(`/favorites/${bookId}`);
      setBooks((current) => current.filter((book) => book.id !== bookId));
    } catch (err: any) {
      setError(err.response?.data?.message || "Impossible de retirer ce livre de vos favoris.");
    } finally {
      setRemovingId(null);
    }
  }

  if (loading || !user || fetching) {
    return <div className="profile-loading"><LoaderCircle className="spin" /> Chargement de vos favoris...</div>;
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div>
          <Link to="/mon-compte" className="profile-back-link">
            <ArrowLeft size={17} /> Retour à mon compte
          </Link>
          <h1>Mes favoris</h1>
          <p>Retrouvez les livres que vous avez enregistrés.</p>
        </div>
      </header>

      <main className="profile-layout">
        <section className="profile-card">
          <div className="profile-card-heading">
            <Heart size={21} />
            <h2>Ma liste de favoris ({books.length})</h2>
          </div>

          {error && <p className="profile-error">{error}</p>}

          {!error && books.length === 0 && (
            <div className="profile-empty">
              <Heart size={38} />
              <h3>Votre liste de favoris est vide</h3>
              <p>Ajoutez les livres qui vous intéressent pour les retrouver facilement.</p>
              <Link to="/catalogue" className="profile-submit">Découvrir le catalogue</Link>
            </div>
          )}

          <div className="profile-favorites-list">
            {books.map((book) => (
              <article className="profile-favorite-item" key={book.id}>
                <Link to={`/livres/${book.slug}`} className="profile-favorite-book">
                  {book.cover_image ? (
                    <img src={book.cover_image} alt={book.title} />
                  ) : (
                    <div className="profile-favorite-cover"><BookOpen size={28} /></div>
                  )}
                  <div>
                    <h3>{book.title}</h3>
                    {book.author && <p>{book.author}</p>}
                    <strong>{Number(book.selling_price).toLocaleString("fr-FR")} FCFA</strong>
                    {typeof book.stock_quantity === "number" && (
                      <small>{book.stock_quantity > 0 ? "Disponible" : "Indisponible"}</small>
                    )}
                  </div>
                </Link>

                <div className="profile-favorite-actions">
                  <Link to={`/livres/${book.slug}`} className="profile-submit">
                    Voir le livre
                  </Link>
                  <button
                    type="button"
                    className="profile-cancel"
                    onClick={() => removeFavorite(book.id)}
                    disabled={removingId === book.id}
                    aria-label={`Retirer ${book.title} des favoris`}
                  >
                    {removingId === book.id
                      ? <LoaderCircle size={17} className="spin" />
                      : <Trash2 size={17} />}
                    Retirer
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}