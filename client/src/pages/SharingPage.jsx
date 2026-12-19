import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import FileViewer, { downloadFile, fileBadge, formatWhen } from '../components/FileViewer.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'
import formatSize from '../lib/formatSize.js'
import '../css/shared.css'
import '../css/files.css'
import '../css/sharing.css'
import '../css/guest.css'

const SHARED_FILES = '/sharing/files'

function getMyEmail() {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem('my-hub.session') || window.sessionStorage.getItem('my-hub.session') || 'null'
    )
    return typeof saved?.email === 'string' ? saved.email.toLowerCase() : ''
  } catch {
    return ''
  }
}

function SharedFileRow({ file, onView, onDownload }) {
  const { label, tone } = fileBadge(file)
  return (
    <div className="file-row" role="row">
      <button className="file-cell-name" onClick={() => onView(file)} type="button">
        <span className={`file-badge tone-${tone}`}>{label}</span>
        <span className="file-name-text">
          <strong>{file.name}</strong>
          <small>{file.owner_name ? `From ${file.owner_name} · ` : ''}{formatSize(file.size_bytes)}</small>
        </span>
      </button>
      <span className="file-cell col-folder">{file.owner_name || ''}</span>
      <span className="file-cell col-date">{formatWhen(file.created_at)}</span>
      <span className="file-cell col-size">{formatSize(file.size_bytes)}</span>
      <span className="file-cell col-actions">
        <button aria-label={`View ${file.name}`} className="icon-button" onClick={() => onView(file)} title="View" type="button">
          <Icon name="eye" size={16} />
        </button>
        <button aria-label={`Download ${file.name}`} className="icon-button" onClick={() => onDownload(file)} title="Download" type="button">
          <Icon name="download" size={16} />
        </button>
      </span>
    </div>
  )
}

function FileTable({ files, onView, onDownload, empty }) {
  return (
    <div className="file-table" role="table">
      <div className="file-table-head" role="row">
        <span>Name</span>
        <span className="col-folder">Shared by</span>
        <span className="col-date">Last modified</span>
        <span className="col-size">File size</span>
        <span className="col-actions" />
      </div>
      {files.map((file) => <SharedFileRow file={file} key={file.id} onDownload={onDownload} onView={onView} />)}
      {files.length === 0 && <p className="files-empty">{empty}</p>}
    </div>
  )
}

/* ---------------- Shared with me ---------------- */

