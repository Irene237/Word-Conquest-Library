import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, BookOpen, ArrowLeft, LoaderCircle, Truck, MapPin, CreditCard } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import "./OrdersPage.css";

interface Refund {
  id: number;
  amount: number | string;
  reason: string;
  status: string;
  admin_note?: string | null;
  created_at: string;
}

interface OrderItem {
  id: number;
  book_title: string;
  book_author: string;
  quantity: number;
  format: string;
}

interface OrderPackItem {
  id: number;
  pack_name: string;
  quantity: number;
  unit_price: number | string;
  subtotal: number | string;
}

interface Order {
  id: number;
  order_number: string;
  total_amount: number;
  currency: string;
  subtotal: number;
  delivery_fee: number;
  delivery_method: string;
  delivery_status: string | null;
  recipient_name: string | null;
  recipient_phone: string | null;
  delivery_address: string | null;
  delivery_city: string | null;
  country: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  status: string;
  payment_status: string;
  created_at: string;
  items: OrderItem[];
  pack_items?: OrderPackItem[];
}

const statusLabels: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

const refundStatusLabels: Record<string, string> = {
  pending: "En attente",
  approved: "Approuvée",
  rejected: "Refusée",
  processing: "En cours de traitement",
  refunded: "Remboursée",
  failed: "Échec",
};
export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);
  const [refunds, setRefunds] = useState<Record<number, Refund[]>>({});
  const [refundFormOrder, setRefundFormOrder] = useState<number | null>(null);
  const [refundForms, setRefundForms] = useState<Record<number, { amount: string; reason: string }>>({});
  const [submittingRefund, setSubmittingRefund] = useState<number | null>(null);
  const [refundError, setRefundError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    api.get("/orders")
      .then(response => {
        const result = response.data;
        const loadedOrders: Order[] = Array.isArray(result) ? result : result.data ?? [];
        setOrders(loadedOrders);

        Promise.all(
          loadedOrders
            .filter(order => order.payment_status === "paid")
            .map(async order => {
              try {
                const response = await api.get(`/orders/${order.id}/refunds`);
                return [order.id, response.data.data ?? []] as const;
              } catch {
                return [order.id, []] as const;
              }
            })
        ).then(entries => setRefunds(Object.fromEntries(entries)));
      })
      .catch(() => setError("Impossible de charger vos commandes."))
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  async function downloadBook(item: OrderItem) {
    setDownloading(item.id);
    setError("");

    try {
      const response = await api.get(`/orders/${item.id}/download`, {
        responseType: "blob",
      });

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      const disposition = response.headers["content-disposition"] || "";
      const filenameMatch = disposition.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
      link.download = filenameMatch
        ? decodeURIComponent(filenameMatch[1].replace(/"/g, "").trim())
        : `livre-${item.id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Téléchargement impossible. Vérifiez votre paiement et vos droits d'accès.");
    } finally {
      setDownloading(null);
    }
  }

  async function submitRefund(order: Order) {
    const form = refundForms[order.id];

    if (!form || !form.amount || !form.reason.trim()) {
      setRefundError("Veuillez renseigner le montant et le motif.");
      return;
    }

    setSubmittingRefund(order.id);
    setRefundError("");

    try {
      await api.post(`/orders/${order.id}/refunds`, {
        amount: Number(form.amount),
        reason: form.reason.trim(),
      });

      const response = await api.get(`/orders/${order.id}/refunds`);
      setRefunds(previous => ({
        ...previous,
        [order.id]: response.data.data ?? [],
      }));
      setRefundFormOrder(null);
      setRefundForms(previous => ({
        ...previous,
        [order.id]: { amount: "", reason: "" },
      }));
    } catch (err: any) {
      setRefundError(
        err.response?.data?.message ||
        "Impossible d'enregistrer votre demande de remboursement."
      );
    } finally {
      setSubmittingRefund(null);
    }
  }

  if (authLoading || loading) {
    return <div className="orders-loading"><LoaderCircle className="orders-spin" /> Chargement...</div>;
  }

  if (!user) {
    return (
      <main className="orders-page">
      <header className="orders-brand-header">
  <Link to="/catalogue" className="orders-brand">
    <span className="orders-brand-logo"><img src="/world-conquest-library-logo.png" alt="Word Conquest Library" /></span>
    <span>Word Conquest <strong>Library</strong></span>
  </Link>
  <Link to="/catalogue" className="orders-header-link">Continuer mes achats</Link>
</header>
        <h1>Mes commandes</h1>
        <p>Connectez-vous pour consulter vos commandes.</p>
        <Link to="/connexion" className="orders-button">Se connecter</Link>
      </main>
    );
  }

  return (
    <main className="orders-page">
      <header className="orders-brand-header">
  <Link to="/catalogue" className="orders-brand">
    <span className="orders-brand-logo"><img src="/world-conquest-library-logo.png" alt="Word Conquest Library" /></span>
    <span>Word Conquest <strong>Library</strong></span>
  </Link>
  <Link to="/catalogue" className="orders-header-link">Continuer mes achats</Link>
</header>
      <Link to="/mon-compte" className="orders-back"><ArrowLeft size={18} /> Retour au profil</Link>

      <header className="orders-header">
        <span>VOTRE ESPACE CLIENT</span>
        <h1>Mes commandes</h1>
        <p>Consultez vos achats, suivez vos livraisons et téléchargez vos livres numériques.</p>
      </header>

      {error && <div className="orders-error">{error}</div>}

      {orders.length === 0 ? (
        <div className="orders-empty">
          <BookOpen size={42} />
          <h2>Aucune commande pour le moment</h2>
          <p>Vos commandes apparaîtront ici après votre achat.</p>
          <Link to="/catalogue" className="orders-button">Explorer le catalogue</Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map(order => (
            <article className="order-card" key={order.id}>
              <div className="order-card-header">
                <div>
                  <strong>{order.order_number}</strong>
                  <small>Commandée le {new Date(order.created_at).toLocaleDateString("fr-FR")}</small>
                </div>
                <span className={`order-payment ${order.payment_status}`}>
                  {order.payment_status === "paid" ? "Payée" : order.payment_status === "unpaid" ? "Non payée" : order.payment_status}
                </span>
              </div>

              <div className="order-status">
                <span>État de la commande</span>
                <strong className={`status-${order.status}`}>
                  {statusLabels[order.status] || order.status}
                </strong>
              </div>

              <div className="order-items">
                {(order.items ?? []).map(item => (
                  <div className="order-item" key={item.id}>
                    <BookOpen size={22} />
                    <div>
                      <strong>{item.book_title}</strong>
                      <small>{item.book_author} · Quantité : {item.quantity}</small>
                      <small>{item.format === "digital" ? "Livre numérique" : "Livre physique"}</small>
                    </div>

                    {item.format === "digital" && (
                      <button
                        className="order-download"
                        disabled={order.payment_status !== "paid" || downloading === item.id}
                        onClick={() => downloadBook(item)}
                      >
                        {downloading === item.id
                          ? <LoaderCircle className="orders-spin" size={17} />
                          : <Download size={17} />}
                        Télécharger
                      </button>
                    )}
                  </div>
                ))}

                {(order.pack_items ?? []).map(pack => (
                  <div className="order-item" key={`pack-${pack.id}`}>
                    <BookOpen size={22} />
                    <div>
                      <strong>{pack.pack_name}</strong>
                      <small>Pack · Quantité : {pack.quantity}</small>
                      <small>
                        {new Intl.NumberFormat("fr-FR", {
                          style: "currency",
                          currency: order.currency || "XAF",
                          maximumFractionDigits: 0,
                        }).format(Number(pack.unit_price))} / unité
                      </small>
                    </div>
                    <strong>
                      {new Intl.NumberFormat("fr-FR", {
                        style: "currency",
                        currency: order.currency || "XAF",
                        maximumFractionDigits: 0,
                      }).format(Number(pack.subtotal))}
                    </strong>
                  </div>
                ))}
              </div>

              {order.delivery_method !== "digital" && (
                <div className="order-delivery">
                  <h3><Truck size={18} /> Livraison et réception</h3>
                  <p><strong>Mode :</strong> {order.delivery_method === "delivery" ? "Livraison à domicile" : "Retrait"}</p>

                  {order.delivery_address && (
                    <p><MapPin size={15} /> {order.delivery_address}, {order.delivery_city}, {order.country}</p>
                  )}

                  {order.recipient_name && <p><strong>Destinataire :</strong> {order.recipient_name}</p>}
                  {order.recipient_phone && <p><strong>Téléphone :</strong> {order.recipient_phone}</p>}
                  {order.tracking_number && <p><strong>Numéro de suivi :</strong> {order.tracking_number}</p>}

                  {order.tracking_url && (
                    <a href={order.tracking_url} target="_blank" rel="noopener noreferrer">
                      Suivre mon colis
                    </a>
                  )}
                </div>
              )}

              <div className="order-total">
                <span>Total payé / à payer</span>
                <strong>{new Intl.NumberFormat("fr-FR", {
                  style: "currency",
                  currency: order.currency || "XAF",
                  maximumFractionDigits: 0,
                }).format(Number(order.total_amount))}</strong>
              </div>

              {order.payment_status === "paid" && (
                <div className="order-paid"><CreditCard size={16} /> Paiement confirmé</div>
              )}
              {order.payment_status === "paid" && (
                <section className="order-refunds">
                  <h3>Remboursements</h3>

                  {(refunds[order.id] ?? []).map(refund => (
                    <div key={refund.id} className="order-refund-item">
                      <p>
                        <strong>{Number(refund.amount).toLocaleString("fr-FR")} {order.currency || "XAF"}</strong>
                        {" — "}{refundStatusLabels[refund.status] || refund.status}
                      </p>
                      <p>Motif : {refund.reason}</p>
                      <small>Demandé le {new Date(refund.created_at).toLocaleDateString("fr-FR")}</small>
                      {refund.admin_note && <p>Réponse : {refund.admin_note}</p>}
                    </div>
                  ))}

                  <button type="button" onClick={() => {
                    setRefundError("");
                    setRefundForms(previous => ({
                      ...previous,
                      [order.id]: previous[order.id] || { amount: String(order.total_amount), reason: "" },
                    }));
                    setRefundFormOrder(refundFormOrder === order.id ? null : order.id);
                  }}>
                    Demander un remboursement
                  </button>

                  {refundFormOrder === order.id && (
                    <form onSubmit={event => {
                      event.preventDefault();
                      submitRefund(order);
                    }}>
                      <label>
                        Montant ({order.currency || "XAF"})
                        <input
                          type="number"
                          min="1"
                          max={order.total_amount}
                          required
                          value={refundForms[order.id]?.amount ?? ""}
                          onChange={event => setRefundForms(previous => ({
                            ...previous,
                            [order.id]: {
                              amount: event.target.value,
                              reason: previous[order.id]?.reason ?? "",
                            },
                          }))}
                        />
                      </label>

                      <label>
                        Motif
                        <textarea
                          required
                          maxLength={1000}
                          value={refundForms[order.id]?.reason ?? ""}
                          onChange={event => setRefundForms(previous => ({
                            ...previous,
                            [order.id]: {
                              amount: previous[order.id]?.amount ?? "",
                              reason: event.target.value,
                            },
                          }))}
                        />
                      </label>

                      {refundError && <p role="alert">{refundError}</p>}

                      <button type="submit" disabled={submittingRefund === order.id}>
                        {submittingRefund === order.id ? "Envoi..." : "Envoyer la demande"}
                      </button>
                    </form>
                  )}
                </section>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
