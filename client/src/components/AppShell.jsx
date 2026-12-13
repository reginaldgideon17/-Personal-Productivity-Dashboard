import Icon from './Icon.jsx'
import StorageMeter from './StorageMeter.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, clearToken, getToken } from '../lib/api.js'
import '../css/sharing.css'
const navigation = [
  { label: 'Overview', icon: 'home', href: '/' },
  { label: 'Passwords', icon: 'lock', href: '/passwords' },
  { label: 'Files', icon: 'folder', href: '/files' },
  { label: 'To-do list', icon: 'checkSquare', href: '/todo' },
  { label: 'Notes', icon: 'fileText', href: '/notes' },
  { label: 'Sharing', icon: 'users', href: '/sharing' },
]

function getProfile() {
  try {
    const savedProfile = JSON.parse(
      window.localStorage.getItem('my-hub.session')
      || window.sessionStorage.getItem('my-hub.session')
      || 'null'
    )
    return {
      name: typeof savedProfile?.name === 'string' && savedProfile.name.trim()
        ? savedProfile.name.trim()
        : 'Reggie',
      email: typeof savedProfile?.email === 'string' ? savedProfile.email : '',
    }
  } catch {
    return { name: 'Reggie', email: '' }
  }
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export default function AppShell({
  activePage,
  children,
  storageUsage: pageStorageUsage,
  storageError: pageStorageError = '',
}) {
  const navigate = useNavigate()
  const profileRef = useRef(null)
  const [profile, setProfile] = useState(getProfile)
  const [profileOpen, setProfileOpen] = useState(false)
  const [remoteStorageUsage, setRemoteStorageUsage] = useState(null)
  const [remoteStorageError, setRemoteStorageError] = useState('')
  const isFilesPage = activePage === 'Files'
  const storageUsage = isFilesPage ? pageStorageUsage : remoteStorageUsage
  const storageError = isFilesPage ? pageStorageError : remoteStorageError

  useEffect(() => {
    if (!getToken()) navigate('/login')
  }, [navigate])

  useEffect(() => {
    if (isFilesPage || !getToken()) return undefined

    let cancelled = false
    api('/files/usage')
      .then((response) => {
        if (!cancelled) setRemoteStorageUsage(response.data)
      })
      .catch((error) => {
        if (!cancelled) setRemoteStorageError(error.message)
      })

    return () => { cancelled = true }
  }, [isFilesPage])

  useEffect(() => {
    if (!profileOpen) return undefined

    function closeOnOutsideClick(event) {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false)
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') setProfileOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileOpen])

  function handleLogout() {
    clearToken()
    window.localStorage.removeItem('my-hub.session')
    window.sessionStorage.removeItem('my-hub.session')
    setProfileOpen(false)
    navigate('/login')
  }

  function toggleProfile() {
    setProfile(getProfile())
    setProfileOpen((open) => !open)
  }

  return (
    <div className="hub-app">
      <div className="hub-shell">
        <header className="hub-topbar">
          <Link className="hub-brand" to="/">
            <span className="hub-brand-icon"><Icon name="grid" size={20} /></span>
            <span>My Hub</span>
          </Link>

          <div className="hub-topbar-tools">
            <Link aria-label="Sharing" className="topbar-icon" title="Sharing" to="/sharing">
              <Icon name="users" size={19} />
            </Link>
            <Link aria-label="Settings" className="topbar-icon" title="Settings" to="/settings">
              <Icon name="settings" size={19} />
            </Link>
            <div className="profile-control" ref={profileRef}>
              <button
                aria-controls="profile-menu"
                aria-expanded={profileOpen}
                aria-label={`Open profile menu for ${profile.name}`}
                className="profile-trigger"
                onClick={toggleProfile}
                type="button"
              >
                <span className="profile-avatar">{getInitials(profile.name)}</span>
                <span className="profile-trigger-copy">
                  <strong>{profile.name}</strong>
                  <small>{profile.email || 'Personal workspace'}</small>
                </span>
                <Icon className="profile-chevron" name="chevronDown" size={16} />
              </button>
              {profileOpen && (
                <div aria-label="Profile options" className="profile-menu" id="profile-menu">
                  <div className="profile-menu-heading">
                    <span className="profile-avatar">{getInitials(profile.name)}</span>
                    <span>
                      <strong>{profile.name}</strong>
                      <small>{profile.email || 'Personal workspace'}</small>
                    </span>
                  </div>
                  <Link
                    className="profile-menu-item"
                    onClick={() => setProfileOpen(false)}
                    to="/settings"
                  >
                    <Icon name="settings" size={17} />
                    <span>Settings</span>
                  </Link>
                  <button className="profile-menu-item profile-menu-logout" onClick={handleLogout} type="button">
                    <Icon name="logout" size={17} />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <aside className="hub-sidebar">
          <Link className="hub-upload" to="/files">
            <Icon name="upload" size={17} />
            <span>Upload files</span>
          </Link>

          <nav className="hub-nav" aria-label="Main navigation">
            {navigation.map((item) => (
              <Link className="hub-nav-item" data-active={activePage === item.label} to={item.href} key={item.label}>
                <span className="hub-nav-icon"><Icon name={item.icon} size={19} /></span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="hub-sidebar-bottom">
            <StorageMeter
              error={storageError}
              loading={!storageUsage && !storageError}
              title="Storage details"
              usage={storageUsage}
            />
          </div>
        </aside>

        <main className="hub-main">{children}</main>
      </div>
    </div>
  )
}