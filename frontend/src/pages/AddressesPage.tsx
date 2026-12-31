import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, MapPin, LoaderCircle, Plus, Pencil, Trash2, Star, Save, X
} from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import "./ProfilePage.css";

interface UserAddress {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  country: string;
  is_default: boolean;
}

const emptyForm = {
  label: "Domicile",
  recipient_name: "",
  phone: "",
  address_line: "",
  city: "",
  country: "Cameroun",
  is_default: false,
};

export default function AddressesPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [addressLoading, setAddressLoading] = useState(true);
  const [addressSaving, setAddressSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [form, setForm] = useState({ ...emptyForm });

  useEffect(() => {
    if (!loading && !user) navigate("/connexion", { replace: true });
  }, [loading, user, navigate]);

  async function loadAddresses() {
    setAddressLoading(true);
    setAddressError("");
    try {
      const { data } = await api.get("/addresses");
      setAddresses(Array.isArray(data) ? data : data.data ?? []);
    } catch (err: any) {
      setAddressError(err.response?.data?.message || "Impossible de charger vos adresses.");
    } finally {
      setAddressLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      setForm((current) => ({
        ...current,
        recipient_name: user.name ?? "",
        phone: user.phone ?? "",
      }));
      loadAddresses();
    }
  }, [user]);

  function startNewAddress() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      recipient_name: user?.name ?? "",
      phone: user?.phone ?? "",
    });
    setAddressError("");
    setShowForm(true);
  }

  function editAddress(address: UserAddress) {
    setEditingId(address.id);
    setForm({
      label: address.label,
      recipient_name: address.recipient_name,
      phone: address.phone,
      address_line: address.address_line,
      city: address.city,
      country: address.country,
      is_default: address.is_default,
    });
    setAddressError("");
    setShowForm(true);
  }

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddressSaving(true);
    setAddressError("");

    try {
      if (editingId) {
        await api.put(`/addresses/${editingId}`, form);
      } else {
        await api.post("/addresses", form);
      }

      setShowForm(false);
      setEditingId(null);
      setForm({
        ...emptyForm,
        recipient_name: user?.name ?? "",
        phone: user?.phone ?? "",
      });
      await loadAddresses();
    } catch (err: any) {
      const validation = err.response?.data?.errors;
      setAddressError(
        validation
          ? Object.values(validation).flat().join(" ")
          : err.response?.data?.message || "Impossible d'enregistrer cette adresse."
      );
    } finally {
      setAddressSaving(false);
    }
  }

  async function deleteAddress(id: number) {
    if (!window.confirm("Voulez-vous vraiment supprimer cette adresse ?")) return;

    try {
      await api.delete(`/addresses/${id}`);
      await loadAddresses();
    } catch (err: any) {
      setAddressError(err.response?.data?.message || "Impossible de supprimer cette adresse.");
    }
  }

  async function setDefaultAddress(address: UserAddress) {
    try {
      await api.put(`/addresses/${address.id}`, { is_default: true });
      await loadAddresses();
    } catch (err: any) {
      setAddressError(err.response?.data?.message || "Impossible de modifier l'adresse principale.");
    }
  }

  if (loading || !user) {
    return <div className="profile-loading"><LoaderCircle className="spin" /> Chargement de vos adresses...</div>;
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div>
          <Link to="/mon-compte" className="profile-back-link">
            <ArrowLeft size={17} /> Retour à mon compte
          </Link>
          <h1>Mes adresses</h1>
          <p>Gérez vos adresses de livraison.</p>
        </div>
      </header>

      <main className="profile-layout">
        <section className="profile-card">
          <div className="profile-card-heading">
            <MapPin size={21} />
            <h2>Mes adresses enregistrées</h2>
            {!showForm && (
              <button type="button" className="profile-submit" onClick={startNewAddress}>
                <Plus size={17} /> Ajouter une adresse
              </button>
            )}
          </div>

          {addressError && <p className="profile-error">{addressError}</p>}

          {showForm && (
            <form className="profile-form" onSubmit={saveAddress}>
              <h3>{editingId ? "Modifier l'adresse" : "Nouvelle adresse"}</h3>

              <label>
                Type d'adresse
                <select
                  value={form.label}
                  onChange={(event) => setForm({ ...form, label: event.target.value })}
                >
                  <option value="Domicile">Domicile</option>
                  <option value="Travail">Travail</option>
                  <option value="Autre">Autre</option>
                </select>
              </label>

              <label>
                Nom du destinataire
                <input
                  required
                  value={form.recipient_name}
                  onChange={(event) => setForm({ ...form, recipient_name: event.target.value })}
                />
              </label>

              <label>
                Téléphone
                <input
                  required
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </label>

              <label>
                Adresse complète
                <input
                  required
                  value={form.address_line}
                  onChange={(event) => setForm({ ...form, address_line: event.target.value })}
                />
              </label>

              <label>
                Ville
                <input
                  required
                  value={form.city}
                  onChange={(event) => setForm({ ...form, city: event.target.value })}
                />
              </label>

              <label>
                Pays
                <input
                  required
                  value={form.country}
                  onChange={(event) => setForm({ ...form, country: event.target.value })}
                />
              </label>

              <label className="profile-checkbox">
                <input
                  type="checkbox"
                  checked={form.is_default}
                  onChange={(event) => setForm({ ...form, is_default: event.target.checked })}
                />
                Définir comme adresse principale
              </label>

              <div className="profile-form-actions">
                <button type="submit" className="profile-submit" disabled={addressSaving}>
                  {addressSaving ? <LoaderCircle size={17} className="spin" /> : <Save size={17} />}
                  {editingId ? "Enregistrer les modifications" : "Enregistrer l'adresse"}
                </button>
                <button
                  type="button"
                  className="profile-cancel"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setAddressError("");
                  }}
                >
                  <X size={17} /> Annuler
                </button>
              </div>
            </form>
          )}

          {addressLoading ? (
            <div className="profile-loading">
              <LoaderCircle className="spin" /> Chargement des adresses...
            </div>
          ) : addresses.length === 0 && !showForm ? (
            <div className="profile-empty">
              <MapPin size={38} />
              <h3>Aucune adresse enregistrée</h3>
              <p>Ajoutez une adresse pour faciliter vos prochaines commandes.</p>
              <button type="button" className="profile-submit" onClick={startNewAddress}>
                <Plus size={17} /> Ajouter une adresse
              </button>
            </div>
          ) : (
            <div className="profile-address-list">
              {addresses.map((address) => (
                <article className="profile-address-item" key={address.id}>
                  <div className="profile-card-heading">
                    <MapPin size={19} />
                    <h3>{address.label}</h3>
                    {address.is_default && <span className="profile-default-badge">Principale</span>}
                  </div>

                  <div className="profile-info-list">
                    <div className="profile-info-row">
                      <strong>Destinataire</strong>
                      <span>{address.recipient_name}</span>
                    </div>
                    <div className="profile-info-row">
                      <strong>Téléphone</strong>
                      <span>{address.phone}</span>
                    </div>
                    <div className="profile-info-row">
                      <strong>Adresse</strong>
                      <span>{address.address_line}</span>
                    </div>
                    <div className="profile-info-row">
                      <strong>Ville</strong>
                      <span>{address.city}</span>
                    </div>
                    <div className="profile-info-row">
                      <strong>Pays</strong>
                      <span>{address.country}</span>
                    </div>
                  </div>

                  <div className="profile-form-actions">
                    {!address.is_default && (
                      <button
                        type="button"
                        className="profile-cancel"
                        onClick={() => setDefaultAddress(address)}
                      >
                        <Star size={16} /> Définir comme principale
                      </button>
                    )}
                    <button
                      type="button"
                      className="profile-edit"
                      onClick={() => editAddress(address)}
                    >
                      <Pencil size={16} /> Modifier
                    </button>
                    <button
                      type="button"
                      className="profile-cancel"
                      onClick={() => deleteAddress(address.id)}
                    >
                      <Trash2 size={16} /> Supprimer
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}