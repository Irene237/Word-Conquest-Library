import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  UserRound, LockKeyhole, Save, LoaderCircle, ShoppingBag,
  Star, Heart, MapPin, LogOut, Pencil, LayoutDashboard
} from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { usePreferences } from "../lib/preferences-context";
import { authService } from "../lib/auth";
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

export default function ProfilePage() {
  const { user, loading, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, language, setTheme, setLanguage } = usePreferences();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressEditingId, setAddressEditingId] = useState<number | null>(null);
  const [addressError, setAddressError] = useState("");
  const [addressForm, setAddressForm] = useState({
    label: "Domicile",
    recipient_name: user?.name ?? "",
    phone: user?.phone ?? "",
    address_line: "",
    city: "",
    country: "Cameroun",
    is_default: false,
  });

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setPhone(user.phone ?? "");
    }
  }, [user]);

  useEffect(() => {
    if (!loading && !user) navigate("/connexion", { replace: true });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return <div className="profile-loading"><LoaderCircle className="spin" /> Chargement de votre espace...</div>;
  }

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

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddressSaving(true);
    setAddressError("");
    try {
      if (addressEditingId) {
        await api.put(`/addresses/${addressEditingId}`, addressForm);
      } else {
        await api.post("/addresses", addressForm);
      }
      setAddressForm({
        label: "Domicile",
        recipient_name: user?.name ?? '',
        phone: user?.phone ?? "",
        address_line: "",
        city: "",
        country: "Cameroun",
        is_default: false,
      });
      setAddressEditingId(null);
      await loadAddresses();
    } catch (err: any) {
      const validation = err.response?.data?.errors;
      setAddressError(validation
        ? Object.values(validation).flat().join(" ")
        : err.response?.data?.message || "Impossible d'enregistrer cette adresse.");
    } finally {
      setAddressSaving(false);
    }
  }

  function editAddress(address: UserAddress) {
    setAddressEditingId(address.id);
    setAddressForm({
      label: address.label,
      recipient_name: address.recipient_name,
      phone: address.phone,
      address_line: address.address_line,
      city: address.city,
      country: address.country,
      is_default: address.is_default,
    });
    setAddressError("");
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

  useEffect(() => {
    if (user) {
      setAddressForm(form => ({
        ...form,
        recipient_name: user?.name ?? '',
        phone: user?.phone ?? "",
      }));
      loadAddresses();
    }
  }, [user]);
  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const { data } = await Promise.resolve({ api }).then(({ api }) =>
        api.put("/user", {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null
        })
      );

      if (data.requires_verification) {
        setNotice(data.message || "Vérifiez votre nouvelle adresse e-mail.");
        await logout();
        navigate("/connexion", { replace: true });
        return;
      }

      await refreshUser();
      setEditing(false);
      setNotice(data.message || "Vos informations ont été mises à jour.");
    } catch (err: any) {
      setError(err.response?.data?.message || "Impossible de modifier votre profil.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const message = await authService.changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmation,
      });

      setNotice(message || "Mot de passe modifié. Reconnectez-vous.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      await logout();
      navigate("/connexion", { replace: true });
    } catch (err: any) {
      const validation = err.response?.data?.errors;
      setError(validation
        ? Object.values(validation).flat().join(" ")
        : err.response?.data?.message || "Impossible de modifier le mot de passe.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/connexion", { replace: true });
  }

  return (
    <main className="profile-page">
      <header className="profile-header">
        <Link to="/catalogue" className="profile-brand">
          <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          <span>Word Conquest <b>Library</b></span>
        </Link>
        <Link to="/catalogue" className="profile-back">Retour à la bibliothèque</Link>
      </header>

      <div className="profile-layout">
        <aside className="profile-sidebar">
          <div className="profile-user">
            <div className="profile-avatar">
              <UserRound size={48} strokeWidth={1.5} />
            </div>
            <h2>{user.name}</h2>
            <p>Client</p>
            <span className="profile-member">Membre Word Conquest</span>
          </div>

          <nav className="profile-nav">
            <a href="#profil" className="profile-nav-item active">
              <UserRound size={19} /> Mon profil
            </a>
            <Link to="/mes-commandes" className="profile-nav-item">
              <ShoppingBag size={19} /> Mes commandes
            </Link>
            <Link to="/mes-avis" className="profile-nav-item">
    <Star size={19} /> Mes avis
  </Link>
            <Link to="/mes-favoris" className="profile-nav-item">
    <Heart size={19} /> Mes favoris
  </Link>
            <Link to="/mes-adresses" className="profile-nav-item">
    <MapPin size={19} /> Mes adresses
  </Link>
          </nav>

          <button type="button" className="profile-logout" onClick={handleLogout}>
            <LogOut size={19} /> Déconnexion
          </button>
        </aside>

        <section className="profile-content">
          <div className="profile-heading">
            <div>
              <p className="profile-eyebrow">VOTRE ESPACE PERSONNEL</p>
              <h1>Mon profil</h1>
              <p>Consultez et gérez les informations de votre compte.</p>
            </div>
            <div className="profile-heading-icon"><LayoutDashboard size={25} /></div>
          </div>

          {notice && <div className="profile-notice">{notice}</div>}
          {error && <div className="profile-error">{error}</div>}

          <section className="profile-card" id="profil">
            <div className="profile-card-heading">
              <div>
                <h2>Informations personnelles</h2>
                <p>Vos coordonnées associées à votre compte.</p>
              </div>
              {!editing && (
                <button type="button" className="profile-edit" onClick={() => setEditing(true)}>
                  <Pencil size={16} /> Modifier
                </button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleProfileSubmit} className="profile-form">
                <label>Nom complet
                  <input required minLength={2} value={name} onChange={e => setName(e.target.value)} />
                </label>
                <label>Adresse e-mail
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} />
                </label>
                <label>Téléphone
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+237..." />
                </label>
                <div className="profile-form-actions">
                  <button type="button" className="profile-cancel" onClick={() => {
                    setEditing(false);
                    setName(user.name);
                    setEmail(user.email);
                    setPhone(user.phone ?? "");
                  }}>Annuler</button>
                  <button className="profile-submit" disabled={saving}>
                    {saving ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}
                    Enregistrer
                  </button>
                </div>
              </form>
            ) : (
              <div className="profile-info-list">
                <div className="profile-info-row">
                  <span>Nom complet</span><strong>{user.name}</strong>
                </div>
                <div className="profile-info-row">
                  <span>Adresse e-mail</span><strong>{user.email}</strong>
                </div>
                <div className="profile-info-row">
                  <span>Téléphone</span><strong>{user.phone || "Non renseigné"}</strong>
                </div>
              </div>
            )}
          </section>

                    <section className="profile-card" id="adresses">
            <div className="profile-card-heading">
              <div>
                <h2>Mes adresses</h2>
                <p>Gérez vos adresses de livraison et choisissez votre adresse principale.</p>
              </div>
              <MapPin className="profile-security-icon" size={23} />
            </div>

            {addressError && <div className="profile-error">{addressError}</div>}

            {addressLoading ? (
              <p><LoaderCircle className="spin" size={18} /> Chargement des adresses...</p>
            ) : (
              <div className="profile-info-list">
                {addresses.length === 0 && <p>Aucune adresse enregistrée.</p>}
                {addresses.map(address => (
                  <div className="profile-info-row" key={address.id}>
                    <div>
                      <strong>{address.label} {address.is_default && "• Adresse principale"}</strong>
                      <p>{address.recipient_name} — {address.phone}</p>
                      <p>{address.address_line}, {address.city}, {address.country}</p>
                    </div>
                    <div className="profile-form-actions">
                      {!address.is_default && (
                        <button type="button" className="profile-edit" onClick={() => setDefaultAddress(address)}>Définir par défaut</button>
                      )}
                      <button type="button" className="profile-edit" onClick={() => editAddress(address)}>
                        <Pencil size={15} /> Modifier
                      </button>
                      <button type="button" className="profile-cancel" onClick={() => deleteAddress(address.id)}>Supprimer</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={saveAddress} className="profile-form">
              <h3>{addressEditingId ? "Modifier l'adresse" : "Ajouter une adresse"}</h3>
              <label>Type d'adresse
                <select value={addressForm.label} onChange={e => setAddressForm({ ...addressForm, label: e.target.value })}>
                  <option value="Domicile">Domicile</option>
                  <option value="Travail">Travail</option>
                  <option value="Autre">Autre</option>
                </select>
              </label>
              <label>Nom du destinataire
                <input required value={addressForm.recipient_name} onChange={e => setAddressForm({ ...addressForm, recipient_name: e.target.value })} />
              </label>
              <label>Téléphone
                <input required type="tel" value={addressForm.phone} onChange={e => setAddressForm({ ...addressForm, phone: e.target.value })} />
              </label>
              <label>Adresse complète
                <input required value={addressForm.address_line} onChange={e => setAddressForm({ ...addressForm, address_line: e.target.value })} />
              </label>
              <label>Ville
                <input required value={addressForm.city} onChange={e => setAddressForm({ ...addressForm, city: e.target.value })} />
              </label>
              <label>Pays
                <input required value={addressForm.country} onChange={e => setAddressForm({ ...addressForm, country: e.target.value })} />
              </label>
              <label>
                <input type="checkbox" checked={addressForm.is_default} onChange={e => setAddressForm({ ...addressForm, is_default: e.target.checked })} />
                Adresse principale
              </label>
              <div className="profile-form-actions">
                {addressEditingId && (
                  <button type="button" className="profile-cancel" onClick={() => {
                    setAddressEditingId(null);
                    setAddressForm({
                      label: "Domicile",
                      recipient_name: user?.name ?? "",
                      phone: user?.phone ?? "",
                      address_line: "",
                      city: "",
                      country: "Cameroun",
                      is_default: false,
                    });
                  }}>Annuler</button>
                )}
                <button className="profile-submit" disabled={addressSaving}>
                  {addressSaving ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}
                  {addressEditingId ? "Enregistrer" : "Ajouter l'adresse"}
                </button>
              </div>
            </form>
          </section>
          <section className="profile-card" id="personnalisation">
            <div className="profile-card-heading">
              <div>
                <h2>Personnalisation</h2>
                <p>Adaptez l'apparence et la langue de votre bibliothèque.</p>
              </div>
            </div>

            <div className="preferences-group">
              <label htmlFor="app-theme">Thème de l'application</label>
              <select
                id="app-theme"
                value={theme}
                onChange={async (event) => {
                  try {
                    await setTheme(event.target.value as typeof theme);
                    setNotice("Thème enregistré.");
                    setError("");
                  } catch {
                    setError("Impossible d'enregistrer le thème.");
                  }
                }}
              >
                <option value="clair">Clair</option>
                <option value="sombre">Sombre</option>
                <option value="vert">Vert</option>
                <option value="bleu">Bleu</option>
                <option value="rose">Rose</option>
              </select>
            </div>

            <div className="preferences-group">
              <label htmlFor="app-language">Langue de l'application</label>
              <select
                id="app-language"
                value={language}
                onChange={async (event) => {
                  try {
                    await setLanguage(event.target.value as typeof language);
                    setNotice("Langue enregistrée.");
                    setError("");
                  } catch {
                    setError("Impossible d'enregistrer la langue.");
                  }
                }}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </div>
          </section>
<section className="profile-card">
            <div className="profile-card-heading">
              <div>
                <h2>Sécurité du compte</h2>
                <p>Modifiez votre mot de passe pour protéger votre compte.</p>
              </div>
              <LockKeyhole className="profile-security-icon" size={23} />
            </div>
            <form onSubmit={handlePasswordSubmit} className="profile-form">
              <label>Mot de passe actuel
                <input required type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
              </label>
              <label>Nouveau mot de passe
                <input required minLength={10} type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
              </label>
              <small className="profile-hint">10 caractères minimum, avec une minuscule, une majuscule et un chiffre.</small>
              <label>Confirmer le nouveau mot de passe
                <input required type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
              </label>
              <button className="profile-submit profile-password-submit" disabled={saving}>
                <LockKeyhole size={17} /> Modifier le mot de passe
              </button>
            </form>
          </section>

          <Link to="/mes-commandes" className="profile-orders-link">
            <ShoppingBag size={19} />
            <span><strong>Retrouver mes commandes</strong><small>Consultez leur statut et leur suivi.</small></span>
            <span className="profile-arrow">→</span>
          </Link>
        </section>
      </div>
    </main>
  );
}