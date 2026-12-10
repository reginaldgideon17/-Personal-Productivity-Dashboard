import { useEffect, useState } from 'react'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'
import {
  decryptItem, deriveKey, encryptItem, makeCheck, newSalt, verifyKey,
} from '../lib/vaultCrypto.js'
import '../css/shared.css'
import '../css/passwords.css'

const categoryNames = ['School', 'Social', 'Money', 'Other']
const emptyDraft = { name: '', account: '', category: 'Other', password: '' }
const MIN_MASTER_LENGTH = 10
const IDLE_MINUTES = 5

function PasswordRow({ item, visible, onToggle, onCopy, onEdit, onDelete }) {
  return (
    <div className="password-row">
      <span className="password-letter">{item.name.charAt(0).toUpperCase()}</span>
      <span className="password-account"><strong>{item.name}</strong><small>{item.account}</small></span>
      <span className="password-dots">{visible ? item.password : '••••••••••••'}</span>
      <div className="password-actions">
        <ActionButton
          ariaLabel={visible ? `Hide ${item.name} password` : `Reveal ${item.name} password`}
          onClick={() => onToggle(item.id)}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={15} />&nbsp;{visible ? 'Hide' : 'Reveal'}
        </ActionButton>
        <ActionButton onClick={() => onCopy(item.password)}>Copy</ActionButton>
        <ActionButton onClick={() => onEdit(item)}>Edit</ActionButton>
        <ActionButton ariaLabel={`Delete ${item.name}`} onClick={() => onDelete(item)}>
          <Icon name="trash" size={15} />
        </ActionButton>
      </div>
    </div>
  )
}

