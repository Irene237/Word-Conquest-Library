import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff,
  LockKeyhole, Mail, Phone, UserRound, CheckCircle2,
  ShieldCheck, LoaderCircle,
} from 'lucide-react'
import { isAxiosError } from 'axios'
import { useAuth } from '../lib/auth-context'
import './RegisterPage.css'

interface FormValues {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [form, setForm] = useState<FormValues>({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  })

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState(false)

  const updateField = (field: keyof FormValues, value: string) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setFieldErrors(previous => ({ ...previous, [field]: '' }))
    setError('')
  }

  const validate = () => {
    const errors: Record<string, string> = {}

    if (form.name.trim().length < 2) {
      errors.name = 'Veuillez saisir votre nom complet.'
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Veuillez saisir une adresse e-mail valide.'
    }

    if (form.phone.trim() && !/^[+\d\s().-]{7,30}$/.test(form.phone.trim())) {
      errors.phone = 'Veuillez saisir un numéro de téléphone valide.'
    }

    if (form.password.length < 10 || !/[a-z]/.test(form.password) || !/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      errors.password = '10 caractères minimum, avec une majuscule, une minuscule et un chiffre.'
    }

    if (form.password_confirmation !== form.password) {
      errors.password_confirmation = 'Les mots de passe ne correspondent pas.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!validate()) return

    setLoading(true)

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        password_confirmation: form.password_confirmation,
      })

      setSuccess(true)
    } catch (err) {
      if (isAxiosError(err)) {
        const response = err.response
        const errors = response?.data?.errors as Record<string, string[]> | undefined

        if (errors) {
          const mapped: Record<string, string> = {}
          Object.entries(errors).forEach(([key, messages]) => {
            mapped[key] = messages[0] || 'Valeur invalide.'
          })
          setFieldErrors(mapped)
          setError('Certains champs nécessitent une correction.')
        } else if (response?.status === 419) {
          setError('Votre session a expiré. Actualisez la page puis réessayez.')
        } else if (response?.status === 429) {
          setError('Trop de tentatives. Veuillez patienter avant de réessayer.')
        } else {
          setError(response?.data?.message || 'Impossible de créer votre compte. Vérifiez votre connexion.')
        }
      } else {
        setError('Une erreur inattendue est survenue. Veuillez réessayer.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <main className="register-page">
        <section className="register-success">
          <div className="register-success-icon"><CheckCircle2 size={48} /></div>
          <span className="register-eyebrow">WORD CONQUEST LIBRARY</span>
          <h1>Bienvenue dans notre bibliothèque !</h1>
          <p>Votre compte a été créé avec succès.</p>
          <div className="register-user-card">
            <strong>{form.name}</strong>
            <span>{form.email}</span>
            <small>Compte client activé</small>
          </div>
          <button className="register-submit" onClick={() => navigate('/connexion')}>
            Découvrir la bibliothèque <ArrowRight size={18} />
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="register-page">
      <div className="register-topbar">
        <Link to="/" className="register-back"><ArrowLeft size={17} /> Retour à l'accueil</Link>
        <Link to="/" className="register-brand">
          <span className="register-brand-icon"><BookOpen size={25} /></span>
          <span>WORD CONQUEST <strong>LIBRARY</strong></span>
        </Link>
      </div>

      <div className="register-layout">
        <div className="register-visual" aria-hidden="true">
          <div className="visual-orbit visual-orbit-one"></div>
          <div className="visual-orbit visual-orbit-two"></div>
          <div className="visual-book">
            <div className="visual-book-cover">
              <BookOpen size={76} strokeWidth={1.2} />
              <span>WORD CONQUEST</span>
              <small>LIBRARY</small>
            </div>
          </div>
          <span className="visual-star visual-star-one">✦</span>
          <span className="visual-star visual-star-two">✧</span>
          <span className="visual-caption">Ouvrez les portes du savoir</span>
        </div>
        <section className="register-aside">
          <div className="register-aside-content">
            <span className="register-eyebrow">VOTRE ESPACE DE LECTURE</span>
            <h1>La connaissance<br />transforme <em>une vie.</em></h1>
            <p>Rejoignez Word Conquest Library et découvrez une collection de livres pour nourrir votre foi, enrichir vos connaissances et accompagner votre croissance.</p>
            <div className="register-promise">
              <span><ShieldCheck size={19} /> Un espace personnel sécurisé</span>
              <span><BookOpen size={19} /> Une bibliothèque à découvrir</span>
            </div>
          </div>
          <div className="register-aside-footer">LIRE · APPRENDRE · GRANDIR</div>
        </section>

        <section className="register-form-section">
          <div className="register-form-heading">
            <span className="register-eyebrow">BIENVENUE</span>
            <h2>Créer un compte</h2>
            <p>Remplissez les informations ci-dessous pour rejoindre notre communauté.</p>
          </div>

          {error && <div className="register-error" role="alert">{error}</div>}

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <div className="register-field">
              <label htmlFor="register-name">Nom complet</label>
              <div className={`register-input-wrap ${fieldErrors.name ? 'has-error' : ''}`}>
                <UserRound size={18} />
                <input id="register-name" type="text" autoComplete="name"
                  placeholder="Ex. Irene Abeng" value={form.name}
                  onChange={e => updateField('name', e.target.value)} required />
              </div>
              {fieldErrors.name && <small className="register-field-error">{fieldErrors.name}</small>}
            </div>

            <div className="register-field">
              <label htmlFor="register-email">Adresse e-mail</label>
              <div className={`register-input-wrap ${fieldErrors.email ? 'has-error' : ''}`}>
                <Mail size={18} />
                <input id="register-email" type="email" autoComplete="email"
                  placeholder="exemple@email.com" value={form.email}
                  onChange={e => updateField('email', e.target.value)} required />
              </div>
              {fieldErrors.email && <small className="register-field-error">{fieldErrors.email}</small>}
            </div>

            <div className="register-field">
              <label htmlFor="register-phone">Téléphone <span>(facultatif)</span></label>
              <div className={`register-input-wrap ${fieldErrors.phone ? 'has-error' : ''}`}>
                <Phone size={18} />
                <input id="register-phone" type="tel" autoComplete="tel"
                  placeholder="+237 6XX XXX XXX" value={form.phone}
                  onChange={e => updateField('phone', e.target.value)} />
              </div>
              {fieldErrors.phone && <small className="register-field-error">{fieldErrors.phone}</small>}
            </div>

            <div className="register-field">
              <label htmlFor="register-password">Mot de passe</label>
              <div className={`register-input-wrap ${fieldErrors.password ? 'has-error' : ''}`}>
                <LockKeyhole size={18} />
                <input id="register-password" type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password" placeholder="10 caractères minimum"
                  value={form.password} onChange={e => updateField('password', e.target.value)} required />
                <button type="button" className="register-visibility"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password && <small className="register-field-error">{fieldErrors.password}</small>}
            </div>

            <div className="register-field">
              <label htmlFor="register-confirm">Confirmer le mot de passe</label>
              <div className={`register-input-wrap ${fieldErrors.password_confirmation ? 'has-error' : ''}`}>
                <LockKeyhole size={18} />
                <input id="register-confirm" type={showConfirmation ? 'text' : 'password'}
                  autoComplete="new-password" placeholder="Saisissez à nouveau le mot de passe"
                  value={form.password_confirmation}
                  onChange={e => updateField('password_confirmation', e.target.value)} required />
                <button type="button" className="register-visibility"
                  onClick={() => setShowConfirmation(!showConfirmation)}
                  aria-label={showConfirmation ? 'Masquer la confirmation' : 'Afficher la confirmation'}>
                  {showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password_confirmation && <small className="register-field-error">{fieldErrors.password_confirmation}</small>}
            </div>

            <p className="register-security"><ShieldCheck size={16} /> Vos informations sont protégées et votre mot de passe est chiffré.</p>

            <button type="submit" className="register-submit" disabled={loading}>
              {loading ? <><LoaderCircle className="register-spinner" size={19} /> Création du compte...</> : <>Créer mon compte <ArrowRight size={18} /></>}
            </button>
          </form>

          <p className="register-login-note">
            Vous avez déjà un compte ? <Link to="/connexion">Se connecter</Link>
            <br /><br />
            <Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
          </p>
        </section>
      </div>
    </main>
  )
}
