import pool from '../config/db.js'
const columns = `id::int AS id, folder_id::int AS folder_id, name, mime_type, size_bytes::int AS size_bytes, created_at`
// Does this folder belong to this user?
export async function folderBelongsToUser(folder_id, user_id) {
    const results = await pool.query(
        `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
        [folder_id, user_id]
    )
    return results.rows.length > 0
}

// folderId: undefined = all files, null = Unfiled, number = that folder
export async function findFilesByUser(user_id, folderId) {
    let sql = `SELECT ${columns} FROM files WHERE user_id = $1`
    const values = [user_id]
    if (folderId === null) {
        sql += ` AND folder_id IS NULL`
    } else if (folderId !== undefined) {
        sql += ` AND folder_id = $2`
        values.push(folderId)
    }
    sql += ` ORDER BY created_at DESC`
    const results = await pool.query(sql, values)
    return results.rows
}

// One file (includes storage_path, for the server only)
export async function findFile(id, user_id) {
    const results = await pool.query(
        `SELECT ${columns}, storage_path FROM files WHERE id = $1 AND user_id = $2`,
        [id, user_id]
    )
    return results.rows[0]
}

export async function createFile(user_id, folder_id, name, mime_type, size_bytes, storage_path) {
    const results = await pool.query(
        `INSERT INTO files (user_id, folder_id, name, mime_type, size_bytes, storage_path)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${columns}`,
        [user_id, folder_id, name, mime_type, size_bytes, storage_path]
    )
    return results.rows[0]
}

export async function moveFile(id, user_id, folder_id) {
    const results = await pool.query(
        `UPDATE files SET folder_id = $1 WHERE id = $2 AND user_id = $3 RETURNING ${columns}`,
        [folder_id, id, user_id]
    )
    return results.rows[0]
}

export async function deleteFile(id, user_id) {
    const results = await pool.query(
        `DELETE FROM files WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, user_id]
    )
    return results.rows[0]
}

export async function getUsedBytes(user_id) {
    const results = await pool.query(
        `SELECT COALESCE(SUM(size_bytes), 0)::bigint::text AS used FROM files WHERE user_id = $1`,
        [user_id]
    )
    return Number(results.rows[0].used)
}