import pool from '../config/db.js'

const FILE_COLS = `f.id::int AS id, f.folder_id::int AS folder_id, f.name, f.mime_type, f.size_bytes::int AS size_bytes, f.created_at`

// The team behind a guest code (only while guest access is on)
export async function findTeamByGuestCode(code) {
    const results = await pool.query(
        `SELECT t.id::int AS id, t.name, t.guest_pass_hash, u.name AS owner_name
         FROM teams t JOIN users u ON u.id = t.owner_id
         WHERE t.guest_code = $1`,
        [code]
    )
    return results.rows[0]
}

export async function listTeamFolders(team_id) {
    const results = await pool.query(
        `SELECT DISTINCT f.id::int AS id, f.name, u.name AS owner_name,
                (SELECT COUNT(*) FROM files x WHERE x.folder_id = f.id)::int AS file_count
         FROM shares s
         JOIN folders f ON f.id = s.folder_id
         JOIN users u ON u.id = f.user_id
         WHERE s.team_id = $1
         ORDER BY f.name`,
        [team_id]
    )
    return results.rows
}

export async function listTeamFiles(team_id) {
    const results = await pool.query(
        `SELECT DISTINCT ${FILE_COLS}, u.name AS owner_name
         FROM shares s
         JOIN files f ON f.id = s.file_id
         JOIN users u ON u.id = f.user_id
         WHERE s.team_id = $1
         ORDER BY f.created_at DESC`,
        [team_id]
    )
    return results.rows
}

// The folder, only if it is shared with this team
export async function findTeamFolder(team_id, folder_id) {
    const results = await pool.query(
        `SELECT DISTINCT f.id::int AS id, f.name, u.name AS owner_name
         FROM shares s
         JOIN folders f ON f.id = s.folder_id
         JOIN users u ON u.id = f.user_id
         WHERE s.team_id = $1 AND f.id = $2`,
        [team_id, folder_id]
    )
    return results.rows[0]
}

export async function listFolderFiles(folder_id) {
    const results = await pool.query(
        `SELECT ${FILE_COLS} FROM files f WHERE f.folder_id = $1 ORDER BY f.created_at DESC`,
        [folder_id]
    )
    return results.rows
}

// The file, only if the team has it (shared itself, or inside a shared folder)
export async function findTeamFile(team_id, file_id) {
    const results = await pool.query(
        `SELECT ${FILE_COLS}, f.storage_path
         FROM files f
         WHERE f.id = $2
           AND EXISTS (
               SELECT 1 FROM shares s
               WHERE s.team_id = $1
                 AND (s.file_id = f.id OR (f.folder_id IS NOT NULL AND s.folder_id = f.folder_id))
           )`,
        [team_id, file_id]
    )
    return results.rows[0]
}