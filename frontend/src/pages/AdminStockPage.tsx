import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BookOpen, Package, Layers, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut, Search,
  RefreshCw, AlertTriangle, CheckCircle2, XCircle, Image as ImageIcon,
  Save, Wallet
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import type { Book } from '../lib/catalog'
import './AdminBooksPage.css'
import './AdminStockPage.css'

interface StockBook extends Book {
  status?: 'available' | 'draft' | 'inactive'
}

type StockFilter = 'all' | 'available' | 'low' | 'empty'

const apiOrigin = (import.meta.env.VITE_API_URL as string).replace(/\/api\/?$/, '')

function coverUrl(path: string | null) {
  if (!path) return ''
  if (path.startsWith('http')) return path
  return `${apiOrigin}/storage/${path.replace(/^\/+/, '')}`
}

function errorMessage(error: any): string {
  const data = error?.response?.data
  if (data?.errors) return Object.values(data.errors).flat().join('\n')
  return data?.message || 'Une erreur est survenue. Vérifiez votre connexion et réessayez.'
}

export default function AdminStockPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [books, setBooks] = useState<StockBook[]>([])
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StockFilter>('all')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadBooks = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const firstResponse = await api.get('/admin/books', {
        params: { page: 1 },
      })

      const firstPage = firstResponse.data.data
      const allBooks: StockBook[] = firstPage.data || []
      const lastPage = Number(firstPage.last_page || 1)

      if (lastPage > 1) {
        const remainingPages = await Promise.all(
          Array.from({ length: lastPage - 1 }, (_, index) =>
            api.get('/admin/books', { params: { page: index + 2 } })
          )
        )

        remainingPages.forEach(response => {
          allBooks.push(...(response.data.data.data || []))
        })
      }

      setBooks(allBooks)
      setDrafts({})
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

    void loadBooks()
  }, [authLoading, user, navigate, loadBooks])

  const stats = useMemo(() => ({
    total: books.length,
    available: books.filter(book => book.stock_quantity > 5).length,
    low: books.filter(book => book.stock_quantity > 0 && book.stock_quantity <= 5).length,
    empty: books.filter(book => book.stock_quantity <= 0).length,
  }), [books])

  const filteredBooks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr')

    return books.filter(book => {
      const matchesSearch =
        !term ||
        book.title.toLocaleLowerCase('fr').includes(term) ||
        book.author.toLocaleLowerCase('fr').includes(term)

      const quantity = Number(book.stock_quantity || 0)

      const matchesFilter =
        filter === 'all' ||
        (filter === 'available' && quantity > 5) ||
        (filter === 'low' && quantity > 0 && quantity <= 5) ||
        (filter === 'empty' && quantity <= 0)

      return matchesSearch && matchesFilter
    })
  }, [books, search, filter])

  const handleSave = async (book: StockBook) => {
    const value = drafts[book.id] ?? String(book.stock_quantity)
    const quantity = Number(value)

    if (!Number.isInteger(quantity) || quantity < 0) {
      setError('La quantité doit être un nombre entier supérieur ou égal à zéro.')
      return
    }

    if (quantity === Number(book.stock_quantity)) return

    setSavingId(book.id)
    setError('')
    setNotice('')

    try {
      const data = new FormData()
      data.append('_method', 'PUT')
      data.append('stock_quantity', String(quantity))

      await api.post(`/admin/books/${book.id}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setBooks(previous =>
        previous.map(item =>
          item.id === book.id
            ? { ...item, stock_quantity: quantity }
            : item
        )
      )

      setDrafts(previous => {
        const next = { ...previous }
        delete next[book.id]
        return next
      })

      setNotice(`Stock de « ${book.title} » mis à jour avec succès.`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSavingId(null)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/admin/connexion', { replace: true })
  }

  const menuItems = [
    { label: 'Tableau de bord', icon: LayoutDashboard, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des livres', icon: BookOpen, action: () => navigate('/admin/livres') },
    { label: 'Packs et promotions', icon: Layers, action: () => navigate('/admin/packs-promotions') },
    { label: 'Gestion des stocks', icon: Package, active: true, action: () => undefined },
    { label: 'Gestion des commandes', icon: ClipboardList, action: () => navigate('/admin/commandes') },
    { label: 'Gestion des remboursements', icon: Wallet, action: () => navigate('/admin/remboursements') },
    { label: 'Gestion des ventes', icon: ChartNoAxesCombined, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des clients', icon: Users, action: () => navigate('/admin/dashboard') },
    { label: 'Statistiques', icon: ChartNoAxesCombined, action: () => navigate('/admin/dashboard') },
    { label: 'Paramètres', icon: Settings, action: () => navigate('/admin/dashboard') },
  ]

  if (authLoading || !user) return null

  return (
    <div className="dashboard-shell admin-books-shell admin-stock-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          <div>
            <strong>WORD CONQUEST</strong>
            <span>LIBRARY ADMIN</span>
          </div>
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

        <button className="nav-item logout" onClick={() => void handleLogout()}>
          <LogOut className="nav-icon" size={19} />
          <span>Déconnexion</span>
        </button>
      </aside>

      <main className="main-content admin-books-main admin-stock-main">
        <header className="admin-page-header">
          <div>
            <span className="admin-eyebrow">WORD CONQUEST LIBRARY</span>
            <h1>Gestion des stocks</h1>
            <p>Suivez les quantités disponibles et actualisez les stocks de vos livres.</p>
          </div>

          <button
            className="admin-refresh"
            onClick={() => void loadBooks()}
            disabled={loading}
          >
            <RefreshCw size={17} className={loading ? 'admin-spinning' : ''} />
            Actualiser
          </button>
        </header>

        {notice && (
          <div className="admin-books-notice">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>×</button>
          </div>
        )}

        {error && (
          <div className="admin-books-error">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}>×</button>
          </div>
        )}

        <section className="admin-stock-stats">
          <article className="admin-stock-stat">
            <div className="admin-stock-stat-icon total"><BookOpen size={21} /></div>
            <div><span>Références</span><strong>{stats.total}</strong></div>
          </article>

          <article className="admin-stock-stat">
            <div className="admin-stock-stat-icon available"><CheckCircle2 size={21} /></div>
            <div><span>Stock suffisant</span><strong>{stats.available}</strong></div>
          </article>

          <article className="admin-stock-stat">
            <div className="admin-stock-stat-icon low"><AlertTriangle size={21} /></div>
            <div><span>Stock faible</span><strong>{stats.low}</strong></div>
          </article>

          <article className="admin-stock-stat">
            <div className="admin-stock-stat-icon empty"><XCircle size={21} /></div>
            <div><span>Rupture de stock</span><strong>{stats.empty}</strong></div>
          </article>
        </section>

        <section className="admin-books-toolbar admin-stock-toolbar">
          <div className="admin-books-search">
            <Search size={19} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Rechercher un titre ou un auteur..."
              aria-label="Rechercher un livre"
            />
          </div>

          <select
            value={filter}
            onChange={event => setFilter(event.target.value as StockFilter)}
            aria-label="Filtrer les stocks"
          >
            <option value="all">Tous les stocks</option>
            <option value="available">Stock suffisant</option>
            <option value="low">Stock faible (1 à 5)</option>
            <option value="empty">Rupture de stock</option>
          </select>
        </section>

        <section className="admin-books-table-card">
          <div className="admin-books-table-heading">
            <div>
              <h2>Inventaire des livres</h2>
              <p>{filteredBooks.length} livre(s) correspondant aux critères sélectionnés.</p>
            </div>
          </div>

          <div className="admin-books-table-wrap">
            <table className="admin-books-table admin-stock-table">
              <thead>
                <tr>
                  <th>Livre</th>
                  <th>Catégorie</th>
                  <th>Quantité disponible</th>
                  <th>État du stock</th>
                  <th>Enregistrer</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="admin-stock-empty-state">Chargement des stocks...</td></tr>
                ) : filteredBooks.length === 0 ? (
                  <tr><td colSpan={5} className="admin-stock-empty-state">Aucun livre trouvé.</td></tr>
                ) : filteredBooks.map(book => {
                  const quantity = Number(book.stock_quantity || 0)
                  const draft = drafts[book.id] ?? String(quantity)
                  const changed = Number(draft) !== quantity
                  const statusClass = quantity <= 0 ? 'empty' : quantity <= 5 ? 'low' : 'available'
                  const statusLabel = quantity <= 0 ? 'Épuisé' : quantity <= 5 ? 'Stock faible' : 'Suffisant'

                  return (
                    <tr key={book.id}>
                      <td>
                        <div className="admin-book-identity">
                          {book.cover_image ? (
                            <img src={coverUrl(book.cover_image)} alt="" />
                          ) : (
                            <div className="admin-book-placeholder"><ImageIcon size={20} /></div>
                          )}
                          <div>
                            <strong>{book.title}</strong>
                            <span>{book.author}</span>
                            <small>{book.format === 'digital' ? 'Livre numérique' : 'Livre physique'}</small>
                          </div>
                        </div>
                      </td>

                      <td>{book.category?.name || 'Non classé'}</td>

                      <td>
                        <input
                          className="admin-stock-quantity"
                          type="number"
                          min="0"
                          step="1"
                          value={draft}
                          onChange={event =>
                            setDrafts(previous => ({
                              ...previous,
                              [book.id]: event.target.value,
                            }))
                          }
                          aria-label={`Quantité en stock de ${book.title}`}
                        />
                      </td>

                      <td>
                        <span className={`admin-stock-badge ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="admin-stock-save"
                          disabled={!changed || savingId === book.id}
                          onClick={() => void handleSave(book)}
                        >
                          <Save size={16} />
                          {savingId === book.id ? 'Enregistrement...' : 'Enregistrer'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}