import pool from '../config/db.js'

export const SIGNUP_CODE_MINUTES = 10

// Saves (or replaces) the waiting sign-up for this email.
export async function savePending(email, name, password_hash, code_hash) {
    // clear out old, expired sign-ups while we are here
    await pool.query(`DELETE FROM pending_signups WHERE expires_at < NOW()`)
    await pool.query(
        `INSERT INTO pending_signups (email, name, password_hash, code_hash, attempts, expires_at, created_at)
         VALUES ($1, $2, $3, $4, 0, NOW() + INTERVAL '${SIGNUP_CODE_MINUTES} minutes', NOW())
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash,
             code_hash = EXCLUDED.code_hash,
             attempts = 0,
             expires_at = EXCLUDED.expires_at,
             created_at = NOW()`,
        [email, name, password_hash, code_hash]
    )
}

// Gives a waiting sign-up a fresh code (keeps the name and password)
export async function refreshCode(email, code_hash) {
    const results = await pool.query(
        `UPDATE pending_signups
         SET code_hash = $2, attempts = 0, expires_at = NOW() + INTERVAL '${SIGNUP_CODE_MINUTES} minutes', created_at = NOW()
         WHERE email = $1 AND expires_at > NOW()
         RETURNING name`,
        [email, code_hash]
    )
    return results.rows[0]
}

// True if a code was already sent in the last 60 seconds
export async function sentRecently(email) {
    const results = await pool.query(
        `SELECT 1 FROM pending_signups WHERE email = $1 AND created_at > NOW() - INTERVAL '60 seconds'`,
        [email]
    )
    return results.rows.length > 0
}

export async function findActivePending(email) {
    const results = await pool.query(
        `SELECT name, password_hash, code_hash, attempts FROM pending_signups WHERE email = $1 AND expires_at > NOW()`,
        [email]
    )
    return results.rows[0]
}

export async function addAttempt(email) {
    await pool.query(`UPDATE pending_signups SET attempts = attempts + 1 WHERE email = $1`, [email])
}

export async function deletePending(email) {
    await pool.query(`DELETE FROM pending_signups WHERE email = $1`, [email])
}