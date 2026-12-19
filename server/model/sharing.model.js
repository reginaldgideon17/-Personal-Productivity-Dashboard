import pool from '../config/db.js'

const FILE_COLS = `f.id::int AS id, f.folder_id::int AS folder_id, f.name, f.mime_type, f.size_bytes::int AS size_bytes, f.created_at`

// "Does this share reach me?"  $1 = my user id, $2 = my email (lowercase).
// A share reaches me when it names my email, or a team I own or have accepted.
const REACHES_ME = `(
    s.email = $2
    OR s.team_id IN (SELECT id FROM teams WHERE owner_id = $1)
    OR s.team_id IN (SELECT team_id FROM team_members WHERE email = $2 AND status = 'accepted')
)`

export async function getUserEmail(user_id) {
    const results = await pool.query(`SELECT LOWER(email) AS email FROM users WHERE id = $1`, [user_id])
    return results.rows[0]?.email
}

/* ---------- teams ---------- */

export async function countTeamsOwnedBy(user_id) {
    const results = await pool.query(`SELECT COUNT(*)::int AS n FROM teams WHERE owner_id = $1`, [user_id])
    return results.rows[0].n
}

export async function createTeam(owner_id, name) {
    const results = await pool.query(
        `INSERT INTO teams (owner_id, name) VALUES ($1, $2) RETURNING id::int AS id, name, created_at`,
        [owner_id, name]
    )
    return results.rows[0]
}

export async function findTeam(id) {
    const results = await pool.query(`SELECT id::int AS id, owner_id::int AS owner_id, name FROM teams WHERE id = $1`, [id])
    return results.rows[0]
}

export async function deleteTeam(id, owner_id) {
    const results = await pool.query(`DELETE FROM teams WHERE id = $1 AND owner_id = $2 RETURNING id`, [id, owner_id])
    return results.rows[0]
}

// Turns guest access on (a new private code) or off (NULL). Owner only.
export async function setGuestCode(team_id, owner_id, code) {
    const results = await pool.query(
        `UPDATE teams SET guest_code = $3 WHERE id = $1 AND owner_id = $2 RETURNING guest_code`,
        [team_id, owner_id, code]
    )
    return results.rows[0]
}

// Sets (or clears, with null) the optional guest passcode. Owner only.
export async function setGuestPass(team_id, owner_id, hash) {
    const results = await pool.query(
        `UPDATE teams SET guest_pass_hash = $3 WHERE id = $1 AND owner_id = $2 RETURNING id`,
        [team_id, owner_id, hash]
    )
    return results.rows[0]
}

export async function getGuestCode(team_id, owner_id) {
    const results = await pool.query(`SELECT guest_code FROM teams WHERE id = $1 AND owner_id = $2`, [team_id, owner_id])
    return results.rows[0]
}

// Owner, or someone who accepted the invite
export async function canUseTeam(team_id, user_id, email) {
    const results = await pool.query(
        `SELECT 1 FROM teams t
         WHERE t.id = $1 AND (t.owner_id = $2
            OR EXISTS (SELECT 1 FROM team_members m WHERE m.team_id = t.id AND m.email = $3 AND m.status = 'accepted'))`,
        [team_id, user_id, email]
    )
    return results.rows.length > 0
}

export async function countMembers(team_id) {
    const results = await pool.query(`SELECT COUNT(*)::int AS n FROM team_members WHERE team_id = $1`, [team_id])
    return results.rows[0].n
}

export async function addMember(team_id, email) {
    const results = await pool.query(
        `INSERT INTO team_members (team_id, email) VALUES ($1, $2)
         ON CONFLICT DO NOTHING RETURNING email`,
        [team_id, email]
    )
    return results.rows[0]
}

export async function removeMember(team_id, email) {
    const results = await pool.query(
        `DELETE FROM team_members WHERE team_id = $1 AND email = $2 RETURNING email`,
        [team_id, email]
    )
    return results.rows[0]
}

export async function acceptInvite(team_id, email) {
    const results = await pool.query(
        `UPDATE team_members SET status = 'accepted' WHERE team_id = $1 AND email = $2 AND status = 'pending' RETURNING email`,
        [team_id, email]
    )
    return results.rows[0]
}

export async function declineInvite(team_id, email) {
    const results = await pool.query(
        `DELETE FROM team_members WHERE team_id = $1 AND email = $2 AND status = 'pending' RETURNING email`,
        [team_id, email]
    )
    return results.rows[0]
}

