import { randomInt } from 'node:crypto'
import { BUCKET, supabase } from '../config/storage.js'
import { hashPasscode } from '../config/guestPass.js'
import { findFile, folderBelongsToUser } from '../model/file.model.js'
import {
    acceptInvite, addMember, canUseTeam, countMembers, countTeamsOwnedBy, createShare, createTeam,
    declineInvite, deleteShare, deleteTeam, findSharedFile, getGuestCode, setGuestCode, setGuestPass, findSharedFolder, findTeam, getUserEmail,
    listFilesOfFolder, listSharedFiles, listSharedFolders, listSharesOf, listTeams, removeMember
} from '../model/sharing.model.js'

// Team codes are 6 digits, like 482193. They are easy to say and remember.
function newGuestCode() {
    return String(randomInt(100000, 1000000))
}

const MAX_TEAMS_PER_USER = 20
const MAX_MEMBERS_PER_TEAM = 60

function readId(value) {
    const id = Number(value)
    return Number.isInteger(id) && id > 0 ? id : null
}

// Lowercase + trim, or null if it does not look like an email
function readEmail(value) {
    if (typeof value !== 'string') return null
    const email = value.trim().toLowerCase()
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

function fail(res, error, message) {
    console.log(error)
    return res.status(500).json({ error: message })
}

/* ================= teams ================= */

// GET /api/sharing/teams
export async function teams(req, res) {
    try {
        const me = await getUserEmail(req.userId)
        const { owned, joined, invites, members } = await listTeams(req.userId, me)
        const ownedIds = new Set(owned.map((t) => t.id))
        const byTeam = (id) => members
            .filter((m) => m.team_id === id)
            // only the owner sees people who have not accepted yet
            .filter((m) => ownedIds.has(id) || m.status === 'accepted')
            .map((m) => ({ email: m.email, name: m.name || null, status: m.status }))
        return res.json({
            success: true,
            data: {
                owned: owned.map((t) => ({ ...t, members: byTeam(t.id) })),
                joined: joined.map((t) => ({ ...t, members: byTeam(t.id) })),
                invites,
            },
        })
    } catch (error) {
        return fail(res, error, 'Failed to load teams')
    }
}

// POST /api/sharing/teams   { name }
export async function makeTeam(req, res) {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
        if (!name) return res.status(400).json({ error: 'Team name is required' })
        if (name.length > 60) return res.status(400).json({ error: 'Team name is too long (60 letters at most)' })
        if ((await countTeamsOwnedBy(req.userId)) >= MAX_TEAMS_PER_USER) {
            return res.status(400).json({ error: `You can own ${MAX_TEAMS_PER_USER} teams at most` })
        }
        const team = await createTeam(req.userId, name)
        return res.status(201).json({ ...team, members: [] })
    } catch (error) {
        return fail(res, error, 'Failed to create team')
    }
}

// DELETE /api/sharing/teams/:id   (owner only)
export async function removeTeam(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const team = await deleteTeam(id, req.userId)
        if (!team) return res.status(404).json({ error: 'Team not found' })
        return res.status(204).end()
    } catch (error) {
        return fail(res, error, 'Failed to delete team')
    }
}

// POST /api/sharing/teams/:id/members   { email }   (owner only)
export async function inviteMember(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const email = readEmail(req.body.email)
        if (!email) return res.status(400).json({ error: 'A valid email is required' })

        const team = await findTeam(id)
        if (!team || Number(team.owner_id) !== Number(req.userId)) return res.status(404).json({ error: 'Team not found' })

        const me = await getUserEmail(req.userId)
        if (email === me) return res.status(400).json({ error: 'You are already in your own team' })
        if ((await countMembers(id)) >= MAX_MEMBERS_PER_TEAM) {
            return res.status(400).json({ error: `A team can have ${MAX_MEMBERS_PER_TEAM} people at most` })
        }
        const added = await addMember(id, email)
        if (!added) return res.status(409).json({ error: 'That email is already invited' })
        return res.status(201).json({ success: true, email, status: 'pending' })
    } catch (error) {
        return fail(res, error, 'Failed to invite')
    }
}

