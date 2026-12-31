import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BookOpen, Package, ClipboardList,
  ChartNoAxesCombined, Users, Settings, LogOut,
  RefreshCw, Wallet, Layers, AlertTriangle
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell,
  BarChart, Bar, Legend
} from 'recharts'
import './AdminDashboardPage.css'

interface Statistics {
  total_books: number
  total_categories: number
  available_stock_books: number
  low_stock_books: number
  out_of_stock_books: number
  total_customers: number
  total_orders: number
  pending_orders: number
  confirmed_orders: number
  preparing_orders: number
  shipped_orders: number
  delivered_orders: number
  cancelled_orders: number
  paid_orders: number
  unpaid_orders: number
  total_revenue: number
  monthly_revenue: number
}

interface MonthlySale {
  month: string
  revenue: number
  orders: number
}

interface RecentOrder {
  id: number
  order_number: string
  total_amount: number
  status: string
  payment_status: string
  created_at: string
  user?: { name: string; email: string }
}

interface DashboardData {
  statistics: Statistics
  monthly_sales: MonthlySale[]
  recent_orders: RecentOrder[]
}

const money = (value: number) =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA'

const date = (value: string) =>
  new Date(value).toLocaleDateString('fr-FR')

const statusLabels: Record<string, string> = {
  pending: 'En attente',
  confirmed: 'Confirmées',
  preparing: 'En préparation',
  shipped: 'Expédiées',
  delivered: 'Livrées',
  cancelled: 'Annulées',
}

const COLORS = ['#1D5BD6', '#25895A', '#F5B82E', '#8B75C9', '#E58B45', '#D95C5C']

