import {
  useCallback, useEffect, useState } from 'react'
import {
  useNavigate } from 'react-router-dom'
import {
  Layers, Wallet,
  LayoutDashboard, BookOpen, Package, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut,
  Search, Plus, RefreshCw, Pencil, Trash2, X,
  ChevronLeft, ChevronRight, Upload, Image as ImageIcon
} from 'lucide-react'
import {
  api } from '../lib/api'
import {
  useAuth } from '../lib/auth-context'
import type { Book, Category } from '../lib/catalog'
import './AdminBooksPage.css'

interface AdminBook extends Book {
  purchase_price: string | number
  status: 'available' | 'draft' | 'inactive'
  digital_file_path?: string | null
  digital_download_limit?: number | null
  digital_access_days?: number | null
}

interface Pagination {
  current_page: number
  last_page: number
  total: number
}

interface BookForm {
  category_id: string
  title: string
  author: string
  description: string
  purchase_price: string
  selling_price: string
  stock_quantity: string
  language: string
  publication_date: string
  status: 'available' | 'draft' | 'inactive'
  format: 'physical' | 'digital'
  digital_download_limit: string
  digital_access_days: string
}

const emptyForm: BookForm = {
  category_id: '',
  title: '',
  author: '',
  description: '',
  purchase_price: '',
  selling_price: '',
  stock_quantity: '0',
  language: 'Français',
  publication_date: '',
  status: 'available',
  format: 'physical',
  digital_download_limit: '5',
  digital_access_days: '30',
}

const money = (value: string | number) =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA'

const apiOrigin = (import.meta.env.VITE_API_URL as string).replace(/\/api\/?$/, '')

function coverUrl(path: string | null) {
  if (!path) return ''
  if (path.startsWith('http')) return path
  return `${apiOrigin}/storage/${path.replace(/^\/+/, '')}`
}

function errorMessage(error: any): string {
  const data = error?.response?.data
  if (data?.errors) {
    return Object.values(data.errors).flat().join('\n')
  }
  return data?.message || 'Une erreur est survenue. Vérifiez votre connexion et réessayez.'
}

