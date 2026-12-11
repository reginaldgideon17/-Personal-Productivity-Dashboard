import pool from '../config/db.js'

export const CODE_MINUTES = 10

// Saves a new code for this user. One row per user, so a new code replaces the old one.
export async function saveResetCode(user_id, code_hash) {
    await pool.query(
        `INSERT INTO password_resets (user_id, code_hash, attempts, expires_at, created_at)
         VALUES ($1, $2, 0, NOW() + INTERVAL '${CODE_MINUTES} minutes', NOW())
         ON CONFLICT (user_id) DO UPDATE
         SET code_hash = EXCLUDED.code_hash,
             attempts = 0,
             expires_at = EXCLUDED.expires_at,
             created_at = NOW()`,
        [user_id, code_hash]
    )
}

// True if a code was already sent in the last 60 seconds (stops email spamming)
export async function sentRecently(user_id) {
    const results = await pool.query(
        `SELECT 1 FROM password_resets WHERE user_id = $1 AND created_at > NOW() - INTERVAL '60 seconds'`,
        [user_id]
    )
    return results.rows.length > 0
}

// The code that is still valid (not expired) for this user
export async function findActiveReset(user_id) {
    const results = await pool.query(
        `SELECT code_hash, attempts FROM password_resets WHERE user_id = $1 AND expires_at > NOW()`,
        [user_id]
    )
    return results.rows[0]
}

export async function addAttempt(user_id) {
    await pool.query(`UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = $1`, [user_id])
}

export async function deleteReset(user_id) {
    await pool.query(`DELETE FROM password_resets WHERE user_id = $1`, [user_id])
}