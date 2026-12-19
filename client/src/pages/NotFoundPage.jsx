import { Link } from 'react-router-dom'
import { getToken } from '../lib/api.js'
import '../css/guest.css'

// Shown for any address that does not exist
export default function NotFoundPage() {
  const signedIn = Boolean(getToken())
  return (
    <div className="guest-page">
      <main className="guest-main notfound">
        <p className="guest-eyebrow">ERROR 404</p>
        <h1 className="notfound-title">Page not found</h1>
        <p className="notfound-text">
          The page you are looking for does not exist, or the link was typed wrong.
        </p>
        <div className="notfound-actions">
          <Link className="notfound-btn notfound-btn-main" to={signedIn ? '/' : '/guest'}>
            {signedIn ? 'Go to my dashboard' : 'Open a team with a code'}
          </Link>
          {!signedIn && (
            <Link className="notfound-btn" to="/login">Sign in</Link>
          )}
        </div>
      </main>
    </div>
  )
}