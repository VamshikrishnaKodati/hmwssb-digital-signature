import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WmsBrand from '../components/WmsBrand'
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
    usernameRef.current?.focus()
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
    <div className="enterprise-login login-option-a gov-login">
      <header className="gov-login-masthead"><WmsBrand to={import.meta.env.VITE_PROCUREMENT_LAB_ENABLED === 'true' ? '/procurement-lab' : '/login'}/></header>
      <div className="wms-workspace-nav"><span className="px-3 py-3 text-sm">Staff access · Works Management System</span></div>
      <main className="login-option-a-main">
        <div className="login-option-a-workspace">
          <section className="login-option-a-panel" aria-labelledby="login-heading">
            <div className="login-option-a-heading">
              <p className="login-option-a-context">Works Management System</p>
              <h1 id="login-heading">Sign in</h1>
              <p>Use your HMWSSB account to continue</p>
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
                autoFocus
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
            {import.meta.env.DEV && <DemoAccounts onSelect={handleDemoSelect} className="login-option-a-demo" />}
          </section>
          {import.meta.env.VITE_PROCUREMENT_LAB_ENABLED === 'true' && <nav className="gov-login-links" aria-label="Other services"><Link to="/procurement-lab">Tender notices</Link><Link to="/procurement-lab/sign-in">Contractor sign-in</Link></nav>}
          <footer className="login-option-a-footer">
            <p>Government of Telangana</p>
            <p>&copy; {new Date().getFullYear()} HMWSSB <span aria-hidden="true">·</span> Version 1.0.0</p>
          </footer>
        </div>
      </main>
    </div>
  )
}
