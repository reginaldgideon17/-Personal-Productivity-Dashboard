import { Router } from "express";
import { count, create, list, readSettings, remove, replace, setup } from "../controllers/vault.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
const router = Router()

router.use(requireAuth)
router.get('/settings', readSettings)
router.post('/settings', setup)
router.get('/count', count)
router.get('/items', list)
router.post('/items', create)
router.put('/items/:id', replace)
router.delete('/items/:id', remove)
export default router