// DELETE /api/sharing/teams/:id/members?email=...
// The owner can remove anyone. Anyone can remove themselves (leave).
export async function dropMember(req, res) {
    try {
        const id = readId(req.params.id)
        const email = readEmail(req.query.email)
        if (!id || !email) return res.status(400).json({ error: 'Team and email are required' })
        const team = await findTeam(id)
        if (!team) return res.status(404).json({ error: 'Team not found' })
        const me = await getUserEmail(req.userId)
        if (Number(team.owner_id) !== Number(req.userId) && email !== me) {
            return res.status(404).json({ error: 'Team not found' })
        }
        const removed = await removeMember(id, email)
        if (!removed) return res.status(404).json({ error: 'Member not found' })
        return res.status(204).end()
    } catch (error) {
        return fail(res, error, 'Failed to remove member')
    }
}

// POST /api/sharing/teams/:id/accept     POST /api/sharing/teams/:id/decline
export async function answerInvite(req, res, accept) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const me = await getUserEmail(req.userId)
        const done = accept ? await acceptInvite(id, me) : await declineInvite(id, me)
        if (!done) return res.status(404).json({ error: 'Invite not found' })
        return res.json({ success: true })
    } catch (error) {
        return fail(res, error, 'Failed to answer invite')
    }
}
export const accept = (req, res) => answerInvite(req, res, true)
export const decline = (req, res) => answerInvite(req, res, false)

// POST /api/sharing/teams/:id/guest   { enabled: true | false, regenerate?: true }   (owner only)
// enabled true  = guest access on (keeps the same code if it is already on)
// regenerate    = give a brand new code (the old one stops working)
// enabled false = off, the old code stops working
export async function guestPasscode(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const raw = req.body.passcode
        let hash = null
        if (raw !== null && raw !== undefined && raw !== '') {
            const passcode = typeof raw === 'string' ? raw.trim() : ''
            if (passcode.length < 4 || passcode.length > 20) {
                return res.status(400).json({ error: 'The passcode must be 4 to 20 characters.' })
            }
            hash = hashPasscode(id, passcode)
        }
        const done = await setGuestPass(id, req.userId, hash)
        if (!done) return res.status(404).json({ error: 'Team not found' })
        return res.json({ success: true, has_passcode: hash !== null })
    } catch (error) {
        return fail(res, error, 'Failed to change the passcode')
    }
}

export async function guestAccess(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        if (typeof req.body.enabled !== 'boolean') return res.status(400).json({ error: 'enabled must be true or false' })
        const current = await getGuestCode(id, req.userId)
        if (!current) return res.status(404).json({ error: 'Team not found' })

        if (!req.body.enabled) {
            await setGuestCode(id, req.userId, null)
            return res.json({ success: true, guest_code: null })
        }
        if (current.guest_code && req.body.regenerate !== true) {
            return res.json({ success: true, guest_code: current.guest_code })
        }
        // another team could already have this code, so try a few times
        for (let tries = 0; tries < 6; tries += 1) {
            const code = newGuestCode()
            try {
                await setGuestCode(id, req.userId, code)
                return res.json({ success: true, guest_code: code })
            } catch (dbError) {
                if (dbError.code !== '23505') throw dbError
            }
        }
        return res.status(500).json({ error: 'Could not make a code. Try again.' })
    } catch (error) {
        return fail(res, error, 'Failed to change guest access')
    }
}

/* ================= shares ================= */

