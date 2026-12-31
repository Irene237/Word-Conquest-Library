import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BookOpen, Package, Layers, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut, RefreshCw,
  Search, Eye, CheckCircle2, XCircle, Clock, Download, Wallet
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import './AdminBooksPage.css'
import './AdminOrdersPage.css'
import './AdminRefundsPage.css'

interface Refund {
  id: number
  amount: string | number
  reason: string
  admin_note?: string | null
  status: string
  provider_reference?: string | null
  evidence_path?: string | null
  created_at: string
  refunded_at?: string | null
  user?: { name: string; email: string }
  order?: { order_number: string; currency: string; total_amount: number }
  payment?: { provider: string; transaction_id: string; amount: number; currency: string }
  reviewer?: { name: string }
}

const labels: Record<string, string> = {
  pending: 'En attente',
  approved: 'Approuvé',
  rejected: 'Rejeté',
  processing: 'En traitement',
  refunded: 'Remboursé',
  failed: 'Échec',
}

export default function AdminRefundsPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState<Refund | null>(null)
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved')
  const [adminNote, setAdminNote] = useState('')
  const [reference, setReference] = useState('')
  const [evidence, setEvidence] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const loadRefunds = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/admin/refunds')
      setRefunds(response.data.data || [])
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible de charger les remboursements.')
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
    void loadRefunds()
  }, [authLoading, user, navigate, loadRefunds])

  const reviewRefund = async () => {
    if (!selected || !adminNote.trim()) {
      setError('Une note administrative est obligatoire.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api.patch(`/admin/refunds/${selected.id}/review`, {
        decision,
        admin_note: adminNote,
      })
      setNotice('Décision enregistrée.')
      setSelected(null)
      setAdminNote('')
      await loadRefunds()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible de traiter cette demande.')
    } finally {
      setSaving(false)
    }
  }

  const completeRefund = async () => {
    if (!selected || !reference.trim() || !evidence) {
      setError('La référence du remboursement et le justificatif sont obligatoires.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const form = new FormData()
      form.append('_method', 'PATCH')
      form.append('provider_reference', reference)
      form.append('evidence', evidence)
      if (adminNote.trim()) form.append('admin_note', adminNote)
      await api.post(`/admin/refunds/${selected.id}/complete`, form)
      setNotice('Remboursement enregistré comme effectué.')
      setSelected(null)
      setReference('')
      setEvidence(null)
      setAdminNote('')
      await loadRefunds()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible de confirmer le remboursement.')
    } finally {
      setSaving(false)
    }
  }

  const downloadEvidence = async (refund: Refund) => {
    try {
      const response = await api.get(`/admin/refunds/${refund.id}/evidence`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `justificatif-remboursement-${refund.id}`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('Impossible de télécharger le justificatif.')
    }
  }

  const filtered = refunds.filter(refund => {
    const term = search.toLocaleLowerCase('fr')
    const matches = !term ||
      refund.order?.order_number?.toLowerCase().includes(term) ||
      refund.user?.name?.toLowerCase().includes(term) ||
      refund.user?.email?.toLowerCase().includes(term)
    return matches && (filter === 'all' || refund.status === filter)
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
    { label: 'Gestion des commandes', icon: ClipboardList, action: () => navigate('/admin/commandes') },
    { label: 'Remboursements', icon: Wallet, active: true, action: () => undefined },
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

      <main className="main-content admin-books-main admin-orders-main admin-refunds-main">
        <header className="admin-page-header">
          <div>
            <span className="admin-eyebrow">WORD CONQUEST LIBRARY</span>
            <h1>Gestion des remboursements</h1>
            <p>Examinez les demandes et contrôlez les remboursements effectués.</p>
          </div>
          <button className="admin-refresh" onClick={() => void loadRefunds()} disabled={loading}>
            <RefreshCw size={17} /> Actualiser
          </button>
        </header>

        {notice && <div className="admin-books-notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {error && <div className="admin-books-error">{error}<button onClick={() => setError('')}>×</button></div>}

        <section className="admin-orders-summary">
          <article><Wallet /><span>Total des demandes</span><strong>{refunds.length}</strong></article>
          <article><Clock /><span>En attente</span><strong>{refunds.filter(r => r.status === 'pending').length}</strong></article>
          <article><CheckCircle2 /><span>Approuvés</span><strong>{refunds.filter(r => r.status === 'approved').length}</strong></article>
          <article><XCircle /><span>Remboursés</span><strong>{refunds.filter(r => r.status === 'refunded').length}</strong></article>
        </section>

        <section className="admin-books-toolbar">
          <div className="admin-books-search">
            <Search size={19} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une commande ou un client..." />
          </div>
          <select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Tous les statuts</option>
            {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </section>

        <section className="admin-books-table-card">
          <div className="admin-books-table-heading">
            <h2>Demandes de remboursement</h2>
            <p>{filtered.length} demande(s)</p>
          </div>
          <div className="admin-books-table-wrap">
            <table className="admin-books-table admin-orders-table">
              <thead>
                <tr><th>Commande</th><th>Client</th><th>Date</th><th>Montant</th><th>Motif</th><th>Statut</th><th>Détails</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="admin-orders-empty">Chargement...</td></tr> :
                  filtered.length === 0 ? <tr><td colSpan={7} className="admin-orders-empty">Aucune demande trouvée.</td></tr> :
                  filtered.map(refund => (
                    <tr key={refund.id}>
                      <td><strong>{refund.order?.order_number || `#${refund.id}`}</strong></td>
                      <td>{refund.user?.name || 'Client'}<small>{refund.user?.email}</small></td>
                      <td>{new Date(refund.created_at).toLocaleDateString('fr-FR')}</td>
                      <td><strong>{Number(refund.amount).toLocaleString('fr-FR')} {refund.order?.currency || 'XAF'}</strong></td>
                      <td>{refund.reason.length > 45 ? `${refund.reason.slice(0, 45)}…` : refund.reason}</td>
                      <td><span className={`admin-order-badge ${refund.status}`}>{labels[refund.status] || refund.status}</span></td>
                      <td><button className="admin-order-detail" onClick={() => { setSelected(refund); setAdminNote(refund.admin_note || ''); setReference(''); setEvidence(null); setError('') }}><Eye size={16} /> Voir</button></td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </section>

        {selected && (
          <div className="admin-order-overlay" onClick={() => setSelected(null)}>
            <section className="admin-order-modal admin-refund-modal" onClick={e => e.stopPropagation()}>
              <button className="admin-order-close" onClick={() => setSelected(null)}>×</button>
              <h2>Demande de remboursement #{selected.id}</h2>
              <p><strong>Commande :</strong> {selected.order?.order_number || '—'}</p>
              <p><strong>Client :</strong> {selected.user?.name} — {selected.user?.email}</p>
              <p><strong>Montant demandé :</strong> {Number(selected.amount).toLocaleString('fr-FR')} {selected.order?.currency || 'XAF'}</p>
              <p><strong>Motif :</strong> {selected.reason}</p>
              <p><strong>Statut :</strong> {labels[selected.status] || selected.status}</p>
              <p><strong>Transaction :</strong> {selected.payment?.transaction_id || '—'}</p>
              {selected.provider_reference && <p><strong>Référence remboursement :</strong> {selected.provider_reference}</p>}
              {selected.evidence_path && <button className="admin-order-detail" onClick={() => void downloadEvidence(selected)}><Download size={16} /> Télécharger le justificatif</button>}

              {selected.status === 'pending' && (
                <>
                  <h3>Décision administrative</h3>
                  <select value={decision} onChange={e => setDecision(e.target.value as 'approved' | 'rejected')}>
                    <option value="approved">Approuver la demande</option>
                    <option value="rejected">Rejeter la demande</option>
                  </select>
                  <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="Motif de la décision (obligatoire)" rows={3} />
                  <button className="admin-refund-primary" disabled={saving} onClick={() => void reviewRefund()}>
                    {saving ? 'Enregistrement...' : 'Enregistrer la décision'}
                  </button>
                </>
              )}

              {['approved', 'processing'].includes(selected.status) && (
                <>
                  <h3>Confirmation du remboursement réel</h3>
                  <p className="admin-refund-warning">Confirmez uniquement après vérification du remboursement auprès du prestataire de paiement.</p>
                  <input value={reference} onChange={e => setReference(e.target.value)} placeholder="Référence du remboursement" />
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setEvidence(e.target.files?.[0] || null)} />
                  <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="Note complémentaire (facultatif)" rows={3} />
                  <button className="admin-refund-primary" disabled={saving} onClick={() => void completeRefund()}>
                    {saving ? 'Confirmation...' : 'Confirmer le remboursement effectué'}
                  </button>
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}