import pool from '../config/db.js'

export async function findAllByUser(user_id) {
    const results = await pool.query(`
  SELECT f.id, f.name, f.created_at, 
  COUNT(fl.id)::int AS file_count
FROM folders f
LEFT JOIN files fl ON fl.folder_id = f.id
WHERE f.user_id = $1
GROUP BY f.id
ORDER BY f.name`,[user_id])
        return results.rows 
}
export async function createFolder(user_id,name){
const results = await pool.query(`
    INSERT INTO folders(user_id,name) 
    VALUES($1,$2) RETURNING id,name,created_at
    `,[user_id,name])
     return results.rows[0]
}
export async function renameFolder(id,user_id,name){
    const results = await pool.query(`
        UPDATE folders SET name = $1
         WHERE id = $2 AND user_id = $3
         RETURNING id, name, created_at
        `,[name,id,user_id])
        return results.rows[0]
}
export async function deleteFolder(id,user_id) {
    const results = await pool.query(`
        DELETE FROM folders WHERE id = $1 AND user_id = $2 RETURNING id`,[id,user_id])
        return results.rows[0]
    
}