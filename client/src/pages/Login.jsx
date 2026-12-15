import { practiceUI } from '../utils/deployment'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import headquarters from '../assets/login/hmwssb-headquarters.png'
import { useAuth } from '../contexts/AuthContext'
import { LogIn, User } from 'lucide-react'
import toast from 'react-hot-toast'
import InputField from '../components/login/InputField'
import PasswordField from '../components/login/PasswordField'
import LoadingButton from '../components/login/LoadingButton'
import DemoAccounts from '../components/login/DemoAccounts'
import '../styles/login-option-a.css'

const validators = {
  username: (v) => {
    const trimmed = (v || '').trim()
    if (!trimmed) return 'Username is required.'
    return ''
  },
  password: (v) => {
    const trimmed = (v || '').trim()
    if (!trimmed) return 'Password is required.'
    return ''
  },
}

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const usernameRef = useRef(null)
  const passwordRef = useRef(null)
  const submitting = useRef(false)

  useEffect(() => {
    if (window.matchMedia('(min-width: 901px)').matches) usernameRef.current?.focus({ preventScroll: true })
  }, [])

  const validate = useCallback((field, value) => {
    const fn = validators[field]
    if (!fn) return ''
    const err = fn(value)
    setErrors(prev => {
      const next = { ...prev }
      if (err) next[field] = err
      else delete next[field]
      return next
    })
    return err
  }, [])

  const validateAll = useCallback(() => {
    const ue = validators.username(username)
    const pe = validators.password(password)
    const errs = {}
    if (ue) errs.username = ue
    if (pe) errs.password = pe
    setErrors(errs)
    return Object.keys(errs).length === 0
  }, [username, password])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (loading || submitting.current) return
    if (!validateAll()) return
    submitting.current = true
    setLoading(true)
    try {
      await login(username.trim(), password)
      toast.success('Login successful.\nWelcome back!')
      navigate('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.error || 'Invalid username or password.'
      setErrors({ password: msg })
      toast.error(msg)
    } finally {
      setLoading(false)
      submitting.current = false
    }
  }

  const handleUsernameKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      validate('username', username)
      passwordRef.current?.focus()
    }
  }

  const handlePasswordKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      validate('password', password)
      handleSubmit(e)
    }
  }

  const handleDemoSelect = (usernameVal, passwordVal) => {
    setUsername(usernameVal)
    setPassword(passwordVal || '')
    setErrors(prev => {
      const next = { ...prev }
      delete next.username
      delete next.password
      return next
    })
    passwordRef.current?.focus()
  }

  return (
    <div className="enterprise-login login-option-a wms-login">
      <a className="login-skip" href="#employee-sign-in">Skip to sign in</a>
      <section className="login-branding" aria-label="HMWSSB branding">
        <Link className="login-identity" to={practiceUI ? '/procurement-lab' : '/login'}>
          <Logo size={56}/><span><strong>HMWSSB</strong><span>Hyderabad Metropolitan Water Supply<br className="login-brand-break"/> &amp; Sewerage Board</span></span>
        </Link>
        <div className="login-brand-story"><div className="login-brand-intro"><span className="login-brand-rule" aria-hidden="true"/><h2>Works Management System</h2><p>From estimate to execution.<br/>A connected workspace for every responsible desk.</p></div>
          <figure className="login-illustration"><img src={headquarters} width="1536" height="1024" alt="Illustration of the HMWSSB headquarters" fetchPriority="high" decoding="async"/></figure>
        </div>
        <p className="login-brand-motto">Clean water. Healthy Hyderabad. Brighter tomorrow.</p>
      </section>
      <main className="login-option-a-main" id="employee-sign-in" tabIndex={-1}>
        <div className="login-option-a-workspace">
          <section className="login-option-a-panel" aria-labelledby="login-heading">
            <div className="login-option-a-heading">
              <p className="login-option-a-context">Employee access</p>
              <h1 id="login-heading">Sign in</h1>
              <p>Use your assigned HMWSSB username and password.</p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="login-option-a-form">
              <InputField
                ref={usernameRef}
                label="Username"
                name="username"
                value={username}
                onChange={e => { setUsername(e.target.value); if (errors.username) validate('username', e.target.value) }}
                placeholder="Enter your username"
                icon={User}
                error={errors.username}
                autoComplete="username"
                spellCheck={false}
                onKeyDown={handleUsernameKey}
                disabled={loading}
                required
                className="h-[48px] pr-4"
              />
              <PasswordField
                ref={passwordRef}
                label="Password"
                name="password"
                value={password}
                onChange={e => { setPassword(e.target.value); if (errors.password) validate('password', e.target.value) }}
                placeholder="Enter your password"
                error={errors.password}
                autoComplete="current-password"
                onKeyDown={handlePasswordKey}
                disabled={loading}
                required
                className="h-[48px]"
              />
              <LoadingButton
                type="submit"
                loading={loading}
                loadingText="Signing In..."
                disabled={loading}
                className="ec-btn-primary w-full justify-center h-[48px] text-sm"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </LoadingButton>
            </form>
            <details className="login-recovery"><summary>Forgot password?</summary><p>Contact your WMS administrator to reset your account password. Keep your employee username ready. Self-service password recovery is not available on this service.</p></details>
            {import.meta.env.DEV && <DemoAccounts onSelect={handleDemoSelect} className="login-option-a-demo" />}
          </section>
          {practiceUI && <nav className="login-other-services" aria-label="Other services"><Link to="/procurement-lab">Tender notices</Link><Link to="/procurement-lab/sign-in">Contractor sign-in</Link></nav>}
          <footer className="login-option-a-footer">
            <p>&copy; {new Date().getFullYear()} HMWSSB <span aria-hidden="true">·</span> Works Management System</p>
          </footer>
        </div>
      </main>
    </div>
  )
}
