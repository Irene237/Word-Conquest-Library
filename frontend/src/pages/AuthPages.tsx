import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, LockKeyhole,
  Mail, ShieldCheck, LoaderCircle, CheckCircle2, RefreshCw,
} from 'lucide-react'
import { isAxiosError } from 'axios'
import { authService } from '../lib/auth'
import { useAuth } from '../lib/auth-context'
import './AuthPages.css'

function AuthShell({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  return (
    <main className="auth-page">
      {location.pathname !== '/connexion' && location.pathname !== '/mot-de-passe-oublie' && location.pathname !== '/renvoyer-verification' && (
        <header className="auth-topbar">
          <Link to="/" className="auth-back"><ArrowLeft size={17}/> Accueil</Link>
          <Link to="/" className="auth-brand">
            <BookOpen size={24}/> WORD CONQUEST <strong>LIBRARY</strong>
          </Link>
        </header>
      )}
      {location.pathname === '/connexion' ? (
        <div className="auth-login-layout">
          <div className="auth-login-visual" aria-hidden="true">
            <div className="login-library-glow"></div>
            <div className="login-library-shelf login-library-shelf-back">
              <span></span><span></span><span></span><span></span><span></span>
            </div>
            <div className="login-library-shelf login-library-shelf-front">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div className="login-floating-pages">
              <i></i><i></i><i></i><i></i><i></i>
            </div>
            <div className="login-library-particles">
              <b>✦</b><b>✧</b><b>·</b><b>✦</b><b>·</b>
            </div>
            <div className="login-library-caption">
              <BookOpen size={25} />
              <span>UN MONDE DE CONNAISSANCES</span>
              <p>Votre prochaine découverte commence ici.</p>
            </div>
          </div>
          <div className="auth-card">{children}</div>
        </div>
      ) : (
        <div className="auth-card">{children}</div>
      )}
      <footer className="auth-footer">LIRE · APPRENDRE · GRANDIR</footer>
    </main>
  )
}

function ErrorMessage({ children }: { children: string }) {
  return <div className="auth-error" role="alert">{children}</div>
}

function SuccessMessage({ children }: { children: React.ReactNode }) {
  return <div className="auth-success" role="status">{children}</div>
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const response = error.response
    const errors = response?.data?.errors as Record<string, string[]> | undefined
    if (errors) return Object.values(errors).flat()[0] || 'Informations invalides.'
    if (response?.status === 419) return 'Session expirÃƒÂ©e. Actualisez la page et rÃƒÂ©essayez.'
    if (response?.status === 429) return 'Trop de tentatives. Patientez avant de rÃƒÂ©essayer.'
    return response?.data?.message || 'Une erreur est survenue. RÃƒÂ©essayez.'
  }
  return 'Une erreur inattendue est survenue.'
}

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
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
      await login(email, password)
      navigate('/catalogue', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <span className="auth-eyebrow">HEUREUX DE VOUS RETROUVER</span>
      <h1>Connexion</h1>
      <p className="auth-description">Connectez-vous ÃƒÂ  votre espace personnel pour retrouver votre bibliothÃƒÂ¨que.</p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form onSubmit={submit} className="auth-form">
        <label>Adresse e-mail</label>
        <div className="auth-input"><Mail/><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div>
        <label>Mot de passe</label>
        <div className="auth-input"><LockKeyhole/><input type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Votre mot de passe"/><button type="button" onClick={() => setVisible(!visible)} aria-label="Afficher ou masquer">{visible ? <EyeOff/> : <Eye/>}</button></div>
        <div className="auth-forgot"><Link to="/mot-de-passe-oublie">Mot de passe oubliÃƒÂ© ?</Link></div>
        <button className="auth-submit" disabled={loading}>{loading ? <LoaderCircle className="auth-spin"/> : <>Se connecter <ArrowRight/></>}</button>
      </form>
      <p className="auth-bottom">Vous n'avez pas encore de compte ? <Link to="/inscription">CrÃƒÂ©er un compte</Link></p>
      <p className="auth-bottom"><Link to="/renvoyer-verification">Renvoyer l'e-mail de vÃƒÂ©rification</Link></p>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      setSuccess(await authService.forgotPassword(email))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <span className="auth-eyebrow">RÃƒâ€°CUPÃƒâ€°RATION DU COMPTE</span>
      <h1>Mot de passe oubliÃƒÂ© ?</h1>
      <p className="auth-description">Indiquez l'adresse e-mail associÃƒÂ©e ÃƒÂ  votre compte. Si elle existe, vous recevrez un lien sÃƒÂ©curisÃƒÂ© de rÃƒÂ©initialisation.</p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {success && <SuccessMessage><CheckCircle2/> {success}</SuccessMessage>}
      <form className="auth-form" onSubmit={submit}>
        <label>Adresse e-mail</label>
        <div className="auth-input"><Mail/><input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div>
        <button className="auth-submit" disabled={loading}>{loading ? <LoaderCircle className="auth-spin"/> : <>Envoyer le lien <ArrowRight/></>}</button>
      </form>
      <p className="auth-bottom"><Link to="/connexion">Retour ÃƒÂ  la connexion</Link></p>
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState(params.get('email') || '')
  const [token] = useState(params.get('token') || '')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!token) {
      setError('Le lien de rÃƒÂ©initialisation est incomplet. Demandez un nouveau lien.')
      return
    }
    if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Utilisez au moins 10 caractÃƒÂ¨res avec une minuscule, une majuscule et un chiffre.')
      return
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }
    setLoading(true)
    try {
      await authService.resetPassword({ token, email, password, password_confirmation: confirmation })
      setSuccess(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <span className="auth-eyebrow">SÃƒâ€°CURITÃƒâ€° DU COMPTE</span>
      <h1>Nouveau mot de passe</h1>
      <p className="auth-description">Choisissez un nouveau mot de passe sÃƒÂ©curisÃƒÂ© pour votre compte.</p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {success ? <><SuccessMessage><CheckCircle2/> Votre mot de passe a ÃƒÂ©tÃƒÂ© modifiÃƒÂ©.</SuccessMessage><button className="auth-submit" onClick={() => navigate('/connexion')}>Se connecter <ArrowRight/></button></> :
        <form className="auth-form" onSubmit={submit}>
          <label>Adresse e-mail</label>
          <div className="auth-input"><Mail/><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
          <label>Nouveau mot de passe</label>
          <div className="auth-input"><LockKeyhole/><input type={visible ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} placeholder="10 caractÃƒÂ¨res minimum"/><button type="button" onClick={() => setVisible(!visible)}>{visible ? <EyeOff/> : <Eye/>}</button></div>
          <label>Confirmer le mot de passe</label>
          <div className="auth-input"><LockKeyhole/><input type="password" required value={confirmation} onChange={e => setConfirmation(e.target.value)} /></div>
          <small className="auth-hint">10 caractÃƒÂ¨res minimum, une majuscule, une minuscule et un chiffre.</small>
          <button className="auth-submit" disabled={loading}>{loading ? <LoaderCircle className="auth-spin"/> : <>Modifier le mot de passe <ArrowRight/></>}</button>
        </form>}
      <p className="auth-bottom"><Link to="/connexion">Retour ÃƒÂ  la connexion</Link></p>
    </AuthShell>
  )
}

