import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import ActionButton from '../components/ActionButton.jsx'
import AppShell from '../components/AppShell.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import SectionCard from '../components/SectionCard.jsx'
import '../css/shared.css'
import '../css/todo.css'

const filters = ['All', 'Today', 'Upcoming', 'Done']

// Today's date as text in the same shape as the server's due_date, like 2026-12-06
function todayText() {
  return new Date().toLocaleDateString('en-CA')
}

// 'Today' for today's date, otherwise a readable date
function formatDue(value) {
  if (value === todayText()) return 'Today'
  return new Date(value + 'T00:00:00').toLocaleDateString()
}

function TodoRow({ task, onToggle, onRename, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(task.title)

  function startEditing() {
    setText(task.title)
    setEditing(true)
  }

  function saveEdit() {
    const title = text.trim()
    setEditing(false)
    if (title && title !== task.title) onRename(task.id, title)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') saveEdit()
    if (event.key === 'Escape') setEditing(false)
  }

  return (
    <div className={`todo-row${task.done ? ' is-done' : ''}`}>
      <button
        aria-label={`${task.done ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`}
        aria-pressed={task.done}
        className="todo-checkbox"
        onClick={() => onToggle(task)}
        type="button"
      >
        {task.done && <Icon name="check" size={15} />}
      </button>
      <span className="todo-copy">
        {editing ? (
          <input
            aria-label="Edit task name"
            autoFocus
            className="todo-edit-input"
            onBlur={() => setEditing(false)}
            onChange={(event) => setText(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
            value={text}
          />
        ) : (
          <strong className="todo-title" onClick={startEditing} title="Click to edit">{task.title}</strong>
        )}
        <small>{task.done ? 'Completed' : formatDue(task.due_date)}</small>
      </span>
      <span className={`todo-category category-${task.category.toLowerCase()}`}>{task.category}</span>
      <button
        aria-label={`Delete task: ${task.title}`}
        className="todo-delete"
        onClick={() => onDelete(task.id)}
        type="button"
      >
        <Icon name="trash" size={15} />
      </button>
    </div>
  )
}

export default function TodoPage() {
  const [tasks, setTasks] = useState([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [pageError, setPageError] = useState('')
  const completedCount = tasks.filter((task) => task.done).length
  const openCount = tasks.length - completedCount
  const completion = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0
  const nextTask = tasks.find((task) => !task.done)
  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = `${task.title} ${task.category} ${formatDue(task.due_date)}`.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === 'All'
      || (filter === 'Done' && task.done)
      || (filter === 'Today' && !task.done && task.due_date === todayText())
      || (filter === 'Upcoming' && !task.done && task.due_date !== todayText())

    return matchesSearch && matchesFilter
  })

  async function loadTodos() {
    try {
      const data = await api('/todos')
      setTasks(data.data)
    } catch (err) {
      setPageError(err.message)
    }
  }

  useEffect(() => {
    loadTodos()
  }, [])

  async function addTask(event) {
    event.preventDefault()
    const title = draft.trim()
    if (!title) {
      setError('Enter a task name to add it.')
      return
    }

    try {
      const newTask = await api('/todos', { method: 'POST', body: { title } })
      setTasks((currentTasks) => [newTask, ...currentTasks])
      setDraft('')
      setFilter('All')
      setError('')
      setPageError('')
    } catch (err) {
      setError(err.message)
    }
  }

  async function toggleTask(task) {
    try {
      const saved = await api(`/todos/${task.id}`, { method: 'PATCH', body: { done: !task.done } })
      setTasks((currentTasks) => currentTasks.map((item) => (item.id === saved.id ? saved : item)))
      setPageError('')
    } catch (err) {
      setPageError(err.message)
    }
  }

  async function renameTask(id, title) {
    try {
      const saved = await api(`/todos/${id}`, { method: 'PATCH', body: { title } })
      setTasks((currentTasks) => currentTasks.map((item) => (item.id === saved.id ? saved : item)))
      setPageError('')
    } catch (err) {
      setPageError(err.message)
    }
  }

  async function deleteTask(id) {
    try {
      await api(`/todos/${id}`, { method: 'DELETE' })
      setTasks((currentTasks) => currentTasks.filter((item) => item.id !== id))
      setPageError('')
    } catch (err) {
      setPageError(err.message)
    }
  }

  return (
    <AppShell activePage="To-do list">
      <div className="todo-content">
        <PageHeader
          title="To-do list"
          subtitle={`${openCount} open · ${completedCount} done`}
          searchPlaceholder="Search tasks"
          searchValue={search}
          onSearch={(event) => setSearch(event.currentTarget.value)}
          className="todo-page-header"
        />
        {pageError && <p className="todo-error" role="alert">{pageError}</p>}
        <div className="todo-layout">
          <SectionCard className="todo-list-panel">
            <form className="todo-add-row" onSubmit={addTask}>
              <input
                aria-label="Add a task or reminder"
                aria-invalid={Boolean(error)}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onInput={() => setError('')}
                placeholder="Add a task or reminder"
                value={draft}
              />
              <ActionButton type="submit" variant="primary">Add</ActionButton>
              {error && <span className="todo-error" role="alert">{error}</span>}
            </form>
            <div className="todo-filters">
              {filters.map((filterLabel) => (
                <button
                  aria-pressed={filter === filterLabel}
                  className={`todo-filter${filter === filterLabel ? ' is-selected' : ''}`}
                  key={filterLabel}
                  onClick={() => setFilter(filterLabel)}
                  type="button"
                >
                  {filterLabel}
                </button>
              ))}
            </div>
            <div className="todo-rows">
              {visibleTasks.map((task) => (
                <TodoRow
                  key={task.id}
                  onDelete={deleteTask}
                  onRename={renameTask}
                  onToggle={toggleTask}
                  task={task}
                />
              ))}
              {visibleTasks.length === 0 && <p className="todo-empty">No tasks match this view.</p>}
            </div>
          </SectionCard>

          <SectionCard title="Progress" className="progress-panel">
            <div className="progress-number"><strong>{completion}%</strong><span>of tasks done</span></div>
            <div className="progress-track"><span style={{ width: `${completion}%` }} /></div>
            <div className="next-reminder">
              <strong>Next reminder</strong>
              <b>{nextTask?.title || 'All tasks are complete'}</b>
              {nextTask && <span>{formatDue(nextTask.due_date)}</span>}
            </div>
          </SectionCard>
        </div>
      </div>
    </AppShell>
  )
}