export default function AdminDashboardPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get<DashboardData>('/admin/dashboard')
      setData(response.data)
    } catch {
      setError('Impossible de charger les données du tableau de bord.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate('/admin/connexion', { replace: true })
      return
    }
    if (user.role !== 'admin') {
      navigate('/', { replace: true })
      return
    }
    void loadDashboard()
  }, [authLoading, user, navigate])

  const handleLogout = async () => {
    await logout()
    navigate('/admin/connexion', { replace: true })
  }

  const stats = data?.statistics

  const orderChart = [
    { name: 'En attente', value: stats?.pending_orders ?? 0 },
    { name: 'Confirmées', value: stats?.confirmed_orders ?? 0 },
    { name: 'En préparation', value: stats?.preparing_orders ?? 0 },
    { name: 'Expédiées', value: stats?.shipped_orders ?? 0 },
    { name: 'Livrées', value: stats?.delivered_orders ?? 0 },
    { name: 'Annulées', value: stats?.cancelled_orders ?? 0 },
  ].filter(item => item.value > 0)

  const stockChart = [
    { name: 'Disponible', livres: stats?.available_stock_books ?? 0 },
    { name: 'Stock faible', livres: stats?.low_stock_books ?? 0 },
    { name: 'Rupture', livres: stats?.out_of_stock_books ?? 0 },
  ]

  const menuItems = [
    { label: 'Tableau de bord', icon: LayoutDashboard, href: '#admin-dashboard', active: true },
    { label: 'Gestion des livres', icon: BookOpen, href: '/admin/livres' },
    { label: 'Packs et promotions', icon: Layers, href: '/admin/packs-promotions' },
    { label: 'Gestion des stocks', icon: Package, href: '/admin/stocks' },
    { label: 'Gestion des commandes', icon: ClipboardList, href: '/admin/commandes' },
    { label: 'Gestion des remboursements', icon: Wallet, href: '/admin/remboursements' },
    { label: 'Gestion des ventes', icon: ChartNoAxesCombined, href: '#admin-sales' },
    { label: 'Gestion des clients', icon: Users, href: '#admin-clients' },
    { label: 'Statistiques', icon: ChartNoAxesCombined, href: '#admin-statistics' },
    { label: 'Paramètres', icon: Settings, href: '#admin-settings' },
  ]

  return (
    <div className="dashboard-shell">
      <aside className="sidebar" aria-label="Navigation administration">
        <div className="sidebar-brand">
          <img
            src="/world-conquest-library-logo.png"
            alt="Logo Word Conquest Library"
          />
          <strong>WORD CONQUEST</strong>
          <small>LIBRARY</small>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map(item => {
            const Icon = item.icon
            return (
              <a
                href={item.href}
                key={item.label}
                className={`nav-item${item.active ? ' active' : ''}`}
                aria-current={item.active ? 'page' : undefined}
              >
                <Icon className="nav-icon" size={19} />
                <span>{item.label}</span>
              </a>
            )
          })}
        </nav>

        <button className="nav-item logout" onClick={handleLogout}>
          <LogOut className="nav-icon" size={19} />
          <span>Déconnexion</span>
        </button>
      </aside>

      <main id="admin-dashboard" className="main-content">
        <header className="admin-page-header">
          <div>
            <span className="admin-eyebrow">WORD CONQUEST LIBRARY</span>
            <h1>Tableau de bord</h1>
            <p>Bienvenue, {user?.name || 'Administrateur'}.</p>
          </div>
          <button className="admin-refresh" onClick={loadDashboard} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'admin-spinning' : ''} />
            Actualiser
          </button>
        </header>

        {error && <div className="admin-dashboard-error">{error}</div>}

        {loading ? (
          <div className="admin-dashboard-loading">Chargement des données...</div>
        ) : (
          <>
            <section className="kpi-grid" aria-label="Indicateurs clés">
              <article className="kpi-card kpi-green">
                <strong className="kpi-value">{money(stats?.total_revenue ?? 0)}</strong>
                <span className="kpi-label">Chiffre d'affaires total</span>
              </article>

              <article className="kpi-card kpi-gold">
                <strong className="kpi-value">{stats?.total_books ?? 0}</strong>
                <span className="kpi-label">Livres au catalogue</span>
              </article>

              <article className="kpi-card kpi-blue">
                <strong className="kpi-value">{stats?.total_customers ?? 0}</strong>
                <span className="kpi-label">Clients enregistrés</span>
              </article>

              <article className="kpi-card kpi-red">
                <strong className="kpi-value">{stats?.total_orders ?? 0}</strong>
                <span className="kpi-label">Commandes reçues</span>
              </article>
            </section>

            <section className="admin-secondary-stats">
              <article>
                <Layers size={19} />
                <span>Catégories</span>
                <strong>{stats?.total_categories ?? 0}</strong>
              </article>
              <article>
                <Wallet size={19} />
                <span>Revenus du mois</span>
                <strong>{money(stats?.monthly_revenue ?? 0)}</strong>
              </article>
              <article>
                <Package size={19} />
                <span>Livres disponibles</span>
                <strong>{stats?.available_stock_books ?? 0}</strong>
              </article>
              <article>
                <ClipboardList size={19} />
                <span>Commandes payées</span>
                <strong>{stats?.paid_orders ?? 0}</strong>
              </article>
            </section>

            <section className="charts-grid" id="admin-sales" aria-label="Analyses des ventes">
              <article className="chart-card">
                <h2>Évolution du chiffre d'affaires</h2>
                <p>Ventes payées sur les six derniers mois.</p>
                <div className="line-chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data?.monthly_sales ?? []}
                      margin={{ top: 15, right: 15, left: 5, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                      <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 12 }} />
                      <YAxis
                        tick={{ fill: '#475569', fontSize: 12 }}
                        tickFormatter={value => new Intl.NumberFormat('fr-FR', { notation: 'compact' }).format(value)}
                      />
                      <Tooltip formatter={value => [money(Number(value)), "Chiffre d'affaires"]} />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        name="Chiffre d'affaires"
                        stroke="#1D5BD6"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#F5B82E' }}
                        activeDot={{ r: 7 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="chart-card" id="admin-statistics">
                <h2>Répartition des commandes</h2>
                <p>Nombre de commandes par statut.</p>
                <div className="donut-layout">
                  {orderChart.length ? (
                    <ResponsiveContainer width="100%" height={230}>
                      <PieChart>
                        <Pie
                          data={orderChart}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          outerRadius={85}
                          innerRadius={53}
                          paddingAngle={3}
                        >
                          {orderChart.map((_, index) => (
                            <Cell key={index} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="admin-chart-empty">Aucune commande enregistrée.</div>
                  )}
                </div>
              </article>
            </section>

            <section className="chart-card admin-stock-section" id="admin-stock">
              <h2>État du stock</h2>
              <p>Répartition des livres selon leur disponibilité.</p>
              <div className="stock-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stockChart} margin={{ top: 15, right: 15, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                    <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="livres" name="Nombre de livres" fill="#1D5BD6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="admin-data-card" id="admin-orders">
              <h2>Suivi des commandes</h2>
              <div className="admin-order-stats">
                <div><span>En attente</span><strong>{stats?.pending_orders ?? 0}</strong></div>
                <div><span>Confirmées</span><strong>{stats?.confirmed_orders ?? 0}</strong></div>
                <div><span>En préparation</span><strong>{stats?.preparing_orders ?? 0}</strong></div>
                <div><span>Expédiées</span><strong>{stats?.shipped_orders ?? 0}</strong></div>
                <div><span>Livrées</span><strong>{stats?.delivered_orders ?? 0}</strong></div>
                <div><span>Annulées</span><strong>{stats?.cancelled_orders ?? 0}</strong></div>
              </div>
            </section>

            <section className="admin-data-card admin-stock-alerts">
              <h2><AlertTriangle size={20} /> Alertes de stock</h2>
              <p>{stats?.low_stock_books ?? 0} livre(s) avec un stock faible (1 à 5 exemplaires).</p>
              <p>{stats?.out_of_stock_books ?? 0} livre(s) en rupture de stock.</p>
            </section>

            <section className="admin-data-card" id="admin-clients">
              <h2>Commandes récentes</h2>
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Commande</th>
                      <th>Client</th>
                      <th>Date</th>
                      <th>Montant</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.recent_orders.length ? data.recent_orders.map(order => (
                      <tr key={order.id}>
                        <td>{order.order_number}</td>
                        <td>{order.user?.name || 'Client'}</td>
                        <td>{date(order.created_at)}</td>
                        <td>{money(order.total_amount)}</td>
                        <td>
                          <span className={`admin-status admin-status-${order.status}`}>
                            {statusLabels[order.status] || order.status}
                          </span>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5}>Aucune commande pour le moment.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