// Everything the Teams page needs in one go
export async function listTeams(user_id, email) {
    const owned = (await pool.query(
        `SELECT t.id::int AS id, t.name, t.created_at, t.guest_code, (t.guest_pass_hash IS NOT NULL) AS has_passcode FROM teams t WHERE t.owner_id = $1 ORDER BY t.created_at DESC`,
        [user_id]
    )).rows

    const joined = (await pool.query(
        `SELECT t.id::int AS id, t.name, t.created_at, u.name AS owner_name, u.email AS owner_email
         FROM team_members m
         JOIN teams t ON t.id = m.team_id
         JOIN users u ON u.id = t.owner_id
         WHERE m.email = $1 AND m.status = 'accepted' AND t.owner_id <> $2
         ORDER BY t.created_at DESC`,
        [email, user_id]
    )).rows

    const invites = (await pool.query(
        `SELECT t.id::int AS id, t.name, u.name AS owner_name
         FROM team_members m
         JOIN teams t ON t.id = m.team_id
         JOIN users u ON u.id = t.owner_id
         WHERE m.email = $1 AND m.status = 'pending'
         ORDER BY m.created_at DESC`,
        [email]
    )).rows

    const ids = [...owned, ...joined].map((t) => t.id)
    const members = ids.length === 0 ? [] : (await pool.query(
        `SELECT m.team_id::int AS team_id, m.email, m.status, u.name
         FROM team_members m
         LEFT JOIN users u ON LOWER(u.email) = m.email
         WHERE m.team_id = ANY($1::bigint[])
         ORDER BY m.created_at`,
        [ids]
    )).rows

    return { owned, joined, invites, members }
}

/* ---------- shares (made by the owner) ---------- */

export async function createShare({ owner_id, folder_id = null, file_id = null, team_id = null, email = null }) {
    const results = await pool.query(
        `INSERT INTO shares (owner_id, folder_id, file_id, team_id, email)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING
         RETURNING id::int AS id`,
        [owner_id, folder_id, file_id, team_id, email]
    )
    return results.rows[0]
}

// Who is this folder / file shared with?
export async function listSharesOf(owner_id, { folder_id = null, file_id = null }) {
    const results = await pool.query(
        `SELECT s.id::int AS id, s.team_id::int AS team_id, s.email, t.name AS team_name, s.created_at
         FROM shares s
         LEFT JOIN teams t ON t.id = s.team_id
         WHERE s.owner_id = $1
           AND ($2::bigint IS NULL OR s.folder_id = $2)
           AND ($3::bigint IS NULL OR s.file_id = $3)
         ORDER BY s.created_at DESC`,
        [owner_id, folder_id, file_id]
    )
    return results.rows
}

export async function deleteShare(id, owner_id) {
    const results = await pool.query(`DELETE FROM shares WHERE id = $1 AND owner_id = $2 RETURNING id`, [id, owner_id])
    return results.rows[0]
}

/* ---------- what has been shared with me ---------- */

export async function listSharedFolders(user_id, email) {
    const results = await pool.query(
        `SELECT DISTINCT f.id::int AS id, f.name, u.name AS owner_name,
                (SELECT COUNT(*) FROM files x WHERE x.folder_id = f.id)::int AS file_count
         FROM shares s
         JOIN folders f ON f.id = s.folder_id
         JOIN users u ON u.id = f.user_id
         WHERE f.user_id <> $1 AND ${REACHES_ME}
         ORDER BY f.name`,
        [user_id, email]
    )
    return results.rows
}

export async function listSharedFiles(user_id, email) {
    const results = await pool.query(
        `SELECT DISTINCT ${FILE_COLS}, u.name AS owner_name
         FROM shares s
         JOIN files f ON f.id = s.file_id
         JOIN users u ON u.id = f.user_id
         WHERE f.user_id <> $1 AND ${REACHES_ME}
         ORDER BY f.created_at DESC`,
        [user_id, email]
    )
    return results.rows
}

// The folder, only if it was shared with me
export async function findSharedFolder(folder_id, user_id, email) {
    const results = await pool.query(
        `SELECT DISTINCT f.id::int AS id, f.name, u.name AS owner_name
         FROM shares s
         JOIN folders f ON f.id = s.folder_id
         JOIN users u ON u.id = f.user_id
         WHERE f.id = $3 AND f.user_id <> $1 AND ${REACHES_ME}`,
        [user_id, email, folder_id]
    )
    return results.rows[0]
}

export async function listFilesOfFolder(folder_id) {
    const results = await pool.query(
        `SELECT ${FILE_COLS} FROM files f WHERE f.folder_id = $1 ORDER BY f.created_at DESC`,
        [folder_id]
    )
    return results.rows
}

// The file, only if I can reach it (shared itself, or its folder is shared)
export async function findSharedFile(file_id, user_id, email) {
    const results = await pool.query(
        `SELECT ${FILE_COLS}, f.storage_path
         FROM files f
         WHERE f.id = $3 AND f.user_id <> $1
           AND EXISTS (
               SELECT 1 FROM shares s
               WHERE (s.file_id = f.id OR (f.folder_id IS NOT NULL AND s.folder_id = f.folder_id))
                 AND ${REACHES_ME}
           )`,
        [user_id, email, file_id]
    )
    return results.rows[0]
}