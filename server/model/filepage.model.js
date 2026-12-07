import pool from '../config/db.js'

export async function findAllByUser(user_id) {
    const results = await pool.query(`
        SELECT * FROM files WHERE user_id =$1 ORDER BY updated_at DESC`,[user_id])
        return results.rows 
}