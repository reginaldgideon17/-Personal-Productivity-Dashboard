import { createTodo, deleteTodo, updateTodo, findAllByUser } from "../model/todo.model.js";

// GET /api/todos
export async function list(req, res) {
    try {
        const data = await findAllByUser(req.userId)
        return res.json({ success: true, data })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to find todos' })
    }
}

// POST /api/todos
export async function create(req, res) {
    try {
        const { title } = req.body
        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({ error: 'Title is required' })
        }
        const todo = await createTodo(req.userId, title.trim())
        return res.status(201).json(todo)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to create todo' })
    }
}

// PATCH /api/todos/:id   body: { title }, { done }, or both
export async function update(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }

        const { title, done } = req.body
        if (title === undefined && done === undefined) {
            return res.status(400).json({ error: 'Nothing to update' })
        }
        if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
            return res.status(400).json({ error: 'Title is required' })
        }
        if (done !== undefined && typeof done !== 'boolean') {
            return res.status(400).json({ error: 'done must be true or false' })
        }

        const todo = await updateTodo(
            id,
            req.userId,
            title === undefined ? null : title.trim(),
            done === undefined ? null : done
        )
        if (!todo) {
            return res.status(404).json({ error: 'Todo not found' })
        }
        return res.json(todo)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to update todo' })
    }
}

// DELETE /api/todos/:id
export async function remove(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const deleted = await deleteTodo(id, req.userId)
        if (!deleted) {
            return res.status(404).json({ error: 'Todo not found' })
        }
        return res.status(204).end()
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to delete' })
    }
}