export default function AdminBooksPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [books, setBooks] = useState<AdminBook[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    total: 0,
  })
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBook, setEditingBook] = useState<AdminBook | null>(null)
  const [form, setForm] = useState<BookForm>(emptyForm)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [digitalFile, setDigitalFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params: Record<string, string | number> = { page, per_page: 15 }
      if (search.trim()) params.search = search.trim()
      if (categoryFilter) params.category_id = categoryFilter
      if (statusFilter) params.status = statusFilter

      const [bookResponse, categoryResponse] = await Promise.all([
        api.get('/admin/books', { params }),
        api.get('/admin/categories', { params: { per_page: 100 } }),
      ])

      const result = bookResponse.data.data
      setBooks(result.data || [])
      setPagination({
        current_page: result.current_page || 1,
        last_page: result.last_page || 1,
        total: result.total || 0,
      })
      setCategories(categoryResponse.data.data.data || [])
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, categoryFilter, statusFilter])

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
    setEditingBook(null)
    setForm(emptyForm)
    setCoverFile(null)
    setDigitalFile(null)
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (book: AdminBook) => {
    setEditingBook(book)
    setForm({
      category_id: String(book.category?.id || ''),
      title: book.title || '',
      author: book.author || '',
      description: book.description || '',
      purchase_price: String(book.purchase_price ?? ''),
      selling_price: String(book.selling_price ?? ''),
      stock_quantity: String(book.stock_quantity ?? 0),
      language: book.language || 'Français',
      publication_date: book.publication_date?.slice(0, 10) || '',
      status: book.status || 'available',
      format: book.format || 'physical',
      digital_download_limit: String(book.digital_download_limit ?? 5),
      digital_access_days: String(book.digital_access_days ?? 30),
    })
    setCoverFile(null)
    setDigitalFile(null)
    setFormError('')
    setModalOpen(true)
  }

  const updateField = (field: keyof BookForm, value: string) => {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const data = new FormData()

      Object.entries(form).forEach(([key, value]) => {
        data.append(key, value)
      })

      if (coverFile) data.append('cover_image', coverFile)
      if (digitalFile) data.append('digital_file', digitalFile)

      if (editingBook) {
        data.append('_method', 'PUT')
        await api.post(`/admin/books/${editingBook.id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      } else {
        await api.post('/admin/books', data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      }

      setModalOpen(false)
      setNotice(editingBook ? 'Livre modifié avec succès.' : 'Livre ajouté avec succès.')
      await loadData()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (book: AdminBook) => {
    const confirmed = window.confirm(
      `Voulez-vous vraiment retirer « ${book.title} » du catalogue ?`
    )
    if (!confirmed) return

    setError('')
    try {
      await api.delete(`/admin/books/${book.id}`)
      setNotice('Livre retiré du catalogue. Son historique est conservé.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const menuItems = [
    { label: 'Tableau de bord', icon: LayoutDashboard, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des livres', icon: BookOpen, active: true, action: () => undefined },
    { label: 'Packs et promotions', icon: Layers, action: () => navigate('/admin/packs-promotions') },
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
              <button
                type="button"
                key={item.label}
                className={`nav-item${item.active ? ' active' : ''}`}
                onClick={item.action}
              >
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
            <h1>Gestion des livres</h1>
            <p>Ajoutez, consultez et gérez les livres de votre bibliothèque.</p>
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

        <section className="admin-books-toolbar">
          <div className="admin-books-search">
            <Search size={19} />
            <input
              value={search}
              onChange={event => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Rechercher un titre ou un auteur..."
              aria-label="Rechercher un livre"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={event => {
              setCategoryFilter(event.target.value)
              setPage(1)
            }}
            aria-label="Filtrer par catégorie"
          >
            <option value="">Toutes les catégories</option>
            {categories.map(category => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={event => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
            aria-label="Filtrer par statut"
          >
            <option value="">Tous les statuts</option>
            <option value="available">Disponible</option>
            <option value="draft">Brouillon</option>
            <option value="inactive">Inactif</option>
          </select>

          <button className="admin-books-add" onClick={openCreate}>
            <Plus size={19} />
            Ajouter un livre
          </button>
        </section>

        <section className="admin-books-table-card">
          <div className="admin-books-table-heading">
            <div>
              <h2>Catalogue des livres</h2>
              <p>{pagination.total} livre(s) enregistré(s)</p>
            </div>
          </div>

          {loading ? (
            <div className="admin-books-empty">
              <RefreshCw className="admin-spinning" size={25} />
              <p>Chargement des livres...</p>
            </div>
          ) : books.length === 0 ? (
            <div className="admin-books-empty">
              <BookOpen size={34} />
              <h3>Aucun livre trouvé</h3>
              <p>Ajoutez un livre ou modifiez vos critères de recherche.</p>
            </div>
          ) : (
            <div className="admin-books-table-wrap">
              <table className="admin-books-table">
                <thead>
                  <tr>
                    <th>Livre</th>
                    <th>Catégorie</th>
                    <th>Format</th>
                    <th>Prix de vente</th>
                    <th>Stock</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {books.map(book => (
                    <tr key={book.id}>
                      <td>
                        <div className="admin-book-identity">
                          {book.cover_image ? (
                            <img src={coverUrl(book.cover_image)} alt="" />
                          ) : (
                            <div className="admin-book-placeholder"><BookOpen size={22} /></div>
                          )}
                          <div>
                            <strong>{book.title}</strong>
                            <span>{book.author}</span>
                          </div>
                        </div>
                      </td>
                      <td>{book.category?.name || 'Non classé'}</td>
                      <td>
                        <span className={`admin-book-format ${book.format}`}>
                          {book.format === 'digital' ? 'Numérique' : 'Physique'}
                        </span>
                      </td>
                      <td className="admin-book-price">{money(book.selling_price)}</td>
                      <td>
                        <span className={book.stock_quantity <= 0 ? 'stock-empty' : book.stock_quantity <= 5 ? 'stock-low' : 'stock-ok'}>
                          {book.stock_quantity}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-book-status ${book.status}`}>
                          {book.status === 'available' ? 'Disponible' : book.status === 'draft' ? 'Brouillon' : 'Inactif'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-book-actions">
                          <button type="button" title="Modifier" onClick={() => openEdit(book)}>
                            <Pencil size={17} />
                          </button>
                          <button type="button" title="Supprimer" className="delete" onClick={() => void handleDelete(book)}>
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="admin-books-pagination">
            <span>Page {pagination.current_page} sur {pagination.last_page}</span>
            <div>
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage(current => Math.max(1, current - 1))}
                aria-label="Page précédente"
              >
                <ChevronLeft size={19} />
              </button>
              <button
                type="button"
                disabled={page >= pagination.last_page || loading}
                onClick={() => setPage(current => Math.min(pagination.last_page, current + 1))}
                aria-label="Page suivante"
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
        </section>
      </main>

      {modalOpen && (
        <div className="admin-books-modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !saving) setModalOpen(false)
        }}>
          <section className="admin-books-modal" role="dialog" aria-modal="true" aria-labelledby="book-modal-title">
            <header className="admin-books-modal-header">
              <div>
                <span className="admin-eyebrow">CATALOGUE</span>
                <h2 id="book-modal-title">{editingBook ? 'Modifier le livre' : 'Ajouter un livre'}</h2>
                <p>Renseignez les informations du livre.</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} disabled={saving} aria-label="Fermer">
                <X size={21} />
              </button>
            </header>

            <form onSubmit={handleSubmit}>
              {formError && <div className="admin-books-error admin-books-form-error">{formError}</div>}

              <div className="admin-books-form-grid">
                <label className="full">
                  Titre du livre *
                  <input required maxLength={255} value={form.title} onChange={e => updateField('title', e.target.value)} />
                </label>

                <label>
                  Auteur *
                  <input required maxLength={255} value={form.author} onChange={e => updateField('author', e.target.value)} />
                </label>

                <label>
                  Catégorie *
                  <select required value={form.category_id} onChange={e => updateField('category_id', e.target.value)}>
                    <option value="">Sélectionner une catégorie</option>
                    {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>


                <label>
                  Prix d'achat (FCFA) *
                  <input required type="number" min="0" step="0.01" value={form.purchase_price} onChange={e => updateField('purchase_price', e.target.value)} />
                </label>

                <label>
                  Prix de vente (FCFA) *
                  <input required type="number" min="0" step="0.01" value={form.selling_price} onChange={e => updateField('selling_price', e.target.value)} />
                </label>

                <label>
                  Quantité en stock *
                  <input required type="number" min="0" step="1" value={form.stock_quantity} onChange={e => updateField('stock_quantity', e.target.value)} />
                </label>

                <label>
                  Langue *
                  <input required maxLength={50} value={form.language} onChange={e => updateField('language', e.target.value)} />
                </label>

                <label>
                  Date de publication
                  <input type="date" value={form.publication_date} onChange={e => updateField('publication_date', e.target.value)} />
                </label>

                <label>
                  Format *
                  <select value={form.format} onChange={e => updateField('format', e.target.value)}>
                    <option value="physical">Livre physique</option>
                    <option value="digital">Livre numérique (PDF / EPUB)</option>
                  </select>
                </label>

                <label>
                  Statut *
                  <select value={form.status} onChange={e => updateField('status', e.target.value)}>
                    <option value="available">Disponible</option>
                    <option value="draft">Brouillon</option>
                    <option value="inactive">Inactif</option>
                  </select>
                </label>

                <label className="full">
                  Description
                  <textarea rows={4} value={form.description} onChange={e => updateField('description', e.target.value)} />
                </label>

                <label className="admin-books-file-label">
                  <span><ImageIcon size={18} /> Couverture du livre</span>
                  <input type="file" accept="image/*" onChange={e => setCoverFile(e.target.files?.[0] || null)} />
                  <small>{coverFile?.name || (editingBook?.cover_image ? 'Une couverture est déjà enregistrée' : 'PNG, JPG ou WebP — 4 Mo maximum')}</small>
                </label>

                {form.format === 'digital' && (
                  <>
                    <label className="admin-books-file-label full">
                      <span><Upload size={18} /> Fichier numérique PDF ou EPUB *</span>
                      <input type="file" accept=".pdf,.epub,application/pdf" required={!editingBook?.digital_file_path} onChange={e => setDigitalFile(e.target.files?.[0] || null)} />
                      <small>{digitalFile?.name || (editingBook?.digital_file_path ? 'Un fichier numérique est déjà enregistré. Sélectionnez un nouveau fichier pour le remplacer.' : 'PDF ou EPUB — 30 Mo maximum')}</small>
                    </label>

                    <label>
                      Nombre maximal de téléchargements
                      <input type="number" min="1" max="100" value={form.digital_download_limit} onChange={e => updateField('digital_download_limit', e.target.value)} />
                    </label>

                    <label>
                      Durée d'accès (jours)
                      <input type="number" min="1" value={form.digital_access_days} onChange={e => updateField('digital_access_days', e.target.value)} />
                    </label>
                  </>
                )}
              </div>

              <footer className="admin-books-modal-footer">
                <button type="button" className="admin-books-cancel" onClick={() => setModalOpen(false)} disabled={saving}>
                  Annuler
                </button>
                <button type="submit" className="admin-books-save" disabled={saving}>
                  {saving ? 'Enregistrement...' : editingBook ? 'Enregistrer les modifications' : 'Ajouter le livre'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
