import { createFolder, deleteFolder, findAllByUser, renameFolder } from "../model/folder.model.js";

// Returns the cleaned name, or null if it is not allowed
function cleanName(name) {
    if (typeof name !== 'string') return null
    const trimmed = name.trim()
    if (!trimmed || trimmed.length > 60) return null
    return trimmed
}

// GET /api/folders
export async function list(req, res) {
    try {
        const data = await findAllByUser(req.userId)
        return res.json({ success: true, data })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to find folders' })
    }
}

// POST /api/folders   body: { name }
export async function create(req, res) {
    try {
        const name = cleanName(req.body.name)
        if (!name) {
            return res.status(400).json({ error: 'Folder name is required (60 characters at most)' })
        }
        const folder = await createFolder(req.userId, name)
        return res.status(201).json(folder)
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'You already have a folder with that name' })
        }
        console.log(error)
        return res.status(500).json({ error: 'Failed to create folder' })
    }
}

// PATCH /api/folders/:id   body: { name }
export async function rename(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const name = cleanName(req.body.name)
        if (!name) {
            return res.status(400).json({ error: 'Folder name is required (60 characters at most)' })
        }
        const folder = await renameFolder(id, req.userId, name)
        if (!folder) {
            return res.status(404).json({ error: 'Folder not found' })
        }
        return res.json(folder)
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'You already have a folder with that name' })
        }
        console.log(error)
        return res.status(500).json({ error: 'Failed to rename folder' })
    }
}

// DELETE /api/folders/:id   (its files become Unfiled)
export async function remove(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const deleted = await deleteFolder(id, req.userId)
        if (!deleted) {
            return res.status(404).json({ error: 'Folder not found' })
        }
        return res.status(204).end()
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to delete folder' })
    }
}