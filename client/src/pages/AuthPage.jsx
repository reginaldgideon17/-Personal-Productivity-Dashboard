import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import '../css/shared.css'
import '../css/auth.css'
import { api, setToken } from '../lib/api.js'


export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup'
  const [message, setMessage] = useState('')
  const [step, setStep] = useState('form')        // sign-up: 'form' then 'verify'
  const [pendingEmail, setPendingEmail] = useState('')
  const [code, setCode] = useState('')
  const [working, setWorking] = useState(false)
  const [wait, setWait] = useState(0)              // seconds until "Send again" works
  const navigate = useNavigate()

  useEffect(() => {
    if (wait <= 0) return undefined
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])

  function finishLogin(data) {
    setToken(data.token)
    window.localStorage.setItem('my-hub.session', JSON.stringify(data.user))
    navigate('/')
  }

  function updatePasswordMatch(form) {
    const password = form.elements.namedItem('password')
    const confirmation = form.elements.namedItem('confirmPassword')
    confirmation.setCustomValidity(
      !confirmation.value || confirmation.value === password.value ? '' : 'Passwords do not match.',
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    if (isSignup && formData.get('password') !== formData.get('confirmPassword')) {
      setMessage('Those passwords do not match. Please check and try again.')
      return
    }

    const email = String(formData.get('email')).trim().toLowerCase()
    const password = String(formData.get('password'))
    
    setWorking(true)
    try {
      setMessage('')
      if (isSignup) {
        // Step 1: send the code. The account is only created after the code is right.
        const name = String(formData.get('name')).trim()
        await api('/auth/signup/start', { method: 'POST', body: { name, email, password } })
        setPendingEmail(email)
        setCode('')
        setWait(60)
        setStep('verify')
        return
      }
      const data = await api('/auth/login', { method: 'POST', body: { email, password } })
      finishLogin(data)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setWorking(false)
    }
  }

  async function handleVerify(event) {
    event.preventDefault()
    setMessage('')
    setWorking(true)
    try {
      const data = await api('/auth/signup/verify', { method: 'POST', body: { email: pendingEmail, code: code.trim() } })
      finishLogin(data)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setWorking(false)
    }
  }

  async function handleResend() {
    setMessage('')
    try {
      await api('/auth/signup/resend', { method: 'POST', body: { email: pendingEmail } })
      setWait(60)
      setMessage('A new code is on its way.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  function startOver() {
    setStep('form')
    setCode('')
    setMessage('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <aside className="auth-promo" aria-label="About My Hub">
          <div className="auth-promo-orb auth-promo-orb-one" />
          <div className="auth-promo-orb auth-promo-orb-two" />
          <div className="auth-promo-content">
            <span className="auth-promo-mark"><Icon name="grid" size={22} /></span>
            <p className="auth-promo-kicker">A little more organized</p>
            <h2>Make room for what matters.</h2>
            <p className="auth-promo-copy">Your tasks, notes, files, and everyday details, all together in one calm workspace.</p>
            <div className="auth-feature-list">
              <span><Icon name="checkSquare" size={17} />Tasks that stay on track</span>
              <span><Icon name="fileText" size={17} />Notes ready when you need them</span>
              <span><Icon name="folder" size={17} />Files in their place</span>
            </div>
          </div>
          <p className="auth-promo-footer">Your personal space, at your pace.</p>
        </aside>

        <div className="auth-form-panel">
          <Link className="auth-brand" to="/" aria-label="My Hub home">
            <span className="auth-brand-icon"><Icon name="grid" size={18} /></span>
            <span>My Hub</span>
          </Link>

          {isSignup && step === 'verify' ? (
            <>
              <div className="auth-heading">
                <p className="auth-eyebrow">CHECK YOUR EMAIL</p>
                <h1 id="auth-title">Verify your email</h1>
                <p>We sent a 6-digit code to <strong>{pendingEmail}</strong>. It works for 10 minutes. Check your spam folder if you do not see it.</p>
              </div>
              <form className="auth-form" onSubmit={handleVerify}>
                <label className="auth-field">
                  <span>6-digit code</span>
                  <input
                    autoComplete="one-time-code"
                    autoFocus
                    inputMode="numeric"
                    maxLength={6}
                    onChange={(event) => setCode(event.currentTarget.value.replace(/\D/g, ''))}
                    pattern="\d{6}"
                    placeholder="123456"
                    required
                    value={code}
                  />
                </label>
                <button className="auth-submit" disabled={working || code.length !== 6} type="submit">
                  {working ? 'Checking…' : 'Verify and create account'}
                  <span aria-hidden="true">→</span>
                </button>
                {message && <p className="auth-message" role="status">{message}</p>}
              </form>
              <p className="auth-switch">
                Did not get it?{' '}
                {wait > 0
                  ? <span>Send again in {wait}s</span>
                  : <button className="auth-link-button" onClick={handleResend} type="button">Send it again</button>}
              </p>
              <p className="auth-switch">
                Wrong email?{' '}
                <button className="auth-link-button" onClick={startOver} type="button">Go back</button>
              </p>
            </>
          ) : (
          <>
          <div className="auth-heading">
            <p className="auth-eyebrow">{isSignup ? 'GET STARTED' : 'WELCOME BACK'}</p>
            <h1 id="auth-title">{isSignup ? 'Create your account' : 'Sign in to your account'}</h1>
            <p>{isSignup ? 'Set up your space and keep everything in one place.' : 'Pick up where you left off in your personal hub.'}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && (
              <label className="auth-field">
                <span>Your name</span>
                <input autoComplete="name" name="name" placeholder="Jordan Lee" required />
              </label>
            )}
            <label className="auth-field">
              <span>Email address</span>
              <input autoComplete="email" name="email" placeholder="you@example.com" required type="email" />
            </label>
            <label className="auth-field">
              <span>Password</span>
              <PasswordInput
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 8 : undefined}
                name="password"
                onChange={(event) => {
                  if (isSignup) updatePasswordMatch(event.currentTarget.form)
                }}
                placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                required
              />
            </label>
            {isSignup && (
              <label className="auth-field">
                <span>Confirm password</span>
                <PasswordInput
                  autoComplete="new-password"
                  minLength={8}
                  name="confirmPassword"
                  onChange={(event) => updatePasswordMatch(event.currentTarget.form)}
                  placeholder="Re-enter your password"
                  required
                />
              </label>
            )}

            {!isSignup && (
              <div className="auth-options">
                <label className="auth-remember">
                  <input name="remember" type="checkbox" />
                  <span>Remember me</span>
                </label>
                <Link className="auth-forgot" to="/forgot-password">Forgot password?</Link>
              </div>
            )}

            <button className="auth-submit" disabled={working} type="submit">
              {working ? 'Please wait…' : isSignup ? 'Send verification code' : 'Sign in'}
              <span aria-hidden="true">→</span>
            </button>
            {message && <p className="auth-message" role="status">{message}</p>}
          </form>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New to My Hub?'}
            {' '}
            <Link to={isSignup ? '/login' : '/signup'}>{isSignup ? 'Sign in' : 'Create an account'}</Link>
          </p>
          <Link className="auth-home-link" to="/">Continue to dashboard</Link>
          </>
          )}
        </div>
      </section>
    </main>
  )
}