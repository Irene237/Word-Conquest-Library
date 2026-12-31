import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, XCircle, LoaderCircle, BookOpen } from "lucide-react";
import { api } from "../lib/api";
import { useCart } from "../lib/cart-context";
import { useAuth } from "../lib/auth-context";
import "./PaymentReturnPage.css";

export default function PaymentReturnPage() {
  const [params] = useSearchParams();
  const { clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const [message, setMessage] = useState("Vérification de votre paiement...");
  const [success, setSuccess] = useState<boolean | null>(null);

  useEffect(() => {
    if (authLoading) return;

    async function verifyPayment() {
      try {
        if (!user) throw new Error("Connectez-vous avec le compte ayant effectué la commande.");

        const pending = sessionStorage.getItem("wcl_pending_payment");
        if (!pending) throw new Error("Aucune commande en attente de vérification.");

        const { orderId, txRef } = JSON.parse(pending);
        const transactionId = params.get("transaction_id");
        const returnedTxRef = params.get("tx_ref");
        const status = params.get("status");

        if (status !== "successful" || !transactionId) {
          throw new Error("Le paiement a été annulé ou n'a pas abouti.");
        }

        if (returnedTxRef && returnedTxRef !== txRef) {
          throw new Error("Référence de transaction invalide.");
        }

        await api.post(`/orders/${orderId}/payment/verify`, {
          transaction_id: transactionId,
          tx_ref: txRef,
        });

        sessionStorage.removeItem("wcl_pending_payment");
        await clearCart();
        setSuccess(true);
        setMessage("Paiement confirmé ! Votre commande a bien été enregistrée.");
      } catch (error: any) {
        setSuccess(false);
        setMessage(
          error.response?.data?.message ||
          error.message ||
          "Impossible de confirmer le paiement. Réessayez depuis vos commandes."
        );
      }
    }

    verifyPayment();
  }, [authLoading, user, params]);

  return (
    <main className="payment-return-page">
      <header className="payment-return-header">
        <Link to="/" className="payment-return-brand">
          <span className="payment-return-logo">
            <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          </span>
          <span>Word Conquest <strong>Library</strong></span>
        </Link>
        <span className="payment-return-secure">Paiement sécurisé</span>
      </header>

      <section className="payment-return-card">
        <div className={`payment-return-icon ${success === null ? "is-loading" : success ? "is-success" : "is-error"}`}>
          {success === null ? (
            <LoaderCircle size={48} className="payment-return-spin" />
          ) : success ? (
            <CheckCircle size={54} />
          ) : (
            <XCircle size={54} />
          )}
        </div>

        <span className="payment-return-label">WORD CONQUEST LIBRARY</span>
        <h1>{success === true ? "Paiement confirmé" : success === false ? "Paiement non confirmé" : "Vérification en cours"}</h1>
        <p>{message}</p>

        <div className="payment-return-actions">
          <Link to="/mes-commandes" className="payment-return-primary">Voir mes commandes</Link>
          <Link to="/catalogue" className="payment-return-secondary"><BookOpen size={17} /> Retour au catalogue</Link>
        </div>
      </section>

      <p className="payment-return-footer">Merci de faire confiance à Word Conquest Library.</p>
    </main>
  );

}
