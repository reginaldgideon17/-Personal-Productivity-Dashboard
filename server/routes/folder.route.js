import { Router } from "express";
import { list,create,rename,remove } from "../controllers/folder.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
const router = Router()

router.use(requireAuth)
router.get('/',list)
router.post('/',create)
router.patch('/:id',rename)
router.delete('/:id',remove)
export default router