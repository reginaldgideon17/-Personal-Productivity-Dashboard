import { createTodo,deleteTodo,setDone, findAllByUser } from "../model/todo.model.js";


export async function list(req,res){
try{
    const data = await findAllByUser(req.userId)
    return res.json({
        success: true,
        data
    })

} catch(err){
    console.log(err.message);
return res.status(500).json({
  success: false,
  message: "Failed to find user"
})

}
}
export async function create(req,res) {
    try{
        const {title} = req.body
       if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({
                error: "Title is required"
            })
        }
        const todo = await createTodo(req.userId, title.trim())
        res.status(201).json(todo)

    }
    catch(error){
        console.log(error)
        return res.status(500).json({
  success: false,
  message: "Failed to create todo"
})


    }
}
export async function remove(req,res){
    try{
    
        const id = Number(req.params.id)
        const deleted = await deleteTodo(id,req.userId)
            if(!Number.isInteger(id)){
                
                return res.status(400).json({
                    error: "Id is invalid"
                })
                
            }
            if(!deleted){
                return res.status(404).json({
                    error: "Todo not found"
                })
            }
            return res.status(204).end()
           
        

    }catch(error){
          console.log(error)
        return res.status(500).json({
            error:'Failed to delete'
        })
    }
}


export async function update(req,res) {

  try{
      const id = Number(req.params.id)
    if(!Number.isInteger(id)){
        return res.status(400).json({
            error: "Id is invalid"
        })
    
    }
        const {done } =req.body
    if(typeof done !== 'boolean'){
        return res.status(400).json({
            error: 'done must be  true or false'
        })
        
    }
    const todo = await setDone(id,req.userId,done)
    if(!todo){
        return res.status(404).json({
            error: "Todo not found"
        })
    }
    return res.json(todo)

  }catch(error){
      console.log(error)
    return res.status(500).json({
        error: "Failed to update todo"
    })
  }


}