function SharedWithMe({ shared, search, setError }) {
  const [openFolder, setOpenFolder] = useState(null)      // { id, name, owner_name }
  const [folderFiles, setFolderFiles] = useState([])
  const [viewing, setViewing] = useState(null)
  const query = search.toLowerCase()

  async function openSharedFolder(folder) {
    try {
      setError('')
      const data = await api(`/sharing/folders/${folder.id}/files`)
      setFolderFiles(data.data.files.map((file) => ({ ...file, owner_name: data.data.folder.owner_name })))
      setOpenFolder(data.data.folder)
    } catch (error) {
      setError(error.message)
    }
  }

  async function handleDownload(file) {
    try {
      await downloadFile(file, SHARED_FILES)
    } catch (error) {
      setError(error.message)
    }
  }

  const folders = shared.folders.filter((folder) => folder.name.toLowerCase().includes(query))
  const files = shared.files.filter((file) => file.name.toLowerCase().includes(query))

  if (openFolder) {
    const visible = folderFiles.filter((file) => file.name.toLowerCase().includes(query))
    return (
      <>
        <section className="files-block">
          <div className="files-label-row">
            <h2 className="files-label">{openFolder.name} · from {openFolder.owner_name}</h2>
            <span className="files-label-actions">
              <button className="text-button" onClick={() => setOpenFolder(null)} type="button">Back to shared</button>
            </span>
          </div>
          <FileTable
            empty={search ? 'No files match your search.' : 'This folder is empty right now.'}
            files={visible}
            onDownload={handleDownload}
            onView={setViewing}
          />
        </section>
        {viewing && <FileViewer basePath={SHARED_FILES} file={viewing} onClose={() => setViewing(null)} />}
      </>
    )
  }

  return (
    <>
      <section className="files-block">
        <h2 className="files-label">Shared folders</h2>
        <div className="folders-grid wrap">
          {folders.map((folder) => (
            <button className="folder-card" key={folder.id} onClick={() => openSharedFolder(folder)} type="button">
              <span className="folder-card-top">{folder.file_count} {folder.file_count === 1 ? 'file' : 'files'}</span>
              <span className="folder-card-bottom">
                <small>FROM {folder.owner_name.toUpperCase()}</small>
                <strong>{folder.name}</strong>
              </span>
            </button>
          ))}
          {folders.length === 0 && (
            <p className="files-empty">{search ? 'No shared folders match your search.' : 'Nothing shared with you yet. When someone shares a folder with you or your team, it shows up here.'}</p>
          )}
        </div>
      </section>

      {(files.length > 0 || shared.files.length > 0) && (
        <section className="files-block">
          <h2 className="files-label">Shared files</h2>
          <FileTable empty="No files match your search." files={files} onDownload={handleDownload} onView={setViewing} />
        </section>
      )}
      {viewing && <FileViewer basePath={SHARED_FILES} file={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

/* ---------------- Teams ---------------- */

function MemberRow({ member, canRemove, onRemove }) {
  return (
    <li className="member-row">
      <span className="member-avatar">{(member.name || member.email).charAt(0).toUpperCase()}</span>
      <span className="member-text">
        <strong>{member.name || member.email}</strong>
        {member.name && <small>{member.email}</small>}
      </span>
      {member.status === 'pending' && <span className="chip chip-wait">Invited</span>}
      {canRemove && (
        <button className="text-button text-button-danger" onClick={() => onRemove(member)} type="button">Remove</button>
      )}
    </li>
  )
}

// 482-193 is easier to read out loud than 482193 (older 9-letter codes get dashes too)
function showCode(code) {
  if (/^\d{6}$/.test(code)) return `${code.slice(0, 3)}-${code.slice(3)}`
  return /^[a-z2-9]{9}$/.test(code) ? `${code.slice(0, 3)}-${code.slice(3, 6)}-${code.slice(6)}` : code
}

function GuestAccess({ team, reload, setError }) {
  const [copied, setCopied] = useState('')
  const [passcode, setPasscode] = useState('')
  const code = team.guest_code ? showCode(team.guest_code) : ''
  const link = code ? `${window.location.origin}/guest/${code}` : ''
  const message = `Open our class files here, no account needed: ${link}\nOr go to ${window.location.origin}/guest and type the code ${code}${team.has_passcode ? '\nIt also needs a passcode. Ask me for it.' : ''}`

  async function setEnabled(enabled, regenerate = false) {
    if (!enabled && !window.confirm('Turn off guest access? The code and link will stop working.')) return
    if (regenerate && !window.confirm('Make a new code? The old code and link will stop working.')) return
    try {
      setError('')
      await api(`/sharing/teams/${team.id}/guest`, { method: 'POST', body: { enabled, regenerate } })
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  async function savePasscode(value) {
    try {
      setError('')
      await api(`/sharing/teams/${team.id}/guest-passcode`, { method: 'POST', body: { passcode: value } })
      setPasscode('')
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      window.setTimeout(() => setCopied(''), 2000)
    } catch {
      setError('Could not copy. Select the text and copy it by hand.')
    }
  }

  async function share() {
    // Phones open their share sheet. Computers open WhatsApp.
    if (navigator.share) {
      try {
        await navigator.share({ title: team.name, text: message })
      } catch {
        // the person closed the share sheet
      }
      return
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
  }

  return (
    <div className="guest-access">
      <div className="guest-access-head">
        <strong>Guest access</strong>
        {team.guest_code
          ? <button className="text-button text-button-danger" onClick={() => setEnabled(false)} type="button">Turn off</button>
          : <ActionButton onClick={() => setEnabled(true)}>Turn on</ActionButton>}
      </div>
      {team.guest_code ? (
        <>
          <p>Anyone with this code or link can read and download what this team shares, without an account. They cannot change anything.</p>
          <div className="guest-code-box">
            <small>TEAM CODE</small>
            <strong>{code}</strong>
            <ActionButton onClick={() => copy(code, 'code')}>{copied === 'code' ? 'Copied' : 'Copy code'}</ActionButton>
          </div>
          <div className="guest-link-row">
            <input aria-label="Guest link" onFocus={(event) => event.currentTarget.select()} readOnly value={link} />
            <ActionButton onClick={() => copy(link, 'link')}>{copied === 'link' ? 'Copied' : 'Copy link'}</ActionButton>
          </div>
          <div className="guest-pass-box">
            <small>PASSCODE (OPTIONAL)</small>
            {team.has_passcode ? (
              <p>A passcode is on. Guests must type it after the code. <button className="text-button text-button-danger" onClick={() => savePasscode('')} type="button">Remove passcode</button></p>
            ) : (
              <>
                <p>Add a passcode so a guessed code alone is not enough.</p>
                <form className="guest-pass-form" onSubmit={(event) => { event.preventDefault(); if (passcode.trim()) savePasscode(passcode.trim()) }}>
                  <input aria-label="New passcode" autoComplete="off" maxLength={20} onChange={(event) => setPasscode(event.target.value)} placeholder="4 to 20 characters" value={passcode} />
                  <button className="action-button action-button-outline" disabled={passcode.trim().length < 4} type="submit">Set passcode</button>
                </form>
              </>
            )}
          </div>
          <div className="guest-access-actions">
            <ActionButton onClick={share} variant="primary">Share</ActionButton>
            <button className="text-button" onClick={() => setEnabled(true, true)} type="button">New code</button>
          </div>
        </>
      ) : (
        <p>Let people without an account open this team's shared folders with a short code or private link.</p>
      )}
    </div>
  )
}

function OwnedTeam({ team, reload, setError }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  async function invite(event) {
    event.preventDefault()
    if (!email.trim()) return
    setError('')
    setBusy(true)
    try {
      await api(`/sharing/teams/${team.id}/members`, { method: 'POST', body: { email: email.trim() } })
      setEmail('')
      await reload()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(member) {
    if (!window.confirm(`Remove ${member.name || member.email} from ${team.name}? They will lose access to everything shared with the team.`)) return
    try {
      setError('')
      await api(`/sharing/teams/${team.id}/members?email=${encodeURIComponent(member.email)}`, { method: 'DELETE' })
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  async function deleteTeam() {
    if (!window.confirm(`Delete the team "${team.name}"? Everything shared with it will stop being shared.`)) return
    try {
      setError('')
      await api(`/sharing/teams/${team.id}`, { method: 'DELETE' })
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <article className="team-card">
      <header>
        <div>
          <h3>{team.name}</h3>
          <small>{team.members.length + 1} {team.members.length === 0 ? 'person' : 'people'} · you own this team</small>
        </div>
        <button className="text-button text-button-danger" onClick={deleteTeam} type="button">Delete team</button>
      </header>
      <ul className="member-list">
        <li className="member-row">
          <span className="member-avatar">Y</span>
          <span className="member-text"><strong>You</strong><small>Owner</small></span>
        </li>
        {team.members.map((member) => <MemberRow canRemove key={member.email} member={member} onRemove={remove} />)}
      </ul>
      <GuestAccess reload={reload} setError={setError} team={team} />
      <form className="team-invite" onSubmit={invite}>
        <input
          aria-label={`Invite someone to ${team.name}`}
          autoComplete="off"
          onChange={(event) => setEmail(event.currentTarget.value)}
          placeholder="Add a person by email"
          type="email"
          value={email}
        />
        <ActionButton type="submit" variant="primary">{busy ? 'Adding…' : 'Invite'}</ActionButton>
      </form>
    </article>
  )
}

function JoinedTeam({ team, reload, setError }) {
  async function leave() {
    const me = getMyEmail()
    if (!me) return setError('Log out and back in, then try again.')
    if (!window.confirm(`Leave "${team.name}"? You will lose access to what it shares.`)) return
    try {
      setError('')
      await api(`/sharing/teams/${team.id}/members?email=${encodeURIComponent(me)}`, { method: 'DELETE' })
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <article className="team-card">
      <header>
        <div>
          <h3>{team.name}</h3>
          <small>Owned by {team.owner_name}</small>
        </div>
        <button className="text-button text-button-danger" onClick={leave} type="button">Leave</button>
      </header>
      <ul className="member-list">
        <li className="member-row">
          <span className="member-avatar">{team.owner_name.charAt(0).toUpperCase()}</span>
          <span className="member-text"><strong>{team.owner_name}</strong><small>Owner</small></span>
        </li>
        {team.members.map((member) => <MemberRow key={member.email} member={member} />)}
      </ul>
    </article>
  )
}

function TeamsPanel({ teams, reload, setError }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  async function createTeam(event) {
    event.preventDefault()
    if (!name.trim()) return
    setError('')
    setBusy(true)
    try {
      await api('/sharing/teams', { method: 'POST', body: { name: name.trim() } })
      setName('')
      await reload()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function answer(team, accept) {
    try {
      setError('')
      await api(`/sharing/teams/${team.id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' })
      await reload()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <>
      {teams.invites.length > 0 && (
        <section className="files-block">
          <h2 className="files-label">Invites</h2>
          <ul className="invite-list">
            {teams.invites.map((team) => (
              <li className="invite-row" key={team.id}>
                <span>
                  <strong>{team.name}</strong>
                  <small>{team.owner_name} invited you</small>
                </span>
                <span className="invite-actions">
                  <ActionButton onClick={() => answer(team, false)}>Decline</ActionButton>
                  <ActionButton onClick={() => answer(team, true)} variant="primary">Accept</ActionButton>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="files-block">
        <h2 className="files-label">Create a team</h2>
        <form className="file-create-form" onSubmit={createTeam}>
          <input
            aria-label="Team name"
            maxLength={60}
            onChange={(event) => setName(event.currentTarget.value)}
            placeholder="Team name, e.g. CICS 214 class"
            value={name}
          />
          <ActionButton type="submit" variant="primary">{busy ? 'Creating…' : 'Create team'}</ActionButton>
        </form>
        <p className="share-dialog-hint">To share slides with a team, open a folder on the Files page and press Share.</p>
      </section>

      {teams.owned.length > 0 && (
        <section className="files-block">
          <h2 className="files-label">My teams</h2>
          <div className="team-grid">
            {teams.owned.map((team) => <OwnedTeam key={team.id} reload={reload} setError={setError} team={team} />)}
          </div>
        </section>
      )}

      {teams.joined.length > 0 && (
        <section className="files-block">
          <h2 className="files-label">Teams I am in</h2>
          <div className="team-grid">
            {teams.joined.map((team) => <JoinedTeam key={team.id} reload={reload} setError={setError} team={team} />)}
          </div>
        </section>
      )}

      {teams.owned.length === 0 && teams.joined.length === 0 && teams.invites.length === 0 && (
        <p className="files-empty">No teams yet. Create one above and invite your classmates by email.</p>
      )}
    </>
  )
}

/* ---------------- Page ---------------- */

export default function SharingPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'teams' ? 'teams' : 'shared'
  const [shared, setShared] = useState({ folders: [], files: [] })
  const [teams, setTeams] = useState({ owned: [], joined: [], invites: [] })
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const [sharedData, teamData] = await Promise.all([api('/sharing/with-me'), api('/sharing/teams')])
      setShared(sharedData.data)
      setTeams(teamData.data)
    } catch (error) {
      setError(error.message)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  function chooseTab(next) {
    setError('')
    setSearch('')
    setParams(next === 'teams' ? { tab: 'teams' } : {})
  }

  const sharedCount = shared.folders.length + shared.files.length

  return (
    <AppShell activePage="Sharing">
      <div className="files-content">
        <PageHeader
          title="Sharing"
          subtitle={tab === 'teams' ? 'Teams and invites' : `${sharedCount} ${sharedCount === 1 ? 'item' : 'items'} shared with you`}
          searchPlaceholder={tab === 'teams' ? undefined : 'Search shared files'}
          searchValue={search}
          onSearch={(event) => setSearch(event.currentTarget.value)}
        />

        <div className="share-tabs" role="tablist">
          <button aria-selected={tab === 'shared'} className="share-tab" onClick={() => chooseTab('shared')} role="tab" type="button">
            Shared with me
          </button>
          <button aria-selected={tab === 'teams'} className="share-tab" onClick={() => chooseTab('teams')} role="tab" type="button">
            Teams
            {teams.invites.length > 0 && <span className="share-badge">{teams.invites.length}</span>}
          </button>
        </div>

        {error && <p className="files-error" role="alert">{error}</p>}

        {tab === 'shared'
          ? <SharedWithMe search={search} setError={setError} shared={shared} />
          : <TeamsPanel reload={reload} setError={setError} teams={teams} />}
      </div>
    </AppShell>
  )
}