export default function PasswordsPage() {
  // 'loading' -> 'setup' (first time) or 'locked' -> 'unlocked'
  const [status, setStatus] = useState('loading')
  const [settings, setSettings] = useState(null)   // salt + check value from the server
  const [key, setKey] = useState(null)             // the AES key. Memory only. Gone on refresh.
  const [passwords, setPasswords] = useState([])   // decrypted logins, memory only
  const [loadError, setLoadError] = useState('')

  const [masterPassword, setMasterPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [lockError, setLockError] = useState('')
  const [working, setWorking] = useState(false)

  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const [draft, setDraft] = useState(emptyDraft)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  const categories = [
    { name: 'All', label: `All ${passwords.length}` },
    ...categoryNames.map((name) => ({
      name,
      label: `${name} ${passwords.filter((item) => item.category === name).length}`,
    })),
  ]
  const visibleItems = passwords.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category
    const matchesSearch = `${item.name} ${item.account}`.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  })

  async function loadSettings() {
    try {
      const response = await api('/vault/settings')
      setSettings(response.data)
      setStatus(response.data ? 'locked' : 'setup')
    } catch (error) {
      setLoadError(error.message)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  // Forget everything that was decrypted
  function lockVault() {
    setKey(null)
    setPasswords([])
    setVisiblePasswords({})
    setShowForm(false)
    setDraft(emptyDraft)
    setMasterPassword('')
    setConfirmPassword('')
    setActionMessage('')
    setStatus('locked')
  }

  // Lock by itself after a few minutes with no clicks or key presses
  useEffect(() => {
    if (status !== 'unlocked') return undefined

    let timer
    function restartTimer() {
      window.clearTimeout(timer)
      timer = window.setTimeout(lockVault, IDLE_MINUTES * 60 * 1000)
    }

    restartTimer()
    window.addEventListener('pointerdown', restartTimer)
    window.addEventListener('keydown', restartTimer)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', restartTimer)
      window.removeEventListener('keydown', restartTimer)
    }
  }, [status])

  async function loadItems(vaultKey) {
    const response = await api('/vault/items')
    const opened = []
    let failed = 0
    for (const row of response.data) {
      try {
        const item = await decryptItem(vaultKey, row)
        opened.push({ ...item, id: row.id })
      } catch {
        failed += 1
      }
    }
    setPasswords(opened)
    if (failed > 0) setActionMessage(`${failed} saved login(s) could not be opened.`)
  }

  async function createVault(event) {
    event.preventDefault()
    setLockError('')
    if (masterPassword.length < MIN_MASTER_LENGTH) {
      setLockError(`Use at least ${MIN_MASTER_LENGTH} characters.`)
      return
    }
    if (masterPassword !== confirmPassword) {
      setLockError('The two passwords do not match.')
      return
    }
    if (!understood) {
      setLockError('Please tick the box to confirm you understand.')
      return
    }

    setWorking(true)
    try {
      const salt = newSalt()
      const vaultKey = await deriveKey(masterPassword, salt)
      const check = await makeCheck(vaultKey)
      const response = await api('/vault/settings', { method: 'POST', body: { salt, ...check } })
      setSettings(response.data)
      setKey(vaultKey)
      setPasswords([])
      setMasterPassword('')
      setConfirmPassword('')
      setStatus('unlocked')
    } catch (error) {
      setLockError(error.message)
    } finally {
      setWorking(false)
    }
  }

  async function unlockVault(event) {
    event.preventDefault()
    setLockError('')
    setWorking(true)
    try {
      const vaultKey = await deriveKey(masterPassword, settings.salt)
      const correct = await verifyKey(vaultKey, settings.check_iv, settings.check_data)
      if (!correct) {
        setLockError('Wrong master password.')
        return
      }
      await loadItems(vaultKey)
      setKey(vaultKey)
      setMasterPassword('')
      setStatus('unlocked')
    } catch (error) {
      setLockError(error.message)
    } finally {
      setWorking(false)
    }
  }

  function startNewLogin() {
    setDraft(emptyDraft)
    setEditingId(null)
    setFormError('')
    setActionMessage('')
    setShowForm(true)
  }

  function startEditing(item) {
    setDraft({ name: item.name, account: item.account, category: item.category, password: item.password })
    setEditingId(item.id)
    setFormError('')
    setActionMessage('')
    setShowForm(true)
  }

  async function saveLogin(event) {
    event.preventDefault()
    const login = {
      name: draft.name.trim(),
      account: draft.account.trim(),
      category: draft.category,
      password: draft.password.trim(),
    }

    if (!login.name || !login.password) {
      setFormError('Enter a name and password.')
      return
    }

    try {
      setFormError('')
      const scrambled = await encryptItem(key, login)   // encrypted here, in the browser
      if (editingId === null) {
        const row = await api('/vault/items', { method: 'POST', body: scrambled })
        setPasswords((current) => [{ ...login, id: row.id }, ...current])
      } else {
        await api(`/vault/items/${editingId}`, { method: 'PUT', body: scrambled })
        setPasswords((current) => current.map((item) => (
          item.id === editingId ? { ...login, id: editingId } : item
        )))
      }
      setShowForm(false)
    } catch (error) {
      setFormError(error.message)
    }
  }

  async function deleteLogin(item) {
    if (!window.confirm(`Delete the login "${item.name}"?`)) return
    try {
      setActionMessage('')
      await api(`/vault/items/${item.id}`, { method: 'DELETE' })
      setPasswords((current) => current.filter((entry) => entry.id !== item.id))
      setVisiblePasswords((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
    } catch (error) {
      setActionMessage(error.message)
    }
  }

  function togglePassword(id) {
    setVisiblePasswords((current) => ({ ...current, [id]: !current[id] }))
  }

  async function copyPassword(password) {
    try {
      await navigator.clipboard.writeText(password)
      setActionMessage('Password copied to clipboard.')
    } catch {
      setActionMessage('Could not access the clipboard. Check your browser permissions.')
    }
  }

  const unlocked = status === 'unlocked'
  let subtitle = 'Encrypted in your browser'
  if (unlocked) subtitle = `${passwords.length} saved ${passwords.length === 1 ? 'login' : 'logins'}`

  return (
    <AppShell activePage="Passwords">
      <div className="passwords-content">
        <PageHeader
          title="Passwords"
          subtitle={subtitle}
          searchPlaceholder="Search logins"
          searchValue={search}
          onSearch={(event) => setSearch(event.currentTarget.value)}
          action={unlocked && (
            <>
              <ActionButton onClick={lockVault}>
                <Icon name="lock" size={15} />&nbsp;Lock
              </ActionButton>
              <ActionButton onClick={startNewLogin} variant="primary">Add login</ActionButton>
            </>
          )}
        />

        {loadError && <p className="password-message" role="alert">{loadError}</p>}

        {status === 'loading' && !loadError && <p className="passwords-empty">Loading your vault…</p>}

        {(status === 'setup' || status === 'locked') && (
          <section className="vault-lock">
            <span className="vault-lock-icon"><Icon name="lock" size={26} /></span>
            <h2>{status === 'setup' ? 'Create your master password' : 'Your vault is locked'}</h2>
            <p>
              {status === 'setup'
                ? 'This password locks everything in your vault. It stays in your browser, so the server and the database only ever store scrambled data.'
                : 'Enter your master password to unlock your logins.'}
            </p>

            <form onSubmit={status === 'setup' ? createVault : unlockVault}>
              <label>
                Master password
                <input
                  autoComplete={status === 'setup' ? 'new-password' : 'current-password'}
                  autoFocus
                  onChange={(event) => setMasterPassword(event.currentTarget.value)}
                  required
                  type="password"
                  value={masterPassword}
                />
              </label>
              {status === 'setup' && (
                <>
                  <label>
                    Confirm master password
                    <input
                      autoComplete="new-password"
                      onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                      required
                      type="password"
                      value={confirmPassword}
                    />
                  </label>
                  <label className="vault-check">
                    <input checked={understood} onChange={(event) => setUnderstood(event.currentTarget.checked)} type="checkbox" />
                    <span>I understand that if I forget this password, nobody can recover my vault.</span>
                  </label>
                </>
              )}
              {lockError && <p className="password-message" role="alert">{lockError}</p>}
              <ActionButton type="submit" variant="primary">
                {working ? 'Working…' : status === 'setup' ? 'Create vault' : 'Unlock'}
              </ActionButton>
            </form>
          </section>
        )}

        {unlocked && (
          <>
            <div className="password-notice">
              <Icon name="shield" size={19} />
              <span>Your logins are encrypted in this browser before they are saved. The vault locks again after {IDLE_MINUTES} minutes of no activity.</span>
            </div>
            {actionMessage && <p className="password-message" role="status">{actionMessage}</p>}

            {showForm && (
              <form className="password-form" onSubmit={saveLogin}>
                <label>
                  Name
                  <input autoComplete="off" onChange={(event) => setDraft({ ...draft, name: event.currentTarget.value })} required value={draft.name} />
                </label>
                <label>
                  Account
                  <input autoComplete="off" onChange={(event) => setDraft({ ...draft, account: event.currentTarget.value })} value={draft.account} />
                </label>
                <label>
                  Category
                  <select onChange={(event) => setDraft({ ...draft, category: event.currentTarget.value })} value={draft.category}>
                    {categoryNames.map((name) => <option key={name}>{name}</option>)}
                  </select>
                </label>
                <label>
                  Password
                  <input autoComplete="new-password" onChange={(event) => setDraft({ ...draft, password: event.currentTarget.value })} required type="password" value={draft.password} />
                </label>
                {formError && <p className="password-message" role="alert">{formError}</p>}
                <div className="password-form-actions">
                  <ActionButton onClick={() => setShowForm(false)}>Cancel</ActionButton>
                  <ActionButton type="submit" variant="primary">{editingId === null ? 'Save login' : 'Update login'}</ActionButton>
                </div>
              </form>
            )}

            <div className="password-categories">
              {categories.map((item) => (
                <button
                  aria-pressed={category === item.name}
                  className={`category-chip${category === item.name ? ' is-selected' : ''}`}
                  key={item.name}
                  onClick={() => setCategory(item.name)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <section className="password-list">
              {visibleItems.map((item) => (
                <PasswordRow
                  item={item}
                  key={item.id}
                  onCopy={copyPassword}
                  onDelete={deleteLogin}
                  onEdit={startEditing}
                  onToggle={togglePassword}
                  visible={Boolean(visiblePasswords[item.id])}
                />
              ))}
              {visibleItems.length === 0 && <p className="passwords-empty">{search ? 'No logins match your search.' : 'No saved logins yet. Add one to get started.'}</p>}
            </section>
          </>
        )}
      </div>
    </AppShell>
  )
}