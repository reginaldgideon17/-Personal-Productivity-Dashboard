import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import '../css/shared.css'
import '../css/auth.css'
import { api } from '../lib/api.js'

export default function ForgotPasswordPage() {
  // 'email' -> 'reset' -> 'done'
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)

  async function requestCode(event) {
    event.preventDefault()
    setMessage('')
    setNotice('')
    setWorking(true)
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim().toLowerCase() } })
      setStep('reset')
      setNotice('If that email has an account, we sent a 6-digit code to it. It works for 10 minutes.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setWorking(false)
    }
  }

  async function resendCode() {
    setMessage('')
    setNotice('')
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim().toLowerCase() } })
      setNotice('A new code was sent if that email has an account. Wait a minute between requests.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function resetPassword(event) {
    event.preventDefault()
    setMessage('')
    if (newPassword !== confirmPassword) {
      setMessage('Those passwords do not match. Please check and try again.')
      return
    }
    setWorking(true)
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), code: code.trim(), newPassword },
      })
      setStep('done')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setWorking(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-single" aria-labelledby="forgot-title">
        <div className="auth-form-panel">
          <Link className="auth-brand" to="/" aria-label="My Hub home">
            <span className="auth-brand-icon"><Icon name="grid" size={18} /></span>
            <span>My Hub</span>
          </Link>

          {step === 'email' && (
            <>
              <div className="auth-heading">
                <p className="auth-eyebrow">FORGOT PASSWORD</p>
                <h1 id="forgot-title">Reset your password</h1>
                <p>Enter the email you signed up with and we will send you a 6-digit code.</p>
              </div>
              <form className="auth-form" onSubmit={requestCode}>
                <label className="auth-field">
                  <span>Email address</span>
                  <input
                    autoComplete="email"
                    autoFocus
                    onChange={(event) => setEmail(event.currentTarget.value)}
                    placeholder="you@gmail.com"
                    required
                    type="email"
                    value={email}
                  />
                </label>
                <button className="auth-submit" disabled={working} type="submit">
                  {working ? 'Sending…' : 'Send code'}
                  <span aria-hidden="true">→</span>
                </button>
                {message && <p className="auth-message" role="alert">{message}</p>}
              </form>
            </>
          )}

          {step === 'reset' && (
            <>
              <div className="auth-heading">
                <p className="auth-eyebrow">CHECK YOUR EMAIL</p>
                <h1 id="forgot-title">Enter your code</h1>
                <p>{notice}</p>
              </div>
              <form className="auth-form" onSubmit={resetPassword}>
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
                <label className="auth-field">
                  <span>New password</span>
                  <PasswordInput
                    autoComplete="new-password"
                    minLength={8}
                    onChange={(event) => setNewPassword(event.currentTarget.value)}
                    placeholder="At least 8 characters"
                    required
                    value={newPassword}
                  />
                </label>
                <label className="auth-field">
                  <span>Confirm new password</span>
                  <PasswordInput
                    autoComplete="new-password"
                    minLength={8}
                    onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                    placeholder="Re-enter your new password"
                    required
                    value={confirmPassword}
                  />
                </label>
                <button className="auth-submit" disabled={working} type="submit">
                  {working ? 'Saving…' : 'Change password'}
                  <span aria-hidden="true">→</span>
                </button>
                {message && <p className="auth-message" role="alert">{message}</p>}
              </form>
              <p className="auth-switch">
                Did not get a code?{' '}
                <button className="auth-link-button" onClick={resendCode} type="button">Send it again</button>
              </p>
            </>
          )}

          {step === 'done' && (
            <>
              <div className="auth-heading">
                <p className="auth-eyebrow">ALL DONE</p>
                <h1 id="forgot-title">Password changed</h1>
                <p>You can sign in with your new password now.</p>
              </div>
              <Link className="auth-submit auth-submit-link" to="/login">
                Go to sign in
                <span aria-hidden="true">→</span>
              </Link>
            </>
          )}

          {step !== 'done' && (
            <p className="auth-switch">
              Remembered it? <Link to="/login">Back to sign in</Link>
            </p>
          )}
        </div>
      </section>
    </main>
  )
}