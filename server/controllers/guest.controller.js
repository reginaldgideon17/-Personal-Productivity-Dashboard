import { BUCKET, supabase } from '../config/storage.js'
import { isBlocked, recordMiss } from '../middleware/guestLimit.js'
import {
    findTeamByGuestCode, findTeamFile, findTeamFolder, listFolderFiles, listTeamFiles, listTeamFolders
} from '../model/guest.model.js'

function readId(value) {
    const id = Number(value)
    return Number.isInteger(id) && id > 0 ? id : null
}

// Short codes look like abc-def-ghj (9 letters and numbers). People may type them with
// dashes, spaces or capitals, so we clean the text up. Older long links still work as they are.
async function teamFor(req, res) {
    const notFound = { error: 'This team link or code is not right, or it has been turned off.' }
    const address = req.ip || 'unknown'
    if (isBlocked(address)) {
        res.status(429).json({ error: 'Too many wrong codes. Please wait a few minutes and try again.' })
        return null
    }

    const code = typeof req.params.code === 'string' ? req.params.code.trim() : ''
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(code)) {
        recordMiss(address)
        res.status(404).json(notFound)
        return null
    }

    let team = await findTeamByGuestCode(code)
    if (!team) {
        const short = code.replace(/[-_]/g, '').toLowerCase()
        if (short.length === 9) team = await findTeamByGuestCode(short)
    }
    if (!team) {
        recordMiss(address)
        res.status(404).json(notFound)
        return null
    }
    return team
}

// GET /api/guest/teams/:code
export async function guestTeam(req, res) {
    try {
        const team = await teamFor(req, res)
        if (!team) return
        const folders = await listTeamFolders(team.id)
        const files = await listTeamFiles(team.id)
        return res.json({ success: true, data: { team: { name: team.name, owner_name: team.owner_name }, folders, files } })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to open the team' })
    }
}

// GET /api/guest/teams/:code/folders/:id/files
export async function guestFolderFiles(req, res) {
    try {
        const team = await teamFor(req, res)
        if (!team) return
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const folder = await findTeamFolder(team.id, id)
        if (!folder) return res.status(404).json({ error: 'Folder not found' })
        const files = await listFolderFiles(id)
        return res.json({ success: true, data: { folder, files } })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to open the folder' })
    }
}

// GET /api/guest/teams/:code/files/:id/url            read
// GET /api/guest/teams/:code/files/:id/url?download=1 download
export async function guestFileUrl(req, res) {
    try {
        const team = await teamFor(req, res)
        if (!team) return
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const file = await findTeamFile(team.id, id)
        if (!file) return res.status(404).json({ error: 'File not found' })
        const options = req.query.download ? { download: file.name } : undefined
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path, 3600, options)
        if (error) {
            console.log(error)
            return res.status(500).json({ error: 'Failed to create link' })
        }
        return res.json({
            success: true,
            data: { url: data.signedUrl, name: file.name, mime_type: file.mime_type, size_bytes: file.size_bytes },
        })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to create link' })
    }
}