import { Router } from "express";
import { list,remove,create,update } from "../controllers/todo.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router()

router.use(requireAuth)
router.get('/',list)
router.post('/',create)
router.patch('/:id',update)
router.delete('/:id',remove)
export default router