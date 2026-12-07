import pool from "../config/db.js";

const columns = `id, title, done, due_date::text AS due_date, category, created_at`

// All of one user's todos: open ones first, soonest due date first
export async function findAllByUser(userId) {
    const results = await pool.query(
        `SELECT ${columns} FROM todos WHERE user_id = $1 ORDER BY done, due_date, id`,
        [userId]
    )
    return results.rows
}

// A new todo (done, due_date and category come from the table defaults)
export async function createTodo(userId, title) {
    const results = await pool.query(
        `INSERT INTO todos (user_id, title) VALUES ($1, $2) RETURNING ${columns}`,
        [userId, title]
    )
    return results.rows[0]
}

// Change the title, the done flag, or both.
// Pass null for a field you do not want to change: COALESCE keeps the old value.
export async function updateTodo(id, userId, title, done) {
    const results = await pool.query(
        `UPDATE todos
         SET title = COALESCE($1, title), done = COALESCE($2, done)
         WHERE id = $3 AND user_id = $4
         RETURNING ${columns}`,
        [title, done, id, userId]
    )
    return results.rows[0]
}

export async function deleteTodo(id, userId) {
    const results = await pool.query(
        `DELETE FROM todos WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, userId]
    )
    return results.rows[0]
}