// POST /api/sharing/shares   { folder_id | file_id,  team_id | email }
export async function share(req, res) {
    try {
        const folderId = req.body.folder_id == null ? null : readId(req.body.folder_id)
        const fileId = req.body.file_id == null ? null : readId(req.body.file_id)
        if ((folderId === null) === (fileId === null)) {
            return res.status(400).json({ error: 'Choose one folder or one file to share' })
        }

        // it must be yours
        if (folderId !== null && !(await folderBelongsToUser(folderId, req.userId))) {
            return res.status(404).json({ error: 'Folder not found' })
        }
        if (fileId !== null && !(await findFile(fileId, req.userId))) {
            return res.status(404).json({ error: 'File not found' })
        }

        const me = await getUserEmail(req.userId)
        const hasTeam = req.body.team_id != null
        const hasEmail = req.body.email != null
        if (hasTeam === hasEmail) {
            return res.status(400).json({ error: 'Share with one team or one email' })
        }

        let teamId = null
        let email = null
        if (hasTeam) {
            teamId = readId(req.body.team_id)
            if (!teamId || !(await canUseTeam(teamId, req.userId, me))) {
                return res.status(404).json({ error: 'Team not found' })
            }
        } else {
            email = readEmail(req.body.email)
            if (!email) return res.status(400).json({ error: 'A valid email is required' })
            if (email === me) return res.status(400).json({ error: 'That is your own email' })
        }

        const created = await createShare({ owner_id: req.userId, folder_id: folderId, file_id: fileId, team_id: teamId, email })
        // created is undefined when it was already shared; that is fine
        return res.status(created ? 201 : 200).json({ success: true, already: !created })
    } catch (error) {
        return fail(res, error, 'Failed to share')
    }
}

// GET /api/sharing/shares?folder_id=3   or   ?file_id=7      (who is it shared with?)
export async function sharesOf(req, res) {
    try {
        const folderId = req.query.folder_id === undefined ? null : readId(req.query.folder_id)
        const fileId = req.query.file_id === undefined ? null : readId(req.query.file_id)
        if ((folderId === null) === (fileId === null)) {
            return res.status(400).json({ error: 'Give a folder_id or a file_id' })
        }
        const data = await listSharesOf(req.userId, { folder_id: folderId, file_id: fileId })
        return res.json({ success: true, data })
    } catch (error) {
        return fail(res, error, 'Failed to load shares')
    }
}

// DELETE /api/sharing/shares/:id   (stop sharing)
export async function unshare(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const removed = await deleteShare(id, req.userId)
        if (!removed) return res.status(404).json({ error: 'Share not found' })
        return res.status(204).end()
    } catch (error) {
        return fail(res, error, 'Failed to stop sharing')
    }
}

/* ================= shared with me ================= */

// GET /api/sharing/with-me
export async function withMe(req, res) {
    try {
        const me = await getUserEmail(req.userId)
        const folders = await listSharedFolders(req.userId, me)
        const files = await listSharedFiles(req.userId, me)
        return res.json({ success: true, data: { folders, files } })
    } catch (error) {
        return fail(res, error, 'Failed to load shared items')
    }
}

// GET /api/sharing/folders/:id/files
export async function sharedFolderFiles(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const me = await getUserEmail(req.userId)
        const folder = await findSharedFolder(id, req.userId, me)
        if (!folder) return res.status(404).json({ error: 'Folder not found' })
        const files = await listFilesOfFolder(id)
        return res.json({ success: true, data: { folder, files } })
    } catch (error) {
        return fail(res, error, 'Failed to load the folder')
    }
}

// GET /api/sharing/files/:id/url            view
// GET /api/sharing/files/:id/url?download=1 download
export async function sharedFileUrl(req, res) {
    try {
        const id = readId(req.params.id)
        if (!id) return res.status(400).json({ error: 'Id is invalid' })
        const me = await getUserEmail(req.userId)
        const file = await findSharedFile(id, req.userId, me)
        if (!file) return res.status(404).json({ error: 'File not found' })
        const options = req.query.download ? { download: file.name } : undefined
        const { data, error } = await supabase.storage
            .from(BUCKET)
            .createSignedUrl(file.storage_path, 3600, options)
        if (error) return fail(res, error, 'Failed to create link')
        return res.json({
            success: true,
            data: { url: data.signedUrl, name: file.name, mime_type: file.mime_type, size_bytes: file.size_bytes },
        })
    } catch (error) {
        return fail(res, error, 'Failed to create link')
    }
}