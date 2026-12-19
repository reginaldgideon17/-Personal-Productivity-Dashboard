import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FileViewer, { downloadFile, fileBadge, formatWhen } from '../components/FileViewer.jsx'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'
import formatSize from '../lib/formatSize.js'
import '../css/shared.css'
import '../css/files.css'
import '../css/sharing.css'
import '../css/guest.css'

const STORAGE_KEY = 'my-hub.guest-teams'

function readSaved() {
  try {
    const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function writeSaved(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 20)))
  } catch {
    // saving is only a convenience
  }
}

// Accepts a whole pasted link, or a code typed like "482-193" or "ABC DEF GHJ"
function readCode(text) {
  let value = String(text).trim()
  if (value.includes('/')) value = value.replace(/\/+$/, '').split('/').pop()
  value = value.replace(/\s+/g, '')
  return /^[A-Za-z0-9_-]{6,64}$/.test(value) ? value : ''
}

function GuestTopBar() {
  return (
    <header className="guest-topbar">
      <Link className="guest-brand" to="/guest">
        <span className="guest-brand-icon"><Icon name="grid" size={18} /></span>
        <span>My Hub</span>
        <span className="guest-pill">Guest</span>
      </Link>
      <nav className="guest-actions">
        <Link className="guest-link" to="/login">Sign in</Link>
        <Link className="action-button action-button-primary" to="/signup">Create account</Link>
      </nav>
    </header>
  )
}

/* ---------- landing: enter a team code ---------- */

