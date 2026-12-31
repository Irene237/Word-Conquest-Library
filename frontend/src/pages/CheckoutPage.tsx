import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, BookOpen, ShieldCheck, LoaderCircle,
  Truck, Store, CheckCircle2, Lock, Package
} from "lucide-react";
import { useCart } from "../lib/cart-context";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import "./CheckoutPage.css";

interface ShippingRate {
  id: number;
  country_code: string;
  country: string;
  city: string | null;
  price: number;
  currency: string;
  estimated_days: number | null;
}

const countries = [
  { code: "CM", name: "Cameroun" },
  { code: "NG", name: "Nigeria" },
  { code: "CI", name: "Côte d'Ivoire" },
  { code: "SN", name: "Sénégal" },
  { code: "GA", name: "Gabon" },
  { code: "TD", name: "Tchad" },
  { code: "FR", name: "France" },
  { code: "US", name: "États-Unis" },
  { code: "GB", name: "Royaume-Uni" },
];


function coverUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = (import.meta.env.VITE_API_URL as string).replace(
    /\/api\/?$/,
    "",
  );
  return `${origin}/storage/${path.replace(/^\/+/, "")}`;
}
const money = (value: number) =>
  new Intl.NumberFormat("fr-FR").format(value);

export default function CheckoutPage() {
  const { cart, syncing } = useCart();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [method, setMethod] = useState("pickup");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState("CM");
  const [country, setCountry] = useState("Cameroun");
  const [notes, setNotes] = useState("");
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      setName(current => current || user.name || "");
      setPhone(current => current || user.phone || "");
    }
  }, [user]);

  const items = useMemo(() => {
    const grouped = new Map<number, { book: typeof cart[number]; quantity: number }>();

    cart.forEach(book => {
      const existing = grouped.get(book.id);
      if (existing) {
        existing.quantity++;
      } else {
        grouped.set(book.id, { book, quantity: 1 });
      }
    });

    return Array.from(grouped.values());
  }, [cart]);

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.book.selling_price) * item.quantity,
    0
  );

  // Le format physique est aussi la valeur par défaut définie dans la base.
  const hasPhysical = items.some(item => (item.book.format ?? "physical") === "physical");
  const hasDigital = items.some(item => item.book.format === "digital");

  useEffect(() => {
    if (!hasPhysical || method !== "delivery") return;

    setRatesLoading(true);
    api.get("/shipping-rates")
      .then(response => setRates(response.data?.data ?? response.data ?? []))
      .catch(() => setError("Impossible de charger les tarifs de livraison."))
      .finally(() => setRatesLoading(false));
  }, [hasPhysical, method]);

  const matchingRates = rates.filter(
    rate => rate.country_code.toUpperCase() === countryCode.toUpperCase()
  );

  const selectedRate =
    matchingRates.find(rate =>
      rate.city?.toLowerCase() === city.trim().toLowerCase()
    ) || matchingRates.find(rate => !rate.city);

  const deliveryFee = method === "delivery" ? Number(selectedRate?.price ?? 0) : 0;
  const currency = selectedRate?.currency || "XAF";
  const total = subtotal + deliveryFee;

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!user) {
      navigate("/connexion");
      return;
    }

    if (!cart.length || syncing) return;

    if (hasPhysical && method === "delivery") {
      if (!address.trim() || !city.trim()) {
        setError("Veuillez renseigner votre ville et votre adresse de livraison.");
        return;
      }

      if (!selectedRate) {
        setError("Aucun tarif de livraison actif pour cette destination.");
        return;
      }
    }

    setProcessing(true);

    try {
      const orderResponse = await api.post("/orders", {
        delivery_method: hasPhysical ? method : "digital",
        recipient_name: name.trim(),
        recipient_phone: phone.trim(),
        delivery_address: method === "delivery" ? address.trim() : null,
        delivery_city: method === "delivery" ? city.trim() : null,
        country_code: method === "delivery" ? countryCode : null,
        country: method === "delivery" ? country.trim() : null,
        customer_notes: notes.trim() || null,
      });

      const order = orderResponse.data.order;

      if (!order?.id) {
        throw new Error("La commande n'a pas pu être créée.");
      }

      const paymentResponse = await api.post(`/orders/${order.id}/payment`);
      const paymentLink = paymentResponse.data.payment_link;

      if (!paymentLink) {
        throw new Error(
          "Lien de paiement indisponible. Vérifiez la configuration Flutterwave."
        );
      }

      sessionStorage.setItem("wcl_pending_payment", JSON.stringify({
        orderId: order.id,
        txRef: paymentResponse.data.tx_ref,
      }));

      window.location.assign(paymentLink);
    } catch (err: any) {
      const data = err?.response?.data;
      const validationErrors = data?.errors
        ? Object.values(data.errors).flat().join(" ")
        : "";

      setError(
        validationErrors ||
        data?.message ||
        err?.message ||
        "Une erreur est survenue pendant la commande."
      );
      setProcessing(false);
    }
  }

  if (loading) {
    return <div className="checkout-loading">Chargement de votre commande...</div>;
  }

  if (!user) {
    return (
      <main className="checkout-page">
        <div className="checkout-empty">
          <BookOpen size={38} />
          <h1>Connectez-vous pour commander</h1>
          <p>Votre compte est nécessaire pour suivre vos commandes.</p>
          <Link to="/connexion" className="checkout-submit">Se connecter</Link>
        </div>
      </main>
    );
  }

  if (!cart.length) {
    return (
      <main className="checkout-page">
        <div className="checkout-empty">
          <Package size={38} />
          <h1>Votre panier est vide</h1>
          <p>Découvrez les livres disponibles dans notre catalogue.</p>
          <Link to="/catalogue" className="checkout-submit">Voir le catalogue</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <header className="checkout-header">
        <Link to="/panier" className="checkout-back">
          <ArrowLeft size={17} /> Retour au panier
        </Link>

        <Link to="/catalogue" className="checkout-brand">
          <span className="checkout-brand-icon">
            <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          </span>
          <span>Word Conquest <strong>Library</strong></span>
        </Link>

        <div className="checkout-header-secure">
          <Lock size={14} /> Paiement sécurisé
        </div>
      </header>

      <div className="checkout-container">
        <div className="checkout-steps">
          <div className="checkout-step checkout-step-active">
            <span>1</span><small>Panier</small>
          </div>
          <i />
          <div className="checkout-step checkout-step-current">
            <span>2</span><small>Livraison</small>
          </div>
          <i />
          <div className="checkout-step">
            <span>3</span><small>Paiement</small>
          </div>
          <i />
          <div className="checkout-step">
            <span>4</span><small>Confirmation</small>
          </div>
        </div>

        <div className="checkout-intro">
          <span className="checkout-eyebrow">DERNIÈRE ÉTAPE</span>
          <h1>Finaliser ma commande</h1>
          <p>Quelques informations et votre prochaine lecture sera bientôt entre vos mains.</p>
        </div>

        <div className="checkout-grid">
          <form className="checkout-form" onSubmit={submitOrder}>
            <section className="checkout-section">
              <div className="checkout-section-heading">
                <span className="checkout-section-number">01</span>
                <div>
                  <h2>Informations personnelles</h2>
                  <p>Vos coordonnées pour le suivi de votre commande.</p>
                </div>
              </div>

              <label className="checkout-field">
                Nom complet
                <input
                  required
                  maxLength={150}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Votre nom complet"
                />
              </label>

              <label className="checkout-field">
                Numéro de téléphone
                <input
                  required
                  maxLength={30}
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+237 6XX XXX XXX"
                />
              </label>
            </section>

            {hasPhysical && (
              <section className="checkout-section">
                <div className="checkout-section-heading">
                  <span className="checkout-section-number">02</span>
                  <div>
                    <h2>Mode de réception</h2>
                    <p>Choisissez comment recevoir vos livres physiques.</p>
                  </div>
                </div>

                <div className="checkout-methods">
                  <button
                    type="button"
                    className={`checkout-method ${method === "pickup" ? "selected" : ""}`}
                    onClick={() => setMethod("pickup")}
                  >
                    <Store size={22} />
                    <span>
                      <strong>Retrait</strong>
                      <small>Récupérer ma commande</small>
                    </span>
                    <span className="checkout-radio">{method === "pickup" && <CheckCircle2 size={17} />}</span>
                  </button>

                  <button
                    type="button"
                    className={`checkout-method ${method === "delivery" ? "selected" : ""}`}
                    onClick={() => setMethod("delivery")}
                  >
                    <Truck size={22} />
                    <span>
                      <strong>Livraison</strong>
                      <small>Recevoir à mon adresse</small>
                    </span>
                    <span className="checkout-radio">{method === "delivery" && <CheckCircle2 size={17} />}</span>
                  </button>
                </div>
              </section>
            )}

            {hasPhysical && method === "delivery" && (
              <section className="checkout-section">
                <div className="checkout-section-heading">
                  <span className="checkout-section-number">03</span>
                  <div>
                    <h2>Adresse de livraison</h2>
                    <p>Où souhaitez-vous recevoir votre commande ?</p>
                  </div>
                </div>

                <label className="checkout-field">
                  Pays
                  <select
                    value={countryCode}
                    onChange={e => {
                      const selected = countries.find(c => c.code === e.target.value);
                      setCountryCode(e.target.value);
                      setCountry(selected?.name || "");
                      setCity("");
                    }}
                  >
                    {countries.map(item => (
                      <option key={item.code} value={item.code}>{item.name}</option>
                    ))}
                  </select>
                </label>

                <label className="checkout-field">
                  Ville
                  <input
                    required
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="Ex. Yaoundé"
                  />
                </label>

                <label className="checkout-field">
                  Adresse complète
                  <textarea
                    required
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    placeholder="Quartier, rue, immeuble, repères..."
                  />
                </label>

                <div className="checkout-shipping">
                  <Truck size={20} />
                  <div>
                    <strong>Frais de livraison</strong>
                    {ratesLoading ? (
                      <p>Chargement des tarifs...</p>
                    ) : selectedRate ? (
                      <p>
                        {money(deliveryFee)} {currency}
                        {selectedRate.estimated_days
                          ? ` · ${selectedRate.estimated_days} jours estimés`
                          : ""}
                      </p>
                    ) : (
                      <p>Aucun tarif disponible pour cette destination.</p>
                    )}
                  </div>
                </div>
              </section>
            )}

            <section className="checkout-section">
              <div className="checkout-section-heading">
                <span className="checkout-section-number">{hasPhysical ? "04" : "02"}</span>
                <div>
                  <h2>Informations complémentaires</h2>
                  <p>Une précision utile pour préparer votre commande ?</p>
                </div>
              </div>

              <label className="checkout-field">
                Instructions (facultatif)
                <textarea
                  maxLength={1000}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ajoutez une précision si nécessaire..."
                />
              </label>

              {hasDigital && (
                <div className="checkout-digital">
                  <BookOpen size={19} />
                  <div>
                    <strong>Livres numériques inclus</strong>
                    <p>Vos téléchargements seront accessibles dans « Mes commandes » après confirmation du paiement.</p>
                  </div>
                </div>
              )}
            </section>

            {error && <div className="checkout-error" role="alert">{error}</div>}

            <button
              type="submit"
              className="checkout-submit"
              disabled={
                processing ||
                syncing ||
                ratesLoading ||
                (hasPhysical && method === "delivery" && !selectedRate)
              }
            >
              {processing ? (
                <>
                  <LoaderCircle className="checkout-spinner" size={19} />
                  Préparation de la commande...
                </>
              ) : (
                <>Valider la commande <span>→</span></>
              )}
            </button>

            <div className="checkout-secure">
              <ShieldCheck size={18} />
              <span>Vos informations sont protégées. Paiement sécurisé par Flutterwave.</span>
            </div>
          </form>

          <aside className="checkout-summary">
            <div className="checkout-summary-heading">
              <div>
                <span>VOTRE SÉLECTION</span>
                <h2>Récapitulatif</h2>
              </div>
              <span className="checkout-count">{cart.length} article{cart.length > 1 ? "s" : ""}</span>
            </div>

            <div className="checkout-items">
              {items.map(({ book, quantity }) => (
                <div className="checkout-item" key={book.id}>
                  <div className="checkout-cover">
                    {book.cover_image ? (
                      <img src={coverUrl(book.cover_image)!} alt={book.title} />
                    ) : (
                      <BookOpen size={27} />
                    )}
                  </div>
                  <div className="checkout-item-info">
                    <strong>{book.title}</strong>
                    <span>{book.author || "Auteur non renseigné"}</span>
                    <small>Qté : {quantity}</small>
                  </div>
                  <strong className="checkout-item-price">
                    {money(Number(book.selling_price) * quantity)} XAF
                  </strong>
                </div>
              ))}
            </div>

            <div className="checkout-totals">
              <div><span>Sous-total</span><strong>{money(subtotal)} XAF</strong></div>

              {hasPhysical && (
                <div>
                  <span>Livraison</span>
                  <strong>
                    {method === "pickup"
                      ? "Gratuite"
                      : selectedRate
                        ? `${money(deliveryFee)} ${currency}`
                        : "À déterminer"}
                  </strong>
                </div>
              )}

              <div className="checkout-grand-total">
                <span>Total à payer</span>
                <strong>{money(total)} {currency}</strong>
              </div>
            </div>

            <div className="checkout-summary-note">
              <ShieldCheck size={17} />
              <p>Le paiement sera effectué de manière sécurisée. Votre commande sera confirmée après validation du paiement.</p>
            </div>

            <Link to="/panier" className="checkout-edit-cart">
              <ArrowLeft size={15} /> Modifier mon panier
            </Link>
          </aside>
        </div>
      </div>

      <footer className="checkout-footer">
        <span>© {new Date().getFullYear()} Word Conquest Library</span>
        <span>Lire, grandir et conquérir.</span>
      </footer>
    </main>
  );
}
