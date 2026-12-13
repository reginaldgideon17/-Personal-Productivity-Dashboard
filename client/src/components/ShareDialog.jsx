import { useEffect, useState } from 'react'
import ActionButton from './ActionButton.jsx'
import { api } from '../lib/api.js'

// kind: 'folder' or 'file'     item: { id, name }
export default function ShareDialog({ kind, item, onClose }) {
  const [teams, setTeams] = useState([])
  const [shares, setShares] = useState([])
  const [target, setTarget] = useState('')        // a team id, or 'email'
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const idKey = kind === 'folder' ? 'folder_id' : 'file_id'

  async function load() {
    try {
      const [teamData, shareData] = await Promise.all([
        api('/sharing/teams'),
        api(`/sharing/shares?${idKey}=${item.id}`),
      ])
      const available = [...teamData.data.owned, ...teamData.data.joined]
      setTeams(available)
      setShares(shareData.data)
      setTarget((current) => current || (available.length ? String(available[0].id) : 'email'))
    } catch (error) {
      setError(error.message)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleShare(event) {
    event.preventDefault()
    setError('')
    setNote('')
    const body = { [idKey]: item.id }
    if (target === 'email') {
      if (!email.trim()) return setError('Type an email address')
      body.email = email.trim()
    } else {
      body.team_id = Number(target)
    }
    setBusy(true)
    try {
      const result = await api('/sharing/shares', { method: 'POST', body })
      setNote(result.already ? 'Already shared with them.' : 'Shared.')
      setEmail('')
      await load()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function stopSharing(share) {
    setError('')
    setNote('')
    try {
      await api(`/sharing/shares/${share.id}`, { method: 'DELETE' })
      await load()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <div className="viewer-backdrop" onClick={onClose}>
      <div className="share-dialog" onClick={(event) => event.stopPropagation()} role="dialog" aria-label={`Share ${item.name}`}>
        <h2>Share {kind === 'folder' ? 'folder' : 'file'}</h2>
        <p className="share-dialog-name">{item.name}</p>
        {kind === 'folder' && <p className="share-dialog-hint">People you share with always see what is in this folder now, including files you add later. They can view and download, not change.</p>}

        <form className="share-form" onSubmit={handleShare}>
          <label>
            <span>Share with</span>
            <select onChange={(event) => setTarget(event.currentTarget.value)} value={target}>
              {teams.map((team) => <option key={team.id} value={team.id}>Team: {team.name}</option>)}
              <option value="email">One person (by email)</option>
            </select>
          </label>
          {target === 'email' && (
            <label>
              <span>Their email</span>
              <input
                autoComplete="off"
                onChange={(event) => setEmail(event.currentTarget.value)}
                placeholder="friend@gmail.com"
                type="email"
                value={email}
              />
            </label>
          )}
          <ActionButton type="submit" variant="primary">{busy ? 'Sharing…' : 'Share'}</ActionButton>
        </form>
        {teams.length === 0 && <p className="share-dialog-hint">You are not in a team yet. Create one on the Sharing page to share with a whole class.</p>}

        {error && <p className="files-error" role="alert">{error}</p>}
        {note && <p className="share-note" role="status">{note}</p>}

        <h3>Shared with</h3>
        {shares.length === 0 && <p className="share-dialog-hint">Not shared with anyone yet.</p>}
        <ul className="share-list">
          {shares.map((share) => (
            <li key={share.id}>
              <span>{share.team_id ? `Team: ${share.team_name}` : share.email}</span>
              <button className="text-button text-button-danger" onClick={() => stopSharing(share)} type="button">Stop sharing</button>
            </li>
          ))}
        </ul>

        <div className="share-dialog-footer">
          <ActionButton onClick={onClose}>Done</ActionButton>
        </div>
      </div>
    </div>
  )
}