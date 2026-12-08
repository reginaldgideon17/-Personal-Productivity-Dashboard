import { randomUUID } from 'node:crypto'
import { BUCKET, supabase } from '../config/storage.js'
import {
    createFile, deleteFile, findFile, findFilesByUser,
    folderBelongsToUser, getUsedBytes, moveFile
} from '../model/file.model.js'

export const MAX_FILE_BYTES = 25 * 1024 * 1024    // 25 MB per file
const MAX_TOTAL_BYTES = 200 * 1024 * 1024         // 200 MB per user

// Turns a value into a folder id: null (Unfiled), a number, or 'bad'
function readFolderId(value) {
    if (value === undefined || value === null || value === '' || value === 'null') return null
    const id = Number(value)
    return Number.isInteger(id) ? id : 'bad'
}

// GET /api/files            all files
// GET /api/files?folder=3   files in folder 3
// GET /api/files?folder=unfiled
export async function list(req, res) {
    try {
        let folderId
        if (req.query.folder === 'unfiled') {
            folderId = null
        } else if (req.query.folder !== undefined) {
            folderId = Number(req.query.folder)
            if (!Number.isInteger(folderId)) {
                return res.status(400).json({ error: 'Folder id is invalid' })
            }
        }
        const data = await findFilesByUser(req.userId, folderId)
        return res.json({ success: true, data })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to find files' })
    }
}

// GET /api/files/usage
export async function usage(req, res) {
    try {
        const used = await getUsedBytes(req.userId)
        return res.json({ success: true, data: { used, limit: MAX_TOTAL_BYTES } })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to read storage usage' })
    }
}

// POST /api/files   multipart form: file (the file), folder_id (optional)
export async function upload(req, res) {
    let storagePath = null
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Choose a file to upload' })
        }
        const folderId = readFolderId(req.body.folder_id)
        if (folderId === 'bad') {
            return res.status(400).json({ error: 'Folder id is invalid' })
        }
        if (folderId !== null && !(await folderBelongsToUser(folderId, req.userId))) {
            return res.status(404).json({ error: 'Folder not found' })
        }

        const used = await getUsedBytes(req.userId)
        if (used + req.file.size > MAX_TOTAL_BYTES) {
            return res.status(413).json({ error: 'Not enough storage left (200 MB per account)' })
        }

        // multer reads names as latin1; turn it back into proper text
        const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(0, 200)
        const safeName = name.replace(/[^A-Za-z0-9._-]/g, '_')
        storagePath = `${req.userId}/${randomUUID()}-${safeName}`
        const mime = req.file.mimetype || 'application/octet-stream'

        const { error: uploadError } = await supabase.storage
            .from(BUCKET)
            .upload(storagePath, req.file.buffer, { contentType: mime, upsert: false })
        if (uploadError) {
            console.log(uploadError)
            storagePath = null
            return res.status(500).json({ error: 'Failed to store the file' })
        }

        try {
            const file = await createFile(req.userId, folderId, name, mime, req.file.size, storagePath)
            return res.status(201).json(file)
        } catch (dbError) {
            // The record failed, so do not leave an orphan file in storage
            await supabase.storage.from(BUCKET).remove([storagePath])
            throw dbError
        }
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to upload file' })
    }
}

// GET /api/files/:id/url            link to view the file
// GET /api/files/:id/url?download=1 link that downloads it
export async function signedUrl(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const file = await findFile(id, req.userId)
        if (!file) {
            return res.status(404).json({ error: 'File not found' })
        }
        const options = req.query.download ? { download: file.name } : undefined
        const { data, error } = await supabase.storage
            .from(BUCKET)
            .createSignedUrl(file.storage_path, 3600, options)   // valid for 1 hour
        if (error) {
            console.log(error)
            return res.status(500).json({ error: 'Failed to create link' })
        }
        return res.json({
            success: true,
            data: { url: data.signedUrl, name: file.name, mime_type: file.mime_type, size_bytes: file.size_bytes }
        })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to create link' })
    }
}

// PATCH /api/files/:id   body: { folder_id }  (null = Unfiled)
export async function move(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const folderId = readFolderId(req.body.folder_id)
        if (folderId === 'bad') {
            return res.status(400).json({ error: 'Folder id is invalid' })
        }
        if (folderId !== null && !(await folderBelongsToUser(folderId, req.userId))) {
            return res.status(404).json({ error: 'Folder not found' })
        }
        const file = await moveFile(id, req.userId, folderId)
        if (!file) {
            return res.status(404).json({ error: 'File not found' })
        }
        return res.json(file)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to move file' })
    }
}

// DELETE /api/files/:id
export async function remove(req, res) {
    try {
        const id = Number(req.params.id)
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const file = await findFile(id, req.userId)
        if (!file) {
            return res.status(404).json({ error: 'File not found' })
        }
        const { error } = await supabase.storage.from(BUCKET).remove([file.storage_path])
        if (error) {
            console.log(error)
            return res.status(500).json({ error: 'Failed to delete the stored file' })
        }
        await deleteFile(id, req.userId)
        return res.status(204).end()
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to delete file' })
    }
}