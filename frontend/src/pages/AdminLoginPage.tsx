import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Mail, LockKeyhole, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { isAxiosError } from 'axios'
import { useAuth } from '../lib/auth-context'
import './AdminLoginPage.css'

export default function AdminLoginPage() {
  const { adminLogin } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const user = await adminLogin(email, password)
      if (user.role === 'admin') navigate('/admin/dashboard', { replace: true })
      else if (user.role === 'gestionnaire_bibliotheque') navigate('/admin/livres', { replace: true })
      else if (user.role === 'gestionnaire_commandes') navigate('/admin/commandes', { replace: true })
      else setError('Votre compte ne possède pas les autorisations nécessaires.')
    } catch (err) {
      if (isAxiosError(err)) {
        const errors = err.response?.data?.errors as Record<string, string[]> | undefined
        setError(errors ? Object.values(errors).flat()[0] : err.response?.data?.message || 'Connexion impossible. Vérifiez vos identifiants.')
      } else {
        setError('Une erreur inattendue est survenue.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <img src="/world-conquest-library-logo.png" alt="Word Conquest Library" className="admin-login-logo" />
        <div className="admin-login-icon"><ShieldCheck size={27}/></div>
        <span className="admin-login-eyebrow">ESPACE PROFESSIONNEL</span>
        <h1>Administration</h1>
        <p className="admin-login-description">Connectez-vous pour gérer la bibliothèque et les commandes.</p>

        {error && <div className="admin-login-error" role="alert">{error}</div>}

        <form onSubmit={submit}>
          <label htmlFor="admin-email">Adresse e-mail</label>
          <div className="admin-login-field">
            <Mail size={18}/>
            <input id="admin-email" type="email" autoComplete="username" placeholder="nom@exemple.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>

          <label htmlFor="admin-password">Mot de passe</label>
          <div className="admin-login-field">
            <LockKeyhole size={18}/>
            <input id="admin-password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Votre mot de passe" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="admin-login-eye" onClick={() => setVisible(!visible)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
            </button>
          </div>

          <button className="admin-login-submit" type="submit" disabled={loading}>
            {loading ? <><LoaderCircle size={18} className="admin-login-spinner"/> Connexion...</> : 'Accéder à l’administration'}
          </button>
        </form>
        <p className="admin-login-security"><ShieldCheck size={15}/> Accès réservé au personnel autorisé.</p>
      </section>
    </main>
  )
}
