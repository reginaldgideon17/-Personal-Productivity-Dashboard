import { useEffect, useState } from 'react'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import FileViewer, { downloadFile, fileBadge, formatWhen } from '../components/FileViewer.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ShareDialog from '../components/ShareDialog.jsx'
import StorageMeter from '../components/StorageMeter.jsx'
import { api } from '../lib/api.js'
import formatSize from '../lib/formatSize.js'
import '../css/shared.css'
import '../css/files.css'

const MAX_FILE_BYTES = 25 * 1024 * 1024
function FolderCard({ folder, isOpen, onToggle }) {
  const count = Number(folder.file_count) || 0
  return (
    <button
      aria-pressed={isOpen}
      className={`folder-card${isOpen ? ' is-open' : ''}`}
      onClick={() => onToggle(folder)}
      type="button"
    >
      <span className="folder-card-top">{count} {count === 1 ? 'file' : 'files'}</span>
      <span className="folder-card-bottom">
        <small>FOLDER</small>
        <strong>{folder.name}</strong>
      </span>
    </button>
  )
}

function FileRow({ file, folders, onView, onDownload, onMove, onShare, onDelete }) {
  const { label, tone } = fileBadge(file)
  const folder = folders.find((item) => Number(item.id) === Number(file.folder_id))

  return (
    <div className="file-row" role="row">
      <button className="file-cell-name" onClick={() => onView(file)} type="button">
        <span className={`file-badge tone-${tone}`}>{label}</span>
        <span className="file-name-text">
          <strong>{file.name}</strong>
          <small>{folder ? folder.name : 'Unfiled'} · {formatSize(file.size_bytes)}</small>
        </span>
      </button>
      <span className="file-cell col-folder">
        <select
          aria-label={`Folder for ${file.name}`}
          className="file-move"
          onChange={(event) => onMove(file, event.currentTarget.value)}
          value={file.folder_id ?? ''}
        >
          <option value="">Unfiled</option>
          {folders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </span>
      <span className="file-cell col-date">{formatWhen(file.created_at)}</span>
      <span className="file-cell col-size">{formatSize(file.size_bytes)}</span>
      <span className="file-cell col-actions">
        <button aria-label={`View ${file.name}`} className="icon-button" onClick={() => onView(file)} title="View" type="button">
          <Icon name="eye" size={16} />
        </button>
        <button aria-label={`Download ${file.name}`} className="icon-button" onClick={() => onDownload(file)} title="Download" type="button">
          <Icon name="download" size={16} />
        </button>
        <button aria-label={`Share ${file.name}`} className="icon-button" onClick={() => onShare(file)} title="Share" type="button">
          <Icon name="share" size={16} />
        </button>
        <button aria-label={`Delete ${file.name}`} className="icon-button icon-button-danger" onClick={() => onDelete(file)} title="Delete" type="button">
          <Icon name="trash" size={16} />
        </button>
      </span>
    </div>
  )
}

export default function FilesPage() {
  const [folders, setFolders] = useState([])
  const [files, setFiles] = useState([])
  const [usage, setUsage] = useState(null)
  const [openFolderId, setOpenFolderId] = useState(null)
  const [search, setSearch] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [viewing, setViewing] = useState(null)
  const [sharing, setSharing] = useState(null)   // { kind: 'folder' | 'file', item }

  const openFolder = openFolderId === null
    ? undefined
    : folders.find((folder) => Number(folder.id) === Number(openFolderId))
  const query = search.toLowerCase()
  const visibleFiles = files.filter((file) =>
    (!openFolder || Number(file.folder_id) === Number(openFolder.id)) && file.name.toLowerCase().includes(query)
  )
  const visibleFolders = folders.filter((folder) => folder.name.toLowerCase().includes(query))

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
      setStorageError('')
    } catch (error) {
      setError(error.message)
      setStorageError(error.message)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  function toggleFolder(folder) {
    setOpenFolderId((current) => (Number(current) === Number(folder.id) && current !== null ? null : folder.id))
  }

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
    <AppShell activePage="Files" storageError={storageError} storageUsage={usage}>
      <div className="files-content">
        <PageHeader
          title="My Files"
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
        <StorageMeter error={storageError} loading={!usage && !storageError} usage={usage} />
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

        <section className="files-block">
          <h2 className="files-label">Folders</h2>
          <div className="folders-grid">
            {visibleFolders.map((folder) => (
              <FolderCard
                folder={folder}
                isOpen={Boolean(openFolder) && Number(openFolder.id) === Number(folder.id)}
                key={folder.id}
                onToggle={toggleFolder}
              />
            ))}
            {visibleFolders.length === 0 && (
              <p className="files-empty">{search ? 'No folders match your search.' : 'No folders yet. Create one to organize your files.'}</p>
            )}
          </div>
        </section>

        <section className="files-block">
          <div className="files-label-row">
            <h2 className="files-label">{openFolder ? `Files in ${openFolder.name}` : 'All files'}</h2>
            {openFolder && (
              <span className="files-label-actions">
                <button className="text-button" onClick={() => setOpenFolderId(null)} type="button">Show all</button>
                <button className="text-button" onClick={() => setSharing({ kind: 'folder', item: openFolder })} type="button">Share folder</button>
                <button className="text-button" onClick={renameFolder} type="button">Rename</button>
                <button className="text-button text-button-danger" onClick={deleteFolder} type="button">Delete folder</button>
              </span>
            )}
          </div>
          <div className="file-table" role="table">
            <div className="file-table-head" role="row">
              <span>Name</span>
              <span className="col-folder">Folder</span>
              <span className="col-date">Last modified</span>
              <span className="col-size">File size</span>
              <span className="col-actions" />
            </div>
            {visibleFiles.map((file) => (
              <FileRow
                file={file}
                folders={folders}
                key={file.id}
                onDelete={deleteFile}
                onDownload={handleDownload}
                onMove={moveFile}
                onShare={(file) => setSharing({ kind: 'file', item: file })}
                onView={setViewing}
              />
            ))}
            {visibleFiles.length === 0 && (
              <p className="files-empty">{search ? 'No files match your search.' : openFolder ? 'This folder is empty. Upload a file to add it here.' : 'No files yet. Upload a file to get started.'}</p>
            )}
          </div>
        </section>
      </div>
      {viewing && <FileViewer file={viewing} onClose={() => setViewing(null)} />}
      {sharing && <ShareDialog item={sharing.item} kind={sharing.kind} onClose={() => setSharing(null)} />}
    </AppShell>
  )
}