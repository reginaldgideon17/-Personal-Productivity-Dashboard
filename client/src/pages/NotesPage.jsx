import { useState, useEffect } from 'react'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { api, getToken } from '../lib/api.js'
import '../css/shared.css'
import '../css/notes.css'

function NoteCard({ note, selected, onSelect }) {
  return (
    <article className={`note-card${selected ? ' is-selected' : ''}`}>
      <button className="note-card-select" onClick={onSelect} type="button">
        <span><strong>{note.title}</strong><span>{formatDate(note.updated_at)}</span></span>
        <p>{note.content.split('\n')[0]}</p>
      </button>
    </article>
  )
}
function formatDate(value) {
  return new Date(value).toLocaleString()

}

export default function NotesPage() {
  const [notes, setNotes] = useState([])
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [search, setSearch] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const selectedNote = notes.find((note) => note.id === selectedId)
  const visibleNotes = notes.filter((note) => `${note.title} ${note.content}`.toLowerCase().includes(search.toLowerCase()))

  async function loadNotes() {
    try {
      const data = await api('/notes')
      setNotes(data.data)
    }
    catch (err) {
      setError(err.message)
    }
  }
  useEffect(() => {
    loadNotes()
  }, [])

  function updateSelectedNote(field, value) {
    setNotes((currentNotes) => currentNotes.map((note) => (
      note.id === selectedId ? { ...note, [field]: value } : note
    )))
    setSaveMessage('')
  }

  async function createNote() {

    try {
      const newNote = await api('/notes', {
        method: 'POST',
      body:{ title:'Untitled note', content:""}
      })
     setNotes((currentNotes)=>[newNote, ...currentNotes])
       setSelectedId(newNote.id)
     setSearch('')
     setSaveMessage('')
    }
    catch (err) {
      setError(err.message)
    }
  }

  async function saveNote() {
  
    if(!selectedNote) return
    try{
      const saved =  await api(`/notes/${selectedNote.id}`,{
        method: 'PUT',
        body:{title: selectedNote.title, content: selectedNote.content}
      })
       setNotes((currentNotes) => currentNotes.map((note) => (
      note.id === saved.id ? saved : note
    )))
      setSaveMessage('Saved')
    }catch(err){
      setError(err.message)
    }

  }

  async function deleteNote() {
    // const remainingNotes = notes.filter((note) => note.id !== selectedId)
    // setNotes(remainingNotes)
    // setSelectedId(remainingNotes[0]?.id ?? null)
    // setSaveMessage('')
    if(!selectedId) return
    try{
      const deleted = await api(`/notes/${selectedNote.id}`,{
        method: "DELETE"
      })
      


    }
    catch(err){
      setError(err.message)
    }

  }

  return (
    <AppShell activePage="Notes">
      <div className="notes-content">
        <PageHeader
          title="Notes"
          subtitle={`${notes.length} notes`}
          searchPlaceholder="Search notes"
          searchValue={search}
          onSearch={(event) => setSearch(event.currentTarget.value)}
          action={<ActionButton onClick={createNote} variant="primary">New note</ActionButton>}
        />
        {error && <p className="notes-empty" role="alert">{error}</p>}
        <div className="notes-layout">
          <div className="notes-list">
            {visibleNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onSelect={() => { setSelectedId(note.id); setSaveMessage('') }}
                selected={note.id === selectedId}
              />
            ))}
            {visibleNotes.length === 0 && <p className="notes-empty">No notes match your search.</p>}
          </div>
          {selectedNote ? (
            <section className="note-editor">
              <div className="editor-toolbar">
                <div>
                  <ActionButton ariaLabel="Bold"><strong>B</strong></ActionButton>
                  <ActionButton ariaLabel="Italic"><em>I</em></ActionButton>
                  <ActionButton ariaLabel="List"><Icon name="list" size={17} /></ActionButton>
                </div>
                <div>
                  <ActionButton ariaLabel="Delete note" onClick={deleteNote}><Icon name="trash" size={15} /></ActionButton>
                  <ActionButton onClick={saveNote} variant="primary"><Icon name="check" size={14} />&nbsp; Save</ActionButton>
                </div>
              </div>
              <article className="editor-content">
                <input
                  aria-label="Note title"
                  className="note-title-input"
                  onChange={(event) => updateSelectedNote('title', event.currentTarget.value)}
                  value={selectedNote.title}
                />
                <div className="note-metadata"><small>Edited {formatDate(selectedNote.updated_at)}</small></div>
                <textarea
                  aria-label="Note content"
                  className="note-content-input"
                  onChange={(event) => updateSelectedNote('content', event.currentTarget.value)}
                  value={selectedNote.content}
                />
                <span aria-live="polite" className="save-message">{saveMessage}</span>
              </article>
            </section>
          ) : (
            <section className="note-editor note-editor-empty">Select a note or create a new one.</section>
          )}
        </div>
      </div>
    </AppShell>
  )
}