function Landing() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const saved = readSaved()

  function open(event) {
    event.preventDefault()
    const code = readCode(text)
    if (!code) return setError('Type the team code or paste the link you were given.')
    navigate(`/guest/${code}`)
  }

  function forget(code) {
    writeSaved(readSaved().filter((team) => team.code !== code))
    navigate('/guest', { replace: true, state: { refreshed: Date.now() } })
  }

  return (
    <>
      <section className="guest-hero">
        <p className="guest-eyebrow">NO ACCOUNT NEEDED</p>
        <h1>Open your team's files</h1>
        <p className="guest-sub">Type the team code your class admin gave you, like 482-193, or paste their link. You can read and download the shared slides straight away.</p>
        <form className="guest-open" onSubmit={open}>
          <input
            aria-label="Team code or link"
            onChange={(event) => { setText(event.currentTarget.value); setError('') }}
            placeholder="Team code, e.g. 482-193"
            value={text}
          />
          <button className="action-button action-button-primary" type="submit">Open team</button>
        </form>
        {error && <p className="files-error" role="alert">{error}</p>}
      </section>

      {saved.length > 0 && (
        <section className="guest-section">
          <h2 className="files-label">Teams you opened</h2>
          <div className="guest-team-grid">
            {saved.map((team) => (
              <article className="guest-team-card" key={team.code}>
                <Link className="guest-team-open" to={`/guest/${team.code}`}>
                  <span className="guest-team-avatar">{team.name.charAt(0).toUpperCase()}</span>
                  <span>
                    <strong>{team.name}</strong>
                    <small>Shared by {team.owner_name}</small>
                  </span>
                </Link>
                <button aria-label={`Remove ${team.name} from this list`} className="icon-button" onClick={() => forget(team.code)} title="Remove" type="button">
                  <Icon name="trash" size={15} />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="guest-section guest-explain">
        <div><Icon name="eye" size={20} /><strong>Read</strong><span>Open slides, PDFs and study guides right on the page.</span></div>
        <div><Icon name="download" size={20} /><strong>Download</strong><span>Save any file to your phone or laptop.</span></div>
        <div><Icon name="lock" size={20} /><strong>Safe</strong><span>Guests can only look. Nothing can be changed or deleted.</span></div>
      </section>
    </>
  )
}

/* ---------- a team's shared folders ---------- */

function TeamView({ code }) {
  const [team, setTeam] = useState(null)
  const [folders, setFolders] = useState([])
  const [files, setFiles] = useState([])
  const [openFolder, setOpenFolder] = useState(null)
  const [folderFiles, setFolderFiles] = useState([])
  const [viewing, setViewing] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [needsPass, setNeedsPass] = useState(false)
  const [pass, setPass] = useState('')
  const base = `/guest/teams/${code}`
  const fileBase = `${base}/files`

  const load = useCallback(async () => {
    try {
      const data = await api(base)
      setTeam(data.data.team)
      setFolders(data.data.folders)
      setFiles(data.data.files)
      const rest = readSaved().filter((item) => item.code !== code)
      writeSaved([{ code, name: data.data.team.name, owner_name: data.data.team.owner_name }, ...rest])
    } catch (error) {
      setNeedsPass(Boolean(error.needsPasscode))
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }, [base, code])

  useEffect(() => {
    load()
  }, [load])

  async function openSharedFolder(folder) {
    try {
      setError('')
      const data = await api(`${base}/folders/${folder.id}/files`)
      setFolderFiles(data.data.files.map((file) => ({ ...file, owner_name: folder.owner_name })))
      setOpenFolder(folder)
      setSearch('')
    } catch (error) {
      setError(error.message)
    }
  }

  async function handleDownload(file) {
    try {
      await downloadFile(file, fileBase)
    } catch (error) {
      setError(error.message)
    }
  }

  function unlock(event) {
    event.preventDefault()
    if (!pass.trim()) return
    try {
      window.sessionStorage.setItem('my-hub.guest-pass', pass.trim())
    } catch {
      // private mode: the passcode will not be remembered
    }
    setError('')
    setLoading(true)
    load()
  }

  if (loading) return <p className="files-empty">Loading…</p>
  if (!team && needsPass) {
    return (
      <section className="guest-hero">
        <p className="guest-eyebrow">PASSCODE NEEDED</p>
        <h1>This team is protected</h1>
        <p className="guest-sub">Ask your class admin for the passcode.</p>
        <form className="guest-open" onSubmit={unlock}>
          <input aria-label="Passcode" autoComplete="off" autoFocus onChange={(event) => { setPass(event.target.value); setError('') }} placeholder="Passcode" type="password" value={pass} />
          <button className="action-button action-button-primary" type="submit">Unlock</button>
        </form>
        {error && error !== 'This team needs a passcode.' && <p className="files-error" role="alert">{error}</p>}
      </section>
    )
  }
  if (!team) {
    return (
      <section className="guest-hero">
        <h1>We could not open that team</h1>
        <p className="guest-sub">{error || 'The link may have been turned off or is not right.'}</p>
        <Link className="action-button action-button-primary" to="/guest">Try another code</Link>
      </section>
    )
  }

  const query = search.toLowerCase()
  const shownFolders = folders.filter((folder) => folder.name.toLowerCase().includes(query))
  const shownFiles = (openFolder ? folderFiles : files).filter((file) => file.name.toLowerCase().includes(query))

  return (
    <>
      <div className="guest-team-head">
        <div>
          <Link className="guest-back" to="/guest">← All teams</Link>
          <h1>{team.name}</h1>
          <p className="guest-sub">Shared by {team.owner_name} · view and download only</p>
        </div>
        <label className="guest-search">
          <Icon name="search" size={16} />
          <input
            aria-label="Search files"
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder={openFolder ? 'Search this folder' : 'Search folders and files'}
            value={search}
          />
        </label>
      </div>

      {error && <p className="files-error" role="alert">{error}</p>}

      {!openFolder && (
        <section className="files-block">
          <h2 className="files-label">Folders</h2>
          <div className="folders-grid wrap">
            {shownFolders.map((folder) => (
              <button className="folder-card" key={folder.id} onClick={() => openSharedFolder(folder)} type="button">
                <span className="folder-card-top">{folder.file_count} {folder.file_count === 1 ? 'file' : 'files'}</span>
                <span className="folder-card-bottom">
                  <small>FROM {folder.owner_name.toUpperCase()}</small>
                  <strong>{folder.name}</strong>
                </span>
              </button>
            ))}
            {shownFolders.length === 0 && <p className="files-empty">{search ? 'No folders match your search.' : 'Nothing has been shared with this team yet.'}</p>}
          </div>
        </section>
      )}

      {(openFolder || shownFiles.length > 0) && (
        <section className="files-block">
          <div className="files-label-row">
            <h2 className="files-label">{openFolder ? `${openFolder.name} · from ${openFolder.owner_name}` : 'Shared files'}</h2>
            {openFolder && (
              <span className="files-label-actions">
                <button className="text-button guest-back-btn" onClick={() => setOpenFolder(null)} type="button" style={{}}>Back to folders</button>
              </span>
            )}
          </div>
          <div className="file-table" role="table">
            <div className="file-table-head" role="row">
              <span>Name</span>
              <span className="col-folder">Shared by</span>
              <span className="col-date">Last modified</span>
              <span className="col-size">File size</span>
              <span className="col-actions" />
            </div>
            {shownFiles.map((file) => {
              const { label, tone } = fileBadge(file)
              return (
                <div className="file-row" key={file.id} role="row">
                  <button className="file-cell-name" onClick={() => setViewing(file)} type="button">
                    <span className={`file-badge tone-${tone}`}>{label}</span>
                    <span className="file-name-text">
                      <strong>{file.name}</strong>
                      <small>{formatSize(file.size_bytes)}</small>
                    </span>
                  </button>
                  <span className="file-cell col-folder">{file.owner_name || ''}</span>
                  <span className="file-cell col-date">{formatWhen(file.created_at)}</span>
                  <span className="file-cell col-size">{formatSize(file.size_bytes)}</span>
                  <span className="file-cell col-actions">
                    <button aria-label={`Read ${file.name}`} className="icon-button" onClick={() => setViewing(file)} title="Read" type="button"><Icon name="eye" size={16} /></button>
                    <button aria-label={`Download ${file.name}`} className="icon-button" onClick={() => handleDownload(file)} title="Download" type="button"><Icon name="download" size={16} /></button>
                  </span>
                </div>
              )
            })}
            {shownFiles.length === 0 && <p className="files-empty">{search ? 'No files match your search.' : 'This folder is empty right now.'}</p>}
          </div>
        </section>
      )}

      {viewing && <FileViewer basePath={fileBase} file={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

export default function GuestPage() {
  const { code } = useParams()
  return (
    <div className="guest-page">
      <GuestTopBar />
      <main className="guest-main">
        {code ? <TeamView code={code} key={code} /> : <Landing />}
      </main>
      <footer className="guest-footer">Guests can only read and download. Want to share your own files? <Link to="/signup">Create a free account</Link>.</footer>
    </div>
  )
}