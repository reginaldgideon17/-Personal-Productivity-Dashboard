import {
    countItems, createItem, createSettings, deleteItem,
    getSettings, listItems, updateItem
} from '../model/vault.model.js'

// The browser sends base64 text. The server never decrypts anything,
// it only checks that the text looks sane and stores it.
const BASE64 = /^[A-Za-z0-9+/_=-]+$/
const MAX_SMALL = 200          // salt, iv
const MAX_DATA = 20000         // one encrypted login

function isScrambled(value, max) {
    return typeof value === 'string' && value.length > 0 && value.length <= max && BASE64.test(value)
}

function readId(req) {
    const id = Number(req.params.id)
    return Number.isInteger(id) ? id : null
}

// GET /api/vault/settings  -> data is null until the vault is set up
export async function readSettings(req, res) {
    try {
        const settings = await getSettings(req.userId)
        return res.json({ success: true, data: settings || null })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to read vault settings' })
    }
}

// POST /api/vault/settings  { salt, check_iv, check_data }
export async function setup(req, res) {
    try {
        const { salt, check_iv, check_data } = req.body
        if (!isScrambled(salt, MAX_SMALL) || !isScrambled(check_iv, MAX_SMALL) || !isScrambled(check_data, MAX_SMALL * 2)) {
            return res.status(400).json({ error: 'Vault setup data is invalid' })
        }
        const settings = await createSettings(req.userId, salt, check_iv, check_data)
        return res.status(201).json({ success: true, data: settings })
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Your vault is already set up' })
        }
        console.log(error)
        return res.status(500).json({ error: 'Failed to set up the vault' })
    }
}

// GET /api/vault/items
export async function list(req, res) {
    try {
        const data = await listItems(req.userId)
        return res.json({ success: true, data })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to load vault items' })
    }
}

// GET /api/vault/count   (only a number, so Overview can show "Saved logins")
export async function count(req, res) {
    try {
        const total = await countItems(req.userId)
        return res.json({ success: true, data: { count: total } })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to count vault items' })
    }
}

// POST /api/vault/items  { iv, data }
export async function create(req, res) {
    try {
        const { iv, data } = req.body
        if (!isScrambled(iv, MAX_SMALL) || !isScrambled(data, MAX_DATA)) {
            return res.status(400).json({ error: 'Encrypted data is invalid' })
        }
        if (!(await getSettings(req.userId))) {
            return res.status(409).json({ error: 'Set up your vault first' })
        }
        const item = await createItem(req.userId, iv, data)
        return res.status(201).json(item)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to save the login' })
    }
}

// PUT /api/vault/items/:id  { iv, data }   (replaces the whole scrambled entry)
export async function replace(req, res) {
    try {
        const id = readId(req)
        if (id === null) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const { iv, data } = req.body
        if (!isScrambled(iv, MAX_SMALL) || !isScrambled(data, MAX_DATA)) {
            return res.status(400).json({ error: 'Encrypted data is invalid' })
        }
        const item = await updateItem(id, req.userId, iv, data)
        if (!item) {
            return res.status(404).json({ error: 'Login not found' })
        }
        return res.json(item)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to update the login' })
    }
}

// DELETE /api/vault/items/:id
export async function remove(req, res) {
    try {
        const id = readId(req)
        if (id === null) {
            return res.status(400).json({ error: 'Id is invalid' })
        }
        const item = await deleteItem(id, req.userId)
        if (!item) {
            return res.status(404).json({ error: 'Login not found' })
        }
        return res.status(204).end()
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to delete the login' })
    }
}