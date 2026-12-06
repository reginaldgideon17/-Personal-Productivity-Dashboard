import pool from "../config/db.js";

const columns =`id, title, done, due_date::text AS due_date, category, created_at`

//Finding all the todos
export async function findAllByUser(userId) {
    const results = await pool.query(`
        SELECT ${columns} FROM todos WHERE user_id = $1 ORDER BY done, due_date, id
        `,[userId])
        return results.rows
}
//Creating todos
export async function createTodo(userId,title){
    const results = await pool.query(`
        INSERT INTO todos (user_id, title) VALUES ($1,$2) RETURNING ${columns}`,[userId,title])
        return results.rows[0]

}
//checking the todo as done
export async function setDone(id,userId, done) {
    const results = pool.query(`
        UPDATE todos SET done = $1 WHERE id = $2 AND user_id = $3 RETURNING ${columns}
        `,[done,id,userId])
        return results.rows[0]
}
export async function deleteTodo(id,userId) {
    const results = pool.query(`
        DELETE FROM todos WHERE id = $1 AND user_id =$2 RETURNING id
        `,
    [id,userId])
    return results.rows[0]
    
}