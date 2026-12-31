import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BookOpen, Package, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut,
  Plus, RefreshCw, Pencil, Trash2, X, Layers, Tag, Wallet
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import './AdminPacksPromotionsPage.css'

interface AdminBook {
  id: number
  title: string
  author: string
  selling_price: string | number
}

interface Pack {
  id: number
  name: string
  description: string | null
  fixed_price: string | number
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  books: AdminBook[]
}

interface Promotion {
  id: number
  name: string
  description: string | null
  discount_percentage: string | number
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  books: AdminBook[]
}

interface PackItemForm {
  book_id: string
  quantity: string
}

interface PackForm {
  name: string
  description: string
  fixed_price: string
  is_active: boolean
  starts_at: string
  ends_at: string
  items: PackItemForm[]
}

interface PromotionForm {
  name: string
  description: string
  discount_percentage: string
  is_active: boolean
  starts_at: string
  ends_at: string
  book_ids: string[]
}

const emptyPack: PackForm = {
  name: '',
  description: '',
  fixed_price: '',
  is_active: true,
  starts_at: '',
  ends_at: '',
  items: [{ book_id: '', quantity: '1' }],
}

const emptyPromotion: PromotionForm = {
  name: '',
  description: '',
  discount_percentage: '',
  is_active: true,
  starts_at: '',
  ends_at: '',
  book_ids: [],
}

const money = (value: string | number) =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA'

