import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BookOpen, Package, Layers, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut, Search,
  RefreshCw, Eye, Truck, CheckCircle2, Clock, Download, History, Wallet
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import './AdminBooksPage.css'
import './AdminOrdersPage.css'

interface OrderHistory {
  id: number
  action: string
  description?: string
  old_values?: Record<string, unknown> | null
  new_values?: Record<string, unknown> | null
  created_at: string
  administrator?: string | null
  administrator_email?: string | null
}

interface Order {
  id: number
  order_number: string
  total_amount: string | number
  currency: string
  status: string
  payment_status: string
  delivery_method: string
  recipient_name: string
  recipient_phone: string
  delivery_city?: string
  delivery_address?: string
  tracking_number?: string
  created_at: string
  user?: { name: string; email: string }
  items?: Array<{ title: string; quantity: number }>
  pack_items?: Array<{ pack_name: string; quantity: number }>
}

const statusLabels: Record<string, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  preparing: 'En préparation',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
}

const paymentLabels: Record<string, string> = {
  paid: 'Payé',
  unpaid: 'Non payé',
  pending: 'En attente',
  failed: 'Échec',
  refunded: 'Remboursé',
}

export default function AdminOrdersPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState<Order | null>(null)
  const [saving, setSaving] = useState<number | null>(null)
  const [invoiceLoading, setInvoiceLoading] = useState<number | null>(null)
  const [history, setHistory] = useState<OrderHistory[]>([])
  const [historyOrderId, setHistoryOrderId] = useState<number | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/admin/orders')
      setOrders(response.data.data || [])
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible de charger les commandes.')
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
    if (!['admin', 'gestionnaire_commandes'].includes(user.role)) {
      navigate('/', { replace: true })
      return
    }
    void loadOrders()
  }, [authLoading, user, navigate, loadOrders])

  const updateStatus = async (order: Order, status: string) => {
    let tracking_number = order.tracking_number || ''
    if (status === 'shipped') {
      tracking_number = window.prompt('Numéro de suivi du colis :', tracking_number) || ''
      if (!tracking_number.trim()) return
    }

    setSaving(order.id)
    setError('')
    setNotice('')
    try {
      await api.put(`/admin/orders/${order.id}`, {
        status,
        ...(status === 'shipped' ? { tracking_number } : {}),
      })
      setNotice(`Commande ${order.order_number} mise à jour.`)
      setSelected(null)
      await loadOrders()
    } catch (err: any) {
      setError(err?.response?.data?.message || Object.values(err?.response?.data?.errors || {}).flat().join(' ') || 'La mise à jour a échoué.')
    } finally {
      setSaving(null)
    }
  }

  const downloadInvoice = async (order: Order) => {
    setInvoiceLoading(order.id)
    setError('')
    try {
      const response = await api.get(`/admin/orders/${order.id}/invoice`, {
        responseType: 'blob',
      })

      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: 'application/pdf' })
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `facture-${order.order_number}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setNotice(`Facture ${order.order_number} téléchargée.`)
    } catch {
      setError('Impossible de télécharger la facture.')
    } finally {
      setInvoiceLoading(null)
    }
  }
  const loadOrderHistory = async (orderId: number) => {
    setHistoryOrderId(orderId)
    setHistory([])
    setHistoryLoading(true)
    try {
      const response = await api.get(`/admin/orders/${orderId}/history`)
      setHistory(response.data.data || [])
    } catch {
      setError("Impossible de charger l'historique de cette commande.")
    } finally {
      setHistoryLoading(false)
    }
  }
  const filtered = orders.filter(order => {
    const term = search.toLocaleLowerCase('fr')
    const matches = !term ||
      order.order_number?.toLowerCase().includes(term) ||
      order.recipient_name?.toLowerCase().includes(term) ||
      order.user?.email?.toLowerCase().includes(term)
    return matches && (filter === 'all' || order.status === filter)
  })

  const handleLogout = async () => {
    await logout()
    navigate('/admin/connexion', { replace: true })
  }

  const menuItems = [
    { label: 'Tableau de bord', icon: LayoutDashboard, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des livres', icon: BookOpen, action: () => navigate('/admin/livres') },
    { label: 'Packs et promotions', icon: Layers, action: () => navigate('/admin/packs-promotions') },
    { label: 'Gestion des stocks', icon: Package, action: () => navigate('/admin/stocks') },
    { label: 'Gestion des commandes', icon: ClipboardList, active: true, action: () => undefined },
    { label: 'Gestion des remboursements', icon: Wallet, action: () => navigate('/admin/remboursements') },
    { label: 'Gestion des ventes', icon: ChartNoAxesCombined, action: () => navigate('/admin/dashboard') },
    { label: 'Gestion des clients', icon: Users, action: () => navigate('/admin/dashboard') },
    { label: 'Statistiques', icon: ChartNoAxesCombined, action: () => navigate('/admin/dashboard') },
    { label: 'Paramètres', icon: Settings, action: () => navigate('/admin/dashboard') },
  ]

  if (authLoading || !user) return null

  return (
    <div className="dashboard-shell admin-books-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" />
          <div><strong>WORD CONQUEST</strong><span>LIBRARY ADMIN</span></div>
        </div>
        <nav className="sidebar-nav">
          {menuItems.map(item => {
            const Icon = item.icon
            return (
              <button type="button" key={item.label} className={`nav-item${item.active ? ' active' : ''}`} onClick={item.action}>
                <Icon className="nav-icon" size={19} /><span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <button className="nav-item logout" onClick={() => void handleLogout()}>
          <LogOut className="nav-icon" size={19} /><span>Déconnexion</span>
        </button>
      </aside>

      <main className="main-content admin-books-main admin-orders-main">
        <header className="admin-page-header">
          <div>
            <span className="admin-eyebrow">WORD CONQUEST LIBRARY</span>
            <h1>Gestion des commandes</h1>
            <p>Consultez les commandes, vérifiez les paiements et suivez leur traitement.</p>
          </div>
          <button className="admin-refresh" onClick={() => void loadOrders()} disabled={loading}>
            <RefreshCw size={17} /> Actualiser
          </button>
        </header>

        {notice && <div className="admin-books-notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {error && <div className="admin-books-error">{error}<button onClick={() => setError('')}>×</button></div>}

        <section className="admin-orders-summary">
          <article><Clock /><span>Total commandes</span><strong>{orders.length}</strong></article>
          <article><Clock /><span>En attente</span><strong>{orders.filter(o => o.status === 'pending').length}</strong></article>
          <article><Truck /><span>En traitement</span><strong>{orders.filter(o => ['confirmed', 'preparing', 'shipped'].includes(o.status)).length}</strong></article>
          <article><CheckCircle2 /><span>Livrées</span><strong>{orders.filter(o => o.status === 'delivered').length}</strong></article>
        </section>

        <section className="admin-books-toolbar">
          <div className="admin-books-search">
            <Search size={19} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une commande ou un client..." />
          </div>
          <select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Tous les statuts</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </section>

        <section className="admin-books-table-card">
          <div className="admin-books-table-heading">
            <h2>Liste des commandes</h2>
            <p>{filtered.length} commande(s)</p>
          </div>
          <div className="admin-books-table-wrap">
            <table className="admin-books-table admin-orders-table">
              <thead>
                <tr><th>Commande</th><th>Client</th><th>Date</th><th>Montant</th><th>Paiement</th><th>Statut</th><th>Détails</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="admin-orders-empty">Chargement...</td></tr> :
                  filtered.length === 0 ? <tr><td colSpan={7} className="admin-orders-empty">Aucune commande trouvée.</td></tr> :
                  filtered.map(order => (
                    <tr key={order.id}>
                      <td><strong>{order.order_number}</strong></td>
                      <td>{order.recipient_name || order.user?.name || 'Client'}<small>{order.user?.email}</small></td>
                      <td>{new Date(order.created_at).toLocaleDateString('fr-FR')}</td>
                      <td><strong>{Number(order.total_amount).toLocaleString('fr-FR')} {order.currency || 'XAF'}</strong></td>
                      <td><span className={`admin-order-badge ${order.payment_status}`}>{paymentLabels[order.payment_status] || order.payment_status}</span></td>
                      <td><span className={`admin-order-badge ${order.status}`}>{statusLabels[order.status] || order.status}</span></td>
                      <td><button className="admin-order-detail" onClick={() => setSelected(order)}><Eye size={16} /> Voir</button></td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </section>

        {selected && (
          <div className="admin-order-overlay" onClick={() => setSelected(null)}>
            <section className="admin-order-modal" onClick={e => e.stopPropagation()}>
              <button className="admin-order-close" onClick={() => setSelected(null)}>×</button>
              <h2>Commande {selected.order_number}</h2>
              <p><strong>Client :</strong> {selected.recipient_name} — {selected.recipient_phone}</p>
              <p><strong>Adresse :</strong> {selected.delivery_address || 'Retrait'} {selected.delivery_city || ''}</p>
              <p><strong>Livraison :</strong> {selected.delivery_method === 'delivery' ? 'Livraison' : 'Retrait'}</p>
              <p><strong>Paiement :</strong> {paymentLabels[selected.payment_status] || selected.payment_status}</p>
              <p><strong>Montant :</strong> {Number(selected.total_amount).toLocaleString('fr-FR')} {selected.currency || 'XAF'}</p>
              <h3>Articles</h3>
              {(selected.items || []).map((item, i) => <p key={i}>{item.title} × {item.quantity}</p>)}
              {(selected.pack_items || []).map((item, i) => <p key={`p${i}`}>{item.pack_name} × {item.quantity}</p>)}
              {selected.tracking_number && <p><strong>Suivi :</strong> {selected.tracking_number}</p>}
              <h3>Historique de la commande</h3>
              <button
                type="button"
                className="admin-order-detail"
                onClick={() => void loadOrderHistory(selected.id)}
                disabled={historyLoading}
              >
                <History size={16} />
                {historyLoading ? 'Chargement...' : "Afficher l'historique"}
              </button>

              {historyOrderId === selected.id && (
                <div style={{ marginTop: 14 }}>
                  {historyLoading ? <p>Chargement de l'historique...</p> :
                    history.length === 0 ? <p>Aucune modification enregistrée.</p> :
                    history.map(entry => (
                      <article key={entry.id} style={{
                        padding: 12,
                        marginBottom: 10,
                        border: '1px solid #e2e8e3',
                        borderRadius: 8
                      }}>
                        <strong>{entry.description || entry.action}</strong>
                        <p style={{ margin: '6px 0' }}>
                          Administrateur : {entry.administrator || 'Compte supprimé'}
                          {entry.administrator_email ? ` (${entry.administrator_email})` : ''}
                        </p>
                        <small>{new Date(entry.created_at).toLocaleString('fr-FR')}</small>
                        {(entry.old_values || entry.new_values) && (
                          <details style={{ marginTop: 8 }}>
                            <summary>Voir les valeurs avant / après</summary>
                            {entry.old_values && (
                              <p><strong>Avant :</strong> <code>{JSON.stringify(entry.old_values)}</code></p>
                            )}
                            {entry.new_values && (
                              <p><strong>Après :</strong> <code>{JSON.stringify(entry.new_values)}</code></p>
                            )}
                          </details>
                        )}
                      </article>
                    ))
                  }
                </div>
              )}

              <h3>Actions</h3>
              <button
                type="button"
                className="admin-order-detail"
                onClick={() => void downloadInvoice(selected)}
                disabled={invoiceLoading === selected.id}
              >
                <Download size={16} />
                {invoiceLoading === selected.id ? 'Génération...' : 'Télécharger la facture PDF'}
              </button>
              <div className="admin-order-actions">
                {selected.payment_status !== 'paid' ? <p>Traitement disponible après confirmation du paiement.</p> : (
                  <>
                    {selected.status === 'pending' && <button onClick={() => void updateStatus(selected, 'confirmed')} disabled={saving === selected.id}>Confirmer</button>}
                    {selected.status === 'confirmed' && <button onClick={() => void updateStatus(selected, 'preparing')} disabled={saving === selected.id}>Préparer</button>}
                    {selected.status === 'preparing' && selected.delivery_method === 'delivery' && <button onClick={() => void updateStatus(selected, 'shipped')} disabled={saving === selected.id}>Expédier</button>}
                    {selected.status === 'preparing' && selected.delivery_method !== 'delivery' && <button onClick={() => void updateStatus(selected, 'delivered')} disabled={saving === selected.id}>Marquer livrée</button>}
                    {selected.status === 'shipped' && <button onClick={() => void updateStatus(selected, 'delivered')} disabled={saving === selected.id}>Marquer livrée</button>}
                    {!['delivered', 'cancelled', 'shipped'].includes(selected.status) && <button className="danger" onClick={() => void updateStatus(selected, 'cancelled')} disabled={saving === selected.id}>Annuler</button>}
                  </>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