export function VerificationPage() {
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get('email') || '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const resend = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      setMessage(await authService.resendVerification(email))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <div className="auth-large-icon"><ShieldCheck size={42}/></div>
      <span className="auth-eyebrow">VÃƒâ€°RIFICATION DE L'ADRESSE</span>
      <h1>Consultez vos e-mails</h1>
      <p className="auth-description">Votre compte doit ÃƒÂªtre vÃƒÂ©rifiÃƒÂ© avant la premiÃƒÂ¨re connexion. Ouvrez le message envoyÃƒÂ© par Word Conquest Library et cliquez sur le lien de confirmation.</p>
      {message && <SuccessMessage><CheckCircle2/> {message}</SuccessMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="auth-form" onSubmit={resend}>
        <label>Adresse e-mail utilisÃƒÂ©e ÃƒÂ  l'inscription</label>
        <div className="auth-input"><Mail/><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div>
        <button className="auth-submit" disabled={loading}>{loading ? <LoaderCircle className="auth-spin"/> : <>Renvoyer l'e-mail <RefreshCw/></>}</button>
      </form>
      <p className="auth-bottom"><Link to="/connexion">J'ai dÃƒÂ©jÃƒÂ  vÃƒÂ©rifiÃƒÂ© mon adresse : me connecter</Link></p>
    </AuthShell>
  )
}

export function VerificationSuccessPage() {
  return (
    <AuthShell>
      <div className="auth-large-icon"><CheckCircle2 size={48}/></div>
      <span className="auth-eyebrow">WORD CONQUEST LIBRARY</span>
      <h1>Adresse vÃƒÂ©rifiÃƒÂ©e !</h1>
      <p className="auth-description">Votre adresse e-mail est confirmÃƒÂ©e. Vous pouvez maintenant vous connecter et dÃƒÂ©couvrir notre catalogue.</p>
      <Link className="auth-submit auth-link-button" to="/connexion">AccÃƒÂ©der ÃƒÂ  mon compte <ArrowRight/></Link>
    </AuthShell>
  )
}