const dateValue = (value: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

const apiDate = (value: string) => value ? new Date(value).toISOString() : null

function errorMessage(error: any): string {
  const data = error?.response?.data
  if (data?.errors) return Object.values(data.errors).flat().join('\n')
  return data?.message || 'Une erreur est survenue. Vérifiez votre connexion et réessayez.'
}

export default function AdminPacksPromotionsPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<'packs' | 'promotions'>('packs')
  const [packs, setPacks] = useState<Pack[]>([])
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [books, setBooks] = useState<AdminBook[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPack, setEditingPack] = useState<Pack | null>(null)
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null)
  const [packForm, setPackForm] = useState<PackForm>(emptyPack)
  const [promotionForm, setPromotionForm] = useState<PromotionForm>(emptyPromotion)
  const [formError, setFormError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [packResponse, promotionResponse, bookResponse] = await Promise.all([
        api.get('/admin/packs', { params: { per_page: 100 } }),
        api.get('/admin/promotions', { params: { per_page: 100 } }),
        api.get('/admin/books', { params: { per_page: 100 } }),
      ])

      setPacks(packResponse.data.data?.data || [])
      setPromotions(promotionResponse.data.data?.data || [])

      const bookData = bookResponse.data.data
      setBooks(bookData?.data || [])
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate('/admin/connexion', { replace: true })
      return
    }
    if (!['admin', 'gestionnaire_bibliotheque'].includes(user.role)) {
      navigate('/', { replace: true })
      return
    }
    void loadData()
  }, [authLoading, user, navigate, loadData])

  const handleLogout = async () => {
    await logout()
    navigate('/admin/connexion', { replace: true })
  }

  const openCreate = () => {
    setEditingPack(null)
    setEditingPromotion(null)
    setPackForm(emptyPack)
    setPromotionForm(emptyPromotion)
    setFormError('')
    setModalOpen(true)
  }

  const openEditPack = (pack: Pack) => {
    setEditingPack(pack)
    setEditingPromotion(null)
    setPackForm({
      name: pack.name,
      description: pack.description || '',
      fixed_price: String(pack.fixed_price),
      is_active: pack.is_active,
      starts_at: dateValue(pack.starts_at),
      ends_at: dateValue(pack.ends_at),
      items: pack.books.map(book => ({
        book_id: String(book.id),
        quantity: String((book as any).pivot?.quantity || 1),
      })),
    })
    setFormError('')
    setModalOpen(true)
  }

  const openEditPromotion = (promotion: Promotion) => {
    setEditingPromotion(promotion)
    setEditingPack(null)
    setPromotionForm({
      name: promotion.name,
      description: promotion.description || '',
      discount_percentage: String(promotion.discount_percentage),
      is_active: promotion.is_active,
      starts_at: dateValue(promotion.starts_at),
      ends_at: dateValue(promotion.ends_at),
      book_ids: promotion.books.map(book => String(book.id)),
    })
    setFormError('')
    setModalOpen(true)
  }

  const updatePackField = (field: keyof PackForm, value: any) => {
    setPackForm(previous => ({ ...previous, [field]: value }))
  }

  const updatePromotionField = (field: keyof PromotionForm, value: any) => {
    setPromotionForm(previous => ({ ...previous, [field]: value }))
  }

  const updatePackItem = (index: number, field: keyof PackItemForm, value: string) => {
    setPackForm(previous => ({
      ...previous,
      items: previous.items.map((item, i) => i === index ? { ...item, [field]: value } : item),
    }))
  }

  const addPackItem = () => {
    setPackForm(previous => ({
      ...previous,
      items: [...previous.items, { book_id: '', quantity: '1' }],
    }))
  }

  const removePackItem = (index: number) => {
    setPackForm(previous => ({
      ...previous,
      items: previous.items.length > 1
        ? previous.items.filter((_, i) => i !== index)
        : previous.items,
    }))
  }

  const handlePackSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const payload = {
        ...packForm,
        starts_at: apiDate(packForm.starts_at),
        ends_at: apiDate(packForm.ends_at),
        items: packForm.items.map(item => ({
          book_id: Number(item.book_id),
          quantity: Number(item.quantity),
        })),
      }

      if (editingPack) {
        await api.put(`/admin/packs/${editingPack.id}`, payload)
      } else {
        await api.post('/admin/packs', payload)
      }

      setModalOpen(false)
      setNotice(editingPack ? 'Pack modifié avec succès.' : 'Pack créé avec succès.')
      await loadData()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handlePromotionSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const payload = {
        ...promotionForm,
        discount_percentage: Number(promotionForm.discount_percentage),
        starts_at: apiDate(promotionForm.starts_at),
        ends_at: apiDate(promotionForm.ends_at),
        book_ids: promotionForm.book_ids.map(Number),
      }

      if (editingPromotion) {
        await api.put(`/admin/promotions/${editingPromotion.id}`, payload)
      } else {
        await api.post('/admin/promotions', payload)
      }

      setModalOpen(false)
      setNotice(editingPromotion ? 'Promotion modifiée avec succès.' : 'Promotion créée avec succès.')
      await loadData()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const deletePack = async (pack: Pack) => {
    if (!window.confirm(`Supprimer le pack « ${pack.name} » ?`)) return
    try {
      await api.delete(`/admin/packs/${pack.id}`)
      setNotice('Pack supprimé.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const deletePromotion = async (promotion: Promotion) => {
    if (!window.confirm(`Supprimer la promotion « ${promotion.name} » ?`)) return
    try {
      await api.delete(`/admin/promotions/${promotion.id}`)
      setNotice('Promotion supprimée.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const menuItems = [
    { label: 'Tableau de bord', icon: LayoutDashboard, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des livres', icon: BookOpen, action: () => navigate('/admin/livres') },
    { label: 'Packs et promotions', icon: Layers, active: true, action: () => undefined },
    { label: 'Gestion des stocks', icon: Package, action: () => navigate('/admin/stocks') },
    { label: 'Gestion des commandes', icon: ClipboardList, action: () => navigate('/admin/commandes') },
    { label: 'Gestion des remboursements', icon: Wallet, action: () => navigate('/admin/remboursements') },
    { label: 'Gestion des ventes', icon: ChartNoAxesCombined, action: () => setNotice('Le module de gestion des ventes sera connecté dans son étape de développement.') },
    { label: 'Gestion des clients', icon: Users, action: () => setNotice('Le module de gestion des clients sera connecté dans son étape de développement.') },
    { label: 'Statistiques', icon: ChartNoAxesCombined, action: () => setNotice('Le module des statistiques sera connecté dans son étape de développement.') },
    { label: 'Paramètres', icon: Settings, action: () => setNotice('Le module des paramètres sera connecté dans son étape de développement.') },
  ]

  if (authLoading || !user) {
    return <div className="admin-books-loading">Chargement de votre session...</div>
  }

  return (
    <div className="dashboard-shell admin-books-shell">
      <aside className="sidebar" aria-label="Navigation administration">
        <div className="sidebar-brand">
          <img src="/world-conquest-library-logo.png" alt="Logo Word Conquest Library" />
          <strong>WORD CONQUEST</strong>
          <small>LIBRARY</small>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map(item => {
            const Icon = item.icon
            return (
              <button type="button" key={item.label}
                className={`nav-item${item.active ? ' active' : ''}`}
                onClick={item.action}>
                <Icon className="nav-icon" size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <button className="nav-item logout" onClick={handleLogout}>
          <LogOut className="nav-icon" size={19} />
          <span>Déconnexion</span>
        </button>
      </aside>

      <main className="main-content admin-books-main">
        <header className="admin-page-header">
          <div>
            <span className="admin-eyebrow">WORD CONQUEST LIBRARY</span>
            <h1>Packs et promotions</h1>
            <p>Composez des offres groupées et appliquez des réductions sur vos livres.</p>
          </div>
          <button className="admin-refresh" onClick={() => void loadData()} disabled={loading}>
            <RefreshCw size={17} className={loading ? 'admin-spinning' : ''} />
            Actualiser
          </button>
        </header>

        {notice && (
          <div className="admin-books-notice">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Fermer"><X size={17} /></button>
          </div>
        )}

        {error && (
          <div className="admin-books-error">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} aria-label="Fermer"><X size={17} /></button>
          </div>
        )}

        <div className="admin-offers-tabs">
          <button type="button" className={activeTab === 'packs' ? 'active' : ''}
            onClick={() => setActiveTab('packs')}>
            <Layers size={18} /> Packs ({packs.length})
          </button>
          <button type="button" className={activeTab === 'promotions' ? 'active' : ''}
            onClick={() => setActiveTab('promotions')}>
            <Tag size={18} /> Promotions ({promotions.length})
          </button>
          <button type="button" className="admin-books-add" onClick={openCreate}>
            <Plus size={19} /> {activeTab === 'packs' ? 'Créer un pack' : 'Créer une promotion'}
          </button>
        </div>

        {loading ? (
          <div className="admin-books-empty">
            <RefreshCw className="admin-spinning" size={25} />
            <p>Chargement des offres...</p>
          </div>
        ) : activeTab === 'packs' ? (
          <section className="admin-offers-grid">
            {packs.length === 0 ? (
              <div className="admin-books-empty admin-offers-empty">
                <Layers size={34} />
                <h3>Aucun pack enregistré</h3>
                <p>Créez un ensemble de livres proposé à un prix unique.</p>
              </div>
            ) : packs.map(pack => (
              <article className="admin-offer-card" key={pack.id}>
                <div className="admin-offer-card-top">
                  <span className="admin-offer-type pack"><Layers size={15} /> PACK</span>
                  <span className={`admin-book-status ${pack.is_active ? 'available' : 'inactive'}`}>
                    {pack.is_active ? 'Actif' : 'Inactif'}
                  </span>
                </div>
                <h2>{pack.name}</h2>
                <p className="admin-offer-description">{pack.description || 'Aucune description.'}</p>
                <div className="admin-offer-price">{money(pack.fixed_price)}</div>
                <div className="admin-offer-books">
                  <strong>{pack.books.length} livre(s) inclus</strong>
                  {pack.books.map(book => (
                    <div key={book.id}>
                      <span>{book.title}</span>
                      <small>{money(book.selling_price)}</small>
                    </div>
                  ))}
                </div>
                <div className="admin-offer-dates">
                  {pack.starts_at ? `Début : ${new Date(pack.starts_at).toLocaleDateString('fr-FR')}` : 'Sans date de début'}
                  {' · '}
                  {pack.ends_at ? `Fin : ${new Date(pack.ends_at).toLocaleDateString('fr-FR')}` : 'Sans date de fin'}
                </div>
                <div className="admin-offer-actions">
                  <button type="button" onClick={() => openEditPack(pack)}><Pencil size={16} /> Modifier</button>
                  <button type="button" className="delete" onClick={() => void deletePack(pack)}><Trash2 size={16} /> Supprimer</button>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className="admin-offers-grid">
            {promotions.length === 0 ? (
              <div className="admin-books-empty admin-offers-empty">
                <Tag size={34} />
                <h3>Aucune promotion enregistrée</h3>
                <p>Créez une réduction en pourcentage sur un ou plusieurs livres.</p>
              </div>
            ) : promotions.map(promotion => (
              <article className="admin-offer-card" key={promotion.id}>
                <div className="admin-offer-card-top">
                  <span className="admin-offer-type promotion"><Tag size={15} /> PROMOTION</span>
                  <span className={`admin-book-status ${promotion.is_active ? 'available' : 'inactive'}`}>
                    {promotion.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <h2>{promotion.name}</h2>
                <p className="admin-offer-description">{promotion.description || 'Aucune description.'}</p>
                <div className="admin-promotion-discount">-{Number(promotion.discount_percentage)}%</div>
                <div className="admin-offer-books">
                  <strong>{promotion.books.length} livre(s) concerné(s)</strong>
                  {promotion.books.map(book => (
                    <div key={book.id}>
                      <span>{book.title}</span>
                      <small>
                        {money(Number(book.selling_price) * (1 - Number(promotion.discount_percentage) / 100))}
                      </small>
                    </div>
                  ))}
                </div>
                <div className="admin-offer-dates">
                  {promotion.starts_at ? `Début : ${new Date(promotion.starts_at).toLocaleDateString('fr-FR')}` : 'Sans date de début'}
                  {' · '}
                  {promotion.ends_at ? `Fin : ${new Date(promotion.ends_at).toLocaleDateString('fr-FR')}` : 'Sans date de fin'}
                </div>
                <div className="admin-offer-actions">
                  <button type="button" onClick={() => openEditPromotion(promotion)}><Pencil size={16} /> Modifier</button>
                  <button type="button" className="delete" onClick={() => void deletePromotion(promotion)}><Trash2 size={16} /> Supprimer</button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      {modalOpen && (
        <div className="admin-books-modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !saving) setModalOpen(false)
        }}>
          <section className="admin-books-modal admin-offer-modal" role="dialog" aria-modal="true">
            <header className="admin-books-modal-header">
              <div>
                <span className="admin-eyebrow">GESTION COMMERCIALE</span>
                <h2>
                  {activeTab === 'packs'
                    ? editingPack ? 'Modifier le pack' : 'Créer un pack'
                    : editingPromotion ? 'Modifier la promotion' : 'Créer une promotion'}
                </h2>
                <p>
                  {activeTab === 'packs'
                    ? 'Définissez les livres inclus et le prix global.'
                    : 'Définissez le pourcentage de réduction et les livres concernés.'}
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} disabled={saving} aria-label="Fermer">
                <X size={21} />
              </button>
            </header>

            {activeTab === 'packs' ? (
              <form onSubmit={handlePackSubmit}>
                {formError && <div className="admin-books-error admin-books-form-error">{formError}</div>}
                <div className="admin-books-form-grid">
                  <label className="full">Nom du pack *
                    <input required maxLength={255} value={packForm.name}
                      onChange={e => updatePackField('name', e.target.value)} />
                  </label>
                  <label className="full">Description
                    <textarea rows={3} value={packForm.description}
                      onChange={e => updatePackField('description', e.target.value)} />
                  </label>
                  <label>Prix unique du pack (FCFA) *
                    <input required type="number" min="0" step="0.01" value={packForm.fixed_price}
                      onChange={e => updatePackField('fixed_price', e.target.value)} />
                  </label>
                  <label className="admin-offer-checkbox">
                    <input type="checkbox" checked={packForm.is_active}
                      onChange={e => updatePackField('is_active', e.target.checked)} />
                    Pack actif
                  </label>
                  <label>Date et heure de début
                    <input type="datetime-local" value={packForm.starts_at}
                      onChange={e => updatePackField('starts_at', e.target.value)} />
                  </label>
                  <label>Date et heure de fin
                    <input type="datetime-local" value={packForm.ends_at}
                      onChange={e => updatePackField('ends_at', e.target.value)} />
                  </label>
                  <div className="admin-offer-items full">
                    <div className="admin-offer-items-heading">
                      <strong>Livres inclus dans le pack *</strong>
                      <button type="button" onClick={addPackItem}><Plus size={16} /> Ajouter un livre</button>
                    </div>
                    {packForm.items.map((item, index) => (
                      <div className="admin-offer-item-row" key={index}>
                        <select required value={item.book_id}
                          onChange={e => updatePackItem(index, 'book_id', e.target.value)}>
                          <option value="">Sélectionner un livre</option>
                          {books.map(book => (
                            <option key={book.id} value={book.id}>{book.title} — {book.author}</option>
                          ))}
                        </select>
                        <input aria-label="Quantité" type="number" min="1" max="50" required
                          value={item.quantity}
                          onChange={e => updatePackItem(index, 'quantity', e.target.value)} />
                        <button type="button" onClick={() => removePackItem(index)}
                          disabled={packForm.items.length === 1} aria-label="Retirer ce livre">
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <footer className="admin-books-modal-footer">
                  <button type="button" className="admin-books-cancel" onClick={() => setModalOpen(false)} disabled={saving}>Annuler</button>
                  <button type="submit" className="admin-books-save" disabled={saving}>
                    {saving ? 'Enregistrement...' : editingPack ? 'Enregistrer les modifications' : 'Créer le pack'}
                  </button>
                </footer>
              </form>
            ) : (
              <form onSubmit={handlePromotionSubmit}>
                {formError && <div className="admin-books-error admin-books-form-error">{formError}</div>}
                <div className="admin-books-form-grid">
                  <label className="full">Nom de la promotion *
                    <input required maxLength={255} value={promotionForm.name}
                      onChange={e => updatePromotionField('name', e.target.value)} />
                  </label>
                  <label className="full">Description
                    <textarea rows={3} value={promotionForm.description}
                      onChange={e => updatePromotionField('description', e.target.value)} />
                  </label>
                  <label>Réduction (%) *
                    <input required type="number" min="0.01" max="100" step="0.01"
                      value={promotionForm.discount_percentage}
                      onChange={e => updatePromotionField('discount_percentage', e.target.value)} />
                  </label>
                  <label className="admin-offer-checkbox">
                    <input type="checkbox" checked={promotionForm.is_active}
                      onChange={e => updatePromotionField('is_active', e.target.checked)} />
                    Promotion active
                  </label>
                  <label>Date et heure de début
                    <input type="datetime-local" value={promotionForm.starts_at}
                      onChange={e => updatePromotionField('starts_at', e.target.value)} />
                  </label>
                  <label>Date et heure de fin
                    <input type="datetime-local" value={promotionForm.ends_at}
                      onChange={e => updatePromotionField('ends_at', e.target.value)} />
                  </label>
                  <div className="admin-offer-items full">
                    <div className="admin-offer-items-heading">
                      <strong>Livres concernés *</strong>
                      <span>{promotionForm.book_ids.length} sélectionné(s)</span>
                    </div>
                    <div className="admin-promotion-books">
                      {books.map(book => (
                        <label key={book.id}>
                          <input type="checkbox"
                            checked={promotionForm.book_ids.includes(String(book.id))}
                            onChange={e => updatePromotionField(
                              'book_ids',
                              e.target.checked
                                ? [...promotionForm.book_ids, String(book.id)]
                                : promotionForm.book_ids.filter(id => id !== String(book.id))
                            )} />
                          <span>{book.title}<small>{book.author}</small></span>
                          <strong>{money(book.selling_price)}</strong>
                        </label>
                      ))}
                      {books.length === 0 && <p>Aucun livre disponible. Ajoutez d'abord des livres au catalogue.</p>}
                    </div>
                  </div>
                </div>
                <footer className="admin-books-modal-footer">
                  <button type="button" className="admin-books-cancel" onClick={() => setModalOpen(false)} disabled={saving}>Annuler</button>
                  <button type="submit" className="admin-books-save"
                    disabled={saving || promotionForm.book_ids.length === 0}>
                    {saving ? 'Enregistrement...' : editingPromotion ? 'Enregistrer les modifications' : 'Créer la promotion'}
                  </button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  )
}