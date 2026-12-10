import pool from '../config/db.js'

const itemColumns = `id::int AS id, iv, data, created_at, updated_at`

// ---- vault_settings: one row per user (salt + the "check" value) ----
export async function getSettings(user_id) {
    const results = await pool.query(
        `SELECT salt, check_iv, check_data FROM vault_settings WHERE user_id = $1`,
        [user_id]
    )
    return results.rows[0]
}

export async function createSettings(user_id, salt, check_iv, check_data) {
    const results = await pool.query(
        `INSERT INTO vault_settings (user_id, salt, check_iv, check_data)
         VALUES ($1, $2, $3, $4)
         RETURNING salt, check_iv, check_data`,
        [user_id, salt, check_iv, check_data]
    )
    return results.rows[0]
}

// ---- vault_items: the server only ever sees scrambled text ----
export async function listItems(user_id) {
    const results = await pool.query(
        `SELECT ${itemColumns} FROM vault_items WHERE user_id = $1 ORDER BY updated_at DESC`,
        [user_id]
    )
    return results.rows
}

export async function createItem(user_id, iv, data) {
    const results = await pool.query(
        `INSERT INTO vault_items (user_id, iv, data) VALUES ($1, $2, $3) RETURNING ${itemColumns}`,
        [user_id, iv, data]
    )
    return results.rows[0]
}

export async function updateItem(id, user_id, iv, data) {
    const results = await pool.query(
        `UPDATE vault_items SET iv = $1, data = $2, updated_at = NOW()
         WHERE id = $3 AND user_id = $4
         RETURNING ${itemColumns}`,
        [iv, data, id, user_id]
    )
    return results.rows[0]
}

export async function deleteItem(id, user_id) {
    const results = await pool.query(
        `DELETE FROM vault_items WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, user_id]
    )
    return results.rows[0]
}

export async function countItems(user_id) {
    const results = await pool.query(
        `SELECT COUNT(*)::int AS count FROM vault_items WHERE user_id = $1`,
        [user_id]
    )
    return results.rows[0].count
}