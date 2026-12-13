import { useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import ActionButton from './ActionButton.jsx'
import { api } from '../lib/api.js'

const TEXT_EXTENSIONS = ['txt', 'md', 'csv', 'json', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'html', 'css', 'xml', 'yml', 'yaml', 'sql', 'log', 'sh', 'ini']

export function extensionOf(name) {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

// Decides how a file is shown on the site
export function kindOf(file) {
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

// Colour and label for the little file-type badge
export function fileBadge(file) {
  const ext = extensionOf(file.name)
  const kind = kindOf(file)
  let tone = 'other'
  if (ext === 'pdf') tone = 'pdf'
  else if (['doc', 'docx'].includes(ext)) tone = 'doc'
  else if (['xls', 'xlsx', 'csv'].includes(ext)) tone = 'sheet'
  else if (['ppt', 'pptx'].includes(ext)) tone = 'slides'
  else if (kind === 'image') tone = 'image'
  else if (kind === 'html') tone = 'html'
  else if (kind === 'video' || kind === 'audio') tone = 'media'
  return { label: (ext || 'file').slice(0, 4).toUpperCase(), tone }
}

export function formatWhen(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${day} · ${time}`
}

// basePath is '/files' for your own files and '/sharing/files' for files shared with you
export async function downloadFile(file, basePath = '/files') {
  const data = await api(`${basePath}/${file.id}/url?download=1`)
  window.location.href = data.data.url
}

export default function FileViewer({ file, onClose, basePath = '/files' }) {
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
        const data = await api(`${basePath}/${file.id}/url`)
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
  }, [file.id, kind, basePath])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleDownload() {
    try {
      await downloadFile(file, basePath)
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