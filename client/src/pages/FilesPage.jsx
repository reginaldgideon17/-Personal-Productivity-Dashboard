import { useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { api } from '../lib/api.js'
import '../css/shared.css'
import '../css/files.css'

const MAX_FILE_BYTES = 25 * 1024 * 1024
const TEXT_EXTENSIONS = ['txt', 'md', 'csv', 'json', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'html', 'css', 'xml', 'yml', 'yaml', 'sql', 'log', 'sh', 'ini']

function extensionOf(name) {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

// Decides how a file is shown on the site
function kindOf(file) {
  const ext = extensionOf(file.name)
  const mime = file.mime_type || ''
  if (mime.startsWith('image/')) return 'image'
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime === 'text/html' || ext === 'html' || ext === 'htm') return 'html'
  if (ext === 'docx') return 'docx'
  if (['pptx', 'ppt', 'xlsx', 'xls', 'doc'].includes(ext)) return 'office'
  if (mime.startsWith('text/') || TEXT_EXTENSIONS.includes(ext)) return 'text'
  return 'other'
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Asks the server for a download link, then the browser downloads it
async function downloadFile(file) {
  const data = await api(`/files/${file.id}/url?download=1`)
  window.location.href = data.data.url
}

function FileViewer({ file, onClose }) {
  const [link, setLink] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showSource, setShowSource] = useState(false)
  const docxRef = useRef(null)
  const kind = kindOf(file)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const data = await api(`/files/${file.id}/url`)
        const url = data.data.url
        if (cancelled) return

        if (kind === 'text' || kind === 'html') {
          const res = await fetch(url)
          const body = await res.text()
          if (!cancelled) setText(kind === 'html' ? body : body.slice(0, 200000))
        }
        if (kind === 'docx') {
          const res = await fetch(url)
          const blob = await res.blob()
          if (!cancelled && docxRef.current) await renderAsync(blob, docxRef.current)
        }
        if (!cancelled) setLink(url)
      } catch (error) {
        if (!cancelled) setError(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [file.id, kind])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleDownload() {
    try {
      await downloadFile(file)
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <div className="viewer-backdrop" onClick={onClose}>
      <div className="viewer" onClick={(event) => event.stopPropagation()} role="dialog" aria-label={file.name}>
        <div className="viewer-bar">
          <strong>{file.name}</strong>
          <span className="viewer-actions">
            {link && <a className="action-button action-button-outline" href={link} rel="noreferrer" target="_blank">Open in new tab</a>}
            {kind === 'html' && <ActionButton onClick={() => setShowSource((shown) => !shown)}>{showSource ? 'Show page' : 'Show code'}</ActionButton>}
            <ActionButton onClick={handleDownload}>Download</ActionButton>
            <ActionButton onClick={onClose} variant="primary">Close</ActionButton>
          </span>
        </div>
        <div className="viewer-body">
          {loading && <p className="files-empty">Loading…</p>}
          {error && <p className="files-error" role="alert">{error}</p>}
          {kind === 'docx' && <div className="viewer-docx" ref={docxRef} />}
          {link && kind === 'image' && <img alt={file.name} className="viewer-image" src={link} />}
          {link && kind === 'pdf' && <iframe className="viewer-frame" src={link} title={file.name} />}
          {link && kind === 'video' && <video className="viewer-media" controls src={link} />}
          {link && kind === 'audio' && <audio className="viewer-audio" controls src={link} />}
          {link && kind === 'html' && (showSource
            ? <pre className="viewer-text">{text}</pre>
            : <iframe className="viewer-frame" sandbox="allow-scripts" srcDoc={text} title={file.name} />
          )}
          {link && kind === 'text' && <pre className="viewer-text">{text}</pre>}
          {link && kind === 'office' && (
            <iframe
              className="viewer-frame"
              src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(link)}`}
              title={file.name}
            />
          )}
          {link && kind === 'other' && <p className="files-empty">This file type cannot be previewed. Use Download to open it.</p>}
        </div>
      </div>
    </div>
  )
}

function FolderCard({ folder, onOpen }) {
  return (
    <button className="folder-card folder-card-button" onClick={() => onOpen(folder.id)} type="button">
      <Icon className="large-folder-icon" name="folder" size={27} />
      <strong>{folder.name}</strong>
      <small>{folder.file_count} {folder.file_count === 1 ? 'file' : 'files'}</small>
    </button>
  )
}

function FileRow({ file, folders, onView, onDownload, onMove, onDelete }) {
  const ext = extensionOf(file.name).slice(0, 4).toUpperCase() || 'FILE'
  const folder = folders.find((item) => Number(item.id) === Number(file.folder_id))

  return (
    <div className="file-row">
      <span className="file-type">{ext}</span>
      <button className="file-name file-open" onClick={() => onView(file)} type="button">
        <strong>{file.name}</strong>
        <small>{folder ? folder.name : 'Unfiled'}</small>
      </button>
      <span className="file-detail">{formatSize(file.size_bytes)}</span>
      <select
        aria-label={`Move ${file.name}`}
        className="file-move"
        onChange={(event) => onMove(file, event.currentTarget.value)}
        value={file.folder_id ?? ''}
      >
        <option value="">Unfiled</option>
        {folders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <ActionButton onClick={() => onView(file)}>View</ActionButton>
      <ActionButton ariaLabel={`Download ${file.name}`} onClick={() => onDownload(file)}>
        <Icon name="download" size={15} />
      </ActionButton>
      <ActionButton ariaLabel={`Delete ${file.name}`} onClick={() => onDelete(file)}>
        <Icon name="trash" size={15} />
      </ActionButton>
    </div>
  )
}

export default function FilesPage() {
  const [folders, setFolders] = useState([])
  const [files, setFiles] = useState([])
  const [usage, setUsage] = useState({ used: 0, limit: 0 })
  const [openFolderId, setOpenFolderId] = useState(null)
  const [search, setSearch] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [viewing, setViewing] = useState(null)

  const openFolder = folders.find((folder) => folder.id === openFolderId)
  const query = search.toLowerCase()
  const visibleFiles = files.filter((file) =>
    (!openFolder || Number(file.folder_id) === Number(openFolder.id)) && file.name.toLowerCase().includes(query)
  )
  const visibleFolders = folders.filter((folder) => folder.name.toLowerCase().includes(query))
  const usedPercent = usage.limit ? Math.min(100, (usage.used / usage.limit) * 100) : 0

  async function loadAll() {
    try {
      const [folderData, fileData, usageData] = await Promise.all([
        api('/folders'),
        api('/files'),
        api('/files/usage'),
      ])
      setFolders(folderData.data)
      setFiles(fileData.data)
      setUsage(usageData.data)
    } catch (error) {
      setError(error.message)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  async function createFolder(event) {
    event.preventDefault()
    const name = newFolderName.trim()
    if (!name) return
    try {
      setError('')
      await api('/folders', { method: 'POST', body: { name } })
      setNewFolderName('')
      setShowNewFolder(false)
      await loadAll()
    } catch (error) {
      setError(error.message)
    }
  }

  async function renameFolder() {
    const name = window.prompt('New folder name', openFolder.name)
    if (!name || !name.trim()) return
    try {
      setError('')
      await api(`/folders/${openFolder.id}`, { method: 'PATCH', body: { name: name.trim() } })
      await loadAll()
    } catch (error) {
      setError(error.message)
    }
  }

  async function deleteFolder() {
    if (!window.confirm(`Delete the folder "${openFolder.name}"? Its files will move to Unfiled.`)) return
    try {
      setError('')
      await api(`/folders/${openFolder.id}`, { method: 'DELETE' })
      setOpenFolderId(null)
      await loadAll()
    } catch (error) {
      setError(error.message)
    }
  }

  async function uploadFiles(event) {
    const chosen = Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (chosen.length === 0) return

    setError('')
    setUploading(true)
    for (const file of chosen) {
      if (file.size > MAX_FILE_BYTES) {
        setError(`${file.name} is too big (25 MB at most)`)
        continue
      }
      try {
        const form = new FormData()
        if (openFolder) form.append('folder_id', openFolder.id)   // text fields go before the file
        form.append('file', file)
        await api('/files', { method: 'POST', body: form })
      } catch (error) {
        setError(error.message)
      }
    }
    setUploading(false)
    await loadAll()
  }

  async function handleDownload(file) {
    try {
      await downloadFile(file)
    } catch (error) {
      setError(error.message)
    }
  }

  async function moveFile(file, value) {
    try {
      setError('')
      await api(`/files/${file.id}`, { method: 'PATCH', body: { folder_id: value === '' ? null : Number(value) } })
      await loadAll()
    } catch (error) {
      setError(error.message)
    }
  }

  async function deleteFile(file) {
    if (!window.confirm(`Delete "${file.name}"?`)) return
    try {
      setError('')
      await api(`/files/${file.id}`, { method: 'DELETE' })
      await loadAll()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <AppShell activePage="Files">
      <div className="files-content">
        <PageHeader
          title="Files"
          subtitle={`${files.length} ${files.length === 1 ? 'file' : 'files'} in ${folders.length} ${folders.length === 1 ? 'folder' : 'folders'}`}
          searchPlaceholder="Search files"
          searchValue={search}
          onSearch={(event) => setSearch(event.currentTarget.value)}
          action={
            <>
              <ActionButton onClick={() => setShowNewFolder((shown) => !shown)}>New folder</ActionButton>
              <label className="action-button action-button-primary file-upload-button">
                {uploading ? 'Uploading…' : 'Upload'}
                <input aria-label="Upload files" disabled={uploading} multiple onChange={uploadFiles} type="file" />
              </label>
            </>
          }
        />
        <div className="storage-meter">
          <div className="storage-bar"><span style={{ width: `${usedPercent}%` }} /></div>
          <small>{formatSize(usage.used)} of {formatSize(usage.limit)} used</small>
        </div>
        {error && <p className="files-error" role="alert">{error}</p>}
        {showNewFolder && (
          <form className="file-create-form" onSubmit={createFolder}>
            <input
              aria-label="Folder name"
              onChange={(event) => setNewFolderName(event.currentTarget.value)}
              placeholder="Folder name"
              value={newFolderName}
            />
            <ActionButton type="submit" variant="primary">Create folder</ActionButton>
          </form>
        )}

        {openFolder ? (
          <div className="files-crumbs">
            <button onClick={() => setOpenFolderId(null)} type="button">All files</button>
            <span>/</span>
            <strong>{openFolder.name}</strong>
            <span className="files-crumbs-actions">
              <ActionButton onClick={renameFolder}>Rename</ActionButton>
              <ActionButton onClick={deleteFolder}>Delete folder</ActionButton>
            </span>
          </div>
        ) : (
          <SectionCard title="Folders" className="folders-panel">
            <div className="folders-grid">
              {visibleFolders.map((folder) => <FolderCard folder={folder} key={folder.id} onOpen={setOpenFolderId} />)}
              {visibleFolders.length === 0 && <p className="files-empty">{search ? 'No folders match your search.' : 'No folders yet. Create one to organize your files.'}</p>}
            </div>
          </SectionCard>
        )}

        <SectionCard title={openFolder ? `Files in ${openFolder.name}` : 'All files'} className="recent-files-panel">
          <div className="recent-files-list">
            {visibleFiles.map((file) => (
              <FileRow
                file={file}
                folders={folders}
                key={file.id}
                onDelete={deleteFile}
                onDownload={handleDownload}
                onMove={moveFile}
                onView={setViewing}
              />
            ))}
            {visibleFiles.length === 0 && <p className="files-empty">{search ? 'No files match your search.' : openFolder ? 'This folder is empty. Upload a file to add it here.' : 'No files yet. Upload a file to get started.'}</p>}
          </div>
        </SectionCard>
      </div>
      {viewing && <FileViewer file={viewing} onClose={() => setViewing(null)} />}
    </AppShell>
  )
}